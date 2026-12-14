import React, { useMemo, useState } from 'react';
import type { ChurchEvent, SetlistItem } from '../../types';
import { useApp } from '../../store/AppStore';
import {
  downloadProjectionTxt,
  exportToProjectionTxt,
  safeFilename,
} from '../../lib/projectionExporter';
import { cx } from '../../lib/utils';
import { Badge, Modal, SongCover } from '../ui';
import { Icon } from '../Icons';
import { SongViewer } from '../SongViewer';
import { WebSearchModal } from '../WebSearchModal';
import { SongEditor } from '../SongEditor';

export function SetlistTab({ event, canManage }: { event: ChurchEvent; canManage: boolean }) {
  const {
    state,
    addSongToEvent,
    removeSetlistItem,
    moveSetlistItem,
    toast,
  } = useApp();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [webOpen, setWebOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [viewing, setViewing] = useState<SetlistItem | null>(null);

  const availableSongs = useMemo(() => {
    const term = search.trim().toLowerCase();
    return state.songs.filter(
      (song) =>
        !event.setlist.some((item) => item.songId === song.id) &&
        (!term || `${song.title} ${song.artist} ${song.tags.join(' ')}`.toLowerCase().includes(term)),
    );
  }, [event.setlist, search, state.songs]);

  const exportProjection = () => {
    if (!event.setlist.length) {
      toast('Adicione músicas ao setlist antes de exportar.', 'error');
      return;
    }
    const text = exportToProjectionTxt(event.setlist);
    if (!text.trim()) {
      toast('As músicas do setlist ainda não têm letra.', 'error');
      return;
    }
    downloadProjectionTxt(`${safeFilename(event.title)}-${event.date}-projecao.txt`, text);
    toast('Arquivo de projeção gerado (Holyrics / ProPresenter).');
  };

  return (
    <div className="tab-panel">
      <div className="tab-panel-head">
        <div>
          <h2>Setlist do evento</h2>
          <p>Cada linha em branco na exportação vira um slide na projeção.</p>
        </div>
        <div className="tab-panel-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={exportProjection}>
            <Icon name="download" size={16} />
            Exportar projeção
          </button>
          {canManage && (
            <>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setWebOpen(true)}>
                <Icon name="globe" size={16} />
                Buscar na web
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setPickerOpen(true)}>
                <Icon name="plus" size={16} />
                Adicionar música
              </button>
            </>
          )}
        </div>
      </div>

      {event.setlist.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon"><Icon name="music" size={24} /></span>
          <strong>Setlist vazio</strong>
          <p>Adicione músicas do repertório da igreja ou busque na web.</p>
          {canManage && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setPickerOpen(true)}>
              <Icon name="plus" size={16} /> Montar setlist
            </button>
          )}
        </div>
      ) : (
        <div className="setlist">
          {event.setlist.map((item, index) => (
            <div key={item.id} className="setlist-row">
              <span className="setlist-order">{String(index + 1).padStart(2, '0')}</span>
              <SongCover title={item.title} coverUrl={item.cover_url} size={46} />
              <button type="button" className="setlist-info" onClick={() => setViewing(item)}>
                <strong>{item.title}</strong>
                <small>{item.artist}</small>
                {item.tags.length > 0 && (
                  <span className="tag-row">
                    {item.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="mini-tag">{tag}</span>
                    ))}
                  </span>
                )}
              </button>
              <span className="key-badge" title="Tom">{item.key}</span>
              <span className="setlist-links">
                {item.links.youtube && (
                  <a href={item.links.youtube} target="_blank" rel="noreferrer" className="icon-btn" title="YouTube">
                    <Icon name="play" size={15} />
                  </a>
                )}
                {item.links.spotify && (
                  <a href={item.links.spotify} target="_blank" rel="noreferrer" className="icon-btn" title="Spotify">
                    <Icon name="music" size={15} />
                  </a>
                )}
                {item.links.cifra && (
                  <a href={item.links.cifra} target="_blank" rel="noreferrer" className="icon-btn" title="Cifra Club">
                    <Icon name="book" size={15} />
                  </a>
                )}
                <button type="button" className="icon-btn" onClick={() => setViewing(item)} title="Abrir cifra">
                  <Icon name="book" size={15} />
                </button>
              </span>
              {canManage && (
                <span className="setlist-controls">
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => moveSetlistItem(event.id, item.id, -1)}
                    disabled={index === 0}
                    aria-label="Mover para cima"
                  >
                    <Icon name="arrowUp" size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => moveSetlistItem(event.id, item.id, 1)}
                    disabled={index === event.setlist.length - 1}
                    aria-label="Mover para baixo"
                  >
                    <Icon name="arrowDown" size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => removeSetlistItem(event.id, item.id)}
                    aria-label="Remover música"
                  >
                    <Icon name="x" size={15} />
                  </button>
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="inline-info">
        <Icon name="info" size={16} />
        <span>
          O setlist é a seleção deste evento. A biblioteca completa fica em <strong>Música</strong>,
          com cifras, transposição e tags.
        </span>
      </div>

      <Modal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Adicionar do repertório"
        subtitle="Escolha músicas da biblioteca da igreja. Elas mantêm a cifra e os links."
        wide
        footer={
          <button type="button" className="btn btn-ghost" onClick={() => setPickerOpen(false)}>
            Fechar
          </button>
        }
      >
        <div className="picker-search">
          <Icon name="search" size={17} />
          <input
            className="input"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por título, artista ou tag..."
            autoFocus
          />
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => {
              setPickerOpen(false);
              setWebOpen(true);
            }}
          >
            <Icon name="globe" size={15} /> Buscar na web
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setPickerOpen(false);
              setEditorOpen(true);
            }}
          >
            <Icon name="plus" size={15} /> Nova
          </button>
        </div>

        <div className="picker-list">
          {availableSongs.length === 0 && (
            <p className="muted-text">Todas as músicas encontradas já estão no setlist.</p>
          )}
          {availableSongs.map((song) => (
            <div key={song.id} className="result-row">
              <SongCover title={song.title} coverUrl={song.cover_url} size={44} />
              <div className="result-info">
                <strong>{song.title}</strong>
                <small>{song.artist}</small>
              </div>
              <span className="key-badge">{song.preferred_key}</span>
              {song.tags.slice(0, 2).map((tag) => (
                <Badge key={tag} tone="neutral">{tag}</Badge>
              ))}
              <button
                type="button"
                className="btn btn-primary btn-xs"
                onClick={() => addSongToEvent(event.id, song.id)}
              >
                <Icon name="plus" size={14} /> Adicionar
              </button>
            </div>
          ))}
        </div>
      </Modal>

      <WebSearchModal open={webOpen} onClose={() => setWebOpen(false)} eventId={event.id} />

      <SongEditor
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        onSaved={(id) => addSongToEvent(event.id, id)}
      />

      <Modal
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing ? `${viewing.title} · ${viewing.artist}` : ''}
        wide
        footer={
          <button type="button" className="btn btn-ghost" onClick={() => setViewing(null)}>
            Fechar
          </button>
        }
      >
        {viewing && (
          <SongViewer
            songId={viewing.id}
            title={viewing.title}
            artist={viewing.artist}
            songKey={viewing.key}
            chordproContent={viewing.chordpro_content}
            lyricsOnly={viewing.lyrics_only}
            links={viewing.links}
          />
        )}
      </Modal>

      <div className={cx('print-only-hint')}>
        <Icon name="printer" size={14} /> Use “Exportar projeção” para Holyrics e ProPresenter.
      </div>
    </div>
  );
}
