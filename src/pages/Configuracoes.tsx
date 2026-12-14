import React, { useMemo, useState } from 'react';
import { useApp } from '../store/AppStore';
import { navigate } from '../router';
import { cx } from '../lib/utils';
import {
  Avatar,
  Badge,
  Field,
  PageHead,
  Tabs,
  Toggle,
} from '../components/ui';
import { Icon } from '../components/Icons';
import { AdvancedSettings } from '../components/AdvancedSettings';
import { CloudAccess } from '../components/CloudAccess';

type SettingsTab = 'geral' | 'regras' | 'notificacoes' | 'equipe' | 'permissoes' | 'avancado';

const COLOR_PRESETS = [
  { name: 'Roxo Servir', value: '#6c4cf1' },
  { name: 'Azul Comunhão', value: '#2563eb' },
  { name: 'Verde Esperança', value: '#0f9f6e' },
  { name: 'Vinho', value: '#9f1239' },
  { name: 'Terracota', value: '#c2410c' },
];

export function ConfiguracoesPage() {
  const { state, updateSettings, resetDemo, toast, logout, cloud } = useApp();
  const user = state.user!;
  const [tab, setTab] = useState<SettingsTab>('geral');
  const isMaster = user.role === 'master';
  const canEdit = isMaster;

  const departmentStats = useMemo(
    () =>
      state.departments.map((department) => {
        const volunteers = state.volunteers.filter((volunteer) =>
          volunteer.departmentIds.includes(department.id),
        );
        const positions = state.positions.filter(
          (position) => position.departmentId === department.id,
        );
        return {
          department,
          volunteers,
          positions,
          events: state.events.filter((event) => event.departmentIds.includes(department.id)).length,
        };
      }),
    [state.departments, state.events, state.positions, state.volunteers],
  );

  const totalSlots = useMemo(
    () => state.positions.length,
    [state.positions],
  );

  const apply = (patch: Parameters<typeof updateSettings>[0]) => {
    if (!canEdit) {
      toast(
        user.role === 'leader'
          ? 'A liderança acompanha as configurações, mas só o Master pode alterá-las.'
          : 'Somente o administrador Master altera as configurações.',
        'info',
      );
      return;
    }
    updateSettings(patch);
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'servir-dados-demo.json';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    toast('Dados da demonstração exportados em JSON.');
  };

  return (
    <div className="config-page">
      <PageHead
        eyebrow="Administração da igreja"
        title="Configurações"
        subtitle="Identidade, regras de escala, notificações e permissões. Tudo o que a liderança precisa ajustar sem abrir ticket."
        actions={
          isMaster ? (
            <button type="button" className="btn btn-ghost" onClick={exportData}>
              <Icon name="download" size={17} />
              Exportar dados
            </button>
          ) : (
            <Badge tone="info">visão de {user.role === 'leader' ? 'líder' : 'voluntário'}</Badge>
          )
        }
      />

      {!canEdit && (
        <div className="inline-alert info">
          <Icon name="shield" size={16} />
          <span>
            {user.role === 'leader'
              ? 'Você está navegando como líder de departamento. As configurações gerais ficam em modo leitura — apenas o Master altera identidade, regras e permissões.'
              : 'Você está navegando como voluntária. As opções abaixo estão visíveis em modo leitura — a liderança faz os ajustes.'}
          </span>
        </div>
      )}

      <Tabs
        pill
        value={tab}
        onChange={(value) => setTab(value as SettingsTab)}
        tabs={[
          { id: 'geral', label: 'Geral' },
          { id: 'regras', label: 'Regras de escala' },
          { id: 'notificacoes', label: 'Notificações' },
          { id: 'equipe', label: 'Equipe e funções', count: totalSlots },
          { id: 'permissoes', label: 'Permissões' },
          { id: 'avancado', label: 'Avançado' },
        ]}
      />

      {tab === 'geral' && (
        <div className="settings-grid">
          <section className="panel">
            <header className="panel-head">
              <div>
                <h2>Identidade da igreja</h2>
                <p>Como o Servir aparece para a sua equipe.</p>
              </div>
              <span className="panel-icon tone-brand"><Icon name="shield" size={18} /></span>
            </header>

            <div className="settings-form">
              <Field label="Nome da igreja / organização" hint="Aparece no topo, nos relatórios e nas mensagens.">
                <input
                  className="input"
                  value={state.settings.orgName}
                  disabled={!canEdit}
                  onChange={(event) => apply({ orgName: event.target.value })}
                />
              </Field>

              <div>
                <span className="field-label">Cor principal</span>
                <div className="color-picker-row">
                  {COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      className={cx(
                        'color-swatch',
                        state.settings.primaryColor.toLowerCase() === preset.value.toLowerCase() &&
                          'is-active',
                      )}
                      style={{ background: preset.value }}
                      title={preset.name}
                      onClick={() => apply({ primaryColor: preset.value })}
                      aria-label={preset.name}
                    />
                  ))}
                  <label className="color-custom" title="Escolher cor personalizada">
                    <input
                      type="color"
                      value={state.settings.primaryColor}
                      onChange={(event) => apply({ primaryColor: event.target.value })}
                    />
                    <Icon name="edit" size={15} />
                  </label>
                  <code>{state.settings.primaryColor}</code>
                </div>
              </div>

              <Toggle
                checked={state.settings.areasEnabled}
                onChange={(value) => apply({ areasEnabled: value })}
                label="Habilitar áreas / sub-locais nos eventos"
                description="Ex.: Infantil dividido em Berçário, Sala 3 a 5 anos e Sala 6 a 8 anos."
              />
              <Toggle
                checked={state.settings.publicRanking}
                onChange={(value) => apply({ publicRanking: value })}
                label="Ranking visível para toda a equipe"
                description="Quando desligado, só a liderança e o próprio voluntário veem a pontuação."
              />
            </div>
          </section>

          <aside className="settings-side">
            <section className="panel brand-preview">
              <span className="toolbar-label">Prévia da marca</span>
              <div className="brand-preview-card">
                <span className="brand-mark-preview" style={{ background: state.settings.primaryColor }}>
                  <Icon name="check" size={24} />
                </span>
                <div>
                  <strong>{state.settings.orgName || 'Sua igreja'}</strong>
                  <small>Escalas, pessoas e adoração em um só lugar</small>
                </div>
              </div>
              <div className="brand-preview-actions">
                <span className="btn btn-primary btn-sm">Botão principal</span>
                <span className="btn btn-soft btn-sm">Ação secundária</span>
              </div>
            </section>

            <section className="panel">
              <header className="panel-head compact">
                <div>
                  <h2>Resumo da organização</h2>
                  <p>Dados atuais da demonstração</p>
                </div>
              </header>
              <div className="settings-stats">
                <div><strong>{state.volunteers.length}</strong><span>voluntários</span></div>
                <div><strong>{state.departments.length}</strong><span>departamentos</span></div>
                <div><strong>{state.positions.length}</strong><span>funções</span></div>
                <div><strong>{state.events.length}</strong><span>escalas</span></div>
              </div>
            </section>
          </aside>
        </div>
      )}

      {tab === 'regras' && (
        <div className="settings-grid">
          <section className="panel">
            <header className="panel-head">
              <div>
                <h2>Regras da escala automática</h2>
                <p>O algoritmo nunca escolhe aleatoriamente: distribui carga e respeita indisponibilidades.</p>
              </div>
              <span className="panel-icon tone-info"><Icon name="sparkles" size={18} /></span>
            </header>

            <div className="settings-form">
              <Toggle
                checked={state.settings.maxOneEventPerDay}
                onChange={(value) => apply({ maxOneEventPerDay: value })}
                label="No máximo um evento por dia por voluntário"
                description="Evita que a mesma pessoa seja escalada em dois cultos no mesmo dia."
              />
              <Toggle
                checked={state.settings.autoConfirm}
                onChange={(value) => apply({ autoConfirm: value })}
                label="Confirmar automaticamente ao escalar"
                description="As vagas entram como confirmadas. Desligue para exigir confirmação do voluntário."
              />
              <Toggle
                checked={state.settings.allowSwaps}
                onChange={(value) => apply({ allowSwaps: value })}
                label="Permitir solicitações de troca"
                description="O voluntário pede a troca; a liderança aprova e escolhe um substituto disponível."
              />
              <Field
                label="Antecedência mínima para troca (horas)"
                hint={`Hoje: ${state.settings.swapNoticeHours}h antes do evento.`}
              >
                <input
                  className="input"
                  type="number"
                  min={0}
                  max={168}
                  disabled={!canEdit}
                  value={state.settings.swapNoticeHours}
                  onChange={(event) =>
                    apply({
                      swapNoticeHours: Math.max(0, Math.min(168, Number(event.target.value) || 0)),
                    })
                  }
                />
              </Field>
            </div>
          </section>

          <aside className="settings-side">
            <section className="panel">
              <header className="panel-head compact">
                <div>
                  <h2>Como o algoritmo decide</h2>
                  <p>Ordem de prioridade</p>
                </div>
              </header>
              <ol className="rule-steps">
                <li>
                  <span>1</span>
                  <div>
                    <strong>Filtra quem pode servir</strong>
                    <small>Função compatível, voluntário validado e ativo.</small>
                  </div>
                </li>
                <li>
                  <span>2</span>
                  <div>
                    <strong>Remove indisponíveis</strong>
                    <small>Bloqueios pontuais e conflito de horário no mesmo dia.</small>
                  </div>
                </li>
                <li>
                  <span>3</span>
                  <div>
                    <strong>Distribui a carga</strong>
                    <small>Menos escalas no mês e menos pontos de engajamento primeiro.</small>
                  </div>
                </li>
                <li>
                  <span>4</span>
                  <div>
                    <strong>Preserva o manual</strong>
                    <small>Nunca remove ou troca uma escalação feita pela liderança.</small>
                  </div>
                </li>
              </ol>
            </section>
            <section className="panel settings-tip">
              <Icon name="info" size={18} />
              <p>
                A recorrência cria eventos independentes. Uma vaga extra ou troca pontual altera
                somente aquele evento, sem mexer na série.
              </p>
            </section>
          </aside>
        </div>
      )}

      {tab === 'notificacoes' && (
        <div className="settings-grid">
          <section className="panel">
            <header className="panel-head">
              <div>
                <h2>Comunicação com a equipe</h2>
                <p>O Servir avisa as pessoas certas, na hora certa.</p>
              </div>
              <span className="panel-icon tone-success"><Icon name="bell" size={18} /></span>
            </header>

            <div className="settings-form">
              <Toggle
                checked={state.settings.whatsapp}
                onChange={(value) => apply({ whatsapp: value })}
                label="Enviar confirmações e lembretes por WhatsApp"
                description="A liderança recebe um link pronto para compartilhar no grupo ou no privado."
              />
              <button type="button" className="btn btn-soft btn-block" onClick={() => navigate('/lembretes')}>
                <Icon name="whatsapp" size={16} /> Lembretes de escala por WhatsApp (32h e 10h antes)
              </button>
              <Field
                label="Lembrete antes do evento (horas)"
                hint={`Hoje: ${state.settings.reminderHours}h antes do início.`}
              >
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={168}
                  disabled={!canEdit}
                  value={state.settings.reminderHours}
                  onChange={(event) =>
                    apply({
                      reminderHours: Math.max(1, Math.min(168, Number(event.target.value) || 1)),
                    })
                  }
                />
              </Field>
            </div>
          </section>

          <aside className="settings-side">
            <section className="panel">
              <header className="panel-head compact">
                <div>
                  <h2>Prévia das notificações</h2>
                  <p>Do que a equipe recebe</p>
                </div>
              </header>
              <div className="notification-preview-list">
                <div className="notification-preview">
                  <span className="notification-icon tone-brand"><Icon name="calendar" size={16} /></span>
                  <div>
                    <strong>Nova escala publicada</strong>
                    <small>Você foi escalada como Vocal no Culto de Domingo.</small>
                  </div>
                  <span className="preview-time">agora</span>
                </div>
                <div className="notification-preview">
                  <span className="notification-icon tone-warning"><Icon name="clock" size={16} /></span>
                  <div>
                    <strong>Confirmação pendente</strong>
                    <small>Faltam 18h para o culto. Confirme sua presença.</small>
                  </div>
                  <span className="preview-time">2h</span>
                </div>
                <div className="notification-preview">
                  <span className="notification-icon tone-success"><Icon name="heart" size={16} /></span>
                  <div>
                    <strong>Aniversário da equipe</strong>
                    <small>Ana Beatriz faz aniversário hoje. Envie uma mensagem!</small>
                  </div>
                  <span className="preview-time">hoje</span>
                </div>
              </div>
            </section>
          </aside>
        </div>
      )}

      {tab === 'equipe' && (
        <div className="departments-admin">
          {departmentStats.map(({ department, volunteers, positions, events }) => (
            <section key={department.id} className="panel department-admin">
              <header className="department-admin-head">
                <span
                  className="dept-icon"
                  style={{ background: `${department.color}18`, color: department.color }}
                >
                  <Icon name={department.icon} size={19} />
                </span>
                <div>
                  <strong>{department.name}</strong>
                  <small>{department.description}</small>
                </div>
                <div className="department-admin-metrics">
                  <span><strong>{positions.length}</strong> funções</span>
                  <span><strong>{volunteers.length}</strong> pessoas</span>
                  <span><strong>{events}</strong> escalas</span>
                </div>
              </header>

              <div className="position-admin-list">
                {positions.map((position) => {
                  const qualified = state.volunteers.filter((volunteer) =>
                    volunteer.positionIds.includes(position.id),
                  );
                  return (
                    <div key={position.id} className="position-admin-row">
                      <div>
                        <strong>{position.name}</strong>
                        <small>{position.description}</small>
                      </div>
                      <div className="position-admin-people">
                        <span className="avatar-stack">
                          {qualified.slice(0, 4).map((volunteer) => (
                            <Avatar key={volunteer.id} name={volunteer.name} size={26} />
                          ))}
                        </span>
                        <Badge tone={qualified.length ? 'success' : 'warning'}>
                          {qualified.length} apto{qualified.length === 1 ? '' : 's'}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>

              <footer className="department-admin-foot">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => navigate('/pessoas')}
                >
                  <Icon name="users" size={15} /> Gerenciar pessoas
                </button>
              </footer>
            </section>
          ))}

          <div className="inline-info">
            <Icon name="info" size={16} />
            <span>
              Para adicionar ou renomear departamentos e funções, use <strong>Organização</strong>. As pessoas e suas
              funções são gerenciadas em <strong>Pessoas</strong>.
            </span>
          </div>
        </div>
      )}

      {tab === 'avancado' && <AdvancedSettings canEdit={canEdit} />}

      {tab === 'permissoes' && (
        <div className="settings-grid">
          <section className="panel">
            <header className="panel-head">
              <div>
                <h2>Quem pode fazer o quê</h2>
                <p>Permissões por perfil, com escopo por departamento.</p>
              </div>
              <span className="panel-icon tone-warning"><Icon name="shield" size={18} /></span>
            </header>
            <div className="table-scroll">
              <table className="data-table permissions-table">
                <thead>
                  <tr>
                    <th>Recurso</th>
                    <th>Master</th>
                    <th>Líder de departamento</th>
                    <th>Voluntário</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['Ver todas as escalas', 'sim', 'seu departamento', 'as próprias'],
                    ['Criar / editar escalas', 'sim', 'seu departamento', 'não'],
                    ['Escala automática', 'sim', 'seu departamento', 'não'],
                    ['Aprovar trocas', 'sim', 'seu departamento', 'solicitar'],
                    ['Gerenciar pessoas', 'sim', 'seu departamento', 'editar perfil'],
                    ['Repertório e cifras', 'sim', 'sim', 'ler'],
                    ['Check-in', 'todos', 'seu departamento', 'próprio'],
                    ['Configurações', 'sim', 'leitura', 'leitura'],
                  ].map(([resource, master, leader, volunteer]) => (
                    <tr key={resource}>
                      <td><strong>{resource}</strong></td>
                      <td><span className="permission-pill is-yes">{master}</span></td>
                      <td><span className="permission-pill">{leader}</span></td>
                      <td><span className="permission-pill is-limited">{volunteer}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <aside className="settings-side">
            <section className="panel">
              <header className="panel-head compact">
                <div>
                  <h2>Perfil atual</h2>
                  <p>{cloud.enabled ? "Conectado ao Supabase" : "Demonstração"}</p>
                </div>
              </header>
              <div className="current-user-card">
                <Avatar name={user.name} size={48} />
                <div>
                  <strong>{user.name}</strong>
                  <small>{user.email}</small>
                  <Badge tone={user.role === 'master' ? 'brand' : user.role === 'leader' ? 'info' : 'success'}>
                    {user.role === 'master' ? 'Administrador Master' : user.role === 'leader' ? 'Líder' : 'Voluntário'}
                  </Badge>
                </div>
              </div>
              <button type="button" className="btn btn-soft btn-block btn-sm" onClick={() => navigate('/pessoas')}>
                <Icon name="users" size={15} /> Ver pessoas
              </button>
            </section>

            {isMaster && cloud.enabled && <CloudAccess />}

            {isMaster && (
              <section className="panel danger-zone">
                <header className="panel-head compact">
                  <div>
                    <h2>Zona de risco</h2>
                    <p>{cloud.enabled ? 'Dados salvos no Supabase' : 'Dados salvos neste navegador'}</p>
                  </div>
                </header>
                {!cloud.enabled && <p className="muted-text small">
                  Restaurar a demonstração apaga alterações feitas neste navegador e recria escalas,
                  pessoas e músicas de exemplo.
                </p>}
                {!cloud.enabled && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm danger btn-block"
                  onClick={() => {
                    if (window.confirm('Restaurar todos os dados de demonstração?')) {
                      resetDemo();
                      navigate('/inicio');
                    }
                  }}
                >
                  <Icon name="refresh" size={15} /> Restaurar demonstração
                </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-block"
                  onClick={() => {
                    logout();
                    navigate('/login');
                  }}
                >
                  <Icon name="logout" size={15} /> Sair da conta
                </button>
              </section>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
