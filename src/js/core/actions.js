'use strict';
const actions = {
  keyboard: () => showKeyboardShortcuts(),
  resetsettings: () => modal('Redefinir configurações',
    '<p class="help">Volta a velocidade para 100%, zera o tom e restaura as preferências e o som. Suas músicas, playlists e letras continuam salvas.</p>' +
    B('Cancelar', 'closereset', '', 'btn') + ' ' + B('Restaurar padrões', 'confirmreset', '', 'btn primary')),
  closereset: () => closeSheet(),
  confirmreset: resetSettings,
  toolsection: ({section}) => {
    Router.go(S.route.key, section);
    $('.tool-segments [aria-current]')?.focus({preventScroll: true});
  },
  chartdetail: d => {
    let i = Number(d.i),
      days = Number(S.p.period) || 7,
      n = S.chartBins.length,
      now = new Date();
    now.setHours(0, 0, 0, 0);
    now.setDate(now.getDate() - (days - 1));
    let a = +now + (days === 1 ? i * 3600000 : Math.ceil(i * days / n) * 86400000),
      b = +now + (days === 1 ? (i + 1) * 3600000 : Math.ceil((i + 1) * days / n) * 86400000),
      events = S.events.filter(e => e.at >= a && e.at < b && e.seconds > 0);
    modal(days === 1 ? i + ' h' : new Date(a).toLocaleDateString('pt-BR'), '<h3>' + fmt(S.chartBins[i]) + ' ouvidos</h3>' + StatisticsManager.ranks(events, 'track', 'time').map(([id, sec]) => setting(S.track(id)?.title, fmt(sec))).join(''));
  },
  reportout: () => jsonFile('Melody-importacao.json', S.report.map(([arquivo, resultado, id, estado]) => ({
    arquivo,
    resultado,
    estado,
    id
  }))),
  syncpoint: async () => {
    let n = prompt('Nome do ponto musical (use o mesmo nas outras versões)');
    if (!n?.trim()) return;
    let points = S.current.syncPoints || {};
    if (Object.hasOwn(points, n) && !confirm('Atualizar este ponto de sincronização?')) return;
    S.current.syncPoints = {
      ...points,
      [n]: audio.currentTime
    };
    await saveT(S.current);
    render();
  },
  unlinkversion: async () => {
    if (!confirm('Desassociar esta gravação da composição?')) return;
    delete S.current.family;
    delete S.current.versionLabel;
    await saveT(S.current);
    render();
  },
  selftest: () => localTest(),
  themechoice: d => {
    S.pref('theme', d.value);
    render();
  },
  context: () => {
    if (innerWidth < 1000) return Router.go('queue');
    S.pref('context', !S.p.context);
    render();
    if(S.p.context)MotionEngine.animate($('#context'),[{opacity:0,transform:'translateX(18px)'},{opacity:1,transform:'none'}],300);
  },
  go: (d, e) => Router.go(d.key, '', d.key === 'player' ? (e?.querySelector('.art') || $('#mini .art')) : null),
  back: () => Router.back(),
  fold: () => {
    const shell=$('#shell');shell.classList.add('motion-fold');
    S.pref('fold', !S.p.fold);
    ThemeManager.apply();clearTimeout(shell._foldTimer);shell._foldTimer=setTimeout(()=>shell.classList.remove('motion-fold'),340);
  },
  files: async () => LibraryManager.add(await pick(audioAccept, true)),
  folder: async () => {
    if(S.importing)return toast('Já existe uma importação em andamento.');
    return LibraryManager.add(await pick('',true,true));
  },
  cancelimport: () => LibraryManager.cancel(),
  settingpage: d => Router.go('settings', d.key),
  openlist: (d, e) => Router.go('list', d.id, e.querySelector('.art')),
  group: (d, e) => Router.go('detail', [d.key, d.value], e.querySelector('.art')),
  trackdetail: (d, e) => {
    if (!S.track(d.id)) return;
    const origin = e.querySelector('.art') || $$('#page .art').find(el => el.dataset.artId === d.id && TransitionManager.rect(el));
    Router.go('track', d.id, origin);
  },
  browsesong: d => SongGesture.browse(Number(d.direction)),
  songplay: async (d, e) => {
    if (S.id === d.id) return PlaybackManager.toggle();
    await actions.play(d, e);
  },
  play: async (d,e) => {
    if ($('#sheet').open) closeSheet();
    const fromQueue = S.route.key === 'queue' || !!e?.closest('#context');
    if(!fromQueue){
      const collection = ['list','detail'].includes(S.route.key);
      const ids = collection ? contextTracks().map(t=>t.id) : QueueManager.libraryIds();
      const order = collection ? Number(e?.closest('[data-order]')?.dataset.order) : -1;
      QueueManager.hydrate(ids);
      S.playlistOrigin=S.route.key==='list'?S.route.arg:null;
      const selected=QueueManager.entries[order];
      void QueueManager.select(selected?.id===d.id?selected:QueueManager.entries.find(x=>x.id===d.id))?.catch(()=>{});
    } else {
      const entry=QueueManager.entries[Number(e?.closest('[data-order]')?.dataset.order)];
      void QueueManager.select(entry?.id===d.id?entry:QueueManager.entries.find(x=>x.id===d.id))?.catch(()=>{});
    }
    if (S.id === d.id) return PlaybackManager.play();
    await PlaybackManager.load(d.id);
  },
  playcollection: () => {
    let ts = contextTracks();S.playlistOrigin=S.route.key==='list'?S.route.arg:null;
    if (ts.length) {
      QueueManager.hydrate(ts.map(t => t.id));
      const entry = S.p.shuffle ? QueueManager.entries[Math.floor(Math.random()*QueueManager.entries.length)] : QueueManager.entries[0];
      void QueueManager.select(entry).catch(()=>{});
      return PlaybackManager.load(entry.id);
    }
  },
  toggle: () => PlaybackManager.toggle(),
  skip: () => QueueManager.next(),
  prev: () => QueueManager.next(true),
  favorite: async (d, e) => {
    const track = S.track(d.id);
    if (!track) return;
    const favorite = !track.favorite;
    await saveTrackFields(track, {favorite});
    if (S.route.key === 'track' && S.route.arg === d.id) {
      if ($('#sheet').open) closeSheet();
      updateSongControls();
    } else refresh();
    toast(favorite ? 'Adicionada aos favoritos.' : 'Removida dos favoritos.');
  },
  trackmenu: (d, e) => {S.queueMenu=Number(e.closest('[data-order]')?.dataset.order);
    trackMenu(d.id);
    anchorPopover(e);
  },
  edit: d => editor([d.id]),
  select: () => {
    S.selecting = !S.selecting;
    S.selected.clear();
    render();
  },
  bulk: () => editor([...S.selected]),
  morelib: () => {
    S.lib.limit += 100;
    render();
  },
  filters: () => modal('Filtros da biblioteca', '<div class="group">' + ['genre', 'format'].map(k => setting(fields[k], '<select data-lib="' + k + '">' + opts([['', 'Todos'], ...[...new Set(S.tracks.map(t => t[k]).filter(Boolean))]], S.lib[k]) + '</select>')).join('') + '</div>' + B('Concluir', 'dismiss', '', 'btn primary')),
  dismiss: refresh,
  enqueue: async d => {
    await QueueManager.append(d.id);
    closeSheet();
    toast('Faixa na fila.');
  },
  queueall: async () => {
    for(let t of S.tracks)if(!S.queue.includes(t.id))QueueManager.entries.push({id:t.id,key:uid()});await QueueManager.save();
    render();
  },
  uptrack: async d => {
    let i = S.route.key==='queue'&&S.queue[S.queueMenu]===d.id?S.queueMenu:(S.route.key === 'queue' ? S.queue : getList().ids).indexOf(d.id);
    closeSheet();
    await manageOrder(i, i - 1);
  },
  downtrack: async d => {
    let i = S.route.key==='queue'&&S.queue[S.queueMenu]===d.id?S.queueMenu:(S.route.key === 'queue' ? S.queue : getList().ids).indexOf(d.id);
    closeSheet();
    await manageOrder(i, i + 1);
  },
  droptrack: async d => {
    if (!confirm('Remover a faixa desta lista?')) return;
    let i = S.route.key==='queue'&&S.queue[S.queueMenu]===d.id?S.queueMenu:(S.route.key === 'queue' ? S.queue : getList().ids).indexOf(d.id);
    closeSheet();
    await manageOrder(i, 0, true);
  },
  deletetrack: d => {
    const track = S.track(d.id);
    if (!track || S.deleting.has(d.id)) return;
    modal('Apagar música', '<div class="song-delete-dialog"><p><b dir="auto">' + esc(track.title) +
      '</b></p><p class="help">O áudio será apagado da biblioteca e a faixa será removida da fila e das playlists.</p>' +
      '<div class="controls">' + B('Cancelar', 'cancelsongdelete', '', 'btn', 'data-restore-delete autofocus') +
      B('Apagar música', 'confirmdeletetrack', 'trash', 'btn confirm-delete', attr('id', track.id)) + '</div></div>');
    $('[data-restore-delete]')?.focus();
  },
  cancelsongdelete: () => animateSheetClose(),
  confirmdeletetrack: async (d, button) => {
    if (!S.track(d.id) || S.deleting.has(d.id)) return;
    if (BackupManager.restoring) return toast('Aguarde a restauração em andamento.');
    button.disabled = true;
    S.deleting.add(d.id);
    try {
      const lists = S.lists.map(list => ({...list, ids:list.ids.filter(id => id !== d.id)}));
      const entries = QueueManager.entries.filter(entry => entry.id !== d.id);
      await db.write([['audio', d.id], ['tracks', d.id], ['state', 'lists', lists],
        ...QueueManager.operations(entries), ...(S.id === d.id ? [['state', 'resume', null]] : [])]);
      if (S.id === d.id) {
        audio.pause();
        StatisticsManager.end();
        AudioTransport.clear();
        S.id = null;
        S.loop = null;
      }
      S.setTracks(S.tracks.filter(track => track.id !== d.id));
      S.lists = lists;
      const remaining = QueueManager.entries.filter(entry => entry.id !== d.id);
      QueueManager.hydrate(remaining.map(entry => entry.id), QueueManager.snapshot(remaining));
      PlaybackManager.waveCache.delete(d.id);
    } finally {
      S.deleting.delete(d.id);
      button.disabled = false;
    }
    toast('Música apagada.');
    if (S.route.key === 'track' && S.route.arg === d.id) {
      closeSheet();
      Router.replace('library');
      $('#page h1')?.setAttribute('tabindex', '-1');
      $('#page h1')?.focus({preventScroll:true});
    } else refresh();
  },
  newlist: () => listEditor(),
  editlist: () => listEditor(getList()),
  addrule: () => $('#ruleitems').insertAdjacentHTML('beforeend', ruleHtml()),
  remrule: (d, e) => e.closest('.rule').remove(),
  listmenu: () => modal(getList().name, [['Editar nome, tipo e capa', 'editlist', 'edit'], ['Duplicar', 'duplist', 'plus'], ['Exportar M3U8', 'm3uout', 'save'], ['Excluir playlist', 'dellist', 'x']].map(([l, a, i]) => B(l, a, i, 'item')).join('')),
  duplist: async () => {
    let l = structuredClone(getList());
    l.id = uid();
    l.name += ' (cópia)';
    S.lists.push(l);
    await saveLists();
    Router.go('list', l.id);
  },
  dellist: async () => {
    if (!confirm('Excluir esta playlist?')) return;
    S.lists = S.lists.filter(l => l.id !== S.route.arg);
    await saveLists();
    Router.go('playlist');
  },
  m3uout: () => {
    PlaylistManager.export(getList());
    closeSheet();
  },
  m3uin: async () => {
    let [f] = await pick('.m3u,.m3u8');
    if (!f) return;
    let ids = [],
      lost = 0;
    for (let s of (await f.text()).split(/\r?\n/).map(v => v.trim()).filter(v => v && !v.startsWith('#'))) {
      let name = s.split(/[\\/]/).pop(),
        matches=S.tracks.filter(t=>t.name===name),exact=matches.filter(t=>(t.folder?t.folder+'/':'')+t.name===s.split(String.fromCharCode(92)).join('/')),t=exact.length===1?exact[0]:matches.length===1?matches[0]:null;
      if (t && !ids.includes(t.id)) ids.push(t.id);else if (!t) lost++;
    }
    let l = {
      id: uid(),
      name: f.name.replace(/\.m3u8?$/i, ''),
      ids,
      smart: false
    };
    S.lists.push(l);
    await saveLists();
    Router.go('list', l.id);
    toast(ids.length + ' vinculada(s) · ' + lost + ' arquivo(s) ausente(s) ou ambíguo(s).');
  },
  addtracks: () => {
    let l = getList();
    modal('Adicionar músicas', '<form id="addform"><div class="group">' + S.tracks.map(t => '<label class="setting"><span>' + esc(t.title) + '</span><input type="checkbox" name="id" value="' + esc(t.id) + '" ' + (l.ids.includes(t.id) ? 'checked' : '') + '></label>').join('') + '</div><button class="btn primary">Salvar seleção</button></form>');
  },
  tolist: d => {
    S.pendingTrack = d.id;
    modal('Adicionar à playlist', S.lists.filter(l => !l.smart).map(l => B(l.name, 'addtolist', 'playlist', 'item', attr('id', l.id))).join('') + B('Criar playlist com esta faixa', 'newtracklist', 'plus'));
  },
  newtracklist: () => {
    let id = S.pendingTrack;
    listEditor();
    S.seed = id;
  },
  addtolist: async d => {
    let l = S.lists.find(l => l.id === d.id);
    l.ids = [...new Set([...l.ids, S.pendingTrack])];
    await saveLists();
    refresh();
    toast('Faixa na playlist.');
  },
  shuffle: () => {
    S.pref('shuffle', !S.p.shuffle);
    render();
    toast(S.p.shuffle ? 'Ordem aleatória ativada.' : 'Ordem da fila restaurada.');
  },
  repeat: () => {
    let a = ['Desativada', 'Fila', 'Faixa'];
    S.pref('repeat', a[(a.indexOf(S.p.repeat || 'Desativada') + 1) % 3]);
    render();
    toast('Repetição · ' + S.p.repeat);
  },
  sleep: () => {
    if (S.sleep) {
      clearTimeout(S.sleep);
      S.sleep = null;
      render();
      return;
    }
    modal('Temporizador', '<form id="sleepform">' + field('Pausar em quantos minutos?', 'minutes', '15', 'number') + '<button class="btn primary">Iniciar</button></form>');
  },
  lyedit: () => LyricsEngine.editor(),
  tracklyrics: async d => {
    if (S.id !== d.id) await PlaybackManager.load(d.id, false);
    Router.go('lyrics');
  },
  lyimport: async () => {
    let [f] = await pick('.lrc,.txt,text/plain');
    if (f) $('#lytext').value = await f.text();
  },
  lysav: async () => {
    S.lydraft[S.lykey] = $('#lytext').value;
    Object.assign(S.current, S.lydraft);
    await saveT(S.current);
    refresh();
  },
  lyexport: () => download(S.current.title + '-' + S.lykey + '.lrc', new Blob([$('#lytext').value], {
    type: 'text/plain;charset=utf-8'
  })),
  stamp: () => {
    let e = $('#lytext'),
      s = e.value,
      start = s.lastIndexOf('\n', Math.max(-1, e.selectionStart - 1)) + 1,
      end = s.indexOf('\n', start);
    let stamp = LyricsEngine.stamp(audio.currentTime),
      line = s.slice(start, end < 0 ? s.length : end).replace(/^\[\d+:\d+(?:\.\d+)?\]/, '');
    e.value = s.slice(0, start) + stamp + line + (end < 0 ? '\n' : s.slice(end));
    let next = start + stamp.length + line.length + 1;
    e.focus();
    e.setSelectionRange(next, next);
  },
  layer: d => {
    let l = [...S.p.layer];
    l[+d.layer] = !l[+d.layer];
    S.pref('layer', l);
    render();
  },
  lyseek: d => {
    let layers = [S.current.lyrics, S.current.roman, S.current.translation].map(s => LyricsEngine.parse(s)),
      l = layers.find(a => a.length)?.[+d.line];
    if (l?.s != null) audio.currentTime = Math.max(0, l.s - (+S.current.offset || 0));else toast('Este verso ainda não possui timestamp.');
  },
  repeatline: () => {
    if (S.loop) {
      S.loop = null;
      render();
      return;
    }
    let a = LyricsEngine.parse(S.current.lyrics),
      offset = +S.current.offset || 0,
      i = LyricsEngine.active(a, audio.currentTime + offset);
    if (i < 0) return toast('Marque o tempo de um verso no editor.');
    LoopManager.use(Math.max(0, a[i].s - offset), Math.min(audio.duration, LyricsEngine.next(a, i) - offset));
    render();
  },
  loopuse: () => {
    LoopManager.use(...getLoop());
    render();
  },
  loopsave: async () => {
    let [a, b] = getLoop();
    if (b <= a || a < 0 || b > S.current.duration + .01) return toast('Intervalo inválido.');
    let name = prompt('Nome do trecho', 'Trecho ' + ((S.current.loops?.length || 0) + 1));
    if (!name?.trim()) return;
    (S.current.loops ??= []).push({
      name: name.trim(),
      a,
      b
    });
    await saveT(S.current);
    render();
  },
  loopstop: () => {
    S.loop = null;
    render();
  },
  loopload: d => {
    let l = S.current.loops[+d.i];
    LoopManager.use(l.a, l.b);
    render();
  },
  loopdel: async d => {
    if (!confirm('Excluir este trecho?')) return;
    S.current.loops.splice(+d.i, 1);
    await saveT(S.current);
    render();
  },
  loopexport: () => jsonFile('Melody-loops.json', {
    track: S.current.name,
    loops: S.current.loops || []
  }),
  versionadd: () => VersionManager.add(),
  anchor: async () => {
    S.current.anchor = audio.currentTime;
    await saveT(S.current);
    render();
  },
  switchver: d => {
    let t = S.track(d.id),
      time = syncedTime(S.current, t, audio.currentTime);
    return PlaybackManager.load(t.id, !audio.paused, time);
  },
  savepreset: async () => {
    let n = prompt('Nome do preset');
    if (!n?.trim()) return;
    if (Object.hasOwn(fx.presets,n.trim()) && !confirm('Substituir este preset?')) return;
    Object.defineProperty(fx.presets,n.trim(),{value:structuredClone(fx.v),enumerable:true,configurable:true,writable:true});
    await db.save('presets', fx.presets);
    render();
  },
  fullscreen: async () => {
    let el = $('.visual');
    if (el?.requestFullscreen) return el.requestFullscreen();
    modal('Visualizador', visualCanvas(S.p.vmode || visualModes[0]));
  },
  zoomin: () => {
    MusicUniverse.zoom = clamp((MusicUniverse.zoom || 1) * 1.25, .04, 6);
    MusicUniverse.draw();
  },
  zoomout: () => {
    MusicUniverse.zoom = clamp((MusicUniverse.zoom || 1) / 1.25, .04, 6);
    MusicUniverse.draw();
  },
  fitmap: () => MusicUniverse.fit(),
  savelayout: async () => {
    let n = prompt('Nome do layout');
    if (n?.trim() && (!S.layouts[n.trim()] || confirm('Substituir o layout existente?'))) await WorkspaceManager.save(WorkspaceManager.current(), n.trim());
  },
  modules: () => {
    let a = WorkspaceManager.current();
    modal('Módulos do workspace', '<form id="moduleform">' + ['player', 'lyrics', 'queue', 'studio', 'vis', 'detail', 'history', 'stats', 'loop', 'version'].map(k => '<label class="setting">' + esc({
      detail: 'Informações da faixa',
      history: 'Histórico'
    }[k] || names[k]) + '<input type="checkbox" name="module" value="' + k + '" ' + (a.includes(k) ? 'checked' : '') + '></label>').join('') + '<button class="btn primary">Aplicar</button></form>');
  },
  shortcuts: () => modal('Atalhos do início', '<form id="shortcutform">' + ['library', 'playlist', 'studio', 'study', 'recording', 'vis', 'universe', 'space', 'stats'].map(k => '<label class="setting">' + esc(names[k]) + '<input type="checkbox" name="shortcut" value="' + k + '" ' + (S.p.shortcuts.includes(k) ? 'checked' : '') + '></label>').join('') + '<button class="btn primary">Salvar atalhos</button></form>'),
  backupfull: () => BackupManager.export(true),
  backupmeta: () => BackupManager.export(false),
  restore: async () => BackupManager.restore((await pick('.melody,.lyria'))[0]),
  catalog: () => jsonFile('Melody-catalogo.json', S.tracks),
  persist: async () => toast(db.temporary ? 'A persistência está indisponível nesta abertura. Exporte um backup completo.' : navigator.storage?.persist ? (await navigator.storage.persist()) ? 'Persistência concedida.' : 'O navegador não concedeu persistência.' : 'Solicitação indisponível neste navegador.'),
  clearhistory: async () => {
    if (!confirm('Apagar todo o histórico de escuta?')) return;
    StatisticsManager.end();
    if (S.events.length) await db.write(S.events.map(e => ['events', e.id]));
    S.events = [];
    if (!audio.paused) StatisticsManager.start();
    render();
  },
  bg: async () => {
    let [f] = await pick('image/*');
    if (!f) return;
    let d = await dataURL(f);
    if (!validImage(d)) throw Error('Escolha uma imagem PNG, JPEG, WebP ou GIF.');
    await db.save('background', d);
    S.bg = d;
    render();
  },
  removebg: async () => {
    if (!confirm('Remover a imagem de fundo?')) return;
    await db.save('background', '');
    S.bg = '';
    render();
  }
};
document.addEventListener('click', safe(async e => {
  let b = e.target.closest('[data-act]');
  if (!b) return;
  e.preventDefault();
  if (b.disabled) return;
  await actions[b.dataset.act]?.(b.dataset, b);
}));
document.addEventListener('submit', safe(async e => {
  e.preventDefault();
  let el = e.target,
    f = new FormData(el);
  if (el.id === 'editform') {
    let ids = S.editIds,
      cover = f.get('cover'),
      d = cover?.size ? await dataURL(cover) : null;
    if (d && !validImage(d)) throw Error('Formato de imagem não aceito.');
    const updates = getTracks(ids).map(track => {
      const changes = {};
      for (const key of [...Object.keys(fields), 'lyrics']) {
        if (f.has(key) && (ids.length === 1 || f.get(key) !== '')) changes[key] = String(f.get(key)).trim();
      }
      if (changes.title === '') changes.title = track.name;
      if (changes.rating) changes.rating = String(clamp(Number(changes.rating) || 0, 0, 5));
      if (d) changes.cover = d;
      return [track, changes];
    });
    await db.patchTracks(updates.map(([track, changes]) => [track.id, changes]));
    for (const [track, changes] of updates) {
      if (S.track(track.id) === track) Object.assign(track, changes);
    }
    if (S.current && ids.includes(S.id)) {
      ThemeManager.art(S.current);
      syncTrackMetadata(S.current);
    }
    refresh();
  } else if (el.id === 'listform') {
    let old = S.lists.find(l => l.id === S.editList),
      l = {
        ...(old || {
          id: uid(),
          ids: S.seed ? [S.seed] : []
        }),
        name: f.get('name').trim(),
        smart: $('#listtype').value === 'Inteligente',
        logic: $('#logic').value,
        rules: $$('.rule').map(r => ({
          key: r.children[0].value,
          op: r.children[1].value,
          value: r.children[2].value
        }))
      };
    if (!l.name || l.smart && (!l.rules.length || l.rules.some(r => !r.value.trim()))) throw Error('Informe um nome e complete as regras.');
    if (f.get('cover').size) {
      l.cover = await dataURL(f.get('cover'));
      if (!validImage(l.cover)) throw Error('Capa inválida.');
    }
    if (old) Object.assign(old, l);else S.lists.push(l);
    S.seed = null;
    await saveLists();
    Router.go('list', l.id);
  } else if (el.id === 'addform') {
    let l = getList(),
      selected = f.getAll('id');
    l.ids = [...l.ids.filter(id => selected.includes(id)), ...selected.filter(id => !l.ids.includes(id))];
    await saveLists();
    refresh();
  } else if (el.id === 'verform') {
    let t = S.current,
      o = S.track(f.get('id'));
    let family = t.family || o.family || uid();
    if (o.family && o.family !== family && !confirm('Mover esta gravação para a família atual?')) return;
    t.family = o.family = family;
    o.versionLabel = f.get('label');
    await db.write([['tracks', t.id, t], ['tracks', o.id, o]]);
    refresh();
  } else if (el.id === 'sleepform') {
    let n = Number(f.get('minutes'));
    if (n <= 0 || n > 1440) throw Error('Escolha entre 1 e 1.440 minutos.');
    S.sleep = setTimeout(() => {
      audio.pause();
      S.sleep = null;
      render();
    }, n * 60000);
    refresh();
  } else if (el.id === 'shortcutform') {
    S.pref('shortcuts', f.getAll('shortcut'));
    refresh();
  } else if (el.id === 'moduleform') {
    let a = f.getAll('module');
    closeSheet();
    await WorkspaceManager.save([...WorkspaceManager.current().filter(k => a.includes(k)), ...a.filter(k => !WorkspaceManager.current().includes(k))]);
  }
}));
document.addEventListener('input', safe(async e => {
  let el = e.target,
    k = el.dataset.range,
    v = Number(el.value);
  if (el.id === 'libq') {
    S.lib.q = el.value;
    S.lib.limit = 100;
    $('#libresults').innerHTML = libraryResults();
  }
  if (el.id === 'globalq') {
    S.query = el.value;
    $('#results').innerHTML = SearchEngine.results(S.query);
    translateInterface($('#results'));
  }
  if (el.id === 'mapq') {
    MusicUniverse.q = el.value;
    MusicUniverse.build();
    MusicUniverse.draw();
    if (!$('#map')) {
      let pos = el.selectionStart;
      render();
      $('#mapq').focus();
      $('#mapq').setSelectionRange(pos, pos);
    }
  }
  if (el.matches('.seek') && Number.isFinite(audio.duration)) {
    audio.currentTime = v;
    if (el.closest('.song-timeline')) el.style.setProperty('--song-progress', clamp(v / audio.duration * 100, 0, 100) + '%');
  }
  if (el.dataset.marker) $('#mark' + el.dataset.marker).value = v.toFixed(3);
  if (/^mark[AB]$/.test(el.id)) $('[data-marker="' + el.id.slice(-1) + '"]').value = v;
  if (!k) return;
  let out = el.closest('label')?.querySelector('output');
  if (out) out.textContent = v + (el.dataset.suffix || '');
  if (k === 'volume') {
    for (const element of mediaElements) { element.volume = v; element.muted = v === 0; }
    S.pref(k, v);
  } else if (k.startsWith('eq') || k in fx.v) {
    if (k.startsWith('eq')) { fx.v.eq=eqValues(); fx.v.eq[Number(k.slice(2))] = v; } else fx.v[k] = v;
    if(!S.activeProfile) S.baseSound=structuredClone(fx.v);
    fx.apply(); drawEQ(); updatePresetSelection();
  } else {
    S.pref(k, v);
    if (k === 'blur' || k === 'size') ThemeManager.apply();
    if(k==='masterAmount') fx.apply();
  }
}));
document.addEventListener('change', safe(async e => {
  const el = e.target, k = el.dataset.pref;
  if (el.hasAttribute('data-processing')) {
    const inSheet = !!el.closest('#sheet');
    const pending = AudioEngine.setProcessing(el.checked);
    updateProcessingUI();
    if (!inSheet) $('#page [data-processing]')?.focus({preventScroll: true});
    try {
      await pending;
    } finally {
      const focused = document.activeElement?.hasAttribute('data-processing');
      updateProcessingUI();
      if (focused && !inSheet) $('#page [data-processing]')?.focus({preventScroll: true});
    }
    return;
  }
  if (el.hasAttribute('data-bypass')) {
    fx.v.bypass = el.checked;
    if(!S.activeProfile) S.baseSound=structuredClone(fx.v);
    fx.apply();
    if (!fx.v.bypass && AudioEngine.active && S.p.normalize) void normalizeTrack();
    await db.save('fx', fx.v);
    return;
  }
  if (k) {
    if (el.type === 'radio' && !el.checked) return;
    let v = el.type === 'checkbox' ? el.checked : el.value;
    S.pref(k, v);
    if (k === 'practiceLayer') {
      S.practiceIndex = 0;
      S.reveal = false;
    }
    if(k==='autoProfiles'&&S.current){if(v)SoundProfiles.apply(S.current);else{S.activeProfile=null;Object.assign(fx.v,S.baseSound||{});fx.apply()}}if (k === 'rate') TimeStretchEngine.apply();
    if (k === 'masterEnabled' || k === 'masterMode' || k === 'eqHeadroom') {
      if(k==='masterEnabled' && v && !AudioEngine.requested) {
        try { await AudioEngine.setProcessing(true); } catch(e) { toast(e.message); }
      }
      fx.apply(); SmartMaster.ensure();
      if(k==='masterEnabled' && !v && AudioEngine.active && S.p.normalize) void normalizeTrack();
    }
    if (k === 'normalize') {
      fx.apply();
      if (v && AudioEngine.active) void normalizeTrack();
    }
    ThemeManager.apply();
    render();
    if (el.type === 'radio' || el.type === 'checkbox') {
      $$('[data-pref]').find(control => control.dataset.pref === k &&
        (el.type !== 'radio' || control.checked))?.focus({preventScroll: true});
    }
  }
  if (el.dataset.lib) {
    S.lib[el.dataset.lib] = el.value;
    S.lib.limit = 100;
    if ($('#sheet').open) $('#libresults').innerHTML = libraryResults();
    else {
      render();
      if (el.type === 'radio') $('[data-lib="'+el.dataset.lib+'"]:checked')?.focus({preventScroll: true});
    }
  }
  if (el.dataset.sel) {
    if (el.checked) S.selected.add(el.dataset.sel);else S.selected.delete(el.dataset.sel);
  }
  if (el.id === 'listtype') {
    $('#rules').hidden = el.value !== 'Inteligente';
    $$('#rules input').forEach(i => i.required = !$('#rules').hidden);
  }
  if (el.id === 'lylayer') {
    S.lydraft[S.lykey] = $('#lytext').value;
    S.lykey = el.value;
    $('#lytext').value = S.lydraft[S.lykey];
  }
  if (el.id === 'lyoffset') {
    S.current.offset = Number(el.value) || 0;
    await saveT(S.current);
    render();
  }
  if (el.id === 'fxpreset' && el.value) {
    const value=el.value;
    if (value.startsWith('factory:')) {
      const preset=EQ_PRESETS.find(p=>p[0]===value.slice(8));
      if (!preset) return;
      fx.v.eq=[...preset[2]];
    } else if (value.startsWith('user:') && Object.hasOwn(fx.presets,value.slice(5))) {
      const saved=fx.presets[value.slice(5)];
      for(const k of Object.keys(fx.v)) if(Object.hasOwn(saved,k)) fx.v[k]=structuredClone(saved[k]);
    } else return;
    S.baseSound=structuredClone(fx.v);
    fx.apply();
    if (AudioEngine.active && S.p.normalize) void normalizeTrack();
    await db.save('fx', fx.v);
    render();
  }
  if (el.dataset.range && (el.dataset.range.startsWith('eq') || el.dataset.range in fx.v)) await db.save('fx', fx.v);
  if (el.dataset.range === 'hideWords') {
    render();
    $('[data-range="hideWords"]')?.focus({preventScroll: true});
  }
}));

