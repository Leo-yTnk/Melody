'use strict';
// One navigation hierarchy, independent of where a tool was opened.
const mainNav = ['home','library','playlist','explore'];
function navSection(route=S.route) {
  if (mainNav.includes(route.key) || route.key==='settings' || route.key==='search') return route.key;
  if (['studio','study','recording','vis','universe','space','stats'].includes(route.key)) return 'explore';
  if (route.key==='list') return 'playlist';
  if (route.key==='import') return 'library';
  return mainNav.includes(route.parent)?route.parent:'library';
}
const navLabel = k => k==='explore'?'Ferramentas':names[k];
const navbtn = (k, cls = 'nav') => '<button type="button" class="' + cls + (navSection()===k?' active':'') + '" data-act="go" ' + attr('key', k) + ' title="' + esc(navLabel(k)) + '" aria-label="' + esc(navLabel(k)) + '"' + (navSection()===k?' aria-current="page"':'') + '>' + ic(paths[k] ? k : 'music') + '<span>' + esc(navLabel(k)) + '</span></button>',
  shortcut = (k, i = 0) => '<button class="shortcut" data-act="go" ' + attr('key', k) + '><span class="tileicon ' + ['', 'blue', 'sand'][i % 3] + '">' + ic(k) + '</span><span><b>' + esc(names[k]) + '</b><small>' + esc({
    library: 'Faixas e álbuns',
    studio: 'Equalizador e efeitos',
    study: 'Letra sincronizada, treino de escuta e trechos',
    recording: 'BPM, tonalidade e comparação de gravações',
    space: 'Organize suas ferramentas',
    universe: 'Mapa da coleção',
    playlist: 'Coleções pessoais',
    lyrics: 'Letras sincronizadas',
    stats: 'Seu histórico'
  }[k] || 'Abrir ferramenta') + '</small></span><span class="chev">' + ic('next') + '</span></button>';
const record = () => '<svg class="record" aria-hidden="true" viewBox="0 0 400 400"><g transform="rotate(-19 200 200)"><circle cx="200" cy="200" r="192" fill="#092f32"/>' + Array.from({
  length: 83
}, (_, i) => '<circle cx="200" cy="200" r="' + (66 + i * 1.5) + '" fill="none" stroke="' + (i % 5 === 0 ? '#82aaa1' : '#507a72') + '" stroke-width="' + (i % 5 === 0 ? .85 : .58) + '"/>').join('') + '<circle cx="200" cy="200" r="64" fill="#d4e3c4"/><path d="M140 222h120a64 64 0 0 1-120 0" fill="#97b49b"/><g stroke="#335a4b" stroke-width="3" stroke-linecap="round"><path d="M177 175v8m6-13v17m6-20v23m6-20v17m6-13v8"/></g><circle cx="200" cy="200" r="5" fill="#113536"/></g></svg>';
function shell() {
  const k=S.route.key,tab=navSection();
  document.body.classList.toggle('fullplayer',k==='player'&&!!S.current);
  $('#side').innerHTML='<div class="brand"><i class="logo">'+ic('logo')+'</i><b>Melody</b></div><nav class="side-main" aria-label="Principal">'+mainNav.map(x=>navbtn(x)).join('')+'</nav><div class="stretch"></div>'+navbtn('settings')+'<div class="resize" data-resize="side"></div>';
  $('#tabs').innerHTML=mainNav.map(x=>navbtn(x,'tab')).join('');
  $('#tabs').style.setProperty('--tab',Math.max(0,mainNav.indexOf(tab)));
  $('#tabs').style.setProperty('--tabvis',mainNav.includes(tab)?1:0);
  $('#bar').innerHTML=I('Recolher ou expandir barra lateral','fold','panel').replace('class="icon"','class="icon menubtn"')+
    (S.history.length?I('Voltar','back','back'):'')+'<strong>'+esc(k==='explore'?'Ferramentas':names[k]||k)+'</strong><div class="stretch"></div>'+
    '<button class="searchtop" data-act="go" data-key="search" aria-label="Buscar">'+ic('search')+'<span>Buscar</span><kbd>⌘ K</kbd></button>'+
    I('Abrir ou recolher fila lateral','context','queue').replace('class="icon"','class="icon desktopOnly"')+
    I('Ajustes','go','settings','data-key="settings"').replace('class="icon"','class="icon mobile-settings"');
  mini();
}
function mini() {
  let t = S.current,
    e = $('#mini');
  const resume=$('.resume-line [data-act=toggle]');
  if(resume){
    const state=audio.paused?'play':'pause';
    if(resume.dataset.state!==state){
      resume.dataset.state=state;
      resume.innerHTML=ic(state)+esc(audio.paused?localizedText('Reproduzir','Play'):localizedText('Pausar','Pause'));
    }
  }
  e.hidden = !t || S.route.key === 'player';
  e.style.setProperty('--progress', (100 * clamp(audio.currentTime / (audio.duration || 1),0,1))+'%');
  if (e.hidden) {e.replaceChildren();e._markup=null;return;}
  const markup = '<button data-act="go" data-key="player" aria-label="Abrir player">' + art(t) + '</button><button class="trackname" data-act="go" data-key="player"><b>' + esc(t.title) + '</b><small>' + esc(t.artist || 'Artista desconhecido') + '</small></button>' + I('Faixa anterior', 'prev', 'prev').replace('class="icon"', 'class="icon desktop"') + I(audio.paused ? 'Reproduzir' : 'Pausar', 'toggle', audio.paused ? 'play' : 'pause') + I('Próxima faixa', 'skip', 'skip') + I('Fila', 'go', 'queue', 'data-key="queue"');
  if(e._markup!==markup&&e._track===t.id&&e._title===t.title&&e._artist===t.artist&&e._cover===t.cover&&e.querySelector('[data-act=toggle]')){const b=e.querySelector('[data-act=toggle]');b.innerHTML=ic(audio.paused?'play':'pause');b.setAttribute('aria-label',audio.paused?'Reproduzir':'Pausar');b.title=audio.paused?'Reproduzir':'Pausar';const flying=TransitionManager.flights.get('toggle')?.node;if(flying){flying.innerHTML=b.innerHTML;flying.setAttribute('aria-label',b.getAttribute('aria-label'));}e._markup=markup;}
  if(e._markup!==markup){const old=e.querySelector('.art');const preserve=old&&!old.classList.contains('motion-slot')&&e._track===t.id; e.innerHTML=markup;const fresh=e.querySelector('.art');if(preserve&&fresh&&TransitionManager.artKey(old)===TransitionManager.artKey(fresh))fresh.replaceWith(old);e._markup=markup;e._track=t.id;e._title=t.title;e._artist=t.artist;e._cover=t.cover;}
}
const playBtn = id => B('Reproduzir', 'play', 'play', 'btn primary', attr('id', id)),
  getTracks = ids => ids.map(id => S.track(id)).filter(Boolean),
  noTracks = () => empty('Sua biblioteca está vazia', 'Importe arquivos de áudio para começar.', 'library') + B('Importar músicas', 'go', 'import', 'btn', 'data-key="import"');
function trackArtworkButton(track) {
  return '<button type="button" class="song-library-art" data-act="trackdetail" ' + attr('id', track.id) +
    ' aria-label="' + esc('Detalhes de ' + track.title) + '">' + art(track) + '</button>';
}
function rows(ts, mode = 'normal') {
  if (!ts.length) return empty('Nenhuma faixa aqui', 'As músicas desta seleção aparecem aqui.');
  return '<div class="track-list">' + ts.map((t, i) => '<div class="row ' + (S.id === t.id ? 'playing' : '') + '" ' + attr('track', t.id) + (mode === 'queue' || mode === 'manual' ? ' draggable="true" ' + attr('order', i) : '') + '>' + (mode === 'queue' || mode === 'manual' ? '<span class="draggrip" data-grip="' + i + '" title="Arrastar faixa">' + ic('menu') + '</span>' : '') + (S.selecting && S.route.key === 'library' ? '<input type="checkbox" aria-label="Selecionar ' + esc(t.title) + '" data-sel="' + esc(t.id) + '" ' + (S.selected.has(t.id) ? 'checked' : '') + '>' : '') + (S.selecting && S.route.key === 'library' ? art(t) : trackArtworkButton(t)) + '<button class="trackname" data-act="play" ' + attr('id', t.id) + '><b>' + esc(t.title) + '</b><small>' + esc([t.artist || 'Artista desconhecido', t.album].filter(Boolean).join(' · ')) + '</small></button>' + (t.favorite ? ic('heart') : '') + '<span class="dur">' + fmt(t.duration) + '</span>' + I('Opções de ' + t.title, 'trackmenu', 'more', attr('id', t.id)) + '</div>').join('') + '</div>';
}
function card(t, act = 'play', label = t.title, sub = t.artist || 'Artista desconhecido', extra = attr('id', t.id)) {
  return '<button class="card" data-act="' + act + '" ' + extra + '>' + art(t) + '<b class="clip">' + esc(label) + '</b><small class="clip">' + esc(sub) + '</small></button>';
}
const daily = () => [...S.tracks].sort((a, b) => dailyHash(a.id) - dailyHash(b.id)).slice(0, 8);
function dailyHash(s) {
  let n = Math.floor(Date.now() / 86400000);
  for (let k of s) n = Math.imul(n ^ k.charCodeAt(0), 16777619);
  return n >>> 0;
}
function recommend() {
  let scores = new Map(),
    heard = new Map();
  for (let e of S.events) {
    let t = S.track(e.track);
    if (!t) continue;
    heard.set(t.id, (heard.get(t.id) || 0) + e.seconds);
    for (let k of ['artist', 'genre', 'language', 'album']) if (t[k]) scores.set(k + t[k], (scores.get(k + t[k]) || 0) + Math.min(300, e.seconds));
  }
  for (let t of S.tracks.filter(t => t.favorite)) for (let k of ['artist', 'genre']) if (t[k]) scores.set(k + t[k], (scores.get(k + t[k]) || 0) + 120);
  return S.tracks.map(t => ({
    t,
    score: ['artist', 'genre', 'language', 'album'].reduce((v, k) => v + (scores.get(k + t[k]) || 0), 0) / (1 + (heard.get(t.id) || 0) / 60)
  })).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 6).map(x => x.t);
}
function home() {
  const recent=[...S.tracks].sort((a,b)=>b.added-a.added);
  const t=S.current||recent[0];
  const albums=[...new Set(recent.map(t=>t.album).filter(Boolean))];
  const shortcuts='<section class="home-tools">'+sec('Acesso rápido',I('Personalizar atalhos','shortcuts','settings'))+
    '<div class="quick-links">'+S.p.shortcuts.map(k=>B(navLabel(k),'go',paths[k]?k:'music','quick-link',attr('key',k))).join('')+'</div></section>';
  const feature=t?'<section class="resume-line"><button class="resume-art" data-act="'+(S.current?'go':'trackdetail')+'" '+(S.current?'data-key="player"':attr('id',t.id))+' aria-label="'+esc(S.current?'Abrir player':'Detalhes de '+t.title)+'">'+art(t)+'</button><div class="resume-copy"><small>'+esc(S.current?'Continuar ouvindo':'Adicionada recentemente')+'</small><h2>'+esc(t.title)+'</h2><p>'+esc([t.artist,t.album].filter(Boolean).join(' · ')||t.name)+'</p><div class="controls">'+
    (S.current?B(audio.paused?'Reproduzir':'Pausar','toggle',audio.paused?'play':'pause','btn primary'):playBtn(t.id))+
    B(S.current?'Abrir player':'Detalhes',S.current?'go':'trackdetail',S.current?'next':'info','btn quiet',S.current?'data-key="player"':attr('id',t.id))+'</div></div></section>':
    '<section class="home-start"><div class="start-mark">'+ic('music')+'</div><div><h2>Sua biblioteca começa aqui.</h2><p class="help">Importe arquivos de áudio para ouvir e organizar sua música.</p>'+B('Importar músicas','files','plus','btn primary')+'</div></section>';
  return head('Início',t?B('Importar','go','plus','quiet','data-key="import"'):'')+
    feature+shortcuts+
    (t?sec('Adicionadas recentemente',B('Ver todas','go','next','quiet','data-key="library"'))+rows(recent.slice(0,6)):'')+
    (albums.length?sec('Álbuns recentes')+'<div class="rail">'+albums.slice(0,15).map(a=>card(findTracks('album',a)[0],'group',a,findTracks('album',a)[0].artist,attr('key','album')+' '+attr('value',a))).join('')+'</div>':'')+
    (S.lists.length?sec('Playlists',B('Ver todas','go','next','quiet','data-key="playlist"'))+'<div class="flat-list">'+S.lists.slice(0,4).map(listRow).join('')+'</div>':'');
}
const groups = ['title', 'album', 'artist', 'composer', 'folder', 'genre', 'language', 'year', 'format', 'tags', 'rating'];
function library() {
  const l=S.lib;
  const quickGroups=[['title','Faixas'],['album','Álbuns'],['artist','Artistas']];
  const otherGroups=groups.filter(k=>!quickGroups.some(([id])=>id===k));
  return head('Biblioteca',B('Importar','go','plus','quiet','data-key="import"'))+
    '<div class="library-toolbar"><div class="library-search"><input id="libq" type="search" aria-label="Pesquisar na biblioteca" placeholder="Pesquisar na biblioteca" value="'+esc(l.q)+'">'+
    I('Filtros','filters','settings')+I(S.selecting?'Concluir seleção':'Selecionar','select','check','aria-pressed="'+!!S.selecting+'"')+'</div>'+
    '<div class="library-views">'+segments('Agrupar por','group',l.group,quickGroups,'lib')+
    '<select aria-label="Outros agrupamentos" data-lib="group">'+opts([['title','Mais grupos'],...otherGroups.map(k=>[k,fields[k]])],otherGroups.includes(l.group)?l.group:'title')+'</select>'+
    B('Favoritas','favfilter','heart','chip '+(l.favs?'on':''))+'</div>'+
    '<div class="library-display">'+segments('Visualização','view',l.view,['Lista','Grade','Tabela'],'lib')+
    '<select aria-label="Ordenar" data-lib="sort">'+opts([['title','Título A–Z'],['artist','Artista A–Z'],['added','Mais recentes'],['duration','Duração'],['rating','Avaliação']],l.sort)+'</select>'+
    (S.selecting?B('Editar seleção','bulk','edit'):'')+'</div></div><div id="libresults">'+libraryResults()+'</div>';
}
function filtered() {
  let l = S.lib;
  return S.tracks.filter(t => (!l.favs||t.favorite)&&(!l.genre || t.genre === l.genre) && (!l.format || t.format === l.format) && norm([t.title, t.artist, t.album, t.tags].join(' ')).includes(norm(l.q))).sort((a, b) => ['added', 'rating', 'duration'].includes(l.sort) ? (+b[l.sort] || 0) - (+a[l.sort] || 0) : String(a[l.sort] || '').localeCompare(String(b[l.sort] || ''), 'pt-BR'));
}
function libraryResults() {
  let l = S.lib,
    ts = filtered();
  if (!S.tracks.length) return noTracks();
  if (!ts.length) return empty('Nenhum resultado', 'Altere a busca ou os filtros.');
  if (l.group !== 'title') {
    let m = new Map();
    for (let t of ts) {
      for (let k of l.group === 'tags' ? (t.tags || 'Sem informação').split(',').map(s => s.trim()) : [t[l.group] || 'Sem informação']) {
        if (!m.has(k)) m.set(k, []);
        m.get(k).push(t);
      }
    }
    return '<div class="grid">' + [...m].slice(0, l.limit).map(([k, a]) => card(a[0], 'group', k, a.length + ' faixa(s)', attr('key', l.group) + ' ' + attr('value', k))).join('') + '</div>' + (m.size > l.limit ? B('Mostrar mais', 'morelib') : '');
  }
  let a = ts.slice(0, l.limit);
  return (S.selecting || l.view === 'Lista' ? rows(a) : l.view === 'Grade' ? '<div class="grid">' + a.map(t => card(t)).join('') + '</div>' : '<div class="tablewrap"><table class="table"><thead><tr><th>Faixa</th><th>Artista</th><th>Álbum</th><th>Duração</th><th></th></tr></thead><tbody>' + a.map(t => '<tr><td>' + B(t.title, 'play', '', '', attr('id', t.id)) + '</td><td>' + esc(t.artist) + '</td><td>' + esc(t.album) + '</td><td>' + fmt(t.duration) + '</td><td>' + I('Opções', 'trackmenu', 'more', attr('id', t.id)) + '</td></tr>').join('') + '</tbody></table></div>') + (ts.length > l.limit ? B('Mostrar mais', 'morelib') : '');
}
function groupPage() {
  let [key, val] = S.route.arg,
    ts = key === 'tags' ? S.tracks.filter(t => (t.tags || 'Sem informação').split(',').map(s => s.trim()).includes(val)) : findTracks(key, val);
  return '<div class="collectionheader">' + art(ts[0], 'shared') + '<div><small>' + esc(fields[key]) + '</small><h1>' + esc(val) + '</h1><p>' + esc(key === 'album' ? ts[0]?.albumArtist || ts[0]?.artist || '' : '') + '</p><p class="sub">' + ts.length + ' faixa(s) · ' + fmt(ts.reduce((s, t) => s + t.duration, 0)) + '</p>' + B('Reproduzir', 'playcollection', 'play', 'btn primary') + '</div></div>' + sec('Faixas') + rows(ts);
}
function editor(ids) {
  let t = S.track(ids[0]),
    multi = ids.length > 1;
  if (!t) return toast('Selecione ao menos uma faixa.');
  S.editIds = ids;
  modal(multi ? 'Editar ' + ids.length + ' faixas' : 'Informações da faixa', '<p class="help">' + (multi ? 'Preencha os campos que deseja aplicar à seleção. ' : '') + 'As alterações ficam na biblioteca do Melody. O arquivo original é preservado.</p><form id="editform"><div class="columns">' + Object.entries(fields).filter(([k]) => !['folder', 'format'].includes(k) && (!multi || k !== 'title')).map(([k, l]) => field(l, k, multi ? '' : t[k], k === 'rating' ? 'number' : 'text')).join('') + '</div><label class="field">Capa<input type="file" name="cover" accept="image/*"></label><label class="field">Letra original<textarea name="lyrics">' + esc(multi ? '' : t.lyrics) + '</textarea></label><button class="btn primary">Salvar alterações</button></form>');
}
function importReportRows() {
  return S.report.slice(-300).reverse().map(importReportRow).join('');
}
function importReportRow([n,msg,id,state]) {
    const kind=state||(id?(msg==='Importada'?'success':'warning'):msg==='Duplicata ignorada'?'duplicate':'error');
    const label={success:'Importada',warning:'Aviso',duplicate:'Ignorada',error:'Falha'}[kind]||'Resultado';
    return '<div class="setting import-result"><div><b>'+esc(n)+'</b><div class="sub"><strong class="import-'+kind+'">'+esc(label)+'</strong> · '+esc(msg)+'</div></div>'+(id?I('Revisar metadados','edit','edit',attr('id',id)):'')+'</div>';
}
function importPage(){
  const active=S.importing, hasReport=S.report.length>0, progress=S.progress||[0,0];
  return head('Importar músicas')+(db.temporary?'<div class="notice temp-notice" role="status"><strong>Sessão temporária</strong><p class="help">As faixas importadas ficam nesta sessão. Para guardá-las, exporte um backup com áudio antes de fechar a página.</p>'+(S.tracks.length?B('Exportar backup com áudio','backupfull','save'):'')+'</div>':'')+
    '<div class="drop" id="drop">'+ic('import')+'<h2>Adicionar à biblioteca</h2><p class="help">Arraste arquivos de áudio para cá ou selecione no dispositivo.</p><div class="controls">'+B('Selecionar arquivos','files','plus','btn primary',active?'disabled':'')+B('Selecionar pasta','folder','folder','btn',active?'disabled':'')+'</div><p class="help">MP3, M4A, AAC, WAV, FLAC, ALAC, OGG e Opus. A reprodução depende do codec disponível.</p></div>'+
    (active||S.importStage?sec(active?'Importando':'Resultado da importação',active?B('Cancelar','cancelimport','','btn',S.cancel?'disabled':''):'')+'<div class="notice import-status"><div class="flex" style="justify-content:space-between"><strong id="import-stage" role="status" aria-live="polite">'+esc(S.importStage||'')+'</strong><span id="import-count">'+progress.join(' / ')+'</span></div><div id="import-file" class="help">'+esc(S.importFile||'')+'</div><progress id="import-progress" aria-label="Progresso da importação" value="'+progress[0]+'" max="'+Math.max(1,progress[1])+'"></progress><p id="import-summary" class="help">'+esc(LibraryManager.summaryText())+'</p></div>':'')+
    (S.importSaveError?'<p class="notice" role="alert">'+esc(S.importSaveError)+'</p>':'')+
    (active||hasReport?sec('Relatório da importação',B('Exportar relatório','reportout','save'))+'<div class="group log" id="import-live-log">'+importReportRows()+'</div>':'')+
    (!active&&hasReport&&!S.importStage?'<p class="help">'+esc(LibraryManager.summaryText())+'</p>':'')+'<p class="help">Seus arquivos ficam neste navegador. Mantenha um backup antes de limpar os dados do dispositivo.</p>';
}
class PlaylistManager {
  static tracks(l) {
    if (!l) return [];
    if (!l.smart) return getTracks(l.ids);
    return S.tracks.filter(t => {
      let a = l.rules.map(r => {
        let v = t[r.key];
        if (['plays', 'last'].includes(r.key)) {
          let ev = S.events.filter(e => e.track === t.id);
          v = r.key === 'plays' ? ev.length : ev.length ? new Date(ev.at(-1).at).toLocaleDateString('sv-SE') : '';
        }
        return r.op === 'igual' ? norm(v) === norm(r.value) : r.op === 'mínimo' ? Number(v) >= Number(r.value) : norm(v).includes(norm(r.value));
      });
      return l.logic === 'OR' ? a.some(Boolean) : a.every(Boolean);
    });
  }
  static export(l) {
    let s = '#EXTM3U\n' + this.tracks(l).map(t => '#EXTINF:' + Math.round(t.duration) + ',' + [t.artist, t.title].filter(Boolean).join(' - ') + '\n' + (t.folder ? t.folder + '/' : '') + t.name).join('\n');
    download(l.name + '.m3u8', new Blob([s], {
      type: 'audio/x-mpegurl;charset=utf-8'
    }));
  }
}
const listRow = l => '<button class="item" data-act="openlist" ' + attr('id', l.id) + '>' + art(l) + '<div><b>' + esc(l.name) + '</b><div class="sub">' + PlaylistManager.tracks(l).length + ' faixa(s) · ' + (l.smart ? 'Inteligente' : 'Manual') + '</div></div><span class="chev">' + ic('next') + '</span></button>';
function playlistPage() {
  return head('Playlists', B('Criar playlist', 'newlist', 'plus', 'btn primary')) + B('Importar M3U8', 'm3uin', 'import') + (S.lists.length ? '<div class="group">' + S.lists.map(listRow).join('') + '</div>' : empty('Suas playlists', 'Crie uma coleção manual ou reúna músicas por regras.', 'playlist'));
}
function listPage() {
  let l = S.lists.find(l => l.id === S.route.arg);
  if (!l) return playlistPage();
  let ts = PlaylistManager.tracks(l);
  return head(l.name, I('Opções da playlist', 'listmenu', 'more')) + '<div class="flex">' + art(l, 'shared') + '<small>' + ts.length + ' faixa(s) · ' + (l.smart ? 'Inteligente' : 'Manual') + '</small></div><div class="tools">' + (ts.length ? B('Reproduzir', 'playcollection', 'play', 'btn primary') : '') + B(l.smart ? 'Editar regras' : 'Adicionar músicas', l.smart ? 'editlist' : 'addtracks', 'plus') + '</div>' + rows(ts, l.smart ? 'normal' : 'manual');
}
function ruleHtml(r = {
  key: 'artist',
  op: 'contém',
  value: ''
}) {
  return '<div class="tools rule"><select aria-label="Campo da regra">' + opts([...Object.entries(fields), ['plays', 'Reproduções'], ['last', 'Última escuta (AAAA-MM-DD)']], r.key) + '</select><select aria-label="Operador">' + opts(['contém', 'igual', 'mínimo'], r.op) + '</select><input aria-label="Valor da regra" value="' + esc(r.value) + '">' + I('Remover regra', 'remrule', 'x') + '</div>';
}
function listEditor(l) {
  S.editList = l?.id;
  modal(l ? 'Editar playlist' : 'Nova playlist', '<form id="listform">' + field('Nome', 'name', l?.name || '') + '<label class="field">Tipo<select id="listtype">' + opts(['Manual', 'Inteligente'], l?.smart ? 'Inteligente' : 'Manual') + '</select></label><div id="rules" ' + (l?.smart ? '' : 'hidden') + '><select id="logic" aria-label="Combinar regras">' + opts([['AND', 'Todas as regras'], ['OR', 'Qualquer regra']], l?.logic) + '</select><div id="ruleitems">' + (l?.rules?.length ? l.rules : [{}]).map(ruleHtml).join('') + '</div>' + B('Adicionar regra', 'addrule', 'plus') + '</div><label class="field">Capa<input name="cover" type="file" accept="image/*"></label><button class="btn primary">Salvar playlist</button></form>');
  $('#listform [name=name]').required = true;
}
class SearchEngine {
  static results(q) {
    let has = v => norm(v).includes(norm(q)),
      block = (k, a) => a.length ? sec(k) + a.join('') : '';
    let ts = q ? S.tracks.filter(t => [t.title, t.album, t.artist, t.tags].some(has)).slice(0, 80) : [];
    let settingsFound = searchSettings(q);
    return (settingsFound ? sec('Ajustes') + settingsFound : '') + block('Ferramentas e comandos', Object.keys(names).filter(k => !['player', 'detail', 'album', 'artist', 'list', 'search', 'history'].includes(k) && has(names[k])).map(k => navbtn(k, 'item'))) + block('Playlists', S.lists.filter(l => has(l.name)).map(listRow)) + ['album', 'artist', 'tags'].map(k => block(fields[k], [...new Set(ts.map(t => t[k]).filter(x => x && has(x)))].map(v => B(v, 'group', k === 'artist' ? 'artist' : 'album', 'item', attr('key', k) + ' ' + attr('value', v))))).join('') + (ts.length ? sec('Faixas') + rows(ts) : '') || empty('Nenhum resultado', 'Tente outro título, artista ou comando.', 'search');
  }
}
const searchSettings = q => !q ? '' : Object.entries(settingSections).filter(([k, v]) => norm(v + ' ' + {
  appearance: 'tema claro escuro cor desfoque densidade fundo',
  storage: 'backup restauração quota exportar persistência',
  audio: 'equalizador presets efeitos',
  access: 'contraste teclado movimento tamanho',
  general: 'idioma início atalhos redefinir configurações restaurar padrões',
  playback: 'velocidade repetição volume contínua normalização',
  library: 'duplicatas pastas metadados'
}[k]).includes(norm(q))).map(([k, v]) => B(v, 'settingpage', 'settings', 'item', attr('key', k))).join('');
function searchPage() {
  return head('Buscar') + '<div class="tools"><input type="search" id="globalq" aria-label="Pesquisa universal" placeholder="Faixas, artistas, playlists ou ferramentas" value="' + esc(S.query || '') + '"></div><div id="results">' + SearchEngine.results(S.query || '') + '</div>';
}
function explore() {
  const favorites=[...new Set(S.tracks.filter(t=>t.favorite&&t.artist).map(t=>t.artist))],picks=recommend(),counts=StatisticsManager.ranks(S.events,'track');
  return head('Ferramentas')+
    sec('Escuta e criação')+'<div class="tool-list">'+['studio','study','recording','vis'].map(shortcut).join('')+'</div>'+
    sec('Organização e descoberta')+'<div class="tool-list">'+['universe','space','stats'].map(shortcut).join('')+'</div>'+
    (S.tracks.length?sec('Redescobrir na biblioteca')+'<div class="rail">'+daily().map(t=>card(t)).join('')+'</div>':'')+
    (picks.length?sec('Da sua coleção')+'<div class="rail">'+picks.map(t=>card(t)).join('')+'</div>':'')+
    (counts.length?sec('Mais reproduzidas')+rows(getTracks(counts.slice(0,5).map(x=>x[0]))):'')+
    (favorites.length?sec('Artistas favoritos')+'<div class="quick-links">'+favorites.map(a=>B(a,'group','artist','quick-link',attr('key','artist')+' '+attr('value',a))).join('')+'</div>':'');
}
const trackGate = () => S.tracks.length ? empty('Escolha uma faixa', 'Abra uma música para trabalhar com seu áudio e seus metadados.') + '<div class="group">' + rows(S.tracks.slice(0, 25)) + '</div>' : noTracks(),
  range = (label, key, value, min, max, step, suffix = '') => '<label class="sl"><span>' + esc(label) + '<output>' + esc(value) + esc(suffix) + '</output></span><input type="range" aria-label="' + esc(label) + '" ' + attr('range', key) + ' min="' + min + '" max="' + max + '" step="' + step + '" value="' + esc(value) + '" ' + attr('suffix', suffix) + '></label>',
  setting = (l, c) => '<div class="setting"><span>' + esc(l) + '</span>' + c + '</div>',
  sel = (k, v, a) => k==='rate'?TimeStretchEngine.control():'<select aria-label="' + esc(k) + '" ' + attr('pref', k) + '>' + opts(a, v) + '</select>',
  switchControl = (label, data, checked) => '<input type="checkbox" role="switch" aria-label="' +
    esc(label) + '" ' + data + (checked ? ' checked' : '') + '>',
  togglePref = (k, label = k) => switchControl(label, attr('pref', k), S.p[k]),
  prefSlider = (label, k, value, min, max, step, suffix = '') =>
    '<div class="setting slider-setting">' + range(label, k, value, min, max, step, suffix) + '</div>',
  segments = (label, key, value, choices, scope = 'pref') =>
    '<div class="segments choice-segments" role="group" aria-label="' + esc(label) + '">' +
    choices.map(option => {
      const [id, text] = Array.isArray(option) ? option : [option, option];
      return '<label class="segment"><input type="radio" name="' + scope + '-' + key + '" ' +
        attr(scope, key) + ' value="' + esc(id) + '"' + (String(id) === String(value) ? ' checked' : '') +
        '><span>' + esc(text) + '</span></label>';
    }).join('') + '</div>';
function toolPage(page, sections) {
  const selected = sections.find(([key]) => key === S.route.arg) || sections[0];
  return head(names[page]) + (S.current ? '<p class="tagline">' + esc(S.current.title) + '</p>' : '') +
    '<nav class="segments tool-segments" aria-label="' + esc(names[page]) + '">' +
    sections.map(([key, label]) => B(label, 'toolsection', '', 'segment', attr('section', key) +
      (selected[0] === key ? ' aria-current="page"' : ''))).join('') +
    '</nav><section class="tool-content" aria-label="' + esc(selected[1]) + '">' +
    (S.current ? selected[2]() : trackGate()) + '</section>';
}

