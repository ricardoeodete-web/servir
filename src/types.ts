export type Role = 'master' | 'leader' | 'volunteer';

export interface User {
  name: string;
  email: string;
  role: Role;
  title: string;
  volunteerId?: string;
  departmentIds?: string[];
}

export interface DepartmentSettings {
  allowSwaps: boolean;
  /** Prazo: pedidos de troca aceitos até N dias antes do evento. */
  swapDays: number;
  notifyLeadersSwap: boolean;
  autoConfirm: boolean;
  notifySetlistChanges: boolean;
  showMusicMenu: boolean;
  notifyAvailability: boolean;
  notifyReminders: boolean;
}

export interface Department {
  id: string;
  name: string;
  color: string;
  icon: string;
  description?: string;
  settings?: Partial<DepartmentSettings>;
  /** Voluntários que administram este departamento (podem editar escalas). */
  leaderIds: string[];
  /** Quando true, voluntários deste departamento podem escalar músicas nos eventos. */
  canScheduleMusic: boolean;
}

export interface Team {
  id: string;
  name: string;
  departmentId?: string;
  volunteerIds: string[];
}

export type TagScope = 'voluntarios' | 'musicas' | 'ambos';

export interface Tag {
  id: string;
  name: string;
  color: string;
  scope: TagScope;
}

export interface Position {
  id: string;
  name: string;
  departmentId: string;
  description: string;
  /** Sub-área dentro do departamento (usada quando "Divisão por áreas" está ativa). */
  area?: string;
  /** Checklist do que é esperado da função no evento. */
  checklist?: string[];
}

export type VolunteerStage = 'triagem' | 'a_validar' | 'validado';

export interface BlockedDate {
  date: string;
  reason?: string;
}

export interface Volunteer {
  id: string;
  name: string;
  email: string;
  phone: string;
  /** Formato MM-DD */
  birthday: string;
  departmentIds: string[];
  positionIds: string[];
  tags: string[];
  stage: VolunteerStage;
  active: boolean;
  points: number;
  joinedAt: string;
  blockedDates: BlockedDate[];
  /** Observações internas (não aparecem para o voluntário). Até 2000 caracteres. */
  notes?: string;
  /** Data de nascimento completa (AAAA-MM-DD); `birthday` guarda só MM-DD. */
  birthDate?: string;
  nickname?: string;
  gender?: 'masculino' | 'feminino';
  maritalStatus?: 'solteiro' | 'casado' | 'divorciado' | 'viuvo' | 'uniao_estavel';
  /** Código do país (ISO) e DDI. */
  country?: string;
  ddi?: string;
  instagram?: string;
  linkedin?: string;
  facebook?: string;
  education?: string;
  degree?: string;
  /** Foto de perfil (data URL JPEG 256px). */
  photo?: string;
  roleStatus?: Record<string, 'validado' | 'em_triagem'>;
  profession?: string;
  availability?: AvailabilityPeriod[];
  /** 0 = domingo ... 6 = sábado. Ausente = disponível o dia inteiro. */
  weekAvailability?: Record<number, { on: boolean; periods: AvailabilityPeriod[] }>;
  /** Se true, aceita confirmação automática de escala sem precisar confirmar manualmente. */
  autoConfirm?: boolean;
}

export type AvailabilityPeriod = 'dia_inteiro' | 'manha' | 'tarde' | 'noite';

export interface AppNotification {
  id: string;
  subject: string;
  body: string;
  createdAt: string;
  read: boolean;
  kind: 'escala' | 'bloqueio' | 'disponibilidade' | 'aviso';
}

export type AssignmentStatus = 'pendente' | 'confirmado' | 'checkin' | 'trocado';

export interface Assignment {
  id: string;
  volunteerId: string;
  positionId: string;
  note?: string;
  status: AssignmentStatus;
  /** false = escalado, mas o voluntário ainda não foi avisado. */
  notified?: boolean;
  /** Quando cada lembrete de WhatsApp foi enviado (ISO). */
  reminders?: { r1?: string; r2?: string };
}

export interface SwapRequest {
  id: string;
  assignmentId: string;
  volunteerId: string;
  reason: string;
  createdAt: string;
  status: 'pendente' | 'aprovada' | 'recusada';
}

export interface EventNeed {
  positionId: string;
  count: number;
  note?: string;
}

export type EventStatus = 'rascunho' | 'publicada' | 'concluida' | 'nao_realizada' | 'cancelada';

export interface SongLinks {
  youtube?: string;
  youtubeMusic?: string;
  spotify?: string;
  deezer?: string;
  appleMusic?: string;
  amazonMusic?: string;
  lyrics?: string;
  cifra?: string;
}

export interface GlobalSong {
  id: string;
  title: string;
  artist: string;
  cover_url?: string;
  deezer_url?: string;
  spotify_url?: string;
  youtube_url?: string;
  lyrics_url?: string;
  default_key: string;
  bpm?: number;
  chordpro_content: string;
  lyrics_only: string;
  created_at: string;
  updated_at: string;
}

export interface ChurchSong {
  id: string;
  organization_id: string;
  global_song_id?: string;
  title: string;
  artist: string;
  preferred_key: string;
  bpm?: number;
  chordpro_content: string;
  lyrics_only: string;
  links: SongLinks;
  cover_url?: string;
  tags: string[];
  times_played: number;
  last_played_at?: string;
}

export interface SetlistItem {
  id: string;
  songId?: string;
  title: string;
  artist: string;
  key: string;
  chordpro_content: string;
  lyrics_only: string;
  links: SongLinks;
  cover_url?: string;
  tags: string[];
}

export type TimelineKind = 'musica' | 'video' | 'aviso' | 'pregacao' | 'outro';

export interface TimelineItem {
  id: string;
  kind: TimelineKind;
  title: string;
  durationMin: number;
  beforeEvent: boolean;
}

export interface ChurchEvent {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  departmentIds: string[];
  seriesId?: string;
  status: EventStatus;
  notes?: string;
  dressCode?: string;
  needs: EventNeed[];
  assignments: Assignment[];
  swaps: SwapRequest[];
  setlist: SetlistItem[];
  timeline: TimelineItem[];
}

export type Mood = 'otimo' | 'bem' | 'neutro' | 'cansado' | 'preocupado';

export interface MoodEntry {
  id: string;
  volunteerId: string;
  mood: Mood;
  note?: string;
  wantsTalk: boolean;
  createdAt: string;
}

export interface Settings {
  orgName: string;
  maxOneEventPerDay: boolean;
  autoConfirm: boolean;
  allowSwaps: boolean;
  swapNoticeHours: number;
  reminderHours: number;
  /** Lembretes de escala por WhatsApp (1º e 2º aviso). */
  autoReminders?: boolean;
  reminder1Hours?: number;
  reminder2Hours?: number;
  reminder1Text?: string;
  reminder2Text?: string;
  whatsapp: boolean;
  publicRanking: boolean;
  primaryColor: string;
  areasEnabled: boolean;
  roleValidation: boolean;
  triage: boolean;
  formRoleSelection: boolean;
  qrCheckin: boolean;
  logoUrl?: string;
  backgroundUrl?: string;
  /** Voluntários com acesso de administrador geral. */
  adminIds: string[];
  /** Voluntários podem criar/editar cronogramas e setlists e gerenciar o repertório. */
  volunteerScheduleAccess: boolean;
  language: 'pt-BR' | 'en' | 'es';
  country: string;
  timezone: string;
}

export interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'error' | 'info';
}
