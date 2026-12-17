// Camada de compatibilidade Firebase → Supabase (apps embutidos no Servir).
// Expõe a mesma API que os apps usam (auth + firestore) sobre o Supabase,
// nas tabelas deste app (prefixo), no formato id + data (jsonb) — mesmo
// desenho das tabelas do Servir. A RLS do Supabase vale para o usuário
// logado, substituindo as regras do Firestore.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://cftcemvosvphuuymkrmj.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_6vmRB6SV3K1B4MeSOKY1rQ_VUUtVw8I';
const PREFIX = 'followup_';
const PIN_RPC = 'validar_pin_followup';
const PIN_TABLE = null;
const PROOF_TABLE = 'followup_provas';


// Planta a sessão do Servir no armazenamento do cliente Supabase ANTES de
// criá-lo (mesmo projeto): assim o cliente já nasce logado, sem depender
// de setSession. Fontes: tokens do clique (bridge) ou sessão guardada.
function jwtValido(t) {
  return typeof t === 'string' && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(t);
}
function semearSessaoSupabase() {
  try {
    let tokens = null;
    let user = null;
    try {
      const b = JSON.parse(sessionStorage.getItem('servir:bridge') || 'null');
      if (b?.tokens) {
        tokens = b.tokens;
        user = { id: b.userId, email: b.email };
      }
    } catch {}
    if (!tokens) {
      const raw = localStorage.getItem('servir-supabase-session');
      if (raw) {
        const s = JSON.parse(raw);
        tokens = s;
        user = s?.user;
      }
    }
    if (!tokens?.access_token || !tokens?.refresh_token) return;
    // Token malformado plantado trava as consultas do cliente (refresh eterno): nunca semear lixo.
    if (!jwtValido(tokens.access_token) || !jwtValido(tokens.refresh_token)) {
      console.info('[servir-sso] tokens invalidos ignorados ao plantar sessao');
      return;
    }
    const ref = new URL(SUPABASE_URL).hostname.split('.')[0];
    localStorage.setItem(
      'sb-' + ref + '-auth-token',
      JSON.stringify({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        token_type: 'bearer',
        expires_at: tokens.expires_at ?? Math.floor(Date.now() / 1000) + 3600,
        user: user && user.id ? { id: user.id, email: user.email, aud: 'authenticated', role: 'authenticated' } : undefined,
      }),
    );
    console.info('[servir-sso] sessao plantada para o cliente Supabase');
  } catch (e) {
    console.info('[servir-sso] falha ao plantar sessao:', e && e.message ? e.message : e);
  }
}
semearSessaoSupabase();
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const AUTH = { currentUser: null };
let encerradoPeloApp = false;
function setCurrent(u) {
  AUTH.currentUser = u ? { uid: u.uid ?? u.id, email: u.email } : null;
  if (!u) { try { sessionStorage.removeItem('servir:bridge'); } catch {} }
  return AUTH.currentUser;
}

/* Login único com o Servir: importa a sessão do Servir (mesmo Supabase) e
   resolve o perfil deste app pelo e-mail/papel do Servir — sem pedir
   cadastro/senha de novo. Se não houver sessão do Servir, o login normal
   do app continua como antes. */
const PROFILE_TABLE = 'followup_usuarios';
const DEPT_KEY = 'boas vindas';
const DEPT_LABEL = 'Boas Vindas';
const APP_LABEL = 'FollowUp (Boas-Vindas)';
let bridge = null;
try { bridge = JSON.parse(sessionStorage.getItem('servir:bridge') || 'null'); } catch {}

if (!bridge?.email) {
  let temSessaoServir = false;
  try { temSessaoServir = !!localStorage.getItem('servir-supabase-session'); } catch {}
  if (!temSessaoServir && typeof location !== 'undefined') {
    const up = location.pathname.includes('/voluntarios/') ? '../../' : '../';
    location.replace(up);
  }
}

function ssoLog(m) { (window.__servirSsoLog ??= []).push(m); console.info("[servir-sso] " + m); }

async function importarSessaoServir() {
  const tentar = async (tokens) => {
    if (!tokens?.access_token || !tokens?.refresh_token) return false;
    if (!jwtValido(tokens.access_token) || !jwtValido(tokens.refresh_token)) return false;
    try {
      const { data, error } = await supabase.auth.setSession({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
      });
      ssoLog('setSession: ' + (error ? error.message : data.session ? 'ok' : 'sem sessao'));
      if (!error && data.session) return true;
    } catch (e) {
      ssoLog('setSession erro: ' + (e?.message ?? e));
    }
    try {
      const { data, error } = await supabase.auth.refreshSession({ refresh_token: tokens.refresh_token });
      ssoLog('refresh: ' + (error ? error.message : data.session ? 'ok' : 'sem sessao'));
      return !error && !!data.session;
    } catch (e) {
      ssoLog('refresh erro: ' + (e?.message ?? e));
      return false;
    }
  };
  // 1) tokens da ponte  2) sessão guardada no aparelho — com repetições em caso de falha de rede
  for (const espera of [0, 1200, 2500]) {
    if (espera) await new Promise((r) => setTimeout(r, espera));
    try {
      if (await tentar(bridge?.tokens)) return;
    } catch {}
    try {
      const raw = localStorage.getItem('servir-supabase-session');
      if (raw && (await tentar(JSON.parse(raw)))) return;
    } catch {}
  }
  // Importação falhou: remove a semente para o próximo carregamento nascer limpo.
  try {
    localStorage.removeItem('sb-' + new URL(SUPABASE_URL).hostname.split('.')[0] + '-auth-token');
  } catch {}
  // Sem sessão válida: entra como anônimo (mesmo banco) para não pedir
  // cadastro/senha de novo — o perfil é resolvido pelo e-mail/bridge.
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session && bridge?.email) {
      const anon = await supabase.auth.signInAnonymously().catch((e) => { ssoLog('anonimo erro: ' + (e?.message ?? e)); return null; });
      ssoLog('anonimo: ' + (anon?.data?.user ? 'ok' : 'sem sessao'));
    }
  } catch {}
}

function mostrarAvisoSessao() {
  if (window.__servirAviso) return;
  window.__servirAviso = true;
  const up = location.pathname.includes('/voluntarios/') ? '../../' : '../';
  const div = document.createElement('div');
  div.id = '__servirAviso';
  div.style.cssText = 'position:fixed;inset:auto 12px 12px 12px;z-index:99999;background:#171a2b;color:#fff;border-radius:14px;padding:14px 16px;font-family:system-ui,sans-serif;box-shadow:0 18px 40px rgba(0,0,0,.45);display:flex;gap:12px;align-items:center;flex-wrap:wrap';
  const logTxt = (window.__servirSsoLog || []).join(' · ');
  div.innerHTML =
    '<span style="flex:1;min-width:220px;font-size:14px;line-height:1.45">Não consegui entrar automaticamente com a sua conta do Servir. Feche e entre pelo botão no Servir, ou tente de novo:' +
    (logTxt ? '<br><small style="opacity:.75;font-size:11px;word-break:break-word">detalhes: ' + logTxt + '</small>' : '') +
    '</span>' +
    '<button id="__servirRetry" style="background:linear-gradient(135deg,#ff7a18,#f43f5e);color:#fff;border:0;font-weight:700;padding:9px 16px;border-radius:99px;cursor:pointer">Tentar de novo</button>' +
    '<a href="' + up + '" style="color:#93c5fd;font-size:13px">Voltar ao Servir</a>';
  document.body.appendChild(div);
  const btn = div.querySelector('#__servirRetry');
  if (btn) btn.addEventListener('click', () => location.reload());
}
const sessaoPronta = importarSessaoServir();
if (bridge?.email) setCurrent({ uid: bridge.userId, email: bridge.email });

function papelDoBridge() {
  const role = bridge?.role;
  if (!role) return null;
  if (PREFIX === 'kids_') return role === 'volunteer' ? 'voluntario' : 'admin';
  return role === 'master' ? 'admin' : role === 'leader' ? 'pastor' : 'voluntario';
}


function mostrarBloqueio() {
  if (window.__servirBloqueio) return;
  window.__servirBloqueio = true;
  const up = location.pathname.includes('/voluntarios/') ? '../../' : '../';
  const div = document.createElement('div');
  div.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(10,8,6,.96);display:grid;place-items:center;padding:20px;font-family:system-ui,sans-serif';
  div.innerHTML =
    '<div style="max-width:420px;text-align:center;color:#fff1e8">' +
    '<h2 style="margin:0 0 8px">Acesso restrito</h2>' +
    '<p style="margin:0 0 18px;line-height:1.5">Só pode entrar no ' + APP_LABEL + ' quem está cadastrado no departamento ' + DEPT_LABEL + ' no Servir (líder deste departamento ou administrador). Fale com a liderança para ser incluído.</p>' +
    '<a href="' + up + '" style="display:inline-block;background:linear-gradient(135deg,#ff7a18,#f43f5e);color:#fff;font-weight:700;text-decoration:none;padding:11px 22px;border-radius:99px">Voltar ao Servir</a></div>';
  document.body.appendChild(div);
}

let __liderAqui = null;
async function acessoLiberado() {
  const role = bridge?.role;
  if (role === 'master') return true;
  const norm = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const casa = (names) => (names ?? []).some((n) => norm(n).includes(DEPT_KEY));
  const euLidero = async () => {
    try {
      const eu = [bridge?.volunteerId, bridge?.userId, AUTH.currentUser?.uid].filter(Boolean);
      try {
        if (bridge?.email) {
          const { data: vrows } = await supabase.from('volunteers').select('id').eq('data->>email', bridge.email).limit(1);
          if (vrows?.length) eu.push(vrows[0].id);
        }
      } catch {}
      const { data: deps, error } = await supabase.from('departments').select('data');
      if (error || !deps) return false;
      return deps.some(
        (r) => norm(r.data?.name).includes(DEPT_KEY) && (r.data?.leaderIds || []).some((id) => eu.includes(id)),
      );
    } catch {
      return false;
    }
  };
  const confereLider = async () => {
    __liderAqui = await euLidero();
    return __liderAqui;
  };
  // Ponte do Servir: os departamentos que a pessoa lidera vêm explícitos na ponte.
  const ledNames = Array.isArray(bridge?.ledDepartmentNames) ? bridge.ledDepartmentNames : null;
  if (role === 'leader' && ledNames && casa(ledNames)) {
    __liderAqui = true;
    return true;
  }
  const ponteNames = Array.isArray(bridge?.departmentNames) ? bridge.departmentNames : null;
  if (ponteNames && ponteNames.length) {
    if (role === 'leader') {
      const lider = await confereLider();
      return casa(ponteNames) || lider;
    }
    return casa(ponteNames);
  }
  try {
    const uid = AUTH.currentUser?.uid;
    let volId = bridge?.volunteerId;
    let papelServir = role;
    if (!volId && uid) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('volunteer_id,role')
        .eq('id', uid)
        .maybeSingle();
      if (prof?.role === 'master' || role === 'master') return true;
      papelServir = papelServir || prof?.role;
      volId = prof?.volunteer_id;
      if (prof && !volId && papelServir !== 'leader') return false; // conta do Servir sem vínculo
    }
    if (!volId) {
      // Conta legada migrada (sem perfil no Servir): não restringe — exceto se for líder.
      if (papelServir === 'leader') return confereLider();
      return true;
    }
    const { data: vol } = await supabase.from('volunteers').select('data').eq('id', volId).maybeSingle();
    const deptIds = vol?.data?.departmentIds ?? [];
    if (!deptIds.length) {
      return papelServir === 'leader' ? confereLider() : false;
    }
    const { data: deps } = await supabase.from('departments').select('data').in('id', deptIds);
    if (casa((deps ?? []).map((r) => r.data?.name ?? ''))) {
      if (papelServir === 'leader') await confereLider();
      return true;
    }
    return papelServir === 'leader' ? confereLider() : false;
  } catch {
    return true;
  }
}

async function resolverPerfilInterno(ref) {
  if (!(await acessoLiberado())) {
    mostrarBloqueio();
    return null;
  }
  const papelBridge =
    bridge?.role === 'leader' && __liderAqui === false ? 'voluntario' : papelDoBridge();
  const rank = { voluntario: 0, pastor: 1, admin: 2 };
  const comPapel = (row) => {
    if (!row) return null;
    const data = { ...row.data };
    if (papelBridge && (rank[papelBridge] ?? 0) > (rank[data.papel] ?? 0)) data.papel = papelBridge;
    return { id: row.id, data };
  };
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const { data: byId } = await supabase.from(ref.__table).select('id,data').eq('id', ref.__id).maybeSingle();
    if (byId) return comPapel(byId);
    const email = bridge?.email || AUTH.currentUser?.email || null;
    if (email) {
      const { data: porEmail } = await supabase
        .from(ref.__table)
        .select('id,data')
        .eq('data->>email', email)
        .limit(1);
      if (porEmail?.length) return comPapel(porEmail[0]);
    }
    if (bridge && (bridge.email || email)) {
      const data = {
        nome: bridge.name || 'Voluntário',
        email: bridge.email || email,
        papel: papelBridge || 'voluntario',
        criadoEm: Date.now(),
      };
      const { error } = await supabase
        .from(ref.__table)
        .upsert({ id: bridge?.userId || ref.__id, data, updated_at: new Date().toISOString() }, { onConflict: 'id' });
      if (!error) return { id: bridge?.userId || ref.__id, data };
    }
    if (tentativa < 2) await new Promise((r) => setTimeout(r, 700 * (tentativa + 1)));
  }
  return null;
}
let __perfilLock = Promise.resolve();
function resolverPerfil(ref) {
  const p = __perfilLock.then(() => resolverPerfilInterno(ref));
  __perfilLock = p.catch(() => undefined);
  return p;
}

const tableOf = (name) => (name.startsWith(PREFIX) ? name : PREFIX + name);

/* ------------------------------ Auth ------------------------------ */

function mapAuthError(error) {
  const msg = (error?.message ?? '').toLowerCase();
  let code = 'auth/internal-error';
  if (msg.includes('already registered') || msg.includes('already been registered') || msg.includes('already exists')) {
    code = 'auth/email-already-in-use';
  } else if (msg.includes('invalid email')) {
    code = 'auth/invalid-email';
  } else if (msg.includes('invalid login') || msg.includes('invalid credentials') || msg.includes('user not found')) {
    code = 'auth/invalid-credential';
  } else if (msg.includes('password should be at least') || msg.includes('weak')) {
    code = 'auth/weak-password';
  } else if (msg.includes('email not confirmed')) {
    code = 'auth/email-not-confirmed';
  } else if (msg.includes('rate limit')) {
    code = 'auth/too-many-requests';
  }
  const e = new Error(error?.message ?? code);
  e.code = code;
  return e;
}

// AUTH definido acima (bloco movido no patch de SSO)
export function getAuth() {
  return AUTH;
}
export const browserLocalPersistence = '__local__';
export const browserSessionPersistence = '__session__';
export async function setPersistence() {
  return;
}
export async function signInWithEmailAndPassword(_auth, email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw mapAuthError(error);
  return { user: setCurrent(data.user) };
}
export async function createUserWithEmailAndPassword(_auth, email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw mapAuthError(error);
  let user = data.user;
  if (!data.session) {
    // Projeto pode exigir confirmação de e-mail: tenta entrar na hora;
    // se não conseguir, o erro orienta a confirmar pelo link.
    const { data: si } = await supabase.auth
      .signInWithPassword({ email, password })
      .catch(() => ({ data: { session: null, user: null } }));
    if (si?.session?.user) user = si.session.user;
    else if (!user) {
      const e = new Error('auth/email-not-confirmed');
      e.code = 'auth/email-not-confirmed';
      throw e;
    }
  }
  return { user: setCurrent(user) };
}
export async function sendPasswordResetEmail(_auth, email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) throw mapAuthError(error);
}
export async function signOut() {
  encerradoPeloApp = true;
  setCurrent(null);
  await supabase.auth.signOut().catch(() => undefined);
}
export async function deleteUser() {
  // Sem exclusão de conta pelo cliente: só sai. A conta órfã sem cadastro
  // é tratada pelo app ("sem cadastro de voluntário. Use Primeiro acesso").
  encerradoPeloApp = true;
  setCurrent(null);
  await supabase.auth.signOut().catch(() => undefined);
}
export async function updateProfile(_user, profile) {
  if (profile && typeof profile.displayName === 'string') {
    await supabase.auth.updateUser({ data: { name: profile.displayName } }).catch(() => undefined);
  }
}
export function onAuthStateChanged(_auth, cb) {
  if (bridge?.email && !encerradoPeloApp) {
    setCurrent({ uid: bridge.userId, email: bridge.email });
  }
  let ultimoEmit = null;
  const emit = (val) => {
    const chave = val ? `${val.uid}|${val.email || ''}` : '';
    if (chave === ultimoEmit) return;
    ultimoEmit = chave;
    if (val) document.getElementById('__servirAviso')?.remove();
    cb(val);
  };
  let liberado = false;
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    let u = setCurrent(session?.user ?? null);
    if (!u && bridge?.email && !encerradoPeloApp) {
      u = setCurrent({ uid: bridge.userId, email: bridge.email });
    }
    if (!liberado && !u) {
      sessaoPronta.then(() => {
        if (!liberado) {
          liberado = true;
          if (!AUTH.currentUser && bridge?.email && !encerradoPeloApp) {
            emit(setCurrent({ uid: bridge.userId, email: bridge.email }));
          } else {
            if (!AUTH.currentUser && bridge?.email) mostrarAvisoSessao();
            emit(setCurrent(AUTH.currentUser ? { ...AUTH.currentUser } : null));
          }
        }
      });
      return;
    }
    liberado = true;
    if (!u && bridge?.email && !encerradoPeloApp) {
      sessaoPronta.then(() => {
        if (!AUTH.currentUser) mostrarAvisoSessao();
      });
    }
    emit(u);
  });
  if (bridge?.email && AUTH.currentUser && !encerradoPeloApp) {
    queueMicrotask(() => {
      if (!liberado) {
        liberado = true;
        emit(AUTH.currentUser);
      }
    });
  }
  const fn = () => data.subscription.unsubscribe();
  fn.unsubscribe = fn;
  return fn;
}

/* ------------------------------ Firestore ------------------------------ */

export function initializeApp() {
  return {};
}
export function getFirestore() {
  return {};
}
export function collection(_db, name) {
  return { __table: tableOf(name), __kind: 'collection' };
}
export function doc(_db, name, id) {
  // Forma do Firestore: doc(collectionRef) gera um id novo naquela coleção
  // (a coleção vem como PRIMEIRO argumento, sem o db).
  if (_db && typeof _db === 'object' && _db.__table) {
    return { __table: _db.__table, __id: typeof name === 'string' ? name : crypto.randomUUID(), __kind: 'doc' };
  }
  if (name && typeof name === 'object' && name.__table) {
    return { __table: name.__table, __id: id ?? crypto.randomUUID(), __kind: 'doc' };
  }
  return { __table: tableOf(name), __id: id ?? crypto.randomUUID(), __kind: 'doc' };
}
export function query(col, ...constraints) {
  return { __table: col.__table, __kind: 'query', __filters: constraints.filter((c) => c && c.__field) };
}
export function where(field, op, value) {
  return { __field: field, __op: op, __value: value };
}
export function serverTimestamp() {
  return { __serverTimestamp: true };
}

const resolveSentinels = (value) => {
  if (value && typeof value === 'object') {
    if (value.__serverTimestamp) return new Date().toISOString();
    if (Array.isArray(value)) return value.map(resolveSentinels);
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = resolveSentinels(v);
    return out;
  }
  return value;
};

const snapOf = (row) => ({ exists: () => !!row, id: row?.id, data: () => row?.data, metadata: { hasPendingWrites: false, fromCache: false } });

async function rpcPin(pin, papel) {
  const { data, error } = await supabase.rpc(PIN_RPC, { p_pin: String(pin ?? ''), p_papel: papel });
  return !error && data === true;
}
function permDenied() {
  const e = new Error('permission-denied');
  e.code = 'permission-denied';
  return e;
}

async function upsertRow(ref, data) {
  const clean = resolveSentinels(data);
  const { error } = await supabase
    .from(ref.__table)
    .upsert({ id: ref.__id, data: clean, updated_at: new Date().toISOString() }, { onConflict: 'id' });
  if (error) throw error;
  return { id: ref.__id };
}

export async function getDoc(ref) {
  if (ref.__table === PROFILE_TABLE) return snapOf(await resolverPerfil(ref));
  const { data, error } = await supabase.from(ref.__table).select('id,data').eq('id', ref.__id).maybeSingle();
  if (error) throw error;
  return snapOf(data);
}

export async function setDoc(ref, data) {
  let payload = data;
  if (ref.__table === PROFILE_TABLE && data && typeof data === 'object' && data.email) {
    try {
      const { data: existentes } = await supabase
        .from(ref.__table)
        .select('id')
        .eq('data->>email', data.email)
        .limit(1);
      if (existentes?.length && existentes[0].id !== ref.__id) {
        ref = { ...ref, __id: existentes[0].id };
      }
    } catch {}
  }
  if (PIN_TABLE && ref.__table === PIN_TABLE && data && typeof data === 'object' && 'pin' in data) {
    const ok = await rpcPin(data.pin, data.papel);
    if (!ok) throw permDenied();
    const { pin, ...rest } = data;
    payload = rest;
  }
  return upsertRow(ref, payload);
}

export async function addDoc(col, data) {
  const ref = { __table: col.__table, __id: crypto.randomUUID() };
  await upsertRow(ref, data);
  return { id: ref.__id };
}

export async function updateDoc(ref, patch) {
  const current = await getDoc(ref);
  if (!current.exists()) {
    const e = new Error('Documento não encontrado.');
    e.code = 'not-found';
    throw e;
  }
  const merged = { ...current.data(), ...resolveSentinels(patch) };
  const docId = ref.__table === PROFILE_TABLE ? current.id || ref.__id : ref.__id;
  const { error } = await supabase
    .from(ref.__table)
    .upsert({ id: docId, data: merged, updated_at: new Date().toISOString() }, { onConflict: 'id' });
  if (error) throw error;
}

export async function deleteDoc(ref) {
  const { error } = await supabase.from(ref.__table).delete().eq('id', ref.__id);
  if (error) throw error;
}

function applyFilters(qb, filters) {
  let out = qb;
  for (const f of filters ?? []) {
    const col = `data->>${f.__field}`;
    const v = f.__value;
    switch (f.__op) {
      case '==': out = out.eq(col, v); break;
      case '!=': out = out.neq(col, v); break;
      case '>': out = out.gt(col, v); break;
      case '>=': out = out.gte(col, v); break;
      case '<': out = out.lt(col, v); break;
      case '<=': out = out.lte(col, v); break;
    }
  }
  return out;
}

async function fetchRows(target) {
  let qb = supabase.from(target.__table).select('id,data');
  if (target.__kind === 'doc' && target.__table === PROFILE_TABLE) {
    const row = await resolverPerfil(target);
    return row ? [row] : [];
  }
  if (target.__kind === 'doc') qb = qb.eq('id', target.__id);
  else qb = applyFilters(qb, target.__filters);
  const { data, error } = await qb;
  if (error) throw error;
  const rows = data ?? [];
  if (target.__kind !== 'doc' && target.__table === PROFILE_TABLE) {
    // Uma linha por e-mail na Equipe (sem duplicados de criação simultânea).
    const vistos = new Set();
    return rows.filter((r) => {
      const e = String(r.data?.email || '').trim().toLowerCase();
      if (!e) return true;
      if (vistos.has(e)) return false;
      vistos.add(e);
      return true;
    });
  }
  return rows;
}

export async function getDocs(target) {
  const rows = await fetchRows(target);
  return {
    docs: rows.map(snapOf),
    empty: !rows.length,
    size: rows.length,
    metadata: { hasPendingWrites: false, fromCache: false },
    forEach: (fn) => rows.forEach((r) => fn(snapOf(r))),
  };
}

export function onSnapshot(target, onNextOrOptions, onNextOrError, maybeError) {
  // Forma do Firestore: onSnapshot(alvo, opcoes, callback, erro) — aceita as duas.
  let onNext = onNextOrOptions;
  let onError = onNextOrError;
  if (onNextOrOptions && typeof onNextOrOptions === 'object') {
    onNext = onNextOrError;
    onError = maybeError;
  }
  let alive = true;
  const emit = async () => {
    try {
      const rows = await fetchRows(target);
      if (!alive) return;
      if (target.__kind === 'doc') onNext(snapOf(rows[0]));
      else
        onNext({
          docs: rows.map(snapOf),
          empty: !rows.length,
          size: rows.length,
          metadata: { hasPendingWrites: false, fromCache: false },
          forEach: (fn) => rows.forEach((r) => fn(snapOf(r))),
        });
    } catch (e) {
      if (alive && onError) onError(e);
    }
  };
  emit();
  const poll = setInterval(() => { emit(); }, 20000); // reserva se o realtime falhar
  const channel = supabase
    .channel(`compat-${target.__table}-${Math.random().toString(36).slice(2, 9)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: target.__table }, () => {
      emit();
    })
    .subscribe();
  const fn = () => {
    alive = false;
    clearInterval(poll);
    supabase.removeChannel(channel).catch(() => undefined);
  };
  fn.unsubscribe = fn;
  return fn;
}

export function writeBatch(_db) {
  const ops = [];
  const batch = {
    set(ref, data) {
      ops.push({ type: 'set', ref, data });
      return batch;
    },
    update(ref, patch) {
      ops.push({ type: 'update', ref, patch });
      return batch;
    },
    delete(ref) {
      ops.push({ type: 'delete', ref });
      return batch;
    },
    async commit() {
      // PIN (FollowUp): valida a prova antes de gravar qualquer coisa.
      if (PROOF_TABLE) {
        const proof = ops.find((o) => o.type === 'set' && o.ref.__table === PROOF_TABLE);
        if (proof) {
          const usersOp = ops.find((o) => o.type === 'set' && o.ref.__table === PREFIX + 'usuarios');
          const papel = usersOp?.data?.papel;
          if (papel && papel !== 'voluntario') {
            const ok = await rpcPin(proof.data?.pin, papel);
            if (!ok) throw permDenied();
          }
        }
      }
      for (const op of ops) {
        if (PROOF_TABLE && op.ref.__table === PROOF_TABLE) continue; // prova do PIN não persiste
        if (op.type === 'set') await setDoc(op.ref, op.data);
        else if (op.type === 'update') await updateDoc(op.ref, op.patch);
        else if (op.type === 'delete') await deleteDoc(op.ref);
      }
    },
  };
  return batch;
}
