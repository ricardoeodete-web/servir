import React, { useMemo } from 'react';
import { useApp } from '../store/AppStore';
import { navigate } from '../router';
import {
  ASSIGNMENT_STATUS_META,
  EVENT_STATUS_META,
  MOOD_META,
} from '../lib/labels';
import {
  addDaysISO,
  birthdayLabel,
  compareEvents,
  daysUntilBirthday,
  fmtDateShort,
  fmtWeekday,
  parseISO,
  relativeDay,
  todayISO,
} from '../lib/utils';
import { Avatar, AvatarStack, Badge, EmptyState, PageHead, Progress, StatCard } from '../components/ui';
import { Icon } from '../components/Icons';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function HomePage() {
  const { state, setAssignmentStatus, checkIn } = useApp();
  const user = state.user!;
  const today = todayISO();

  const scopedDepartmentIds =
    user.role === 'leader' && user.departmentIds?.length ? user.departmentIds : null;

  const volunteers = useMemo(
    () =>
      state.volunteers.filter(
        (volunteer) =>
          volunteer.active &&
          (!scopedDepartmentIds ||
            volunteer.departmentIds.some((department) => scopedDepartmentIds.includes(department))),
      ),
    [state.volunteers, scopedDepartmentIds],
  );

  const upcoming = useMemo(
    () =>
      state.events
        .filter(
          (event) =>
            event.date >= today &&
            event.status !== 'cancelada' &&
            (!scopedDepartmentIds ||
              event.departmentIds.some((department) => scopedDepartmentIds.includes(department))) &&
            (user.role !== 'volunteer' ||
              (!!user.volunteerId &&
                event.assignments.some((assignment) => assignment.volunteerId === user.volunteerId))),
        )
        .sort(compareEvents),
    [state.events, scopedDepartmentIds, today, user.role, user.volunteerId],
  );

  const nextEvent = upcoming[0];

  const pendingAssignments = useMemo(
    () =>
      upcoming.reduce(
        (total, event) =>
          total + event.assignments.filter((assignment) => assignment.status === 'pendente').length,
        0,
      ),
    [upcoming],
  );

  const pendingSwaps = useMemo(
    () =>
      state.events.reduce(
        (total, event) =>
          total +
          event.swaps.filter(
            (swap) =>
              swap.status === 'pendente' &&
              (!scopedDepartmentIds ||
                event.departmentIds.some((department) => scopedDepartmentIds.includes(department))),
          ).length,
        0,
      ),
    [scopedDepartmentIds, state.events],
  );

  const myVolunteer = state.volunteers.find((volunteer) => volunteer.id === user.volunteerId);
  const isVolunteer = user.role === 'volunteer' && !!myVolunteer;

  const myAssignments = useMemo(() => {
    if (!myVolunteer) return [];
    return state.events
      .filter((event) => event.date >= today && event.status !== 'cancelada')
      .flatMap((event) =>
        event.assignments
          .filter((assignment) => assignment.volunteerId === myVolunteer.id)
          .map((assignment) => ({ event, assignment })),
      )
      .sort((a, b) => compareEvents(a.event, b.event));
  }, [myVolunteer, state.events, today]);

  const nextAssignment = myAssignments[0];

  const confirmedCount = nextEvent
    ? nextEvent.assignments.filter((a) => a.status === 'confirmado' || a.status === 'checkin').length
    : 0;
  const nextProgress = nextEvent
    ? Math.round((confirmedCount / Math.max(1, nextEvent.assignments.length)) * 100)
    : 0;

  const ranking = useMemo(
    () => [...volunteers].sort((a, b) => b.points - a.points).slice(0, 3),
    [volunteers],
  );

  const birthdays = useMemo(
    () =>
      volunteers
        .map((volunteer) => ({ volunteer, days: daysUntilBirthday(volunteer.birthday) }))
        .filter((item) => item.days <= 30)
        .sort((a, b) => a.days - b.days)
        .slice(0, 3),
    [volunteers],
  );

  const moodCounts = useMemo(() => {
    const counts = { otimo: 0, bem: 0, neutro: 0, cansado: 0, preocupado: 0 };
    const cutoff = addDaysISO(today, -14);
    const relevant = state.moods.filter(
      (entry) =>
        entry.createdAt >= cutoff &&
        (!scopedDepartmentIds ||
          state.volunteers
            .find((volunteer) => volunteer.id === entry.volunteerId)
            ?.departmentIds.some((department) => scopedDepartmentIds.includes(department))),
    );
    for (const mood of relevant) counts[mood.mood] += 1;
    return counts;
  }, [scopedDepartmentIds, state.moods, state.volunteers, today]);

  const talkRequests = useMemo(
    () =>
      state.moods.filter(
        (mood) =>
          mood.wantsTalk &&
          volunteers.some((volunteer) => volunteer.id === mood.volunteerId),
      ),
    [state.moods, volunteers],
  );

  const quickActions = [
    {
      icon: 'calendar',
      title: isVolunteer ? 'Minhas escalas' : 'Montar escala',
      hint: isVolunteer
        ? nextAssignment
          ? `Próxima: ${relativeDay(nextAssignment.event.date) || fmtDateShort(nextAssignment.event.date)}`
          : 'Veja onde você vai servir'
        : nextEvent
          ? `Próximo: ${relativeDay(nextEvent.date) || fmtDateShort(nextEvent.date)}`
          : 'Criar uma nova escala',
      tone: 'brand',
      onClick: () => navigate('/escalas'),
    },
    {
      icon: 'settings',
      title: 'Organização',
      hint: `${state.departments.length} departamentos · ${state.positions.length} funções`,
      tone: 'info',
      onClick: () => navigate('/organizacao'),
    },
    {
      icon: 'heart',
      title: 'Aniversariantes',
      hint: birthdays.length
        ? `${birthdays[0].volunteer.name.split(' ')[0]} ${birthdays[0].days === 0 ? 'é hoje' : `em ${birthdays[0].days} dias`}`
        : 'Nenhum nos próximos 30 dias',
      tone: 'success',
      onClick: () => navigate('/pessoas?tab=aniversariantes'),
    },
    {
      icon: 'music',
      title: 'Repertório',
      hint: `${state.songs.length} músicas · ${state.events.reduce((total, event) => total + event.setlist.length, 0)} no setlist`,
      tone: 'warning',
      onClick: () => navigate('/musica'),
    },
  ];

  const myScaleRows = isVolunteer
    ? myAssignments.slice(0, 4).map(({ event, assignment }) => ({ event, assignment }))
    : upcoming.slice(0, 4).map((event) => ({ event, assignment: null }));

  return (
    <div className="home-page">
      <PageHead
        eyebrow={`${fmtWeekday(today)}, ${fmtDateShort(today)}`}
        title={
          <>
            {greeting()}, {user.name.split(' ')[0]} <span className="wave">👋</span>
          </>
        }
        subtitle={
          isVolunteer
            ? 'Sua agenda de serviço, disponibilidade e cuidado em um só lugar.'
            : 'Uma visão rápida do que precisa da sua atenção hoje.'
        }
        actions={
          isVolunteer ? (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => navigate('/pessoas?tab=cuidado')}>
                <Icon name="heart" size={17} />
                Meu cuidado
              </button>
              <button type="button" className="btn btn-primary" onClick={() => navigate('/escalas')}>
                <Icon name="calendar" size={17} />
                Minhas escalas
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => navigate('/pessoas')}>
                <Icon name="users" size={17} />
                Ver equipe
              </button>
              <button type="button" className="btn btn-primary" onClick={() => navigate('/escalas')}>
                <Icon name="plus" size={17} />
                Nova escala
              </button>
            </>
          )
        }
      />

      <div className="quick-actions">
        {quickActions.map((action) => (
          <button key={action.title} type="button" className="quick-action" onClick={action.onClick}>
            <span className={`quick-icon tone-${action.tone}`}>
              <Icon name={action.icon} size={20} />
            </span>
            <span className="quick-copy">
              <strong>{action.title}</strong>
              <small>{action.hint}</small>
            </span>
            <Icon name="chevronRight" size={16} />
          </button>
        ))}
      </div>

      <div className="stat-grid">
        {!isVolunteer && (
          <StatCard
            icon="users"
            label="Voluntários ativos"
            value={volunteers.length}
            hint={`${volunteers.filter((v) => v.stage === 'validado').length} validados`}
          />
        )}
        <StatCard
          icon="calendar"
          label="Próximas escalas"
          value={upcoming.length}
          hint={nextEvent ? `Próxima ${relativeDay(nextEvent.date) || fmtDateShort(nextEvent.date)}` : 'Nenhuma agendada'}
          tone="info"
        />
        <StatCard
          icon="clock"
          label="Confirmações pendentes"
          value={pendingAssignments}
          hint="Voluntários a confirmar"
          tone="warning"
        />
        <StatCard
          icon="refresh"
          label="Trocas aguardando"
          value={pendingSwaps}
          hint={pendingSwaps ? 'Resolva em Escalas' : 'Tudo resolvido'}
          tone="success"
        />
      </div>

      <div className="home-grid">
        <div className="home-main">
          {isVolunteer && nextAssignment ? (
            <section className="next-assignment-hero">
              <div className="hero-top">
                <span className="hero-chip">
                  <Icon name="sparkles" size={14} /> Sua próxima escala
                </span>
                <Badge tone={ASSIGNMENT_STATUS_META[nextAssignment.assignment.status].tone} dot>
                  {ASSIGNMENT_STATUS_META[nextAssignment.assignment.status].short}
                </Badge>
              </div>
              <div className="hero-main">
                <div className="hero-date">
                  <strong>{parseISO(nextAssignment.event.date).getDate()}</strong>
                  <span>{fmtDateShort(nextAssignment.event.date).split(' ')[1]}</span>
                </div>
                <div className="hero-copy">
                  <h2>{nextAssignment.event.title}</h2>
                  <p>
                    {fmtWeekday(nextAssignment.event.date)} · {nextAssignment.event.startTime} ·{' '}
                    {nextAssignment.event.location}
                  </p>
                  <div className="hero-meta">
                    <span>
                      <Icon name="userCheck" size={15} />{' '}
                      {state.positions.find((p) => p.id === nextAssignment.assignment.positionId)?.name}
                    </span>
                    <span>
                      <Icon name="clock" size={15} />{' '}
                      {relativeDay(nextAssignment.event.date) || fmtDateShort(nextAssignment.event.date)}
                    </span>
                  </div>
                </div>
              </div>
              <div className="hero-actions">
                {nextAssignment.assignment.status === 'pendente' && (
                  <button
                    type="button"
                    className="btn btn-light"
                    onClick={() =>
                      setAssignmentStatus(nextAssignment.event.id, nextAssignment.assignment.id, 'confirmado')
                    }
                  >
                    <Icon name="check" size={16} /> Confirmar presença
                  </button>
                )}
                {nextAssignment.assignment.status !== 'checkin' && (
                  <button
                    type="button"
                    className="btn btn-light-outline"
                    onClick={() => checkIn(nextAssignment.event.id, nextAssignment.assignment.id)}
                  >
                    <Icon name="mapPin" size={16} /> Fazer check-in
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-light-outline"
                  onClick={() => navigate(`/escalas/${nextAssignment.event.id}`)}
                >
                  Ver detalhes
                  <Icon name="chevronRight" size={15} />
                </button>
              </div>
            </section>
          ) : nextEvent ? (
            <section className="next-event-hero">
              <div className="hero-top">
                <span className="hero-chip">
                  <Icon name="calendar" size={14} /> Próxima escala
                </span>
                <Badge tone={EVENT_STATUS_META[nextEvent.status].tone} dot>
                  {EVENT_STATUS_META[nextEvent.status].label}
                </Badge>
              </div>
              <div className="hero-main">
                <div className="hero-date">
                  <strong>{parseISO(nextEvent.date).getDate()}</strong>
                  <span>{fmtDateShort(nextEvent.date).split(' ')[1]}</span>
                </div>
                <div className="hero-copy">
                  <h2>{nextEvent.title}</h2>
                  <p>
                    {fmtWeekday(nextEvent.date)} · {nextEvent.startTime}–{nextEvent.endTime} ·{' '}
                    {nextEvent.location}
                  </p>
                  <div className="hero-meta">
                    {nextEvent.departmentIds.map((departmentId) => {
                      const department = state.departments.find((d) => d.id === departmentId);
                      return department ? (
                        <span key={department.id} className="hero-dept">
                          <span style={{ background: department.color }} />
                          {department.name}
                        </span>
                      ) : null;
                    })}
                  </div>
                </div>
                <div className="hero-team">
                  <AvatarStack
                    names={nextEvent.assignments
                      .map((assignment) => state.volunteers.find((v) => v.id === assignment.volunteerId)?.name)
                      .filter((name): name is string => Boolean(name))}
                    max={4}
                    size={32}
                  />
                  <span>{nextEvent.assignments.length} escalados</span>
                </div>
              </div>
              <div className="hero-progress">
                <div className="hero-progress-labels">
                  <span>{confirmedCount} confirmados</span>
                  <span>{nextProgress}%</span>
                </div>
                <span className="hero-progress-track">
                  <span style={{ width: `${nextProgress}%` }} />
                </span>
              </div>
              <div className="hero-actions">
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => navigate(`/escalas/${nextEvent.id}`)}
                >
                  <Icon name="eye" size={16} /> Abrir escala
                </button>
                <button
                  type="button"
                  className="btn btn-light-outline"
                  onClick={() => navigate('/musica')}
                >
                  <Icon name="music" size={16} /> Setlist
                </button>
              </div>
            </section>
          ) : (
            <section className="panel">
              <EmptyState
                icon="calendar"
                title="Nenhuma escala futura"
                text={
                  isVolunteer
                    ? 'Quando a liderança publicar uma escala com você, ela aparece aqui.'
                    : 'Crie a primeira escala para começar a organizar a equipe.'
                }
                action={
                  isVolunteer ? undefined : (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/escalas')}>
                      <Icon name="plus" size={16} /> Nova escala
                    </button>
                  )
                }
              />
            </section>
          )}

          <section className="panel">
            <header className="panel-head">
              <div>
                <h2>{isVolunteer ? 'Minhas próximas escalas' : 'Próximas escalas'}</h2>
                <p>
                  {isVolunteer
                    ? 'Veja onde você vai servir e confirme sua presença.'
                    : 'Acompanhe o preenchimento e as confirmações de cada equipe.'}
                </p>
              </div>
              <button type="button" className="link-btn" onClick={() => navigate('/escalas')}>
                Ver todas <Icon name="chevronRight" size={14} />
              </button>
            </header>

            {myScaleRows.length === 0 ? (
              <EmptyState icon="calendar" title="Nada por aqui" text="Nenhuma escala encontrada para este período." />
            ) : (
              <div className="scale-list">
                {myScaleRows.map(({ event, assignment }) => {
                  const confirmed = event.assignments.filter(
                    (item) => item.status === 'confirmado' || item.status === 'checkin',
                  ).length;
                  const percent = Math.round((confirmed / Math.max(1, event.assignments.length)) * 100);
                  const names = event.assignments
                    .map((item) => state.volunteers.find((v) => v.id === item.volunteerId)?.name)
                    .filter((name): name is string => Boolean(name));
                  return (
                    <button
                      key={event.id}
                      type="button"
                      className="scale-row"
                      onClick={() => navigate(`/escalas/${event.id}`)}
                    >
                      <span className="scale-date">
                        <strong>{parseISO(event.date).getDate()}</strong>
                        <small>{fmtDateShort(event.date).split(' ')[1]}</small>
                      </span>
                      <span className="scale-info">
                        <span className="scale-title-line">
                          <strong>{event.title}</strong>
                          {assignment && (
                            <Badge tone={ASSIGNMENT_STATUS_META[assignment.status].tone}>
                              {state.positions.find((p) => p.id === assignment.positionId)?.name}
                            </Badge>
                          )}
                          {event.swaps.some((swap) => swap.status === 'pendente') && (
                            <Badge tone="warning" dot>troca</Badge>
                          )}
                        </span>
                        <small>
                          {fmtWeekday(event.date)} · {event.startTime} · {event.location}
                        </small>
                        {!isVolunteer && <AvatarStack names={names} max={5} size={22} />}
                      </span>
                      <span className="scale-progress">
                        <Progress value={percent} tone={percent >= 80 ? 'success' : percent >= 40 ? 'brand' : 'warning'} />
                        <small>{confirmed}/{event.assignments.length} confirmados</small>
                      </span>
                      <Icon name="chevronRight" size={18} className="scale-chevron" />
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <aside className="home-side">
          {!isVolunteer && (
            <section className="panel care-panel">
              <header className="panel-head">
                <div>
                  <h2>Termômetro da equipe</h2>
                  <p>Como as pessoas estão chegando para servir.</p>
                </div>
                <span className="panel-icon tone-danger"><Icon name="heart" size={18} /></span>
              </header>
              <div className="mood-grid">
                {(['otimo', 'bem', 'neutro', 'cansado', 'preocupado'] as const).map((mood) => (
                  <div key={mood} className={`mood-stat mood-${mood}`}>
                    <span>{MOOD_META[mood].emoji}</span>
                    <strong>{moodCounts[mood]}</strong>
                    <small>{MOOD_META[mood].label}</small>
                  </div>
                ))}
              </div>
              {talkRequests.length > 0 ? (
                <div className="talk-alert">
                  <span className="talk-alert-icon"><Icon name="message" size={16} /></span>
                  <div>
                    <strong>{talkRequests.length} pessoa(s) querem conversar</strong>
                    <small>
                      {talkRequests
                        .slice(0, 3)
                        .map((entry) => state.volunteers.find((v) => v.id === entry.volunteerId)?.name.split(' ')[0])
                        .filter(Boolean)
                        .join(', ')}
                      {talkRequests.length > 3 ? ' e outros' : ''}
                    </small>
                  </div>
                </div>
              ) : (
                <p className="muted-text small">Nenhum pedido de conversa no momento.</p>
              )}
              <button type="button" className="btn btn-soft btn-block btn-sm" onClick={() => navigate('/pessoas?tab=cuidado')}>
                Abrir cuidado pastoral
                <Icon name="chevronRight" size={15} />
              </button>
            </section>
          )}

          <section className="panel">
            <header className="panel-head compact">
              <div>
                <h2>Aniversariantes</h2>
                <p>Próximos 30 dias</p>
              </div>
              <button type="button" className="icon-btn" onClick={() => navigate('/pessoas?tab=aniversariantes')}>
                <Icon name="chevronRight" size={17} />
              </button>
            </header>
            {birthdays.length === 0 ? (
              <p className="muted-text small">Nenhum aniversário próximo.</p>
            ) : (
              <div className="birthday-list">
                {birthdays.map(({ volunteer, days }) => (
                  <div key={volunteer.id} className="birthday-row">
                    <Avatar name={volunteer.name} size={34} />
                    <div>
                      <strong>{volunteer.name}</strong>
                      <small>{birthdayLabel(volunteer.birthday)} · {days === 0 ? 'hoje 🎉' : `em ${days} dias`}</small>
                    </div>
                    <Icon name="heart" size={15} className="birthday-heart" />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="panel">
            <header className="panel-head compact">
              <div>
                <h2>Ranking de engajamento</h2>
                <p>Distribuição equilibrada de pontos</p>
              </div>
              <span className="panel-icon tone-warning"><Icon name="star" size={18} /></span>
            </header>
            <div className="ranking-mini">
              {ranking.map((volunteer, index) => (
                <div key={volunteer.id} className="ranking-row">
                  <span className={`rank-number rank-${index + 1}`}>{index + 1}</span>
                  <Avatar name={volunteer.name} size={32} />
                  <div>
                    <strong>{volunteer.name}</strong>
                    <small>Nível {Math.floor(volunteer.points / 100) + 1}</small>
                  </div>
                  <span className="rank-points">{volunteer.points} pts</span>
                </div>
              ))}
            </div>
            <button type="button" className="btn btn-ghost btn-block btn-sm" onClick={() => navigate('/pessoas?tab=ranking')}>
              Ver ranking completo
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}
