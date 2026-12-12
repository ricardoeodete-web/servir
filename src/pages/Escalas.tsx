import React, { useEffect, useMemo, useState } from 'react';
import type { ChurchEvent, Department } from '../types';
import type { EventDraft } from '../store/AppStore';
import { useApp } from '../store/AppStore';
import { navigate } from '../router';
import { EVENT_STATUS_META } from '../lib/labels';
import {
  compareEvents,
  cx,
  fmtDateShort,
  fmtMonthYear,
  fmtWeekday,
  monthKey,
  parseISO,
  relativeDay,
  todayISO,
} from '../lib/utils';
import {
  AvatarStack,
  Badge,
  EmptyState,
  Field,
  FilterChip,
  Modal,
  PageHead,
  Progress,
  Tabs,
} from '../components/ui';
import { Icon } from '../components/Icons';

type RangeTab = 'proximas' | 'historico' | 'todas';

export function EscalasPage() {
  const { state, createEvents } = useApp();
  const user = state.user!;
  const today = todayISO();
  const [range, setRange] = useState<RangeTab>('proximas');
  const [department, setDepartment] = useState('all');
  const [month, setMonth] = useState('all');
  const [search, setSearch] = useState('');
  const [view, setView] = useState<'cards' | 'table'>('cards');
  const [modalOpen, setModalOpen] = useState(false);

  const canManage = user.role !== 'volunteer';
  const allowedDepartments =
    user.role === 'leader' && user.departmentIds?.length
      ? state.departments.filter((item) => user.departmentIds?.includes(item.id))
      : state.departments;

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
    if (params.get('new') === '1' && canManage) setModalOpen(true);
  }, [canManage]);

  const visibleEvents = useMemo(
    () =>
      state.events.filter((event) => {
        if (
          user.role === 'leader' &&
          user.departmentIds?.length &&
          !event.departmentIds.some((id) => user.departmentIds?.includes(id))
        ) {
          return false;
        }
        if (
          user.role === 'volunteer' &&
          !event.assignments.some((assignment) => assignment.volunteerId === user.volunteerId)
        ) {
          return false;
        }
        return true;
      }),
    [state.events, user.departmentIds, user.role, user.volunteerId],
  );

  const months = useMemo(
    () =>
      Array.from(new Set(visibleEvents.map((event) => monthKey(event.date)))).sort(),
    [visibleEvents],
  );

  const events = useMemo(() => {
    return visibleEvents
      .filter((event) => {
        if (range === 'proximas' && !(event.date >= today && event.status !== 'cancelada')) return false;
        if (range === 'historico' && !(event.date < today || event.status === 'concluida' || event.status === 'cancelada')) return false;
        if (department !== 'all' && !event.departmentIds.includes(department)) return false;
        if (month !== 'all' && monthKey(event.date) !== month) return false;
        if (search && !event.title.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
      })
      .sort((a, b) => (range === 'historico' ? -compareEvents(a, b) : compareEvents(a, b)));
  }, [department, month, range, search, today, visibleEvents]);

  const groupedByMonth = useMemo(() => {
    const groups = new Map<string, ChurchEvent[]>();
    for (const event of events) {
      const key = monthKey(event.date);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(event);
    }
    return Array.from(groups.entries());
  }, [events]);

  const counts = useMemo(
    () => ({
      proximas: visibleEvents.filter((event) => event.date >= today && event.status !== 'cancelada').length,
      historico: visibleEvents.filter((event) => event.date < today || event.status === 'concluida').length,
      todas: visibleEvents.length,
    }),
    [visibleEvents, today],
  );

  return (
    <div className="escalas-page">
      <PageHead
        eyebrow="Ciclo completo da escala"
        title="Escalas"
        subtitle={
          canManage
            ? 'Crie, publique, acompanhe confirmações e faça check-in sem sair desta tela.'
            : 'Acompanhe suas escalas, confirme presença e organize suas trocas.'
        }
        actions={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => navigate(canManage ? '/pessoas' : '/pessoas?tab=cuidado')}
            >
              <Icon name="users" size={17} />
              {canManage ? 'Equipe' : 'Minha disponibilidade'}
            </button>
            {canManage && (
              <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
                <Icon name="plus" size={17} />
                Nova escala
              </button>
            )}
          </>
        }
      />

      <div className="filter-bar">
        <Tabs
          pill
          value={range}
          onChange={(value) => setRange(value as RangeTab)}
          tabs={[
            { id: 'proximas', label: 'Próximas', count: counts.proximas },
            { id: 'historico', label: 'Histórico', count: counts.historico },
            { id: 'todas', label: 'Todas', count: counts.todas },
          ]}
        />

        <div className="filter-controls">
          <span className="filter-search">
            <Icon name="search" size={16} />
            <input
              className="input input-sm"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar escala..."
            />
          </span>
          <select className="input input-inline input-sm" value={department} onChange={(event) => setDepartment(event.target.value)}>
            <option value="all">Todos os departamentos</option>
            {allowedDepartments.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <select className="input input-inline input-sm" value={month} onChange={(event) => setMonth(event.target.value)}>
            <option value="all">Todos os meses</option>
            {months.map((key) => (
              <option key={key} value={key}>
                {fmtMonthYear(parseISO(`${key}-01`))}
              </option>
            ))}
          </select>
          <span className="view-toggle">
            <button
              type="button"
              className={cx('icon-btn', view === 'cards' && 'is-active')}
              onClick={() => setView('cards')}
              aria-label="Visão em cartões"
            >
              <Icon name="grid" size={17} />
            </button>
            <button
              type="button"
              className={cx('icon-btn', view === 'table' && 'is-active')}
              onClick={() => setView('table')}
              aria-label="Visão em grade/lote"
            >
              <Icon name="list" size={17} />
            </button>
          </span>
        </div>
      </div>

      {events.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon="calendar"
            title="Nenhuma escala neste filtro"
            text={
              canManage
                ? 'Ajuste os filtros ou crie uma nova escala para a sua equipe.'
                : 'Ajuste os filtros para encontrar uma das suas escalas.'
            }
            action={
              canManage ? (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
                  <Icon name="plus" size={16} /> Nova escala
                </button>
              ) : undefined
            }
          />
        </div>
      ) : view === 'cards' ? (
        <div className="month-groups">
          {groupedByMonth.map(([key, group]) => (
            <section key={key} className="month-group">
              <div className="month-group-head">
                <h2>{fmtMonthYear(parseISO(`${key}-01`))}</h2>
                <span>{group.length} escala(s)</span>
              </div>
              <div className="event-grid">
                {group.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="panel table-panel">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Evento</th>
                  <th>Data</th>
                  <th>Departamentos</th>
                  <th>Preenchimento</th>
                  <th>Confirmações</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {events.map((event) => {
                  const confirmed = event.assignments.filter(
                    (assignment) => assignment.status === 'confirmado' || assignment.status === 'checkin',
                  ).length;
                  const filled = event.assignments.length;
                  return (
                    <tr key={event.id} onClick={() => navigate(`/escalas/${event.id}`)} className="is-clickable">
                      <td>
                        <strong>{event.title}</strong>
                        <small>{event.startTime} · {event.location}</small>
                      </td>
                      <td>{fmtDateShort(event.date)}</td>
                      <td>
                        <span className="dept-dots">
                          {event.departmentIds.map((id) => {
                            const dept = state.departments.find((item) => item.id === id);
                            return (
                              <span key={id} className="dept-chip" style={{ background: `${dept?.color}18`, color: dept?.color }}>
                                {dept?.name}
                              </span>
                            );
                          })}
                        </span>
                      </td>
                      <td>
                        <span className="table-progress">
                          <Progress value={Math.round((filled / Math.max(1, event.needs.reduce((t, n) => t + n.count, 0))) * 100)} />
                          <small>{filled} vagas</small>
                        </span>
                      </td>
                      <td>{confirmed}/{filled}</td>
                      <td>
                        <Badge tone={EVENT_STATUS_META[event.status].tone} dot>
                          {EVENT_STATUS_META[event.status].label}
                        </Badge>
                      </td>
                      <td>
                        <Icon name="chevronRight" size={16} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <NewEventModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        allowedDepartments={allowedDepartments}
        onCreate={(draft) => {
          createEvents(draft);
          setModalOpen(false);
        }}
      />
    </div>
  );
}

function EventCard({ event }: { event: ChurchEvent }) {
  const { state } = useApp();
  const confirmed = event.assignments.filter(
    (assignment) => assignment.status === 'confirmado' || assignment.status === 'checkin',
  ).length;
  const totalSlots = event.needs.reduce((total, need) => total + need.count, 0);
  const filledPercent = Math.round((event.assignments.length / Math.max(1, totalSlots)) * 100);
  const pendingSwaps = event.swaps.filter((swap) => swap.status === 'pendente').length;
  const names = event.assignments
    .map((assignment) => state.volunteers.find((volunteer) => volunteer.id === assignment.volunteerId)?.name)
    .filter((name): name is string => Boolean(name));

  return (
    <button type="button" className="event-card" onClick={() => navigate(`/escalas/${event.id}`)}>
      <header className="event-card-head">
        <span className="event-date">
          <strong>{parseISO(event.date).getDate()}</strong>
          <small>{fmtDateShort(event.date).split(' ')[1]}</small>
        </span>
        <span className="event-card-titles">
          <span className="event-card-title-line">
            <strong>{event.title}</strong>
            <Badge tone={EVENT_STATUS_META[event.status].tone} dot>
              {EVENT_STATUS_META[event.status].label}
            </Badge>
          </span>
          <small>
            {fmtWeekday(event.date)} · {event.startTime}–{event.endTime}
          </small>
          <small>
            <Icon name="mapPin" size={12} /> {event.location}
          </small>
        </span>
        {relativeDay(event.date) && <span className="event-relative">{relativeDay(event.date)}</span>}
      </header>

      <div className="event-card-depts">
        {event.departmentIds.map((id) => {
          const dept = state.departments.find((item) => item.id === id);
          if (!dept) return null;
          return (
            <span key={id} className="dept-tag" style={{ color: dept.color, background: `${dept.color}14` }}>
              <span style={{ background: dept.color }} />
              {dept.name}
            </span>
          );
        })}
        {pendingSwaps > 0 && <Badge tone="warning" dot>{pendingSwaps} troca(s)</Badge>}
      </div>

      <div className="event-card-team">
        {names.length ? <AvatarStack names={names} max={5} size={26} /> : <small className="muted-text">Ninguém escalado ainda</small>}
        <span className="event-card-count">{event.assignments.length}/{totalSlots}</span>
      </div>

      <div className="event-card-foot">
        <span className="event-progress-line">
          <Progress value={filledPercent} tone={filledPercent >= 80 ? 'success' : filledPercent >= 40 ? 'brand' : 'warning'} />
          <small>
            {event.assignments.length} de {totalSlots} vagas · {confirmed} confirmados
          </small>
        </span>
        <span className="event-open">
          Abrir <Icon name="chevronRight" size={14} />
        </span>
      </div>
    </button>
  );
}

function NewEventModal({
  open,
  onClose,
  onCreate,
  allowedDepartments,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (draft: EventDraft) => void;
  allowedDepartments: Department[];
}) {
  const { toast } = useApp();
  const [title, setTitle] = useState('Culto de Domingo');
  const [date, setDate] = useState(todayISO());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('11:00');
  const [location, setLocation] = useState('Templo Principal');
  const [departmentIds, setDepartmentIds] = useState<string[]>(allowedDepartments.map((d) => d.id));
  const [notes, setNotes] = useState('');
  const [dressCode, setDressCode] = useState('');
  const [recurrence, setRecurrence] = useState<EventDraft['recurrence']>('none');
  const [until, setUntil] = useState(() => {
    const base = parseISO(todayISO());
    base.setMonth(base.getMonth() + 2);
    return base.toISOString().slice(0, 10);
  });

  useEffect(() => {
    if (!open) return;
    setDepartmentIds(allowedDepartments.map((department) => department.id));
  }, [open, allowedDepartments]);

  const toggleDepartment = (id: string) => {
    setDepartmentIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nova escala"
      subtitle="Crie um evento único ou uma recorrência. A estrutura de funções é gerada automaticamente por departamento."
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (!title.trim()) {
                toast('Informe o nome do evento.', 'error');
                return;
              }
              if (!departmentIds.length) {
                toast('Selecione ao menos um departamento.', 'error');
                return;
              }
              if (recurrence !== 'none' && until < date) {
                toast('A data final da recorrência precisa ser depois do início.', 'error');
                return;
              }
              onCreate({
                title: title.trim(),
                date,
                startTime,
                endTime,
                location,
                departmentIds,
                notes,
                dressCode,
                recurrence,
                until: recurrence === 'none' ? undefined : until,
              });
            }}
          >
            <Icon name="plus" size={17} />
            Criar escala
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Nome do evento" className="span-2">
          <input className="input" value={title} onChange={(event) => setTitle(event.target.value)} />
        </Field>
        <Field label="Data">
          <input className="input" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Field label="Local">
          <input className="input" value={location} onChange={(event) => setLocation(event.target.value)} />
        </Field>
        <Field label="Início">
          <input className="input" type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} />
        </Field>
        <Field label="Término">
          <input className="input" type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} />
        </Field>
        <Field label="Recorrência">
          <select
            className="input"
            value={recurrence}
            onChange={(event) => setRecurrence(event.target.value as EventDraft['recurrence'])}
          >
            <option value="none">Evento único</option>
            <option value="weekly">Semanal</option>
            <option value="biweekly">Quinzenal</option>
            <option value="monthly">Mensal</option>
          </select>
        </Field>
        {recurrence !== 'none' && (
          <Field label="Repetir até">
            <input className="input" type="date" value={until} onChange={(event) => setUntil(event.target.value)} />
          </Field>
        )}

        <div className="span-2">
          <span className="field-label">Departamentos envolvidos</span>
          <div className="check-chips">
            {allowedDepartments.map((department) => (
              <button
                key={department.id}
                type="button"
                className={cx('check-chip', departmentIds.includes(department.id) && 'is-active')}
                onClick={() => toggleDepartment(department.id)}
                style={
                  departmentIds.includes(department.id)
                    ? { borderColor: department.color, color: department.color, background: `${department.color}12` }
                    : undefined
                }
              >
                <span
                  className="check-chip-dot"
                  style={{ background: departmentIds.includes(department.id) ? department.color : undefined }}
                />
                {department.name}
                {departmentIds.includes(department.id) && <Icon name="check" size={13} />}
              </button>
            ))}
          </div>
        </div>

        <Field label="Observações para a equipe" className="span-2">
          <textarea
            className="input textarea"
            rows={2}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Ex.: chegar 30 minutos antes, recepção abre às 08:20..."
          />
        </Field>
        <Field label="Paleta / vestimenta (opcional)" className="span-2">
          <input
            className="input"
            value={dressCode}
            onChange={(event) => setDressCode(event.target.value)}
            placeholder="Ex.: camiseta da igreja, tons de azul..."
          />
        </Field>
      </div>

      <div className="inline-info">
        <Icon name="info" size={16} />
        <span>
          As vagas são criadas a partir das funções de cada departamento. Ajustes pontuais podem ser
          feitos somente neste evento, sem alterar a série.
        </span>
      </div>
    </Modal>
  );
}
