import React, { useState, useCallback } from 'react';
import { useApp } from '../store/AppStore';
import { navigate } from '../router';
import { cx } from '../lib/utils';
import { fmtDateShort, birthdayLabel } from '../lib/utils';
import { Avatar, Badge, EmptyState, Field, Modal, PageHead, Toggle } from '../components/ui';
import { Icon } from '../components/Icons';
import type { Volunteer } from '../types';

export function PerfilVoluntarioPage() {
  const { state, updateVolunteer, toast } = useApp();
  const user = state.user!;
  const volunteerId = user.volunteerId!;
  const volunteer = state.volunteers.find((v) => v.id === volunteerId);

  if (!volunteer) {
    return (
      <div className="panel">
        <EmptyState
          icon="users"
          title="Perfil não encontrado"
          text="Não foi possível localizar seus dados."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/inicio')}>
              <Icon name="home" size={16} /> Voltar ao início
            </button>
          }
        />
      </div>
    );
  }

  const [editing, setEditing] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);

  const isFieldEdited = (key: string) => key in editing;

  const toggleField = useCallback((key: string, value: unknown) => {
    setEditing((prev) => {
      const next = { ...prev };
      if (next[key] === value) {
        delete next[key];
      } else {
        next[key] = value;
      }
      return next;
    });
  }, []);

  const fields = [
    { key: 'name', label: 'Nome completo', type: 'text' as const, placeholder: 'Seu nome completo' },
    { key: 'email', label: 'E-mail', type: 'email' as const, placeholder: 'seu@email.com' },
    { key: 'phone', label: 'Telefone', type: 'tel' as const, placeholder: '(11) 99999-9999' },
  ];

  const save = async () => {
    setSaving(true);
    try {
      const patch: Partial<Volunteer> = {};
      Object.entries(editing).forEach(([key, value]) => {
        (patch as Record<string, unknown>)[key] = value;
      });
      await new Promise((resolve) => setTimeout(resolve, 400));
      updateVolunteer(volunteer.id, patch);
      toast('Seus dados foram atualizados com sucesso.');
      setEditing({});
    } catch {
      toast('Não foi possível salvar as alterações.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="volunteer-profile-page">
      <PageHead
        eyebrow="Meu perfil"
        title={volunteer.name}
        subtitle="Edite suas informações pessoais. As alterações ficam visíveis para a liderança."
        actions={
          <>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => navigate('/inicio')}
            >
              <Icon name="chevronLeft" size={16} /> Voltar
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!Object.keys(editing).length || saving}
              onClick={save}
            >
              {saving ? 'Salvando...' : <><Icon name="check" size={16} /> Salvar alterações</>}
            </button>
          </>
        }
      />

      <div className="profile-header">
        <div className="profile-avatar">
          <Avatar name={volunteer.name} size={110} />
          <button
            type="button"
            className="icon-btn"
            onClick={() => toggleField('name', volunteer.name)}
            title="Editar foto"
          >
            <Icon name="edit" size={16} />
          </button>
        </div>
        <div className="profile-basic">
          <span className="role-badge">{user.role === 'master' ? 'Master' : user.role === 'leader' ? 'Líder' : 'Voluntária'}</span>
          <p className="profile-department">
            {volunteer.departmentIds
              .map((d) => state.departments.find((dep) => dep.id === d)?.name)
              .filter(Boolean)
              .join(' · ')}
          </p>
          <p className="profile-stage">
            <Icon name="userCheck" size={14} /> {volunteer.stage === 'validado' ? 'Validado' : volunteer.stage === 'a_validar' ? 'A validar' : 'Em triagem'}
          </p>
        </div>
      </div>

      <div className="profile-form">
        <section className="panel">
          <header className="panel-head compact">
            <div>
              <h2>Dados pessoais</h2>
              <p>Suas informações principais.</p>
            </div>
          </header>
          <div className="settings-form">
            {fields.map((f) => {
              const currentValue = volunteer[f.key as keyof Volunteer] as string | undefined;
              const edited = isFieldEdited(f.key) ? String(editing[f.key]) : currentValue || '';
              return (
                <Field key={f.key} label={f.label}>
                  <input
                    className="input"
                    type={f.type}
                    value={edited}
                    placeholder={f.placeholder}
                    disabled={!isFieldEdited(f.key)}
                    onChange={(e) => toggleField(f.key, e.target.value)}
                  />
                  {!isFieldEdited(f.key) && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => toggleField(f.key, currentValue || '')}
                      title="Editar"
                    >
                      <Icon name="edit" size={15} />
                    </button>
                  )}
                </Field>
              );
            })}
            <Field label="Aniversário">
              <div className="field-row">
                <input
                  className="input input-sm"
                  type="text"
                  value={birthdayLabel(volunteer.birthday)}
                  disabled
                  placeholder="MM-DD"
                />
                <span className="muted-text small">Formato: dia/mês</span>
              </div>
            </Field>
          </div>
        </section>

        <section className="panel">
          <header className="panel-head compact">
            <div>
              <h2>Contato</h2>
              <p>Telefone e outras formas de contato.</p>
            </div>
          </header>
          <div className="settings-form">
            <Field label="Telefone para WhatsApp">
              <input
                className="input"
                type="tel"
                value={isFieldEdited('phone') ? String(editing.phone) : volunteer.phone}
                placeholder="(11) 99999-9999"
                disabled={!isFieldEdited('phone')}
                onChange={(e) => toggleField('phone', e.target.value)}
              />
              {!isFieldEdited('phone') && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => toggleField('phone', volunteer.phone)}
                  title="Editar"
                >
                  <Icon name="edit" size={15} />
                </button>
              )}
            </Field>
          </div>
        </section>

        <section className="panel">
          <header className="panel-head compact">
            <div>
              <h2>Escolaridade e profissão</h2>
              <p>Informações opcionais sobre sua formação.</p>
            </div>
          </header>
          <div className="settings-form">
            <Field label="Escolaridade">
              <input
                className="input"
                type="text"
                value={isFieldEdited('education') ? String(editing.education) : volunteer.education || ''}
                placeholder="Ex.: Ensino médio completo"
                disabled={!isFieldEdited('education')}
                onChange={(e) => toggleField('education', e.target.value)}
              />
              {!isFieldEdited('education') && volunteer.education && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => toggleField('education', volunteer.education)}
                  title="Editar"
                >
                  <Icon name="edit" size={15} />
                </button>
              )}
            </Field>
            <Field label="Profissão">
              <input
                className="input"
                type="text"
                value={isFieldEdited('profession') ? String(editing.profession) : volunteer.profession || ''}
                placeholder="Ex.: Desenvolvedor"
                disabled={!isFieldEdited('profession')}
                onChange={(e) => toggleField('profession', e.target.value)}
              />
              {!isFieldEdited('profession') && volunteer.profession && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => toggleField('profession', volunteer.profession)}
                  title="Editar"
                >
                  <Icon name="edit" size={15} />
                </button>
              )}
            </Field>
          </div>
        </section>

        <section className="panel">
          <header className="panel-head compact">
            <div>
              <h2>Disponibilidade e data de bloqueio</h2>
              <p>Dias e turnos em que você pode servir.</p>
            </div>
          </header>
          <div className="settings-form">
            <button
              type="button"
              className="btn btn-primary btn-block btn-sm"
              onClick={() => navigate('/pessoas?tab=cuidado')}
            >
              <Icon name="calendar" size={16} /> Editar disponibilidade
            </button>
          </div>
        </section>

        <section className="panel">
          <header className="panel-head compact">
            <div>
              <h2>Tags e funções</h2>
              <p>Suas funções e tags de identificação.</p>
            </div>
          </header>
          <div className="settings-form">
            <div className="chip-row">
              {volunteer.positionIds
                .map((id) => state.positions.find((p) => p.id === id))
                .filter(Boolean)
                .map((p) => (
                  <span key={p!.id} className="chip position-chip">
                    {p!.name}
                  </span>
                ))}
              {volunteer.tags.length > 0 && volunteer.tags.map((tag) => (
                  <span key={tag} className="chip mini-tag">
                    {tag}
                  </span>
                ))}
              {!volunteer.positionIds.length && !volunteer.tags.length && (
                <span className="muted-text small">Nenhuma função ou tag cadastrada.</span>
              )}
            </div>
          </div>
        </section>

        <section className="panel">
          <header className="panel-head compact">
            <div>
              <h2>Complementos</h2>
              <p>Informações adicionais sobre você.</p>
            </div>
          </header>
          <div className="settings-form">
            <Field label="Observações">
              <textarea
                className="input textarea"
                value={isFieldEdited('notes') ? String(editing.notes) : volunteer.notes || ''}
                placeholder="Algo que a liderança deveria saber sobre você..."
                disabled={!isFieldEdited('notes')}
                onChange={(e) => toggleField('notes', e.target.value)}
                rows={3}
              />
              {!isFieldEdited('notes') && volunteer.notes && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => toggleField('notes', volunteer.notes)}
                  title="Editar"
                >
                  <Icon name="edit" size={15} />
                </button>
              )}
            </Field>
          </div>
        </section>
      </div>
    </div>
  );
}
