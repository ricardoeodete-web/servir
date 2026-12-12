import React, { useState } from 'react';
import { useApp } from '../store/AppStore';
import { navigate } from '../router';
import { Icon, BrandMark } from '../components/Icons';
import { Avatar } from '../components/ui';

const PROFILES = [
  {
    role: 'master' as const,
    icon: 'shield',
    title: 'Administrador Master',
    name: 'Daniel Almeida',
    text: 'Vê tudo, todos os departamentos e permissões.',
  },
  {
    role: 'leader' as const,
    icon: 'users',
    title: 'Líder de Louvor',
    name: 'Ana Paula',
    text: 'Gerencia apenas o seu departamento.',
  },
  {
    role: 'volunteer' as const,
    icon: 'heart',
    title: 'Voluntária',
    name: 'Mariana Souza',
    text: 'Confirma escala, check-in e disponibilidade.',
  },
];

export function LoginPage() {
  const { login, toast } = useApp();
  const [email, setEmail] = useState('daniel@servir.app');
  const [password, setPassword] = useState('servir123');
  const [entering, setEntering] = useState(false);

  const enter = (role: 'master' | 'leader' | 'volunteer') => {
    setEntering(true);
    login(role);
    toast('Bem-vindo(a) ao Servir!');
    navigate('/inicio');
  };

  return (
    <div className="login-page">
      <section className="login-brand">
        <div className="login-brand-top">
          <span className="brand brand-inverse">
            <BrandMark size={42} />
            <span className="brand-copy">
              <strong>Servir</strong>
              <small>escala de voluntários</small>
            </span>
          </span>
          <span className="login-pill">
            <span className="status-dot" /> feito para igrejas
          </span>
        </div>

        <div className="login-hero">
          <span className="eyebrow light">Mais que escalas</span>
          <h1>
            Cuidado com as <em>pessoas</em> por trás de cada escala.
          </h1>
          <p>
            Descubra a disponibilidade da equipe, monte escalas equilibradas e acompanhe o
            engajamento — tudo em um só lugar, sem planilhas e sem grupos lotados.
          </p>

          <ul className="login-features">
            <li>
              <span className="login-feature-icon"><Icon name="sparkles" size={17} /></span>
              Escala automática que distribui e evita sobrecarga
            </li>
            <li>
              <span className="login-feature-icon"><Icon name="refresh" size={17} /></span>
              Trocas, confirmações e check-in sem atrito
            </li>
            <li>
              <span className="login-feature-icon"><Icon name="music" size={17} /></span>
              Repertório com cifras, transposição e projeção
            </li>
          </ul>
        </div>

        <div className="login-preview">
          <div className="login-preview-head">
            <span className="login-preview-icon"><Icon name="calendar" size={18} /></span>
            <div>
              <strong>Culto de Domingo</strong>
              <small>09:00 · Templo Principal</small>
            </div>
            <span className="login-preview-badge">domingo</span>
          </div>
          <div className="login-preview-team">
            <span className="tiny-label">Equipe confirmada</span>
            <div className="login-avatars">
              <Avatar name="Ana Beatriz Lima" size={30} />
              <Avatar name="Lucas Ferreira" size={30} />
              <Avatar name="Rafael Costa" size={30} />
              <Avatar name="Juliana Alves" size={30} />
              <span className="avatar login-avatar-more" style={{ width: 30, height: 30 }}>+6</span>
              <span className="login-avatars-caption">de 12 voluntários</span>
            </div>
          </div>
          <div className="login-preview-bar">
            <span style={{ width: '72%' }} />
          </div>
          <div className="login-preview-foot">
            <span><Icon name="check" size={13} /> 9 confirmados</span>
            <span><Icon name="clock" size={13} /> 3 pendentes</span>
          </div>
        </div>

        <p className="login-quote">
          “Antes de preencher vagas, olhe para as pessoas.”
        </p>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <div className="login-card-head">
            <span className="login-mobile-brand">
              <BrandMark size={38} />
              <strong>Servir</strong>
            </span>
            <h2>Entrar na sua igreja</h2>
            <p>Use qualquer e-mail e senha para explorar a demonstração.</p>
          </div>

          <form
            className="login-form"
            onSubmit={(event) => {
              event.preventDefault();
              enter('master');
            }}
          >
            <label className="field">
              <span className="field-label">E-mail</span>
              <span className="input-with-icon">
                <Icon name="mail" size={17} />
                <input
                  className="input"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="voce@igreja.com"
                />
              </span>
            </label>
            <label className="field">
              <span className="field-label">Senha</span>
              <span className="input-with-icon">
                <Icon name="shield" size={17} />
                <input
                  className="input"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                />
              </span>
            </label>
            <button type="submit" className="btn btn-primary btn-block" disabled={entering}>
              <Icon name="logout" size={17} />
              Entrar
            </button>
          </form>

          <div className="login-divider">
            <span>ou entre com um perfil demo</span>
          </div>

          <div className="profile-options">
            {PROFILES.map((profile) => (
              <button
                key={profile.role}
                type="button"
                className="profile-option"
                onClick={() => enter(profile.role)}
              >
                <span className={`profile-option-icon tone-${profile.role === 'master' ? 'brand' : profile.role === 'leader' ? 'info' : 'success'}`}>
                  <Icon name={profile.icon} size={18} />
                </span>
                <span className="profile-option-copy">
                  <strong>{profile.title}</strong>
                  <small>{profile.name} · {profile.text}</small>
                </span>
                <Icon name="chevronRight" size={16} />
              </button>
            ))}
          </div>

          <p className="login-note">
            <Icon name="smartphone" size={14} />
            Notificações e confirmações também podem acontecer via WhatsApp.
          </p>
        </div>
        <footer className="login-footer">
          <span>© 2026 Servir · demonstração local</span>
          <span>Dados salvos apenas no seu navegador</span>
        </footer>
      </section>
    </div>
  );
}
