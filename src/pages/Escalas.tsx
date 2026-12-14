import React, { useEffect, useMemo, useState } from 'react';
import type { ChurchEvent, Department } from '../types';
import type { EventDraft } from '../store/AppStore';
import { useApp } from '../store/AppStore';
import { navigate } from '../router';
import { EVENT_STATUS_META } from '../lib/labels';
import {
  addDaysISO,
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
import { ScaleGrid } from '../components/ScaleGrid';

type RangeTab = 'proximas' | 'voce' | 'historico' | 'todas';

interface EventFilters {
  name: string;
  departmentIds: string[];
  from: string;
  to: string;
  status: '' | ChurchEvent['status'];
}

const NO_FILTERS: EventFilters = { name: '', departmentIds: [], from: '', to: '', status: '' };

export function EscalasPage() {
  const { state, createEvents, cloneEvent, setEventStatus, toast, autoScheduleMany } = useApp();
  const user = state.user!;
  const today = todayISO();
  const [range, setRange] = useState<RangeTab>('proximas');
  const [department, setDepartment] = useState('all');
  const [month, setMonth] = useState('all');
  const [search, setSearch] = useState('');
  const [view, setView] = useState<'cards' | 'table' | 'calendar'>('cards');
  const [modalOpen, setModalOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<EventFilters>(NO_FILTERS);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [gridOpen, setGridOpen] = useState(false);
  const [calMonth, setCalMonth] = useState(() => monthKey(todayISO()));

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
        if (
          range === 'voce' &&
          !event.assignments.some((assignment) => assignment.volunteerId === user.volunteerId)
        )
          return false;
        if (
          range === 'historico' &&
          !(
            event.date < today ||
            event.status === 'concluida' ||
            event.status === 'cancelada' ||
            event.status === 'nao_realizada'
          )
        )
          return false;
        if (filters.name && !event.title.toLowerCase().includes(filters.name.toLowerCase())) return false;
        if (
          filters.departmentIds.length &&
          !event.departmentIds.some((id) => filters.departmentIds.includes(id))
        )
          return false;
        if (filters.from && event.date < filters.from) return false;
        if (filters.to && event.date > filters.to) return false;
        if (filters.status && event.status !== filters.status) return false;
        if (department !== 'all' && !event.departmentIds.includes(department)) return false;
        if (month !== 'all' && monthKey(event.date) !== month) return false;
        if (search && !event.title.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
      })
      .sort((a, b) => (range === 'historico' ? -compareEvents(a, b) : compareEvents(a, b)));
  }, [department, month, range, search, today, visibleEvents, filters, user.volunteerId]);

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
      voce: visibleEvents.filter((event) =>
        event.assignments.some((assignment) => assignment.volunteerId === user.volunteerId),
      ).length,
      todas: visibleEvents.length,
    }),
    [visibleEvents, today, user.volunteerId],
  );

  const runAutoSelected = () => {
    if (!selected.length) {
      toast('Marque os eventos (dias) que deseja escalar.', 'info');
      return;
    }
    const { assigned, skipped } = autoScheduleMany(selected);
    toast(
      assigned
        ? `Escala automática: ${assigned} voluntário(s) escalado(s).${skipped ? ` ${skipped} vaga(s) sem candidato.` : ''}`
        : 'Nenhuma vaga preenchida: não há candidatos livres para as vagas abertas.',
      assigned ? 'success' : 'info',
    );
  };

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

      {canManage && (
        <div className="escalas-actions">
          {selectMode ? (
            <>
              <label className="select-all">
                <input
                  type="checkbox"
                  checked={events.length > 0 && selected.length === events.length}
                  ref={(el) => {
                    if (el) el.indeterminate = selected.length > 0 && selected.length < events.length;
                  }}
                  onChange={(e) => setSelected(e.target.checked ? events.map((ev) => ev.id) : [])}
                />
                Selecionar todos
              </label>
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setSelectMode(false);
                  setSelected([]);
                }}
              >
                Cancelar
              </button>
              <button type="button" className="btn btn-accent btn-sm" onClick={runAutoSelected}>
                <Icon name="sparkles" size={16} /> Gerar escala automática{selected.length ? ` (${selected.length})` : ''}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-accent btn-sm"
                onClick={() => {
                  setSelectMode(true);
                  toast('Marque os dias (eventos) e toque em "Gerar escala automática".', 'info');
                }}
              >
                <Icon name="sparkles" size={16} /> Gerar escala automática
              </button>
              <button type="button" className="link-btn" onClick={() => setSelectMode(true)}>
                <Icon name="calendarCheck" size={17} /> Escalar vários eventos
              </button>
              <span className="popover-wrap">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActionsOpen((v) => !v)} aria-expanded={actionsOpen}>
                  <Icon name="filter" size={16} /> Ações
                </button>
                {actionsOpen && (
                  <>
                    <div className="popover-scrim" onClick={() => setActionsOpen(false)} />
                    <div className="popover actions-popover">
                      <button type="button" className="menu-item" onClick={() => { setActionsOpen(false); setModalOpen(true); }}>
                        <Icon name="plus" size={17} /> Criar evento
                      </button>
                      <button
                        type="button"
                        className="menu-item"
                        onClick={() => {
                          setActionsOpen(false);
                          setView((v) => (v === 'calendar' ? 'cards' : 'calendar'));
                        }}
                      >
                        <Icon name="calendar" size={17} /> {view === 'calendar' ? 'Modo lista' : 'Modo calendário'}
                      </button>
                      <button type="button" className="menu-item" onClick={() => { setActionsOpen(false); setFiltersOpen(true); }}>
                        <Icon name="filter" size={17} /> Filtrar eventos
                      </button>
                    </div>
                  </>
                )}
              </span>
            </>
          )}
        </div>
      )}

      <div className="filter-bar">
        <Tabs
          pill
          value={range}
          onChange={(value) => setRange(value as RangeTab)}
          tabs={[
            { id: 'proximas', label: 'Próximas', count: counts.proximas },
            ...(user.volunteerId ? [{ id: 'voce', label: 'Você na escala', count: counts.voce }] : []),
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
      ) : view === 'calendar' ? (
        <CalendarView events={events} month={calMonth} onMonth={setCalMonth} />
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
                  <EventCard
                    key={event.id}
                    event={event}
                    canManage={canManage}
                    selectMode={selectMode}
                    selected={selected.includes(event.id)}
                    onToggle={() =>
                      setSelected((cur) =>
                        cur.includes(event.id) ? cur.filter((id) => id !== event.id) : [...cur, event.id],
                      )
                    }
                    onDuplicate={() => {
                      const id = cloneEvent(event.id, addDaysISO(event.date, 7));
                      if (id) toast('Evento duplicado para a semana seguinte.');
                    }}
                    onStatus={(status) => setEventStatus(event.id, status)}
                  />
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

      {selectMode && selected.length > 0 && (
        <div className="select-bar">
          <button
            type="button"
            className="btn btn-accent"
            onClick={runAutoSelected}
          >
            <Icon name="sparkles" size={18} /> Gerar escala automática
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setGridOpen(true)}>
            <Icon name="calendarCheck" size={18} /> Escalar {selected.length} evento{selected.length === 1 ? '' : 's'}
          </button>
        </div>
      )}

      <ScaleGrid open={gridOpen} eventIds={selected} onClose={() => setGridOpen(false)} />

      <FiltersModal
        open={filtersOpen}
        value={filters}
        departments={allowedDepartments}
        onClose={() => setFiltersOpen(false)}
        onApply={(f) => {
          setFilters(f);
          setFiltersOpen(false);
        }}
      />

      <NewEventModal
        events={visibleEvents}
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

function EventCard({
  event,
  canManage,
  selectMode,
  selected,
  onToggle,
  onDuplicate,
  onStatus,
}: {
  event: ChurchEvent;
  canManage: boolean;
  selectMode: boolean;
  selected: boolean;
  onToggle: () => void;
  onDuplicate: () => void;
  onStatus: (status: ChurchEvent['status']) => void;
}) {
  const { state } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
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
    <div className={cx('event-card-wrap', selected && 'is-selected')}>
    <button
      type="button"
      className="event-card"
      aria-pressed={selectMode ? selected : undefined}
      onClick={() => (selectMode ? onToggle() : navigate(`/escalas/${event.id}`))}
    >
      <header className="event-card-head">
        {selectMode && (
          <span className={cx('select-box', selected && 'is-on')} aria-hidden="true">
            {selected && <Icon name="check" size={14} />}
          </span>
        )}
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
        {!canManage && (
          <span className="event-open">
            Abrir <Icon name="chevronRight" size={14} />
          </span>
        )}
      </div>
    </button>
    {canManage && !selectMode && (
      <span className="card-menu-wrap">
        <button
          type="button"
          className="icon-btn"
          aria-label={`Mais ações de ${event.title}`}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          <Icon name="more" size={18} />
        </button>
        {menuOpen && (
          <>
            <div className="popover-scrim" onClick={() => setMenuOpen(false)} />
            <div className="popover card-menu">
              <button type="button" className="menu-item" onClick={() => navigate(`/escalas/${event.id}`)}>
                <Icon name="chevronRight" size={16} /> Abrir escala
              </button>
              <button type="button" className="menu-item" onClick={() => { setMenuOpen(false); onDuplicate(); }}>
                <Icon name="copy" size={16} /> Duplicar para a próxima semana
              </button>
              {event.status !== 'nao_realizada' && (
                <button type="button" className="menu-item" onClick={() => { setMenuOpen(false); onStatus('nao_realizada'); }}>
                  <Icon name="calendarX" size={16} /> Marcar como não realizada
                </button>
              )}
              {event.status !== 'cancelada' && (
                <button type="button" className="menu-item danger" onClick={() => { setMenuOpen(false); onStatus('cancelada'); }}>
                  <Icon name="x" size={16} /> Cancelar evento
                </button>
              )}
            </div>
          </>
        )}
      </span>
    )}
    </div>
  );
}

function FiltersModal({
  open,
  value,
  departments,
  onClose,
  onApply,
}: {
  open: boolean;
  value: EventFilters;
  departments: Department[];
  onClose: () => void;
  onApply: (f: EventFilters) => void;
}) {
  const [draft, setDraft] = useState<EventFilters>(value);
  useEffect(() => {
    if (open) setDraft(value);
  }, [open, value]);

  const set = <K extends keyof EventFilters>(key: K, v: EventFilters[K]) =>
    setDraft((d) => ({ ...d, [key]: v }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Filtros"
      footer={
        <>
          <button type="button" className="link-btn" onClick={() => setDraft(NO_FILTERS)}>
            Limpar todos
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onApply(draft)}>
            Aplicar
          </button>
        </>
      }
    >
      <div className="filter-sections">
        <section>
          <header><h4>Filtro por nome</h4><button type="button" className="link-btn" onClick={() => set('name', '')}>Limpar</button></header>
          <span className="input-with-icon">
            <input
              className="input"
              placeholder="Nome do evento"
              value={draft.name}
              onChange={(e) => set('name', e.target.value)}
              aria-label="Nome do evento"
            />
            <Icon name="search" size={17} />
          </span>
        </section>
        <section>
          <header><h4>Filtrar por departamento</h4><button type="button" className="link-btn" onClick={() => set('departmentIds', [])}>Limpar</button></header>
          <div className="check-chips">
            {departments.map((d) => {
              const on = draft.departmentIds.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={on}
                  className={cx('check-chip', on && 'is-active')}
                  onClick={() =>
                    set('departmentIds', on ? draft.departmentIds.filter((x) => x !== d.id) : [...draft.departmentIds, d.id])
                  }
                >
                  {d.name}
                  {on && <Icon name="check" size={13} />}
                </button>
              );
            })}
          </div>
        </section>
        <section>
          <header><h4>Filtrar por período</h4><button type="button" className="link-btn" onClick={() => setDraft((d) => ({ ...d, from: '', to: '' }))}>Limpar</button></header>
          <div className="field-row">
            <Field label="De"><input className="input" type="date" value={draft.from} onChange={(e) => set('from', e.target.value)} /></Field>
            <Field label="Até"><input className="input" type="date" value={draft.to} onChange={(e) => set('to', e.target.value)} /></Field>
          </div>
        </section>
        <section>
          <header><h4>Filtrar por status de escala</h4><button type="button" className="link-btn" onClick={() => set('status', '')}>Limpar</button></header>
          <select className="input" value={draft.status} onChange={(e) => set('status', e.target.value as EventFilters['status'])} aria-label="Status da escala">
            <option value="">Todos os status</option>
            {(Object.keys(EVENT_STATUS_META) as Array<ChurchEvent['status']>).map((k) => (
              <option key={k} value={k}>{EVENT_STATUS_META[k].label}</option>
            ))}
          </select>
        </section>
      </div>
    </Modal>
  );
}

function CalendarView({
  events,
  month,
  onMonth,
}: {
  events: ChurchEvent[];
  month: string;
  onMonth: (m: string) => void;
}) {
  const first = parseISO(`${month}-01`);
  const offset = first.getDay();
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: Array<number | null> = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  const shift = (delta: number) => {
    const d = new Date(first.getFullYear(), first.getMonth() + delta, 1);
    onMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };
  const byDay = (day: number) =>
    events.filter((e) => e.date === `${month}-${String(day).padStart(2, '0')}`);

  return (
    <div className="panel calendar-view">
      <header className="calendar-head">
        <button type="button" className="icon-btn" aria-label="Mês anterior" onClick={() => shift(-1)}>
          <Icon name="chevronLeft" size={18} />
        </button>
        <h2>{fmtMonthYear(first)}</h2>
        <button type="button" className="icon-btn" aria-label="Próximo mês" onClick={() => shift(1)}>
          <Icon name="chevronRight" size={18} />
        </button>
      </header>
      <div className="calendar-scroll">
        <div className="calendar-grid">
          {['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map((d) => (
            <span key={d} className="calendar-dow">{d}</span>
          ))}
          {cells.map((day, i) => (
            <div key={i} className={cx('calendar-cell', day === null && 'is-empty')}>
              {day !== null && <span className="calendar-day">{day}</span>}
              {day !== null &&
                byDay(day).map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    className={cx('calendar-event', `st-${e.status}`)}
                    onClick={() => navigate(`/escalas/${e.id}`)}
                    title={`${e.title} · ${e.startTime}`}
                  >
                    {e.startTime} {e.title}
                  </button>
                ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function NewEventModal({
  open,
  events,
  onClose,
  onCreate,
  allowedDepartments,
}: {
  events: ChurchEvent[];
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

  const copyFrom = (id: string) => {
    const source = events.find((e) => e.id === id);
    if (!source) return;
    setTitle(source.title);
    setStartTime(source.startTime);
    setEndTime(source.endTime);
    setLocation(source.location);
    setNotes(source.notes ?? '');
    setDressCode(source.dressCode ?? '');
    setDepartmentIds(source.departmentIds);
  };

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
        {events.length > 0 && (
          <Field label="Copiar de um evento já existente" hint="Preenche nome, horários, local e departamentos com os dados do evento escolhido." className="span-2">
            <select className="input" defaultValue="" onChange={(e) => copyFrom(e.target.value)}>
              <option value="">Começar do zero</option>
              {[...events]
                .sort((a, b) => b.date.localeCompare(a.date))
                .slice(0, 30)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title} · {fmtDateShort(e.date)}
                  </option>
                ))}
            </select>
          </Field>
        )}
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
        <Field label="Criar com recorrência">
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
