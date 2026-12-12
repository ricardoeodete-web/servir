export type Role = 'master' | 'leader' | 'volunteer';

export interface User {
  name: string;
  email: string;
  role: Role;
  title: string;
  volunteerId?: string;
  departmentIds?: string[];
}

export interface Department {
  id: string;
  name: string;
  color: string;
  icon: string;
  description?: string;
}

export interface Position {
  id: string;
  name: string;
  departmentId: string;
  description: string;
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
  notes?: string;
}

export type AssignmentStatus = 'pendente' | 'confirmado' | 'checkin' | 'trocado';

export interface Assignment {
  id: string;
  volunteerId: string;
  positionId: string;
  note?: string;
  status: AssignmentStatus;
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

export type EventStatus = 'rascunho' | 'publicada' | 'concluida' | 'cancelada';

export interface SongLinks {
  youtube?: string;
  spotify?: string;
  deezer?: string;
  lyrics?: string;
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
  whatsapp: boolean;
  publicRanking: boolean;
  primaryColor: string;
  areasEnabled: boolean;
}

export interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'error' | 'info';
}
