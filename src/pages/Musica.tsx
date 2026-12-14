import React, { useMemo, useState } from 'react';
import { useApp } from '../store/AppStore';
import { navigate } from '../router';
import { fmtDateShort } from '../lib/utils';
import { Badge, EmptyState, PageHead, SongCover, Tabs } from '../components/ui';
import { Icon } from '../components/Icons';
import { SongEditor } from '../components/SongEditor';
import { WebSearchModal } from '../components/WebSearchModal';

export function MusicaPage() {
  const { state } = useApp();
  const [tab, setTab] = useState<'biblioteca' | 'mais-tocadas'>('biblioteca');
  const [search, setSearch] = useState('');
  const [tag, setTag] = useState('all');
  const [editorOpen, setEditorOpen] = useState(false);
  const [webOpen, setWebOpen] = useState(false);

  const tags = useMemo(
    () => Array.from(new Set(state.songs.flatMap((song) => song.tags))).sort(),
    [state.songs],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return state.songs
      .filter(
        (song) =>
          (tag === 'all' || song.tags.includes(tag)) &&
          (!term ||
            `${song.title} ${song.artist} ${song.tags.join(' ')}`.toLowerCase().includes(term)),
      )
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [search, state.songs, tag]);

  const mostPlayed = useMemo(
    () => [...state.songs].sort((a, b) => b.times_played - a.times_played),
    [state.songs],
  );

  const maxPlayed = Math.max(1, ...mostPlayed.map((song) => song.times_played));

  return (
    <div className="musica-page">
      <PageHead
        eyebrow="Música e adoração"
        title="Repertório"
        subtitle="Biblioteca de músicas da igreja com cifras, transposição de tom, tags e exportação para projeção."
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setWebOpen(true)}>
              <Icon name="globe" size={17} />
              Buscar na web
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setEditorOpen(true)}>
              <Icon name="plus" size={17} />
              Nova música
            </button>
          </>
        }
      />

      <div className="music-overview">
        <div className="music-stat">
          <span className="quick-icon tone-brand"><Icon name="music" size={20} /></span>
          <div>
            <strong>{state.songs.length}</strong>
            <small>músicas no repertório</small>
          </div>
        </div>
        <div className="music-stat">
          <span className="quick-icon tone-info"><Icon name="tag" size={20} /></span>
          <div>
            <strong>{tags.length}</strong>
            <small>tags para filtrar</small>
          </div>
        </div>
        <div className="music-stat">
          <span className="quick-icon tone-success"><Icon name="calendar" size={20} /></span>
          <div>
            <strong>{state.events.reduce((total, event) => total + event.setlist.length, 0)}</strong>
            <small>músicas em setlists</small>
          </div>
        </div>
        {mostPlayed[0] && (
          <div className="music-highlight">
            <span className="toolbar-label">Mais tocada</span>
            <strong>{mostPlayed[0].title}</strong>
            <small>{mostPlayed[0].times_played} vezes · {mostPlayed[0].artist}</small>
          </div>
        )}
      </div>

      <div className="filter-bar music-filter-bar">
        <Tabs
          pill
          value={tab}
          onChange={(value) => setTab(value as 'biblioteca' | 'mais-tocadas')}
          tabs={[
            { id: 'biblioteca', label: 'Biblioteca', count: state.songs.length },
            { id: 'mais-tocadas', label: 'Mais tocadas' },
          ]}
        />
        <div className="filter-controls">
          <span className="filter-search">
            <Icon name="search" size={16} />
            <input
              className="input input-sm"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por música, artista ou tag..."
            />
          </span>
        </div>
      </div>

      {tab === 'biblioteca' ? (
        <>
          <div className="chip-row tag-filter">
            <button
              type="button"
              className={`chip ${tag === 'all' ? 'is-active' : ''}`}
              onClick={() => setTag('all')}
            >
              Todas
            </button>
            {tags.map((item) => (
              <button
                key={item}
                type="button"
                className={`chip ${tag === item ? 'is-active' : ''}`}
                onClick={() => setTag(item)}
              >
                {item}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="panel">
              <EmptyState
                icon="music"
                title="Nenhuma música encontrada"
                text="Ajuste a busca ou adicione uma nova música ao repertório."
                action={
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditorOpen(true)}>
                    <Icon name="plus" size={16} /> Nova música
                  </button>
                }
              />
            </div>
          ) : (
            <div className="song-grid">
              {filtered.map((song) => (
                <button
                  key={song.id}
                  type="button"
                  className="song-card"
                  onClick={() => navigate(`/musica/${song.id}`)}
                >
                  <div className="song-card-top">
                    <SongCover title={song.title} coverUrl={song.cover_url} size={54} />
                    <span className="key-badge" title="Tom original">{song.preferred_key}</span>
                  </div>
                  <div className="song-card-copy">
                    <strong>{song.title}</strong>
                    <small>{song.artist}</small>
                  </div>
                  <div className="song-card-tags">
                    {song.tags.slice(0, 3).map((item) => (
                      <span key={item} className="mini-tag">{item}</span>
                    ))}
                  </div>
                  <div className="song-card-foot">
                    <span><Icon name="play" size={13} /> {song.times_played}x</span>
                    <span>
                      {song.last_played_at ? `última ${fmtDateShort(song.last_played_at)}` : 'nunca tocada'}
                    </span>
                    <Icon name="chevronRight" size={15} />
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="panel panel-inset">
          <div className="section-mini-head">
            <strong>Músicas mais tocadas</strong>
            <Badge tone="purple">contador histórico</Badge>
          </div>
          <div className="top-songs">
            {mostPlayed.map((song, index) => (
              <button
                key={song.id}
                type="button"
                className="top-song-row"
                onClick={() => navigate(`/musica/${song.id}`)}
              >
                <span className="top-song-rank">{String(index + 1).padStart(2, '0')}</span>
                <SongCover title={song.title} coverUrl={song.cover_url} size={42} />
                <span className="top-song-info">
                  <strong>{song.title}</strong>
                  <small>
                    {song.artist} · {song.tags.join(' · ') || 'sem tags'}
                  </small>
                  <span className="top-song-bar">
                    <span style={{ width: `${Math.round((song.times_played / maxPlayed) * 100)}%` }} />
                  </span>
                </span>
                <span className="key-badge">{song.preferred_key}</span>
                <span className="top-song-count">{song.times_played}x</span>
                <Icon name="chevronRight" size={16} />
              </button>
            ))}
          </div>
        </div>
      )}

      <SongEditor open={editorOpen} onClose={() => setEditorOpen(false)} />
      <WebSearchModal
        open={webOpen}
        onClose={() => setWebOpen(false)}
        onSavedSong={(id) => navigate(`/musica/${id}`)}
      />
    </div>
  );
}
