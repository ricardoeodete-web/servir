import React, { useMemo, useState } from 'react';
import { useApp } from '../store/AppStore';
import { navigate, useRoute } from '../router';
import { deptSettings } from '../lib/org';
import { Avatar, Badge } from './ui';
import { BrandMark, Icon } from './Icons';
import {
  compareEvents,
  cx,
  daysUntilBirthday,
  fmtDate,
  fmtWeekday,
  relativeDay,
  todayISO,
} from '../lib/utils';

const NAV = [
  { path: '/inicio', label: 'Início', icon: 'home' },
  { path: '/escalas', label: 'Escalas', icon: 'calendar' },
  { path: '/pessoas', label: 'Pessoas', icon: 'users' },
  { path: '/musica', label: 'Música', icon: 'music' },
  { path: '/lembretes', label: 'Lembretes', icon: 'bell' },
];

const TITLES: Record<string, string> = {
  '/inicio': 'Início',
  '/escalas': 'Escalas',
  '/pessoas': 'Pessoas',
  '/meu-cadastro': 'Meu cadastro',
  '/musica': 'Música',
  '/organizacao': 'Organização',
  '/notificacoes': 'Notificações',
  '/lembretes': 'Lembretes',
  '/configuracoes': 'Configurações',
};

export function Layout({ children }: { children: React.ReactNode }) {
  const { state, toasts, dismissToast, logout, resetDemo, login, setEventStatus, cloud } = useApp();
  const isVolunteerUser = state.user?.role === 'volunteer';
  const navItems = isVolunteerUser
    ? [
        { path: '/inicio', label: 'Início', icon: 'home' },
        { path: '/escalas', label: 'Escalas', icon: 'calendar' },
        { path: '/meu-cadastro', label: 'Meu cadastro', icon: 'users' },
      ]
    : NAV;
  const route = useRoute();
  const [profileOpen, setProfileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);

  const title =
    Object.entries(TITLES).find(([path]) => route === path || route.startsWith(`${path}/`))?.[1] ??
    'Servir Voluntários';

  const today = todayISO();
  const pendingSwaps = useMemo(
    () =>
      state.events.flatMap((event) =>
        event.swaps
          .filter((swap) => swap.status === 'pendente')
          .map((swap) => ({ event, swap })),
      ),
    [state.events],
  );

  const upcoming = useMemo(
    () =>
      state.events
        .filter((event) => event.date >= today && event.status !== 'cancelada')
        .sort(compareEvents),
    [state.events, today],
  );

  const unconfirmed = useMemo(
    () =>
      upcoming.reduce(
        (total, event) =>
          total + event.assignments.filter((assignment) => assignment.status === 'pendente').length,
        0,
      ),
    [upcoming],
  );

  const birthdays = useMemo(
    () => state.volunteers.filter((volunteer) => daysUntilBirthday(volunteer.birthday) <= 7),
    [state.volunteers],
  );

  const unreadLog = state.notifications.filter((n) => !n.read).length;
  const notificationCount =
    pendingSwaps.length + (unconfirmed > 0 ? 1 : 0) + (birthdays.length > 0 ? 1 : 0) + unreadLog;
  const nextEvent = upcoming[0];

  const handleLogout = () => {
    setProfileOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <aside className="sidebar no-print">
        <button type="button" className="brand" onClick={() => navigate('/inicio')}>
          <BrandMark />
          <span className="brand-copy">
            <strong>Servir Voluntários</strong>
            <small>{state.settings.orgName}</small>
          </span>
        </button>

        <nav className="side-nav">
          <span className="nav-label">Principal</span>
          {navItems.map((item) => {
            const active = route === item.path || route.startsWith(`${item.path}/`);
            return (
              <button
                key={item.path}
                type="button"
                className={cx('nav-item', active && 'is-active')}
                onClick={() => navigate(item.path)}
              >
                <Icon name={item.icon} size={20} />
                <span>{item.label}</span>
                {item.path === '/escalas' && pendingSwaps.length > 0 && (
                  <span className="nav-badge">{pendingSwaps.length}</span>
                )}
              </button>
            );
          })}
          <span className="nav-label">Gestão</span>
          {state.user?.role !== 'volunteer' && (
            <button
              type="button"
              className={cx('nav-item', route.startsWith('/organizacao') && 'is-active')}
              onClick={() => navigate('/organizacao')}
            >
              <Icon name="sitemap" size={20} />
              <span>Organização</span>
            </button>
          )}
          <button
            type="button"
            className={cx('nav-item', route.startsWith('/configuracoes') && 'is-active')}
            onClick={() => navigate('/configuracoes')}
          >
            <Icon name="settings" size={20} />
            <span>Configurações</span>
          </button>
        </nav>

        <div className="sidebar-card">
          <span className="sidebar-card-icon">
            <Icon name="sparkles" size={18} />
          </span>
          <strong>Cuidar de quem serve</strong>
          <p>Antes de preencher vagas, olhe para as pessoas. O termômetro emocional está em Pessoas.</p>
          <button type="button" className="btn btn-soft btn-xs" onClick={() => navigate('/pessoas?tab=cuidado')}>
            Abrir cuidado
          </button>
        </div>

        <div className="sidebar-foot">
          <button type="button" className="profile-mini" onClick={() => setProfileOpen((v) => !v)}>
            <Avatar name={state.user?.name ?? 'Servir'} size={36} />
            <span>
              <strong>{state.user?.name}</strong>
              <small>{state.user?.title}</small>
            </span>
            <Icon name="chevronDown" size={16} />
          </button>
          <div className="sidebar-actions">
            {!cloud.enabled && (
              <button type="button" className="link-btn" onClick={() => resetDemo()}>
                Restaurar demo
              </button>
            )}
            <button type="button" className="link-btn" onClick={handleLogout}>
              Sair
            </button>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar no-print">
          <button type="button" className="topbar-brand" onClick={() => navigate('/inicio')}>
            <BrandMark size={32} />
            <strong>Servir Voluntários</strong>
          </button>

          <div className="topbar-title">
            <span>{title}</span>
            <small>
              {fmtWeekday(today)}, {fmtDate(today)}
            </small>
          </div>

          <div className="topbar-actions">
            {nextEvent && (
              <button type="button" className="topbar-next" onClick={() => navigate(`/escalas/${nextEvent.id}`)}>
                <span className="status-dot" />
                <span>
                  <strong>{nextEvent.title}</strong>
                  <small>
                    {relativeDay(nextEvent.date) || fmtDate(nextEvent.date)} · {nextEvent.startTime}
                  </small>
                </span>
              </button>
            )}

            <div className="popover-wrap">
              <button
                type="button"
                className="icon-btn"
                aria-label="Notificações"
                onClick={() => setBellOpen((v) => !v)}
              >
                <Icon name="bell" size={20} />
                {notificationCount > 0 && <span className="icon-btn-badge">{notificationCount}</span>}
              </button>
              {bellOpen && (
                <>
                  <div className="popover-scrim" onClick={() => setBellOpen(false)} />
                  <div className="popover notification-popover">
                    <div className="popover-head">
                      <strong>Para acompanhar</strong>
                      <Badge tone="brand">{notificationCount}</Badge>
                    </div>
                    {pendingSwaps.length > 0 && (
                      <button
                        type="button"
                        className="notification-item"
                        onClick={() => {
                          setBellOpen(false);
                          navigate('/escalas');
                        }}
                      >
                        <span className="notification-icon tone-warning">
                          <Icon name="refresh" size={17} />
                        </span>
                        <span>
                          <strong>{pendingSwaps.length} troca(s) aguardando você</strong>
                          <small>Solicitações de voluntários em escalas futuras</small>
                        </span>
                      </button>
                    )}
                    {unconfirmed > 0 && (
                      <button
                        type="button"
                        className="notification-item"
                        onClick={() => {
                          setBellOpen(false);
                          navigate('/escalas');
                        }}
                      >
                        <span className="notification-icon tone-info">
                          <Icon name="clock" size={17} />
                        </span>
                        <span>
                          <strong>{unconfirmed} confirmação(ões) pendentes</strong>
                          <small>Voluntários ainda não confirmaram presença</small>
                        </span>
                      </button>
                    )}
                    {birthdays.map((volunteer) => (
                      <button
                        key={volunteer.id}
                        type="button"
                        className="notification-item"
                        onClick={() => {
                          setBellOpen(false);
                          navigate(isVolunteerUser ? '/inicio' : '/pessoas?tab=aniversariantes');
                        }}
                      >
                        <span className="notification-icon tone-success">
                          <Icon name="heart" size={17} />
                        </span>
                        <span>
                          <strong>Aniversário de {volunteer.name.split(' ')[0]}</strong>
                          <small>
                            {daysUntilBirthday(volunteer.birthday) === 0
                              ? 'É hoje! Envie uma mensagem.'
                              : `Em ${daysUntilBirthday(volunteer.birthday)} dias`}
                          </small>
                        </span>
                      </button>
                    ))}
                    {notificationCount === 0 && <p className="popover-empty">Tudo em dia. 🙂</p>}
                    <button
                      type="button"
                      className="notification-all"
                      onClick={() => {
                        setBellOpen(false);
                        navigate('/notificacoes');
                      }}
                    >
                      Ver todas as notificações{unreadLog > 0 ? ` (${unreadLog} não lida${unreadLog === 1 ? '' : 's'})` : ''}
                    </button>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              className="icon-btn settings-shortcut"
              aria-label="Configurações"
              onClick={() => navigate('/configuracoes')}
            >
              <Icon name="settings" size={20} />
            </button>

            <div className="popover-wrap">
              <button
                type="button"
                className="profile-chip"
                onClick={() => setProfileOpen((v) => !v)}
                aria-label="Perfil"
              >
                <Avatar name={state.user?.name ?? 'Servir'} size={34} />
                <span className="profile-chip-copy">
                  <strong>{state.user?.name?.split(' ')[0]}</strong>
                  <small>{state.user?.role === 'master' ? 'Master' : state.user?.role === 'leader' ? 'Líder' : 'Voluntário'}</small>
                </span>
                <Icon name="chevronDown" size={15} />
              </button>
              {profileOpen && (
                <>
                  <div className="popover-scrim" onClick={() => setProfileOpen(false)} />
                  <div className="popover profile-popover">
                    {cloud.enabled && (
                      <div className="popover-head">
                        <strong>{state.user?.name}</strong>
                        <small style={{ display: 'block', color: 'var(--muted)' }}>{state.user?.email}</small>
                        <small style={{ display: 'block', color: 'var(--muted)' }}>{state.user?.title}</small>
                      </div>
                    )}
                    {!cloud.enabled && (
                      <>
                    <div className="popover-head">
                      <strong>Perfil de demonstração</strong>
                    </div>
                    <button
                      type="button"
                      className={cx('menu-item', state.user?.role === 'master' && 'is-active')}
                      onClick={() => {
                        login('master');
                        setProfileOpen(false);
                      }}
                    >
                      <Icon name="shield" size={17} /> Administrador Master
                      {state.user?.role === 'master' && <Icon name="check" size={15} />}
                    </button>
                    <button
                      type="button"
                      className={cx('menu-item', state.user?.role === 'leader' && 'is-active')}
                      onClick={() => {
                        login('leader');
                        setProfileOpen(false);
                      }}
                    >
                      <Icon name="users" size={17} /> Líder de Louvor
                      {state.user?.role === 'leader' && <Icon name="check" size={15} />}
                    </button>
                    <button
                      type="button"
                      className={cx('menu-item', state.user?.role === 'volunteer' && 'is-active')}
                      onClick={() => {
                        login('volunteer');
                        setProfileOpen(false);
                      }}
                    >
                      <Icon name="heart" size={17} /> Voluntário
                      {state.user?.role === 'volunteer' && <Icon name="check" size={15} />}
                    </button>
                      </>
                    )}
                    <button type="button" className="menu-item danger" onClick={handleLogout}>
                      <Icon name="logout" size={17} /> Sair da conta
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="page">{children}</main>
      </div>

      <nav className="bottom-nav no-print">
        {navItems.map((item) => {
          const active = route === item.path || route.startsWith(`${item.path}/`);
          return (
            <button
              key={item.path}
              type="button"
              className={cx('bottom-nav-item', active && 'is-active')}
              onClick={() => navigate(item.path)}
            >
              <span className="bottom-nav-icon">
                <Icon name={item.icon} size={21} />
                {item.path === '/escalas' && pendingSwaps.length > 0 && <span className="bottom-dot" />}
              </span>
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="toast-stack" aria-live="polite">
        {toasts.map((toastMessage) => (
          <div key={toastMessage.id} className={cx('toast', `toast-${toastMessage.type}`)}>
            <span className="toast-icon">
              <Icon
                name={toastMessage.type === 'success' ? 'check' : toastMessage.type === 'error' ? 'alert' : 'info'}
                size={17}
              />
            </span>
            <span>{toastMessage.text}</span>
            <button type="button" className="toast-close" onClick={() => dismissToast(toastMessage.id)} aria-label="Fechar">
              <Icon name="x" size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
