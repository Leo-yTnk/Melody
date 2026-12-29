'use strict';
class AppState {
  constructor() {
    this.deleting = new Set();
    this.setTracks([]);
    this.lists = [];
    this.events = [];
    this.queue = [];
    this.p = {
      ...defaults
    };
    try {
      Object.assign(this.p, JSON.parse(localStorage.getItem('lyria.p') || '{}'));
    } catch {}
    this.p.processing ??= !!this.p.normalize;
    this.route = {
      key: this.p.start
    };
    this.selected = new Set();
    this.lib = {
      group: 'title',
      view: 'Lista',
      sort: 'title',
      q: '',
      genre: '',
      format: '',
      limit: 100
    };
    this.history = [];
    this.report = [];
    this.loop = null;
  }
  pref(k, v) {
    this.p[k] = v;
    try {
      localStorage.setItem('lyria.p', JSON.stringify(this.p));
    } catch {}
  }
  setTracks(tracks) {
    this.tracks = tracks;
    this.tracksById = new Map();
    this.trackHashes = new Set();
    this.fileNames = new Set();
    this.unhashedNames = new Set();
    tracks.forEach(track => this.indexTrack(track));
  }
  indexTrack(track) {
    this.tracksById.set(track.id, track);
    const key = JSON.stringify([track.name, track.size]);
    this.fileNames.add(key);
    if (track.hash) this.trackHashes.add(track.hash);
    else this.unhashedNames.add(key);
  }
  addTrack(track) {
    this.tracks.push(track);
    this.indexTrack(track);
  }
  duplicate(file, hash) {
    const key = JSON.stringify([file.name, file.size]);
    return hash ? this.trackHashes.has(hash) || this.unhashedNames.has(key) : this.fileNames.has(key);
  }
  track(id) {
    return this.tracksById.get(id);
  }
  get current() {
    return this.track(this.id);
  }
}
const S = new AppState(),
  names = {
    home: 'Início',
    library: 'Biblioteca',
    playlist: 'Playlists',
    explore: 'Explorar',
    search: 'Buscar',
    studio: 'Estúdio de áudio',
    study: 'Letras e prática',
    recording: 'Análise e versões',
    lyrics: 'Letra',
    loop: 'Trechos e repetições',
    version: 'Versões',
    universe: 'Music Universe',
    stats: 'Estatísticas',
    space: 'Workspace',
    settings: 'Ajustes',
    import: 'Importar músicas',
    player: 'Reproduzindo',
    queue: 'Fila',
    history: 'Histórico',
    vis: 'Visualizador', practice: 'Treino de escuta', intel: 'Andamento e tonalidade', chapters: 'Capítulos',
    album: 'Álbum',
    artist: 'Artista',
    detail: 'Coleção',
    track: 'Detalhes da música',
    list: 'Playlist'
  },
  primary = ['home', 'library', 'playlist', 'explore', 'search'],
  fields = {
    title: 'Título',
    artist: 'Artista',
    albumArtist: 'Artista do álbum',
    album: 'Álbum',
    year: 'Ano',
    genre: 'Gênero',
    language: 'Idioma',
    composer: 'Compositor',
    track: 'Nº da faixa',
    disc: 'Nº do disco',
    tags: 'Tags',
    rating: 'Avaliação',
    folder: 'Pasta',
    format: 'Formato'
  },
  findTracks = (key, val) => S.tracks.filter(t => (t[key] || 'Sem informação') === val),
  saveT = t => db.write([['tracks', t.id, t]]),
  saveLists = () => db.save('lists', S.lists);
async function saveTrackFields(track, fields) {
  if (S.track(track.id) !== track) return;
  await db.patchTracks([[track.id, fields]]);
  if (S.track(track.id) === track) Object.assign(track, fields);
}
function syncTrackMetadata(track) {
  const session = navigator.mediaSession;
  if (!session || !window.MediaMetadata) return;
  try {
    session.metadata = new MediaMetadata({
      title: track.title, artist: track.artist, album: track.album,
      artwork: validImage(track.cover) ? [{src: track.cover}] : []
    });
  } catch {}
}
