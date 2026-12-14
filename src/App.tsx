import React, { useEffect } from 'react';
import { useRoute, navigate } from './router';
import { useApp } from './store/AppStore';
import { Layout } from './components/Layout';
import { EmptyState } from './components/ui';
import { Icon } from './components/Icons';
import { LoginPage } from './pages/Login';
import { HomePage } from './pages/Home';
import { EscalasPage } from './pages/Escalas';
import { EventDetailPage } from './pages/EventDetail';
import { PessoasPage } from './pages/Pessoas';
import { MusicaPage } from './pages/Musica';
import { SongDetailPage } from './pages/SongDetail';
import { ConfiguracoesPage } from './pages/Configuracoes';
import { OrganizacaoPage } from './pages/Organizacao';
import { MeuCadastroPage } from './pages/Pessoas';
import { LembretesPage } from './pages/Lembretes';
import { NotificacoesPage } from './pages/Notificacoes';

export function App() {
  const { state } = useApp();
  const route = useRoute();
  const path = route.split('?')[0] || '/inicio';
  const user = state.user;

  useEffect(() => {
    if (!user && path !== '/login') navigate('/login');
    if (user && path === '/login') navigate('/inicio');
  }, [user, path]);

  const blockedForVolunteer =
    user?.role === 'volunteer' &&
    (path === '/musica' || path.startsWith('/musica/') || path === '/organizacao' || path === '/lembretes');
  useEffect(() => {
    if (blockedForVolunteer) navigate('/inicio');
  }, [blockedForVolunteer]);

  if (!user) {
    return <LoginPage />;
  }
  if (blockedForVolunteer) return null;

  let page: React.ReactNode;

  if (path === '/inicio' || path === '/login' || path === '/') {
    page = <HomePage />;
  } else if (path === '/escalas') {
    page = <EscalasPage />;
  } else if (path.startsWith('/escalas/')) {
    page = <EventDetailPage eventId={decodeURIComponent(path.slice('/escalas/'.length))} />;
  } else if (path === '/pessoas') {
    page = <PessoasPage />;
  } else if (path === '/musica') {
    page = <MusicaPage />;
  } else if (path.startsWith('/musica/')) {
    page = <SongDetailPage songId={decodeURIComponent(path.slice('/musica/'.length))} />;
  } else if (path === '/meu-cadastro') {
    page = <MeuCadastroPage />;
  } else if (path === '/notificacoes') {
    page = <NotificacoesPage />;
  } else if (path === '/lembretes') {
    page = <LembretesPage />;
  } else if (path === '/organizacao') {
    page = <OrganizacaoPage />;
  } else if (path === '/configuracoes') {
    page = <ConfiguracoesPage />;
  } else {
    page = (
      <div className="panel">
        <EmptyState
          icon="globe"
          title="Página não encontrada"
          text="O endereço acessado não existe no Servir. Volte para o início para continuar."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/inicio')}>
              <Icon name="home" size={16} /> Ir para o início
            </button>
          }
        />
      </div>
    );
  }

  return <Layout>{page}</Layout>;
}
