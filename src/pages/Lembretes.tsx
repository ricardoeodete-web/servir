import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../store/AppStore';
import { Avatar, Badge, EmptyState, Field, PageHead, Toggle } from '../components/ui';
import { Icon } from '../components/Icons';
import { fmtDateShort, fmtWeekday } from '../lib/utils';
import {
  DEFAULT_REMINDER_1,
  DEFAULT_REMINDER_2,
  PLACEHOLDERS,
  buildReminders,
  reminderConfig,
  renderReminder,
  type ReminderItem,
} from '../lib/reminders';

const pad = (n: number) => String(n).padStart(2, '0');
const fmtWhen = (d: Date) =>
  `${pad(d.getDate())}/${pad(d.getMonth() + 1)} às ${pad(d.getHours())}:${pad(d.getMinutes())}`;
const stageLabel = (stage: 1 | 2, hours: number) => `${stage}º aviso · ${hours}h antes`;

function ReminderRow({
  item,
  hours,
  onSend,
  onMark,
}: {
  item: ReminderItem;
  hours: number;
  onSend: (item: ReminderItem) => void;
  onMark: (item: ReminderItem) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <li className="reminder-row">
      <div className="reminder-main">
        <Avatar name={item.volunteer.name} src={item.volunteer.photo} size={40} />
        <div className="reminder-info">
          <strong>{item.volunteer.name}</strong>
          <small>
            {item.event.title} · {fmtWeekday(item.event.date)}, {fmtDateShort(item.event.date)} {item.event.startTime} · {item.roleName}
          </small>
          <small className="reminder-meta">
            <Badge tone={item.stage === 1 ? 'info' : 'warning'}>{stageLabel(item.stage, hours)}</Badge>
            {item.sentAt ? (
              <span>Enviado em {fmtWhen(new Date(item.sentAt))}</span>
            ) : item.due ? (
              <span>Pronto para enviar</span>
            ) : (
              <span>Sai em {fmtWhen(item.sendAt)}</span>
            )}
            {!item.phone && <span className="reminder-warn">Sem telefone válido</span>}
          </small>
        </div>
      </div>
      <div className="reminder-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen((v) => !v)}>
          {open ? 'Ocultar' : 'Ver mensagem'}
        </button>
        {!item.sentAt && item.due && (
          <>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!item.phone}
              onClick={() => onSend(item)}
            >
              <Icon name="whatsapp" size={15} /> WhatsApp
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onMark(item)}>
              Já enviei
            </button>
          </>
        )}
      </div>
      {open && <pre className="reminder-preview">{item.text}</pre>}
    </li>
  );
}

export function LembretesPage() {
  const { state, updateSettings, markReminderSent, toast } = useApp();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const cfg = reminderConfig(state.settings);
  const items = useMemo(() => buildReminders(state, now), [state, now]);
  const due = items.filter((i) => i.due && !i.sentAt);
  const scheduled = items.filter((i) => !i.due && !i.sentAt);
  const sent = items.filter((i) => i.sentAt);

  const send = (item: ReminderItem) => {
    window.open(item.link, '_blank', 'noopener');
    markReminderSent(item.event.id, item.assignment.id, item.stage);
    toast(`Mensagem aberta no WhatsApp para ${item.volunteer.name.split(' ')[0]}.`, 'success');
  };
  const mark = (item: ReminderItem) => markReminderSent(item.event.id, item.assignment.id, item.stage);
  const sendNext = () => {
    const next = due.find((i) => i.phone);
    if (next) send(next);
  };

  const sample = state.events.find((e) => e.assignments.length > 0) ?? state.events[0];
  const sampleVolunteer = state.volunteers[0];
  const preview = (stage: 1 | 2) =>
    sample && sampleVolunteer
      ? renderReminder(cfg.texts[stage - 1], sample, sampleVolunteer, state.positions[0]?.name ?? 'Voluntário')
      : cfg.texts[stage - 1];

  const hoursInput = (key: 'reminder1Hours' | 'reminder2Hours', value: number) => (
    <input
      className="input"
      type="number"
      min={1}
      max={168}
      value={value}
      onChange={(e) => updateSettings({ [key]: Math.max(1, Math.min(168, Number(e.target.value) || 1)) })}
    />
  );

  return (
    <div className="reminders-page">
      <PageHead
        eyebrow="WhatsApp"
        title="Lembretes de escala"
        subtitle="Dois avisos automáticos para cada voluntário escalado: um 32h e outro 10h antes do horário do evento."
        actions={
          <button type="button" className="btn btn-primary" disabled={!due.some((i) => i.phone)} onClick={sendNext}>
            <Icon name="whatsapp" size={16} /> Enviar o próximo
          </button>
        }
      />

      <section className="panel">
        <header className="panel-head compact">
          <div>
            <h2>Para enviar agora</h2>
            <p>{due.length ? `${due.length} lembrete(s) no horário` : 'Nada pendente neste momento'}</p>
          </div>
        </header>
        {!cfg.enabled ? (
          <EmptyState icon="bell" title="Lembretes desligados" text="Ligue os lembretes mais abaixo para ver quem deve receber." />
        ) : due.length === 0 ? (
          <EmptyState icon="check" title="Tudo em dia" text="Quando chegar a hora de um aviso, ele aparece aqui com o botão do WhatsApp." />
        ) : (
          <ul className="reminder-list">
            {due.map((item) => (
              <ReminderRow key={item.key} item={item} hours={cfg.hours[item.stage - 1]} onSend={send} onMark={mark} />
            ))}
          </ul>
        )}
        <p className="muted-text small" style={{ marginTop: 10 }}>
          O WhatsApp abre com a mensagem pronta; é só tocar em enviar. O envio sem nenhum toque precisa do serviço
          descrito no arquivo AUTOMACAO-WHATSAPP.md.
        </p>
      </section>

      <section className="panel">
        <header className="panel-head compact">
          <div>
            <h2>Programados</h2>
            <p>{scheduled.length} lembrete(s) para as próximas escalas</p>
          </div>
        </header>
        {scheduled.length === 0 ? (
          <p className="muted-text small">Nenhum lembrete programado.</p>
        ) : (
          <ul className="reminder-list">
            {scheduled.slice(0, 40).map((item) => (
              <ReminderRow key={item.key} item={item} hours={cfg.hours[item.stage - 1]} onSend={send} onMark={mark} />
            ))}
          </ul>
        )}
        {scheduled.length > 40 && <p className="muted-text small">Mostrando os 40 primeiros.</p>}
      </section>

      <section className="panel">
        <header className="panel-head compact">
          <div>
            <h2>Mensagens</h2>
            <p>Edite o texto e os horários dos dois avisos</p>
          </div>
        </header>
        <div className="settings-form">
          <Toggle
            checked={cfg.enabled}
            onChange={(value) => updateSettings({ autoReminders: value })}
            label="Lembretes de escala ligados"
            description="Desligado, nada é preparado nem enviado."
          />
          <div className="row-2">
            <Field label="1º aviso (horas antes)">{hoursInput('reminder1Hours', cfg.hours[0])}</Field>
            <Field label="2º aviso (horas antes)">{hoursInput('reminder2Hours', cfg.hours[1])}</Field>
          </div>
          <p className="muted-text small">
            Campos que o app preenche sozinho:{' '}
            {PLACEHOLDERS.map((p) => (
              <code key={p.key} title={p.hint} style={{ marginRight: 6 }}>{p.key}</code>
            ))}
          </p>
          {([1, 2] as const).map((stage) => (
            <div key={stage}>
              <Field label={`Texto do ${stage}º aviso`}>
                <textarea
                  className="input"
                  rows={stage === 1 ? 8 : 12}
                  value={cfg.texts[stage - 1]}
                  onChange={(e) => updateSettings(stage === 1 ? { reminder1Text: e.target.value } : { reminder2Text: e.target.value })}
                />
              </Field>
              <div style={{ display: 'flex', gap: 8, margin: '6px 0 4px' }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    updateSettings(
                      stage === 1 ? { reminder1Text: DEFAULT_REMINDER_1 } : { reminder2Text: DEFAULT_REMINDER_2 },
                    )
                  }
                >
                  Restaurar texto padrão
                </button>
              </div>
              <strong className="small">Como o voluntário recebe:</strong>
              <pre className="reminder-preview">{preview(stage)}</pre>
            </div>
          ))}
        </div>
      </section>

      {sent.length > 0 && (
        <section className="panel">
          <header className="panel-head compact">
            <div>
              <h2>Enviados</h2>
              <p>{sent.length} lembrete(s) já enviados</p>
            </div>
          </header>
          <ul className="reminder-list">
            {sent.slice(-20).reverse().map((item) => (
              <ReminderRow key={item.key} item={item} hours={cfg.hours[item.stage - 1]} onSend={send} onMark={mark} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
