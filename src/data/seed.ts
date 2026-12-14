import type {
  Assignment,
  BlockedDate,
  ChurchEvent,
  ChurchSong,
  Department,
  EventNeed,
  EventStatus,
  GlobalSong,
  MoodEntry,
  AppNotification,
  Position,
  Tag,
  Team,
  SetlistItem,
  Settings,
  Volunteer,
} from '../types';
import { extractLyrics } from '../lib/chordproParser';
import { addDaysISO, todayISO, uid } from '../lib/utils';

export const ORG_ID = 'org_servir';
export const TODAY = todayISO();

export const settings: Settings = {
  orgName: 'Igreja Amor e Fé',
  maxOneEventPerDay: true,
  autoConfirm: false,
  allowSwaps: true,
  swapNoticeHours: 24,
  reminderHours: 18,
  autoReminders: true,
  reminder1Hours: 32,
  reminder2Hours: 10,
  whatsapp: true,
  publicRanking: false,
  primaryColor: '#6c4cf1',
  areasEnabled: false,
  roleValidation: true,
  triage: true,
  formRoleSelection: true,
  qrCheckin: true,
  adminIds: [],
  volunteerScheduleAccess: false,
  language: 'pt-BR',
  country: 'BR',
  timezone: 'America/Sao_Paulo',
};

export const notifications: AppNotification[] = [
  { id: 'ntf-1', subject: 'O bloqueio de datas mudou 📅', body: 'Mariana Souza atualizou as datas em que não pode servir (2 data(s) bloqueada(s)).', kind: 'bloqueio', read: true, createdAt: '2026-12-08T21:28:00-03:00' },
  { id: 'ntf-2', subject: 'Olá, Daniel 👀', body: 'Existem 3 vagas sem voluntário nas escalas dos próximos 15 dias. Que tal rodar a escala automática?', kind: 'aviso', read: false, createdAt: '2026-12-02T02:36:00-03:00' },
  { id: 'ntf-3', subject: 'Escala automática', body: '12 voluntário(s) foram escalados em 3 evento(s).', kind: 'escala', read: false, createdAt: '2026-11-28T08:56:00-03:00' },
  { id: 'ntf-4', subject: 'Verificação de indisponibilidade', body: 'Pedimos aos voluntários que informem as datas em que não poderão servir em dezembro.', kind: 'disponibilidade', read: true, createdAt: '2026-11-24T14:33:00-03:00' },
  { id: 'ntf-5', subject: 'Escala automática', body: '9 voluntário(s) foram escalados em 2 evento(s).', kind: 'escala', read: true, createdAt: '2026-10-27T22:13:00-03:00' },
]; 

export const teams: Team[] = [
  { id: 'team-banda', name: 'Banda de domingo', departmentId: 'louvor', volunteerIds: ['v1', 'v2', 'v4', 'v5', 'v6'] },
  { id: 'team-transmissao', name: 'Equipe de transmissão', departmentId: 'midia', volunteerIds: ['v7', 'v8', 'v9'] },
];

export const tags: Tag[] = [
  { id: 'tag-experiente', name: 'Experiente', color: '#7c3aed', scope: 'voluntarios' },
  { id: 'tag-novo', name: 'Novo', color: '#0ea5e9', scope: 'voluntarios' },
  { id: 'tag-kids', name: 'Kids', color: '#10b981', scope: 'voluntarios' },
  { id: 'tag-vocal', name: 'Vocal', color: '#f59e0b', scope: 'voluntarios' },
  { id: 'tag-adoracao', name: 'Adoração', color: '#6c4cf1', scope: 'musicas' },
  { id: 'tag-celebracao', name: 'Celebração', color: '#c2410c', scope: 'musicas' },
];

export const departments: Department[] = [
  {
    id: 'louvor',
    name: 'Louvor',
    color: '#7c3aed',
    icon: 'music',
    description: 'Música e adoração',
    leaderIds: ['v1'],
    canScheduleMusic: true,
  },
  { id: 'midia', name: 'Mídia', color: '#0ea5e9', icon: 'video', description: 'Som, projeção e transmissão', leaderIds: [], canScheduleMusic: false },
  { id: 'recepcao', name: 'Recepção', color: '#f59e0b', icon: 'users', description: 'Acolhimento e apoio', leaderIds: [], canScheduleMusic: false },
  { id: 'infantil', name: 'Infantil', color: '#10b981', icon: 'heart', description: 'Ministério com crianças', leaderIds: [], canScheduleMusic: false },
];

export const positions: Position[] = [
  { id: 'vocal', name: 'Vocal', departmentId: 'louvor', description: 'Conduzir o louvor e apoiar a igreja na adoração.' },
  { id: 'violao', name: 'Violão', departmentId: 'louvor', description: 'Acompanhar o repertório no violão.' },
  { id: 'teclado', name: 'Teclado', departmentId: 'louvor', description: 'Sustentar a harmonia e os arranjos.' },
  { id: 'bateria', name: 'Bateria', departmentId: 'louvor', description: 'Marcar o ritmo e conduzir a dinâmica.' },
  { id: 'baixo', name: 'Baixo', departmentId: 'louvor', description: 'Sustentar a base harmônica.' },
  { id: 'mesa', name: 'Mesa de som', departmentId: 'midia', description: 'Operar som e monitorar microfones.' },
  { id: 'projecao', name: 'Projeção', departmentId: 'midia', description: 'Projetar letras, avisos e mídias no telão.' },
  { id: 'camera', name: 'Câmera', departmentId: 'midia', description: 'Operar câmeras do culto.' },
  { id: 'transmissao', name: 'Transmissão', departmentId: 'midia', description: 'Acompanhar a transmissão ao vivo.' },
  { id: 'recepcao', name: 'Recepção', departmentId: 'recepcao', description: 'Receber visitantes e orientar o público.' },
  { id: 'estacionamento', name: 'Estacionamento', departmentId: 'recepcao', description: 'Organizar o acesso e o estacionamento.' },
  { id: 'cafe', name: 'Café', departmentId: 'recepcao', description: 'Preparar e servir o café da comunidade.' },
  { id: 'bercario', name: 'Berçário', departmentId: 'infantil', description: 'Cuidar das crianças de 0 a 2 anos.' },
  { id: 'infantil1', name: 'Infantil 1', departmentId: 'infantil', description: 'Aula para crianças de 3 a 5 anos.' },
  { id: 'infantil2', name: 'Infantil 2', departmentId: 'infantil', description: 'Aula para crianças de 6 a 8 anos.' },
];

const blocked = (offset: number, reason: string): BlockedDate => ({
  date: addDaysISO(TODAY, offset),
  reason,
});

export const volunteers: Volunteer[] = [
  {
    id: 'v1', name: 'Ana Beatriz Lima', email: 'ana@servir.app', phone: '(11) 98811-0101',
    birthday: '12-15', departmentIds: ['louvor'], positionIds: ['vocal', 'teclado'],
    tags: ['Experiente', 'Vocal'], stage: 'validado', active: true, points: 340,
    joinedAt: '2023-02-12', blockedDates: [blocked(16, 'Viagem em família')],
  },
  {
    id: 'v2', name: 'Lucas Ferreira', email: 'lucas@servir.app', phone: '(11) 98811-0202',
    birthday: '03-08', departmentIds: ['louvor'], positionIds: ['violao', 'vocal'],
    tags: ['Violão', 'Experiente'], stage: 'validado', active: true, points: 290,
    joinedAt: '2023-04-02', blockedDates: [],
  },
  {
    id: 'v3', name: 'Mariana Souza', email: 'mariana@servir.app', phone: '(11) 98811-0303',
    birthday: '12-03', departmentIds: ['louvor'], positionIds: ['vocal'],
    tags: ['Vocal'], stage: 'validado', active: true, points: 260,
    joinedAt: '2023-08-19', blockedDates: [],
  },
  {
    id: 'v4', name: 'Pedro Henrique', email: 'pedro@servir.app', phone: '(11) 98811-0404',
    birthday: '07-21', departmentIds: ['louvor'], positionIds: ['bateria'],
    tags: ['Bateria'], stage: 'validado', active: true, points: 210,
    joinedAt: '2024-01-14', blockedDates: [],
  },
  {
    id: 'v5', name: 'Camila Lima', email: 'camila@servir.app', phone: '(11) 98811-0505',
    birthday: '09-30', departmentIds: ['louvor'], positionIds: ['teclado', 'vocal'],
    tags: ['Teclado'], stage: 'validado', active: true, points: 190,
    joinedAt: '2024-03-10', blockedDates: [],
  },
  {
    id: 'v6', name: 'Marcos Vieira', email: 'marcos@servir.app', phone: '(11) 98811-0606',
    birthday: '01-12', departmentIds: ['louvor'], positionIds: ['baixo'],
    tags: ['Baixo'], stage: 'validado', active: true, points: 160,
    joinedAt: '2024-06-22', blockedDates: [],
  },
  {
    id: 'v7', name: 'Rafael Costa', email: 'rafael@servir.app', phone: '(11) 98811-0707',
    birthday: '12-27', departmentIds: ['midia'], positionIds: ['mesa', 'transmissao'],
    tags: ['Técnico', 'Experiente'], stage: 'validado', active: true, points: 310,
    joinedAt: '2023-01-08', blockedDates: [blocked(5, 'Compromisso pessoal')],
  },
  {
    id: 'v8', name: 'Juliana Alves', email: 'juliana@servir.app', phone: '(11) 98811-0808',
    birthday: '05-18', departmentIds: ['midia'], positionIds: ['projecao'],
    tags: ['Projeção'], stage: 'validado', active: true, points: 240,
    joinedAt: '2023-09-03', blockedDates: [blocked(9, 'Viagem de trabalho')],
  },
  {
    id: 'v9', name: 'Bruno Martins', email: 'bruno@servir.app', phone: '(11) 98811-0909',
    birthday: '11-02', departmentIds: ['midia'], positionIds: ['camera', 'transmissao'],
    tags: ['Câmera'], stage: 'validado', active: true, points: 170,
    joinedAt: '2024-02-18', blockedDates: [],
  },
  {
    id: 'v10', name: 'Débora Nunes', email: 'debora@servir.app', phone: '(11) 98811-1010',
    birthday: '02-14', departmentIds: ['recepcao'], positionIds: ['recepcao', 'cafe'],
    tags: ['Recepção', 'Experiente'], stage: 'validado', active: true, points: 250,
    joinedAt: '2023-05-07', blockedDates: [],
  },
  {
    id: 'v11', name: 'Thiago Rocha', email: 'thiago@servir.app', phone: '(11) 98811-1111',
    birthday: '08-09', departmentIds: ['recepcao'], positionIds: ['estacionamento'],
    tags: ['Estacionamento'], stage: 'validado', active: true, points: 140,
    joinedAt: '2024-07-28', blockedDates: [],
  },
  {
    id: 'v12', name: 'Priscila Mota', email: 'priscila@servir.app', phone: '(11) 98811-1212',
    birthday: '12-08', departmentIds: ['recepcao'], positionIds: ['recepcao', 'cafe'],
    tags: ['Café'], stage: 'validado', active: true, points: 220,
    joinedAt: '2023-11-11', blockedDates: [],
  },
  {
    id: 'v13', name: 'Samuel Dias', email: 'samuel@servir.app', phone: '(11) 98811-1313',
    birthday: '04-25', departmentIds: ['infantil'], positionIds: ['infantil1', 'infantil2'],
    tags: ['Kids', 'Professor'], stage: 'validado', active: true, points: 200,
    joinedAt: '2024-01-21', blockedDates: [blocked(19, 'Faculdade')],
  },
  {
    id: 'v14', name: 'Letícia Prado', email: 'leticia@servir.app', phone: '(11) 98811-1414',
    birthday: '10-11', departmentIds: ['infantil'], positionIds: ['bercario', 'infantil1'],
    tags: ['Kids', 'Berçário'], stage: 'validado', active: true, points: 230,
    joinedAt: '2023-06-17', blockedDates: [],
  },
  {
    id: 'v15', name: 'Gabriel Ramos', email: 'gabriel@servir.app', phone: '(11) 98811-1515',
    birthday: '06-30', departmentIds: ['infantil'], positionIds: ['infantil2'],
    tags: ['Kids', 'Novo'], stage: 'a_validar', active: true, points: 120,
    joinedAt: '2025-10-05', blockedDates: [],
  },
  {
    id: 'v16', name: 'Rebeca Antunes', email: 'rebeca@servir.app', phone: '(11) 98811-1616',
    birthday: '12-22', departmentIds: ['louvor'], positionIds: ['vocal'],
    tags: ['Adolescentes', 'Vocal'], stage: 'triagem', active: true, points: 90,
    joinedAt: '2026-11-20', blockedDates: [],
  },
  {
    id: 'v17', name: 'Jonas Ribeiro', email: 'jonas@servir.app', phone: '(11) 98811-1717',
    birthday: '02-03', departmentIds: ['recepcao'], positionIds: ['estacionamento'],
    tags: ['Novo'], stage: 'triagem', active: true, points: 40,
    joinedAt: '2026-12-01', blockedDates: [],
  },
];

const chords = {
  tuaPresenca: `{Verso 1}
[G]Tua presença é o meu a[D/F#]brigo
[Em7]Teu amor me envolve [C9]outra vez
[G]Não há lugar que eu queira [D/F#]estar
[Em7]Se não for junto de [C9]Ti

{Refrão}
[C9]Santo, santo é o Teu [G]nome
[C9]Toda a terra canta a [D]Ti
[C9]Meu coração se rende a [G]Ti
[Em7]Para sempre, [D]só a [C9]Ti`,
  santoNome: `{Verso}
[D]Santo é o Teu [A/C#]nome
[Bm7]Digno de louvor [G]é
[D]Toda a criação [A]canta
[Bm7]Glória ao Rei dos [G]reis

{Refrão}
[G]Santo, [A]santo, [D]santo
[G]É o Senhor [A]dos exércitos [D]
[G]Santo, [A]santo, [D]santo
[Bm7]Toda a terra [A]canta a [G]Ti`,
  coracao: `{Verso 1}
[C]Meu coração Te a[G/B]dora
[Am7]Minha alma canta a [F]Ti
[C]Em cada novo a[G/B]manhecer
[Am7]Tua fidelidade [F]vejo em mim

{Refrão}
[F]Tu és tudo o que eu [C]preciso
[G]Tu és tudo o que eu [Am]quero
[F]Meu coração Te a[C]dora
[G]Para sempre, Senhor`,
  noiteSanta: `{Intro}
[F] [C/E] [Dm7] [Bb]

{Verso 1}
[F]Noite santa, noite de a[C/E]mor
[Dm7]Uma estrela brilha sobre [Bb]Belém
[F]Um menino nasce entre [C/E]nós
[Dm7]O Salvador do mundo [Bb]vem

{Refrão}
[Bb]Glória a Deus nas altu[C]ras
[F]Paz na terra aos ho[A7]mens
[Bb]Glória a Deus nas altu[C]ras
[F]Cristo nasceu para [Bb]nós`,
  ressuscitou: `{Verso}
[A]A pedra foi removi[E/G#]da
[F#m7]O túmulo está va[D]zio
[A]A morte foi venci[E/G#]da
[F#m7]Ressuscitou o Se[D]nhor

{Refrão}
[A]Ressuscitou, ressusci[E]tou
[F#m7]Vive para sempre, [D]vivo está
[A]Ressuscitou, ressusci[E]tou
[F#m7]Cristo é Senhor, [D]Aleluia`,
  cordeiro: `{Verso}
[Bb]Cordeiro de Deus que tira o [F/A]pecado
[Gm7]Digno de honra, poder e lou[Eb]vor
[Bb]Sangue precioso que nos [F/A]lavou
[Gm7]Nova aliança de a[Eb]mor

{Refrão}
[Eb]Santo, santo, [Bb]santo
[Eb]Cordeiro que [F]venceu
[Eb]Santo, santo, [Bb]santo
[Gm7]Reina em nós, [F]Senhor`,
};

function churchSong(
  id: string,
  title: string,
  preferred_key: string,
  content: string,
  tags: string[],
  times_played: number,
  lastOffset: number,
  links: ChurchSong['links'] = {},
): ChurchSong {
  return {
    id,
    organization_id: ORG_ID,
    title,
    artist: 'Comunidade Servir (demo)',
    preferred_key,
    chordpro_content: content,
    lyrics_only: extractLyrics(content),
    links,
    tags,
    times_played,
    last_played_at: addDaysISO(TODAY, lastOffset),
  };
}

export const songs: ChurchSong[] = [
  churchSong('song1', 'Tua Presença', 'G', chords.tuaPresenca, ['Adoração', 'Abertura'], 18, -5, {
    youtube: 'https://www.youtube.com/results?search_query=tua+presenca+louvor',
    spotify: 'https://open.spotify.com/search/tua%20presen%C3%A7a',
    deezer: 'https://www.deezer.com/search/tua%20presen%C3%A7a',
    lyrics: 'https://www.letras.mus.br/',
  }),
  churchSong('song2', 'Santo é o Teu Nome', 'D', chords.santoNome, ['Adoração', 'Ceia'], 12, -12, {
    youtube: 'https://www.youtube.com/results?search_query=santo+e+o+teu+nome',
    spotify: 'https://open.spotify.com/search/santo%20%C3%A9%20o%20teu%20nome',
  }),
  churchSong('song3', 'Meu Coração Te Adora', 'C', chords.coracao, ['Adoração', 'Jovens'], 9, -2, {
    youtube: 'https://www.youtube.com/results?search_query=meu+coracao+te+adora',
    deezer: 'https://www.deezer.com/search/meu%20cora%C3%A7%C3%A3o%20te%20adora',
  }),
  churchSong('song4', 'Noite Santa', 'F', chords.noiteSanta, ['Natal', 'Cantata'], 4, -26, {
    youtube: 'https://www.youtube.com/results?search_query=noite+santa+cantata',
  }),
  churchSong('song5', 'Ressuscitou', 'A', chords.ressuscitou, ['Páscoa', 'Celebração'], 7, -19, {
    spotify: 'https://open.spotify.com/search/ressuscitou',
    youtube: 'https://www.youtube.com/results?search_query=ressuscitou+louvor',
  }),
  churchSong('song6', 'Cordeiro de Deus', 'Bb', chords.cordeiro, ['Ceia', 'Adoração'], 11, -5, {
    youtube: 'https://www.youtube.com/results?search_query=cordeiro+de+deus+louvor',
    lyrics: 'https://www.letras.mus.br/',
  }),
];

/** Cache local do catálogo compartilhado (preenchido pelas buscas na web). */
export const globalSongsSeed: GlobalSong[] = [];

export function toSetlistItem(song: ChurchSong): SetlistItem {
  return {
    id: uid('set'),
    songId: song.id,
    title: song.title,
    artist: song.artist,
    key: song.preferred_key,
    chordpro_content: song.chordpro_content,
    lyrics_only: song.lyrics_only,
    links: { ...song.links },
    cover_url: song.cover_url,
    tags: [...song.tags],
  };
}

const noteForPosition = (positionId: string): string | undefined => {
  if (positionId === 'bercario') return 'Berçário · 0 a 2 anos';
  if (positionId === 'infantil1') return 'Sala 3 a 5 anos';
  if (positionId === 'infantil2') return 'Sala 6 a 8 anos';
  if (positionId === 'estacionamento') return 'Portão principal';
  if (positionId === 'projecao') return 'Telão principal';
  return undefined;
};

function buildNeeds(departmentIds: string[]): EventNeed[] {
  const needs: EventNeed[] = [];
  for (const position of positions) {
    if (!departmentIds.includes(position.departmentId)) continue;
    const count = position.id === 'vocal' || position.id === 'recepcao' ? 2 : 1;
    needs.push({ positionId: position.id, count, note: noteForPosition(position.id) });
  }
  return needs;
}

interface EventSpec {
  offset: number;
  title: string;
  startTime: string;
  endTime: string;
  location: string;
  departmentIds: string[];
  status: EventStatus;
  fill: 'full' | 'half' | 'none';
  seriesId?: string;
  notes?: string;
  dressCode?: string;
  setlist?: string[];
  timeline?: boolean;
}

const ALL_DEPTS = ['louvor', 'midia', 'recepcao', 'infantil'];

const specs: EventSpec[] = [
  { offset: -26, title: 'Culto de Domingo', startTime: '09:00', endTime: '11:00', location: 'Templo Principal', departmentIds: ALL_DEPTS, status: 'concluida', fill: 'full', seriesId: 'serie_domingo' },
  { offset: -19, title: 'Culto de Domingo', startTime: '09:00', endTime: '11:00', location: 'Templo Principal', departmentIds: ALL_DEPTS, status: 'concluida', fill: 'full', seriesId: 'serie_domingo' },
  { offset: -12, title: 'Culto de Domingo', startTime: '09:00', endTime: '11:00', location: 'Templo Principal', departmentIds: ALL_DEPTS, status: 'concluida', fill: 'full', seriesId: 'serie_domingo' },
  { offset: -5, title: 'Culto de Domingo', startTime: '09:00', endTime: '11:00', location: 'Templo Principal', departmentIds: ALL_DEPTS, status: 'concluida', fill: 'full', seriesId: 'serie_domingo' },
  { offset: -2, title: 'Culto de Oração', startTime: '19:30', endTime: '21:00', location: 'Templo Principal', departmentIds: ['louvor', 'midia', 'recepcao'], status: 'concluida', fill: 'full', seriesId: 'serie_oracao' },
  {
    offset: 0, title: 'Culto de Oração', startTime: '19:30', endTime: '21:00', location: 'Templo Principal',
    departmentIds: ['louvor', 'midia', 'recepcao'], status: 'publicada', fill: 'full', seriesId: 'serie_oracao',
    notes: 'Culto de oração e intercessão. Chegar 30 minutos antes.',
    dressCode: 'Casual',
  },
  {
    offset: 2, title: 'Culto de Domingo', startTime: '09:00', endTime: '11:00', location: 'Templo Principal',
    departmentIds: ALL_DEPTS, status: 'publicada', fill: 'full', seriesId: 'serie_domingo',
    notes: 'Culto da família. Recepção abre às 08:20.',
    dressCode: 'Camiseta da igreja',
    setlist: ['song1', 'song6', 'song2'],
    timeline: true,
  },
  {
    offset: 5, title: 'Culto de Oração', startTime: '19:30', endTime: '21:00', location: 'Templo Principal',
    departmentIds: ['louvor', 'midia', 'recepcao'], status: 'publicada', fill: 'half', seriesId: 'serie_oracao',
    dressCode: 'Casual',
  },
  {
    offset: 9, title: 'Culto de Domingo', startTime: '09:00', endTime: '11:00', location: 'Templo Principal',
    departmentIds: ALL_DEPTS, status: 'rascunho', fill: 'none', seriesId: 'serie_domingo',
    notes: 'Ainda em pré-escala. Use a escala automática para preencher.',
  },
  {
    offset: 12, title: 'Ensaio Geral de Louvor', startTime: '20:00', endTime: '21:30', location: 'Sala de Ensaio',
    departmentIds: ['louvor'], status: 'publicada', fill: 'half', seriesId: 'serie_ensaio',
  },
  {
    offset: 16, title: 'Culto de Domingo', startTime: '09:00', endTime: '11:00', location: 'Templo Principal',
    departmentIds: ALL_DEPTS, status: 'publicada', fill: 'half', seriesId: 'serie_domingo',
    dressCode: 'Camiseta da igreja', setlist: ['song3', 'song5'],
  },
  {
    offset: 19, title: 'Culto de Jovens', startTime: '19:30', endTime: '21:30', location: 'Auditório',
    departmentIds: ['louvor', 'midia', 'recepcao'], status: 'rascunho', fill: 'half',
  },
  {
    offset: 23, title: 'Culto de Domingo', startTime: '09:00', endTime: '11:00', location: 'Templo Principal',
    departmentIds: ALL_DEPTS, status: 'rascunho', fill: 'none', seriesId: 'serie_domingo',
  },
];

const eligibleForPosition = (positionId: string, date: string): Volunteer[] =>
  volunteers.filter(
    (v) =>
      v.active &&
      v.stage === 'validado' &&
      v.positionIds.includes(positionId) &&
      !v.blockedDates.some((b) => b.date === date),
  );

function seedAssignments(
  needs: EventNeed[],
  date: string,
  fill: 'full' | 'half' | 'none',
  past: boolean,
): Assignment[] {
  if (fill === 'none') return [];
  const used = new Set<string>();
  const assignments: Assignment[] = [];
  let counter = 0;

  const ordered = needs
    .map((need) => ({ need, candidates: eligibleForPosition(need.positionId, date) }))
    .sort((a, b) => a.candidates.length - b.candidates.length);

  for (const { need, candidates } of ordered) {
    const available = candidates
      .filter((v) => !used.has(v.id))
      .sort((a, b) => a.points - b.points);
    const take = fill === 'half' ? Math.max(1, Math.ceil(need.count / 2)) : need.count;

    for (const volunteer of available.slice(0, take)) {
      used.add(volunteer.id);
      const status = past
        ? counter % 7 === 0
          ? 'confirmado'
          : 'checkin'
        : counter % 4 === 0
          ? 'pendente'
          : 'confirmado';
      assignments.push({
        id: `asg_${date}_${need.positionId}_${counter}`,
        volunteerId: volunteer.id,
        positionId: need.positionId,
        note: need.note,
        status,
      });
      counter += 1;
    }
  }

  return assignments;
}

function buildTimeline(): ChurchEvent['timeline'] {
  return [
    { id: uid('tl'), kind: 'musica', title: 'Abertura e louvor', durationMin: 20, beforeEvent: false },
    { id: uid('tl'), kind: 'aviso', title: 'Boas-vindas e avisos', durationMin: 5, beforeEvent: false },
    { id: uid('tl'), kind: 'musica', title: 'Momento de adoração', durationMin: 20, beforeEvent: false },
    { id: uid('tl'), kind: 'pregacao', title: 'Mensagem', durationMin: 40, beforeEvent: false },
    { id: uid('tl'), kind: 'musica', title: 'Encerramento', durationMin: 10, beforeEvent: false },
  ];
}

export const events: ChurchEvent[] = specs.map((spec, index) => {
  const date = addDaysISO(TODAY, spec.offset);
  const needs = buildNeeds(spec.departmentIds);
  return {
    id: `ev_${index + 1}`,
    title: spec.title,
    date,
    startTime: spec.startTime,
    endTime: spec.endTime,
    location: spec.location,
    departmentIds: spec.departmentIds,
    seriesId: spec.seriesId,
    status: spec.status,
    notes: spec.notes,
    dressCode: spec.dressCode,
    needs,
    assignments: seedAssignments(needs, date, spec.fill, spec.offset < 0),
    swaps: [],
    setlist: (spec.setlist ?? [])
      .map((songId) => songs.find((song) => song.id === songId))
      .filter((song): song is ChurchSong => Boolean(song))
      .map((song) => toSetlistItem(song)),
    timeline: spec.timeline ? buildTimeline() : [],
  };
});

// Semente de uma solicitação de troca em uma escala futura.
const swapEvent = events.find((event) => event.id === 'ev_7') ?? events.find((event) => event.status === 'publicada');
if (swapEvent && settings.allowSwaps) {
  const assignment = swapEvent.assignments.find((item) => {
    const substitutes = eligibleForPosition(item.positionId, swapEvent.date).filter(
      (v) => v.id !== item.volunteerId,
    );
    return substitutes.length > 0;
  });
  if (assignment) {
    swapEvent.swaps.push({
      id: uid('swap'),
      assignmentId: assignment.id,
      volunteerId: assignment.volunteerId,
      reason: 'Preciso resolver um compromisso de trabalho neste horário.',
      createdAt: addDaysISO(TODAY, -1),
      status: 'pendente',
    });
  }
}

export const moods: MoodEntry[] = [
  {
    id: uid('mood'), volunteerId: 'v1', mood: 'bem',
    note: 'Ansiosa para servir no domingo. A equipe está muito unida!',
    wantsTalk: false, createdAt: addDaysISO(TODAY, -1),
  },
  {
    id: uid('mood'), volunteerId: 'v8', mood: 'cansado',
    note: 'Semana pesada no trabalho, mas quero servir. Talvez precise de uma troca.',
    wantsTalk: true, createdAt: addDaysISO(TODAY, -1),
  },
  {
    id: uid('mood'), volunteerId: 'v13', mood: 'otimo',
    note: 'As crianças estão animadas com a aula deste domingo.',
    wantsTalk: false, createdAt: addDaysISO(TODAY, -2),
  },
  {
    id: uid('mood'), volunteerId: 'v10', mood: 'preocupado',
    note: 'Estou com um problema de saúde na família. Gostaria de conversar.',
    wantsTalk: true, createdAt: addDaysISO(TODAY, -2),
  },
  {
    id: uid('mood'), volunteerId: 'v7', mood: 'neutro',
    note: 'Tudo certo por aqui, só preciso confirmar a escala da semana.',
    wantsTalk: false, createdAt: addDaysISO(TODAY, -3),
  },
  {
    id: uid('mood'), volunteerId: 'v14', mood: 'bem',
    note: 'Amo servir no berçário, é sempre uma alegria.',
    wantsTalk: false, createdAt: addDaysISO(TODAY, -4),
  },
];
