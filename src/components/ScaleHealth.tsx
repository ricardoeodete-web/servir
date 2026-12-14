import React, { useMemo } from 'react';
import { useApp } from '../store/AppStore';
import { Avatar, EmptyState } from './ui';
import { todayISO } from '../lib/utils';

/** Equilíbrio de escalas por voluntário nos eventos de hoje em diante. */
export function ScaleHealth() {
  const { state } = useApp();
  const rows = useMemo(() => {
    const today = todayISO();
    const counts = new Map<string, number>();
    state.events
      .filter((e) => e.date >= today && e.status !== 'cancelada' && e.status !== 'rascunho')
      .forEach((e) => {
        const seen = new Set<string>();
        e.assignments.forEach((a) => {
          if (a.status === 'trocado' || seen.has(a.volunteerId)) return;
          seen.add(a.volunteerId);
          counts.set(a.volunteerId, (counts.get(a.volunteerId) ?? 0) + 1);
        });
      });
    return state.volunteers
      .filter((v) => v.active)
      .map((v) => ({ v, days: counts.get(v.id) ?? 0 }))
      .sort((a, b) => b.days - a.days || a.v.name.localeCompare(b.v.name));
  }, [state.events, state.volunteers]);

  const max = Math.max(1, ...rows.map((r) => r.days));
  const avg = rows.length ? rows.reduce((s, r) => s + r.days, 0) / rows.length : 0;

  if (!rows.length) {
    return <EmptyState icon="users" title="Sem voluntários ativos" text="Cadastre pessoas para acompanhar a escala." />;
  }

  return (
    <div className="health">
      <p className="muted-text small">
        Dias escalados por voluntário nas escalas publicadas. Média: <strong>{avg.toFixed(1)}</strong>.
        Barras em laranja passam de 1,5 vez a média; as cinzas ainda não foram escaladas.
      </p>
      <ul className="health-list">
        {rows.map(({ v, days }) => (
          <li key={v.id}>
            <Avatar name={v.name} size={26} />
            <span className="health-name">{v.name}</span>
            <span className="health-bar" aria-hidden="true">
              <span
                className={days === 0 ? 'is-zero' : days > avg * 1.5 && days > 1 ? 'is-high' : ''}
                style={{ width: `${(days / max) * 100}%` }}
              />
            </span>
            <strong className="health-count">{days}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
