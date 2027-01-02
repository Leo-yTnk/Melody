'use strict';
class UIManager {
  static render() {
    let r = S.route.key;
    $('#page').dataset.route = r;
    $('#shell').classList.toggle('withcontext', !!S.p.context);
    $('#scroll').classList.toggle('grouped', r === 'settings');
    $('#page').classList.toggle('settingspage', r === 'settings');
    let pages = {
      home,
      library,
      import: importPage,
      detail: groupPage,
      track: songPage,
      playlist: playlistPage,
      list: listPage,
      search: searchPage,
      explore,
      player,
      study: () => toolPage('study', [
        ['lyrics', 'Letra', lyricsPage],
        ['practice', 'Treino de escuta', practice],
        ['loop', 'Trechos e capítulos', () => chapters() + LoopManager.page()]
      ]),
      recording: () => toolPage('recording', [
        ['intel', 'Andamento e tonalidade', intel],
        ['version', 'Versões', () => VersionManager.page()]
      ]),
      studio,
      vis: visualPage,
      universe: () => MusicUniverse.page(),
      stats: statsPage,
      settings,
      space: () => WorkspaceManager.page(),
      queue: () => head('Fila', B('Adicionar biblioteca', 'queueall', 'plus')) + rows(getTracks(S.queue), 'queue')
    };
    const showStorageNotice = db.temporary && (r === 'home' || r === 'library' || r === 'settings' && S.route.arg === 'storage');
    const notice = '<div class="notice temp-notice" role="status"><strong>Sessão temporária</strong><p class="help">Esta abertura usa armazenamento temporário em memória. Se o Safari recarregar ou descartar a aba, as músicas desta sessão podem ser perdidas. Exporte um backup completo; para armazenamento persistente, abra o Melody por um endereço HTTPS estável.</p>' + (S.tracks.length ? B('Exportar backup com áudio', 'backupfull', 'save') : '') + '</div>';
    $('#page').innerHTML = (showStorageNotice ? notice : '') + (pages[r] || home)();
    const importLog = $('#import-live-log');
    if (importLog) importLog.reportLength = S.report.length;
    shell();
      drawEQ();SmartMaster.updateUI();contextPanel();
    ThemeManager.apply();
    tintCollection();
    if (r === 'universe') requestAnimationFrame(() => MusicUniverse.zoom ? MusicUniverse.draw() : MusicUniverse.fit());
    if ($('canvas.wave')) {
      PlaybackManager.waveform();
      waveDraw();
    }
    const backupOutput = $('#lastbackup');
    if (backupOutput) db.read('state', 'lastFullBackup')
      .then(date => showBackupDate(backupOutput, date))
      .catch(() => { backupOutput.textContent = 'Indisponível'; });
    if ($('#quota')) {
      const output = $('#quota');
      if (db.temporary) output.textContent = 'Sessão em memória';
      else Promise.resolve().then(() => navigator.storage?.estimate?.()).then(q => {
        output.textContent = q?.quota ? money(q.usage) + ' / ' + money(q.quota) : 'Indisponível';
      }).catch(() => { output.textContent = 'Indisponível'; });
    }
    if (validImage(S.bg)) $('#scroll').style.backgroundImage = 'linear-gradient(color-mix(in srgb,var(--base) 88%,transparent),color-mix(in srgb,var(--base) 88%,transparent)),url("' + S.bg + '")';else $('#scroll').style.backgroundImage = '';
    updateSongControls();
    timeUI();if(animationTick.idle&&!audio.paused){animationTick.idle=false;animationTick()}
    translateInterface();
  }
}
function render() {
  const before=TransitionManager.layoutSnapshot(),oldTrack=$('#page .player .art')?.dataset.artId;
  if(!TransitionManager.busy)TransitionManager.clean();
  UIManager.render();
  TransitionManager.layout(before,TransitionManager.layoutSnapshot());
  if(!TransitionManager.busy&&oldTrack&&S.route.key==='player'&&oldTrack!==S.id){$$('.player .art,.player h2,.player > .sub').forEach((e,i)=>MotionEngine.animate(e,[{opacity:.25,transform:'translateX(7px)'},{opacity:1,transform:'none'}],240+i*35));}
}
function anchorPopover(button) {
  if (innerWidth < 741 || !button) return;
  let sheet = $('#sheet'),
    r = button.getBoundingClientRect();
  sheet.classList.add('pop');
  sheet.style.left = clamp(r.right - 310, 8, innerWidth - 318) + 'px';
  sheet.style.top = clamp(r.bottom + 4, 8, innerHeight - sheet.offsetHeight - 10) + 'px';
  MotionEngine.animate(sheet, [{
    opacity: .3,
    transformOrigin: 'top right',
    transform: 'scale(.91)'
  }, {
    opacity: 1,
    transform: 'none'
  }], 200);
}
async function tintCollection() {
  let h = $('.collectionheader'),
    img = h?.querySelector('img');
  if (!img) return;
  try {
    await img.decode();
    if (!h.isConnected) return;
    let c = document.createElement('canvas');
    c.width = c.height = 12;
    let ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, 12, 12);
    let d = ctx.getImageData(0, 0, 12, 12).data,
      values = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) values[j] += d[i + j];
    h.style.backgroundColor = 'rgb(' + values.map(n => Math.round(16 + n / 144 * .36)).join(',') + ')';
    h.classList.add('tinted');
  } catch {}
}
function contextPanel() {
  let el = $('#context');
  el.hidden = !S.p.context;
  if (!S.p.context) return;
  el.innerHTML = '<div class="resize lefthandle" data-resize="right"></div><div class="heading"><h2>Fila</h2>' + I('Fechar fila lateral', 'context', 'x') + '</div>' + B('Editar fila', 'go', 'queue', 'btn', 'data-key="queue"') + rows(getTracks(S.queue).slice(0, 100));
}
const normalizationJobs = new WeakMap();
async function normalizeTrack() {
  const track = S.current;
  const eligible = () => S.current === track && AudioEngine.active && S.p.normalize && !S.p.masterEnabled && !fx.v.bypass;
  if (!track || !fx.norm || !eligible()) return;
  if (Number.isFinite(track.loudness)) {
    fx.apply();
    return;
  }
  if (normalizationJobs.has(track)) return;
  const file = PlaybackManager.file;
  if (!file || file.size > 75 * 1048576) {
    toast('Normalização indisponível para este tamanho de arquivo.');
    return;
  }
  normalizationJobs.set(track, true);
  try {
    const bytes = await file.arrayBuffer();
    if (!eligible()) return;
    const buffer = await fx.c.decodeAudioData(bytes);
    let sum = 0, peak = 0, count = 0;
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const samples = buffer.getChannelData(channel);
      for (let start = 0; start < samples.length; start += 262144) {
        if (!eligible()) return;
        const end = Math.min(start + 262144, samples.length);
        for (let i = start; i < end; i += 4) {
          const sample = samples[i];
          sum += sample * sample;
          peak = Math.max(peak, Math.abs(sample));
          count++;
        }
        if (end < samples.length) await pauseFrame();
      }
    }
    const loudness = clamp(Math.min(.14 / Math.max(.001, Math.sqrt(sum / Math.max(1, count))), .95 / Math.max(.001, peak)), .25, 3);
    await saveTrackFields(track, {loudness});
    if (eligible()) fx.apply();
  } catch {
    if (eligible()) toast('Não foi possível analisar o nível desta faixa.');
  } finally {
    normalizationJobs.delete(track);
  }
}
function contextTracks() {
  if (S.route.key === 'list') return PlaylistManager.tracks(S.lists.find(l => l.id === S.route.arg));
  if (S.route.key === 'library') return filtered();
  if (S.route.key === 'queue') return getTracks(S.queue);
  if (S.route.key === 'detail') {
    let [k, v] = S.route.arg;
    return k === 'tags' ? S.tracks.filter(t => (t.tags || 'Sem informação').split(',').map(s => s.trim()).includes(v)) : findTracks(k, v);
  }
  return S.tracks;
}
function syncedTime(from, to, when) {
  let a = from.syncPoints || {},
    b = to.syncPoints || {},
    pairs = Object.keys(a).filter(k => Number.isFinite(a[k]) && Number.isFinite(b[k])).map(k => [a[k], b[k]]);
  pairs.push([from.anchor || 0, to.anchor || 0]);
  pairs.sort((p, q) => p[0] - q[0]);
  let l = pairs.filter(p => p[0] <= when).at(-1) || pairs[0],
    r = pairs.find(p => p[0] > when);
  if (r && when >= l[0] && r[1] >= l[1] && r[0] > l[0]) return l[1] + (when - l[0]) * (r[1] - l[1]) / (r[0] - l[0]);
  return Math.max(0, when - l[0] + l[1]);
}
function trackMenu(id) {
  let t = S.track(id);
  if (!t) return;
  let extra = '',
    l = S.lists.find(l => l.id === S.route.arg);
  if (S.route.key === 'queue' || S.route.key === 'list' && !l?.smart) extra = B('Mover para cima', 'uptrack', 'back', 'item', attr('id', id)) + B('Mover para baixo', 'downtrack', 'next', 'item', attr('id', id)) + B('Remover desta lista', 'droptrack', 'x', 'item', attr('id', id));
  modal(t.title, [[t.favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos', 'favorite', 'heart'], ['Detalhes da música', 'trackdetail', 'info'], ['Reproduzir agora', 'play', 'play'], ['Reproduzir a seguir','playnext','skip'], ['Adicionar ao final da fila', 'enqueue', 'queue'], ['Adicionar a uma playlist', 'tolist', 'playlist'], ['Editar metadados e capa', 'edit', 'edit'], ['Abrir no Lyrics Studio', 'tracklyrics', 'lyrics'], ['Apagar música', 'deletetrack', 'trash']].map(([l, a, i]) => B(l, a, i, 'item', attr('id', id))).join('') + extra);
}
async function manageOrder(from, to, remove = false) {
  let k = S.route.key,
    l = S.lists.find(l => l.id === S.route.arg),
    arr = k === 'queue' ? S.queue : l?.ids;
  if (!arr || from < 0 || from >= arr.length || !remove && (to < 0 || to >= arr.length)) return;
  let old = new Map($$('[data-track]').map(e => [e.dataset.track, e.getBoundingClientRect().top]));
  if(k==='queue'){let [entry]=QueueManager.entries.splice(from,1);if(!remove)QueueManager.entries.splice(to,0,entry)}
  let [v] = arr.splice(from, 1);
  if (!remove) arr.splice(to, 0, v);
  await (k === 'queue' ? QueueManager.save() : saveLists());
  render();
  for (let e of $$('[data-track]')) {
    let dy = old.get(e.dataset.track) - e.getBoundingClientRect().top;
    if (dy) MotionEngine.animate(e, [{
      transform: 'translateY(' + dy + 'px)'
    }, {
      transform: 'none'
    }]);
  }
}
const audioAccept = 'audio/*,.mp3,.m4a,.mp4,.aac,.wav,.wave,.flac,.alac,.ogg,.oga,.opus,.aif,.aiff,.wma,.webm,.mka,.caf,.amr,.mp2,.ac3,.3gp',
  getList = () => S.lists.find(l => l.id === S.route.arg),
  getLoop = () => [Number($('#markA').value), Number($('#markB').value)],
  refresh = () => {
    if ($('#sheet').open) closeSheet();
    render();
  },
  safe = fn => async (...args) => {
    try {
      await fn(...args);
    } catch (e) {
      toast(e?.name === 'QuotaExceededError' ? 'Espaço insuficiente no navegador.' : e?.message || 'Não foi possível concluir.');
    }
  };
async function resetSettings() {
  const button = $('[data-act="confirmreset"]');
  if (!button || button.disabled) return;
  button.disabled = true;
  const cleanSound = new AudioEffects().v;
  const tracks = S.tracks.filter(track => track.tempoOverride != null);
  try {
    await db.write([
      ['state', 'fx', cleanSound],
      ['state', 'background'],
      ...tracks.map(track => ['tracks', track.id, {...track, tempoOverride: null}])
    ]);
    tracks.forEach(track => { track.tempoOverride = null; });
    S.p = structuredClone(defaults);
    S.pref('processing', false);
    S.bg = null;
    S.activeProfile = null;
    S.baseSound = structuredClone(cleanSound);
    fx.v = cleanSound;
    fx.apply();
    S.loop = S.practiceLoop = null;
    clearTimeout(S.sleep);
    S.sleep = null;
    document.documentElement.style.removeProperty('--side');
    document.documentElement.style.removeProperty('--context');
    cancelAnimationFrame(TimeStretchEngine.frame);
    TimeStretchEngine.apply();
    AudioTransport.lastVolume = 1;
    for (const element of mediaElements) { element.volume = 1; element.muted = false; }
    PitchEngine.cancel();
    const adjusted = new Set([PitchEngine.ready?.url, AudioTransport.url, AudioTransport.goal]);
    if (AudioTransport.url) await AudioTransport.returnToOriginal(PlaybackManager.url);
    for (const url of adjusted) {
      if (url && url !== AudioTransport.url && url !== PlaybackManager.url) URL.revokeObjectURL(url);
    }
    PitchEngine.status('');
    PitchEngine.ready = null;
    closeSheet();
    ThemeManager.art(S.current);
    render();
    toast('Configurações restauradas.');
  } finally {
    if (button.isConnected) button.disabled = false;
  }
}

