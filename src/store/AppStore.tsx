import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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
  toSetlistItem,
  volunteers as seedVolunteers,
} from '../data/seed';
import { addDaysISO, addMonths, parseISO, toISODate, uid } from '../lib/utils';

const STORAGE_KEY = 'servir-app-state-v1';
const STATE_VERSION = 4;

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
    title: 'Voluntária · Louvor',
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
  };
}

function loadState(): AppState {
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

interface AppContextValue {
  state: AppState;
  toasts: ToastMessage[];
  toast: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  login: (role: 'master' | 'leader' | 'volunteer') => void;
  logout: () => void;
  resetDemo: () => void;
  updateSettings: (patch: Partial<Settings>) => void;
  addVolunteer: (input: NewVolunteerInput) => void;
  updateVolunteer: (id: string, patch: Partial<Volunteer>) => void;
  advanceStage: (id: string) => void;
  setVolunteerBlockedDates: (id: string, dates: BlockedDate[]) => void;
  createEvents: (draft: EventDraft) => number;
  cloneEvent: (eventId: string, newDate: string) => string | null;
  updateEvent: (eventId: string, patch: Partial<ChurchEvent>) => void;
  setEventStatus: (eventId: string, status: EventStatus) => void;
  addNeed: (eventId: string, positionId: string, note?: string) => void;
  autoSchedule: (eventId: string) => { assigned: number; skipped: number };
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
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // sem persistência disponível
    }
  }, [state]);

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
    setState((prev) => ({ ...prev, user: clone(USERS[role]) }));
  }, []);

  const logout = useCallback(() => {
    setState((prev) => ({ ...prev, user: null }));
  }, []);

  const resetDemo = useCallback(() => {
    setState(initialState());
    toast('Dados de demonstração restaurados.', 'info');
  }, [toast]);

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
            status === 'publicada' && prev.settings.autoConfirm
              ? e.assignments.map((a) =>
                  a.status === 'pendente' ? { ...a, status: 'confirmado' as AssignmentStatus } : a,
                )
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
      const event = state.events.find((e) => e.id === eventId);
      if (!event) return { assigned: 0, skipped: 0 };

      const month = event.date.slice(0, 7);
      const otherEvents = state.events.filter((e) => e.id !== eventId && e.status !== 'cancelada');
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

      for (const need of event.needs) {
        const filled =
          event.assignments.filter((a) => a.positionId === need.positionId).length +
          created.filter((a) => a.positionId === need.positionId).length;
        const missing = Math.max(0, need.count - filled);

        for (let i = 0; i < missing; i++) {
          let candidates = state.volunteers.filter(
            (v) =>
              v.active &&
              v.stage === 'validado' &&
              v.positionIds.includes(need.positionId) &&
              !v.blockedDates.some((b) => b.date === event.date) &&
              !used.has(v.id) &&
              (!state.settings.maxOneEventPerDay ||
                !otherEvents.some(
                  (e) =>
                    e.date === event.date && e.assignments.some((a) => a.volunteerId === v.id),
                )),
          );

          if (state.user?.role === 'leader' && state.user.departmentIds?.length) {
            candidates = candidates.filter((v) =>
              v.departmentIds.some((d) => state.user?.departmentIds?.includes(d)),
            );
          }

          candidates.sort(
            (a, b) =>
              (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0) ||
              a.points - b.points ||
              a.name.localeCompare(b.name),
          );

          const chosen = candidates[0];
          if (!chosen) {
            skipped += 1;
            continue;
          }

          used.add(chosen.id);
          load.set(chosen.id, (load.get(chosen.id) ?? 0) + 1);
          created.push({
            id: uid('asg'),
            volunteerId: chosen.id,
            positionId: need.positionId,
            note: need.note,
            status: state.settings.autoConfirm ? 'confirmado' : 'pendente',
          });
        }
      }

      if (created.length) {
        setState((prev) => ({
          ...prev,
          events: prev.events.map((e) =>
            e.id === eventId ? { ...e, assignments: [...e.assignments, ...created] } : e,
          ),
        }));
      }

      return { assigned: created.length, skipped };
    },
    [state.events, state.settings, state.user, state.volunteers],
  );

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
                    status: prev.settings.autoConfirm ? 'confirmado' : 'pendente',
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
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) => {
          if (e.id !== eventId) return e;
          const assignment = e.assignments.find((a) => a.id === assignmentId);
          if (!assignment) return e;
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
      toast('Solicitação de troca enviada para a liderança.', 'info');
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
    }),
    [
      state, toasts, toast, dismissToast, login, logout, resetDemo, updateSettings,
      addVolunteer, updateVolunteer, advanceStage, setVolunteerBlockedDates, createEvents,
      cloneEvent, updateEvent, setEventStatus, addNeed, autoSchedule, assignVolunteer,
      removeAssignment, setAssignmentStatus, checkIn, requestSwap, resolveSwap, addSong,
      updateSong, deleteSong, cacheGlobalSong, addSongToEvent, addSetlistItem,
      removeSetlistItem, moveSetlistItem, addTimelineItem, removeTimelineItem, addMood,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp precisa estar dentro de AppProvider');
  return ctx;
}
