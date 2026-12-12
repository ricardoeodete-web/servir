import { isChordToken } from './chordproParser';

const SHARP_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const PITCH: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  'E#': 5,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
  Cb: 11,
  'B#': 0,
};

export const KEY_OPTIONS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb']);

export function keyPrefersFlats(key: string): boolean {
  return key.includes('b') || FLAT_KEYS.has(key);
}

function noteAt(pitch: number, preferFlats: boolean): string {
  const normalized = ((pitch % 12) + 12) % 12;
  return (preferFlats ? FLAT_NOTES : SHARP_NOTES)[normalized];
}

export function pitchOf(note: string): number | null {
  return PITCH[note] ?? null;
}

interface ParsedChord {
  root: string;
  quality: string;
  bass?: string;
}

export function parseChord(chord: string): ParsedChord | null {
  const match = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(chord.trim());
  if (!match) return null;
  return { root: match[1], quality: match[2] ?? '', bass: match[3] };
}

/** Transpõe um acorde, inclusive baixos invertidos (D/F# -> E/G#). */
export function transposeChord(chord: string, semitones: number, preferFlats = false): string {
  const target = ((semitones % 12) + 12) % 12;
  if (target === 0) return chord;
  if (!isChordToken(chord)) return chord;

  const parsed = parseChord(chord);
  if (!parsed) return chord;
  const rootPitch = pitchOf(parsed.root);
  if (rootPitch === null) return chord;

  const root = noteAt(rootPitch + target, preferFlats);
  let bass = '';
  if (parsed.bass) {
    const bassPitch = pitchOf(parsed.bass);
    if (bassPitch !== null) bass = `/${noteAt(bassPitch + target, preferFlats)}`;
  }
  return `${root}${parsed.quality}${bass}`;
}

/** Transpõe todas as cifras de um conteúdo ChordPro. */
export function transposeChordPro(
  content: string,
  semitones: number,
  preferFlats = false,
): string {
  if (!semitones) return content;
  return content.replace(/\[([^\]]+)\]/g, (full, inner: string) => {
    if (!isChordToken(inner)) return full; // preserva [Refrão], [Intro]...
    return `[${transposeChord(inner, semitones, preferFlats)}]`;
  });
}

/** Transpõe o tom (aceita apenas o campo raiz, ex.: "G", "Bb"). */
export function transposeKey(key: string, semitones: number, preferFlats?: boolean): string {
  const root = /^([A-G][#b]?)/.exec(key.trim());
  if (!root) return key;
  const useFlats = preferFlats ?? keyPrefersFlats(key);
  return transposeChord(root[1], semitones, useFlats);
}

/** Diferença em semitons entre dois tons (0 a 11). */
export function semitonesBetween(fromKey: string, toKey: string): number {
  const from = /^([A-G][#b]?)/.exec(fromKey)?.[1];
  const to = /^([A-G][#b]?)/.exec(toKey)?.[1];
  if (!from || !to) return 0;
  const a = pitchOf(from);
  const b = pitchOf(to);
  if (a === null || b === null) return 0;
  return ((b - a) % 12 + 12) % 12;
}

const COMMON_KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Nome do tom resultante após transportar N semitons. */
export function transposeKeyBy(fromKey: string, semitones: number): string {
  const root = /^([A-G][#b]?)/.exec(fromKey)?.[1];
  if (!root) return fromKey;
  const pitch = pitchOf(root);
  if (pitch === null) return fromKey;
  return COMMON_KEYS[(pitch + semitones + 120) % 12];
}
