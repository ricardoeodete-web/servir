/**
 * Busca híbrida de músicas.
 *
 * 1. O chamador busca primeiro no catálogo local/global (feito no store/UI).
 * 2. "Buscar na web" consulta o Deezer (via proxy do Vite) e o LRCLIB.
 * 3. O Cifra Club é consultado pelo autocomplete público (JSONP) e devolve o
 *    endereço exato da cifra + a letra, para preencher os links automaticamente.
 * 4. O YouTube é opcional e depende de VITE_YOUTUBE_API_KEY.
 */
import type { SongLinks } from '../types';

export interface WebSongResult {
  id: string;
  title: string;
  artist: string;
  coverUrl?: string;
  deezerUrl?: string;
  appleUrl?: string;
  cifraUrl?: string;
  previewUrl?: string;
  source: 'deezer' | 'lrclib' | 'itunes' | 'cifra' | 'manual';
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

/** Deezer não libera CORS; o modo JSONP funciona direto do navegador quando não há proxy. */
function deezerJsonp(query: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const cb = `__dz_${Date.now()}_${Math.floor(Math.random() * 1e5)}`;
    const script = document.createElement('script');
    const cleanup = () => {
      delete (window as any)[cb];
      script.remove();
    };
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('Deezer não respondeu'));
    }, 8000);
    (window as any)[cb] = (payload: unknown) => {
      window.clearTimeout(timer);
      cleanup();
      resolve(payload);
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      reject(new Error('Deezer bloqueado'));
    };
    script.src = `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=12&output=jsonp&callback=${cb}`;
    document.head.appendChild(script);
  });
}

/** iTunes Search: libera CORS e traz capa em alta resolução. */
export async function searchITunes(query: string, signal?: AbortSignal): Promise<WebSongResult[]> {
  const response = await fetch(
    `https://itunes.apple.com/search?media=music&entity=song&limit=10&country=BR&term=${encodeURIComponent(query)}`,
    { signal },
  );
  if (!response.ok) throw new Error(`iTunes respondeu ${response.status}`);
  const data = await response.json();
  const items: Array<Record<string, any>> = Array.isArray(data?.results) ? data.results : [];
  return items.map((item) => ({
    id: `itunes_${item.trackId}`,
    title: String(item.trackName ?? '').trim(),
    artist: String(item.artistName ?? '').trim(),
    coverUrl: item.artworkUrl100 ? String(item.artworkUrl100).replace('100x100bb', '600x600bb') : undefined,
    appleUrl: item.trackViewUrl ? String(item.trackViewUrl) : undefined,
    previewUrl: item.previewUrl || undefined,
    source: 'itunes' as const,
  }));
}

export const serviceSearchUrls = (query: string) => {
  const q = encodeURIComponent(query.trim());
  return {
    spotify: `https://open.spotify.com/search/${q}`,
    deezer: `https://www.deezer.com/search/${q}`,
    youtube: `https://www.youtube.com/results?search_query=${q}`,
    youtubeMusic: `https://music.youtube.com/search?q=${q}`,
    appleMusic: `https://music.apple.com/br/search?term=${q}`,
    amazonMusic: `https://music.amazon.com.br/search?keywords=${q}`,
    cifra: `https://www.cifraclub.com.br/?q=${q}`,
    lyrics: `https://www.letras.mus.br/?q=${q}`,
  };
};

/* ------------------------- Cifra Club (autocomplete) ------------------------- */

export interface CifraClubHit {
  title: string;
  artist: string;
  url: string;
  coverUrl?: string;
  lyrics?: string;
}

let cifraQueue: Promise<unknown> = Promise.resolve();

/** O autocomplete do Cifra Club só funciona por JSONP (callback fixo). */
function cifraJsonp(url: string): Promise<unknown> {
  const run = () =>
    new Promise<unknown>((resolve, reject) => {
      const w = window as unknown as { suggest_callback?: (payload: unknown) => void };
      const previous = w.suggest_callback;
      const script = document.createElement('script');
      let done = false;
      let timer = 0;
      const finish = (action: () => void) => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        if (previous) w.suggest_callback = previous;
        else delete w.suggest_callback;
        script.remove();
        action();
      };
      timer = window.setTimeout(() => finish(() => reject(new Error('Cifra Club não respondeu'))), 8000);
      w.suggest_callback = (payload: unknown) => finish(() => resolve(payload));
      script.onerror = () => finish(() => reject(new Error('Cifra Club bloqueado')));
      script.src = url;
      document.head.appendChild(script);
    });
  const next = cifraQueue.then(run, run);
  cifraQueue = next.catch(() => undefined);
  return next;
}

/** Busca a cifra exata no Cifra Club (endereço da página + letra). */
export async function searchCifraClub(query: string, limit = 8): Promise<CifraClubHit[]> {
  const url =
    'https://solr.sscdn.co/cc/cifraclub/autocomplete?q=' +
    encodeURIComponent(query.trim()) +
    `&limit=${limit}`;
  const payload = (await cifraJsonp(url)) as {
    response?: { docs?: Array<Record<string, unknown>> };
  };
  const docs = payload?.response?.docs ?? [];
  return docs
    .filter((doc) => String(doc.t ?? '') === '2' && doc.url && doc.dns)
    .map((doc) => ({
      title: String(doc.txt ?? '').trim(),
      artist: String(doc.art ?? '').trim(),
      url: `https://www.cifraclub.com.br/${doc.dns}/${doc.url}/`,
      coverUrl: doc.imgm ? String(doc.imgm) : undefined,
      lyrics: doc.letra ? String(doc.letra).replace(/\s{2,}/g, '\n').trim() : undefined,
    }));
}

/** Monta o pacote de links das plataformas: usa o endereço real quando existe. */
export function buildPlatformLinks(input: {
  title: string;
  artist: string;
  deezerUrl?: string;
  appleUrl?: string;
  cifraUrl?: string;
  youtubeUrl?: string;
}): SongLinks {
  const search = serviceSearchUrls(`${input.title} ${input.artist}`.trim());
  const links: SongLinks = {
    spotify: search.spotify,
    youtubeMusic: search.youtubeMusic,
    amazonMusic: search.amazonMusic,
    lyrics: search.lyrics,
  };
  if (input.deezerUrl) links.deezer = input.deezerUrl;
  if (input.appleUrl) links.appleMusic = input.appleUrl;
  if (input.cifraUrl) links.cifra = input.cifraUrl;
  if (input.youtubeUrl) links.youtube = input.youtubeUrl;
  return links;
}

const scoreMatch = (title: string, artist: string, item: { title: string; artist: string }) => {
  const t = normalizeForCompare(title);
  const a = normalizeForCompare(artist);
  const it = normalizeForCompare(item.title);
  const ia = normalizeForCompare(item.artist);
  let score = 0;
  if (it === t) score += 4;
  else if (it.includes(t) || t.includes(it)) score += 2;
  if (a && ia) {
    if (ia === a) score += 3;
    else if (ia.includes(a) || a.includes(ia)) score += 1;
  }
  return score;
};

/**
 * Resolve os links de uma música a partir do título/artista: procura no
 * Cifra Club, Deezer e iTunes e devolve tudo preenchido.
 */
export async function resolveSongLinks(
  title: string,
  artist: string,
  signal?: AbortSignal,
): Promise<{ links: SongLinks; coverUrl?: string; lyrics?: string }> {
  const query = `${title} ${artist}`.trim();
  const [cifra, deezer, itunes] = await Promise.allSettled([
    searchCifraClub(query),
    searchDeezer(query, signal),
    searchITunes(query, signal),
  ]);

  const cifraHit =
    cifra.status === 'fulfilled' && cifra.value.length
      ? [...cifra.value].sort((a, b) => scoreMatch(title, artist, b) - scoreMatch(title, artist, a))[0]
      : undefined;
  const deezerHit =
    deezer.status === 'fulfilled' && deezer.value.length
      ? [...deezer.value].sort((a, b) => scoreMatch(title, artist, b) - scoreMatch(title, artist, a))[0]
      : undefined;
  const itunesHit =
    itunes.status === 'fulfilled' && itunes.value.length
      ? [...itunes.value].sort((a, b) => scoreMatch(title, artist, b) - scoreMatch(title, artist, a))[0]
      : undefined;

  return {
    links: buildPlatformLinks({
      title,
      artist,
      deezerUrl: deezerHit?.deezerUrl,
      appleUrl: itunesHit?.appleUrl,
      cifraUrl: cifraHit?.url,
    }),
    coverUrl: deezerHit?.coverUrl || itunesHit?.coverUrl || cifraHit?.coverUrl,
    lyrics: cifraHit?.lyrics,
  };
}

export async function searchDeezer(
  query: string,
  signal?: AbortSignal,
): Promise<WebSongResult[]> {
  let data: any;
  try {
    const response = await fetch(`/api/deezer/search?q=${encodeURIComponent(query)}&limit=12`, { signal });
    if (!response.ok) throw new Error(`Deezer respondeu ${response.status}`);
    data = await response.json();
  } catch {
    data = await deezerJsonp(query);
  }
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

/** Busca paralela no Deezer, LRCLIB, iTunes e Cifra Club, priorizando o Deezer. */
export async function searchWebMusic(
  query: string,
  signal?: AbortSignal,
): Promise<{ results: WebSongResult[]; errors: string[] }> {
  const errors: string[] = [];
  const [deezer, lrclib, itunes, cifra] = await Promise.allSettled([
    searchDeezer(query, signal),
    searchLRCLIB(query, signal),
    searchITunes(query, signal),
    searchCifraClub(query),
  ]);

  if (deezer.status === 'rejected' && itunes.status === 'rejected')
    errors.push('Não foi possível consultar Deezer e iTunes (a internet pode estar bloqueada aqui).');

  const results: WebSongResult[] = [];
  const seen = new Set<string>();

  const pushResult = (result: WebSongResult) => {
    const key = `${normalizeForCompare(result.title)}|${normalizeForCompare(result.artist)}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push(result);
  };

  if (deezer.status === 'fulfilled') deezer.value.forEach(pushResult);
  if (itunes.status === 'fulfilled') {
    for (const result of results) {
      if (result.coverUrl) continue;
      const match = itunes.value.find(
        (item) => normalizeForCompare(item.title) === normalizeForCompare(result.title),
      );
      if (match?.coverUrl) result.coverUrl = match.coverUrl;
    }
    itunes.value.forEach(pushResult);
  }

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

  if (cifra.status === 'fulfilled') {
    const cifraHits = cifra.value;
    // Liga cada resultado ao endereço exato da cifra (link automático).
    for (const result of results) {
      if (result.cifraUrl) continue;
      const match = [...cifraHits]
        .filter((hit) => scoreMatch(result.title, result.artist, hit) > 0)
        .sort((a, b) => scoreMatch(result.title, result.artist, b) - scoreMatch(result.title, result.artist, a))[0];
      if (match) {
        result.cifraUrl = match.url;
        if (!result.plainLyrics && match.lyrics) result.plainLyrics = match.lyrics;
        if (!result.coverUrl && match.coverUrl) result.coverUrl = match.coverUrl;
      }
    }
    // Músicas que só existem no Cifra Club entram como resultado próprio.
    for (const hit of cifraHits) {
      pushResult({
        id: `cifra_${normalizeForCompare(`${hit.artist} ${hit.title}`).replace(/\s+/g, '-')}`,
        title: hit.title,
        artist: hit.artist,
        coverUrl: hit.coverUrl,
        cifraUrl: hit.url,
        source: 'cifra',
        plainLyrics: hit.lyrics,
      });
    }
  } else {
    errors.push('Cifra Club não respondeu agora — os links das outras plataformas continuam disponíveis.');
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
