/**
 * Camada Supabase do Servir — sem dependências externas (usa fetch).
 * - Login por e-mail/senha (Supabase Auth)
 * - Leitura/gravação das tabelas criadas por supabase/schema.sql
 * Se as chaves não estiverem preenchidas, o app roda em modo demonstração (dados no navegador).
 */
import type {
  AppNotification, Assignment, ChurchEvent, ChurchSong, Department, GlobalSong, MoodEntry,
  Position, Settings, SwapRequest, Tag, Team, User, Volunteer,
} from '../types';

declare global {
  interface Window {
    SERVIR_CONFIG?: { supabaseUrl?: string; supabaseAnonKey?: string };
  }
}

/* ------------------------------ configuração ------------------------------ */

export interface CloudConfig {
  url: string;
  key: string;
}

export function cloudConfig(): CloudConfig | null {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  const url = (window.SERVIR_CONFIG?.supabaseUrl || env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (window.SERVIR_CONFIG?.supabaseAnonKey || env.VITE_SUPABASE_ANON_KEY || '').trim();
  return url && key ? { url, key } : null;
}

export const cloudEnabled = (): boolean => cloudConfig() !== null;

/* --------------------------------- sessão --------------------------------- */

const SESSION_KEY = 'servir-supabase-session';

interface Session {
  access_token: string;
  refresh_token: string;
  /** segundos desde 1970 */
  expires_at: number;
  user: { id: string; email: string };
}

export class CloudError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.status = status;
  }
}

let memorySession: Session | null = null;

function readSession(): Session | null {
  if (memorySession) return memorySession;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) memorySession = JSON.parse(raw) as Session;
  } catch {
    memorySession = null;
  }
  return memorySession;
}

function writeSession(session: Session | null) {
  memorySession = session;
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // sem storage: a sessão vale só até recarregar
  }
}

export const hasSession = (): boolean => readSession() !== null;

function friendly(message: string, status: number): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'E-mail ou senha incorretos.';
  if (m.includes('email not confirmed')) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'Este e-mail já tem cadastro. Use "Entrar".';
  if (m.includes('password should be at least')) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (m.includes('rate limit') || status === 429) return 'Muitas tentativas. Aguarde um minuto e tente de novo.';
  if (m.includes('signups not allowed')) return 'Novos cadastros estão desativados no Supabase.';
  return message || 'Não foi possível concluir. Tente novamente.';
}

async function authRequest<T>(path: string, body: unknown): Promise<T> {
  const cfg = cloudConfig()!;
  let response: Response;
  try {
    response = await fetch(`${cfg.url}/auth/v1/${path}`, {
      method: 'POST',
      headers: { apikey: cfg.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new CloudError('Sem conexão com o servidor. Verifique a internet.');
  }
  const json = (await response.json().catch(() => ({}))) as Record<string, any>;
  if (!response.ok) {
    const raw = json.error_description || json.msg || json.message || json.error || '';
    throw new CloudError(friendly(String(raw), response.status), response.status);
  }
  return json as T;
}

function toSession(json: Record<string, any>): Session {
  return {
    access_token: json.access_token,
    refresh_token: json.refresh_token,
    expires_at: json.expires_at ?? Math.floor(Date.now() / 1000) + (json.expires_in ?? 3600),
    user: { id: json.user?.id, email: json.user?.email },
  };
}

export async function signIn(email: string, password: string): Promise<void> {
  const json = await authRequest<Record<string, any>>('token?grant_type=password', { email, password });
  writeSession(toSession(json));
}

/** Retorna "confirm" quando o Supabase exige confirmar o e-mail antes de entrar. */
export async function signUp(email: string, password: string, name: string): Promise<'ok' | 'confirm'> {
  const json = await authRequest<Record<string, any>>('signup', { email, password, data: { name } });
  if (json.access_token) {
    writeSession(toSession(json));
    return 'ok';
  }
  return 'confirm';
}

export async function recoverPassword(email: string): Promise<void> {
  await authRequest('recover', { email });
}

export function signOut(): void {
  writeSession(null);
}

async function freshToken(): Promise<string> {
  const session = readSession();
  if (!session) throw new CloudError('Sessão expirada. Entre novamente.', 401);
  if (session.expires_at - 60 > Date.now() / 1000) return session.access_token;
  try {
    const json = await authRequest<Record<string, any>>('token?grant_type=refresh_token', {
      refresh_token: session.refresh_token,
    });
    const next = toSession(json);
    writeSession(next);
    return next.access_token;
  } catch (error) {
    if (error instanceof CloudError && error.status >= 400 && error.status < 500) writeSession(null);
    throw error;
  }
}

/* ------------------------------ acesso à API ------------------------------ */

async function rest<T = unknown>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
  prefer?: string,
): Promise<T> {
  const cfg = cloudConfig()!;
  const token = await freshToken();
  let response: Response;
  try {
    response = await fetch(`${cfg.url}/rest/v1/${path}`, {
      method,
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(prefer ? { Prefer: prefer } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new CloudError('Sem conexão com o servidor. Verifique a internet.');
  }
  if (!response.ok) {
    const json = (await response.json().catch(() => ({}))) as Record<string, any>;
    throw new CloudError(String(json.message || json.hint || `Erro ${response.status}`), response.status);
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/* --------------------------------- perfis --------------------------------- */

export interface ProfileRow {
  id: string;
  email: string;
  name: string;
  title: string | null;
  role: 'master' | 'leader' | 'volunteer';
  volunteer_id: string | null;
  department_ids: string[];
}

export async function fetchOwnProfile(): Promise<ProfileRow | null> {
  const session = readSession();
  if (!session) return null;
  const rows = await rest<ProfileRow[]>('GET', `profiles?select=*&id=eq.${session.user.id}`);
  return rows[0] ?? null;
}

export const listProfiles = () => rest<ProfileRow[]>('GET', 'profiles?select=*&order=created_at.asc');

export async function updateProfile(id: string, patch: Partial<Omit<ProfileRow, 'id' | 'email'>>) {
  await rest('PATCH', `profiles?id=eq.${id}`, patch, 'return=minimal');
}

export function profileToUser(profile: ProfileRow): User {
  const title =
    profile.title ||
    (profile.role === 'master' ? 'Administrador Master' : profile.role === 'leader' ? 'Líder' : 'Voluntário');
  return {
    name: profile.name || profile.email.split('@')[0],
    email: profile.email,
    role: profile.role,
    title,
    volunteerId: profile.volunteer_id ?? undefined,
    departmentIds: profile.department_ids?.length ? profile.department_ids : undefined,
  };
}

/* ------------------------- estado <-> linhas do banco ------------------------- */

export interface SyncState {
  settings: Settings;
  departments: Department[];
  positions: Position[];
  volunteers: Volunteer[];
  events: ChurchEvent[];
  songs: ChurchSong[];
  globalSongs: GlobalSong[];
  moods: MoodEntry[];
  teams: Team[];
  tags: Tag[];
  notifications: AppNotification[];
}

export const TABLES = [
  'app_settings', 'departments', 'positions', 'teams', 'tags', 'volunteers', 'volunteer_notes',
  'events', 'songs', 'global_songs', 'notifications', 'assignments', 'swaps', 'moods',
] as const;
export type TableName = (typeof TABLES)[number];

export interface Row {
  id: string;
  data: any;
  event_id?: string;
  volunteer_id?: string;
  updated_at?: string;
}
export type RowStore = Record<TableName, Map<string, Row>>;

export const emptyRowStore = (): RowStore =>
  Object.fromEntries(TABLES.map((t) => [t, new Map<string, Row>()])) as RowStore;

const simple = <T extends { id: string }>(items: T[]): Row[] => items.map((item) => ({ id: item.id, data: item }));

/** Converte o estado do app em linhas de tabela. */
export function stateToRows(s: SyncState): Record<TableName, Row[]> {
  const notes: Row[] = [];
  const volunteers: Row[] = s.volunteers.map((v) => {
    const { notes: note, ...rest } = v;
    if (note) notes.push({ id: v.id, data: { notes: note } });
    return { id: v.id, data: rest };
  });
  const assignments: Row[] = [];
  const swaps: Row[] = [];
  const events: Row[] = s.events.map((e) => {
    const { assignments: asg, swaps: sw, ...rest } = e;
    for (const a of asg) assignments.push({ id: a.id, event_id: e.id, volunteer_id: a.volunteerId, data: a });
    for (const x of sw) swaps.push({ id: x.id, event_id: e.id, volunteer_id: x.volunteerId, data: x });
    return { id: e.id, data: rest };
  });
  return {
    app_settings: [{ id: 'main', data: s.settings }],
    departments: simple(s.departments),
    positions: simple(s.positions),
    teams: simple(s.teams),
    tags: simple(s.tags),
    volunteers,
    volunteer_notes: notes,
    events,
    songs: simple(s.songs),
    global_songs: simple(s.globalSongs),
    notifications: simple(s.notifications),
    assignments,
    swaps,
    moods: s.moods.map((m) => ({ id: m.id, volunteer_id: m.volunteerId, data: m })),
  };
}

const values = (map: Map<string, Row>) => [...map.values()];

/** Monta o estado do app a partir das linhas guardadas. */
export function rowsToState(store: RowStore, defaults: Settings): SyncState {
  const notes = new Map(values(store.volunteer_notes).map((r) => [r.id, r.data?.notes as string | undefined]));
  const assignmentsByEvent = new Map<string, Assignment[]>();
  for (const r of values(store.assignments)) {
    const list = assignmentsByEvent.get(r.event_id!) ?? [];
    list.push(r.data as Assignment);
    assignmentsByEvent.set(r.event_id!, list);
  }
  const swapsByEvent = new Map<string, SwapRequest[]>();
  for (const r of values(store.swaps)) {
    const list = swapsByEvent.get(r.event_id!) ?? [];
    list.push(r.data as SwapRequest);
    swapsByEvent.set(r.event_id!, list);
  }
  const byDate = <T extends { date?: string; startTime?: string }>(a: T, b: T) =>
    `${a.date ?? ''}${a.startTime ?? ''}`.localeCompare(`${b.date ?? ''}${b.startTime ?? ''}`);
  const settingsRow = store.app_settings.get('main');
  return {
    settings: { ...defaults, ...(settingsRow?.data ?? {}) },
    departments: values(store.departments).map((r) => r.data as Department),
    positions: values(store.positions).map((r) => r.data as Position),
    teams: values(store.teams).map((r) => r.data as Team),
    tags: values(store.tags).map((r) => r.data as Tag),
    volunteers: values(store.volunteers).map((r) => {
      const v = r.data as Volunteer;
      const note = notes.get(r.id);
      return note ? { ...v, notes: note } : v;
    }),
    events: values(store.events)
      .map((r) => ({
        ...(r.data as ChurchEvent),
        assignments: assignmentsByEvent.get(r.id) ?? [],
        swaps: swapsByEvent.get(r.id) ?? [],
      }))
      .sort(byDate),
    songs: values(store.songs).map((r) => r.data as ChurchSong),
    globalSongs: values(store.global_songs).map((r) => r.data as GlobalSong),
    notifications: values(store.notifications)
      .map((r) => r.data as AppNotification)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    moods: values(store.moods).map((r) => r.data as MoodEntry),
  };
}

/** JSON com chaves ordenadas: o Postgres (jsonb) reordena as chaves, então comparamos de forma estável. */
export function stable(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map((v) => (v === undefined ? 'null' : stable(v))).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stable(obj[k])}`)
    .join(',')}}`;
}

const fingerprint = (row: Row) => stable([row.data, row.event_id ?? null, row.volunteer_id ?? null]);

export interface PushPlan {
  upserts: Partial<Record<TableName, Row[]>>;
  deletes: Partial<Record<TableName, string[]>>;
  empty: boolean;
}

/** Compara o estado atual com o que já está no servidor e diz o que precisa gravar. */
export function planPush(state: SyncState, store: RowStore, defaults: Settings): PushPlan {
  const rows = stateToRows(state);
  const plan: PushPlan = { upserts: {}, deletes: {}, empty: true };
  for (const table of TABLES) {
    const known = store[table];
    const seen = new Set<string>();
    for (const row of rows[table]) {
      seen.add(row.id);
      const old = known.get(row.id);
      if (table === 'app_settings' && old && stable({ ...defaults, ...old.data }) === stable(row.data)) continue;
      if (!old || fingerprint(old) !== fingerprint(row)) {
        (plan.upserts[table] ??= []).push(row);
        plan.empty = false;
      }
    }
    for (const id of known.keys()) {
      if (!seen.has(id)) {
        (plan.deletes[table] ??= []).push(id);
        plan.empty = false;
      }
    }
  }
  return plan;
}

const CHUNK = 150;
const quoteIds = (ids: string[]) => ids.map((id) => `"${id.replace(/"/g, '')}"`).join(',');

/** Grava o plano no servidor e atualiza o armazém local de linhas. */
export async function pushPlan(plan: PushPlan, store: RowStore): Promise<void> {
  // apaga filhos antes do pai e grava o pai antes dos filhos
  for (const table of [...TABLES].reverse()) {
    const ids = plan.deletes[table];
    if (!ids?.length) continue;
    for (let i = 0; i < ids.length; i += CHUNK) {
      const part = ids.slice(i, i + CHUNK);
      await rest('DELETE', `${table}?id=in.(${encodeURIComponent(quoteIds(part))})`, undefined, 'return=minimal');
    }
    for (const id of ids) store[table].delete(id);
  }
  for (const table of TABLES) {
    const rows = plan.upserts[table];
    if (!rows?.length) continue;
    for (let i = 0; i < rows.length; i += CHUNK) {
      const part = rows.slice(i, i + CHUNK);
      await rest('POST', `${table}?on_conflict=id`, part, 'resolution=merge-duplicates,return=minimal');
    }
    for (const row of rows) store[table].set(row.id, row);
  }
}

/* --------------------------- leitura (completa/incremental) --------------------------- */

export interface PullMarks {
  [table: string]: string | undefined;
}

/** Lê tudo (marks vazio) ou só o que mudou desde a última leitura. Devolve true se algo mudou. */
export async function pullInto(store: RowStore, marks: PullMarks): Promise<boolean> {
  let changed = false;
  await Promise.all(
    TABLES.map(async (table) => {
      const since = marks[table];
      const filter = since ? `&updated_at=gte.${encodeURIComponent(since)}` : '';
      const fresh = await rest<Row[]>('GET', `${table}?select=*${filter}&order=updated_at.asc&limit=5000`);
      for (const row of fresh) {
        const old = store[table].get(row.id);
        if (!old || fingerprint(old) !== fingerprint(row)) changed = true;
        store[table].set(row.id, row);
        if (!marks[`max_${table}`] || (row.updated_at ?? '') > marks[`max_${table}`]!) {
          marks[`max_${table}`] = row.updated_at;
        }
      }
      if (since) {
        // detecta exclusões feitas por outras pessoas
        const ids = await rest<{ id: string }[]>('GET', `${table}?select=id&limit=20000`);
        const alive = new Set(ids.map((r) => r.id));
        for (const id of [...store[table].keys()]) {
          if (!alive.has(id)) {
            store[table].delete(id);
            changed = true;
          }
        }
      }
    }),
  );
  // próxima leitura parte de 5s antes do maior carimbo visto (margem contra relógios)
  for (const table of TABLES) {
    const max = marks[`max_${table}`];
    if (max) marks[table] = new Date(new Date(max).getTime() - 5000).toISOString();
    else if (!marks[table]) marks[table] = new Date(Date.now() - 60_000).toISOString();
  }
  return changed;
}
