import React, { useMemo, useState } from 'react';
import type { ChurchEvent } from '../../types';
import { useApp } from '../../store/AppStore';
import { ASSIGNMENT_STATUS_META } from '../../lib/labels';
import { Avatar, Badge, EmptyState, Progress } from '../ui';
import { Icon } from '../Icons';

export function CheckinTab({
  event,
  canManage,
}: {
  event: ChurchEvent;
  canManage: boolean;
}) {
  const { state, checkIn } = useApp();
  const [search, setSearch] = useState('');

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return event.assignments
      .map((assignment) => {
        const volunteer = state.volunteers.find((item) => item.id === assignment.volunteerId);
        const position = state.positions.find((item) => item.id === assignment.positionId);
        const department = state.departments.find((item) => item.id === position?.departmentId);
        return { assignment, volunteer, position, department };
      })
      .filter(({ volunteer, position }) =>
        !term || `${volunteer?.name} ${position?.name}`.toLowerCase().includes(term),
      )
      .sort((a, b) => {
        const dept = (a.department?.name ?? '').localeCompare(b.department?.name ?? '');
        if (dept !== 0) return dept;
        return (a.position?.name ?? '').localeCompare(b.position?.name ?? '');
      });
  }, [event.assignments, search, state.departments, state.positions, state.volunteers]);

  const present = event.assignments.filter((assignment) => assignment.status === 'checkin').length;
  const percent = Math.round((present / Math.max(1, event.assignments.length)) * 100);
  const myId = state.user?.volunteerId;

  return (
    <div className="tab-panel">
      <div className="tab-panel-head">
        <div>
          <h2>Check-in do evento</h2>
          <p>Confirme a presença de quem chegou e veja quem mais está servindo hoje.</p>
        </div>
        <div className="tab-panel-actions">
          <span className="filter-search">
            <Icon name="search" size={16} />
            <input
              className="input input-sm"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar pessoa ou função..."
            />
          </span>
        </div>
      </div>

      <div className="checkin-summary">
        <div className="checkin-ring" style={{ ['--percent' as string]: `${percent}%` }}>
          <strong>{present}</strong>
          <small>de {event.assignments.length}</small>
        </div>
        <div className="checkin-summary-copy">
          <strong>{percent}% da equipe presente</strong>
          <p>
            {event.assignments.length - present > 0
              ? `Faltam ${event.assignments.length - present} check-in(s) para completar a equipe.`
              : 'Equipe completa! Todo mundo fez check-in.'}
          </p>
          <Progress value={percent} tone={percent === 100 ? 'success' : 'brand'} />
        </div>
        <div className="checkin-legend">
          <span><span className="dot dot-success" /> Presente</span>
          <span><span className="dot dot-warning" /> Aguardando</span>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon="userCheck" title="Ninguém escalado" text="Monte a escala para liberar o check-in." />
      ) : (
        <div className="checkin-list">
          {rows.map(({ assignment, volunteer, position, department }) => {
            const isMine = volunteer?.id === myId;
            const status = ASSIGNMENT_STATUS_META[assignment.status];
            return (
              <div key={assignment.id} className={`checkin-row ${isMine ? 'is-mine' : ''}`}>
                <Avatar name={volunteer?.name ?? '?'} size={38} />
                <div className="checkin-person">
                  <strong>
                    {volunteer?.name ?? 'Voluntário'}
                    {isMine && <Badge tone="brand">você</Badge>}
                  </strong>
                  <small>
                    {position?.name} · {department?.name}
                    {assignment.note ? ` · ${assignment.note}` : ''}
                  </small>
                </div>
                <Badge tone={status.tone} dot>{status.short}</Badge>
                {assignment.status === 'checkin' ? (
                  <span className="checkin-done">
                    <Icon name="check" size={15} /> Presente
                  </span>
                ) : canManage || isMine ? (
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => checkIn(event.id, assignment.id)}
                  >
                    <Icon name="userCheck" size={15} /> Fazer check-in
                  </button>
                ) : (
                  <span className="muted-text small">—</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="inline-info">
        <Icon name="smartphone" size={16} />
        <span>
          O check-in também pode ser feito pelo voluntário no celular ou por QR Code na entrada do
          evento. Cada presença soma pontos de engajamento.
        </span>
      </div>
    </div>
  );
}
