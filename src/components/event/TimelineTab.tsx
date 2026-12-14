import React, { useMemo, useState } from 'react';
import type { ChurchEvent, TimelineKind } from '../../types';
import { useApp } from '../../store/AppStore';
import { TIMELINE_META } from '../../lib/labels';
import { addMinutes, fmtDate, fmtWeekday, timeToMinutes } from '../../lib/utils';
import { Badge, EmptyState } from '../ui';
import { Icon } from '../Icons';

const KIND_OPTIONS: TimelineKind[] = ['musica', 'video', 'aviso', 'pregacao', 'outro'];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function TimelineTab({
  event,
  canManage,
}: {
  event: ChurchEvent;
  canManage: boolean;
}) {
  const { state, addTimelineItem, removeTimelineItem, toast } = useApp();
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<TimelineKind>('musica');
  const [duration, setDuration] = useState('10');
  const [beforeEvent, setBeforeEvent] = useState(false);

  const during = useMemo(() => {
    let elapsed = 0;
    return event.timeline
      .filter((item) => !item.beforeEvent)
      .map((item) => {
        const start = addMinutes(event.startTime, elapsed);
        elapsed += Number(item.durationMin) || 0;
        return { ...item, start };
      });
  }, [event.startTime, event.timeline]);

  const before = event.timeline.filter((item) => item.beforeEvent);
  const endTime = addMinutes(
    event.startTime,
    during.reduce((total, item) => total + (Number(item.durationMin) || 0), 0),
  );

  const add = () => {
    if (!title.trim()) {
      toast('Informe o nome do item do roteiro.', 'error');
      return;
    }
    if (!duration || Number(duration) <= 0) {
      toast('Informe uma duração válida.', 'error');
      return;
    }
    addTimelineItem(event.id, {
      title: title.trim(),
      kind,
      durationMin: Number(duration),
      beforeEvent,
    });
    setTitle('');
    setDuration('10');
    setBeforeEvent(false);
  };

  const printSchedule = () => {
    if (!event.timeline.length) {
      toast('Adicione itens ao cronograma antes de imprimir.', 'error');
      return;
    }

    const rows = during
      .map(
        (item) => `<tr>
          <td class="time">${item.start}</td>
          <td>${escapeHtml(item.title)}</td>
          <td class="kind">${TIMELINE_META[item.kind].label}</td>
          <td class="duration">${item.durationMin} min</td>
        </tr>`,
      )
      .join('');

    const beforeRows = before
      .map(
        (item) => `<li><strong>${escapeHtml(item.title)}</strong> · ${item.durationMin} min</li>`,
      )
      .join('');

    const setlist = event.setlist
      .map(
        (song, index) =>
          `<li>${String(index + 1).padStart(2, '0')} · <strong>${escapeHtml(song.title)}</strong> · ${song.key}</li>`,
      )
      .join('');

    const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8" />
<title>${escapeHtml(event.title)} · Roteiro</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', Arial, sans-serif; margin: 32px; color: #171a2b; }
  header { border-bottom: 3px solid ${state.settings.primaryColor}; padding-bottom: 16px; margin-bottom: 24px; }
  .brand { font-size: 12px; letter-spacing: .16em; text-transform: uppercase; color: ${state.settings.primaryColor}; font-weight: 700; }
  h1 { font-size: 26px; margin: 6px 0 4px; }
  .meta { color: #5b6075; font-size: 13px; }
  .meta span { margin-right: 16px; }
  h2 { font-size: 15px; margin: 26px 0 10px; text-transform: uppercase; letter-spacing: .08em; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 9px 10px; border-bottom: 1px solid #e8e9f1; font-size: 13px; }
  th { background: #f4f3fd; color: #5b6075; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; }
  td.time { font-weight: 700; width: 84px; }
  td.duration { text-align: right; color: #5b6075; }
  td.kind { color: #5b6075; }
  .cards { display: flex; gap: 16px; flex-wrap: wrap; margin-top: 8px; }
  .card { border: 1px solid #e8e9f1; border-radius: 12px; padding: 12px 16px; min-width: 220px; }
  .card small { display: block; color: #5b6075; margin-bottom: 4px; text-transform: uppercase; font-size: 10px; letter-spacing: .08em; }
  .card strong { font-size: 14px; }
  ul { margin: 6px 0 0; padding-left: 18px; font-size: 13px; line-height: 1.7; }
  footer { margin-top: 34px; border-top: 1px solid #e8e9f1; padding-top: 12px; color: #8a8fa3; font-size: 11px; }
  @media print { body { margin: 16mm; } }
</style></head>
<body>
  <header>
    <div class="brand">${escapeHtml(state.settings.orgName)} · Servir</div>
    <h1>${escapeHtml(event.title)}</h1>
    <div class="meta">
      <span>${fmtWeekday(event.date)}, ${fmtDate(event.date)}</span>
      <span>${event.startTime} – ${event.endTime}</span>
      <span>${escapeHtml(event.location)}</span>
    </div>
  </header>

  <div class="cards">
    <div class="card"><small>Início previsto</small><strong>${event.startTime}</strong></div>
    <div class="card"><small>Término do roteiro</small><strong>${endTime}</strong></div>
    <div class="card"><small>Vestimenta / paleta</small><strong>${escapeHtml(event.dressCode || 'Livre')}</strong></div>
  </div>

  ${before.length ? `<h2>Antes do evento</h2><ul>${beforeRows}</ul>` : ''}

  <h2>Roteiro do evento</h2>
  <table>
    <thead><tr><th>Horário</th><th>Item</th><th>Tipo</th><th>Duração</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="4">Nenhum item cadastrado.</td></tr>'}</tbody>
  </table>

  ${setlist ? `<h2>Setlist</h2><ul>${setlist}</ul>` : ''}

  <footer>Gerado pelo Servir · ${new Date().toLocaleDateString('pt-BR')}</footer>
</body></html>`;

    const win = window.open('', '_blank', 'width=860,height=960');
    if (!win) {
      toast('Permita pop-ups para imprimir ou salvar em PDF.', 'error');
      return;
    }
    win.document.write(html);
    win.document.close();
    win.focus();
    window.setTimeout(() => win.print(), 350);
  };

  return (
    <div className="tab-panel">
      <div className="tab-panel-head">
        <div>
          <h2>Cronograma do evento</h2>
          <p>Sequência de músicas, vídeos, avisos e pregação com horários calculados automaticamente.</p>
        </div>
        <div className="tab-panel-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={printSchedule}>
            <Icon name="printer" size={16} />
            Imprimir / PDF
          </button>
        </div>
      </div>

      <div className="timeline-summary">
        <div>
          <small>Início</small>
          <strong>{event.startTime}</strong>
        </div>
        <div>
          <small>Término previsto</small>
          <strong>{endTime}</strong>
        </div>
        <div>
          <small>Duração</small>
          <strong>{timeToMinutes(endTime) - timeToMinutes(event.startTime)} min</strong>
        </div>
        <div>
          <small>Vestimenta</small>
          <strong>{event.dressCode || 'Livre'}</strong>
        </div>
      </div>

      {before.length > 0 && (
        <div className="timeline-before">
          <span className="toolbar-label">Antes do evento</span>
          {before.map((item) => (
            <div key={item.id} className="timeline-before-row">
              <Icon name={TIMELINE_META[item.kind].icon} size={16} />
              <strong>{item.title}</strong>
              <span>{item.durationMin} min</span>
              {canManage && (
                <button type="button" className="icon-btn danger" onClick={() => removeTimelineItem(event.id, item.id)}>
                  <Icon name="x" size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {during.length === 0 ? (
        <EmptyState
          icon="clock"
          title="Cronograma vazio"
          text="Adicione os itens abaixo para calcular os horários do evento."
        />
      ) : (
        <div
          className={state.settings.backgroundUrl ? 'timeline has-bg' : 'timeline'}
          style={state.settings.backgroundUrl ? { backgroundImage: `url(${state.settings.backgroundUrl})` } : undefined}
        >
          {during.map((item, index) => (
            <div key={item.id} className="timeline-row">
              <div className="timeline-time">
                <strong>{item.start}</strong>
                <small>{item.durationMin} min</small>
              </div>
              <span className="timeline-dot">
                <Icon name={TIMELINE_META[item.kind].icon} size={15} />
              </span>
              <div className="timeline-copy">
                <strong>{item.title}</strong>
                <small>{TIMELINE_META[item.kind].label} · item {index + 1}</small>
              </div>
              <Badge tone={item.kind === 'musica' ? 'purple' : item.kind === 'pregacao' ? 'warning' : 'neutral'}>
                {TIMELINE_META[item.kind].label}
              </Badge>
              {canManage && (
                <button
                  type="button"
                  className="icon-btn danger"
                  onClick={() => removeTimelineItem(event.id, item.id)}
                  aria-label="Remover item"
                >
                  <Icon name="trash" size={15} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {canManage && (
        <div className="timeline-add panel-inset">
          <span className="toolbar-label">Adicionar item</span>
          <div className="timeline-add-grid">
            <input
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ex.: Vídeo de testemunho"
            />
            <select className="input" value={kind} onChange={(event) => setKind(event.target.value as TimelineKind)}>
              {KIND_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {TIMELINE_META[option].label}
                </option>
              ))}
            </select>
            <input
              className="input"
              inputMode="numeric"
              value={duration}
              onChange={(event) => setDuration(event.target.value.replace(/\D/g, ''))}
              placeholder="Minutos"
            />
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={beforeEvent}
                onChange={(event) => setBeforeEvent(event.target.checked)}
              />
              Antes do evento
            </label>
            <button type="button" className="btn btn-primary btn-sm" onClick={add}>
              <Icon name="plus" size={15} /> Adicionar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
