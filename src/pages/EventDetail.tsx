import React, { useMemo, useState } from 'react';
import type { Assignment, ChurchEvent, Volunteer } from '../types';
import { useApp } from '../store/AppStore';
import { navigate } from '../router';
import { ASSIGNMENT_STATUS_META, EVENT_STATUS_META } from '../lib/labels';
import {
  addDaysISO,
  cx,
  fmtDate,
  fmtWeekday,
  parseISO,
  relativeDay,
  todayISO,
} from '../lib/utils';
import {
  Avatar,
  Badge,
  EmptyState,
  Field,
  Modal,
  Progress,
  Tabs,
} from '../components/ui';
import { Icon } from '../components/Icons';
import { SetlistTab } from '../components/event/SetlistTab';
import { TimelineTab } from '../components/event/TimelineTab';
import { CheckinTab } from '../components/event/CheckinTab';
import { ReportTab } from '../components/event/ReportTab';

export function EventDetailPage({ eventId }: { eventId: string }) {
  const { state, toast, autoSchedule, setEventStatus, cloneEvent, setAssignmentStatus, checkIn } =
    useApp();
  const event = state.events.find((item) => item.id === eventId);
  const [tab, setTab] = useState('escalacao');
  const [assignSlot, setAssignSlot] = useState<{ positionId: string; note?: string } | null>(null);
  const [needModalDept, setNeedModalDept] = useState<string | null>(null);
  const [swapRequestId, setSwapRequestId] = useState<string | null>(null);
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [duplicateDate, setDuplicateDate] = useState(() => addDaysISO(todayISO(), 7));

  const user = state.user!;
  const isDeptLeaderWithMusic = user.role === 'volunteer' && user.volunteerId &&
    event.departmentIds.some(deptId => {
      const dept = state.departments.find(d => d.id === deptId);
      return dept && dept.canScheduleMusic && dept.leaderIds?.includes(user.volunteerId);
    });
  const canManage = user.role !== 'volunteer' || isDeptLeaderWithMusic;

  const visibleDepartmentIds = useMemo(() => {
    if (user.role !== 'leader' || !user.departmentIds?.length) return null;
    return user.departmentIds;
  }, [user.departmentIds, user.role]);

  if (!event) {
    return (
      <div className="panel">
        <EmptyState
          icon="alert"
          title="Escala não encontrada"
          text="Ela pode ter sido removida ou o link está incorreto."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/escalas')}>
              Voltar para escalas
            </button>
          }
        />
      </div>
    );
  }

  const needsTotal = event.needs.reduce((total, need) => total + need.count, 0);
  const confirmed = event.assignments.filter(
    (assignment) => assignment.status === 'confirmado' || assignment.status === 'checkin',
  ).length;
  const present = event.assignments.filter((assignment) => assignment.status === 'checkin').length;
  const pendingSwaps = event.swaps.filter((swap) => swap.status === 'pendente');
  const myAssignment = user.volunteerId
    ? event.assignments.find((assignment) => assignment.volunteerId === user.volunteerId)
    : undefined;
  const myVolunteer = state.volunteers.find((volunteer) => volunteer.id === user.volunteerId);
  const mySwap = myAssignment
    ? event.swaps.find((swap) => swap.assignmentId === myAssignment.id && swap.status === 'pendente')
    : undefined;

  const runAutoSchedule = () => {
    const result = autoSchedule(event.id);
    if (result.assigned === 0 && result.skipped === 0) {
      toast('Não há vagas restantes para preencher.', 'info');
      return;
    }
    if (result.assigned === 0) {
      toast(
        `Nenhuma vaga pôde ser preenchida (${result.skipped} sem candidato disponível).`,
        'error',
      );
      return;
    }
    toast(
      `${result.assigned} vaga(s) preenchida(s) de forma equilibrada${
        result.skipped ? ` · ${result.skipped} sem candidato` : ''
      }.`,
    );
  };

  const shareWhatsApp = () => {
    const text = encodeURIComponent(
      `${event.title}\n${fmtWeekday(event.date)}, ${fmtDate(event.date)} às ${event.startTime}\n${event.location}\n\nSua escala no Servir 💜\nAbra o app para confirmar presença.`,
    );
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener');
  };

  const tabs = [
    { id: 'escalacao', label: 'Escalação', count: event.assignments.length },
    { id: 'setlist', label: 'Setlist', count: event.setlist.length },
    { id: 'cronograma', label: 'Cronograma', count: event.timeline.length },
    { id: 'checkin', label: 'Check-in', count: present },
    ...(canManage ? [{ id: 'relatorio', label: 'Relatório' }] : []),
  ];

  return (
    <div className="event-detail">
      <button type="button" className="back-link" onClick={() => navigate('/escalas')}>
        <Icon name="chevronLeft" size={16} /> Todas as escalas
      </button>

      <section className="event-hero">
        <div className="event-hero-main">
          <div className="event-hero-date">
            <strong>{parseISO(event.date).getDate()}</strong>
            <span>{fmtDate(event.date).split(' ')[2]}</span>
            <small>{fmtWeekday(event.date)}</small>
          </div>
          <div className="event-hero-copy">
            <div className="event-hero-topline">
              <Badge tone={EVENT_STATUS_META[event.status].tone} dot>
                {EVENT_STATUS_META[event.status].label}
              </Badge>
              {relativeDay(event.date) && <span className="hero-relative">{relativeDay(event.date)}</span>}
              {pendingSwaps.length > 0 && (
                <Badge tone="warning" dot>{pendingSwaps.length} troca(s) pendente(s)</Badge>
              )}
            </div>
            <h1>{event.title}</h1>
            <p className="event-hero-meta">
              <span><Icon name="clock" size={15} /> {event.startTime} – {event.endTime}</span>
              <span><Icon name="mapPin" size={15} /> {event.location}</span>
              {event.seriesId && <span><Icon name="refresh" size={15} /> recorrência</span>}
            </p>
            <div className="event-hero-depts">
              {event.departmentIds.map((departmentId) => {
                const department = state.departments.find((item) => item.id === departmentId);
                if (!department) return null;
                return (
                  <span
                    key={department.id}
                    className="dept-tag"
                    style={{ color: department.color, background: `${department.color}14` }}
                  >
                    <span style={{ background: department.color }} />
                    {department.name}
                  </span>
                );
              })}
              {event.dressCode && <Badge tone="neutral"><Icon name="tag" size={12} /> {event.dressCode}</Badge>}
            </div>
          </div>
        </div>

        <div className="event-hero-side">
          <div className="event-hero-progress">
            <span className="toolbar-label">Preenchimento da equipe</span>
            <strong>
              {event.assignments.length}<small> / {needsTotal} vagas</small>
            </strong>
            <Progress
              value={Math.round((event.assignments.length / Math.max(1, needsTotal)) * 100)}
              tone={event.assignments.length >= needsTotal ? 'success' : 'brand'}
            />
            <span className="event-hero-confirmed">
              {confirmed} confirmados · {present} presentes
            </span>
          </div>

          <div className="event-hero-actions">
            {canManage ? (
              <>
                <button type="button" className="btn btn-primary btn-sm" onClick={runAutoSchedule}>
                  <Icon name="sparkles" size={16} />
                  Escala automática
                </button>
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => {
                    if (event.status === 'rascunho') setEventStatus(event.id, 'publicada');
                    else if (event.status === 'publicada') setEventStatus(event.id, 'concluida');
                    else if (event.status === 'concluida') setEventStatus(event.id, 'rascunho');
                    else setEventStatus(event.id, 'rascunho');
                  }}
                >
                  <Icon name={event.status === 'publicada' ? 'flag' : 'bell'} size={16} />
                  {event.status === 'rascunho'
                    ? 'Publicar e notificar'
                    : event.status === 'publicada'
                      ? 'Concluir evento'
                      : 'Reabrir escala'}
                </button>
                <button type="button" className="icon-btn" title="Avisar no WhatsApp" onClick={shareWhatsApp}>
                  <Icon name="message" size={18} />
                </button>
                <button type="button" className="icon-btn" title="Duplicar evento" onClick={() => setDuplicateOpen(true)}>
                  <Icon name="copy" size={17} />
                </button>
                {event.status !== 'cancelada' && (
                  <button
                    type="button"
                    className="icon-btn danger"
                    title="Cancelar evento"
                    onClick={() => {
                      if (window.confirm('Cancelar este evento? A equipe continuará vendo o histórico.')) {
                        setEventStatus(event.id, 'cancelada');
                      }
                    }}
                  >
                    <Icon name="x" size={18} />
                  </button>
                )}
              </>
            ) : (
              <>
                <button type="button" className="btn btn-soft btn-sm" onClick={shareWhatsApp}>
                  <Icon name="message" size={16} /> Compartilhar
                </button>
                {myAssignment && myAssignment.status !== 'checkin' && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => navigate(`/escalas/${event.id}?tab=checkin`)}
                  >
                    <Icon name="userCheck" size={16} /> Check-in
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {event.status === 'rascunho' && (
        <div className="inline-alert info">
          <Icon name="info" size={16} />
          <span>
            <strong>Pré-escala:</strong> os voluntários ainda não foram notificados. Revise as vagas e
            clique em “Publicar e notificar”.
          </span>
        </div>
      )}
      {!canManage && myAssignment && mySwap && (
        <div className="inline-alert warning">
          <Icon name="refresh" size={16} />
          <span>Sua solicitação de troca está aguardando a liderança.</span>
        </div>
      )}

      <div className="event-body">
        <Tabs tabs={tabs} value={tab} onChange={setTab} />

        {tab === 'escalacao' && (
          <div className="tab-panel">
            {!canManage && (
              <section className={cx('my-participation', myAssignment ? 'has-assignment' : 'no-assignment')}>
                {myAssignment ? (
                  <>
                    <div className="my-participation-status">
                      <span className="toolbar-label">Sua participação</span>
                      <h3>
                        {state.positions.find((position) => position.id === myAssignment.positionId)?.name}
                        {myAssignment.note && <small> · {myAssignment.note}</small>}
                      </h3>
                      <Badge tone={ASSIGNMENT_STATUS_META[myAssignment.status].tone} dot>
                        {ASSIGNMENT_STATUS_META[myAssignment.status].label}
                      </Badge>
                    </div>
                    <div className="my-participation-actions">
                      {myAssignment.status === 'pendente' && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => setAssignmentStatus(event.id, myAssignment.id, 'confirmado')}
                        >
                          <Icon name="check" size={16} /> Confirmar presença
                        </button>
                      )}
                      {myAssignment.status !== 'checkin' && (
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() => checkIn(event.id, myAssignment.id)}
                        >
                          <Icon name="userCheck" size={16} /> Fazer check-in
                        </button>
                      )}
                      {!mySwap && myAssignment.status !== 'checkin' && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setSwapRequestId(myAssignment.id)}
                        >
                          <Icon name="refresh" size={16} /> Solicitar troca
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <EmptyState
                    icon="heart"
                    title="Você não está escalada neste evento"
                    text="Se quiser servir, converse com a liderança do seu departamento."
                  />
                )}
              </section>
            )}

            {canManage && pendingSwaps.length > 0 && (
              <SwapResolver event={event} />
            )}

            <div className="escalation-summary">
              <div>
                <span>Escalados</span>
                <strong>{event.assignments.length}/{needsTotal}</strong>
              </div>
              <div>
                <span>Confirmados</span>
                <strong>{confirmed}</strong>
              </div>
              <div>
                <span>Check-ins</span>
                <strong>{present}</strong>
              </div>
              <div>
                <span>Vagas abertas</span>
                <strong>{Math.max(0, needsTotal - event.assignments.length)}</strong>
              </div>
              <div className="escalation-summary-bar">
                <Progress
                  value={Math.round((event.assignments.length / Math.max(1, needsTotal)) * 100)}
                  tone={event.assignments.length >= needsTotal ? 'success' : 'brand'}
                />
              </div>
            </div>

            {event.departmentIds
              .filter((id) => !visibleDepartmentIds || visibleDepartmentIds.includes(id))
              .map((departmentId) => {
                const department = state.departments.find((item) => item.id === departmentId);
                if (!department) return null;
                const needs = event.needs.filter((need) => {
                  const position = state.positions.find((item) => item.id === need.positionId);
                  return position?.departmentId === departmentId;
                });
                if (!needs.length) return null;
                const deptNeedsTotal = needs.reduce((total, need) => total + need.count, 0);
                const deptAssignments = event.assignments.filter((assignment) => {
                  const position = state.positions.find((item) => item.id === assignment.positionId);
                  return position?.departmentId === departmentId;
                });

                return (
                  <section key={departmentId} className="dept-block">
                    <header className="dept-block-head">
                      <span className="dept-identity">
                        <span className="dept-icon" style={{ background: `${department.color}18`, color: department.color }}>
                          <Icon name={department.icon} size={17} />
                        </span>
                        <span>
                          <strong>{department.name}</strong>
                          <small>{deptAssignments.length} de {deptNeedsTotal} vagas preenchidas</small>
                        </span>
                      </span>
                      {canManage && (
                        <button
                          type="button"
                          className="link-btn"
                          onClick={() => setNeedModalDept(departmentId)}
                        >
                          <Icon name="plus" size={14} /> Adicionar vaga
                        </button>
                      )}
                    </header>

                    <div className="slot-list">
                      {needs.map((need) => {
                        const position = state.positions.find((item) => item.id === need.positionId);
                        const assigned = event.assignments.filter(
                          (assignment) => assignment.positionId === need.positionId,
                        );
                        const extras = assigned.slice(need.count);
                        return (
                          <React.Fragment key={`${need.positionId}-${need.note ?? ''}`}>
                            {Array.from({ length: need.count }).map((_, index) => {
                              const assignment = assigned[index];
                              return assignment ? (
                                <AssignmentRow
                                  key={assignment.id}
                                  event={event}
                                  assignment={assignment}
                                  positionName={position?.name ?? 'Função'}
                                  canManage={canManage}
                                  myId={user.volunteerId}
                                  onRequestSwap={() => setSwapRequestId(assignment.id)}
                                />
                              ) : (
                                <div key={`${need.positionId}-open-${index}`} className="slot-row is-open">
                                  <span className="slot-avatar slot-avatar-open">
                                    <Icon name="userPlus" size={18} />
                                  </span>
                                  <span className="slot-info">
                                    <strong>{position?.name}</strong>
                                    <small>{need.note || 'Vaga aberta'} · aguardando voluntário</small>
                                  </span>
                                  {canManage ? (
                                    <button
                                      type="button"
                                      className="btn btn-soft btn-xs"
                                      onClick={() => setAssignSlot({ positionId: need.positionId, note: need.note })}
                                    >
                                      <Icon name="plus" size={14} /> Escalar
                                    </button>
                                  ) : (
                                    <Badge tone="neutral">vaga aberta</Badge>
                                  )}
                                </div>
                              );
                            })}
                            {extras.map((assignment) => (
                              <AssignmentRow
                                key={assignment.id}
                                event={event}
                                assignment={assignment}
                                positionName={position?.name ?? 'Função'}
                                canManage={canManage}
                                myId={user.volunteerId}
                                onRequestSwap={() => setSwapRequestId(assignment.id)}
                                extra
                              />
                            ))}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </section>
                );
              })}

            {event.assignments.length === 0 && (
              <div className="inline-alert warning">
                <Icon name="sparkles" size={16} />
                <span>
                  Nenhum voluntário escalado. Use a <strong>escala automática</strong> para preencher de
                  forma equilibrada ou escale manualmente.
                </span>
              </div>
            )}
          </div>
        )}

        {tab === 'setlist' && <SetlistTab event={event} canManage={canManage || state.settings.volunteerScheduleAccess} />}
        {tab === 'cronograma' && <TimelineTab event={event} canManage={canManage || state.settings.volunteerScheduleAccess} />}
        {tab === 'checkin' && <CheckinTab event={event} canManage={canManage} />}
        {tab === 'relatorio' && canManage && <ReportTab event={event} />}
      </div>

      <AssignModal
        open={!!assignSlot}
        onClose={() => setAssignSlot(null)}
        event={event}
        positionId={assignSlot?.positionId ?? ''}
        note={assignSlot?.note}
      />

      <AddNeedModal
        open={!!needModalDept}
        onClose={() => setNeedModalDept(null)}
        event={event}
        departmentId={needModalDept}
      />

      <SwapRequestModal
        open={!!swapRequestId}
        onClose={() => setSwapRequestId(null)}
        event={event}
        assignmentId={swapRequestId}
      />

      <Modal
        open={duplicateOpen}
        onClose={() => setDuplicateOpen(false)}
        title="Duplicar evento"
        subtitle="Cria um novo rascunho com a mesma estrutura, setlist e equipe (status pendente)."
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setDuplicateOpen(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                const id = cloneEvent(event.id, duplicateDate);
                setDuplicateOpen(false);
                if (id) navigate(`/escalas/${id}`);
              }}
            >
              <Icon name="copy" size={16} /> Duplicar
            </button>
          </>
        }
      >
        <Field label="Nova data">
          <input
            className="input"
            type="date"
            value={duplicateDate}
            onChange={(event) => setDuplicateDate(event.target.value)}
          />
        </Field>
      </Modal>
    </div>
  );
}

// Pequeno atalho para evitar duplicação no bloco de participação do voluntário.
function AssignmentRow({
  event,
  assignment,
  positionName,
  canManage,
  myId,
  onRequestSwap,
  extra = false,
}: {
  event: ChurchEvent;
  assignment: Assignment;
  positionName: string;
  canManage: boolean;
  myId?: string;
  onRequestSwap: () => void;
  extra?: boolean;
}) {
  const { state, setAssignmentStatus, removeAssignment, checkIn } = useApp();
  const volunteer = state.volunteers.find((item) => item.id === assignment.volunteerId);
  const status = ASSIGNMENT_STATUS_META[assignment.status];
  const isMine = assignment.volunteerId === myId;
  const hasPendingSwap = event.swaps.some(
    (swap) => swap.assignmentId === assignment.id && swap.status === 'pendente',
  );

  return (
    <div className={cx('slot-row', 'is-filled', isMine && 'is-mine', extra && 'is-extra')}>
      <Avatar name={volunteer?.name ?? '?'} size={38} />
      <span className="slot-info">
        <span className="slot-name-line">
          <strong>{volunteer?.name}</strong>
          {isMine && <Badge tone="brand">você</Badge>}
          {extra && <Badge tone="neutral">extra</Badge>}
          {hasPendingSwap && <Badge tone="warning" dot>troca</Badge>}
        </span>
        <small>
          {positionName}
          {assignment.note ? ` · ${assignment.note}` : ''}
        </small>
      </span>
      <Badge tone={status.tone} dot>{status.short}</Badge>
      <span className="slot-actions">
        {canManage && assignment.status === 'pendente' && (
          <button
            type="button"
            className="icon-btn"
            title="Confirmar presença"
            onClick={() => setAssignmentStatus(event.id, assignment.id, 'confirmado')}
          >
            <Icon name="check" size={15} />
          </button>
        )}
        {assignment.status !== 'checkin' && (
          <button
            type="button"
            className="icon-btn"
            title="Fazer check-in"
            onClick={() => checkIn(event.id, assignment.id)}
          >
            <Icon name="userCheck" size={15} />
          </button>
        )}
        {isMine && !hasPendingSwap && assignment.status !== 'checkin' && (
          <button type="button" className="btn btn-ghost btn-xs" onClick={onRequestSwap}>
            <Icon name="refresh" size={13} /> Trocar
          </button>
        )}
        {canManage && (
          <button
            type="button"
            className="icon-btn danger"
            title="Remover da escala"
            onClick={() => removeAssignment(event.id, assignment.id)}
          >
            <Icon name="x" size={15} />
          </button>
        )}
      </span>
    </div>
  );
}

function AssignModal({
  open,
  onClose,
  event,
  positionId,
  note,
}: {
  open: boolean;
  onClose: () => void;
  event: ChurchEvent;
  positionId: string;
  note?: string;
}) {
  const { state, assignVolunteer } = useApp();
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const position = state.positions.find((item) => item.id === positionId);
  const month = event.date.slice(0, 7);
  const term = search.trim().toLowerCase();

  const candidates = useMemo(() => {
    return state.volunteers
      .filter((volunteer) => volunteer.active)
      .filter((volunteer) => !event.assignments.some((a) => a.volunteerId === volunteer.id))
      .filter((volunteer) => showAll || volunteer.positionIds.includes(positionId))
      .filter(
        (volunteer) =>
          !term ||
          `${volunteer.name} ${volunteer.positionIds
            .map((id) => state.positions.find((p) => p.id === id)?.name)
            .join(' ')}`
            .toLowerCase()
            .includes(term),
      )
      .map((volunteer) => {
        const load = state.events.reduce((total, item) => {
          if (item.date.slice(0, 7) !== month || item.status === 'cancelada') return total;
          return total + item.assignments.filter((a) => a.volunteerId === volunteer.id).length;
        }, 0);
        const blocked = volunteer.blockedDates.find((entry) => entry.date === event.date);
        const otherSameDay = state.events.find(
          (item) =>
            item.id !== event.id &&
            item.date === event.date &&
            item.status !== 'cancelada' &&
            item.assignments.some((a) => a.volunteerId === volunteer.id),
        );
        return {
          volunteer,
          load,
          blocked,
          otherSameDay,
          hasPosition: volunteer.positionIds.includes(positionId),
          validated: !state.settings.roleValidation || volunteer.stage === 'validado',
        };
      })
      .sort((a, b) => {
        const score = (item: typeof a) =>
          (item.hasPosition ? 0 : 4) +
          (item.blocked ? 8 : 0) +
          (item.otherSameDay ? 4 : 0) +
          (item.validated ? 0 : 2) +
          item.load;
        return score(a) - score(b) || a.volunteer.name.localeCompare(b.volunteer.name);
      });
  }, [event, month, positionId, search, showAll, state.events, state.positions, state.volunteers]);

  const selected = candidates.find((candidate) => candidate.volunteer.id === selectedId);

  const confirmAssign = (addPosition?: 'all') => {
    if (!selected) return;
    const ok = assignVolunteer(event.id, positionId, selected.volunteer.id, {
      note,
      addPosition: addPosition === 'all' ? 'all' : undefined,
    });
    if (ok) {
      setSelectedId(null);
      setSearch('');
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setSelectedId(null);
        onClose();
      }}
      title={`Escalar · ${position?.name ?? 'Função'}`}
      subtitle={`${event.title} · ${fmtDate(event.date)}${note ? ` · ${note}` : ''}`}
      wide
      footer={
        selected ? (
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setSelectedId(null)}>
              Voltar
            </button>
            {!selected.hasPosition ? (
              <>
                <button type="button" className="btn btn-soft" onClick={() => confirmAssign()}>
                  Só neste evento
                </button>
                <button type="button" className="btn btn-primary" onClick={() => confirmAssign('all')}>
                  <Icon name="userCheck" size={16} /> Adicionar à função e escalar
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => confirmAssign()}>
                <Icon name="check" size={16} />
                {selected.blocked || selected.otherSameDay ? 'Escalar mesmo assim' : 'Escalar voluntário'}
              </button>
            )}
          </>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Fechar
          </button>
        )
      }
    >
      <div className="assign-toolbar">
        <span className="filter-search">
          <Icon name="search" size={16} />
          <input
            className="input input-sm"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar voluntário..."
            autoFocus
          />
        </span>
        <label className="checkbox-inline">
          <input
            type="checkbox"
            checked={showAll}
            onChange={(event) => setShowAll(event.target.checked)}
          />
          Mostrar todos (inclusive sem a função)
        </label>
      </div>

      {candidates.length === 0 ? (
        <EmptyState
          icon="users"
          title="Nenhum voluntário disponível"
          text="Todos já estão escalados neste evento ou não têm a função cadastrada."
        />
      ) : (
        <div className="assign-list">
          {candidates.map((candidate) => {
            const hasConflict = candidate.blocked || candidate.otherSameDay;
            return (
              <button
                key={candidate.volunteer.id}
                type="button"
                className={cx(
                  'assign-row',
                  selectedId === candidate.volunteer.id && 'is-selected',
                  hasConflict && 'has-conflict',
                )}
                onClick={() => setSelectedId(candidate.volunteer.id)}
              >
                <Avatar name={candidate.volunteer.name} size={38} />
                <span className="assign-info">
                  <span className="assign-name-line">
                    <strong>{candidate.volunteer.name}</strong>
                    {!candidate.validated && (
                      <Badge tone={candidate.volunteer.stage === 'triagem' ? 'info' : 'warning'}>
                        {candidate.volunteer.stage === 'triagem' ? 'em triagem' : 'a validar'}
                      </Badge>
                    )}
                    {!candidate.hasPosition && <Badge tone="neutral">sem a função</Badge>}
                  </span>
                  <small>
                    {candidate.volunteer.tags.join(' · ') || 'Sem tags'} · {candidate.load} escala(s) no mês
                  </small>
                  {candidate.blocked && (
                    <span className="assign-warning">
                      <Icon name="alert" size={13} /> Indisponível: {candidate.blocked.reason || 'data bloqueada'}
                    </span>
                  )}
                  {candidate.otherSameDay && (
                    <span className="assign-warning">
                      <Icon name="alert" size={13} /> Já está em outra equipe neste dia
                    </span>
                  )}
                </span>
                <span className={cx('assign-radio', selectedId === candidate.volunteer.id && 'is-on')}>
                  {selectedId === candidate.volunteer.id && <Icon name="check" size={13} />}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {!selected && (
        <div className="inline-info">
          <Icon name="info" size={16} />
          <span>
            A lista prioriza quem tem a função, está disponível e tem menos escalas neste mês. Para
            escalar alguém sem a função, marque “Mostrar todos”.
          </span>
        </div>
      )}
    </Modal>
  );
}

function AddNeedModal({
  open,
  onClose,
  event,
  departmentId,
}: {
  open: boolean;
  onClose: () => void;
  event: ChurchEvent;
  departmentId: string | null;
}) {
  const { state, addNeed, toast } = useApp();
  const [positionId, setPositionId] = useState('');
  const [note, setNote] = useState('');

  const positions = state.positions.filter((position) => position.departmentId === departmentId);

  React.useEffect(() => {
    if (!open) return;
    setPositionId(positions[0]?.id ?? '');
    setNote('');
  }, [open, departmentId]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Adicionar vaga pontual"
      subtitle="A vaga vale apenas para este evento, sem alterar a recorrência."
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (!positionId) {
                toast('Escolha uma função.', 'error');
                return;
              }
              addNeed(event.id, positionId, note.trim() || undefined);
              toast('Vaga adicionada ao evento.');
              onClose();
            }}
          >
            <Icon name="plus" size={16} /> Adicionar vaga
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Função">
          <select className="input" value={positionId} onChange={(event) => setPositionId(event.target.value)}>
            {positions.map((position) => (
              <option key={position.id} value={position.id}>
                {position.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Sub-localização / observação" hint="Ex.: Sala 3 a 5 anos, Estacionamento, Telão principal.">
          <input
            className="input"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Opcional"
          />
        </Field>
      </div>
    </Modal>
  );
}

function SwapResolver({ event }: { event: ChurchEvent }) {
  const { state, resolveSwap } = useApp();
  const [choices, setChoices] = useState<Record<string, string>>({});

  const pending = event.swaps.filter((swap) => swap.status === 'pendente');

  return (
    <section className="swap-panel">
      <header className="section-mini-head">
        <strong><Icon name="refresh" size={16} /> Trocas aguardando resolução</strong>
        <Badge tone="warning">{pending.length}</Badge>
      </header>
      {pending.map((swap) => {
        const assignment = event.assignments.find((item) => item.id === swap.assignmentId);
        const volunteer = state.volunteers.find((item) => item.id === swap.volunteerId);
        const position = state.positions.find((item) => item.id === assignment?.positionId);
        const substitutes = state.volunteers.filter(
          (candidate) =>
            candidate.active &&
            (!state.settings.roleValidation || candidate.stage === 'validado') &&
            assignment &&
            candidate.positionIds.includes(assignment.positionId) &&
            candidate.id !== swap.volunteerId &&
            !candidate.blockedDates.some((entry) => entry.date === event.date) &&
            !event.assignments.some((item) => item.volunteerId === candidate.id) &&
            !state.events.some(
              (other) =>
                other.id !== event.id &&
                other.date === event.date &&
                other.status !== 'cancelada' &&
                other.assignments.some((item) => item.volunteerId === candidate.id),
            ),
        );
        return (
          <div key={swap.id} className="swap-card">
            <Avatar name={volunteer?.name ?? '?'} size={36} />
            <div className="swap-info">
              <strong>{volunteer?.name} pediu troca</strong>
              <small>{position?.name} · {assignment?.note ?? 'sem observação'}</small>
              <p>“{swap.reason}”</p>
            </div>
            <div className="swap-actions">
              {substitutes.length > 0 ? (
                <select
                  className="input input-sm"
                  value={choices[swap.id] ?? ''}
                  onChange={(event) =>
                    setChoices((prev) => ({ ...prev, [swap.id]: event.target.value }))
                  }
                >
                  <option value="">Escolher substituto...</option>
                  {substitutes.map((substitute) => (
                    <option key={substitute.id} value={substitute.id}>
                      {substitute.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="muted-text small">Sem substituto disponível</span>
              )}
              <button
                type="button"
                className="btn btn-primary btn-xs"
                disabled={!choices[swap.id]}
                onClick={() => resolveSwap(event.id, swap.id, 'aprovar', choices[swap.id])}
              >
                Aprovar troca
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => resolveSwap(event.id, swap.id, 'recusar')}
              >
                Recusar
              </button>
            </div>
          </div>
        );
      })}
    </section>
  );
}

function SwapRequestModal({
  open,
  onClose,
  event,
  assignmentId,
}: {
  open: boolean;
  onClose: () => void;
  event: ChurchEvent;
  assignmentId: string | null;
}) {
  const { requestSwap, toast } = useApp();
  const [reason, setReason] = useState('');
  const assignment = event.assignments.find((item) => item.id === assignmentId);

  React.useEffect(() => {
    if (open) setReason('');
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Solicitar troca"
      subtitle="A liderança recebe o pedido e busca um substituto disponível."
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (!reason.trim()) {
                toast('Explique brevemente o motivo da troca.', 'error');
                return;
              }
              if (assignment) {
                requestSwap(event.id, assignment.id, reason.trim());
                onClose();
              }
            }}
          >
            <Icon name="refresh" size={16} /> Enviar pedido
          </button>
        </>
      }
    >
      <div className="form-grid">
        <div className="span-2">
          <span className="field-label">Sua vaga</span>
          <div className="swap-target">
            <Icon name="calendar" size={17} />
            <span>
              <strong>{event.title}</strong>
              <small>{fmtWeekday(event.date)}, {fmtDate(event.date)} · {event.startTime}</small>
            </span>
          </div>
        </div>
        <Field label="Motivo da troca" className="span-2">
          <textarea
            className="input textarea"
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Ex.: surgiu um compromisso de trabalho neste horário."
          />
        </Field>
      </div>
      <div className="inline-info">
        <Icon name="info" size={16} />
        <span>
          Você continua escalado até que a liderança aprove a troca. O líder verá apenas as pessoas
          disponíveis para a sua função nessa data.
        </span>
      </div>
    </Modal>
  );
}
