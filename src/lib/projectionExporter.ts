import type { ChurchSong, SetlistItem } from '../types';
import { isSectionLine, stripChords } from './chordproParser';

type ExportableSong =
  | Pick<ChurchSong, 'title' | 'chordpro_content' | 'lyrics_only'>
  | Pick<SetlistItem, 'title' | 'chordpro_content' | 'lyrics_only'>;

/**
 * Prepara a letra de uma música para projeção (Holyrics / ProPresenter):
 * remove acordes e seções, mantendo cada estrofe separada por exatamente
 * uma linha em branco.
 */
function projectionBody(song: ExportableSong): string {
  const source = song.chordpro_content?.trim() ? song.chordpro_content : song.lyrics_only || '';
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const kept: string[] = [];

  for (const line of lines) {
    if (!line.trim()) {
      if (kept.length && kept[kept.length - 1] !== '') kept.push('');
      continue;
    }
    if (isSectionLine(line)) continue;

    const cleaned = stripChords(line).replace(/[ \t]+$/g, '');
    if (!cleaned.trim()) continue;
    kept.push(cleaned);
  }

  return kept
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Gera o texto final de um ou mais setlists pronto para importar no
 * Holyrics e no ProPresenter (linha em branco = novo slide).
 */
export function exportToProjectionTxt(songs: ExportableSong[]): string {
  const blocks = songs.map(projectionBody).filter(Boolean);
  return blocks.join('\n\n');
}

/** Dispara o download do arquivo .txt de projeção. */
export function downloadProjectionTxt(
  filename: string,
  content: string,
): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename.endsWith('.txt') ? filename : `${filename}.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function safeFilename(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_ ]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase();
}
