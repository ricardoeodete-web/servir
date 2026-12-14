import React, { useMemo, useState } from 'react';
import type { Assignment, ChurchEvent, Position, Volunteer } from '../types';
import { useApp } from '../store/AppStore';
import { cx, fmtDateShort, fmtWeekday } from '../lib/utils';
import { Modal, Avatar } from './ui';
import { navigate } from '../router';
import { Icon } from './Icons';
import { ScaleHealth } from './ScaleHealth';

/** Cor da bolinha de estado de um escalado. */
function stateOf(a: Assignment, hasSwap: boolean): 'troca' | 'presente' | 'confirmado' | 'nao_notificado' | 'pendente' {
  if (hasSwap) return 'troca';
  if (a.status === 'checkin') return 'presente';
  if (a.status === 'confirmado') return 'confirmado';
  if (a.notified === false) return 'nao_notificado';
  return 'pendente';
}

const STATE_LABEL: Record<string, string> = {
  troca: 'Troca solicitada',
  presente: 'Presente',
  confirmado: 'Confirmado',
  nao_notificado: 'Não notificado',
  pendente: 'Aguardando confirmação',
};

interface Row {
  key: string;
  position: Position;
  slot: number;
}

/**
 * Grade de escalação em lote: funções nas linhas e eventos nas colunas.
 * Toda alteração é salva na hora (o estado do app é a fonte única).
 */
export function ScaleGrid({
  open,
  eventIds,
  onClose,
}: {
  open: boolean;
  eventIds: string[];
  onClose: () => void;
}) {
  const {
    state, assignVolunteer, removeAssignment, autoScheduleMany, notifyVolunteers,
    clearAssignments, toast,
  } = useApp();
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [healthOpen, setHealthOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('servir-grid-theme') !== 'light';
    } catch {
      return true;
    }
  });
  const toggleDark = () =>
    setDark((v) => {
      try {
        localStorage.setItem('servir-grid-theme', v ? 'light' : 'dark');
      } catch {
        // sem storage
      }
      return !v;
    });

  const events = useMemo(
    () =>
      state.events
        .filter((e) => eventIds.includes(e.id))
        .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)),
    [state.events, eventIds],
  );

  const rows: Row[] = useMemo(() => {
    const out: Row[] = [];
    for (const dept of state.departments) {
      if (deptFilter !== 'all' && dept.id !== deptFilter) continue;
      for (const position of state.positions.filter((p) => p.departmentId === dept.id)) {
        const slots = Math.max(
          0,
          ...events.map((e) => {
            const need = e.needs
              .filter((n) => n.positionId === position.id)
              .reduce((t, n) => t + n.count, 0);
            const given = e.assignments.filter((a) => a.positionId === position.id).length;
            return Math.max(need, given);
          }),
        );
        for (let i = 0; i < slots; i++) out.push({ key: `${position.id}-${i}`, position, slot: i });
      }
    }
    return out;
  }, [events, state.departments, state.positions, deptFilter]);

  const pendingNotify = events.reduce(
    (t, e) => t + e.assignments.filter((a) => a.notified === false).length,
    0,
  );

  const eligible = (event: ChurchEvent, position: Position): Volunteer[] => {
    const takenIds = new Set(event.assignments.map((a) => a.volunteerId));
    return state.volunteers
      .filter(
        (v) =>
          v.active &&
          !takenIds.has(v.id) &&
          v.positionIds.includes(position.id) &&
          (!state.settings.roleValidation || v.stage === 'validado'),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  };

  const sameDayElsewhere = (event: ChurchEvent, volunteerId: string) =>
    state.settings.maxOneEventPerDay &&
    state.events.some(
      (e) =>
        e.id !== event.id &&
        e.date === event.date &&
        e.status !== 'cancelada' &&
        e.assignments.some((a) => a.volunteerId === volunteerId),
    );

  const runAuto = () => {
    const { assigned, skipped } = autoScheduleMany(eventIds);
    toast(
      assigned
        ? `${assigned} voluntário(s) escalado(s).${skipped ? ` ${skipped} vaga(s) sem candidato.` : ''}`
        : 'Nenhuma vaga preenchida: não há candidatos livres para as vagas abertas.',
      assigned ? 'success' : 'info',
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      className={cx('grid-modal', dark && 'grid-dark')}
      title="Escalas"
      actions={
        <>
          <button
            type="button"
            className="icon-btn grid-head-btn"
            aria-label="Histórico de avisos"
            title="Histórico de avisos"
            onClick={() => {
              onClose();
              navigate('/notificacoes');
            }}
          >
            <Icon name="history" size={20} />
          </button>
          <button
            type="button"
            className="icon-btn grid-head-btn"
            aria-label={dark ? 'Tema claro' : 'Tema escuro'}
            title={dark ? 'Tema claro' : 'Tema escuro'}
            onClick={toggleDark}
          >
            <Icon name={dark ? 'sun' : 'moon'} size={19} />
          </button>
        </>
      }
    >
      <div className="grid-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected="false"
          className="grid-tab"
          onClick={() => {
            if (events[0]) {
              onClose();
              navigate(`/escalas/${events[0].id}`);
            }
          }}
        >
          <Icon name="info" size={24} />
          Informações
        </button>
        <button type="button" role="tab" aria-selected="true" className="grid-tab is-active">
          <Icon name="users" size={24} />
          Escalas
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="false"
          className="grid-tab"
          onClick={() => {
            if (events[0]) {
              onClose();
              navigate(`/escalas/${events[0].id}`);
            }
          }}
        >
          <Icon name="music" size={24} />
          Músicas
        </button>
      </div>
      <div className="grid-toolbar">
        <button type="button" className="btn btn-outline-brand btn-block" onClick={() => setHealthOpen(true)}>
          <Icon name="chart" size={17} /> Saúde da escala
        </button>
        <button type="button" className="btn btn-accent btn-block" onClick={runAuto}>
          <Icon name="sparkles" size={17} /> Gerar escala automática
        </button>
        <div className="grid-toolbar-row">
          <button type="button" className="btn btn-primary" onClick={() => notifyVolunteers(eventIds)}>
            <Icon name="bell" size={17} /> Notificar voluntários
            {pendingNotify > 0 && <span className="count-pill">{pendingNotify}</span>}
          </button>
          <button
            type="button"
            className="btn btn-ghost icon-only"
            aria-label="Limpar escalas"
            title="Limpar escalas"
            onClick={() => setConfirmClear((v) => !v)}
          >
            <Icon name="broom" size={18} />
          </button>
          <button
            type="button"
            className={cx('btn btn-primary icon-only', deptFilter !== 'all' && 'is-filtering')}
            aria-label="Filtrar por departamento"
            title="Filtrar por departamento"
            onClick={() => setFilterOpen((v) => !v)}
          >
            <Icon name="filter" size={18} />
          </button>
        </div>
        {confirmClear && (
          <div className="inline-alert danger">
            <Icon name="alert" size={16} />
            <span>Remover todos os escalados destes eventos? Quem já fez check-in é mantido.</span>
            <span className="confirm-inline">
              <button
                type="button"
                className="btn btn-ghost btn-sm danger"
                onClick={() => {
                  clearAssignments(eventIds);
                  setConfirmClear(false);
                }}
              >
                Limpar tudo
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmClear(false)}>
                Cancelar
              </button>
            </span>
          </div>
        )}
        {filterOpen && (
          <div className="check-chips">
            {[{ id: 'all', name: 'Todos', color: '#6c4cf1' }, ...state.departments].map((d) => (
              <button
                key={d.id}
                type="button"
                className={cx('check-chip', deptFilter === d.id && 'is-active')}
                onClick={() => setDeptFilter(d.id)}
              >
                {d.name}
              </button>
            ))}
          </div>
        )}
        <p className="autosave"><Icon name="check" size={14} /> Salvo automaticamente</p>
      </div>

      <ul className="grid-legend" aria-label="Legenda">
        <li><i className="dot s-troca" /> Troca solicitada</li>
        <li><i className="dot s-confirmado" /> Confirmado</li>
        <li><i className="dot s-presente" /> Presente</li>
        <li><i className="dot s-nao_notificado" /> Não notificado</li>
        <li><Icon name="calendarX" size={14} /> Escalado em data bloqueada</li>
      </ul>

      {rows.length === 0 ? (
        <p className="muted-text">Estes eventos ainda não têm funções. Abra o evento para criar as vagas.</p>
      ) : (
        <div className="scale-grid-scroll">
          <table className="scale-grid">
            <thead>
              <tr>
                <th className="sticky-col">Funções</th>
                {events.map((e) => (
                  <th key={e.id}>
                    <strong className="col-when">{fmtWeekday(e.date)}, {fmtDateShort(e.date)} · {e.startTime}</strong>
                    <small>{e.title}</small>
                    <div className="col-tools">
                      <label className="col-team">
                        <span>{deptFilter === 'all' ? 'Equipe' : state.departments.find((d) => d.id === deptFilter)?.name}</span>
                        <Icon name="chevronDown" size={18} />
                        <select
                          aria-label="Filtrar por equipe"
                          value={deptFilter}
                          onChange={(event) => setDeptFilter(event.target.value)}
                        >
                          <option value="all">Todas as equipes</option>
                          {state.departments.map((d) => (
                            <option key={d.id} value={d.id}>{d.name}</option>
                          ))}
                        </select>
                      </label>
                      <button type="button" className="col-edit" aria-label={`Abrir ${e.title}`} onClick={() => navigate(`/escalas/${e.id}`)}>
                        <Icon name="edit" size={17} />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const dept = state.departments.find((d) => d.id === row.position.departmentId);
                return (
                  <tr key={row.key}>
                    <th
                      className="sticky-col role-cell"
                      style={{ background: `${dept?.color ?? '#6c4cf1'}55` }}
                    >
                      {row.position.name}
                    </th>
                    {events.map((e) => {
                      const needed = e.needs
                        .filter((n) => n.positionId === row.position.id)
                        .reduce((t, n) => t + n.count, 0);
                      const list = e.assignments.filter((a) => a.positionId === row.position.id);
                      const assignment = list[row.slot];
                      if (!assignment && row.slot >= needed) return <td key={e.id} className="cell-off">—</td>;
                      if (!assignment) {
                        const options = eligible(e, row.position);
                        return (
                          <td key={e.id}>
                            <label className="cell-empty">
                              <Icon name="search" size={20} />
                              <span>Voluntário</span>
                            <select
                              className="cell-select-native"
                              value=""
                              aria-label={`${row.position.name} em ${fmtDateShort(e.date)}`}
                              onChange={(ev) => {
                                if (!ev.target.value) return;
                                assignVolunteer(e.id, row.position.id, ev.target.value);
                              }}
                            >
                              <option value="">Voluntário…</option>
                              {options.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {v.name}
                                  {v.blockedDates.some((b) => b.date === e.date) ? ' (data bloqueada)' : ''}
                                  {sameDayElsewhere(e, v.id) ? ' (já escalado no dia)' : ''}
                                </option>
                              ))}
                            </select>
                            </label>
                          </td>
                        );
                      }
                      const volunteer = state.volunteers.find((v) => v.id === assignment.volunteerId);
                      const hasSwap = e.swaps.some(
                        (s) => s.assignmentId === assignment.id && s.status === 'pendente',
                      );
                      const st = stateOf(assignment, hasSwap);
                      const blocked = volunteer?.blockedDates.some((b) => b.date === e.date);
                      return (
                        <td key={e.id}>
                          <span className="cell-person" title={STATE_LABEL[st]}>
                            <span className={cx('cell-avatar', `ring-${st}`)}>
                              <Avatar name={volunteer?.name ?? '?'} size={34} />
                            </span>
                            <span className="cell-name">{volunteer?.name ?? '—'}</span>
                            {blocked && <Icon name="calendarX" size={14} className="cell-blocked" />}
                            <button
                              type="button"
                              className="icon-btn danger"
                              aria-label={`Remover ${volunteer?.name ?? 'voluntário'}`}
                              onClick={() => removeAssignment(e.id, assignment.id)}
                            >
                              <Icon name="x" size={15} />
                            </button>
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {healthOpen && (
        <Modal open onClose={() => setHealthOpen(false)} title="Saúde da escala">
          <ScaleHealth />
        </Modal>
      )}
    </Modal>
  );
}
