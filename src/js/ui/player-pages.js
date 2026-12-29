'use strict';
function adjacentSongs() {
  const tracks = [...new Set(contextTracksForSong().filter(id => S.track(id)))];
  const index = tracks.indexOf(S.route.arg);
  return index < 0 ? [] : [tracks[index - 1], tracks[index + 1]];
}
function contextTracksForSong() {
  const previous = S.history.at(-1);
  if (previous?.key === 'queue') return S.queue;
  if (previous?.key === 'list') return PlaylistManager.tracks(S.lists.find(list => list.id === previous.arg)).map(track => track.id);
  if (previous?.key === 'library') {
    const visible = filtered();
    if (visible.some(track => track.id === S.route.arg)) return visible.map(track => track.id);
  }
  return QueueManager.libraryIds();
}
function listeningBackdrop(track) {
  return validImage(track.cover)
    ? '<div class="listening-ambient" aria-hidden="true"><img alt="" src="' + esc(track.cover) + '"></div>'
    : '';
}
function songPage() {
  const track = S.track(S.route.arg);
  if (!track) return head('Detalhes da música') + empty('Faixa indisponível', 'Escolha outra música na biblioteca.') +
    B('Biblioteca', 'go', 'library', 'btn', 'data-key="library"');

  const id = attr('id', track.id);
  const active = S.id === track.id;
  const playing = active && !audio.paused;
  const duration = track.duration > 0 ? fmt(track.duration) : '—';
  const playLabel = playing ? 'Pausar' : 'Reproduzir';
  const favoriteLabel = track.favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos';
  const links = ['artist', 'album'].filter(key => track[key]).map(key =>
    B(track[key], 'group', '', 'song-link', attr('key', key) + ' ' + attr('value', track[key]))
  ).join('<span aria-hidden="true">·</span>');
  const key = track.manualKey ?? track.analysis?.key;
  const bpm = track.manualBpm || track.analysis?.bpm;
  const credits = ['albumArtist', 'composer', 'genre', 'year', 'language', 'track', 'disc', 'tags', 'rating']
    .filter(key => track[key]).map(key => [fields[key], track[key]]);
  if (track.versionLabel) credits.push(['Versão', track.versionLabel]);
  if (Number.isInteger(key) && key >= 0 && key < 24) credits.push(['Tonalidade', keyInfo(key)]);
  if (bpm > 0) credits.push(['Andamento', bpm + ' BPM']);

  const file = [
    ['Nome do arquivo', track.name],
    ['Formato', track.format],
    ['Tamanho', Number.isFinite(track.size) ? money(track.size) : ''],
    ['Pasta', track.folder]
  ].filter(([, value]) => value);
  const panel = (title, entries) => entries.length ?
    '<section class="song-panel"><h2>' + esc(title) + '</h2><dl>' +
    entries.map(([label, value]) => '<div><dt>' + esc(label) + '</dt><dd dir="auto">' + esc(value) + '</dd></div>').join('') +
    '</dl></section>' : '';

  const [previous, next] = adjacentSongs();
  const browse = (label, direction, target) =>
    I(label, 'browsesong', direction < 0 ? 'back' : 'next',
      attr('direction', direction) + (target ? '' : ' disabled')).replace('class="icon"', 'class="icon glass-control"');
  const navigation = previous || next ? '<nav class="song-nav" aria-label="Navegar entre detalhes">' +
    browse('Detalhes da faixa anterior', -1, previous) + browse('Detalhes da próxima faixa', 1, next) + '</nav>' : '';
  const glassIcon = (label, act, icon, data = id) =>
    I(label, act, icon, data).replace('class="icon"', 'class="icon glass-control"');
  const action = I(playLabel, 'songplay', playing ? 'pause' : 'play', id + ' ' + attr('state', playing ? 'pause' : 'play'))
    .replace('class="icon"', 'class="icon song-play"');

  return '<article class="song-page" ' + attr('song', track.id) + '><header class="song-hero listening-light">' +
    listeningBackdrop(track) + '<div class="song-visual"><div class="song-cover" ' +
    (previous ? 'data-previous ' : '') + (next ? 'data-next' : '') + '>' + art(track, 'shared') +
    '</div>' + navigation + '</div><div class="song-copy"><h1 dir="auto" tabindex="-1">' + esc(track.title) + '</h1>' +
    (links ? '<div class="song-links">' + links + '</div>' : '') +
    '<div class="song-transport" role="group" aria-label="Reprodução">' + action +
    '<div class="song-timeline"><input class="seek" aria-label="Posição na música" type="range" min="0" max="' +
    (track.duration || 1) + '" step=".01" value="' + (active ? audio.currentTime : 0) + '"' + (active ? '' : ' disabled') +
    '><div class="times"><small data-song-elapsed>' + fmt(active ? audio.currentTime : 0) + '</small>' +
    '<small data-song-duration>' + duration + '</small></div></div></div><div class="song-actions">' +
    glassIcon(favoriteLabel, 'favorite', 'heart', id + ' aria-pressed="' + !!track.favorite + '"') +
    B('Editar', 'edit', 'edit', 'btn glass-control', id) + glassIcon('Opções da faixa', 'trackmenu', 'more') +
    '</div></div></header><div class="song-panels">' +
    panel('Créditos e informações', credits) + panel('Arquivo local', file) + '</div>' +
    B('Apagar música', 'deletetrack', 'trash', 'btn song-delete', id) + '</article>';
}

function updateSongControls() {
  const page = $('.song-page');
  const track = page && S.track(page.dataset.song);
  if (!track) return;
  const active = S.id === track.id;
  const playing = active && !audio.paused;
  const play = page.querySelector('.song-play');
  const state = playing ? 'pause' : 'play';
  if (play.dataset.state !== state) {
    play.dataset.state = state;
    const label = playing ? localizedText('Pausar', 'Pause') : localizedText('Reproduzir','Play');
    play.innerHTML = ic(state);
    play.setAttribute('aria-label', label);
    play.title = label;
  }
  const favorite = page.querySelector('[data-act=favorite]');
  const label = track.favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos';
  favorite.setAttribute('aria-pressed', String(!!track.favorite));
  favorite.setAttribute('aria-label', localizedText(label, english[label] || label));
  favorite.title = favorite.getAttribute('aria-label');
  page.querySelector('.seek').disabled = !active;
  const duration = track.duration > 0 ? fmt(track.duration) : '—';
  const output = page.querySelector('[data-song-duration]');
  if (output.textContent !== duration) output.textContent = duration;
}

function player() {
  let t = S.current;
  if (!t) return head('Reproduzindo') + trackGate();
  return head('Reproduzindo', I('Recolher player', 'back', 'down')) + '<div class="player listening-light ' + ({
    'Compacto': 'compact',
    'Imersivo': 'immersive'
  }[S.p.mode] || 'classic') + ' ' + (audio.paused ? 'paused' : '') + '"><div>' + art(t, 'shared') + '</div><h2>' + esc(t.title) + '</h2><p class="sub">' + esc([t.artist, t.album, t.versionLabel].filter(Boolean).join(' · ') || t.name) + '</p><canvas class="wave" aria-label="Forma de onda da faixa"></canvas><input class="seek" aria-label="Posição na música" type="range" min="0" max="' + (t.duration || 1) + '" step=".01" value="' + audio.currentTime + '"><div class="times"><small class="elapsed"></small><small class="remaining"></small></div><div class="controls">' + I('Alternar reprodução aleatória', 'shuffle', 'shuffle', attr('state', !!S.p.shuffle)) + I('Anterior', 'prev', 'prev') + I(audio.paused ? 'Reproduzir' : 'Pausar', 'toggle', audio.paused ? 'play' : 'pause').replace('class="icon"', 'class="icon playbig"') + I('Próxima', 'skip', 'skip') + I('Repetição', 'repeat', 'loop', attr('state', S.p.repeat && S.p.repeat !== 'Desativada')) + '</div><div class="controls">' + I(t.favorite ? 'Remover favorito' : 'Favoritar', 'favorite', 'heart', attr('id', t.id) + ' ' + attr('state', !!t.favorite)) + B('Letra', 'go', 'lyrics', 'chip glass-control', 'data-key="lyrics"') + B('Fila', 'go', 'queue', 'chip glass-control', 'data-key="queue"') + I('Detalhes da música', 'trackdetail', 'info', attr('id', t.id)) + I('Opções da faixa', 'trackmenu', 'more', attr('id', t.id)) + '</div>' + listeningBackdrop(t) + '</div>' + (S.p.mode === 'Lírico' ? lyricsView() : '') + playerOptions(t);
}
function playerOptions(track) {
  return '<div class="player-options">' + sec('Velocidade e tom') +
    '<div class="group player-adjustments">' + setting('Velocidade', TimeStretchEngine.control()) +
    PitchEngine.control() + '</div>' + sec('Som', B('Abrir estúdio', 'go', 'studio', 'btn', attr('key', 'studio'))) +
    '<div class="group">' + processingControl() +
    prefSlider('Volume', 'volume', S.p.volume, 0, 1, .01) + '</div>' +
    sec('Reprodução') + '<div class="group">' +
    setting('Visualização', segments('Visualização', 'mode', S.p.mode, ['Clássico', 'Compacto', 'Imersivo', 'Lírico'])) +
    setting('Temporizador', B(S.sleep ? 'Cancelar temporizador' : 'Definir tempo', 'sleep', 'clock')) + '</div>' +
    '<div class="tools">' + ['study', 'recording', 'vis'].map(k => B(names[k], 'go', k, 'chip', attr('key', k))).join('') +
    '</div><p class="help">' + esc([track.format, track.mime, money(track.size), fmt(track.duration), track.name].filter(Boolean).join(' · ')) +
    '</p></div>';
}
class LyricsEngine {
  static parse(s) {
    let a = [],
      offset = Number((s || '').match(/\[offset:([+-]?\d+)\]/i)?.[1] || 0) / 1000;
    for (let line of (s || '').split(/\r?\n/)) {
      let matches = [...line.matchAll(/\[(\d+):(\d{1,2}(?:[.,]\d+)?)\]/g)],
        str = line.replace(/\[\d+:\d{1,2}(?:[.,]\d+)?\]/g, '').trim();
      if (matches.length) for (let m of matches) a.push({
        s: Math.max(0, Number(m[1]) * 60 + Number(m[2].replace(',', '.')) - offset),
        text: str
      });else if (str && !/^\[[\w-]+:/.test(str)) a.push({
        s: null,
        text: str
      });
    }
    if (a.every(x => x.s !== null)) a.sort((x, y) => x.s - y.s);
    return a;
  }
  static stamp(t) {
    return '[' + String(Math.floor(t / 60)).padStart(2, '0') + ':' + (t % 60).toFixed(2).padStart(5, '0') + ']';
  }
  static active(a, time) {
    let ix = -1;
    for (let i = 0; i < a.length; i++) {
      if (a[i].s !== null && a[i].s <= time) ix = i;else if (a[i].s !== null && a[i].s > time) break;
    }
    return ix;
  }
  static next(a, i) {
    return a.slice(i + 1).find(x => x.s !== null && x.s > a[i].s)?.s || audio.duration;
  }
  static editor() {
    let t = S.current;
    modal('Editor de letras', '<div class="tools"><select id="lylayer" aria-label="Camada">' + opts([['lyrics', 'Original'], ['roman', 'Romanização'], ['translation', 'Tradução']], 'lyrics') + '</select>' + B('Importar LRC / TXT', 'lyimport', 'import') + '</div><label class="field">Uma linha por verso<textarea id="lytext" dir="auto">' + esc(t.lyrics || '') + '</textarea></label><div class="tools">' + B('Marcar linha no tempo atual', 'stamp', 'clock') + B('Reproduzir / pausar', 'toggle', 'play') + B('Exportar LRC', 'lyexport', 'save') + B('Salvar', 'lysav', '', 'btn primary') + '</div>');
    S.lydraft = {
      lyrics: t.lyrics || '',
      roman: t.roman || '',
      translation: t.translation || ''
    };
    S.lykey = 'lyrics';
  }
}
function lyricsView() {
  let t = S.current,
    a = LyricsEngine.parse(t.lyrics),
    layers = [a, LyricsEngine.parse(t.roman), LyricsEngine.parse(t.translation)],
    base = a.length ? a : layers.find(x => x.length) || [];
  if (!base.length) return empty('Ainda sem letra', 'Importe um arquivo LRC ou TXT, ou escreva os versos no editor.', 'lyrics');
  let ix = LyricsEngine.active(base, audio.currentTime + (+t.offset || 0));
  return '<div class="lyviewport" style="text-align:' + (S.p.align === 'center' ? 'center' : 'left') + '">' + base.map((r, i) => '<button data-act="lyseek" data-line="' + i + '" class="biglyric ' + (i === ix ? 'now' : '') + '" dir="auto">' + layers.map((l, j) => {
    if (!S.p.layer[j]) return '';
    let timed = r.s != null && l.some(v => v.s != null),
      v = timed ? l.find(v => Math.abs(v.s - r.s) < .12) : l[i];
    if (!v) return '';
    let text = v.text;
    if (j === 0 && +S.p.hideWords) text = text.split(/(\s+)/u).map((w, n) => n % 2 === 0 && (n / 2 + i) % 100 * 37 % 100 < +S.p.hideWords ? w.replace(/[^\s]/gu, '·') : w).join('');
    return '<span class="' + (j ? 'lyricsub' : '') + '">' + esc(text) + '</span>';
  }).join('') + '</button>').join('') + '</div>';
}
function lyricsPage() {
  let t = S.current;
  return sec('Letra sincronizada', B('Editar letra', 'lyedit', 'edit')) + lyricsView() + '<div class="tools">' + ['Original', 'Romanização', 'Tradução'].map((s, i) => B(s, 'layer', '', 'chip ' + (S.p.layer[i] ? 'on' : ''), attr('layer', i))).join('') + '</div><div class="group">' + setting('Ajuste de sincronização (s)', '<input type="number" step=".05" id="lyoffset" value="' + (+t.offset || 0) + '">') + setting('Tamanho', sel('lysize', S.p.lysize, [20, 26, 32, 40])) + setting('Alinhamento', segments('Alinhamento', 'align', S.p.align, [['left', 'Esquerda'], ['center', 'Centralizado']])) + prefSlider('Ocultar palavras', 'hideWords', S.p.hideWords || 0, 0, 100, 5, '%') + setting('Memorização progressiva', togglePref('memorize')) + setting('Velocidade', sel('rate', S.p.rate, [.5, .65, .75, 1, 1.25])) + '</div><div class="tools">' + B(S.loop ? 'Encerrar repetição' : 'Repetir verso atual', 'repeatline', 'loop') + B('Marcar trecho', 'go', 'loop', 'data-key="loop"') + '</div>';
}
class LoopManager {
  static use(a, b) {
    if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b <= a || b > (audio.duration || S.current?.duration || 0) + .02) throw Error('Defina um fim posterior ao início e dentro da faixa.');
    S.loop = {
      a,
      b
    };
    audio.currentTime = a;
    PlaybackManager.play();
  }
  static advancePractice() {
    const practice = S.practiceLoop;
    if (!practice || practice.loop !== S.loop || --practice.left > 0) return false;
    S.loop = null;
    S.practiceLoop = null;
    audio.pause();
    toast('Trecho concluído.');
    return true;
  }
  static check() {
    if (S.loop && !audio.paused && audio.currentTime >= S.loop.b) {
      if (this.advancePractice()) return;
      audio.currentTime = S.loop.a;
      if (S.p.memorize && S.route.key === 'study' && S.route.arg === 'lyrics') {
        S.pref('hideWords', Math.min(100, (+S.p.hideWords || 0) + 10));
        render();
      }
    }
  }
  static page() {
    let t = S.current;
    let d = t.duration || audio.duration || 0,
      a = clamp(S.loop?.a ?? audio.currentTime, 0, Math.max(0, d - .1)),
      b = S.loop?.b ?? Math.min(a + 8, d);
    return sec('Repetição por intervalo') + '<canvas class="wave" aria-label="Forma de onda da faixa"></canvas><div class="group">' + ['A', 'B'].map((l, i) => setting(l + ' · ' + (i ? 'Fim' : 'Início'), '<input aria-label="Marcador ' + l + '" type="range" data-marker="' + l + '" min="0" max="' + d + '" step=".001" value="' + (i ? b : a) + '"><input aria-label="Segundo ' + l + '" id="mark' + l + '" type="number" min="0" max="' + d + '" step=".001" value="' + (i ? b : a).toFixed(3) + '">')).join('') + '</div><div class="tools">' + B('Testar loop', 'loopuse', 'loop', 'btn primary') + B('Salvar trecho', 'loopsave', 'plus') + (S.loop ? B('Encerrar loop', 'loopstop') : '') + '</div>' + sec('Trechos salvos', B('Exportar', 'loopexport', 'save')) + (t.loops?.length ? t.loops.map((l, i) => '<div class="setting">' + B(l.name + ' · ' + fmt(l.a) + ' – ' + fmt(l.b), 'loopload', 'play', 'btn', attr('i', i)) + I('Excluir trecho', 'loopdel', 'x', attr('i', i)) + '</div>').join('') : empty('Nenhum trecho salvo', 'Ajuste os dois marcadores e dê um nome ao intervalo.', 'loop'));
  }
}
class VersionManager {
  static page() {
    let t = S.current;
    let ts = t.family ? S.tracks.filter(x => x.family === t.family) : [t];
    return sec('Gravações associadas', B('Associar versão', 'versionadd', 'plus')) + '<div class="tablewrap"><table class="table"><tr><th>Gravação</th><th>Versão</th><th>Ponto manual</th><th></th></tr>' + ts.map(x => '<tr><td>' + esc(x.title) + '<small style="display:block">' + esc(x.artist) + '</small></td><td>' + esc(x.versionLabel || 'Original') + '</td><td>' + fmt(x.anchor || 0) + '</td><td>' + B(x.id === t.id ? 'Marcar aqui' : 'Alternar', x.id === t.id ? 'anchor' : 'switchver', '', 'btn', attr('id', x.id)) + '</td></tr>').join('') + '</table></div><p class="help">A troca alinha a posição relativa aos pontos manuais de cada gravação. Marque um mesmo momento musical em cada versão.</p>' + sec('Pontos de sincronização', B('Marcar ponto', 'syncpoint', 'plus')) + Object.entries(t.syncPoints || {}).map(([n, v]) => setting(n, fmt(v))).join('') + (t.family ? B('Desassociar esta versão', 'unlinkversion', 'x') : '');
  }
  static add() {
    let t = S.current,
      a = S.tracks.filter(x => x.id !== t.id);
    if (!a.length) return toast('Importe outra gravação para associá-la.');
    modal('Associar gravação', '<form id="verform"><label class="field">Faixa<select name="id">' + opts(a.map(x => [x.id, x.title + ' · ' + (x.artist || x.name)])) + '</select></label><label class="field">Versão<select name="label">' + opts(['Original', 'Outro idioma', 'Instrumental', 'Remix', 'Remasterização', 'Ao vivo', 'Gravação alternativa', 'Outra formação']) + '</select></label><button class="btn primary">Associar</button></form>');
  }
}
function waveDraw(progressOnly = false) {
  const wave = PlaybackManager.wave;
  for (const canvas of $$('.wave')) {
    canvas.hidden = !wave;
    if (!wave) continue;
    let frame = canvas.waveFrame;
    if (!progressOnly || frame?.wave !== wave) {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) continue;
      const color = getComputedStyle(canvas).color;
      if (frame?.wave !== wave || frame.width !== width || frame.height !== height || frame.color !== color) {
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        const bars = new Path2D();
        const stride = width / wave.length;
        wave.forEach((amplitude, index) => {
          const bar = Math.max(1, amplitude * height * .93);
          bars.rect(index * stride, (height - bar) / 2, Math.max(1, stride - 1), bar);
        });
        frame = canvas.waveFrame = {wave, width, height, color, bars, position:-1};
      }
    }
    const position = Math.ceil(clamp(audio.currentTime / (audio.duration || 1), 0, 1) * wave.length);
    if (frame.position === position) continue;
    frame.position = position;
    const {width, height, bars, color} = frame;
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, width, height);
    context.fillStyle = color;
    context.globalAlpha = .32;
    context.fill(bars);
    if (position) {
      context.save();
      context.beginPath();
      context.rect(0, 0, position * width / wave.length, height);
      context.clip();
      context.globalAlpha = (.85 - .32) / (1 - .32);
      context.fill(bars);
      context.restore();
    }
  }
}
