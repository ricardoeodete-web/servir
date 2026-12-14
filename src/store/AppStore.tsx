import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  Assignment,
  AssignmentStatus,
  BlockedDate,
  ChurchEvent,
  ChurchSong,
  Department,
  EventNeed,
  EventStatus,
  GlobalSong,
  Mood,
  Position,
  SetlistItem,
  Tag,
  Team,
  AppNotification,
  Settings,
  ToastMessage,
  User,
  Volunteer,
  VolunteerStage,
} from '../types';
import {
  ORG_ID,
  departments as seedDepartments,
  events as seedEvents,
  globalSongsSeed,
  moods as seedMoods,
  positions as seedPositions,
  settings as seedSettings,
  songs as seedSongs,
  tags as seedTags,
  notifications as seedNotifications,
  teams as seedTeams,
  toSetlistItem,
  volunteers as seedVolunteers,
} from '../data/seed';
import { deptSettings } from '../lib/org';
import * as cloud from '../lib/cloud';
import { addDaysISO, addMonths, parseISO, toISODate, uid } from '../lib/utils';

const STORAGE_KEY = 'servir-app-state-v1';
const STATE_VERSION = 6;

declare global {
  interface Window {
    __servirDirty?: boolean;
  }
}

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

interface AppState {
  version: number;
  user: User | null;
  settings: Settings;
  departments: Department[];
  positions: Position[];
  volunteers: Volunteer[];
  events: ChurchEvent[];
  songs: ChurchSong[];
  globalSongs: GlobalSong[];
  moods: typeof seedMoods;
  teams: Team[];
  tags: Tag[];
  notifications: AppNotification[];
}

const USERS: Record<'master' | 'leader' | 'volunteer', User> = {
  master: {
    name: 'Daniel Almeida',
    email: 'daniel@servir.app',
    role: 'master',
    title: 'Administrador Master',
  },
  leader: {
    name: 'Ana Paula Ferreira',
    email: 'ana.paula@servir.app',
    role: 'leader',
    title: 'Líder de Louvor',
    departmentIds: ['louvor'],
  },
  volunteer: {
    name: 'Mariana Souza',
    email: 'mariana@servir.app',
    role: 'volunteer',
    title: 'Voluntário · Louvor',
    volunteerId: 'v3',
  },
};

function initialState(): AppState {
  return {
    version: STATE_VERSION,
    user: null,
    settings: clone(seedSettings),
    departments: clone(seedDepartments),
    positions: clone(seedPositions),
    volunteers: clone(seedVolunteers),
    events: clone(seedEvents),
    songs: clone(seedSongs),
    globalSongs: clone(globalSongsSeed),
    moods: clone(seedMoods),
    teams: clone(seedTeams),
    tags: clone(seedTags),
    notifications: clone(seedNotifications),
  };
}

/** Modo nuvem (Supabase): começa vazio e só preenche depois do login. */
function emptyCloudState(): AppState {
  return {
    version: STATE_VERSION,
    user: null,
    settings: clone(seedSettings),
    departments: [],
    positions: [],
    volunteers: [],
    events: [],
    songs: [],
    globalSongs: [],
    moods: [],
    teams: [],
    tags: [],
    notifications: [],
  };
}

function loadState(): AppState {
  if (cloud.cloudEnabled()) return emptyCloudState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed.version === STATE_VERSION) return parsed;
    }
  } catch {
    // ignora storage corrompido
  }
  return initialState();
}

function autoConfirmFor(
  s: Pick<AppState, 'departments' | 'positions' | 'settings'>,
  positionId: string,
): boolean {
  const position = s.positions.find((p) => p.id === positionId);
  const department = s.departments.find((d) => d.id === position?.departmentId);
  return deptSettings(department, s.settings).autoConfirm;
}

function makeNotification(
  subject: string,
  body: string,
  kind: AppNotification['kind'],
  read = false,
): AppNotification {
  return { id: uid('ntf'), subject, body, kind, read, createdAt: new Date().toISOString() };
}

/** Respeita dias da semana e períodos (manhã/tarde/noite) cadastrados na disponibilidade. */
function availableOn(v: Volunteer, date: string, startTime: string): boolean {
  const cfg = v.weekAvailability?.[new Date(`${date}T12:00:00`).getDay()];
  if (!cfg) return true;
  if (!cfg.on) return false;
  if (!cfg.periods.length || cfg.periods.includes('dia_inteiro')) return true;
  const hour = parseInt(startTime?.slice(0, 2) ?? '', 10);
  if (Number.isNaN(hour)) return true;
  const period = hour < 12 ? 'manha' : hour < 18 ? 'tarde' : 'noite';
  return cfg.periods.includes(period);
}

function planAutoSchedule(
  s: AppState,
  eventId: string,
): { created: Assignment[]; skipped: number } {
  const event = s.events.find((e) => e.id === eventId);
  if (!event) return { created: [], skipped: 0 };

  const month = event.date.slice(0, 7);
  const otherEvents = s.events.filter((e) => e.id !== eventId && e.status !== 'cancelada');
  const load = new Map<string, number>();
  for (const other of otherEvents) {
    if (other.date.slice(0, 7) !== month) continue;
    for (const assignment of other.assignments) {
      load.set(assignment.volunteerId, (load.get(assignment.volunteerId) ?? 0) + 1);
    }
  }
  const used = new Set(event.assignments.map((a) => a.volunteerId));
  const created: Assignment[] = [];
  let skipped = 0;

  // Prioridade: a posição da função na lista do voluntário (P1 = primeira função cadastrada).
  // Rodadas por prioridade: primeiro quem tem a função como P1, depois P2, P3...
  const maxPriority = s.volunteers.reduce((m, v) => Math.max(m, v.positionIds.length), 1);
  const leaderDepts = s.user?.role === 'leader' && s.user.departmentIds?.length ? s.user.departmentIds : null;
  const sameDayElsewhere = (volunteerId: string) =>
    otherEvents.some((e) => e.date === event.date && e.assignments.some((a) => a.volunteerId === volunteerId));
  const filledFor = (positionId: string) =>
    event.assignments.filter((a) => a.positionId === positionId).length +
    created.filter((a) => a.positionId === positionId).length;

  for (let priority = 0; priority < maxPriority; priority++) {
    for (const need of event.needs) {
      while (filledFor(need.positionId) < need.count) {
        const candidates = s.volunteers
          .filter(
            (v) =>
              v.active &&
              (!s.settings.roleValidation || v.stage === 'validado') &&
              v.positionIds.indexOf(need.positionId) === priority &&
              !(s.settings.roleValidation && v.roleStatus?.[need.positionId] === 'em_triagem') &&
              !v.blockedDates.some((bd) => bd.date === event.date) &&
              availableOn(v, event.date, event.startTime) &&
              !used.has(v.id) &&
              !sameDayElsewhere(v.id) &&
              (!leaderDepts || v.departmentIds.some((d) => leaderDepts.includes(d))),
          )
          .sort(
            (x, y) =>
              (load.get(x.id) ?? 0) - (load.get(y.id) ?? 0) ||
              x.points - y.points ||
              x.name.localeCompare(y.name),
          );
        const chosen = candidates[0];
        if (!chosen) break;
        used.add(chosen.id);
        load.set(chosen.id, (load.get(chosen.id) ?? 0) + 1);
        created.push({
          id: uid('asg'),
          volunteerId: chosen.id,
          positionId: need.positionId,
          note: need.note,
          status: autoConfirmFor(s, need.positionId) ? 'confirmado' : 'pendente',
          notified: false,
        });
      }
    }
  }
  for (const need of event.needs) {
    skipped += Math.max(0, need.count - filledFor(need.positionId));
  }
  return { created, skipped };
}

const subLocationNote = (positionId: string): string | undefined => {
  if (positionId === 'bercario') return 'Berçário · 0 a 2 anos';
  if (positionId === 'infantil1') return 'Sala 3 a 5 anos';
  if (positionId === 'infantil2') return 'Sala 6 a 8 anos';
  if (positionId === 'estacionamento') return 'Portão principal';
  if (positionId === 'projecao') return 'Telão principal';
  return undefined;
};

function buildNeeds(positions: Position[], departmentIds: string[]): EventNeed[] {
  return positions
    .filter((p) => departmentIds.includes(p.departmentId))
    .map((p) => ({
      positionId: p.id,
      count: p.id === 'vocal' || p.id === 'recepcao' ? 2 : 1,
      note: subLocationNote(p.id),
    }));
}

export interface EventDraft {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  departmentIds: string[];
  notes?: string;
  dressCode?: string;
  recurrence: 'none' | 'weekly' | 'biweekly' | 'monthly';
  until?: string;
}

export interface NewVolunteerInput {
  name: string;
  email: string;
  phone: string;
  birthday: string;
  departmentIds: string[];
  positionIds: string[];
  tags: string[];
  stage: VolunteerStage;
  active?: boolean;
}

export interface CloudApi {
  enabled: boolean;
  /** off = modo demonstração; loading = entrando; out = precisa entrar; ready = conectado */
  status: 'off' | 'loading' | 'out' | 'ready';
  syncing: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<'ok' | 'confirm'>;
  recover: (email: string) => Promise<void>;
  importDemo: () => void;
}

interface AppContextValue {
  state: AppState;
  toasts: ToastMessage[];
  toast: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  login: (role: 'master' | 'leader' | 'volunteer') => void;
  logout: () => void;
  resetDemo: () => void;
  cloud: CloudApi;
  updateSettings: (patch: Partial<Settings>) => void;
  addVolunteer: (input: NewVolunteerInput) => void;
  updateVolunteer: (id: string, patch: Partial<Volunteer>) => void;
  deleteVolunteer: (id: string) => void;
  advanceStage: (id: string) => void;
  setVolunteerBlockedDates: (id: string, dates: BlockedDate[]) => void;
  createEvents: (draft: EventDraft) => number;
  cloneEvent: (eventId: string, newDate: string) => string | null;
  updateEvent: (eventId: string, patch: Partial<ChurchEvent>) => void;
  setEventStatus: (eventId: string, status: EventStatus) => void;
  addNeed: (eventId: string, positionId: string, note?: string) => void;
  autoSchedule: (eventId: string) => { assigned: number; skipped: number };
  autoScheduleMany: (eventIds: string[]) => { assigned: number; skipped: number };
  markReminderSent: (eventId: string, assignmentId: string, stage: 1 | 2) => void;
  notifyVolunteers: (eventIds: string[]) => number;
  clearAssignments: (eventIds: string[]) => void;
  markNotificationRead: (id: string, read?: boolean) => void;
  markAllNotificationsRead: () => void;
  assignVolunteer: (
    eventId: string,
    positionId: string,
    volunteerId: string,
    opts?: { note?: string; addPosition?: 'event' | 'all' },
  ) => boolean;
  removeAssignment: (eventId: string, assignmentId: string) => void;
  setAssignmentStatus: (eventId: string, assignmentId: string, status: AssignmentStatus) => void;
  checkIn: (eventId: string, assignmentId: string) => void;
  requestSwap: (eventId: string, assignmentId: string, reason: string) => void;
  resolveSwap: (
    eventId: string,
    swapId: string,
    action: 'aprovar' | 'recusar',
    substituteId?: string,
  ) => void;
  addSong: (input: Omit<ChurchSong, 'id' | 'organization_id' | 'times_played'>) => string;
  updateSong: (id: string, patch: Partial<ChurchSong>) => void;
  deleteSong: (id: string) => void;
  cacheGlobalSong: (input: Omit<GlobalSong, 'id' | 'created_at' | 'updated_at'>) => GlobalSong;
  addSongToEvent: (eventId: string, songId: string) => void;
  addSetlistItem: (eventId: string, item: SetlistItem) => void;
  removeSetlistItem: (eventId: string, itemId: string) => void;
  moveSetlistItem: (eventId: string, itemId: string, direction: -1 | 1) => void;
  addTimelineItem: (eventId: string, item: Omit<ChurchEvent['timeline'][number], 'id'>) => void;
  removeTimelineItem: (eventId: string, itemId: string) => void;
  addMood: (mood: Mood, note: string, wantsTalk: boolean) => void;
  addDepartment: (input: Pick<Department, 'name' | 'color' | 'icon' | 'description'>) => string;
  updateDepartment: (id: string, patch: Partial<Department>) => void;
  deleteDepartment: (id: string) => void;
  addPosition: (input: Omit<Position, 'id'>) => string;
  updatePosition: (id: string, patch: Partial<Position>) => void;
  deletePosition: (id: string) => void;
  saveTeam: (team: Omit<Team, 'id'> & { id?: string }) => void;
  deleteTeam: (id: string) => void;
  saveTag: (tag: Omit<Tag, 'id'> & { id?: string }) => void;
  deleteTag: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function seriesDates(draft: EventDraft): string[] {
  if (draft.recurrence === 'none' || !draft.until) return [draft.date];
  const dates: string[] = [];
  let current = draft.date;
  let guard = 0;
  while (current <= draft.until && guard < 52) {
    dates.push(current);
    if (draft.recurrence === 'weekly') current = addDaysISO(current, 7);
    else if (draft.recurrence === 'biweekly') current = addDaysISO(current, 14);
    else {
      const base = parseISO(draft.date);
      const next = addMonths(base, (guard + 1) * 1);
      next.setDate(parseISO(draft.date).getDate());
      current = toISODate(next);
    }
    guard += 1;
  }
  return dates.length ? dates : [draft.date];
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(loadState);
  const stateRef = useRef(state);
  stateRef.current = state;
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const cloudOn = useMemo(() => cloud.cloudEnabled(), []);
  const [cloudStatus, setCloudStatus] = useState<CloudApi['status']>(
    cloudOn ? (cloud.hasSession() ? 'loading' : 'out') : 'off',
  );
  const [syncing, setSyncing] = useState(false);
  const rowsRef = useRef<cloud.RowStore>(cloud.emptyRowStore());
  const marksRef = useRef<cloud.PullMarks>({});
  const hydratedRef = useRef(false);
  const busyRef = useRef(false);
  const pushTimer = useRef<number | undefined>(undefined);
  const pollTimer = useRef<number | undefined>(undefined);
  const failedRef = useRef(false);

  const applyServerRows = useCallback((user?: User) => {
    const synced = cloud.rowsToState(rowsRef.current, seedSettings);
    setState((prev) => ({ ...prev, ...synced, user: user ?? prev.user }));
  }, []);

  const stopPolling = useCallback(() => {
    window.clearInterval(pollTimer.current);
    window.clearTimeout(pushTimer.current);
    pollTimer.current = undefined;
  }, []);

  const fullReload = useCallback(async () => {
    rowsRef.current = cloud.emptyRowStore();
    marksRef.current = {};
    await cloud.pullInto(rowsRef.current, marksRef.current);
    applyServerRows();
  }, [applyServerRows]);

  const startPolling = useCallback(() => {
    window.clearInterval(pollTimer.current);
    pollTimer.current = window.setInterval(async () => {
      if (busyRef.current || document.hidden || window.__servirDirty) return;
      busyRef.current = true;
      try {
        const changed = await cloud.pullInto(rowsRef.current, marksRef.current);
        if (changed && !window.__servirDirty) applyServerRows();
      } catch (error) {
        if (error instanceof cloud.CloudError && error.status === 401) {
          cloud.signOut();
          stopPolling();
          hydratedRef.current = false;
          setState(emptyCloudState());
          setCloudStatus('out');
        }
      } finally {
        busyRef.current = false;
      }
    }, 30000);
  }, [applyServerRows, stopPolling]);

  const bootCloud = useCallback(async () => {
    setCloudStatus('loading');
    try {
      const profile = await cloud.fetchOwnProfile();
      if (!profile) throw new cloud.CloudError('Perfil não encontrado. Rode o arquivo schema.sql no Supabase.');
      rowsRef.current = cloud.emptyRowStore();
      marksRef.current = {};
      await cloud.pullInto(rowsRef.current, marksRef.current);
      hydratedRef.current = false;
      // Conta criada sem vínculo (cadastro de voluntário feito depois, ou antes
      // da correção do banco): liga pelo e-mail igual e guarda o vínculo.
      if (!profile.volunteer_id && profile.email) {
        const email = profile.email.trim().toLowerCase();
        const match = [...rowsRef.current.volunteers.values()].find((row) => {
          const data = (row.data ?? {}) as { email?: string };
          return String(data.email ?? '').trim().toLowerCase() === email;
        });
        if (match) {
          profile.volunteer_id = match.id;
          void cloud.updateProfile(profile.id, { volunteer_id: match.id }).catch(() => undefined);
        }
      }
      applyServerRows(cloud.profileToUser(profile));
      window.setTimeout(() => {
        hydratedRef.current = true;
      }, 0);
      setCloudStatus('ready');
      startPolling();
    } catch (error) {
      cloud.signOut();
      setCloudStatus('out');
      throw error;
    }
  }, [applyServerRows, startPolling]);

  // retoma a sessão salva ao abrir o app
  useEffect(() => {
    if (cloudOn && cloud.hasSession()) {
      bootCloud().catch(() => undefined);
    }
    return stopPolling;
  }, [cloudOn, bootCloud, stopPolling]);

  // grava no Supabase tudo o que mudou (com pequena espera para juntar alterações)
  useEffect(() => {
    if (!cloudOn || !hydratedRef.current || cloudStatus !== 'ready') return;
    const plan = cloud.planPush(state, rowsRef.current, seedSettings);
    window.__servirDirty = !plan.empty;
    if (plan.empty) return;
    window.clearTimeout(pushTimer.current);
    pushTimer.current = window.setTimeout(async () => {
      const latest = cloud.planPush(stateRef.current, rowsRef.current, seedSettings);
      if (latest.empty) {
        window.__servirDirty = false;
        return;
      }
      setSyncing(true);
      busyRef.current = true;
      try {
        await cloud.pushPlan(latest, rowsRef.current);
        failedRef.current = false;
      } catch (error) {
        if (!failedRef.current) {
          failedRef.current = true;
          const msg = error instanceof cloud.CloudError ? error.message : 'erro desconhecido';
          toast(`Não foi possível salvar na nuvem (${msg}). Recarregando os dados do servidor.`, 'error');
        }
        try {
          await fullReload();
        } catch {
          // sem conexão: tenta de novo na próxima alteração
        }
      } finally {
        busyRef.current = false;
        setSyncing(false);
        window.__servirDirty = !cloud.planPush(stateRef.current, rowsRef.current, seedSettings).empty;
      }
    }, 600);
  }, [state, cloudOn, cloudStatus, fullReload]);

  useEffect(() => {
    if (cloudOn) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // sem persistência disponível
    }
  }, [state, cloudOn]);

  useEffect(() => {
    document.documentElement.style.setProperty('--brand', state.settings.primaryColor);
    const hex = state.settings.primaryColor.replace('#', '');
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      document.documentElement.style.setProperty('--brand-rgb', `${r}, ${g}, ${b}`);
    }
  }, [state.settings.primaryColor]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (text: string, type: ToastMessage['type'] = 'success') => {
      const id = uid('toast');
      setToasts((prev) => [...prev.slice(-3), { id, text, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    [],
  );

  const login = useCallback((role: 'master' | 'leader' | 'volunteer') => {
    if (cloudOn) return; // com Supabase só vale a conta real
    setState((prev) => ({ ...prev, user: clone(USERS[role]) }));
  }, [cloudOn]);

  const logout = useCallback(() => {
    if (cloudOn) {
      cloud.signOut();
      stopPolling();
      hydratedRef.current = false;
      window.__servirDirty = false;
      setState(emptyCloudState());
      setCloudStatus('out');
      return;
    }
    setState((prev) => ({ ...prev, user: null }));
  }, [cloudOn, stopPolling]);

  const resetDemo = useCallback(() => {
    if (cloudOn) return; // nunca sobrescreve os dados reais
    setState(initialState());
    toast('Dados de demonstração restaurados.', 'info');
  }, [toast, cloudOn]);

  const cloudApi = useMemo<CloudApi>(
    () => ({
      enabled: cloudOn,
      status: cloudStatus,
      syncing,
      signIn: async (email, password) => {
        await cloud.signIn(email.trim(), password);
        await bootCloud();
      },
      signUp: async (name, email, password) => {
        const result = await cloud.signUp(email.trim(), password, name.trim());
        if (result === 'ok') await bootCloud();
        return result;
      },
      recover: (email) => cloud.recoverPassword(email.trim()),
      importDemo: () => {
        const demo = initialState();
        setState((prev) => ({
          ...prev,
          departments: demo.departments,
          positions: demo.positions,
          volunteers: demo.volunteers,
          events: demo.events,
          songs: demo.songs,
          globalSongs: demo.globalSongs,
          moods: demo.moods,
          teams: demo.teams,
          tags: demo.tags,
          notifications: demo.notifications,
          settings: { ...demo.settings, ...prev.settings },
        }));
        toast('Dados de demonstração importados. Eles serão gravados no Supabase.', 'info');
      },
    }),
    [cloudOn, cloudStatus, syncing, bootCloud, toast],
  );

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const addVolunteer = useCallback(
    (input: NewVolunteerInput) => {
      const volunteer: Volunteer = {
        id: uid('vol'),
        name: input.name,
        email: input.email,
        phone: input.phone,
        birthday: input.birthday,
        departmentIds: input.departmentIds,
        positionIds: input.positionIds,
        tags: input.tags,
        stage: input.stage,
        active: input.active ?? true,
        points: 0,
        joinedAt: toISODate(new Date()),
        blockedDates: [],
      };
      setState((prev) => ({ ...prev, volunteers: [...prev.volunteers, volunteer] }));
      toast('Voluntário cadastrado com sucesso.');
    },
    [toast],
  );

  const updateVolunteer = useCallback((id: string, patch: Partial<Volunteer>) => {
    setState((prev) => ({
      ...prev,
      volunteers: prev.volunteers.map((v) => (v.id === id ? { ...v, ...patch } : v)),
    }));
  }, []);

  const deleteVolunteer = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        volunteers: prev.volunteers.filter((v) => v.id !== id),
        teams: prev.teams.map((t) => ({ ...t, volunteerIds: t.volunteerIds.filter((x) => x !== id) })),
        settings: { ...prev.settings, adminIds: prev.settings.adminIds.filter((x) => x !== id) },
        events: prev.events.map((e) => {
          const removed = e.assignments.filter((a) => a.volunteerId === id).map((a) => a.id);
          return {
            ...e,
            assignments: e.assignments.filter((a) => a.volunteerId !== id),
            swaps: e.swaps.filter((s) => !removed.includes(s.assignmentId)),
          };
        }),
      }));
      toast('Voluntário excluído.', 'info');
    },
    [toast],
  );

  const advanceStage = useCallback(
    (id: string) => {
      const order: VolunteerStage[] = ['triagem', 'a_validar', 'validado'];
      setState((prev) => ({
        ...prev,
        volunteers: prev.volunteers.map((v) => {
          if (v.id !== id) return v;
          const index = order.indexOf(v.stage);
          const next = order[Math.min(order.length - 1, index + 1)];
          return { ...v, stage: next };
        }),
      }));
      toast('Etapa de validação atualizada.');
    },
    [toast],
  );

  const setVolunteerBlockedDates = useCallback((id: string, dates: BlockedDate[]) => {
    setState((prev) => ({
      ...prev,
      volunteers: prev.volunteers.map((v) => (v.id === id ? { ...v, blockedDates: dates } : v)),
      notifications: [
        makeNotification(
          'O bloqueio de datas mudou 📅',
          `${prev.volunteers.find((v) => v.id === id)?.name ?? 'Um voluntário'} atualizou as datas em que não pode servir (${dates.length} data(s) bloqueada(s)).`,
          'bloqueio',
        ),
        ...prev.notifications,
      ],
    }));
  }, []);

  const createEvents = useCallback(
    (draft: EventDraft): number => {
      const dates = seriesDates(draft);
      const seriesId = dates.length > 1 ? `serie_${uid('s')}` : undefined;
      const departments =
        state.user?.role === 'leader' && state.user.departmentIds?.length
          ? draft.departmentIds.filter((d) => state.user?.departmentIds?.includes(d))
          : draft.departmentIds;
      const effectiveDepartments = departments.length ? departments : draft.departmentIds;

      const newEvents: ChurchEvent[] = dates.map((date) => ({
        id: uid('ev'),
        title: draft.title,
        date,
        startTime: draft.startTime,
        endTime: draft.endTime,
        location: draft.location,
        departmentIds: effectiveDepartments,
        seriesId,
        status: 'rascunho',
        notes: draft.notes,
        dressCode: draft.dressCode,
        needs: buildNeeds(state.positions, effectiveDepartments),
        assignments: [],
        swaps: [],
        setlist: [],
        timeline: [],
      }));

      setState((prev) => ({ ...prev, events: [...prev.events, ...newEvents] }));
      toast(
        dates.length > 1
          ? `${dates.length} eventos criados na recorrência.`
          : 'Evento criado como rascunho.',
      );
      return dates.length;
    },
    [state.positions, state.user, toast],
  );

  const cloneEvent = useCallback(
    (eventId: string, newDate: string): string | null => {
      const source = state.events.find((e) => e.id === eventId);
      if (!source) return null;
      const copy: ChurchEvent = {
        ...clone(source),
        id: uid('ev'),
        date: newDate,
        seriesId: undefined,
        status: 'rascunho',
        swaps: [],
        assignments: source.assignments.map((a) => ({
          ...a,
          id: uid('asg'),
          status: 'pendente',
        })),
        setlist: source.setlist.map((item) => ({ ...item, id: uid('set') })),
        timeline: source.timeline.map((item) => ({ ...item, id: uid('tl') })),
      };
      setState((prev) => ({ ...prev, events: [...prev.events, copy] }));
      toast('Evento duplicado como rascunho.');
      return copy.id;
    },
    [state.events, toast],
  );

  const updateEvent = useCallback((eventId: string, patch: Partial<ChurchEvent>) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === eventId ? { ...e, ...patch } : e)),
    }));
  }, []);

  const setEventStatus = useCallback(
    (eventId: string, status: EventStatus) => {
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) => {
          if (e.id !== eventId) return e;
          const assignments =
            status === 'publicada'
              ? e.assignments.map((a) => {
                  const next = { ...a, notified: true };
                  return a.status === 'pendente' && autoConfirmFor(prev, a.positionId)
                    ? { ...next, status: 'confirmado' as AssignmentStatus }
                    : next;
                })
              : e.assignments;
          return { ...e, status, assignments };
        }),
      }));
      toast(
        status === 'publicada'
          ? 'Escala publicada e voluntários notificados.'
          : status === 'concluida'
            ? 'Evento concluído. Presenças registradas.'
            : status === 'cancelada'
              ? 'Evento cancelado.'
              : 'Escala voltou para rascunho.',
      );
    },
    [toast],
  );

  const addNeed = useCallback((eventId: string, positionId: string, note?: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) => {
        if (e.id !== eventId) return e;
        const existing = e.needs.find((n) => n.positionId === positionId && (n.note ?? '') === (note ?? ''));
        if (existing) {
          return {
            ...e,
            needs: e.needs.map((n) =>
              n.positionId === positionId && (n.note ?? '') === (note ?? '')
                ? { ...n, count: n.count + 1 }
                : n,
            ),
          };
        }
        return { ...e, needs: [...e.needs, { positionId, count: 1, note }] };
      }),
    }));
  }, []);

  const autoSchedule = useCallback(
    (eventId: string): { assigned: number; skipped: number } => {
      const { created, skipped } = planAutoSchedule(state, eventId);
      if (created.length) {
        setState((prev) => ({
          ...prev,
          events: prev.events.map((e) =>
            e.id === eventId ? { ...e, assignments: [...e.assignments, ...created] } : e,
          ),
          notifications: [
            makeNotification(
              'Escala automática',
              `${created.length} voluntário(s) foram escalados em ${state.events.find((e) => e.id === eventId)?.title ?? 'um evento'}.`,
              'escala',
            ),
            ...prev.notifications,
          ],
        }));
      }
      return { assigned: created.length, skipped };
    },
    [state],
  );

  /** Gera a escala automática de vários eventos em sequência, respeitando 1 escala por dia. */
  const autoScheduleMany = useCallback(
    (eventIds: string[]): { assigned: number; skipped: number } => {
      let assigned = 0;
      let skipped = 0;
      {
        let preview = stateRef.current;
        for (const id of eventIds) {
          const plan = planAutoSchedule(preview, id);
          assigned += plan.created.length;
          skipped += plan.skipped;
          if (plan.created.length) {
            preview = { ...preview, events: preview.events.map((e) => (e.id === id ? { ...e, assignments: [...e.assignments, ...plan.created] } : e)) };
          }
        }
      }
      setState((prev) => {
        let working = prev;
        for (const id of eventIds) {
          const plan = planAutoSchedule(working, id);
          if (plan.created.length) {
            working = {
              ...working,
              events: working.events.map((e) =>
                e.id === id ? { ...e, assignments: [...e.assignments, ...plan.created] } : e,
              ),
            };
          }
        }
        return working !== prev
          ? {
              ...working,
              notifications: [
                makeNotification(
                  'Escala automática',
                  `${assigned} voluntário(s) foram escalados em ${eventIds.length} evento(s).`,
                  'escala',
                ),
                ...working.notifications,
              ],
            }
          : working;
      });
      return { assigned, skipped };
    },
    [],
  );

  /** Marca como notificados os escalados dos eventos e registra na central de notificações. */
  const markReminderSent = useCallback((eventId: string, assignmentId: string, stage: 1 | 2) => {
    const stamp = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) =>
        e.id !== eventId
          ? e
          : {
              ...e,
              assignments: e.assignments.map((a) =>
                a.id === assignmentId
                  ? { ...a, reminders: { ...a.reminders, [stage === 1 ? 'r1' : 'r2']: stamp } }
                  : a,
              ),
            },
      ),
    }));
  }, []);

  const notifyVolunteers = useCallback(
    (eventIds: string[]): number => {
      const count = stateRef.current.events
        .filter((e) => eventIds.includes(e.id))
        .reduce((t, e) => t + e.assignments.filter((a) => a.notified === false).length, 0);
      setState((prev) => {
        const events = prev.events.map((e) => {
          if (!eventIds.includes(e.id)) return e;
          return {
            ...e,
            assignments: e.assignments.map((a) => (a.notified === false ? { ...a, notified: true } : a)),
          };
        });
        return count
          ? {
              ...prev,
              events,
              notifications: [
                makeNotification(
                  'Voluntários notificados',
                  `${count} voluntário(s) receberam o aviso de escala de ${eventIds.length} evento(s).`,
                  'escala',
                ),
                ...prev.notifications,
              ],
            }
          : prev;
      });
      toast(
        count
          ? `${count} voluntário(s) notificado(s).`
          : 'Todos os escalados já foram notificados.',
        count ? 'success' : 'info',
      );
      return count;
    },
    [toast],
  );

  const clearAssignments = useCallback(
    (eventIds: string[]) => {
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          eventIds.includes(e.id)
            ? {
                ...e,
                assignments: e.assignments.filter((a) => a.status === 'checkin'),
                swaps: [],
              }
            : e,
        ),
      }));
      toast('Escalas limpas. Quem já fez check-in foi mantido.', 'info');
    },
    [toast],
  );

  const markNotificationRead = useCallback((id: string, read = true) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const assignVolunteer = useCallback(
    (
      eventId: string,
      positionId: string,
      volunteerId: string,
      opts?: { note?: string; addPosition?: 'event' | 'all' },
    ): boolean => {
      const event = state.events.find((e) => e.id === eventId);
      const volunteer = state.volunteers.find((v) => v.id === volunteerId);
      const position = state.positions.find((p) => p.id === positionId);
      if (!event || !volunteer || !position) return false;

      if (event.assignments.some((a) => a.volunteerId === volunteerId)) {
        toast('Essa pessoa já está escalada neste evento.', 'error');
        return false;
      }

      const missingPosition = !volunteer.positionIds.includes(positionId);
      const addAll = missingPosition && opts?.addPosition === 'all';

      setState((prev) => ({
        ...prev,
        volunteers: addAll
          ? prev.volunteers.map((v) =>
              v.id === volunteerId
                ? {
                    ...v,
                    positionIds: [...v.positionIds, positionId],
                    departmentIds: Array.from(new Set([...v.departmentIds, position.departmentId])),
                  }
                : v,
            )
          : prev.volunteers,
        events: prev.events.map((e) =>
          e.id === eventId
            ? {
                ...e,
                assignments: [
                  ...e.assignments,
                  {
                    id: uid('asg'),
                    volunteerId,
                    positionId,
                    note: opts?.note,
                    status: autoConfirmFor(prev, positionId) ? 'confirmado' : 'pendente',
                    notified: false,
                  },
                ],
              }
            : e,
        ),
      }));

      if (addAll) {
        toast(`${volunteer.name} agora também é ${position.name}.`);
      } else {
        toast(`${volunteer.name} escalado(a) como ${position.name}.`);
      }
      return true;
    },
    [state.events, state.positions, state.volunteers, toast],
  );

  const removeAssignment = useCallback((eventId: string, assignmentId: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) =>
        e.id === eventId
          ? {
              ...e,
              assignments: e.assignments.filter((a) => a.id !== assignmentId),
              swaps: e.swaps.filter((s) => s.assignmentId !== assignmentId),
            }
          : e,
      ),
    }));
  }, []);

  const setAssignmentStatus = useCallback(
    (eventId: string, assignmentId: string, status: AssignmentStatus) => {
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eventId
            ? {
                ...e,
                assignments: e.assignments.map((a) =>
                  a.id === assignmentId ? { ...a, status } : a,
                ),
              }
            : e,
        ),
      }));
    },
    [],
  );

  const checkIn = useCallback(
    (eventId: string, assignmentId: string) => {
      let volunteerId: string | null = null;
      setState((prev) => {
        const event = prev.events.find((e) => e.id === eventId);
        const assignment = event?.assignments.find((a) => a.id === assignmentId);
        if (!event || !assignment) return prev;
        if (assignment.status === 'checkin') return prev;
        volunteerId = assignment.volunteerId;
        return {
          ...prev,
          events: prev.events.map((e) =>
            e.id === eventId
              ? {
                  ...e,
                  assignments: e.assignments.map((a) =>
                    a.id === assignmentId ? { ...a, status: 'checkin' as AssignmentStatus } : a,
                  ),
                }
              : e,
          ),
          volunteers: prev.volunteers.map((v) =>
            v.id === assignment.volunteerId ? { ...v, points: v.points + 10 } : v,
          ),
        };
      });
      if (volunteerId) toast('Check-in registrado. +10 pontos de engajamento.');
    },
    [toast],
  );

  const requestSwap = useCallback(
    (eventId: string, assignmentId: string, reason: string) => {
      const event = state.events.find((e) => e.id === eventId);
      const assignment = event?.assignments.find((a) => a.id === assignmentId);
      if (!event || !assignment) return;
      const position = state.positions.find((p) => p.id === assignment.positionId);
      const department = state.departments.find((d) => d.id === position?.departmentId);
      const rules = deptSettings(department, state.settings);
      if (!rules.allowSwaps) {
        toast(`O departamento ${department?.name ?? ''} não permite solicitações de troca.`, 'error');
        return;
      }
      const daysLeft = Math.ceil(
        (parseISO(event.date).getTime() - parseISO(toISODate(new Date())).getTime()) / 86400000,
      );
      if (daysLeft < rules.swapDays) {
        toast(`Trocas só podem ser pedidas até ${rules.swapDays} dia(s) antes do evento.`, 'error');
        return;
      }
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) => {
          if (e.id !== eventId) return e;
          return {
            ...e,
            swaps: [
              ...e.swaps,
              {
                id: uid('swap'),
                assignmentId,
                volunteerId: assignment.volunteerId,
                reason,
                createdAt: toISODate(new Date()),
                status: 'pendente',
              },
            ],
          };
        }),
      }));
      toast(
        rules.notifyLeadersSwap
          ? 'Solicitação de troca enviada. A liderança foi avisada.'
          : 'Solicitação de troca enviada para a liderança.',
        'info',
      );
    },
    [state.events, state.positions, state.departments, state.settings, toast],
  );

  const addDepartment = useCallback(
    (input: Pick<Department, 'name' | 'color' | 'icon' | 'description'>): string => {
      const id = uid('dep');
      setState((prev) => ({
        ...prev,
        departments: [
          ...prev.departments,
          { id, ...input, leaderIds: [], canScheduleMusic: false },
        ],
      }));
      toast('Departamento criado.');
      return id;
    },
    [toast],
  );

  const updateDepartment = useCallback((id: string, patch: Partial<Department>) => {
    setState((prev) => ({
      ...prev,
      departments: prev.departments.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }));
  }, []);

  const deleteDepartment = useCallback(
    (id: string) => {
      setState((prev) => {
        const positionIds = prev.positions.filter((p) => p.departmentId === id).map((p) => p.id);
        return {
          ...prev,
          departments: prev.departments.filter((d) => d.id !== id),
          positions: prev.positions.filter((p) => p.departmentId !== id),
          teams: prev.teams.map((t) => (t.departmentId === id ? { ...t, departmentId: undefined } : t)),
          volunteers: prev.volunteers.map((v) => ({
            ...v,
            departmentIds: v.departmentIds.filter((d) => d !== id),
            positionIds: v.positionIds.filter((p) => !positionIds.includes(p)),
          })),
          events: prev.events.map((e) => ({
            ...e,
            departmentIds: e.departmentIds.filter((d) => d !== id),
            needs: e.needs.filter((n) => !positionIds.includes(n.positionId)),
            assignments: e.assignments.filter((a) => !positionIds.includes(a.positionId)),
          })),
        };
      });
      toast('Departamento excluído.', 'info');
    },
    [toast],
  );

  const addPosition = useCallback(
    (input: Omit<Position, 'id'>): string => {
      const id = uid('pos');
      setState((prev) => ({ ...prev, positions: [...prev.positions, { id, ...input }] }));
      toast('Função criada.');
      return id;
    },
    [toast],
  );

  const updatePosition = useCallback((id: string, patch: Partial<Position>) => {
    setState((prev) => ({
      ...prev,
      positions: prev.positions.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  }, []);

  const deletePosition = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        positions: prev.positions.filter((p) => p.id !== id),
        volunteers: prev.volunteers.map((v) => ({
          ...v,
          positionIds: v.positionIds.filter((p) => p !== id),
        })),
        events: prev.events.map((e) => ({
          ...e,
          needs: e.needs.filter((n) => n.positionId !== id),
          assignments: e.assignments.filter((a) => a.positionId !== id),
        })),
      }));
      toast('Função excluída.', 'info');
    },
    [toast],
  );

  const saveTeam = useCallback(
    (team: Omit<Team, 'id'> & { id?: string }) => {
      setState((prev) => {
        if (team.id) {
          return {
            ...prev,
            teams: prev.teams.map((t) => (t.id === team.id ? ({ ...team, id: t.id } as Team) : t)),
          };
        }
        return { ...prev, teams: [...prev.teams, { ...team, id: uid('team') }] };
      });
      toast('Time salvo.');
    },
    [toast],
  );

  const deleteTeam = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, teams: prev.teams.filter((t) => t.id !== id) }));
      toast('Time excluído.', 'info');
    },
    [toast],
  );

  const saveTag = useCallback(
    (tag: Omit<Tag, 'id'> & { id?: string }) => {
      setState((prev) => {
        if (tag.id) {
          const old = prev.tags.find((t) => t.id === tag.id);
          const rename = old && old.name !== tag.name;
          const swap = (list: string[]) =>
            list.map((n) => (rename && n === old!.name ? tag.name : n));
          return {
            ...prev,
            tags: prev.tags.map((t) => (t.id === tag.id ? ({ ...tag, id: t.id } as Tag) : t)),
            volunteers: rename
              ? prev.volunteers.map((v) => ({ ...v, tags: swap(v.tags) }))
              : prev.volunteers,
            songs: rename ? prev.songs.map((s) => ({ ...s, tags: swap(s.tags) })) : prev.songs,
          };
        }
        return { ...prev, tags: [...prev.tags, { ...tag, id: uid('tag') }] };
      });
      toast('Tag salva.');
    },
    [toast],
  );

  const deleteTag = useCallback(
    (id: string) => {
      setState((prev) => {
        const old = prev.tags.find((t) => t.id === id);
        const drop = (list: string[]) => list.filter((n) => n !== old?.name);
        return {
          ...prev,
          tags: prev.tags.filter((t) => t.id !== id),
          volunteers: prev.volunteers.map((v) => ({ ...v, tags: drop(v.tags) })),
          songs: prev.songs.map((s) => ({ ...s, tags: drop(s.tags) })),
        };
      });
      toast('Tag excluída.', 'info');
    },
    [toast],
  );

  const resolveSwap = useCallback(
    (
      eventId: string,
      swapId: string,
      action: 'aprovar' | 'recusar',
      substituteId?: string,
    ) => {
      const event = state.events.find((e) => e.id === eventId);
      const swap = event?.swaps.find((s) => s.id === swapId);
      if (!event || !swap) return;

      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) => {
          if (e.id !== eventId) return e;
          const assignments =
            action === 'aprovar' && substituteId
              ? e.assignments.map((a) =>
                  a.id === swap.assignmentId
                    ? { ...a, volunteerId: substituteId, status: 'pendente' as AssignmentStatus }
                    : a,
                )
              : e.assignments;
          return {
            ...e,
            assignments,
            swaps: e.swaps.map((s) =>
              s.id === swapId ? { ...s, status: action === 'aprovar' ? 'aprovada' : 'recusada' } : s,
            ),
          };
        }),
      }));

      toast(
        action === 'aprovar'
          ? substituteId
            ? 'Troca aprovada e substituto escalado.'
            : 'Troca aprovada. Ajuste o substituto manualmente.'
          : 'Solicitação de troca recusada.',
        action === 'aprovar' ? 'success' : 'info',
      );
    },
    [state.events, toast],
  );

  const addSong = useCallback(
    (input: Omit<ChurchSong, 'id' | 'organization_id' | 'times_played'>): string => {
      const song: ChurchSong = {
        ...input,
        id: uid('song'),
        organization_id: ORG_ID,
        times_played: 0,
      };
      setState((prev) => ({ ...prev, songs: [song, ...prev.songs] }));
      toast('Música salva no repertório da igreja.');
      return song.id;
    },
    [toast],
  );

  const updateSong = useCallback((id: string, patch: Partial<ChurchSong>) => {
    setState((prev) => ({
      ...prev,
      songs: prev.songs.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  }, []);

  const deleteSong = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, songs: prev.songs.filter((s) => s.id !== id) }));
      toast('Música removida do repertório.', 'info');
    },
    [toast],
  );

  const cacheGlobalSong = useCallback(
    (input: Omit<GlobalSong, 'id' | 'created_at' | 'updated_at'>): GlobalSong => {
      const now = new Date().toISOString();
      const song: GlobalSong = {
        ...input,
        id: uid('global'),
        created_at: now,
        updated_at: now,
      };
      setState((prev) => ({ ...prev, globalSongs: [song, ...prev.globalSongs] }));
      return song;
    },
    [],
  );

  const addSongToEvent = useCallback(
    (eventId: string, songId: string) => {
      const song = state.songs.find((s) => s.id === songId);
      const event = state.events.find((e) => e.id === eventId);
      if (!song || !event) return;
      if (event.setlist.some((item) => item.songId === songId)) {
        toast('Essa música já está no setlist.', 'info');
        return;
      }
      const item = toSetlistItem(song);
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eventId ? { ...e, setlist: [...e.setlist, item] } : e,
        ),
        songs: prev.songs.map((s) =>
          s.id === songId
            ? {
                ...s,
                times_played: s.times_played + 1,
                last_played_at: event.date,
              }
            : s,
        ),
      }));
      toast(`"${song.title}" adicionada ao setlist.`);
    },
    [state.events, state.songs, toast],
  );

  const addSetlistItem = useCallback((eventId: string, item: SetlistItem) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) =>
        e.id === eventId ? { ...e, setlist: [...e.setlist, item] } : e,
      ),
    }));
  }, []);

  const removeSetlistItem = useCallback((eventId: string, itemId: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) =>
        e.id === eventId
          ? { ...e, setlist: e.setlist.filter((item) => item.id !== itemId) }
          : e,
      ),
    }));
  }, []);

  const moveSetlistItem = useCallback((eventId: string, itemId: string, direction: -1 | 1) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) => {
        if (e.id !== eventId) return e;
        const index = e.setlist.findIndex((item) => item.id === itemId);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= e.setlist.length) return e;
        const setlist = [...e.setlist];
        const [item] = setlist.splice(index, 1);
        setlist.splice(target, 0, item);
        return { ...e, setlist };
      }),
    }));
  }, []);

  const addTimelineItem = useCallback(
    (eventId: string, item: Omit<ChurchEvent['timeline'][number], 'id'>) => {
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eventId
            ? { ...e, timeline: [...e.timeline, { ...item, id: uid('tl') }] }
            : e,
        ),
      }));
    },
    [],
  );

  const removeTimelineItem = useCallback((eventId: string, itemId: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) =>
        e.id === eventId
          ? { ...e, timeline: e.timeline.filter((item) => item.id !== itemId) }
          : e,
      ),
    }));
  }, []);

  const addMood = useCallback(
    (mood: Mood, note: string, wantsTalk: boolean) => {
      const volunteerId = state.user?.volunteerId;
      if (!volunteerId) {
        toast('Apenas voluntários registram o termômetro.', 'info');
        return;
      }
      setState((prev) => ({
        ...prev,
        moods: [
          {
            id: uid('mood'),
            volunteerId,
            mood,
            note,
            wantsTalk,
            createdAt: toISODate(new Date()),
          },
          ...prev.moods,
        ],
      }));
      toast('Registro enviado. Obrigado por compartilhar!');
    },
    [state.user, toast],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      toasts,
      toast,
      dismissToast,
      login,
      logout,
      resetDemo,
      cloud: cloudApi,
      updateSettings,
      addVolunteer,
      updateVolunteer,
      advanceStage,
      setVolunteerBlockedDates,
      createEvents,
      cloneEvent,
      updateEvent,
      setEventStatus,
      addNeed,
      autoSchedule,
      assignVolunteer,
      removeAssignment,
      setAssignmentStatus,
      checkIn,
      requestSwap,
      resolveSwap,
      addSong,
      updateSong,
      deleteSong,
      cacheGlobalSong,
      addSongToEvent,
      addSetlistItem,
      removeSetlistItem,
      moveSetlistItem,
      addTimelineItem,
      removeTimelineItem,
      addMood,
      deleteVolunteer,
      autoScheduleMany, notifyVolunteers, markReminderSent, clearAssignments, markNotificationRead,
      markAllNotificationsRead,
      addDepartment, updateDepartment, deleteDepartment, addPosition, updatePosition,
      deletePosition, saveTeam, deleteTeam, saveTag, deleteTag,
    }),
    [
      state, toasts, toast, dismissToast, login, logout, resetDemo, cloudApi, updateSettings,
      addVolunteer, updateVolunteer, advanceStage, setVolunteerBlockedDates, createEvents,
      cloneEvent, updateEvent, setEventStatus, addNeed, autoSchedule, assignVolunteer,
      removeAssignment, setAssignmentStatus, checkIn, requestSwap, resolveSwap, addSong,
      updateSong, deleteSong, cacheGlobalSong, addSongToEvent, addSetlistItem,
      removeSetlistItem, moveSetlistItem, addTimelineItem, removeTimelineItem, addMood,
      deleteVolunteer,
      autoScheduleMany, notifyVolunteers, markReminderSent, clearAssignments, markNotificationRead,
      markAllNotificationsRead,
      addDepartment, updateDepartment, deleteDepartment, addPosition, updatePosition,
      deletePosition, saveTeam, deleteTeam, saveTag, deleteTag,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp precisa estar dentro de AppProvider');
  return ctx;
}
