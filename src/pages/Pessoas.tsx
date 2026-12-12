import React, { useMemo, useState } from 'react';
import type { Volunteer, VolunteerStage } from '../types';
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
        <div className="birthday-grid">
          {birthdayList.map(({ volunteer, days }) => (
            <div key={volunteer.id} className={cx('birthday-card', days === 0 && 'is-today')}>
              <Avatar name={volunteer.name} size={46} />
              <div>
                <strong>{volunteer.name}</strong>
                <small>{birthdayLabel(volunteer.birthday)}</small>
              </div>
              <Badge tone={days === 0 ? 'success' : days <= 7 ? 'warning' : 'neutral'} dot>
                {days === 0 ? 'hoje 🎉' : `em ${days} dia${days === 1 ? '' : 's'}`}
              </Badge>
            </div>
          ))}
          {birthdayList.length === 0 && (
            <div className="panel span-all">
              <EmptyState icon="heart" title="Nenhum aniversário próximo" text="Cadastre a data de nascimento dos voluntários." />
            </div>
          )}
        </div>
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

function VolunteerModal({
  open,
  onClose,
  volunteer,
}: {
  open: boolean;
  onClose: () => void;
  volunteer: Volunteer | null;
}) {
  const { state, addVolunteer, updateVolunteer, toast } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [birthday, setBirthday] = useState('');
  const [positionIds, setPositionIds] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [stage, setStage] = useState<VolunteerStage>('a_validar');
  const [active, setActive] = useState(true);

  React.useEffect(() => {
    if (!open) return;
    setName(volunteer?.name ?? '');
    setEmail(volunteer?.email ?? '');
    setPhone(volunteer?.phone ?? '');
    setBirthday(volunteer?.birthday ?? '');
    setPositionIds(volunteer?.positionIds ?? []);
    setTags(volunteer?.tags ?? []);
    setTagInput('');
    setStage(volunteer?.stage ?? 'a_validar');
    setActive(volunteer?.active ?? true);
  }, [open, volunteer]);

  const departmentIds = useMemo(
    () =>
      Array.from(
        new Set(
          positionIds
            .map((id) => state.positions.find((position) => position.id === id)?.departmentId)
            .filter((id): id is string => Boolean(id)),
        ),
      ),
    [positionIds, state.positions],
  );

  const addTag = () => {
    const clean = tagInput.trim();
    if (!clean || tags.includes(clean)) return;
    setTags((prev) => [...prev, clean]);
    setTagInput('');
  };

  const save = () => {
    if (!name.trim()) {
      toast('Informe o nome do voluntário.', 'error');
      return;
    }
    if (!positionIds.length) {
      toast('Selecione ao menos uma função.', 'error');
      return;
    }
    const payload = {
      name: name.trim(),
      email: email.trim() || `${name.trim().toLowerCase().replace(/\s+/g, '.')}@servir.app`,
      phone: phone.trim(),
      birthday,
      departmentIds,
      positionIds,
      tags,
      stage,
      active,
    };
    if (volunteer) {
      updateVolunteer(volunteer.id, payload);
      toast('Cadastro atualizado.');
    } else {
      addVolunteer(payload);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={volunteer ? 'Editar voluntário' : 'Novo voluntário'}
      subtitle="Cadastro rápido feito pela liderança entra como validado; formulários públicos passam pela triagem."
      wide
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary" onClick={save}>
            <Icon name="check" size={16} /> Salvar
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Nome completo">
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex.: Ana Beatriz Lima" />
        </Field>
        <Field label="E-mail">
          <input className="input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="ana@igreja.com" />
        </Field>
        <Field label="WhatsApp">
          <input className="input" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="(11) 99999-0000" />
        </Field>
        <Field label="Aniversário">
          <input
            className="input"
            type="date"
            value={birthday ? `2000-${birthday}` : ''}
            onChange={(event) => setBirthday(event.target.value.slice(5))}
          />
        </Field>
        <Field label="Etapa">
          <select className="input" value={stage} onChange={(event) => setStage(event.target.value as VolunteerStage)}>
            <option value="triagem">Em triagem</option>
            <option value="a_validar">A validar (líder confere funções)</option>
            <option value="validado">Validado</option>
          </select>
        </Field>
        <label className="checkbox-inline self-end">
          <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
          Voluntário ativo
        </label>

        <div className="span-2">
          <span className="field-label">Funções (uma pessoa pode servir em várias)</span>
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
                      const selected = positionIds.includes(position.id);
                      return (
                        <button
                          key={position.id}
                          type="button"
                          className={cx('check-chip', selected && 'is-active')}
                          style={selected ? { borderColor: department.color, color: department.color, background: `${department.color}12` } : undefined}
                          onClick={() =>
                            setPositionIds((prev) =>
                              prev.includes(position.id)
                                ? prev.filter((id) => id !== position.id)
                                : [...prev, position.id],
                            )
                          }
                        >
                          {position.name}
                          {selected && <Icon name="check" size={13} />}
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
            {tags.map((tag) => (
              <span key={tag} className="tag-chip">
                {tag}
                <button type="button" onClick={() => setTags((prev) => prev.filter((item) => item !== tag))}>
                  <Icon name="x" size={11} />
                </button>
              </span>
            ))}
            <input
              value={tagInput}
              onChange={(event) => setTagInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ',') {
                  event.preventDefault();
                  addTag();
                }
              }}
              placeholder="Ex.: Adolescentes, Experiente..."
            />
          </div>
        </div>
      </div>

      <div className="inline-info">
        <Icon name="shield" size={16} />
        <span>
          Funil de entrada: <strong>Triagem</strong> → <strong>A validar</strong> →{' '}
          <strong>Validado</strong>. Só voluntários validados entram na escala automática.
        </span>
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
  const { state, setVolunteerBlockedDates, toast } = useApp();
  const [date, setDate] = useState(todayISO());
  const [reason, setReason] = useState('');

  const blocked = volunteer?.blockedDates ?? [];
  const scheduled = state.events
    .filter(
      (event) =>
        event.date >= todayISO() &&
        event.status !== 'cancelada' &&
        event.assignments.some((assignment) => assignment.volunteerId === volunteer?.id),
    )
    .map((event) => event.date);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Disponibilidade · ${volunteer?.name.split(' ')[0] ?? ''}`}
      subtitle="Bloqueios pontuais têm prioridade sobre a disponibilidade recorrente."
      footer={
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Fechar
        </button>
      }
    >
      {volunteer && (
        <>
          <div className="blocked-list">
            {blocked.length === 0 && (
              <p className="muted-text small">Nenhuma data bloqueada. A pessoa está disponível.</p>
            )}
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
                    {scheduled.includes(entry.date) && <Badge tone="warning" dot>escalado neste dia</Badge>}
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

          <div className="form-grid">
            <Field label="Bloquear data">
              <input className="input" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </Field>
            <Field label="Motivo (opcional)">
              <input
                className="input"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Ex.: viagem, trabalho, saúde..."
              />
            </Field>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-block btn-sm"
            onClick={() => {
              if (blocked.some((entry) => entry.date === date)) {
                toast('Essa data já está bloqueada.', 'info');
                return;
              }
              setVolunteerBlockedDates(volunteer.id, [...blocked, { date, reason: reason.trim() || undefined }]);
              setReason('');
              toast('Indisponibilidade registrada.');
            }}
          >
            <Icon name="plus" size={16} /> Adicionar bloqueio
          </button>

          <div className="inline-info">
            <Icon name="smartphone" size={16} />
            <span>
              O voluntário também pode responder “não posso neste dia” pelo WhatsApp e a liderança
              registra aqui.
            </span>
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
