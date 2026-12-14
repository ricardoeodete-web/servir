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
    title: 'Voluntário',
    name: 'Mariana Souza',
    text: 'Confirma escala, check-in e disponibilidade.',
  },
];

export function LoginPage() {
  const { login, toast, cloud } = useApp();
  const [mode, setMode] = useState<'entrar' | 'criar' | 'recuperar'>('entrar');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; kind: 'error' | 'ok' } | null>(null);
  const [email, setEmail] = useState(cloud.enabled ? '' : 'daniel@servir.app');
  const [password, setPassword] = useState(cloud.enabled ? '' : 'servir123');
  const [entering, setEntering] = useState(false);

  const enter = (role: 'master' | 'leader' | 'volunteer') => {
    setEntering(true);
    login(role);
    toast('Bem-vindo(a) ao Servir Voluntários!');
    navigate('/inicio');
  };

  const submitCloud = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    setBusy(true);
    try {
      if (mode === 'entrar') {
        await cloud.signIn(email, password);
        toast('Bem-vindo(a) ao Servir Voluntários!');
        navigate('/inicio');
      } else if (mode === 'criar') {
        if (!name.trim()) throw new Error('Informe seu nome.');
        const result = await cloud.signUp(name, email, password);
        if (result === 'confirm') {
          setMode('entrar');
          setMessage({ kind: 'ok', text: 'Cadastro criado! Abra o link que enviamos ao seu e-mail e depois entre aqui.' });
        } else {
          toast('Conta criada. Bem-vindo(a) ao Servir Voluntários!');
          navigate('/inicio');
        }
      } else {
        await cloud.recover(email);
        setMode('entrar');
        setMessage({ kind: 'ok', text: 'Se o e-mail existir, enviamos um link para criar uma nova senha.' });
      }
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Não foi possível concluir.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <section className="login-brand">
        <div className="login-brand-top">
          <span className="brand brand-inverse">
            <BrandMark size={42} />
            <span className="brand-copy">
              <strong>Servir Voluntários</strong>
              <small>Igreja Amor e Fé</small>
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
              <strong>Servir Voluntários</strong>
            </span>
            <h2>{cloud.enabled ? (mode === 'criar' ? 'Criar sua conta' : mode === 'recuperar' ? 'Recuperar senha' : 'Entrar na sua igreja') : 'Entrar na sua igreja'}</h2>
            <p>
              {cloud.enabled
                ? mode === 'criar'
                  ? 'O primeiro cadastro vira Administrador Master. Os demais entram como voluntários.'
                  : 'Use o e-mail e a senha do seu cadastro.'
                : 'Use qualquer e-mail e senha para explorar a demonstração.'}
            </p>
          </div>

          {cloud.enabled ? (
            cloud.status === 'loading' ? (
              <p className="login-note" style={{ justifyContent: 'center', padding: '24px 0' }}>Entrando…</p>
            ) : (
              <form className="login-form" onSubmit={submitCloud}>
                {message && (
                  <p
                    role="alert"
                    className="login-note"
                    style={{ color: message.kind === 'error' ? 'var(--danger, #c0392b)' : 'var(--success, #1e8e5a)' }}
                  >
                    {message.text}
                  </p>
                )}
                {mode === 'criar' && (
                  <label className="field">
                    <span className="field-label">Nome completo</span>
                    <input
                      className="input"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Seu nome"
                      autoComplete="name"
                    />
                  </label>
                )}
                <label className="field">
                  <span className="field-label">E-mail</span>
                  <span className="input-with-icon">
                    <Icon name="mail" size={17} />
                    <input
                      className="input"
                      type="email"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="voce@igreja.com"
                      autoComplete="email"
                    />
                  </span>
                </label>
                {mode !== 'recuperar' && (
                  <label className="field">
                    <span className="field-label">Senha</span>
                    <span className="input-with-icon">
                      <Icon name="shield" size={17} />
                      <input
                        className="input"
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="mínimo de 6 caracteres"
                        autoComplete={mode === 'criar' ? 'new-password' : 'current-password'}
                      />
                    </span>
                  </label>
                )}
                <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
                  {busy ? 'Aguarde…' : mode === 'criar' ? 'Criar conta' : mode === 'recuperar' ? 'Enviar link' : 'Entrar'}
                </button>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  {mode === 'entrar' ? (
                    <>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setMode('criar'); setMessage(null); }}>
                        Criar conta
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setMode('recuperar'); setMessage(null); }}>
                        Esqueci a senha
                      </button>
                    </>
                  ) : (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setMode('entrar'); setMessage(null); }}>
                      Voltar para entrar
                    </button>
                  )}
                </div>
              </form>
            )
          ) : (
          <>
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
          </>
          )}

          <p className="login-note">
            <Icon name="smartphone" size={14} />
            Notificações e confirmações também podem acontecer via WhatsApp.
          </p>
        </div>
        <footer className="login-footer">
          <span>{cloud.enabled ? '© 2026 Servir Voluntários' : '© 2026 Servir Voluntários · demonstração local'}</span>
          <span>{cloud.enabled ? 'Dados salvos com segurança na nuvem' : 'Dados salvos apenas no seu navegador'}</span>
        </footer>
      </section>
    </div>
  );
}
