/**
 * Parser e conversor de cifras.
 *
 * Suporta o formato ChordPro inline: a letra com acordes entre colchetes,
 * por exemplo: "Quão [G]grande é o [Em7]meu Deus".
 */

/** Reconhece um token de acorde como G, G#m7, D/F#, Bm7(11), Asus4, C(add9), A7M... */
export const CHORD_TOKEN =
  /^[A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M|º|°)?\d{0,2}[Mm]?(?:\([^)]*\))?(?:\/[A-G][#b]?)?$/;

const SECTION_WORDS =
  /^(verso|refrão|refrao|coro|ponte|pré-refrão|pre-refrao|pre-refrao|intro|introdução|introducao|final|solo|instrumental|interlúdio|interludio|tag|outro|verse|chorus|bridge|vamp|turnaround)/i;

const METADATA_DIRECTIVE =
  /^\{\s*(title|t|subtitle|artist|composer|key|capo|tempo|time|duration|album|year|copyright|comment|meta)\s*:/i;

export interface ChordSegment {
  chord: string;
  text: string;
}

export type SongBlock =
  | { type: 'section'; label: string }
  | { type: 'line'; segments: ChordSegment[] }
  | { type: 'blank' };

export function isChordToken(token: string): boolean {
  return CHORD_TOKEN.test(token.trim());
}

/**
 * Uma linha é de acordes quando TODOS os seus tokens são acordes
 * (separadores como "|" e "-" são tolerados).
 */
export function isChordLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('[') || trimmed.startsWith('{') || trimmed.startsWith('#')) return false;
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const meaningful = tokens.filter((t) => t !== '|' && t !== '/' && t !== '-');
  if (!meaningful.length) return false;
  return meaningful.every(isChordToken);
}

export function isSectionLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('{')) return true;
  if (/^#+\s+/.test(trimmed)) return true;
  if (/^\[[^\]]+\]$/.test(trimmed)) {
    const inner = trimmed.slice(1, -1).trim();
    if (isChordToken(inner)) return false;
    return true;
  }
  const clean = trimmed.replace(/[:#*\s]+$/g, '').trim();
  return clean.length > 0 && clean.length <= 40 && SECTION_WORDS.test(clean);
}

export function sectionLabel(line: string): string {
  const trimmed = line.trim();
  if (trimmed.startsWith('{')) {
    const inner = trimmed.replace(/^\{/, '').replace(/\}$/, '').trim();
    const comment = /^comment\s*:\s*(.*)$/i.exec(inner);
    if (comment) return comment[1].trim();
    return inner.replace(/^start_of_|^end_of_/i, '').replace(/_/g, ' ');
  }
  if (/^#+\s+/.test(trimmed)) return trimmed.replace(/^#+\s+/, '');
  return trimmed.replace(/^\[/, '').replace(/\]$/, '').replace(/[:#*]+$/g, '').trim();
}

interface ChordPosition {
  chord: string;
  index: number;
}

function chordPositions(chordLine: string): ChordPosition[] {
  const positions: ChordPosition[] = [];
  const re = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(chordLine))) {
    if (isChordToken(match[0])) positions.push({ chord: match[0], index: match.index });
  }
  return positions;
}

/**
 * Insere os acordes da linha de acordes dentro da linha de letra abaixo,
 * respeitando o índice de caractere de cada acorde.
 */
export function mergeChordLineWithLyric(chordLine: string, lyricLine: string): string {
  const positions = chordPositions(chordLine);
  if (!positions.length) return lyricLine;

  let out = '';
  let pos = 0;

  for (const { chord, index } of positions) {
    if (index > pos) {
      if (pos < lyricLine.length) {
        const end = Math.min(index, lyricLine.length);
        out += lyricLine.slice(pos, end);
        pos = end;
      }
      if (index > pos) {
        out += ' '.repeat(index - pos);
        pos = index;
      }
    }
    out += `[${chord}]`;
  }

  out += lyricLine.slice(pos);
  return out;
}

/**
 * Converte uma cifra em texto tradicional (acordes em cima, letra embaixo)
 * para ChordPro inline ("Quão [G]grande é o [Em7]meu Deus").
 *
 * - Preserva linhas que já estão em ChordPro.
 * - Preserva seções como {Verso}, [Refrão] e linhas em branco.
 * - Acordes que passam do fim da letra são preenchidos com espaços.
 */
export function convertPlainTextToChordPro(rawText: string): string {
  const lines = rawText.replace(/\r\n?/g, '\n').split('\n');
  const output: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      output.push('');
      continue;
    }

    // Já está em ChordPro, é seção ou diretiva: preserva.
    if (trimmed.startsWith('[') || trimmed.startsWith('{') || trimmed.startsWith('#')) {
      output.push(line.trimEnd());
      continue;
    }

    if (isChordLine(line)) {
      const next = lines[i + 1];
      const nextTrimmed = next ? next.trim() : '';
      const nextIsLyric =
        !!next &&
        !!nextTrimmed &&
        !isChordLine(next) &&
        !nextTrimmed.startsWith('[') &&
        !nextTrimmed.startsWith('{') &&
        !nextTrimmed.startsWith('#');

      if (nextIsLyric) {
        output.push(mergeChordLineWithLyric(line, next));
        i += 1;
      } else {
        output.push(line.trimEnd());
      }
      continue;
    }

    output.push(line.trimEnd());
  }

  return output.join('\n');
}

/** Divide uma linha ChordPro em segmentos (acorde + trecho de letra). */
export function splitChordSegments(line: string): ChordSegment[] {
  const segments: ChordSegment[] = [];
  const re = /\[([^\]]+)\]/g;
  let lastIndex = 0;
  let pendingChord = '';
  let match: RegExpExecArray | null;

  while ((match = re.exec(line))) {
    const text = line.slice(lastIndex, match.index);
    if (text.length || pendingChord) {
      segments.push({ chord: pendingChord, text });
    }
    pendingChord = match[1];
    lastIndex = match.index + match[0].length;
  }

  const rest = line.slice(lastIndex);
  if (rest.length || pendingChord) segments.push({ chord: pendingChord, text: rest });

  if (!segments.length) segments.push({ chord: '', text: line });
  return segments;
}

/** Converte ChordPro em blocos prontos para renderização. */
export function parseChordPro(content: string): SongBlock[] {
  const lines = (content || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks: SongBlock[] = [];

  for (const line of lines) {
    const trimmed = line.trim();

    if (!trimmed) {
      blocks.push({ type: 'blank' });
      continue;
    }

    if (METADATA_DIRECTIVE.test(trimmed)) continue;

    if (isSectionLine(line)) {
      blocks.push({ type: 'section', label: sectionLabel(line) });
      continue;
    }

    blocks.push({ type: 'line', segments: splitChordSegments(line) });
  }

  return blocks;
}

/** Remove apenas os acordes, mantendo a letra (e as seções) alinhadas. */
export function stripChords(content: string): string {
  return (content || '')
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/\[([^\]]+)\]/g, (_full, inner) => (isChordToken(inner) ? '' : `[${inner}]`))
        .replace(/[ \t]+$/g, ''),
    )
    .join('\n');
}

/** Extrai a letra limpa de uma cifra (útil para o campo lyrics_only). */
export function extractLyrics(content: string): string {
  const lines = stripChords(content).split('\n');
  const result: string[] = [];
  for (const line of lines) {
    if (!line.trim()) {
      if (result.length && result[result.length - 1] !== '') result.push('');
      continue;
    }
    if (isSectionLine(line)) {
      result.push(sectionLabel(line));
      continue;
    }
    result.push(line);
  }
  return result.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
