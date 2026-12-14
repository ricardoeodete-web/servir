import type { AssignmentStatus, EventStatus, Mood, TimelineKind } from '../types';

export const MOOD_META: Record<
  Mood,
  { label: string; emoji: string; tone: 'success' | 'info' | 'neutral' | 'warning' | 'danger' }
> = {
  otimo: { label: 'Ótimo', emoji: '😄', tone: 'success' },
  bem: { label: 'Bem', emoji: '🙂', tone: 'info' },
  neutro: { label: 'Neutro', emoji: '😐', tone: 'neutral' },
  cansado: { label: 'Cansado', emoji: '😴', tone: 'warning' },
  preocupado: { label: 'Preocupado', emoji: '😟', tone: 'danger' },
};

export const EVENT_STATUS_META: Record<
  EventStatus,
  { label: string; tone: 'neutral' | 'success' | 'info' | 'danger' | 'warning' }
> = {
  rascunho: { label: 'Pré-escala', tone: 'neutral' },
  publicada: { label: 'Publicada', tone: 'success' },
  concluida: { label: 'Concluída', tone: 'info' },
  nao_realizada: { label: 'Não realizada', tone: 'danger' },
  cancelada: { label: 'Cancelada', tone: 'danger' },
};

export const ASSIGNMENT_STATUS_META: Record<
  AssignmentStatus,
  { label: string; short: string; tone: 'warning' | 'info' | 'success' | 'neutral' }
> = {
  pendente: { label: 'Aguardando confirmação', short: 'Pendente', tone: 'warning' },
  confirmado: { label: 'Confirmado', short: 'Confirmado', tone: 'info' },
  checkin: { label: 'Check-in realizado', short: 'Presente', tone: 'success' },
  trocado: { label: 'Em processo de troca', short: 'Trocado', tone: 'neutral' },
};

export const TIMELINE_META: Record<TimelineKind, { label: string; icon: string }> = {
  musica: { label: 'Música', icon: 'music' },
  video: { label: 'Vídeo', icon: 'video' },
  aviso: { label: 'Aviso', icon: 'bell' },
  pregacao: { label: 'Pregação', icon: 'mic' },
  outro: { label: 'Outro', icon: 'flag' },
};
