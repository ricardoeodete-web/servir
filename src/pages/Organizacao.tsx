import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../store/AppStore';
import { navigate } from '../router';
import { cx } from '../lib/utils';
import { deptSettings } from '../lib/org';
import type { Department, DepartmentSettings, Position, Tag, TagScope, Team } from '../types';
import { Avatar, Badge, EmptyState, Field, Modal, PageHead, Progress, StatCard, Toggle } from '../components/ui';
import { Icon } from '../components/Icons';

type View = 'hub' | 'departamentos' | 'descritivo' | 'times' | 'tags' | 'dashboards';

const DEPT_ICONS = ['music', 'video', 'users', 'heart', 'sparkles', 'book', 'mic', 'shield', 'flag', 'star', 'sun', 'globe'];
const DEPT_COLORS = ['#7c3aed', '#0ea5e9', '#f59e0b', '#10b981', '#ef4444', '#ec4899', '#14b8a6', '#6366f1'];

const HUB: Array<{ view: View; icon: string; title: string; text: string; action: string }> = [
  { view: 'departamentos', icon: 'sitemap', title: 'Departamentos e funções', text: 'Gerencie os departamentos e as funções da organização', action: 'Gerenciar' },
  { view: 'descritivo', icon: 'clipboard', title: 'Descritivo da função', text: 'Cadastre o checklist e o que é esperado de cada função no evento', action: 'Gerenciar' },
  { view: 'times', icon: 'users', title: 'Times', text: 'Monte times para usar nas escalas', action: 'Gerenciar' },
  { view: 'tags', icon: 'tag', title: 'Tags', text: 'Crie tags para organizar seus voluntários e as músicas', action: 'Gerenciar' },
  { view: 'dashboards', icon: 'chart', title: 'Dashboards', text: 'Acompanhe os indicadores da sua igreja', action: 'Acessar' },
];

export function OrganizacaoPage() {
  const { state } = useApp();
  const user = state.user!;
  const canEdit = user.role === 'master';
  const [view, setView] = useState<View>('hub');

  if (user.role === 'volunteer') {
    return (
      <div className="panel">
        <EmptyState
          icon="shield"
          title="Área da liderança"
          text="A organização da igreja é gerenciada pelo administrador e pelos líderes."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/inicio')}>
              Voltar ao início
            </button>
          }
        />
      </div>
    );
  }

  const current = HUB.find((h) => h.view === view);

  return (
    <div className="org-page">
      <PageHead
        eyebrow="Administração da igreja"
        title={current ? current.title : 'Organização'}
        subtitle={current ? current.text : 'Departamentos, funções, times, tags e indicadores em um só lugar.'}
        actions={
          view !== 'hub' ? (
            <button type="button" className="btn btn-ghost" onClick={() => setView('hub')}>
              <Icon name="chevronLeft" size={16} /> Organização
            </button>
          ) : (
            <Badge tone={canEdit ? 'brand' : 'info'}>{canEdit ? 'edição liberada' : 'somente leitura'}</Badge>
          )
        }
      />
      {!canEdit && (
        <div className="inline-alert info">
          <Icon name="shield" size={16} />
          <span>Você é líder de departamento. Só o administrador Master altera a organização.</span>
        </div>
      )}

      {view === 'hub' && (
        <div className="org-hub">
          {HUB.map((item) => (
            <button key={item.view} type="button" className="org-hub-card" onClick={() => setView(item.view)}>
              <span className="org-hub-icon"><Icon name={item.icon} size={22} /></span>
              <span className="org-hub-copy">
                <strong>{item.title}</strong>
                <small>{item.text}</small>
              </span>
              <span className="btn btn-ghost btn-sm">{item.action}</span>
            </button>
          ))}
        </div>
      )}

      {view === 'departamentos' && <DepartmentsView canEdit={canEdit} />}
      {view === 'descritivo' && <RoleDescriptionView canEdit={canEdit} />}
      {view === 'times' && <TeamsView canEdit={canEdit} />}
      {view === 'tags' && <TagsView canEdit={canEdit} />}
      {view === 'dashboards' && <DashboardsView />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Departamentos e funções                                             */
/* ------------------------------------------------------------------ */

function DepartmentsView({ canEdit }: { canEdit: boolean }) {
  const { state } = useApp();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [rolesOf, setRolesOf] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const list = useMemo(
    () =>
      state.departments.filter((d) =>
        d.name.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [state.departments, query],
  );

  const editingDept = state.departments.find((d) => d.id === editing);
  if (editingDept) {
    return <DepartmentEditor department={editingDept} canEdit={canEdit} onBack={() => setEditing(null)} />;
  }

  return (
    <section className="panel">
      <div className="input-with-icon org-search">
        <Icon name="search" size={17} />
        <input
          className="input"
          placeholder="Pesquisar departamento"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Pesquisar departamento"
        />
      </div>

      <div className="table-scroll">
        <table className="data-table org-table">
          <thead>
            <tr><th>Departamento</th><th>Funções</th></tr>
          </thead>
          <tbody>
            {list.map((d) => {
              const count = state.positions.filter((p) => p.departmentId === d.id).length;
              return (
                <tr key={d.id}>
                  <td>
                    <button type="button" className="org-dept-link" onClick={() => setEditing(d.id)}>
                      <span className="dept-icon" style={{ background: `${d.color}18`, color: d.color }}>
                        <Icon name={d.icon} size={17} />
                      </span>
                      <span><strong>{d.name}</strong><small>{count} função{count === 1 ? '' : 'ões'}</small></span>
                    </button>
                  </td>
                  <td>
                    <button type="button" className="link-btn" onClick={() => setRolesOf(d.id)}>
                      Gerenciar funções
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!list.length && <p className="muted-text small">Nenhum departamento encontrado.</p>}

      {canEdit && (
        <div className="org-actions">
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            <Icon name="plus" size={16} /> Adicionar novo departamento
          </button>
        </div>
      )}

      <RolesModal departmentId={rolesOf} canEdit={canEdit} onClose={() => setRolesOf(null)} />
      <NewDepartmentModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(id) => {
          setCreating(false);
          setEditing(id);
        }}
      />
    </section>
  );
}

function NewDepartmentModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const { addDepartment } = useApp();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(DEPT_COLORS[0]);
  const [icon, setIcon] = useState(DEPT_ICONS[0]);

  useEffect(() => {
    if (open) {
      setName('');
      setDescription('');
      setColor(DEPT_COLORS[0]);
      setIcon(DEPT_ICONS[0]);
    }
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo departamento"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!name.trim()}
            onClick={() => onCreated(addDepartment({ name: name.trim(), description: description.trim(), color, icon }))}
          >
            Criar departamento
          </button>
        </>
      }
    >
      <div className="settings-form">
        <Field label="Nome do departamento">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <Field label="Descrição (opcional)">
          <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <AppearancePicker color={color} icon={icon} onColor={setColor} onIcon={setIcon} />
      </div>
    </Modal>
  );
}

function AppearancePicker({
  color,
  icon,
  onColor,
  onIcon,
  disabled,
}: {
  color: string;
  icon: string;
  onColor: (c: string) => void;
  onIcon: (i: string) => void;
  disabled?: boolean;
}) {
  return (
    <>
      <div>
        <span className="field-label">Cor</span>
        <div className="color-picker-row">
          {DEPT_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              disabled={disabled}
              className={cx('color-swatch', c === color && 'is-active')}
              style={{ background: c }}
              aria-label={`Cor ${c}`}
              onClick={() => onColor(c)}
            />
          ))}
        </div>
      </div>
      <div>
        <span className="field-label">Ícone</span>
        <div className="icon-picker-row">
          {DEPT_ICONS.map((i) => (
            <button
              key={i}
              type="button"
              disabled={disabled}
              className={cx('icon-choice', i === icon && 'is-active')}
              aria-label={`Ícone ${i}`}
              onClick={() => onIcon(i)}
            >
              <Icon name={i} size={18} />
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

function RolesModal({
  departmentId,
  canEdit,
  onClose,
}: {
  departmentId: string | null;
  canEdit: boolean;
  onClose: () => void;
}) {
  const { state, addPosition, updatePosition, deletePosition } = useApp();
  const department = state.departments.find((d) => d.id === departmentId);
  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    setName('');
    setArea('');
    setConfirmDelete(null);
  }, [departmentId]);

  if (!department) return null;
  const positions = state.positions.filter((p) => p.departmentId === department.id);
  const areas = state.settings.areasEnabled;

  const add = () => {
    if (!name.trim()) return;
    addPosition({
      name: name.trim(),
      departmentId: department.id,
      description: '',
      area: areas ? area.trim() || undefined : undefined,
      checklist: [],
    });
    setName('');
    setArea('');
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Funções · ${department.name}`}
      subtitle={areas ? 'Divisão por áreas ativa: cada função pode ter uma área.' : undefined}
    >
      <div className="role-list">
        {positions.map((p) => {
          const people = state.volunteers.filter((v) => v.positionIds.includes(p.id)).length;
          return (
            <div key={p.id} className="role-row">
              <div className="role-fields">
                <input
                  className="input input-sm"
                  value={p.name}
                  disabled={!canEdit}
                  aria-label={`Nome da função ${p.name}`}
                  onChange={(e) => updatePosition(p.id, { name: e.target.value })}
                />
                {areas && (
                  <input
                    className="input input-sm"
                    placeholder="Área"
                    value={p.area ?? ''}
                    disabled={!canEdit}
                    aria-label={`Área da função ${p.name}`}
                    onChange={(e) => updatePosition(p.id, { area: e.target.value || undefined })}
                  />
                )}
              </div>
              <Badge tone="info">{people} apto{people === 1 ? '' : 's'}</Badge>
              {canEdit &&
                (confirmDelete === p.id ? (
                  <span className="confirm-inline">
                    <button type="button" className="btn btn-ghost btn-xs danger" onClick={() => { deletePosition(p.id); setConfirmDelete(null); }}>
                      Excluir
                    </button>
                    <button type="button" className="btn btn-ghost btn-xs" onClick={() => setConfirmDelete(null)}>
                      Não
                    </button>
                  </span>
                ) : (
                  <button type="button" className="icon-btn" aria-label={`Excluir ${p.name}`} onClick={() => setConfirmDelete(p.id)}>
                    <Icon name="trash" size={16} />
                  </button>
                ))}
            </div>
          );
        })}
        {!positions.length && <p className="muted-text small">Este departamento ainda não tem funções.</p>}
      </div>

      {canEdit && (
        <div className="role-add">
          <input
            className="input"
            placeholder="Nova função"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
          />
          {areas && (
            <input className="input" placeholder="Área (opcional)" value={area} onChange={(e) => setArea(e.target.value)} />
          )}
          <button type="button" className="btn btn-primary" disabled={!name.trim()} onClick={add}>
            <Icon name="plus" size={16} /> Adicionar
          </button>
        </div>
      )}
    </Modal>
  );
}

function DepartmentEditor({
  department,
  canEdit,
  onBack,
}: {
  department: Department;
  canEdit: boolean;
  onBack: () => void;
}) {
  const { state, updateDepartment, deleteDepartment } = useApp();
  const initial = useMemo(
    () => ({
      name: department.name,
      description: department.description ?? '',
      color: department.color,
      icon: department.icon,
      leaderIds: department.leaderIds ?? [],
      canScheduleMusic: department.canScheduleMusic ?? false,
      rules: deptSettings(department, state.settings),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [department.id],
  );
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const [color, setColor] = useState(initial.color);
  const [icon, setIcon] = useState(initial.icon);
  const [leaderIds, setLeaderIds] = useState<string[]>(initial.leaderIds);
  const [canScheduleMusic, setCanScheduleMusic] = useState(initial.canScheduleMusic);
  const [rules, setRules] = useState<DepartmentSettings>(initial.rules);
  const [confirming, setConfirming] = useState(false);
  const [saved, setSaved] = useState({ ...initial });

  const dirty =
    name !== saved.name ||
    description !== saved.description ||
    color !== saved.color ||
    icon !== saved.icon ||
    JSON.stringify(leaderIds) !== JSON.stringify(saved.leaderIds) ||
    canScheduleMusic !== saved.canScheduleMusic ||
    JSON.stringify(rules) !== JSON.stringify(saved.rules);

  const set = <K extends keyof DepartmentSettings>(key: K, value: DepartmentSettings[K]) =>
    canEdit && setRules((r) => ({ ...r, [key]: value }));

  const save = () => {
    updateDepartment(department.id, {
      name: name.trim() || department.name,
      description: description.trim(),
      color,
      icon,
      leaderIds,
      canScheduleMusic,
      settings: rules,
    });
    setSaved({
      name: name.trim() || department.name,
      description: description.trim(),
      color,
      icon,
      leaderIds,
      canScheduleMusic,
      rules,
    });
  };

  const deptVolunteers = useMemo(
    () =>
      state.volunteers.filter((v) => v.departmentIds.includes(department.id) && v.active),
    [state.volunteers, department.id],
  );

  const isLeader = (id: string) => leaderIds.includes(id);

  return (
    <div className="dept-editor">
      <button type="button" className="link-btn" onClick={onBack}>
        <Icon name="chevronLeft" size={15} /> Voltar à lista
      </button>

      <section className="panel">
        <header className="panel-head compact"><div><h2>Departamento</h2><p>Nome, descrição e identidade visual.</p></div></header>
        <div className="settings-form">
          <Field label="Nome">
            <input className="input" value={name} disabled={!canEdit} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Descrição">
            <input className="input" value={description} disabled={!canEdit} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <AppearancePicker color={color} icon={icon} onColor={setColor} onIcon={setIcon} disabled={!canEdit} />
        </div>
      </section>

      <section className="panel">
        <header className="panel-head compact"><div><h2>Líderes do departamento</h2><p>Escolha os voluntários que administram este departamento.</p></div></header>
        <div className="settings-form">
          <Field label="Voluntários líderes">
            <div className="member-pick">
              {deptVolunteers.map((v) => {
                const on = isLeader(v.id);
                return (
                  <button
                    key={v.id}
                    type="button"
                    className={cx('member-chip', on && 'is-on')}
                    aria-pressed={on}
                    disabled={!canEdit}
                    onClick={() =>
                      canEdit
                        ? setLeaderIds((cur) =>
                            on ? cur.filter((x) => x !== v.id) : [...cur, v.id]
                          )
                        : undefined
                    }
                  >
                    <Avatar name={v.name} size={22} />
                    {v.name}
                    {on && <Icon name="check" size={13} />}
                  </button>
                );
              })}
              {!deptVolunteers.length && <span className="muted-text small">Nenhum voluntário neste departamento.</span>}
            </div>
            <p className="muted-text small">
              Líderes podem editar as escalas deste departamento.{' '}
              {department.name === 'Louvor' && (
                <>
                  <br />
                  Quando marcado “Escalar música” abaixo, os líderes também podem adicionar músicas ao setlist dos eventos.
                </>
              )}
            </p>
            {canEdit && (
              <div className="field-row">
                <Field label="Escalar música nos eventos" hint="Permite que líderes deste departamento adicionem músicas ao setlist.">
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={canScheduleMusic}
                      onChange={(e) => setCanScheduleMusic(e.target.checked)}
                      disabled={!canEdit}
                    />
                    <span>
                      <strong>Escalar música</strong>
                      <small>Permitir adicionar músicas ao setlist dos eventos</small>
                    </span>
                  </label>
                </Field>
              </div>
            )}
          </Field>
        </div>
      </section>

      <section className="panel">
        <header className="panel-head compact"><div><h2>Regras do departamento</h2><p>Valem só para as funções deste departamento.</p></div></header>
        <div className="rule-cards">
          <div className="rule-card">
            <Toggle
              checked={rules.allowSwaps}
              onChange={(v) => set('allowSwaps', v)}
              label="Solicitações de troca"
              description="Permitir que voluntários solicitem trocas de escalas"
            />
            {rules.allowSwaps && (
              <Field label="Dias para solicitar troca" hint="Número máximo de dias antes do evento para solicitar trocas de escalas">
                <input
                  className="input"
                  type="number"
                  min={0}
                  max={60}
                  value={rules.swapDays}
                  disabled={!canEdit}
                  onChange={(e) => set('swapDays', Math.max(0, Math.min(60, Number(e.target.value) || 0)))}
                />
              </Field>
            )}
          </div>
          <div className="rule-card">
            <Toggle checked={rules.notifyLeadersSwap} onChange={(v) => set('notifyLeadersSwap', v)} label="Notificações solicitação de troca para líderes" description="Os líderes de departamento e área serão alertados das solicitações de troca entre os voluntários" />
          </div>
          <div className="rule-card">
            <Toggle checked={rules.autoConfirm} onChange={(v) => set('autoConfirm', v)} label="Auto confirma voluntariado" description="Confirma automaticamente o voluntariado sem necessidade de aprovação" />
          </div>
          <div className="rule-card">
            <Toggle checked={rules.notifySetlistChanges} onChange={(v) => set('notifySetlistChanges', v)} label="Notificações de alterações no setlist" description="Permitir que os voluntários escalados sejam notificados quando o setlist for alterado" />
          </div>
          <div className="rule-card">
            <Toggle checked={rules.showMusicMenu} onChange={(v) => set('showMusicMenu', v)} label="Visualizar o menu Música" description="Permitir que os voluntários visualizem o menu 'Música'" />
          </div>
          <div className="rule-card">
            <Toggle checked={rules.notifyAvailability} onChange={(v) => set('notifyAvailability', v)} label="Notificações de verificação de disponibilidade" description="Notificações para lembrar e solicitar o período de disponibilidade do voluntário no próximo mês" />
          </div>
          <div className="rule-card">
            <Toggle checked={rules.notifyReminders} onChange={(v) => set('notifyReminders', v)} label="Notificações de lembrete de escalas" description="Notificações de lembrete enviadas ao voluntário dias antes do evento" />
          </div>
        </div>
      </section>

      {canEdit && (
        <div className="dept-editor-foot">
          <button type="button" className="btn btn-primary btn-block" disabled={!dirty} onClick={save}>
            {dirty ? 'Salvar' : 'Salvo'}
          </button>
          {!confirming ? (
            <button type="button" className="btn btn-ghost btn-block danger" onClick={() => setConfirming(true)}>
              <Icon name="trash" size={16} /> Excluir departamento
            </button>
          ) : (
            <div className="inline-alert danger">
              <Icon name="alert" size={16} />
              <span>
                Excluir <strong>{department.name}</strong> remove também suas funções e as escalações ligadas a elas. Isso não pode ser desfeito.
              </span>
              <span className="confirm-inline">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm danger"
                  onClick={() => {
                    deleteDepartment(department.id);
                    onBack();
                  }}
                >
                  Excluir de vez
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>
                  Cancelar
                </button>
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Descritivo da função                                                */
/* ------------------------------------------------------------------ */

function RoleDescriptionView({ canEdit }: { canEdit: boolean }) {
  const { state, updatePosition } = useApp();
  const [deptId, setDeptId] = useState(state.departments[0]?.id ?? '');
  const positions = state.positions.filter((p) => p.departmentId === deptId);
  const [posId, setPosId] = useState<string>('');
  const [item, setItem] = useState('');

  useEffect(() => {
    if (!positions.find((p) => p.id === posId)) setPosId(positions[0]?.id ?? '');
  }, [deptId, positions, posId]);

  const position = positions.find((p) => p.id === posId);
  const checklist = position?.checklist ?? [];

  const addItem = () => {
    if (!position || !item.trim()) return;
    updatePosition(position.id, { checklist: [...checklist, item.trim()] });
    setItem('');
  };

  return (
    <div className="role-desc">
      <section className="panel">
        <div className="field-row">
          <Field label="Departamento">
            <select className="input" value={deptId} onChange={(e) => setDeptId(e.target.value)}>
              {state.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </Field>
          <Field label="Função">
            <select className="input" value={posId} onChange={(e) => setPosId(e.target.value)}>
              {positions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
        </div>
      </section>

      {!position ? (
        <section className="panel">
          <EmptyState icon="clipboard" title="Sem funções neste departamento" text="Crie funções em Departamentos e funções para escrever o descritivo." />
        </section>
      ) : (
        <>
          <section className="panel">
            <header className="panel-head compact"><div><h2>O que é esperado</h2><p>Aparece para o voluntário escalado em {position.name}.</p></div></header>
            <textarea
              className="input"
              rows={4}
              disabled={!canEdit}
              value={position.description}
              aria-label="O que é esperado da função"
              onChange={(e) => updatePosition(position.id, { description: e.target.value })}
            />
          </section>

          <section className="panel">
            <header className="panel-head compact"><div><h2>Checklist do evento</h2><p>{checklist.length} item{checklist.length === 1 ? '' : 'ns'}</p></div></header>
            <ul className="checklist-edit">
              {checklist.map((c, i) => (
                <li key={`${i}-${c}`}>
                  <Icon name="check" size={15} />
                  <span>{c}</span>
                  {canEdit && (
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Remover ${c}`}
                      onClick={() => updatePosition(position.id, { checklist: checklist.filter((_, j) => j !== i) })}
                    >
                      <Icon name="x" size={15} />
                    </button>
                  )}
                </li>
              ))}
              {!checklist.length && <li className="muted-text small">Nenhum item ainda.</li>}
            </ul>
            {canEdit && (
              <div className="role-add">
                <input
                  className="input"
                  placeholder="Ex.: Chegar 40 minutos antes para o passagem de som"
                  value={item}
                  onChange={(e) => setItem(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addItem()}
                />
                <button type="button" className="btn btn-primary" disabled={!item.trim()} onClick={addItem}>
                  <Icon name="plus" size={16} /> Adicionar item
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Times                                                               */
/* ------------------------------------------------------------------ */

function TeamsView({ canEdit }: { canEdit: boolean }) {
  const { state, deleteTeam } = useApp();
  const [editing, setEditing] = useState<Team | 'new' | null>(null);

  return (
    <section className="panel">
      {canEdit && (
        <div className="org-actions top">
          <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} /> Novo time
          </button>
        </div>
      )}
      {!state.teams.length ? (
        <EmptyState icon="users" title="Nenhum time ainda" text="Times agrupam voluntários que servem juntos, como a banda de domingo." />
      ) : (
        <div className="team-grid">
          {state.teams.map((t) => {
            const members = t.volunteerIds
              .map((id) => state.volunteers.find((v) => v.id === id))
              .filter((v): v is NonNullable<typeof v> => !!v);
            const dept = state.departments.find((d) => d.id === t.departmentId);
            return (
              <article key={t.id} className="team-card">
                <header>
                  <strong>{t.name}</strong>
                  <Badge tone={dept ? 'brand' : 'info'}>{dept?.name ?? 'Todos os departamentos'}</Badge>
                </header>
                <div className="team-members">
                  {members.slice(0, 6).map((m) => <Avatar key={m.id} name={m.name} size={30} />)}
                  {members.length > 6 && <span className="muted-text small">+{members.length - 6}</span>}
                  {!members.length && <span className="muted-text small">Sem integrantes</span>}
                </div>
                <small className="muted-text">{members.length} integrante{members.length === 1 ? '' : 's'}</small>
                {canEdit && (
                  <footer>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(t)}>
                      <Icon name="edit" size={14} /> Editar
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm danger" onClick={() => deleteTeam(t.id)}>
                      <Icon name="trash" size={14} /> Excluir
                    </button>
                  </footer>
                )}
              </article>
            );
          })}
        </div>
      )}
      <TeamModal team={editing} onClose={() => setEditing(null)} />
    </section>
  );
}

function TeamModal({ team, onClose }: { team: Team | 'new' | null; onClose: () => void }) {
  const { state, saveTeam } = useApp();
  const [name, setName] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    if (!team) return;
    if (team === 'new') {
      setName('');
      setDepartmentId('');
      setIds([]);
    } else {
      setName(team.name);
      setDepartmentId(team.departmentId ?? '');
      setIds(team.volunteerIds);
    }
  }, [team]);

  if (!team) return null;
  const pool = state.volunteers.filter((v) => v.active && (!departmentId || v.departmentIds.includes(departmentId)));

  return (
    <Modal
      open
      onClose={onClose}
      title={team === 'new' ? 'Novo time' : 'Editar time'}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!name.trim()}
            onClick={() => {
              saveTeam({
                id: team === 'new' ? undefined : team.id,
                name: name.trim(),
                departmentId: departmentId || undefined,
                volunteerIds: ids,
              });
              onClose();
            }}
          >
            Salvar time
          </button>
        </>
      }
    >
      <div className="settings-form">
        <Field label="Nome do time">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <Field label="Departamento">
          <select className="input" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
            <option value="">Todos os departamentos</option>
            {state.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <div>
          <span className="field-label">Integrantes ({ids.length})</span>
          <div className="member-pick">
            {pool.map((v) => {
              const on = ids.includes(v.id);
              return (
                <button
                  key={v.id}
                  type="button"
                  className={cx('member-chip', on && 'is-on')}
                  aria-pressed={on}
                  onClick={() => setIds((cur) => (on ? cur.filter((x) => x !== v.id) : [...cur, v.id]))}
                >
                  <Avatar name={v.name} size={22} />
                  {v.name}
                  {on && <Icon name="check" size={13} />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Tags                                                                */
/* ------------------------------------------------------------------ */

const SCOPE_LABEL: Record<TagScope, string> = {
  voluntarios: 'Voluntários',
  musicas: 'Músicas',
  ambos: 'Voluntários e músicas',
};

function TagsView({ canEdit }: { canEdit: boolean }) {
  const { state, deleteTag } = useApp();
  const [editing, setEditing] = useState<Tag | 'new' | null>(null);
  const [scope, setScope] = useState<'todas' | TagScope>('todas');

  const usage = (t: Tag) =>
    state.volunteers.filter((v) => v.tags.includes(t.name)).length +
    state.songs.filter((s) => s.tags.includes(t.name)).length;

  const list = state.tags.filter((t) => scope === 'todas' || t.scope === scope || t.scope === 'ambos');

  return (
    <section className="panel">
      <div className="org-actions top spread">
        <div className="chip-row">
          {(['todas', 'voluntarios', 'musicas'] as const).map((s) => (
            <button key={s} type="button" className={cx('chip', scope === s && 'is-active')} onClick={() => setScope(s)}>
              {s === 'todas' ? 'Todas' : SCOPE_LABEL[s]}
            </button>
          ))}
        </div>
        {canEdit && (
          <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} /> Nova tag
          </button>
        )}
      </div>

      {!list.length ? (
        <EmptyState icon="tag" title="Nenhuma tag aqui" text="Crie tags para filtrar voluntários e músicas." />
      ) : (
        <ul className="tag-list">
          {list.map((t) => (
            <li key={t.id}>
              <span className="tag-dot" style={{ background: t.color }} />
              <span className="tag-name"><strong>{t.name}</strong><small>{SCOPE_LABEL[t.scope]} · {usage(t)} uso{usage(t) === 1 ? '' : 's'}</small></span>
              {canEdit && (
                <span className="confirm-inline">
                  <button type="button" className="icon-btn" aria-label={`Editar ${t.name}`} onClick={() => setEditing(t)}><Icon name="edit" size={16} /></button>
                  <button type="button" className="icon-btn" aria-label={`Excluir ${t.name}`} onClick={() => deleteTag(t.id)}><Icon name="trash" size={16} /></button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <TagModal tag={editing} onClose={() => setEditing(null)} />
    </section>
  );
}

function TagModal({ tag, onClose }: { tag: Tag | 'new' | null; onClose: () => void }) {
  const { saveTag } = useApp();
  const [name, setName] = useState('');
  const [color, setColor] = useState(DEPT_COLORS[0]);
  const [scope, setScope] = useState<TagScope>('voluntarios');

  useEffect(() => {
    if (!tag) return;
    if (tag === 'new') {
      setName('');
      setColor(DEPT_COLORS[0]);
      setScope('voluntarios');
    } else {
      setName(tag.name);
      setColor(tag.color);
      setScope(tag.scope);
    }
  }, [tag]);

  if (!tag) return null;
  return (
    <Modal
      open
      onClose={onClose}
      title={tag === 'new' ? 'Nova tag' : 'Editar tag'}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!name.trim()}
            onClick={() => {
              saveTag({ id: tag === 'new' ? undefined : tag.id, name: name.trim(), color, scope });
              onClose();
            }}
          >
            Salvar tag
          </button>
        </>
      }
    >
      <div className="settings-form">
        <Field label="Nome da tag">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <Field label="Usar em">
          <select className="input" value={scope} onChange={(e) => setScope(e.target.value as TagScope)}>
            {(Object.keys(SCOPE_LABEL) as TagScope[]).map((s) => <option key={s} value={s}>{SCOPE_LABEL[s]}</option>)}
          </select>
        </Field>
        <div>
          <span className="field-label">Cor</span>
          <div className="color-picker-row">
            {DEPT_COLORS.map((c) => (
              <button key={c} type="button" className={cx('color-swatch', c === color && 'is-active')} style={{ background: c }} aria-label={`Cor ${c}`} onClick={() => setColor(c)} />
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Dashboards                                                          */
/* ------------------------------------------------------------------ */

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

function DashboardsView() {
  const { state } = useApp();

  const data = useMemo(() => {
    const live = state.events.filter((e) => e.status !== 'rascunho' && e.status !== 'cancelada');
    const assignments = live.flatMap((e) => e.assignments.filter((a) => a.status !== 'trocado'));
    const confirmed = assignments.filter((a) => a.status === 'confirmado' || a.status === 'checkin').length;
    const checkedIn = assignments.filter((a) => a.status === 'checkin').length;
    const swaps = state.events.flatMap((e) => e.swaps);
    const byDept = state.departments.map((d) => {
      const posIds = new Set(state.positions.filter((p) => p.departmentId === d.id).map((p) => p.id));
      const list = assignments.filter((a) => posIds.has(a.positionId));
      return {
        d,
        people: state.volunteers.filter((v) => v.active && v.departmentIds.includes(d.id)).length,
        total: list.length,
        confirmRate: pct(list.filter((a) => a.status === 'confirmado' || a.status === 'checkin').length, list.length),
      };
    });
    const months = new Map<string, number>();
    live.forEach((e) => months.set(e.date.slice(0, 7), (months.get(e.date.slice(0, 7)) ?? 0) + 1));
    const byMonth = [...months.entries()].sort(([a], [b]) => a.localeCompare(b));
    const stages = {
      validado: state.volunteers.filter((v) => v.stage === 'validado').length,
      a_validar: state.volunteers.filter((v) => v.stage === 'a_validar').length,
      triagem: state.volunteers.filter((v) => v.stage === 'triagem').length,
    };
    return {
      events: live.length,
      assignments: assignments.length,
      confirmRate: pct(confirmed, assignments.length),
      checkinRate: pct(checkedIn, assignments.length),
      pendingSwaps: swaps.filter((s) => s.status === 'pendente').length,
      active: state.volunteers.filter((v) => v.active).length,
      byDept,
      byMonth,
      stages,
    };
  }, [state]);

  const maxMonth = Math.max(1, ...data.byMonth.map(([, n]) => n));
  const monthLabel = (key: string) => {
    const [y, m] = key.split('-');
    return `${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][Number(m) - 1]}/${y.slice(2)}`;
  };

  return (
    <div className="dash">
      <div className="dash-stats">
        <StatCard icon="users" label="Voluntários ativos" value={data.active} hint={`${data.stages.validado} validados`} tone="brand" />
        <StatCard icon="calendar" label="Escalas publicadas" value={data.events} hint={`${data.assignments} vagas preenchidas`} tone="info" />
        <StatCard icon="check" label="Confirmação" value={`${data.confirmRate}%`} hint="das vagas confirmadas" tone="success" />
        <StatCard icon="userCheck" label="Check-in" value={`${data.checkinRate}%`} hint={`${data.pendingSwaps} troca(s) pendente(s)`} tone="warning" />
      </div>

      <div className="dash-grid">
        <section className="panel">
          <header className="panel-head compact"><div><h2>Por departamento</h2><p>Pessoas e taxa de confirmação</p></div></header>
          <ul className="dash-dept">
            {data.byDept.map(({ d, people, total, confirmRate }) => (
              <li key={d.id}>
                <span className="dept-icon" style={{ background: `${d.color}18`, color: d.color }}><Icon name={d.icon} size={16} /></span>
                <div className="dash-dept-body">
                  <div><strong>{d.name}</strong><small>{people} pessoas · {total} vagas</small></div>
                  <Progress value={confirmRate} tone={confirmRate >= 70 ? 'success' : 'warning'} />
                </div>
                <strong className="dash-pct">{confirmRate}%</strong>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <header className="panel-head compact"><div><h2>Escalas por mês</h2><p>Eventos publicados</p></div></header>
          {data.byMonth.length ? (
            <div className="bars" role="img" aria-label="Escalas por mês">
              {data.byMonth.map(([key, n]) => (
                <div key={key} className="bar-col">
                  <strong>{n}</strong>
                  <span className="bar" style={{ height: `${(n / maxMonth) * 100}%` }} />
                  <small>{monthLabel(key)}</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted-text small">Publique escalas para ver o gráfico.</p>
          )}
        </section>

        <section className="panel">
          <header className="panel-head compact"><div><h2>Funil de voluntários</h2><p>Triagem até validação</p></div></header>
          <ul className="funnel">
            {([
              ['Em triagem', data.stages.triagem, 'info'],
              ['A validar', data.stages.a_validar, 'warning'],
              ['Validados', data.stages.validado, 'success'],
            ] as const).map(([label, n, tone]) => (
              <li key={label}>
                <span>{label}</span>
                <Progress value={pct(n, state.volunteers.length)} tone={tone === 'info' ? 'brand' : tone} />
                <strong>{n}</strong>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
