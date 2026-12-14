import type { Assignment, ChurchEvent, Position, Settings, Volunteer } from '../types';

export const DEFAULT_REMINDER_1 = `Lembrete:

Olá {nome}! Você está escalado(a) em {evento} no dia {data} às {hora} ({dia_semana}) como {funcao}.

Não esqueça de acessar seu app Servir e ficar por dentro de tudo.

Obrigado.`;

export const DEFAULT_REMINDER_2 = `Oi {nome}! Hoje contamos com você! ❤️

Sua presença faz diferença. Seu serviço transforma experiências. Sua vida faz parte da missão.

Não estamos apenas organizando um culto. Estamos preparando um ambiente onde pessoas podem encontrar Jesus, experimentar o amor de Deus e encontrar uma família.

E você faz parte disso!

Até mais! 🙌`;

export const PLACEHOLDERS = [
  { key: '{nome}', hint: 'Nome do voluntário' },
  { key: '{evento}', hint: 'Nome do evento' },
  { key: '{data}', hint: 'Data completa (14 de dezembro de 2026)' },
  { key: '{hora}', hint: 'Horário do evento' },
  { key: '{dia_semana}', hint: 'Dia da semana' },
  { key: '{funcao}', hint: 'Função escalada' },
];

export interface ReminderConfig {
  enabled: boolean;
  hours: [number, number];
  texts: [string, string];
}

export function reminderConfig(settings: Settings): ReminderConfig {
  return {
    enabled: settings.autoReminders !== false,
    hours: [settings.reminder1Hours ?? 32, settings.reminder2Hours ?? 10],
    texts: [settings.reminder1Text || DEFAULT_REMINDER_1, settings.reminder2Text || DEFAULT_REMINDER_2],
  };
}

export function eventStart(event: Pick<ChurchEvent, 'date' | 'startTime'>): Date {
  return new Date(`${event.date}T${event.startTime || '00:00'}:00`);
}

export function renderReminder(
  template: string,
  event: ChurchEvent,
  volunteer: Pick<Volunteer, 'name' | 'nickname'>,
  roleName: string,
): string {
  const start = eventStart(event);
  const first = (volunteer.nickname || volunteer.name || '').trim().split(/\s+/)[0];
  const vars: Record<string, string> = {
    nome: first,
    evento: event.title,
    data: start.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }),
    hora: event.startTime,
    dia_semana: start.toLocaleDateString('pt-BR', { weekday: 'long' }),
    funcao: roleName,
  };
  return template.replace(/\{(\w+)\}/g, (all, key: string) => vars[key] ?? all);
}

/** Telefone com DDI (55) só com dígitos, ou '' se não der para usar. */
export function whatsappNumber(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length < 10) return '';
  return digits.length <= 11 ? `55${digits}` : digits;
}

export interface ReminderItem {
  key: string;
  stage: 1 | 2;
  event: ChurchEvent;
  assignment: Assignment;
  volunteer: Volunteer;
  roleName: string;
  sendAt: Date;
  due: boolean;
  sentAt?: string;
  text: string;
  phone: string;
  link: string;
}

/** Todos os lembretes dos eventos que ainda vão acontecer (devidos, programados e já enviados). */
export function buildReminders(state: { settings: Settings; events: ChurchEvent[]; volunteers: Volunteer[]; positions: Position[] }, now = new Date()): ReminderItem[] {
  const cfg = reminderConfig(state.settings);
  const items: ReminderItem[] = [];
  for (const event of state.events) {
    if (event.status === 'cancelada' || event.status === 'nao_realizada') continue;
    const start = eventStart(event);
    if (start.getTime() <= now.getTime()) continue;
    const send2 = new Date(start.getTime() - cfg.hours[1] * 3600_000);
    for (const assignment of event.assignments) {
      const volunteer = state.volunteers.find((v) => v.id === assignment.volunteerId);
      if (!volunteer || !volunteer.active) continue;
      const roleName = state.positions.find((p) => p.id === assignment.positionId)?.name ?? 'Voluntário';
      const phone = whatsappNumber(volunteer.phone);
      for (const stage of [1, 2] as const) {
        const sendAt = new Date(start.getTime() - cfg.hours[stage - 1] * 3600_000);
        const sentAt = assignment.reminders?.[stage === 1 ? 'r1' : 'r2'];
        // o 1º aviso perde o sentido quando já chegou a hora do 2º
        if (stage === 1 && !sentAt && now.getTime() >= send2.getTime()) continue;
        const text = renderReminder(cfg.texts[stage - 1], event, volunteer, roleName);
        items.push({
          key: `${assignment.id}-${stage}`,
          stage,
          event,
          assignment,
          volunteer,
          roleName,
          sendAt,
          due: now.getTime() >= sendAt.getTime(),
          sentAt,
          text,
          phone,
          link: phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : '',
        });
      }
    }
  }
  return items.sort((a, b) => a.sendAt.getTime() - b.sendAt.getTime());
}
