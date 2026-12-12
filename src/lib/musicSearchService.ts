/**
 * Busca híbrida de músicas.
 *
 * 1. O chamador busca primeiro no catálogo local/global (feito no store/UI).
 * 2. "Buscar na web" consulta o Deezer (via proxy do Vite) e o LRCLIB.
 * 3. O YouTube é opcional e depende de VITE_YOUTUBE_API_KEY.
 */

export interface WebSongResult {
  id: string;
  title: string;
  artist: string;
  coverUrl?: string;
  deezerUrl?: string;
  previewUrl?: string;
  source: 'deezer' | 'lrclib';
  plainLyrics?: string;
}

export interface LyricsResult {
  plainLyrics: string;
  title?: string;
  artist?: string;
}

export function debounce<Args extends unknown[]>(
  fn: (...args: Args) => void,
  waitMs: number,
): (...args: Args) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: Args) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), waitMs);
  };
}

function normalizeForCompare(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function searchDeezer(
  query: string,
  signal?: AbortSignal,
): Promise<WebSongResult[]> {
  const url = `/api/deezer/search?q=${encodeURIComponent(query)}&limit=12`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Deezer respondeu ${response.status}`);
  const data = await response.json();
  const items: Array<Record<string, any>> = Array.isArray(data?.data) ? data.data : [];
  return items.map((item) => ({
    id: `deezer_${item.id}`,
    title: String(item.title ?? '').trim(),
    artist: String(item.artist?.name ?? '').trim(),
    coverUrl: item.album?.cover_medium || item.album?.cover || undefined,
    deezerUrl: item.link || (item.id ? `https://www.deezer.com/track/${item.id}` : undefined),
    previewUrl: item.preview || undefined,
    source: 'deezer' as const,
  }));
}

export async function searchLRCLIB(
  query: string,
  signal?: AbortSignal,
): Promise<WebSongResult[]> {
  const url = `https://lrclib.net/api/search?q=${encodeURIComponent(query)}`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`LRCLIB respondeu ${response.status}`);
  const data = await response.json();
  const items: Array<Record<string, any>> = Array.isArray(data) ? data : [];
  return items
    .filter((item) => item.trackName)
    .slice(0, 10)
    .map((item) => ({
      id: `lrclib_${item.id}`,
      title: String(item.trackName).trim(),
      artist: String(item.artistName ?? '').trim(),
      source: 'lrclib' as const,
      plainLyrics: item.plainLyrics || undefined,
    }));
}

/** Busca paralela no Deezer e no LRCLIB, priorizando o Deezer. */
export async function searchWebMusic(
  query: string,
  signal?: AbortSignal,
): Promise<{ results: WebSongResult[]; errors: string[] }> {
  const errors: string[] = [];
  const [deezer, lrclib] = await Promise.allSettled([
    searchDeezer(query, signal),
    searchLRCLIB(query, signal),
  ]);

  if (deezer.status === 'rejected') errors.push('Não foi possível consultar o Deezer.');
  if (lrclib.status === 'rejected') errors.push('Não foi possível consultar o LRCLIB.');

  const results: WebSongResult[] = [];
  const seen = new Set<string>();

  const pushResult = (result: WebSongResult) => {
    const key = `${normalizeForCompare(result.title)}|${normalizeForCompare(result.artist)}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push(result);
  };

  if (deezer.status === 'fulfilled') deezer.value.forEach(pushResult);

  if (lrclib.status === 'fulfilled') {
    const lrclibItems = lrclib.value;
    // Enriquecer resultados do Deezer com a letra do LRCLIB.
    for (const result of results) {
      if (result.plainLyrics) continue;
      const match = lrclibItems.find(
        (item) =>
          normalizeForCompare(item.title) === normalizeForCompare(result.title) &&
          (!result.artist ||
            normalizeForCompare(item.artist).includes(normalizeForCompare(result.artist)) ||
            normalizeForCompare(result.artist).includes(normalizeForCompare(item.artist))),
      );
      if (match?.plainLyrics) result.plainLyrics = match.plainLyrics;
    }
    lrclibItems.forEach(pushResult);
  }

  return { results, errors };
}

/** Busca a letra limpa de uma música no LRCLIB. */
export async function fetchLyrics(
  title: string,
  artist: string,
  signal?: AbortSignal,
): Promise<LyricsResult | null> {
  const query = encodeURIComponent(`${title} ${artist}`.trim());
  const response = await fetch(`https://lrclib.net/api/search?q=${query}`, { signal });
  if (!response.ok) return null;
  const data = await response.json();
  if (!Array.isArray(data) || !data.length) return null;

  const normalizedTitle = normalizeForCompare(title);
  const normalizedArtist = normalizeForCompare(artist);
  const ranked = [...data].sort((a, b) => {
    const aScore =
      (normalizeForCompare(a.trackName ?? '') === normalizedTitle ? 2 : 0) +
      (normalizeForCompare(a.artistName ?? '').includes(normalizedArtist) ? 1 : 0);
    const bScore =
      (normalizeForCompare(b.trackName ?? '') === normalizedTitle ? 2 : 0) +
      (normalizeForCompare(b.artistName ?? '').includes(normalizedArtist) ? 1 : 0);
    return bScore - aScore;
  });

  const best = ranked.find((item) => item.plainLyrics) ?? ranked[0];
  if (!best?.plainLyrics) return null;
  return {
    plainLyrics: best.plainLyrics,
    title: best.trackName,
    artist: best.artistName,
  };
}

/** YouTube Data API v3 — opcional, habilitado por variável de ambiente. */
export async function fetchYouTubeLink(
  query: string,
  signal?: AbortSignal,
): Promise<string | null> {
  const key = import.meta.env.VITE_YOUTUBE_API_KEY;
  if (!key) return null;
  try {
    const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=1&q=${encodeURIComponent(
      query,
    )}&key=${encodeURIComponent(key)}`;
    const response = await fetch(url, { signal });
    if (!response.ok) return null;
    const data = await response.json();
    const videoId = data?.items?.[0]?.id?.videoId;
    return videoId ? `https://www.youtube.com/watch?v=${videoId}` : null;
  } catch {
    return null;
  }
}
