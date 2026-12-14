import React, { useMemo, useState } from 'react';
import type { AvailabilityPeriod, Volunteer, VolunteerStage } from '../types';
import { useApp } from '../store/AppStore';
import { navigate } from '../router';
import { MOOD_META } from '../lib/labels';
import {
  avatarHue,
  birthdayLabel,
  cx,
  daysUntilBirthday,
  fmtDateShort,
  initials,
  levelOf,
  todayISO,
} from '../lib/utils';
import {
  Avatar,
  Badge,
  EmptyState,
  Field,
  FilterChip,
  Modal,
  PageHead,
  Progress,
  StageBadge,
  Tabs,
} from '../components/ui';
import { Icon } from '../components/Icons';

type PeopleTab = 'voluntarios' | 'aniversariantes' | 'cuidado' | 'ranking';

function initialTab(): PeopleTab {
  const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  const tab = params.get('tab');
  if (tab === 'aniversariantes' || tab === 'cuidado' || tab === 'ranking') return tab;
  return 'voluntarios';
}

export function PessoasPage() {
  const { state, advanceStage, updateVolunteer } = useApp();
  const user = state.user!;
  const canManage = user.role !== 'volunteer';
  const [tab, setTab] = useState<PeopleTab>(initialTab);
  const [stageFilter, setStageFilter] = useState<'todos' | VolunteerStage>('todos');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Volunteer | null>(null);
  const [availabilityFor, setAvailabilityFor] = useState<Volunteer | null>(null);
  const [moodOpen, setMoodOpen] = useState(false);

  const scopedDepartmentIds =
    user.role === 'leader' && user.departmentIds?.length ? user.departmentIds : null;

  const volunteers = useMemo(() => {
    return state.volunteers.filter(
      (volunteer) =>
        (!scopedDepartmentIds ||
          volunteer.departmentIds.some((department) => scopedDepartmentIds.includes(department))) &&
        (departmentFilter === 'all' || volunteer.departmentIds.includes(departmentFilter)) &&
        (stageFilter === 'todos' || volunteer.stage === stageFilter) &&
        (!search ||
          `${volunteer.name} ${volunteer.email} ${volunteer.tags.join(' ')}`
            .toLowerCase()
            .includes(search.toLowerCase())),
    );
  }, [departmentFilter, scopedDepartmentIds, search, stageFilter, state.volunteers]);

  const allScoped = useMemo(
    () =>
      state.volunteers.filter(
        (volunteer) =>
          !scopedDepartmentIds ||
          volunteer.departmentIds.some((department) => scopedDepartmentIds.includes(department)),
      ),
    [scopedDepartmentIds, state.volunteers],
  );

  const stageCounts = useMemo(
    () => ({
      todos: allScoped.length,
      validado: allScoped.filter((v) => v.stage === 'validado').length,
      a_validar: allScoped.filter((v) => v.stage === 'a_validar').length,
      triagem: allScoped.filter((v) => v.stage === 'triagem').length,
    }),
    [allScoped],
  );

  const birthdayList = useMemo(
    () =>
      allScoped
        .map((volunteer) => ({ volunteer, days: daysUntilBirthday(volunteer.birthday) }))
        .filter((item) => item.days <= 400)
        .sort((a, b) => a.days - b.days),
    [allScoped],
  );

  const careEntries = useMemo(
    () =>
      state.moods
        .filter((mood) => allScoped.some((volunteer) => volunteer.id === mood.volunteerId))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [allScoped, state.moods],
  );

  const ranking = useMemo(() => [...allScoped].sort((a, b) => b.points - a.points), [allScoped]);
  const myVolunteer = state.volunteers.find((volunteer) => volunteer.id === user.volunteerId);

  const canRegisterMood = user.role === 'volunteer' && !!myVolunteer;

  const openNew = () => {
    setEditing(null);
    setEditorOpen(true);
  };

  return (
    <div className="pessoas-page">
      <PageHead
        eyebrow="Liderança além da escala"
        title="Pessoas"
        subtitle="Triagem, funções, disponibilidade e cuidado — para que ninguém sirva sobrecarregado."
        actions={
          canManage ? (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setMoodOpen(true)}>
                <Icon name="heart" size={17} />
                Cuidado
              </button>
              <button type="button" className="btn btn-primary" onClick={openNew}>
                <Icon name="userPlus" size={17} />
                Novo voluntário
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => setMoodOpen(true)}>
              <Icon name="heart" size={17} />
              Como estou?
            </button>
          )
        }
      />

      <Tabs
        pill
        value={tab}
        onChange={(value) => setTab(value as PeopleTab)}
        tabs={[
          { id: 'voluntarios', label: 'Voluntários', count: allScoped.length },
          { id: 'aniversariantes', label: 'Aniversariantes' },
          { id: 'cuidado', label: 'Cuidado', count: careEntries.filter((m) => m.wantsTalk).length },
          { id: 'ranking', label: 'Ranking' },
        ]}
      />

      {tab === 'voluntarios' && (
        <>
          <div className="filter-bar people-filters">
            <div className="chip-row">
              <FilterChip active={stageFilter === 'todos'} onClick={() => setStageFilter('todos')} count={stageCounts.todos}>
                Todos
              </FilterChip>
              <FilterChip active={stageFilter === 'validado'} onClick={() => setStageFilter('validado')} count={stageCounts.validado}>
                Validados
              </FilterChip>
              <FilterChip active={stageFilter === 'a_validar'} onClick={() => setStageFilter('a_validar')} count={stageCounts.a_validar}>
                A validar
              </FilterChip>
              <FilterChip active={stageFilter === 'triagem'} onClick={() => setStageFilter('triagem')} count={stageCounts.triagem}>
                Em triagem
              </FilterChip>
            </div>
            <div className="filter-controls">
              <span className="filter-search">
                <Icon name="search" size={16} />
                <input
                  className="input input-sm"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar pessoa, tag..."
                />
              </span>
              <select
                className="input input-inline input-sm"
                value={departmentFilter}
                onChange={(event) => setDepartmentFilter(event.target.value)}
              >
                <option value="all">Todos os departamentos</option>
                {state.departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {volunteers.length === 0 ? (
            <div className="panel">
              <EmptyState
                icon="users"
                title="Nenhum voluntário neste filtro"
                text="Ajuste a busca ou cadastre uma nova pessoa."
                action={canManage ? (
                  <button type="button" className="btn btn-primary btn-sm" onClick={openNew}>
                    <Icon name="userPlus" size={16} /> Cadastrar
                  </button>
                ) : undefined}
              />
            </div>
          ) : (
            <div className="people-grid">
              {volunteers.map((volunteer) => (
                <PersonCard
                  key={volunteer.id}
                  volunteer={volunteer}
                  canManage={canManage}
                  onEdit={() => {
                    setEditing(volunteer);
                    setEditorOpen(true);
                  }}
                  onAvailability={() => setAvailabilityFor(volunteer)}
                  onAdvance={() => advanceStage(volunteer.id)}
                  onToggleActive={() => updateVolunteer(volunteer.id, { active: !volunteer.active })}
                />
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'aniversariantes' && (
        <BirthdaysPanel
          volunteers={allScoped}
          onOpen={(v) => {
            if (!canManage) return;
            setEditing(v);
            setEditorOpen(true);
          }}
        />
      )}

      {tab === 'cuidado' && (
        <div className="care-layout">
          <section className="panel">
            <header className="panel-head">
              <div>
                <h2>Termômetro emocional</h2>
                <p>Um espaço para o voluntário dizer como está antes de servir.</p>
              </div>
              <span className="panel-icon tone-danger"><Icon name="heart" size={18} /></span>
            </header>

            <div className="mood-grid">
              {(['otimo', 'bem', 'neutro', 'cansado', 'preocupado'] as const).map((mood) => (
                <div key={mood} className={`mood-stat mood-${mood}`}>
                  <span>{MOOD_META[mood].emoji}</span>
                  <strong>{careEntries.filter((entry) => entry.mood === mood).length}</strong>
                  <small>{MOOD_META[mood].label}</small>
                </div>
              ))}
            </div>

            <div className="care-list">
              {careEntries.map((entry) => {
                const volunteer = state.volunteers.find((item) => item.id === entry.volunteerId);
                const meta = MOOD_META[entry.mood];
                if (!volunteer) return null;
                return (
                  <div key={entry.id} className={cx('care-row', entry.wantsTalk && 'wants-talk')}>
                    <Avatar name={volunteer.name} size={38} />
                    <div className="care-copy">
                      <div className="care-name-line">
                        <strong>{volunteer.name}</strong>
                        <Badge tone={meta.tone}>{meta.emoji} {meta.label}</Badge>
                        {entry.wantsTalk && <Badge tone="danger" dot>quer conversar</Badge>}
                      </div>
                      <p>{entry.note || 'Sem observações.'}</p>
                      <small>{fmtDateShort(entry.createdAt)}</small>
                    </div>
                  </div>
                );
              })}
              {careEntries.length === 0 && (
                <EmptyState icon="heart" title="Nenhum registro ainda" text="Os registros aparecem aqui com respeito e confidencialidade." />
              )}
            </div>
          </section>

          <aside className="care-side">
            <section className="panel">
              <header className="panel-head compact">
                <div>
                  <h2>Pedidos de conversa</h2>
                  <p>Priorize estas pessoas esta semana</p>
                </div>
              </header>
              {careEntries.filter((entry) => entry.wantsTalk).length === 0 ? (
                <p className="muted-text small">Nenhum pedido de conversa no momento.</p>
              ) : (
                <div className="talk-list">
                  {careEntries
                    .filter((entry) => entry.wantsTalk)
                    .map((entry) => {
                      const volunteer = state.volunteers.find((item) => item.id === entry.volunteerId);
                      if (!volunteer) return null;
                      return (
                        <div key={entry.id} className="talk-row">
                          <Avatar name={volunteer.name} size={34} />
                          <div>
                            <strong>{volunteer.name}</strong>
                            <small>{volunteer.phone}</small>
                          </div>
                          <a href={`https://wa.me/55${volunteer.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="icon-btn">
                            <Icon name="message" size={16} />
                          </a>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>

            <section className="panel">
              <header className="panel-head compact">
                <div>
                  <h2>Como está seu coração?</h2>
                  <p>O voluntário registra no app</p>
                </div>
              </header>
              <p className="muted-text small">
                Anônimo para a equipe, visível apenas para a liderança. É um convite ao cuidado, não
                uma avaliação de desempenho.
              </p>
              {canRegisterMood ? (
                <button type="button" className="btn btn-primary btn-block btn-sm" onClick={() => setMoodOpen(true)}>
                  <Icon name="heart" size={16} /> Registrar como estou
                </button>
              ) : (
                <button type="button" className="btn btn-soft btn-block btn-sm" onClick={() => setMoodOpen(true)}>
                  <Icon name="eye" size={16} /> Ver formulário do voluntário
                </button>
              )}
            </section>
          </aside>
        </div>
      )}

      {tab === 'ranking' && (
        <div className="ranking-layout">
          <section className="panel">
            <header className="panel-head">
              <div>
                <h2>Ranking de engajamento</h2>
                <p>Reconhecimento opcional. O foco é distribuir com justiça, não competir.</p>
              </div>
              <Badge tone="purple">+10 pts por check-in</Badge>
            </header>

            <div className="podium">
              {[1, 0, 2].map((index) => {
                const volunteer = ranking[index];
                if (!volunteer) return null;
                const place = index + 1;
                return (
                  <div key={volunteer.id} className={cx('podium-card', `place-${place}`)}>
                    <span className="podium-medal">{place === 1 ? '🥇' : place === 2 ? '🥈' : '🥉'}</span>
                    <Avatar name={volunteer.name} size={place === 1 ? 56 : 46} />
                    <strong>{volunteer.name}</strong>
                    <small>Nível {levelOf(volunteer.points)}</small>
                    <span className="podium-points">{volunteer.points} pts</span>
                  </div>
                );
              })}
            </div>

            <div className="ranking-full">
              {ranking.map((volunteer, index) => (
                <div key={volunteer.id} className="ranking-full-row">
                  <span className="rank-number">{index + 1}</span>
                  <Avatar name={volunteer.name} size={34} />
                  <div className="ranking-full-info">
                    <span>
                      <strong>{volunteer.name}</strong>
                      <small>Nível {levelOf(volunteer.points)} · {volunteer.tags[0] ?? 'Voluntário'}</small>
                    </span>
                    <Progress value={volunteer.points % 100} />
                  </div>
                  <span className="rank-points">{volunteer.points} pts</span>
                </div>
              ))}
            </div>
          </section>

          <aside className="ranking-side">
            <section className="panel">
              <header className="panel-head compact">
                <div>
                  <h2>Como os pontos são dados</h2>
                  <p>Configurável pela liderança</p>
                </div>
                <span className="panel-icon tone-warning"><Icon name="star" size={18} /></span>
              </header>
              <ul className="points-list">
                <li><span>Check-in no evento</span><strong>+10</strong></li>
                <li><span>Confirmação antecipada</span><strong>+5</strong></li>
                <li><span>Servir em troca aprovada</span><strong>+8</strong></li>
                <li><span>Indicação / convite</span><strong>+15</strong></li>
              </ul>
              <p className="muted-text small">
                O ranking pode ser privado (só liderança e o próprio voluntário) ou público por
                departamento.
              </p>
            </section>
          </aside>
        </div>
      )}

      <VolunteerModal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        volunteer={editing}
      />

      <AvailabilityModal
        open={!!availabilityFor}
        onClose={() => setAvailabilityFor(null)}
        volunteer={availabilityFor}
      />

      <MoodModal open={moodOpen} onClose={() => setMoodOpen(false)} canRegister={canRegisterMood} />
    </div>
  );
}

function PersonCard({
  volunteer,
  canManage,
  onEdit,
  onAvailability,
  onAdvance,
  onToggleActive,
}: {
  volunteer: Volunteer;
  canManage: boolean;
  onEdit: () => void;
  onAvailability: () => void;
  onAdvance: () => void;
  onToggleActive: () => void;
}) {
  const { state } = useApp();
  const positions = volunteer.positionIds
    .map((id) => state.positions.find((position) => position.id === id))
    .filter(Boolean);
  const nextStageLabel =
    volunteer.stage === 'triagem'
      ? 'Enviar para validação'
      : volunteer.stage === 'a_validar'
        ? 'Validar voluntário'
        : null;

  return (
    <article className={cx('person-card', !volunteer.active && 'is-inactive')}>
      <header className="person-head">
        <span className="person-avatar-wrap">
          <Avatar name={volunteer.name} size={48} />
          {!volunteer.active && <span className="person-inactive-dot" title="Inativo" />}
        </span>
        <div className="person-titles">
          <strong>{volunteer.name}</strong>
          <small>{volunteer.email}</small>
          <small><Icon name="phone" size={11} /> {volunteer.phone}</small>
        </div>
        <StageBadge stage={volunteer.stage} />
      </header>

      <div className="person-details">
        <div className="person-functions">
          {positions.length ? (
            positions.map((position) => (
              <span key={position!.id} className="position-chip">
                {position!.name}
              </span>
            ))
          ) : (
            <span className="muted-text small">Nenhuma função definida</span>
          )}
        </div>
        <div className="person-meta">
          <span><Icon name="star" size={13} /> {volunteer.points} pts · nível {levelOf(volunteer.points)}</span>
          <span><Icon name="heart" size={13} /> {birthdayLabel(volunteer.birthday)}</span>
          {volunteer.blockedDates.length > 0 && (
            <span className="tone-warning-text"><Icon name="calendar" size={13} /> {volunteer.blockedDates.length} bloqueio(s)</span>
          )}
        </div>
        {volunteer.tags.length > 0 && (
          <div className="person-tags">
            {volunteer.tags.map((tag) => (
              <span key={tag} className="mini-tag">{tag}</span>
            ))}
          </div>
        )}
      </div>

      {canManage && (
        <footer className="person-actions">
          {nextStageLabel && (
            <button type="button" className="btn btn-primary btn-xs" onClick={onAdvance}>
              <Icon name={volunteer.stage === 'triagem' ? 'userCheck' : 'check'} size={14} />
              {nextStageLabel}
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-xs" onClick={onAvailability}>
            <Icon name="calendar" size={14} /> Disponibilidade
          </button>
          <button type="button" className="icon-btn" onClick={onEdit} title="Editar">
            <Icon name="edit" size={15} />
          </button>
          <button
            type="button"
            className={cx('icon-btn', !volunteer.active && 'is-off')}
            onClick={onToggleActive}
            title={volunteer.active ? 'Desativar' : 'Reativar'}
          >
            <Icon name={volunteer.active ? 'eye' : 'refresh'} size={15} />
          </button>
        </footer>
      )}
    </article>
  );
}

const COUNTRIES: Array<{ code: string; name: string; ddi: string }> = [
  { code: 'BR', name: 'Brasil', ddi: '55' },
  { code: 'PT', name: 'Portugal', ddi: '351' },
  { code: 'US', name: 'Estados Unidos', ddi: '1' },
  { code: 'AR', name: 'Argentina', ddi: '54' },
  { code: 'PY', name: 'Paraguai', ddi: '595' },
  { code: 'UY', name: 'Uruguai', ddi: '598' },
  { code: 'CL', name: 'Chile', ddi: '56' },
  { code: 'AO', name: 'Angola', ddi: '244' },
  { code: 'MZ', name: 'Moçambique', ddi: '258' },
  { code: 'ES', name: 'Espanha', ddi: '34' },
];

const PERIODS: Array<{ id: AvailabilityPeriod; label: string; icon: string }> = [
  { id: 'dia_inteiro', label: 'Dia inteiro', icon: 'clock' },
  { id: 'manha', label: 'Manhã', icon: 'sun' },
  { id: 'tarde', label: 'Tarde', icon: 'sun' },
  { id: 'noite', label: 'Noite', icon: 'moon' },
];

const EDUCATION = [
  'Ensino fundamental', 'Ensino médio', 'Técnico', 'Superior incompleto',
  'Superior completo', 'Pós-graduação', 'Mestrado', 'Doutorado',
];

/** Link de WhatsApp a partir do DDI e do telefone (só dígitos). */
export function whatsappLink(ddi: string | undefined, phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 8) return null;
  return `https://wa.me/${digits.startsWith(ddi ?? '55') && digits.length > 11 ? digits : `${ddi ?? '55'}${digits}`}`;
}

function Section({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className={cx('profile-section', open && 'is-open')}>
      <button type="button" className="profile-section-head" aria-expanded={open} onClick={onToggle}>
        <h3>{title}</h3>
        <Icon name="chevronDown" size={20} />
      </button>
      {open && <div className="profile-section-body">{children}</div>}
    </section>
  );
}

const MONTH_NAMES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

function BirthdaysPanel({
  volunteers,
  onOpen,
}: {
  volunteers: Volunteer[];
  onOpen: (v: Volunteer) => void;
}) {
  const nowMonth = new Date().getMonth();
  const [months, setMonths] = useState<number[]>([nowMonth, (nowMonth + 1) % 12]);
  const [query, setQuery] = useState('');
  const [compact, setCompact] = useState(false);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const order = [...months].sort((a, b) => ((a - nowMonth + 12) % 12) - ((b - nowMonth + 12) % 12));
    return order
      .map((m) => ({
        month: m,
        people: volunteers
          .filter((v) => v.birthday && Number(v.birthday.slice(0, 2)) - 1 === m)
          .filter((v) => !q || v.name.toLowerCase().includes(q) || (v.nickname ?? '').toLowerCase().includes(q))
          .sort((a, b) => Number(a.birthday.slice(3)) - Number(b.birthday.slice(3))),
      }))
      .filter((g) => g.people.length);
  }, [volunteers, months, query, nowMonth]);

  const toggle = (m: number) =>
    setMonths((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m]));

  return (
    <section className="panel birthdays-panel">
      <div className="birthday-tools">
        <span className="input-with-icon">
          <input
            className="input"
            placeholder="Pesquisar voluntário"
            aria-label="Pesquisar voluntário"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Icon name="search" size={17} />
        </span>
        <button
          type="button"
          className={cx('icon-btn', compact && 'is-active')}
          aria-label="Alternar visão compacta"
          aria-pressed={compact}
          onClick={() => setCompact((v) => !v)}
        >
          <Icon name="grid" size={18} />
        </button>
      </div>
      <div className="check-chips" role="group" aria-label="Meses">
        {MONTH_NAMES.map((name, m) => (
          <button
            key={name}
            type="button"
            aria-pressed={months.includes(m)}
            className={cx('check-chip', months.includes(m) && 'is-active')}
            onClick={() => toggle(m)}
          >
            {name.slice(0, 3)}
          </button>
        ))}
      </div>

      {groups.length === 0 ? (
        <EmptyState icon="heart" title="Nenhum aniversariante" text="Escolha outros meses ou cadastre a data de nascimento dos voluntários." />
      ) : (
        groups.map((g) => (
          <div key={g.month} className="birthday-month">
            <h3>{MONTH_NAMES[g.month]}</h3>
            <ul className={cx('birthday-rows', compact && 'is-compact')}>
              {g.people.map((v) => {
                const wa = whatsappLink(v.ddi, v.phone);
                const days = daysUntilBirthday(v.birthday);
                return (
                  <li key={v.id}>
                    <Avatar name={v.name} size={compact ? 32 : 46} />
                    <button type="button" className="birthday-name" onClick={() => onOpen(v)}>
                      <strong>{v.nickname ? `${v.name} (${v.nickname})` : v.name}</strong>
                      <small>
                        {v.birthday.slice(3)}/{v.birthday.slice(0, 2)}
                        {days === 0 ? ' · hoje 🎉' : days <= 7 ? ` · em ${days} dia${days === 1 ? '' : 's'}` : ''}
                      </small>
                    </button>
                    {wa && (
                      <a className="wa-link" href={wa} target="_blank" rel="noreferrer" aria-label={`Enviar WhatsApp para ${v.name}`}>
                        <Icon name="whatsapp" size={24} />
                      </a>
                    )}
                    <Icon name="chevronRight" size={18} />
                  </li>
                );
              })}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

function VolunteerModal({
  open,
  onClose,
  volunteer,
}: {
  open: boolean;
  onClose: () => void;
  volunteer: Volunteer | null;
}) {
  const { state, addVolunteer, updateVolunteer, deleteVolunteer, toast } = useApp();
  const blank = useMemo(
    () => ({
      name: '', nickname: '', birthDate: '', gender: '' as '' | 'masculino' | 'feminino',
      maritalStatus: '' as NonNullable<Volunteer['maritalStatus']> | '',
      email: '', country: 'BR', ddi: '55', phone: '', instagram: '', linkedin: '', facebook: '',
      education: '', profession: '', availability: [] as AvailabilityPeriod[],
      positionIds: [] as string[], tags: [] as string[],
      notes: '', stage: (state.settings.triage ? 'triagem' : 'a_validar') as VolunteerStage, active: true,
    }),
    [state.settings.triage],
  );
  type Form = typeof blank;

  const fromVolunteer = (v: Volunteer | null): Form =>
    v
      ? {
          name: v.name, nickname: v.nickname ?? '',
          birthDate: v.birthDate ?? (v.birthday ? `2000-${v.birthday}` : ''),
          gender: v.gender ?? '', maritalStatus: v.maritalStatus ?? '',
          email: v.email, country: v.country ?? 'BR', ddi: v.ddi ?? '55', phone: v.phone,
          instagram: v.instagram ?? '', linkedin: v.linkedin ?? '', facebook: v.facebook ?? '',
          education: v.education ?? '', profession: v.profession ?? '',
          availability: v.availability ?? [], positionIds: v.positionIds, tags: v.tags,
          notes: v.notes ?? '', stage: v.stage, active: v.active,
        }
      : blank;

  const [form, setForm] = useState<Form>(blank);
  const [saved, setSaved] = useState<Form>(blank);
  const [tagInput, setTagInput] = useState('');
  const [openSection, setOpenSection] = useState<string>('pessoais');
  const [confirmDelete, setConfirmDelete] = useState(false);

  React.useEffect(() => {
    if (!open) return;
    const initial = fromVolunteer(volunteer);
    setForm(initial);
    setSaved(initial);
    setTagInput('');
    setOpenSection('pessoais');
    setConfirmDelete(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, volunteer]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const dirty = !volunteer || JSON.stringify(form) !== JSON.stringify(saved);
  const toggleSection = (id: string) => setOpenSection((cur) => (cur === id ? '' : id));

  const departmentIds = useMemo(
    () =>
      Array.from(
        new Set(
          form.positionIds
            .map((id) => state.positions.find((position) => position.id === id)?.departmentId)
            .filter((id): id is string => Boolean(id)),
        ),
      ),
    [form.positionIds, state.positions],
  );

  const history = useMemo(() => {
    if (!volunteer) return [];
    return state.events
      .flatMap((e) =>
        e.assignments
          .filter((a) => a.volunteerId === volunteer.id)
          .map((a) => {
            const pos = state.positions.find((p) => p.id === a.positionId);
            const dept = state.departments.find((d) => d.id === pos?.departmentId);
            return { key: a.id, date: e.date, label: `${dept?.name ?? ''} · ${pos?.name ?? ''}` };
          }),
      )
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 10);
  }, [volunteer, state.events, state.positions, state.departments]);

  const addTag = () => {
    const clean = tagInput.trim();
    if (!clean || form.tags.includes(clean)) return;
    set('tags', [...form.tags, clean]);
    setTagInput('');
  };

  const wa = whatsappLink(form.ddi, form.phone);

  const save = () => {
    if (!form.name.trim()) {
      setOpenSection('pessoais');
      toast('Informe o nome do voluntário.', 'error');
      return;
    }
    if (!form.phone.trim()) {
      setOpenSection('contato');
      toast('Informe o telefone do voluntário.', 'error');
      return;
    }
    if (!form.positionIds.length) {
      setOpenSection('funcoes');
      toast('Selecione ao menos uma função.', 'error');
      return;
    }
    const payload = {
      name: form.name.trim(),
      nickname: form.nickname.trim() || undefined,
      email: form.email.trim() || `${form.name.trim().toLowerCase().replace(/\s+/g, '.')}@servir.app`,
      phone: form.phone.trim(),
      birthDate: form.birthDate || undefined,
      birthday: form.birthDate ? form.birthDate.slice(5) : '',
      gender: form.gender || undefined,
      maritalStatus: form.maritalStatus || undefined,
      country: form.country,
      ddi: form.ddi,
      instagram: form.instagram.trim() || undefined,
      linkedin: form.linkedin.trim() || undefined,
      facebook: form.facebook.trim() || undefined,
      education: form.education || undefined,
      profession: form.profession.trim() || undefined,
      availability: form.availability,
      notes: form.notes.trim() || undefined,
      departmentIds,
      positionIds: form.positionIds,
      tags: form.tags,
      stage: form.stage,
      active: form.active,
    };
    if (volunteer) {
      updateVolunteer(volunteer.id, payload);
      setSaved(form);
      toast('Cadastro atualizado.');
    } else {
      addVolunteer(payload);
      onClose();
    }
  };

  const togglePeriod = (id: AvailabilityPeriod) => {
    if (id === 'dia_inteiro') {
      set('availability', form.availability.includes('dia_inteiro') ? [] : ['dia_inteiro']);
      return;
    }
    const without = form.availability.filter((p) => p !== 'dia_inteiro');
    set('availability', without.includes(id) ? without.filter((p) => p !== id) : [...without, id]);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={volunteer ? form.nickname || volunteer.name : 'Novo voluntário'}
      subtitle="Cadastro rápido feito pela liderança entra como validado; formulários públicos passam pela triagem."
      wide
      footer={
        <>
          {volunteer &&
            (confirmDelete ? (
              <span className="confirm-inline">
                <button
                  type="button"
                  className="btn btn-ghost danger"
                  onClick={() => {
                    deleteVolunteer(volunteer.id);
                    onClose();
                  }}
                >
                  Excluir de vez
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>
                  Manter
                </button>
              </span>
            ) : (
              <button type="button" className="btn btn-ghost danger" onClick={() => setConfirmDelete(true)}>
                <Icon name="trash" size={16} /> Excluir
              </button>
            ))}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Fechar
          </button>
          <button type="button" className="btn btn-primary" disabled={!dirty} onClick={save}>
            <Icon name="check" size={16} /> Salvar
          </button>
        </>
      }
    >
      <div className="profile-sections">
        <Section title="Dados pessoais" open={openSection === 'pessoais'} onToggle={() => toggleSection('pessoais')}>
          <div className="form-grid">
            <Field label="Nome" className="span-2">
              <input id="vol-name" className="input" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Ex.: Ana Beatriz Lima" />
            </Field>
            <Field label="Apelido">
              <input id="vol-nick" className="input" value={form.nickname} onChange={(e) => set('nickname', e.target.value)} />
            </Field>
            <Field label="Data de nascimento">
              <input id="vol-birth" className="input" type="date" value={form.birthDate} onChange={(e) => set('birthDate', e.target.value)} />
            </Field>
            <Field label="Sexo">
              <select id="vol-gender" className="input" value={form.gender} onChange={(e) => set('gender', e.target.value as Form['gender'])}>
                <option value="">Não informado</option>
                <option value="masculino">Masculino</option>
                <option value="feminino">Feminino</option>
              </select>
            </Field>
            <Field label="Estado civil">
              <select id="vol-marital" className="input" value={form.maritalStatus} onChange={(e) => set('maritalStatus', e.target.value as Form['maritalStatus'])}>
                <option value="">Selecione o estado civil</option>
                <option value="solteiro">Solteiro (a)</option>
                <option value="casado">Casado (a)</option>
                <option value="uniao_estavel">União estável</option>
                <option value="divorciado">Divorciado (a)</option>
                <option value="viuvo">Viúvo (a)</option>
              </select>
            </Field>
            <Field label="Etapa">
              <select id="vol-stage" className="input" value={form.stage} onChange={(e) => set('stage', e.target.value as VolunteerStage)}>
                <option value="triagem">Em triagem</option>
                <option value="a_validar">A validar (líder confere funções)</option>
                <option value="validado">Validado</option>
              </select>
            </Field>
            <label className="checkbox-inline self-end">
              <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} />
              Voluntário ativo
            </label>
          </div>
        </Section>

        <Section title="Contato" open={openSection === 'contato'} onToggle={() => toggleSection('contato')}>
          <div className="form-grid">
            <Field label="E-mail" className="span-2">
              <input id="vol-email" className="input" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="ana@igreja.com" />
            </Field>
            <Field label="País">
              <select
                id="vol-country"
                className="input"
                value={form.country}
                onChange={(e) => {
                  const c = COUNTRIES.find((x) => x.code === e.target.value);
                  setForm((f) => ({ ...f, country: e.target.value, ddi: c?.ddi ?? f.ddi }));
                }}
              >
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.code} · {c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="DDI">
              <input id="vol-ddi" className="input" value={form.ddi} readOnly aria-readonly="true" />
            </Field>
            <Field label="Telefone *" className="span-2">
              <span className="phone-row">
                <input id="vol-phone" className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="(19) 99999-0000" />
                {wa ? (
                  <a className="wa-link" href={wa} target="_blank" rel="noreferrer" aria-label="Abrir conversa no WhatsApp">
                    <Icon name="whatsapp" size={26} />
                  </a>
                ) : (
                  <span className="wa-link is-off" aria-hidden="true"><Icon name="whatsapp" size={26} /></span>
                )}
              </span>
            </Field>
            <Field label="Instagram"><input id="vol-ig" className="input" value={form.instagram} onChange={(e) => set('instagram', e.target.value)} placeholder="@usuario" /></Field>
            <Field label="LinkedIn"><input id="vol-in" className="input" value={form.linkedin} onChange={(e) => set('linkedin', e.target.value)} /></Field>
            <Field label="Facebook" className="span-2"><input id="vol-fb" className="input" value={form.facebook} onChange={(e) => set('facebook', e.target.value)} /></Field>
          </div>
        </Section>

        <Section title="Escolaridade e profissão" open={openSection === 'escola'} onToggle={() => toggleSection('escola')}>
          <div className="form-grid">
            <Field label="Escolaridade">
              <select id="vol-edu" className="input" value={form.education} onChange={(e) => set('education', e.target.value)}>
                <option value="">Não informado</option>
                {EDUCATION.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="Profissão">
              <input id="vol-job" className="input" value={form.profession} onChange={(e) => set('profession', e.target.value)} />
            </Field>
          </div>
        </Section>

        <Section title="Disponibilidade" open={openSection === 'disp'} onToggle={() => toggleSection('disp')}>
          <p className="muted-text small">Em quais períodos a pessoa costuma poder servir?</p>
          <div className="period-row">
            {PERIODS.map((p) => {
              const on = form.availability.includes(p.id);
              return (
                <button key={p.id} type="button" aria-pressed={on} className={cx('period-chip', on && 'is-on')} onClick={() => togglePeriod(p.id)}>
                  <Icon name={p.icon} size={16} /> {p.label}
                </button>
              );
            })}
          </div>
        </Section>

        <Section title="Tags e funções" open={openSection === 'funcoes'} onToggle={() => toggleSection('funcoes')}>
          <div className="form-grid">
            <div className="span-2">
              <span className="field-label">Funções (uma pessoa pode servir em várias)</span>
              <p className="muted-text small">
                A ordem em que você marca define a prioridade: P1 é a função principal, depois P2, P3. A escala automática segue essa ordem.
                {form.positionIds.length > 0 && (
                  <>
                    {' '}
                    <strong>
                      {form.positionIds
                        .map((id, i) => `P${i + 1} ${state.positions.find((x) => x.id === id)?.name ?? ''}`)
                        .join(' · ')}
                    </strong>
                  </>
                )}
              </p>
              <div className="position-picker">
                {state.departments.map((department) => (
                  <div key={department.id} className="position-group">
                    <span className="position-group-label">
                      <span style={{ background: department.color }} />
                      {department.name}
                    </span>
                    <div className="check-chips">
                      {state.positions
                        .filter((position) => position.departmentId === department.id)
                        .map((position) => {
                          const selected = form.positionIds.includes(position.id);
                          return (
                            <button
                              key={position.id}
                              type="button"
                              className={cx('check-chip', selected && 'is-active')}
                              style={selected ? { borderColor: department.color, color: department.color, background: `${department.color}12` } : undefined}
                              onClick={() =>
                                set(
                                  'positionIds',
                                  selected ? form.positionIds.filter((id) => id !== position.id) : [...form.positionIds, position.id],
                                )
                              }
                            >
                              {position.name}
                              {selected && <b className="prio-badge">P{form.positionIds.indexOf(position.id) + 1}</b>}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="span-2">
              <span className="field-label">Tags</span>
              <div className="tag-input">
                {form.tags.map((tag) => (
                  <span key={tag} className="tag-chip">
                    {tag}
                    <button type="button" aria-label={`Remover tag ${tag}`} onClick={() => set('tags', form.tags.filter((item) => item !== tag))}>
                      <Icon name="x" size={11} />
                    </button>
                  </span>
                ))}
                <input
                  value={tagInput}
                  list="org-tags"
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                  placeholder="Ex.: Adolescentes, Experiente..."
                />
                <datalist id="org-tags">
                  {state.tags.filter((t) => t.scope !== 'musicas').map((t) => <option key={t.id} value={t.name} />)}
                </datalist>
              </div>
            </div>
          </div>
        </Section>

        <Section title="Complementos" open={openSection === 'compl'} onToggle={() => toggleSection('compl')}>
          <div className="complement">
            <h4>Observações sobre o voluntário</h4>
            <p className="muted-text small">Essa informação não é visível para o voluntário</p>
            <textarea
              id="vol-notes"
              className="input textarea"
              rows={4}
              maxLength={2000}
              value={form.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder="Observações sobre o voluntário"
            />
            <small className="char-count">{form.notes.length} / 2000</small>

            <h4>Últimos dez departamentos/funções do voluntário</h4>
            <p className="muted-text small">Essa informação não é visível para o voluntário</p>
            {history.length === 0 ? (
              <p className="muted-text small">Ainda não foi escalado em nenhum evento.</p>
            ) : (
              <ul className="history-list">
                {history.map((h) => (
                  <li key={h.key}>
                    <span>{h.label}</span>
                    <time dateTime={h.date}>{h.date.split('-').reverse().join('/')}</time>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Section>
      </div>
    </Modal>
  );
}

function AvailabilityModal({
  open,
  onClose,
  volunteer,
}: {
  open: boolean;
  onClose: () => void;
  volunteer: Volunteer | null;
}) {
  const { state, setVolunteerBlockedDates, updateVolunteer, toast } = useApp();
  const [blockDate, setBlockDate] = useState(todayISO());
  const [blockFrom, setBlockFrom] = useState(todayISO());
  const [blockTo, setBlockTo] = useState(todayISO());
  const [blockReason, setBlockReason] = useState('');

  const blocked = volunteer?.blockedDates ?? [];

  const scheduled = state.events
    .filter(
      (event) =>
        event.date >= todayISO() &&
        event.status !== 'cancelada' &&
        event.assignments.some((assignment) => assignment.volunteerId === volunteer?.id),
    )
    .map((event) => event.date);

  const toggleDay = (dayKey: string) => {
    const next = { ...weekly };
    const isActive = next[dayKey] && next[dayKey]!.length > 0;
    if (isActive) {
      delete next[dayKey];
    } else {
      next[dayKey] = ['dia'];
    }
    setWeekly(next);
  };

  const toggleShift = (dayKey: string, shiftKey: string) => {
    const next = { ...weekly };
    const current = next[dayKey] ?? [];
    if (current.includes(shiftKey)) {
      next[dayKey] = current.filter((s) => s !== shiftKey);
      if (next[dayKey]!.length === 0) {
        delete next[dayKey];
      }
    } else {
      if (shiftKey === 'dia') {
        next[dayKey] = ['dia'];
      } else {
        next[dayKey] = current.filter((s) => s !== 'dia');
        next[dayKey] = [...next[dayKey]!, shiftKey];
      }
    }
    setWeekly(next);
  };

  const [weekly, setWeekly] = useState<Record<string, string[]>>(() => ({
    ...(volunteer?.weeklyAvailability ?? {}),
  }));

  const hasWeeklyAvailability = Object.values(weekly).some((s) => s.length > 0);

  const isDayActive = (dayKey: string) => weekly[dayKey] && weekly[dayKey]!.length > 0;
  const isShiftActive = (dayKey: string, shiftKey: string) =>
    weekly[dayKey]?.includes(shiftKey) ?? false;

  const WEEKDAYS: Array<{ key: string; label: string }> = [
    { key: 'segunda', label: 'Segunda-feira' },
    { key: 'terca', label: 'Terça-feira' },
    { key: 'quarta', label: 'Quarta-feira' },
    { key: 'quinta', label: 'Quinta-feira' },
    { key: 'sexta', label: 'Sexta-feira' },
    { key: 'sabado', label: 'Sábado' },
    { key: 'domingo', label: 'Domingo' },
  ];

  const SHIFTS: Array<{ key: string; label: string }> = [
    { key: 'dia', label: 'Dia inteiro' },
    { key: 'manha', label: 'Manhã' },
    { key: 'tarde', label: 'Tarde' },
    { key: 'noite', label: 'Noite' },
  ];

  const handleSave = () => {
    if (volunteer) {
      updateVolunteer(volunteer.id, { weeklyAvailability: weekly });
      toast('Disponibilidade semanal salva.');
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Disponibilidade · ${volunteer?.name.split(' ')[0] ?? ''}`}
      subtitle="Aqui você atualizará os dias de disponibilidade da semana e também períodos de ausência programada."
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Fechar
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSave}>
            <Icon name="check" size={16} /> Salvar
          </button>
        </>
      }
    >
      {volunteer && (
        <>
          {/* ======== BLOQUEIO DE DATA ======== */}
          <div className="availability-section">
            <div className="section-head">
              <Icon name="calendar" size={18} />
              <span className="section-title">Bloqueio de data</span>
            </div>

            <div className="block-period">
              <div className="period-field">
                <span className="field-label">Período de ausência</span>
                <div className="period-row">
                  <input
                    className="input input-sm"
                    type="date"
                    value={blockFrom}
                    onChange={(e) => setBlockFrom(e.target.value)}
                  />
                  <span className="period-separator">–</span>
                  <input
                    className="input input-sm"
                    type="date"
                    value={blockTo}
                    onChange={(e) => setBlockTo(e.target.value)}
                  />
                </div>
              </div>

              <div className="period-times">
                <div className="time-field">
                  <span className="field-label">Início</span>
                  <input
                    className="input input-sm time-input"
                    type="time"
                    value="00:00"
                    readOnly
                  />
                </div>
                <div className="time-field">
                  <span className="field-label">Fim</span>
                  <input
                    className="input input-sm time-input"
                    type="time"
                    value="23:59"
                    readOnly
                  />
                </div>
              </div>

              <Field label="Justificativa (opcional)">
                <textarea
                  className="input textarea"
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  placeholder="Ex.: viagem, trabalho, saúde..."
                  rows={2}
                />
              </Field>

              <button
                type="button"
                className="btn btn-primary btn-block btn-sm"
                onClick={() => {
                  if (!blockFrom || !blockTo) {
                    toast('Informe o período de ausência.', 'info');
                    return;
                  }
                  setVolunteerBlockedDates(volunteer.id, [
                    ...blocked,
                    { date: blockFrom, reason: blockReason.trim() || undefined },
                  ]);
                  setBlockReason('');
                  toast('Indisponibilidade registrada.');
                }}
              >
                <Icon name="plus" size={16} /> Adicionar bloqueio de data
              </button>
            </div>

            {blocked.length > 0 && (
              <div className="blocked-list">
                <span className="muted-text small">Datas bloqueadas</span>
                {blocked
                  .slice()
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((entry) => (
                    <div key={entry.date} className="blocked-row">
                      <span className="blocked-date">
                        <Icon name="calendar" size={15} />
                        {fmtDateShort(entry.date)}
                      </span>
                      <span className="blocked-reason">
                        {entry.reason || 'Sem justificativa'}
                        {scheduled.includes(entry.date) && (
                          <Badge tone="warning" dot>escalado neste dia</Badge>
                        )}
                      </span>
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() =>
                          setVolunteerBlockedDates(
                            volunteer.id,
                            blocked.filter((item) => item.date !== entry.date),
                          )
                        }
                      >
                        <Icon name="x" size={15} />
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* ======== DIAS DISPONÍVEIS ======== */}
          <div className="availability-section">
            <div className="section-head">
              <Icon name="clock" size={18} />
              <span className="section-title">Dias disponíveis</span>
            </div>

            <div className="weekday-list">
              {WEEKDAYS.map(({ key, label }) => {
                const active = isDayActive(key);
                const shifts = weekly[key] ?? [];
                return (
                  <div key={key} className="weekday-row">
                    <label className="weekday-toggle">
                      <input
                        type="radio"
                        name="weekday"
                        checked={active}
                        onChange={() => toggleDay(key)}
                        aria-label={label}
                      />
                      <span className="weekday-label">{label}</span>
                    </label>

                    {active && (
                      <div className="shift-chips">
                        {SHIFTS.map(({ key: shiftKey, label: shiftLabel }) => {
                          const activeShift = isShiftActive(key, shiftKey);
                          return (
                            <button
                              key={shiftKey}
                              type="button"
                              className={cx('shift-chip', activeShift && 'is-active')}
                              onClick={() => toggleShift(key, shiftKey)}
                              aria-pressed={activeShift}
                            >
                              {shiftLabel}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {!hasWeeklyAvailability && (
              <p className="muted-text small">
                Nenhum dia selecionado. O voluntário não tem disponibilidade semanal definida.
              </p>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}

function MoodModal({
  open,
  onClose,
  canRegister,
}: {
  open: boolean;
  onClose: () => void;
  canRegister: boolean;
}) {
  const { addMood, toast } = useApp();
  const [mood, setMood] = useState<'otimo' | 'bem' | 'neutro' | 'cansado' | 'preocupado'>('bem');
  const [note, setNote] = useState('');
  const [wantsTalk, setWantsTalk] = useState(false);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Como está seu coração?"
      subtitle="Seu registro é visto apenas pela liderança do seu departamento."
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Fechar
          </button>
          {canRegister && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (wantsTalk && !note.trim()) {
                  toast('Deixe uma breve mensagem para a liderança.', 'error');
                  return;
                }
                addMood(mood, note.trim(), wantsTalk);
                setNote('');
                setWantsTalk(false);
                onClose();
              }}
            >
              <Icon name="heart" size={16} /> Enviar registro
            </button>
          )}
        </>
      }
    >
      {!canRegister && (
        <div className="inline-alert info">
          <Icon name="info" size={16} />
          <span>
            Este formulário é preenchido pelo próprio voluntário. Entre como perfil “Voluntária” para
            testar o registro.
          </span>
        </div>
      )}

      <span className="field-label">Como você está hoje?</span>
      <div className="mood-picker">
        {(['otimo', 'bem', 'neutro', 'cansado', 'preocupado'] as const).map((option) => (
          <button
            key={option}
            type="button"
            className={cx('mood-option', mood === option && 'is-active')}
            onClick={() => setMood(option)}
          >
            <span>{MOOD_META[option].emoji}</span>
            {MOOD_META[option].label}
          </button>
        ))}
      </div>

      <Field label="Quer contar mais? (opcional)">
        <textarea
          className="input textarea"
          rows={3}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Compartilhe o que quiser. A liderança está aqui para acolher."
        />
      </Field>

      <label className="checkbox-row">
        <input
          type="checkbox"
          checked={wantsTalk}
          onChange={(event) => setWantsTalk(event.target.checked)}
        />
        <span>
          <strong>Gostaria de conversar com alguém da liderança</strong>
          <small>Alguém do seu departamento entrará em contato com cuidado.</small>
        </span>
      </label>
    </Modal>
  );
}
