import React, { useEffect, useMemo, useState } from 'react';
import type { ChurchSong, GlobalSong, SetlistItem, SongLinks } from '../types';
import {
  buildPlatformLinks,
  fetchLyrics,
  fetchYouTubeLink,
  resolveSongLinks,
  searchWebMusic,
  serviceSearchUrls,
  type WebSongResult,
} from '../lib/musicSearchService';
import { addDaysISO, compareEvents, cx, normalize, todayISO, uid } from '../lib/utils';
import { useApp } from '../store/AppStore';
import { Badge, Field, Modal, SongCover } from './ui';
import { Icon } from './Icons';

interface WebSearchModalProps {
  open: boolean;
  onClose: () => void;
  eventId?: string;
  onSavedSong?: (id: string) => void;
}

const SOURCE_LABEL: Record<WebSongResult['source'], string> = { deezer: 'Deezer', lrclib: 'LRCLIB', itunes: 'iTunes', cifra: 'Cifra Club', manual: 'Manual' };

const KEY_CHOICES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

type LinkForm = {
  youtube: string;
  youtubeMusic: string;
  spotify: string;
  deezer: string;
  appleMusic: string;
  amazonMusic: string;
  cifra: string;
  lyrics: string;
  cover: string;
};

const emptyLinkForm = (): LinkForm => ({
  youtube: '',
  youtubeMusic: '',
  spotify: '',
  deezer: '',
  appleMusic: '',
  amazonMusic: '',
  cifra: '',
  lyrics: '',
  cover: '',
});

export function WebSearchModal({ open, onClose, eventId, onSavedSong }: WebSearchModalProps) {
  const {
    state,
    addSong,
    cacheGlobalSong,
    addSongToEvent,
    addSetlistItem,
    toast,
  } = useApp();

  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [webResults, setWebResults] = useState<WebSongResult[]>([]);
  const [webLoading, setWebLoading] = useState(false);
  const [webSearched, setWebSearched] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [selected, setSelected] = useState<WebSongResult | null>(null);
  const [lyrics, setLyrics] = useState<string | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [youTubeUrl, setYouTubeUrl] = useState<string | null>(null);
  const [linkForm, setLinkForm] = useState<LinkForm>(emptyLinkForm);
  const setLink = (k: keyof LinkForm, v: string) => setLinkForm((p) => ({ ...p, [k]: v }));
  const [saveKey, setSaveKey] = useState('C');
  const [destination, setDestination] = useState<'repertoire' | 'setlist'>(
    eventId ? 'setlist' : 'repertoire',
  );
  const [targetEventId, setTargetEventId] = useState<string>(eventId ?? '');
  const [saving, setSaving] = useState(false);

  const upcomingEvents = useMemo(
    () =>
      state.events
        .filter((event) => event.date >= addDaysISO(todayISO(), -1) && event.status !== 'cancelada')
        .sort(compareEvents),
    [state.events],
  );

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setDebounced('');
    setWebResults([]);
    setWebSearched(false);
    setErrors([]);
    setSelected(null);
    setLyrics(null);
    setYouTubeUrl(null);
    setLinkForm(emptyLinkForm());
    setSaveKey('C');
    setDestination(eventId ? 'setlist' : 'repertoire');
    setTargetEventId(eventId ?? '');
    setSaving(false);
  }, [open, eventId]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query), 500);
    return () => window.clearTimeout(timer);
  }, [query]);

  const normalizedQuery = normalize(debounced);

  const localResults = useMemo(() => {
    if (!normalizedQuery) return state.songs.slice(0, 4);
    return state.songs
      .filter((song) =>
        normalize(`${song.title} ${song.artist} ${song.tags.join(' ')}`).includes(normalizedQuery),
      )
      .slice(0, 6);
  }, [normalizedQuery, state.songs]);

  const catalogResults = useMemo(() => {
    if (!normalizedQuery) return [];
    return state.globalSongs
      .filter(
        (song) =>
          normalize(`${song.title} ${song.artist}`).includes(normalizedQuery) &&
          !state.songs.some((churchSong) => churchSong.global_song_id === song.id),
      )
      .slice(0, 4);
  }, [normalizedQuery, state.globalSongs, state.songs]);

  const runWebSearch = async () => {
    const searchTerm = query.trim();
    if (!searchTerm) {
      toast('Digite o nome da música para buscar na web.', 'error');
      return;
    }
    setWebLoading(true);
    setWebSearched(true);
    setErrors([]);
    try {
      const response = await searchWebMusic(searchTerm);
      setWebResults(response.results);
      setErrors(response.errors);
      if (!response.results.length) {
        setErrors((prev) => [...prev, 'Nenhum resultado encontrado.']);
      }
    } catch {
      setErrors(['A busca web falhou. Verifique sua conexão e tente novamente.']);
    } finally {
      setWebLoading(false);
    }
  };

  const selectWebResult = async (result: WebSongResult) => {
    setSelected(result);
    setSaveKey('C');
    setYouTubeUrl(null);
    setDestination(eventId ? 'setlist' : 'repertoire');

    // Já preenche tudo que veio da busca e procura os endereços exatos
    // (Cifra Club, Deezer, Apple Music) em paralelo, sem esperar o usuário.
    const preset = buildPlatformLinks({
      title: result.title,
      artist: result.artist,
      deezerUrl: result.deezerUrl,
      appleUrl: result.appleUrl,
      cifraUrl: result.cifraUrl,
    });
    setLinkForm({
      youtube: preset.youtube ?? '',
      youtubeMusic: preset.youtubeMusic ?? '',
      spotify: preset.spotify ?? '',
      deezer: preset.deezer ?? '',
      appleMusic: preset.appleMusic ?? '',
      amazonMusic: preset.amazonMusic ?? '',
      cifra: preset.cifra ?? '',
      lyrics: preset.lyrics ?? '',
      cover: result.coverUrl ?? '',
    });

    const initialLyrics = result.plainLyrics ?? null;
    setLyrics(initialLyrics);

    if (!initialLyrics) {
      setLyricsLoading(true);
      fetchLyrics(result.title, result.artist)
        .then((response) => {
          if (response?.plainLyrics) {
            setLyrics(response.plainLyrics);
          }
        })
        .catch(() => undefined)
        .finally(() => setLyricsLoading(false));
    }

    if (result.title.trim()) {
      resolveSongLinks(result.title, result.artist)
        .then(({ links, coverUrl, lyrics: cifraLyrics }) => {
          setLinkForm((prev) => ({
            ...prev,
            // Endereço exato tem prioridade sobre a busca genérica.
            deezer: links.deezer || prev.deezer,
            appleMusic: links.appleMusic || prev.appleMusic,
            cifra: links.cifra || prev.cifra,
            spotify: prev.spotify || links.spotify || '',
            youtubeMusic: prev.youtubeMusic || links.youtubeMusic || '',
            amazonMusic: prev.amazonMusic || links.amazonMusic || '',
            lyrics: prev.lyrics || links.lyrics || '',
            cover: prev.cover || coverUrl || '',
          }));
          if (cifraLyrics) setLyrics((prev) => prev ?? cifraLyrics);
        })
        .catch(() => undefined);
    }

    fetchYouTubeLink(`${result.title} ${result.artist}`)
      .then((url) => {
        if (url) {
          setYouTubeUrl(url);
          setLinkForm((p) => (p.youtube ? p : { ...p, youtube: url }));
        }
      })
      .catch(() => undefined);
  };

  const buildLinks = (): SongLinks => {
    const links: SongLinks = {};
    const t = (v: string) => v.trim();
    if (t(linkForm.youtube)) links.youtube = t(linkForm.youtube);
    if (t(linkForm.youtubeMusic)) links.youtubeMusic = t(linkForm.youtubeMusic);
    if (t(linkForm.spotify)) links.spotify = t(linkForm.spotify);
    if (t(linkForm.deezer)) links.deezer = t(linkForm.deezer);
    if (t(linkForm.appleMusic)) links.appleMusic = t(linkForm.appleMusic);
    if (t(linkForm.amazonMusic)) links.amazonMusic = t(linkForm.amazonMusic);
    if (t(linkForm.cifra)) links.cifra = t(linkForm.cifra);
    if (t(linkForm.lyrics)) links.lyrics = t(linkForm.lyrics);
    return links;
  };

  const cacheSelected = (): GlobalSong | null => {
    if (!selected) return null;
    const lyricsText = (lyrics ?? selected.plainLyrics ?? '').trim();
    return cacheGlobalSong({
      title: selected.title,
      artist: selected.artist,
      cover_url: linkForm.cover.trim() || undefined,
      deezer_url: linkForm.deezer.trim() || undefined,
      spotify_url: linkForm.spotify.trim() || undefined,
      youtube_url: linkForm.youtube.trim() || undefined,
      lyrics_url: linkForm.lyrics.trim() || undefined,
      default_key: saveKey,
      chordpro_content: lyricsText,
      lyrics_only: lyricsText,
    });
  };

  const handleSave = () => {
    if (!selected) return;
    const lyricsText = (lyrics ?? selected.plainLyrics ?? '').trim();
    if (!lyricsText) {
      toast('A letra não foi encontrada. Você ainda pode salvar e editar depois.', 'info');
    }
    setSaving(true);

    const globalSong = cacheSelected();
    const links = buildLinks();

    if (destination === 'repertoire') {
      const id = addSong({
        title: selected.title,
        artist: selected.artist,
        preferred_key: saveKey,
        chordpro_content: lyricsText,
        lyrics_only: lyricsText,
        links,
        cover_url: linkForm.cover.trim() || undefined,
        tags: [],
        global_song_id: globalSong?.id,
      });
      onSavedSong?.(id);
      setSaving(false);
      onClose();
      return;
    }

    if (!targetEventId) {
      toast('Escolha o evento que receberá a música.', 'error');
      setSaving(false);
      return;
    }

    const item: SetlistItem = {
      id: uid('set'),
      title: selected.title,
      artist: selected.artist,
      key: saveKey,
      chordpro_content: lyricsText,
      lyrics_only: lyricsText,
      links,
      cover_url: linkForm.cover.trim() || undefined,
      tags: [],
    };
    addSetlistItem(targetEventId, item);
    toast(`"${selected.title}" adicionada ao setlist.`);
    setSaving(false);
    onClose();
  };

  const addLocalToSetlist = (song: ChurchSong) => {
    if (!targetEventId) {
      toast('Escolha o evento de destino para adicionar ao setlist.', 'error');
      return;
    }
    addSongToEvent(targetEventId, song.id);
    onClose();
  };

  const importGlobal = (song: GlobalSong) => {
    const id = addSong({
      title: song.title,
      artist: song.artist,
      preferred_key: song.default_key,
      chordpro_content: song.chordpro_content || song.lyrics_only,
      lyrics_only: song.lyrics_only,
      cover_url: song.cover_url,
      links: {
        youtube: song.youtube_url,
        spotify: song.spotify_url,
        deezer: song.deezer_url,
        lyrics: song.lyrics_url,
      },
      tags: [],
      bpm: song.bpm,
      global_song_id: song.id,
    });
    onSavedSong?.(id);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Buscar música"
      subtitle="Busque no repertório e na web. O app encontra a música no Cifra Club, Deezer, iTunes e YouTube e cadastra os links sozinho."
      wide
      footer={
        selected ? (
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setSelected(null)}>
              Voltar
            </button>
            <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>
              <Icon name="plus" size={17} />
              {destination === 'repertoire' ? 'Salvar no repertório' : 'Adicionar ao setlist'}
            </button>
          </>
        ) : (
          <>
            <span className="modal-foot-hint">
              <Icon name="info" size={15} />
              Sem internet liberada, use “Cadastrar com meus links”.
            </span>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Fechar
            </button>
          </>
        )
      }
    >
      <div className="search-modal">
        <form
          className="search-hero"
          onSubmit={(event) => {
            event.preventDefault();
            runWebSearch();
          }}
        >
          <Icon name="search" size={19} className="search-hero-icon" />
          <input
            autoFocus
            className="input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Nome da música, artista ou tag..."
          />
          <button type="submit" className="btn btn-primary" disabled={webLoading}>
            {webLoading ? <span className="spinner" /> : <Icon name="globe" size={17} />}
            Buscar na web
          </button>
        </form>

        {upcomingEvents.length > 0 && (
          <div className="destination-bar">
            <span className="toolbar-label">
              <Icon name="calendar" size={15} /> Setlist de destino
            </span>
            <select
              className="input input-inline"
              value={targetEventId}
              onChange={(event) => setTargetEventId(event.target.value)}
            >
              <option value="">Escolher evento...</option>
              {upcomingEvents.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title} · {event.date.split('-').reverse().join('/')}
                </option>
              ))}
            </select>
          </div>
        )}

        {selected ? (
          <div className="web-selected">
            <div className="web-selected-head">
              <SongCover title={selected.title} coverUrl={linkForm.cover.trim() || undefined} size={64} />
              <div>
                {selected.source === 'manual' ? (
                  <>
                    <input aria-label="Nome da música" className="input input-sm" value={selected.title} onChange={(e) => setSelected({ ...selected, title: e.target.value })} placeholder="Nome da música" />
                    <input aria-label="Artista" className="input input-sm" style={{ marginTop: 6 }} value={selected.artist} onChange={(e) => setSelected({ ...selected, artist: e.target.value })} placeholder="Artista / ministério" />
                  </>
                ) : (
                  <>
                    <h3>{selected.title}</h3>
                    <p>{selected.artist || 'Artista desconhecido'}</p>
                  </>
                )}
                <div className="tag-row">
                  <Badge tone="info">{SOURCE_LABEL[selected.source]}</Badge>
                  {selected.deezerUrl && (
                    <a href={selected.deezerUrl} target="_blank" rel="noreferrer" className="song-link">
                      <Icon name="external" size={12} /> Ouvir
                    </a>
                  )}
                  {selected.previewUrl && (
                    <audio controls src={selected.previewUrl} className="audio-preview">
                      <track kind="captions" />
                    </audio>
                  )}
                </div>
              </div>
            </div>

            <div className="links-check">
              <span className="toolbar-label">
                <Icon name="link" size={14} /> Links encontrados automaticamente. Confira e ajuste se
                precisar — eles ficam salvos para todos usarem.
              </span>
              {([
                ['youtube', 'YouTube', 'https://youtube.com/watch?v=...'],
                ['youtubeMusic', 'YouTube Music', 'https://music.youtube.com/watch?v=...'],
                ['spotify', 'Spotify', 'https://open.spotify.com/track/...'],
                ['deezer', 'Deezer', 'https://www.deezer.com/track/...'],
                ['appleMusic', 'Apple Music', 'https://music.apple.com/...'],
                ['amazonMusic', 'Amazon Music', 'https://music.amazon.com.br/...'],
                ['cifra', 'Cifra Club', 'https://www.cifraclub.com.br/artista/musica/'],
                ['lyrics', 'Letras', 'https://www.letras.mus.br/artista/musica/'],
              ] as const).map(([key, label, placeholder]) => {
                const url = linkForm[key];
                const search = serviceSearchUrls(`${selected.title} ${selected.artist}`)[key];
                return (
                  <div key={key} className="link-row">
                    <label htmlFor={`lk-${key}`}>{label}</label>
                    <input id={`lk-${key}`} className="input input-sm" value={url} placeholder={placeholder} onChange={(e) => setLink(key, e.target.value)} />
                    <a className="btn btn-ghost btn-xs" href={url.trim() || search} target="_blank" rel="noreferrer">
                      <Icon name="external" size={12} /> {url.trim() ? 'Abrir' : 'Procurar'}
                    </a>
                  </div>
                );
              })}
              <div className="link-row">
                <label htmlFor="lk-cover">Foto (capa)</label>
                <input id="lk-cover" className="input input-sm" value={linkForm.cover} placeholder="Endereço da imagem da capa" onChange={(e) => setLink('cover', e.target.value)} />
                <span />
              </div>
              <p className="muted-text small">
                O app procura a música no Cifra Club, Deezer, iTunes e YouTube e preenche os links
                sozinho. Se algum não for encontrado, “Procurar” abre o site já com a pesquisa.
              </p>
            </div>

            <div className="selected-grid">
              <div className="lyrics-preview">
                <span className="toolbar-label">
                  <Icon name="book" size={14} /> Letra encontrada {lyricsLoading && <span className="spinner spinner-dark" />}
                </span>
                {lyrics ? (
                  <pre className="lyrics-pre">{lyrics.slice(0, 900)}{lyrics.length > 900 ? '\n…' : ''}</pre>
                ) : (
                  <p className="muted-text">
                    {lyricsLoading
                      ? 'Buscando letra no LRCLIB...'
                      : 'Sem letra automática. Você poderá colar a cifra depois.'}
                  </p>
                )}
              </div>

              <div className="save-options">
                <Field label="Tom (veja no Cifra Club)">
                  <select className="input" value={saveKey} onChange={(event) => setSaveKey(event.target.value)}>
                    {KEY_CHOICES.map((key) => (
                      <option key={key} value={key}>
                        {key}
                      </option>
                    ))}
                  </select>
                </Field>

                <span className="field-label">Onde salvar?</span>
                <label className="radio-card">
                  <input
                    type="radio"
                    name="destination"
                    checked={destination === 'repertoire'}
                    onChange={() => setDestination('repertoire')}
                  />
                  <span>
                    <strong>Salvar no Repertório da Igreja</strong>
                    <small>Biblioteca permanente, disponível para todos os eventos.</small>
                  </span>
                </label>
                <label className={cx('radio-card', !targetEventId && 'is-disabled')}>
                  <input
                    type="radio"
                    name="destination"
                    checked={destination === 'setlist'}
                    disabled={!targetEventId}
                    onChange={() => setDestination('setlist')}
                  />
                  <span>
                    <strong>Adicionar apenas ao Setlist deste evento</strong>
                    <small>
                      {targetEventId
                        ? 'Não entra na biblioteca da igreja.'
                        : 'Escolha um evento de destino acima.'}
                    </small>
                  </span>
                </label>

                <p className="cache-note">
                  <Icon name="cloud" size={14} /> O resultado fica salvo no catálogo global (cache) de
                  qualquer forma.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <>
            <section className="search-section">
              <div className="section-mini-head">
                <strong>No repertório da igreja</strong>
                <Badge tone="neutral">{localResults.length}</Badge>
              </div>
              {localResults.length === 0 ? (
                <p className="muted-text">Nenhuma música do repertório corresponde à busca.</p>
              ) : (
                <div className="result-list">
                  {localResults.map((song) => (
                    <div key={song.id} className="result-row">
                      <SongCover title={song.title} size={44} />
                      <div className="result-info">
                        <strong>{song.title}</strong>
                        <small>{song.artist}</small>
                      </div>
                      <span className="key-badge">{song.preferred_key}</span>
                      <div className="result-actions">
                        <button
                          type="button"
                          className="btn btn-soft btn-xs"
                          onClick={() => addLocalToSetlist(song)}
                          disabled={!targetEventId}
                        >
                          Adicionar ao setlist
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {catalogResults.length > 0 && (
              <section className="search-section">
                <div className="section-mini-head">
                  <strong>Catálogo de buscas anteriores</strong>
                  <Badge tone="purple">{catalogResults.length}</Badge>
                </div>
                <div className="result-list">
                  {catalogResults.map((song) => (
                    <div key={song.id} className="result-row">
                      <SongCover title={song.title} coverUrl={song.cover_url} size={44} />
                      <div className="result-info">
                        <strong>{song.title}</strong>
                        <small>{song.artist}</small>
                      </div>
                      <Badge tone="neutral">cache</Badge>
                      <button type="button" className="btn btn-soft btn-xs" onClick={() => importGlobal(song)}>
                        Salvar no repertório
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="search-section">
              <div className="section-mini-head">
                <strong>Resultados da web</strong>
                {webSearched && <Badge tone="info">{webResults.length}</Badge>}
              </div>

              {webLoading && (
                <div className="search-loading">
                  <span className="spinner" /> Consultando Cifra Club, Deezer, iTunes e LRCLIB...
                </div>
              )}

              {!webLoading && !webSearched && (
                <div className="search-web-cta">
                  <span className="search-web-icon">
                    <Icon name="globe" size={22} />
                  </span>
                  <div>
                    <strong>Não achou no repertório?</strong>
                    <p>Um clique procura a música nas plataformas e já traz os links e a letra.</p>
                  </div>
                  <button type="button" className="btn btn-soft" onClick={runWebSearch}>
                    Buscar na web
                  </button>
                </div>
              )}

              {query.trim() && (
                <div className="search-web-cta">
                  <span className="search-web-icon">
                    <Icon name="link" size={22} />
                  </span>
                  <div>
                    <strong>Cadastrar “{query.trim()}” com meus links</strong>
                    <p>O app tenta achar a cifra e as plataformas; você confere antes de salvar.</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-soft"
                    onClick={() =>
                      selectWebResult({ id: `manual_${Date.now()}`, title: query.trim(), artist: '', source: 'manual' })
                    }
                  >
                    Cadastrar
                  </button>
                </div>
              )}

              {errors.length > 0 && (
                <div className="inline-alert warning">
                  <Icon name="alert" size={16} />
                  <span>{errors.join(' ')}</span>
                </div>
              )}

              {webResults.length > 0 && (
                <div className="result-list web-results">
                  {webResults.map((result) => (
                    <button
                      key={result.id}
                      type="button"
                      className="result-row is-clickable"
                      onClick={() => selectWebResult(result)}
                    >
                      <SongCover title={result.title} coverUrl={result.coverUrl} size={44} />
                      <div className="result-info">
                        <strong>{result.title}</strong>
                        <small>{result.artist}</small>
                      </div>
                      {result.plainLyrics && <Badge tone="success">com letra</Badge>}
                      <Badge tone={result.source === 'deezer' || result.source === 'itunes' ? 'info' : 'neutral'}>
                        {SOURCE_LABEL[result.source]}
                      </Badge>
                      <span className="result-arrow">
                        <Icon name="chevronRight" size={16} />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </Modal>
  );
}
