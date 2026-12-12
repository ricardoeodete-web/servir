import React, { useMemo } from 'react';
import type { ChurchEvent } from '../../types';
import { useApp } from '../../store/AppStore';
import { ASSIGNMENT_STATUS_META } from '../../lib/labels';
import { fmtDate } from '../../lib/utils';
import { Avatar, Badge, Progress, StatCard } from '../ui';
import { Icon } from '../Icons';

export function ReportTab({ event }: { event: ChurchEvent }) {
  const { state, toast } = useApp();

  const totalSlots = event.needs.reduce((total, need) => total + need.count, 0);
  const confirmed = event.assignments.filter(
    (assignment) => assignment.status === 'confirmado' || assignment.status === 'checkin',
  ).length;
  const present = event.assignments.filter((assignment) => assignment.status === 'checkin').length;
  const pending = event.assignments.filter((assignment) => assignment.status === 'pendente').length;
  const pendingSwaps = event.swaps.filter((swap) => swap.status === 'pendente').length;

  const departmentRows = useMemo(
    () =>
      event.departmentIds.map((departmentId) => {
        const department = state.departments.find((item) => item.id === departmentId);
        const positionIds = state.positions
          .filter((position) => position.departmentId === departmentId)
          .map((position) => position.id);
        const needs = event.needs
          .filter((need) => positionIds.includes(need.positionId))
          .reduce((total, need) => total + need.count, 0);
        const assignments = event.assignments.filter((assignment) =>
          positionIds.includes(assignment.positionId),
        );
        const confirmedCount = assignments.filter(
          (assignment) => assignment.status === 'confirmado' || assignment.status === 'checkin',
        ).length;
        const presentCount = assignments.filter((assignment) => assignment.status === 'checkin').length;
        return {
          department,
          needs,
          assigned: assignments.length,
          confirmedCount,
          presentCount,
        };
      }),
    [event.assignments, event.departmentIds, event.needs, state.departments, state.positions],
  );

  const volunteerRows = useMemo(
    () =>
      event.assignments
        .map((assignment) => {
          const volunteer = state.volunteers.find((item) => item.id === assignment.volunteerId);
          const position = state.positions.find((item) => item.id === assignment.positionId);
          return { assignment, volunteer, position };
        })
        .sort((a, b) => (a.volunteer?.name ?? '').localeCompare(b.volunteer?.name ?? '')),
    [event.assignments, state.positions, state.volunteers],
  );

  const monthlyLoad = useMemo(() => {
    const month = event.date.slice(0, 7);
    const counts = new Map<string, number>();
    for (const other of state.events) {
      if (other.date.slice(0, 7) !== month || other.status === 'cancelada') continue;
      for (const assignment of other.assignments) {
        counts.set(assignment.volunteerId, (counts.get(assignment.volunteerId) ?? 0) + 1);
      }
    }
    return counts;
  }, [event.date, state.events]);

  const exportCsv = () => {
    const header = ['Voluntário', 'Função', 'Departamento', 'Vaga/Observação', 'Status', 'Escalas no mês'];
    const lines = volunteerRows.map(({ assignment, volunteer, position }) => {
      const department = state.departments.find((item) => item.id === position?.departmentId);
      return [
        volunteer?.name ?? '',
        position?.name ?? '',
        department?.name ?? '',
        assignment.note ?? '',
        ASSIGNMENT_STATUS_META[assignment.status].label,
        String(monthlyLoad.get(assignment.volunteerId) ?? 0),
      ];
    });
    const csv = [header, ...lines]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
      .join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `relatorio-${event.title}-${event.date}.csv`.replace(/\s+/g, '-').toLowerCase();
    anchor.click();
    URL.revokeObjectURL(url);
    toast('Relatório exportado em CSV.');
  };

  return (
    <div className="tab-panel">
      <div className="tab-panel-head">
        <div>
          <h2>Relatório do evento</h2>
          <p>
            {fmtDate(event.date)} · {event.startTime} · {event.location}
          </p>
        </div>
        <div className="tab-panel-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={exportCsv}>
            <Icon name="download" size={16} />
            Exportar CSV
          </button>
        </div>
      </div>

      <div className="stat-grid stat-grid-4">
        <StatCard icon="users" label="Escalados" value={`${event.assignments.length}/${totalSlots}`} hint="Vagas preenchidas" />
        <StatCard icon="check" label="Confirmados" value={confirmed} hint={`${Math.round((confirmed / Math.max(1, event.assignments.length)) * 100)}% da equipe`} tone="success" />
        <StatCard icon="userCheck" label="Check-ins" value={present} hint="Presenças registradas" tone="info" />
        <StatCard icon="clock" label="Pendências" value={pending + pendingSwaps} hint={`${pending} confirmações · ${pendingSwaps} trocas`} tone="warning" />
      </div>

      <div className="report-grid">
        <section className="panel panel-inset">
          <div className="section-mini-head">
            <strong>Por departamento</strong>
            <Badge tone="neutral">{departmentRows.length}</Badge>
          </div>
          <div className="table-scroll">
            <table className="data-table compact">
              <thead>
                <tr>
                  <th>Departamento</th>
                  <th>Vagas</th>
                  <th>Escalados</th>
                  <th>Confirmados</th>
                  <th>Presentes</th>
                  <th>Cobertura</th>
                </tr>
              </thead>
              <tbody>
                {departmentRows.map((row) => (
                  <tr key={row.department?.id ?? Math.random()}>
                    <td>
                      <span className="dept-label">
                        <span style={{ background: row.department?.color }} />
                        {row.department?.name}
                      </span>
                    </td>
                    <td>{row.needs}</td>
                    <td>{row.assigned}</td>
                    <td>{row.confirmedCount}</td>
                    <td>{row.presentCount}</td>
                    <td>
                      <span className="table-progress">
                        <Progress value={Math.round((row.assigned / Math.max(1, row.needs)) * 100)} />
                        <small>{Math.round((row.assigned / Math.max(1, row.needs)) * 100)}%</small>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel panel-inset">
          <div className="section-mini-head">
            <strong>Engajamento e cuidado</strong>
            <Badge tone="purple">mês</Badge>
          </div>
          <div className="report-notes">
            <div className="report-note">
              <span className="report-note-icon tone-warning"><Icon name="alert" size={17} /></span>
              <div>
                <strong>Sobrecarga</strong>
                <p>
                  {volunteerRows.filter((row) => (monthlyLoad.get(row.assignment.volunteerId) ?? 0) >= 4).length}{' '}
                  voluntário(s) com 4 ou mais escalas neste mês.
                </p>
              </div>
            </div>
            <div className="report-note">
              <span className="report-note-icon tone-success"><Icon name="heart" size={17} /></span>
              <div>
                <strong>Cuidado pastoral</strong>
                <p>Veja o termômetro emocional da equipe em Pessoas → Cuidado.</p>
              </div>
            </div>
            <div className="report-note">
              <span className="report-note-icon tone-info"><Icon name="refresh" size={17} /></span>
              <div>
                <strong>Trocas</strong>
                <p>{event.swaps.length} solicitações registradas, {pendingSwaps} pendentes.</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="panel panel-inset">
        <div className="section-mini-head">
          <strong>Por voluntário</strong>
          <Badge tone="neutral">{volunteerRows.length}</Badge>
        </div>
        <div className="table-scroll">
          <table className="data-table compact">
            <thead>
              <tr>
                <th>Voluntário</th>
                <th>Função</th>
                <th>Departamento</th>
                <th>Observação da vaga</th>
                <th>Status</th>
                <th>Escalas no mês</th>
              </tr>
            </thead>
            <tbody>
              {volunteerRows.map(({ assignment, volunteer, position }) => {
                const department = state.departments.find((item) => item.id === position?.departmentId);
                const load = monthlyLoad.get(assignment.volunteerId) ?? 0;
                return (
                  <tr key={assignment.id}>
                    <td>
                      <span className="person-cell">
                        <Avatar name={volunteer?.name ?? '?'} size={28} />
                        <span>
                          <strong>{volunteer?.name}</strong>
                          <small>{volunteer?.phone}</small>
                        </span>
                      </span>
                    </td>
                    <td>{position?.name}</td>
                    <td>{department?.name}</td>
                    <td>{assignment.note ?? '—'}</td>
                    <td>
                      <Badge tone={ASSIGNMENT_STATUS_META[assignment.status].tone}>
                        {ASSIGNMENT_STATUS_META[assignment.status].short}
                      </Badge>
                    </td>
                    <td>
                      <span className="load-cell">
                        {load}
                        {load >= 4 && <Badge tone="warning">atenção</Badge>}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
