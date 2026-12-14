import React, { useEffect, useMemo, useState } from 'react';
import type { ChurchSong, SongLinks } from '../types';
import { convertPlainTextToChordPro, extractLyrics } from '../lib/chordproParser';
import { fetchYouTubeLink, resolveSongLinks } from '../lib/musicSearchService';
import { KEY_OPTIONS } from '../lib/transposer';
import { cx } from '../lib/utils';
import { useApp } from '../store/AppStore';
import { Field, Modal } from './ui';
import { SongViewer } from './SongViewer';
import { Icon } from './Icons';

interface SongEditorProps {
  open: boolean;
  onClose: () => void;
  song?: ChurchSong | null;
  onSaved?: (id: string) => void;
}

const SUGGESTED_TAGS = ['Adoração', 'Abertura', 'Ceia', 'Natal', 'Páscoa', 'Jovens', 'Ensaio', 'Cantata'];

export function SongEditor({ open, onClose, song, onSaved }: SongEditorProps) {
  const { state, addSong, updateSong, cacheGlobalSong, toast } = useApp();
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [songKey, setSongKey] = useState('G');
  const [bpm, setBpm] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [links, setLinks] = useState<SongLinks>({});
  const [content, setContent] = useState('');
  const [plainText, setPlainText] = useState('');
  const [pane, setPane] = useState<'edit' | 'preview'>('edit');
  const [source, setSource] = useState<'chordpro' | 'plain'>('chordpro');
  const [saveGlobal, setSaveGlobal] = useState(false);
  const [autoLoading, setAutoLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(song?.title ?? '');
    setArtist(song?.artist ?? '');
    setSongKey(song?.preferred_key ?? 'G');
    setBpm(song?.bpm ? String(song.bpm) : '');
    setTags(song?.tags ?? []);
    setTagInput('');
    setLinks(song?.links ?? {});
    setContent(song?.chordpro_content ?? '');
    setPlainText('');
    setPane('edit');
    setSource('chordpro');
    setSaveGlobal(false);
    setAutoLoading(false);
  }, [open, song]);

  const allTags = useMemo(
    () => Array.from(new Set([...SUGGESTED_TAGS, ...state.songs.flatMap((item) => item.tags), ...tags])),
    [state.songs, tags],
  );

  const addTag = (tag: string) => {
    const clean = tag.trim();
    if (!clean) return;
    setTags((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setTagInput('');
  };

  const handleConvert = () => {
    if (!plainText.trim()) {
      toast('Cole a cifra em texto tradicional para converter.', 'error');
      return;
    }
    const converted = convertPlainTextToChordPro(plainText);
    setContent(converted);
    setSource('chordpro');
    setPane('preview');
    toast('Cifra convertida para ChordPro. Revise os acordes.');
  };

  const handleAutoLinks = async () => {
    if (!title.trim()) {
      toast('Digite o título da música para buscar os links.', 'error');
      return;
    }
    setAutoLoading(true);
    try {
      const [resolved, youtubeUrl] = await Promise.all([
        resolveSongLinks(title.trim(), artist.trim()),
        fetchYouTubeLink(`${title.trim()} ${artist.trim()}`.trim()),
      ]);
      const r = resolved.links;
      setLinks((prev) => ({
        ...prev,
        // Endereço exato (Cifra Club, Deezer, Apple) tem prioridade.
        cifra: r.cifra || prev.cifra,
        deezer: r.deezer || prev.deezer,
        appleMusic: r.appleMusic || prev.appleMusic,
        // Os demais só preenchem o que estiver vazio.
        youtube: prev.youtube?.trim() ? prev.youtube : youtubeUrl || r.youtube,
        spotify: prev.spotify?.trim() ? prev.spotify : r.spotify,
        youtubeMusic: prev.youtubeMusic?.trim() ? prev.youtubeMusic : r.youtubeMusic,
        amazonMusic: prev.amazonMusic?.trim() ? prev.amazonMusic : r.amazonMusic,
        lyrics: prev.lyrics?.trim() ? prev.lyrics : r.lyrics,
      }));
      if (resolved.lyrics && !content.trim() && !plainText.trim()) {
        setContent(resolved.lyrics);
        setSource('chordpro');
      }
      toast('Links encontrados nas plataformas. Confira e ajuste se precisar.');
    } catch {
      toast('Não foi possível buscar os links agora. Verifique a internet e tente de novo.', 'error');
    } finally {
      setAutoLoading(false);
    }
  };

  const handleSave = () => {
    if (!title.trim()) {
      toast('Dê um nome à música.', 'error');
      return;
    }
    const finalContent = content.trim();
    if (!finalContent && !plainText.trim()) {
      toast('Adicione a letra ou a cifra da música.', 'error');
      return;
    }

    const cleanedLinks: SongLinks = {};
    if (links.youtube?.trim()) cleanedLinks.youtube = links.youtube.trim();
    if (links.youtubeMusic?.trim()) cleanedLinks.youtubeMusic = links.youtubeMusic.trim();
    if (links.spotify?.trim()) cleanedLinks.spotify = links.spotify.trim();
    if (links.deezer?.trim()) cleanedLinks.deezer = links.deezer.trim();
    if (links.appleMusic?.trim()) cleanedLinks.appleMusic = links.appleMusic.trim();
    if (links.amazonMusic?.trim()) cleanedLinks.amazonMusic = links.amazonMusic.trim();
    if (links.cifra?.trim()) cleanedLinks.cifra = links.cifra.trim();
    if (links.lyrics?.trim()) cleanedLinks.lyrics = links.lyrics.trim();

    const lyricsOnly = extractLyrics(finalContent) || plainText.trim();
    const payload = {
      title: title.trim(),
      artist: artist.trim() || 'Sem artista',
      preferred_key: songKey,
      chordpro_content: finalContent,
      lyrics_only: lyricsOnly,
      links: cleanedLinks,
      tags,
      bpm: bpm ? Number(bpm) : undefined,
      last_played_at: song?.last_played_at,
      global_song_id: song?.global_song_id,
    };

    if (song) {
      updateSong(song.id, payload);
      toast('Música atualizada no repertório.');
      onSaved?.(song.id);
      onClose();
      return;
    }

    const id = addSong(payload);
    if (saveGlobal) {
      cacheGlobalSong({
        title: payload.title,
        artist: payload.artist,
        default_key: payload.preferred_key,
        bpm: payload.bpm,
        chordpro_content: payload.chordpro_content,
        lyrics_only: payload.lyrics_only,
        youtube_url: cleanedLinks.youtube,
        spotify_url: cleanedLinks.spotify,
        deezer_url: cleanedLinks.deezer,
        lyrics_url: cleanedLinks.lyrics,
      });
    }
    onSaved?.(id);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={song ? 'Editar música' : 'Nova música no repertório'}
      subtitle="Cole a cifra tradicional e deixe o conversor alinhar os acordes — ou edite direto em ChordPro."
      wide
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSave}>
            <Icon name="check" size={17} />
            {song ? 'Salvar alterações' : 'Salvar no repertório'}
          </button>
        </>
      }
    >
      <div className="editor-grid">
        <div className="editor-fields">
          <Field label="Título da música">
            <input
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ex.: Tua Presença"
            />
          </Field>
          <Field label="Artista / compositor">
            <input
              className="input"
              value={artist}
              onChange={(event) => setArtist(event.target.value)}
              placeholder="Ex.: Comunidade Servir"
            />
          </Field>
          <div className="field-row">
            <Field label="Tom original">
              <select className="input" value={songKey} onChange={(event) => setSongKey(event.target.value)}>
                {KEY_OPTIONS.map((key) => (
                  <option key={key} value={key}>
                    {key}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="BPM (opcional)">
              <input
                className="input"
                inputMode="numeric"
                value={bpm}
                onChange={(event) => setBpm(event.target.value.replace(/\D/g, ''))}
                placeholder="Ex.: 72"
              />
            </Field>
          </div>

          <Field label="Tags" hint="Use tags para filtrar por momento, público ou época do ano.">
            <div className="tag-input">
              {tags.map((tag) => (
                <span key={tag} className="tag-chip">
                  {tag}
                  <button type="button" onClick={() => setTags((prev) => prev.filter((t) => t !== tag))} aria-label={`Remover ${tag}`}>
                    <Icon name="x" size={11} />
                  </button>
                </span>
              ))}
              <input
                value={tagInput}
                onChange={(event) => setTagInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ',') {
                    event.preventDefault();
                    addTag(tagInput);
                  }
                }}
                placeholder="Adicionar tag..."
              />
            </div>
          </Field>
          <div className="tag-suggestions">
            {allTags
              .filter((tag) => !tags.includes(tag))
              .slice(0, 8)
              .map((tag) => (
                <button key={tag} type="button" className="suggestion" onClick={() => addTag(tag)}>
                  + {tag}
                </button>
              ))}
          </div>

          <div className="editor-auto-links">
            <button type="button" className="btn btn-soft btn-sm" onClick={handleAutoLinks} disabled={autoLoading}>
              {autoLoading ? <span className="spinner spinner-dark" /> : <Icon name="search" size={15} />}
              Buscar links automaticamente
            </button>
            <p className="muted-text small">
              Com o título e o artista preenchidos, o app procura a música no Cifra Club, Deezer,
              iTunes e YouTube e preenche os campos sozinho.
            </p>
          </div>

          <div className="editor-links">
            <Field label="YouTube">
              <input
                className="input input-sm"
                value={links.youtube ?? ''}
                onChange={(event) => setLinks((prev) => ({ ...prev, youtube: event.target.value }))}
                placeholder="https://youtube.com/..."
              />
            </Field>
            <Field label="YouTube Music">
              <input
                className="input input-sm"
                value={links.youtubeMusic ?? ''}
                onChange={(event) => setLinks((prev) => ({ ...prev, youtubeMusic: event.target.value }))}
                placeholder="https://music.youtube.com/..."
              />
            </Field>
            <Field label="Spotify">
              <input
                className="input input-sm"
                value={links.spotify ?? ''}
                onChange={(event) => setLinks((prev) => ({ ...prev, spotify: event.target.value }))}
                placeholder="https://open.spotify.com/..."
              />
            </Field>
            <Field label="Deezer">
              <input
                className="input input-sm"
                value={links.deezer ?? ''}
                onChange={(event) => setLinks((prev) => ({ ...prev, deezer: event.target.value }))}
                placeholder="https://deezer.com/..."
              />
            </Field>
            <Field label="Apple Music">
              <input
                className="input input-sm"
                value={links.appleMusic ?? ''}
                onChange={(event) => setLinks((prev) => ({ ...prev, appleMusic: event.target.value }))}
                placeholder="https://music.apple.com/..."
              />
            </Field>
            <Field label="Amazon Music">
              <input
                className="input input-sm"
                value={links.amazonMusic ?? ''}
                onChange={(event) => setLinks((prev) => ({ ...prev, amazonMusic: event.target.value }))}
                placeholder="https://music.amazon.com.br/..."
              />
            </Field>
            <Field label="Cifra Club">
              <input
                className="input input-sm"
                value={links.cifra ?? ''}
                onChange={(event) => setLinks((prev) => ({ ...prev, cifra: event.target.value }))}
                placeholder="https://www.cifraclub.com.br/..."
              />
            </Field>
            <Field label="Letra / referência">
              <input
                className="input input-sm"
                value={links.lyrics ?? ''}
                onChange={(event) => setLinks((prev) => ({ ...prev, lyrics: event.target.value }))}
                placeholder="https://..."
              />
            </Field>
          </div>

          {!song && (
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={saveGlobal}
                onChange={(event) => setSaveGlobal(event.target.checked)}
              />
              <span>
                <strong>Salvar também no catálogo global</strong>
                <small>Serve de cache para buscas futuras da equipe.</small>
              </span>
            </label>
          )}
        </div>

        <div className="editor-content">
          <div className="editor-content-head">
            <div className="tabs tabs-pill">
              <button
                type="button"
                className={cx('tab', pane === 'edit' && 'is-active')}
                onClick={() => setPane('edit')}
              >
                Editar
              </button>
              <button
                type="button"
                className={cx('tab', pane === 'preview' && 'is-active')}
                onClick={() => setPane('preview')}
              >
                Prévia da cifra
              </button>
            </div>
            {pane === 'edit' && (
              <span className="source-toggle">
                <button
                  type="button"
                  className={cx('segmented', source === 'chordpro' && 'is-active')}
                  onClick={() => setSource('chordpro')}
                >
                  ChordPro
                </button>
                <button
                  type="button"
                  className={cx('segmented', source === 'plain' && 'is-active')}
                  onClick={() => setSource('plain')}
                >
                  Texto tradicional
                </button>
              </span>
            )}
          </div>

          {pane === 'edit' ? (
            source === 'plain' ? (
              <div className="plain-converter">
                <p className="hint-box">
                  <Icon name="info" size={15} />
                  Cole a cifra com os acordes na linha de cima e a letra embaixo. O conversor detecta
                  os acordes e insere cada um no ponto exato da letra.
                </p>
                <textarea
                  className="input textarea mono"
                  rows={16}
                  value={plainText}
                  onChange={(event) => setPlainText(event.target.value)}
                  placeholder={'G                 D/F#\nTua presença é o meu abrigo\nEm7               C9\nTeu amor me envolve outra vez'}
                />
                <button type="button" className="btn btn-primary btn-sm" onClick={handleConvert}>
                  <Icon name="sparkles" size={16} />
                  Converter para ChordPro
                </button>
              </div>
            ) : (
              <div className="chordpro-editor">
                <div className="quick-sections">
                  {['{Verso}', '{Refrão}', '{Ponte}', '{Intro}', '{Final}'].map((section) => (
                    <button
                      key={section}
                      type="button"
                      className="suggestion"
                      onClick={() => setContent((prev) => `${prev}${prev ? '\n\n' : ''}${section}\n`)}
                    >
                      {section}
                    </button>
                  ))}
                </div>
                <textarea
                  className="input textarea mono"
                  rows={16}
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  placeholder={'{Verso 1}\n[G]Tua presença é o meu a[D/F#]brigo\n[Em7]Teu amor me envolve [C9]outra vez'}
                />
                <p className="field-hint">
                  Formato: <code>[Acorde]</code> imediatamente antes da sílaba. Seções entre{' '}
                  <code>{'{chaves}'}</code> ou <code>[Refrão]</code>.
                </p>
              </div>
            )
          ) : (
            <div className="editor-preview">
              <SongViewer
                songId={song?.id}
                title={title || 'Prévia'}
                artist={artist}
                songKey={songKey}
                chordproContent={content}
                lyricsOnly={plainText}
                links={links}
                compact
              />
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
