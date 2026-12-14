import React, { useState } from 'react';
import type { ChurchSong } from '../types';
import { useApp } from '../store/AppStore';
import {
  compareEvents,
  cx,
  fmtDateShort,
  fmtWeekday,
  todayISO,
} from '../lib/utils';
import { navigate } from '../router';
import { Badge, EmptyState, Modal, SongCover } from '../components/ui';
import { Icon } from '../components/Icons';
import { SongViewer } from '../components/SongViewer';
import { SongEditor } from '../components/SongEditor';

export function SongDetailPage({ songId }: { songId: string }) {
  const { state, deleteSong, addSongToEvent, addSong } = useApp();
  const song = state.songs.find((item) => item.id === songId);
  const [editorOpen, setEditorOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [duplicateOpen, setDuplicateOpen] = useState(false);

  if (!song) {
    return (
      <div className="panel">
        <EmptyState
          icon="music"
          title="Música não encontrada"
          text="Ela pode ter sido removida do repertório."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/musica')}>
              Voltar ao repertório
            </button>
          }
        />
      </div>
    );
  }

  const upcoming = state.events
    .filter((event) => event.date >= todayISO() && event.status !== 'cancelada')
    .sort(compareEvents);

  const usage = upcoming.filter((event) => event.setlist.some((item) => item.songId === song.id));

  return (
    <div className="song-detail">
      <button type="button" className="back-link" onClick={() => navigate('/musica')}>
        <Icon name="chevronLeft" size={16} /> Repertório
      </button>

      <section className="song-detail-hero">
        <SongCover title={song.title} coverUrl={song.cover_url} size={86} />
        <div className="song-detail-copy">
          <div className="song-detail-tags">
            {song.tags.map((tag) => (
              <Badge key={tag} tone="purple">{tag}</Badge>
            ))}
            <Badge tone="neutral">Tom {song.preferred_key}</Badge>
            {song.bpm && <Badge tone="neutral">{song.bpm} BPM</Badge>}
          </div>
          <h1>{song.title}</h1>
          <p>{song.artist}</p>
          <small>
            Tocada {song.times_played} vez(es)
            {song.last_played_at ? ` · última vez em ${fmtDateShort(song.last_played_at)}` : ''}
          </small>
        </div>
        <div className="song-detail-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>
            <Icon name="calendar" size={16} />
            Adicionar a evento
          </button>
          <button type="button" className="btn btn-soft btn-sm" onClick={() => setEditorOpen(true)}>
            <Icon name="edit" size={16} />
            Editar
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDuplicateOpen(true)}>
            <Icon name="copy" size={16} />
            Duplicar
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm danger"
            onClick={() => {
              if (window.confirm(`Remover "${song.title}" do repertório?`)) {
                deleteSong(song.id);
                navigate('/musica');
              }
            }}
          >
            <Icon name="trash" size={16} />
            Remover
          </button>
        </div>
      </section>

      <div className="song-detail-grid">
        <section className="panel song-chart-panel">
          <SongViewer
            songId={song.id}
            title={song.title}
            artist={song.artist}
            songKey={song.preferred_key}
            chordproContent={song.chordpro_content}
            lyricsOnly={song.lyrics_only}
            links={song.links}
          />
          <p className="chart-footnote">
            <Icon name="info" size={14} />
            Use −/+ ou escolha o tom para transpor a cifra. “Apenas letra” é ideal para vocalistas.
          </p>
        </section>

        <aside className="song-detail-side">
          <section className="panel">
            <header className="panel-head compact">
              <div>
                <h2>Links da música</h2>
                <p>Referências para ensaio</p>
              </div>
            </header>
            <div className="song-side-links">
              {song.links.youtube && (
                <a href={song.links.youtube} target="_blank" rel="noreferrer" className="side-link">
                  <span className="side-link-icon tone-danger"><Icon name="play" size={17} /></span>
                  <span><strong>YouTube</strong><small>Abrir referência</small></span>
                  <Icon name="external" size={14} />
                </a>
              )}
              {song.links.spotify && (
                <a href={song.links.spotify} target="_blank" rel="noreferrer" className="side-link">
                  <span className="side-link-icon tone-success"><Icon name="music" size={17} /></span>
                  <span><strong>Spotify</strong><small>Ouvir a música</small></span>
                  <Icon name="external" size={14} />
                </a>
              )}
              {song.links.deezer && (
                <a href={song.links.deezer} target="_blank" rel="noreferrer" className="side-link">
                  <span className="side-link-icon tone-purple"><Icon name="music" size={17} /></span>
                  <span><strong>Deezer</strong><small>Ouvir a música</small></span>
                  <Icon name="external" size={14} />
                </a>
              )}
              {song.links.youtubeMusic && (
                <a href={song.links.youtubeMusic} target="_blank" rel="noreferrer" className="side-link">
                  <span className="side-link-icon tone-danger"><Icon name="play" size={17} /></span>
                  <span><strong>YouTube Music</strong><small>Ouvir a música</small></span>
                  <Icon name="external" size={14} />
                </a>
              )}
              {song.links.appleMusic && (
                <a href={song.links.appleMusic} target="_blank" rel="noreferrer" className="side-link">
                  <span className="side-link-icon tone-info"><Icon name="music" size={17} /></span>
                  <span><strong>Apple Music</strong><small>Ouvir a música</small></span>
                  <Icon name="external" size={14} />
                </a>
              )}
              {song.links.amazonMusic && (
                <a href={song.links.amazonMusic} target="_blank" rel="noreferrer" className="side-link">
                  <span className="side-link-icon tone-warning"><Icon name="music" size={17} /></span>
                  <span><strong>Amazon Music</strong><small>Ouvir a música</small></span>
                  <Icon name="external" size={14} />
                </a>
              )}
              {song.links.lyrics && (
                <a href={song.links.lyrics} target="_blank" rel="noreferrer" className="side-link">
                  <span className="side-link-icon tone-info"><Icon name="book" size={17} /></span>
                  <span><strong>Letra / referência</strong><small>Abrir link</small></span>
                  <Icon name="external" size={14} />
                </a>
              )}
              {song.links.cifra && (
                <a href={song.links.cifra} target="_blank" rel="noreferrer" className="side-link">
                  <span className="side-link-icon tone-warning"><Icon name="book" size={17} /></span>
                  <span><strong>Cifra Club</strong><small>Cifra e tom</small></span>
                  <Icon name="external" size={14} />
                </a>
              )}
              {!song.links.cifra && !song.links.youtube && !song.links.spotify && !song.links.deezer && !song.links.lyrics && !song.links.youtubeMusic && !song.links.appleMusic && !song.links.amazonMusic && (
                <p className="muted-text small">Nenhum link cadastrado. Edite a música para adicionar.</p>
              )}
            </div>
          </section>

          <section className="panel">
            <header className="panel-head compact">
              <div>
                <h2>Próximos setlists</h2>
                <p>Onde esta música já está</p>
              </div>
              <Badge tone="neutral">{usage.length}</Badge>
            </header>
            {usage.length === 0 ? (
              <p className="muted-text small">Ainda não está em nenhum setlist futuro.</p>
            ) : (
              <div className="usage-list">
                {usage.map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    className="usage-row"
                    onClick={() => navigate(`/escalas/${event.id}`)}
                  >
                    <span className="usage-date">
                      <strong>{event.date.slice(8, 10)}</strong>
                      <small>{fmtDateShort(event.date).split(' ')[1]}</small>
                    </span>
                    <span>
                      <strong>{event.title}</strong>
                      <small>{fmtWeekday(event.date)} · {event.startTime}</small>
                    </span>
                    <Icon name="chevronRight" size={15} />
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="panel song-tip">
            <span className="panel-icon tone-warning"><Icon name="sparkles" size={18} /></span>
            <strong>Dica de ensaio</strong>
            <p>
              Abra a cifra no modo “Cifra + letra”, ajuste o tom para a voz do vocalista e envie o
              link do evento para a equipe.
            </p>
          </section>
        </aside>
      </div>

      <SongEditor
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        song={song}
        onSaved={() => setEditorOpen(false)}
      />

      <AddToEventModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        song={song}
        events={upcoming}
        onAdd={(eventId) => addSongToEvent(eventId, song.id)}
        onNavigate={(eventId) => {
          setAddOpen(false);
          navigate(`/escalas/${eventId}`);
        }}
      />

      <Modal
        open={duplicateOpen}
        onClose={() => setDuplicateOpen(false)}
        title="Duplicar música"
        subtitle="Cria uma cópia editável no repertório."
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setDuplicateOpen(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                const id = addSong({
                  title: `${song.title} (cópia)`,
                  artist: song.artist,
                  preferred_key: song.preferred_key,
                  chordpro_content: song.chordpro_content,
                  lyrics_only: song.lyrics_only,
                  links: song.links,
                  tags: song.tags,
                  bpm: song.bpm,
                });
                setDuplicateOpen(false);
                navigate(`/musica/${id}`);
              }}
            >
              <Icon name="copy" size={16} /> Duplicar
            </button>
          </>
        }
      >
        <p className="muted-text">
          A cópia mantém cifra, tom, tags e links. Útil para versões diferentes da mesma música.
        </p>
      </Modal>
    </div>
  );
}

function AddToEventModal({
  open,
  onClose,
  song,
  events,
  onAdd,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  song: ChurchSong;
  events: Array<import('../types').ChurchEvent>;
  onAdd: (eventId: string) => void;
  onNavigate: (eventId: string) => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Adicionar “${song.title}”`}
      subtitle="Escolha um ou mais eventos. A música entra no setlist com a cifra atual."
      footer={
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Fechar
        </button>
      }
    >
      {events.length === 0 ? (
        <EmptyState icon="calendar" title="Nenhum evento futuro" text="Crie uma escala para montar o setlist." />
      ) : (
        <div className="event-picker-list">
          {events.map((event) => {
            const already = event.setlist.some((item) => item.songId === song.id);
            return (
              <div key={event.id} className={cx('event-picker-row', already && 'is-added')}>
                <span className="usage-date">
                  <strong>{event.date.slice(8, 10)}</strong>
                  <small>{fmtDateShort(event.date).split(' ')[1]}</small>
                </span>
                <span className="event-picker-info">
                  <strong>{event.title}</strong>
                  <small>{fmtWeekday(event.date)} · {event.startTime} · {event.location}</small>
                </span>
                {already ? (
                  <Badge tone="success" dot>no setlist</Badge>
                ) : (
                  <button type="button" className="btn btn-soft btn-xs" onClick={() => onAdd(event.id)}>
                    <Icon name="plus" size={14} /> Adicionar
                  </button>
                )}
                <button type="button" className="icon-btn" onClick={() => onNavigate(event.id)} title="Abrir evento">
                  <Icon name="chevronRight" size={16} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
