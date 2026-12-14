import React, { useEffect, useMemo, useState } from 'react';
import type { SongLinks } from '../types';
import {
  parseChordPro,
  type SongBlock,
} from '../lib/chordproParser';
import {
  KEY_OPTIONS,
  keyPrefersFlats,
  semitonesBetween,
  transposeChordPro,
  transposeKeyBy,
} from '../lib/transposer';
import { downloadProjectionTxt, exportToProjectionTxt, safeFilename } from '../lib/projectionExporter';
import { cx } from '../lib/utils';
import { useApp } from '../store/AppStore';
import { Icon } from './Icons';

interface SongViewerProps {
  songId?: string;
  title: string;
  artist?: string;
  songKey: string;
  chordproContent: string;
  lyricsOnly?: string;
  links?: SongLinks;
  compact?: boolean;
  showLinks?: boolean;
}

export function SongViewer({
  songId,
  title,
  artist,
  songKey,
  chordproContent,
  lyricsOnly,
  links = {},
  compact = false,
  showLinks = true,
}: SongViewerProps) {
  const { toast } = useApp();
  const [semitones, setSemitones] = useState(0);
  const [mode, setMode] = useState<'chart' | 'lyrics'>('chart');
  const [fontSize, setFontSize] = useState(compact ? 14 : 16);

  useEffect(() => {
    setSemitones(0);
    setMode('chart');
  }, [songId]);

  const targetKey = transposeKeyBy(songKey, semitones);
  const preferFlats = keyPrefersFlats(targetKey);
  const displayContent = useMemo(
    () => transposeChordPro(chordproContent, semitones, preferFlats),
    [chordproContent, semitones, preferFlats],
  );
  const fallbackLyrics = lyricsOnly || chordproContent;
  const blocks = useMemo(
    () => parseChordPro(displayContent.trim() ? displayContent : fallbackLyrics),
    [displayContent, fallbackLyrics],
  );

  const linkEntries = [
    { key: 'youtube', icon: 'play', label: 'YouTube', url: links.youtube },
    { key: 'youtubeMusic', icon: 'play', label: 'YouTube Music', url: links.youtubeMusic },
    { key: 'spotify', icon: 'music', label: 'Spotify', url: links.spotify },
    { key: 'deezer', icon: 'music', label: 'Deezer', url: links.deezer },
    { key: 'appleMusic', icon: 'music', label: 'Apple Music', url: links.appleMusic },
    { key: 'amazonMusic', icon: 'music', label: 'Amazon Music', url: links.amazonMusic },
    { key: 'cifra', icon: 'book', label: 'Cifra Club', url: links.cifra },
    { key: 'lyrics', icon: 'book', label: 'Letra', url: links.lyrics },
  ].filter((entry) => entry.url);

  const exportProjection = () => {
    const text = exportToProjectionTxt([
      {
        title,
        chordpro_content: displayContent,
        lyrics_only: fallbackLyrics,
      },
    ]);
    if (!text.trim()) {
      toast('Não há letra para exportar.', 'error');
      return;
    }
    downloadProjectionTxt(`${safeFilename(title)}-projecao.txt`, text);
    toast('Arquivo de projeção (.txt) gerado.');
  };

  const copyChart = async () => {
    try {
      await navigator.clipboard.writeText(displayContent);
      toast('Cifra copiada para a área de transferência.');
    } catch {
      toast('Não foi possível copiar a cifra.', 'error');
    }
  };

  const renderBlock = (block: SongBlock, index: number) => {
    if (block.type === 'blank') return <div key={index} className="chart-gap" />;
    if (block.type === 'section') {
      return (
        <div key={index} className="chart-section">
          {block.label}
        </div>
      );
    }

    const line = (
      <div key={index} className={cx('chart-line', mode === 'lyrics' && 'is-lyrics')}>
        {block.segments.map((segment, segmentIndex) => {
          const text = segment.text || (mode === 'chart' && segment.chord ? '\u00A0' : '');
          if (mode === 'lyrics' && !segment.text) return null;
          return (
            <span className="chart-seg" key={segmentIndex}>
              {mode === 'chart' && segment.chord && <span className="chart-chord">{segment.chord}</span>}
              <span className="chart-text">{text}</span>
            </span>
          );
        })}
      </div>
    );

    if (!line) return null;
    return line;
  };

  return (
    <div className={cx('song-viewer', compact && 'is-compact')}>
      <div className="chart-toolbar no-print">
        <div className="chart-toolbar-group">
          <span className="toolbar-label">Tom</span>
          <button
            type="button"
            className="icon-btn tone-btn"
            onClick={() => setSemitones((value) => value - 1)}
            aria-label="Diminuir meio tom"
          >
            −
          </button>
          <span className="key-pill" title={`Tom original: ${songKey}`}>
            {targetKey}
          </span>
          <button
            type="button"
            className="icon-btn tone-btn"
            onClick={() => setSemitones((value) => value + 1)}
            aria-label="Aumentar meio tom"
          >
            +
          </button>
          <select
            className="input input-inline key-select"
            value={targetKey}
            onChange={(event) =>
              setSemitones(semitonesBetween(songKey, event.target.value))
            }
            aria-label="Selecionar tom"
          >
            {KEY_OPTIONS.map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
          </select>
          {semitones !== 0 && (
            <button
              type="button"
              className="link-btn"
              onClick={() => setSemitones(0)}
            >
              Original ({songKey})
            </button>
          )}
        </div>

        <div className="chart-toolbar-group">
          <button
            type="button"
            className="icon-btn tone-btn"
            onClick={() => setFontSize((value) => Math.max(12, value - 1))}
            aria-label="Diminuir fonte"
          >
            A−
          </button>
          <button
            type="button"
            className="icon-btn tone-btn"
            onClick={() => setFontSize((value) => Math.min(24, value + 1))}
            aria-label="Aumentar fonte"
          >
            A+
          </button>
        </div>

        <div className="chart-toolbar-group chart-mode">
          <button
            type="button"
            className={cx('segmented', mode === 'chart' && 'is-active')}
            onClick={() => setMode('chart')}
          >
            Cifra + letra
          </button>
          <button
            type="button"
            className={cx('segmented', mode === 'lyrics' && 'is-active')}
            onClick={() => setMode('lyrics')}
          >
            Apenas letra
          </button>
        </div>

        <div className="chart-toolbar-group push-right">
          <button type="button" className="icon-btn" onClick={copyChart} aria-label="Copiar cifra" title="Copiar cifra">
            <Icon name="copy" size={17} />
          </button>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={exportProjection}
            title="Exportar letra para Holyrics / ProPresenter"
          >
            <Icon name="download" size={16} />
            Projeção
          </button>
        </div>
      </div>

      {showLinks && linkEntries.length > 0 && (
        <div className="song-links no-print">
          {linkEntries.map((entry) => (
            <a
              key={entry.key}
              href={entry.url}
              target="_blank"
              rel="noreferrer"
              className="song-link"
              title={entry.label}
            >
              <Icon name={entry.icon} size={15} />
              {entry.label}
              <Icon name="external" size={12} />
            </a>
          ))}
        </div>
      )}

      <div
        className={cx('chart-paper', compact && 'is-compact')}
        style={{ fontSize: `${fontSize}px` }}
      >
        {songKey !== targetKey && (
          <div className="chart-key-note">
            Tom original {songKey} · tocando em {targetKey}
          </div>
        )}
        {blocks.map(renderBlock)}
        {!chordproContent.trim() && !fallbackLyrics.trim() && (
          <p className="chart-empty">Esta música ainda não tem letra ou cifra cadastrada.</p>
        )}
      </div>
    </div>
  );
}

export function SongViewerModal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className={cx('modal', 'viewer-modal', wide && 'modal-wide')} role="dialog" aria-modal="true">
        <header className="modal-head">
          <div>
            <h3>{title}</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
            <Icon name="x" size={18} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
