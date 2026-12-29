'use strict';
class MusicUniverse {
  static build() {
    let artists = new Map(),
      ts = S.tracks.filter(t => !this.q || norm([t.artist, t.album, t.title, t.tags].join(' ')).includes(norm(this.q)));
    for (let t of ts) {
      let a = t.artist || 'Sem artista',
        b = t.album || 'Sem álbum';
      if (!artists.has(a)) artists.set(a, new Map());
      if (!artists.get(a).has(b)) artists.get(a).set(b, []);
      artists.get(a).get(b).push(t);
    }
    this.nodes = [];
    this.edges = [];
    let i = 0,
      ids = new Map(),
      families = new Map();
    for (let [a, albums] of artists) {
      let theta = i * 2.39996,
        r = Math.sqrt(i++) * 260,
        x = Math.cos(theta) * r,
        y = Math.sin(theta) * r,
        node = {
          x,
          y,
          type: 'artist',
          value: a,
          label: a,
          r: 9
        };
      this.nodes.push(node);
      let j = 0;
      for (let [album, tracks] of albums) {
        let ang = 2 * Math.PI * j++ / albums.size,
          dist = 100 + Math.sqrt(albums.size) * 8,
          an = {
            x: x + Math.cos(ang) * dist,
            y: y + Math.sin(ang) * dist,
            label: album,
            value: album,
            type: 'album',
            r: 6
          };
        this.nodes.push(an);
        this.edges.push([node, an]);
        tracks.forEach((t, k) => {
          let phi = k * 2.39996,
            rad = 24 + Math.sqrt(k) * 12,
            n = {
              x: an.x + Math.cos(phi) * rad,
              y: an.y + Math.sin(phi) * rad,
              label: t.title,
              id: t.id,
              type: 'track',
              r: t.favorite ? 5 : 3.8
            };
          this.nodes.push(n);
          ids.set(t.id, n);
          this.edges.push([an, n]);
          if (t.family) {
            if (families.has(t.family)) this.edges.push([families.get(t.family), n, 'version']);else families.set(t.family, n);
          }
        });
      }
    }
    let lastTag = new Map();
    for (let t of ts) for (let label of (t.tags || '').split(',').map(s => s.trim()).filter(Boolean)) {
      if (lastTag.has(label)) this.edges.push([lastTag.get(label), ids.get(t.id), 'tag']);
      lastTag.set(label, ids.get(t.id));
    }
    for (let l of S.lists) {
      let a = PlaylistManager.tracks(l).map(t => ids.get(t.id)).filter(Boolean);
      for (let j = 1; j < a.length; j++) this.edges.push([a[j - 1], a[j], 'playlist']);
    }
  }
  static draw() {
    let c = $('#map');
    if (!c) return;
    let w = c.clientWidth,
      h = c.clientHeight;
    c.width = w;
    c.height = h;
    let x = c.getContext('2d'),
      s = this.zoom || 1,
      px = n => w / 2 + (n.x + (this.dx || 0)) * s,
      py = n => h / 2 + (n.y + (this.dy || 0)) * s;
    x.lineWidth = .9;
    for (let [a, b, k] of this.edges) {
      x.strokeStyle = k === 'version' ? '#c59154' : k === 'playlist' ? '#7695b5' : k === 'tag' ? '#927789' : '#91a79e';
      x.globalAlpha = k ? .75 : .45;
      x.setLineDash(k ? [4, 4] : []);
      x.beginPath();
      x.moveTo(px(a), py(a));
      x.lineTo(px(b), py(b));
      x.stroke();
    }
    x.globalAlpha = 1;
    x.setLineDash([]);
    for (let n of this.nodes) {
      let a = px(n),
        b = py(n);
      if (a < 0 || b < 0 || a > w || b > h) continue;
      x.beginPath();
      x.fillStyle = n.type === 'artist' ? '#38776d' : n.type === 'album' ? '#b58146' : getComputedStyle(c).getPropertyValue('--accent');
      x.arc(a, b, Math.max(3, n.r * s), 0, 7);
      x.fill();
      if (n === this.selected || n.type !== 'track' && s > .45) {
        x.font = '12px system-ui';
        x.fillStyle = getComputedStyle(c).color;
        x.fillText(n.label, a + 9, b - 8);
      }
    }
  }
  static page() {
    this.build();
    return head('Music Universe') + '<p class="tagline">Artistas, álbuns e faixas da sua coleção.</p><div class="tools"><input type="search" id="mapq" aria-label="Filtrar mapa" placeholder="Filtrar o mapa" value="' + esc(this.q || '') + '">' + B('−', 'zoomout') + B('+', 'zoomin') + B('Enquadrar', 'fitmap') + '</div>' + (this.nodes.length ? '<canvas class="map" id="map" aria-label="Mapa musical interativo"></canvas><p class="help">Arraste para mover. Selecione um ponto para abrir. Linhas tracejadas ligam versões, tags e faixas de playlists.</p><div id="mapselection"></div>' : empty('Nenhuma constelação', 'Importe músicas ou ajuste o filtro.', 'universe'));
  }
  static fit() {
    let c = $('#map');
    if (!c || !this.nodes.length) return;
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    for (let n of this.nodes) {
      minX = Math.min(minX, n.x);
      maxX = Math.max(maxX, n.x);
      minY = Math.min(minY, n.y);
      maxY = Math.max(maxY, n.y);
    }
    this.zoom = clamp(Math.min(c.clientWidth / (maxX - minX + 100), c.clientHeight / (maxY - minY + 80)), .04, 2);
    this.dx = -(minX + maxX) / 2;
    this.dy = -(minY + maxY) / 2;
    this.draw();
  }
  static hit(c, x, y) {
    let r = c.getBoundingClientRect(),
      s = this.zoom || 1,
      a = (x - r.left - r.width / 2) / s - (this.dx || 0),
      b = (y - r.top - r.height / 2) / s - (this.dy || 0),
      n = this.nodes.map(n => [Math.hypot(a - n.x, b - n.y), n]).sort((a, b) => a[0] - b[0])[0];
    if (!n || n[0] * s > 19) return;
    this.selected = n[1];
    let t = n[1];
    $('#mapselection').innerHTML = t.id ? rows([S.track(t.id)]) : B(t.label, 'group', t.type, 'btn', attr('key', t.type) + ' ' + attr('value', t.value === 'Sem artista' || t.value === 'Sem álbum' ? 'Sem informação' : t.value));
    this.draw();
  }
}
StatisticsManager.ranks = function (e, key, metric = 'plays') {
  let m = new Map();
  for (let v of e) {
    let t = S.track(v.track);
    if (!t || v.seconds <= 0) continue;
    let k = key === 'track' ? v.track : t[key] || 'Sem informação';
    m.set(k, (m.get(k) || 0) + (metric === 'plays' ? 1 : v.seconds));
  }
  return [...m].sort((a, b) => b[1] - a[1]);
};
function statsPage() {
  let days = +S.p.period || 7,
    start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  let e = S.events.filter(x => x.at >= +start && x.seconds > 0),
    tot = e.reduce((s, x) => s + x.seconds, 0),
    unique = new Set(e.map(v => v.track)).size,
    bins = Array(days > 31 ? 12 : days === 1 ? 24 : days).fill(0);
  for (let v of e) {
    let i = days === 1 ? new Date(v.at).getHours() : Math.floor((v.at - start) / (86400000 * days) * bins.length);
    bins[clamp(i, 0, bins.length - 1)] += v.seconds;
  }
  S.chartBins = bins;
  let max = Math.max(...bins, 1),
    chart = '<svg viewBox="0 0 600 110" width="100%" height="130" role="img" aria-label="Tempo ouvido no período">' + bins.map((v, i) => '<rect role="button" tabindex="0" data-act="chartdetail" data-i="' + i + '" aria-label="Intervalo ' + (i + 1) + ', ' + Math.round(v) + ' segundos" x="' + (i * 600 / bins.length + 1) + '" y="' + (105 - 100 * v / max) + '" width="' + Math.max(2, 600 / bins.length - 3) + '" height="' + (1 + 100 * v / max) + '" rx="2" fill="var(--accent)"><title>' + fmt(v) + ' ouvidos</title></rect>').join('') + '</svg>';
  let key = S.p.statkey || 'artist',
    hours = Array(24).fill(0);
  e.forEach(v => hours[new Date(v.at).getHours()] += v.seconds);
  return head('Estatísticas', sel('period', days, [[1, 'Hoje'], [7, 'Semana'], [30, 'Mês'], [365, 'Ano']])) + sec('Tempo ouvido') + '<h1>' + Math.floor(tot / 3600) + ' h ' + Math.floor(tot % 3600 / 60) + ' min</h1><p class="sub">' + Math.floor(tot) + ' segundos de reprodução</p>' + chart + '<div class="times"><small>' + start.toLocaleDateString('pt-BR') + '</small><small>Agora</small></div><div class="group">' + setting('Reproduções', e.length) + setting('Taxa de conclusão', (e.length ? Math.round(e.filter(v => v.completed).length / e.length * 100) : 0) + '%') + setting('Escutas repetidas', Math.max(0, e.length - unique)) + setting('Horário mais ouvido', e.length ? hours.indexOf(Math.max(...hours)) + ' h' : '—') + '</div>' + sec('Distribuição', sel('statkey', key, [['artist', 'Artistas'], ['album', 'Álbuns'], ['track', 'Faixas'], ['genre', 'Gêneros'], ['language', 'Idiomas'], ['versionLabel', 'Versões']])) + '<div class="group">' + (StatisticsManager.ranks(e, key, 'time').slice(0, 25).map(([k, v]) => setting(key === 'track' ? S.track(k)?.title : k, fmt(v))).join('') || empty('Sem escutas neste período', 'As estatísticas começam durante a reprodução.', 'stats')) + '</div>' + sec('Histórico') + e.slice(-40).reverse().map(x => setting(S.track(x.track)?.title || 'Faixa removida', '<small>' + new Date(x.at).toLocaleString('pt-BR') + ' · ' + fmt(x.seconds) + '</small>')).join('');
}
const presets = {
  Minimal: ['player', 'queue'],
  Audiophile: ['player', 'studio', 'vis'],
  Lyrics: ['player', 'lyrics'],
  'Music Study': ['player', 'lyrics', 'loop', 'version'],
  Immersive: ['vis', 'player']
};
class WorkspaceManager {
  static page() {
    let layout = S.layouts[S.p.layout] || presets[S.p.layout] || presets.Minimal;
    return head('Workspace', B('Salvar como', 'savelayout', 'save')) + '<div class="tools">' + sel('layout', S.p.layout || 'Minimal', [...new Set([...Object.keys(presets), ...Object.keys(S.layouts)])]) + B('Módulos', 'modules', 'settings') + '</div><div class="ws">' + layout.map((k, i) => '<details class="module" data-module="' + k + '" ' + (S.p.closed?.includes(k) ? '' : 'open') + ' style="' + (Number(S.p.heights?.[k]) ? 'height:' + Number(S.p.heights[k]) + 'px' : '') + '"><summary draggable="true" data-moduleorder="' + i + '">' + esc(names[k] || k) + '</summary>' + this.body(k) + '</details>').join('') + '</div>';
  }
  static body(k) {
    let t = S.current;
    if (k === 'player') return t ? '<div class="flex">' + art(t) + '<b>' + esc(t.title) + '</b>' + I('Reproduzir ou pausar', 'toggle', audio.paused ? 'play' : 'pause') + '</div>' : trackGate();
    if (k === 'queue') return rows(getTracks(S.queue).slice(0, 12));
    if (k === 'vis') return outputMonitor(S.p.vmode || visualModes[0]) + (!AudioEngine.active
      ? B('Abrir visualizador', 'go', 'vis', 'btn', attr('key', 'vis')) : '');
    if (k === 'lyrics' && t) return lyricsView() + B('Editor', 'lyedit');
    if (k === 'studio') return range('Ganho', 'gain', fx.v.gain, -18, 12, .1, ' dB') + B('Abrir equalizador', 'go', 'studio', 'btn', 'data-key="studio"');
    if (k === 'detail' && t) return setting(t.title, esc(t.format)) + setting('Duração', fmt(t.duration)) + B('Detalhes da música', 'trackdetail', 'info', 'btn', attr('id', t.id));
    if (k === 'stats') return setting('Tempo ouvido', fmt(S.events.reduce((s, v) => s + v.seconds, 0)));
    if (k === 'history') return rows(getTracks(S.events.slice(-5).reverse().map(v => v.track)));
    if (k === 'loop' && t) return (t.loops || []).map((l, i) => B(l.name, 'loopload', 'loop', 'btn', attr('i', i))).join('') + B('Editar loops', 'go', 'edit', 'btn', 'data-key="loop"');
    if (k === 'version' && t) return rows(t.family ? S.tracks.filter(x => x.family === t.family) : [t]) + B('Associar versão', 'versionadd', 'plus');
    return B('Abrir ' + (names[k] || k), 'go', '', 'btn', attr('key', k === 'detail' ? 'library' : k));
  }
  static current() {
    return [...(S.layouts[S.p.layout] || presets[S.p.layout] || presets.Minimal)];
  }
  static async save(l, n = S.p.layout || 'Minimal') {
    S.layouts[n] = l;
    S.pref('layout', n);
    await db.save('layouts', S.layouts);
    render();
  }
}
async function checksum(blob){
 if(!globalThis.crypto?.subtle||blob.size>64*1048576)return null;
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
}
class BackupManager {
  static async export(full) {
    const meta = structuredClone({
        version: 1,
        tracks: S.tracks,
        lists: S.lists,
        events: S.events,
        layouts: S.layouts,
        prefs: S.p,
        fx: fx.v,profiles110:S.profiles||{},
        presets: fx.presets,
        queue: S.queue,queue110:QueueManager.snapshot(),
        background: S.bg || '',
        resume: S.id ? {
          id: S.id,
          time: audio.currentTime
        } : null,
        full,
        parts: []
      });
    const blobs = [];
    if (full) {
      for (const t of meta.tracks) {
        const b = await db.read('audio', t.id);
        if (!b || b.size !== t.size) throw Error('Áudio ausente ou alterado durante o backup: ' + t.name);
        meta.parts.push([t.id,b.size,b.type,await checksum(b)]);
        blobs.push(b);
      }
    }
    let header = new TextEncoder().encode(JSON.stringify(meta)),
      len = new Uint8Array(4);
    new DataView(len.buffer).setUint32(0, header.length);
    download(full ? 'Melody-com-audio.melody' : 'Melody-metadados.melody', new Blob(['LYRIA01\n', len, header, ...blobs], {
      type: 'application/octet-stream'
    }));
    if (full) {
      try {
        const date = Date.now();
        await db.save('lastFullBackup', date);
        showBackupDate($('#lastbackup'), date);
      } catch {}
    }
    toast('Backup preparado.');
  }
  static async restore(file) {
    if (!file) return;
    if (S.importing || this.restoring) throw Error('Aguarde a importação ou restauração em andamento.');
    this.restoring = true;
    try {
      await this.merge(file);
    } finally {
      this.restoring = false;
    }
  }
  static async merge(f) {
    let head = await f.slice(0, 12).arrayBuffer();
    if (head.byteLength < 12 || new TextDecoder().decode(head.slice(0, 8)) !== 'LYRIA01\n') throw Error('Arquivo de backup inválido.');
    let off = 12 + new DataView(head).getUint32(8);
    if (off > f.size) throw Error('Backup incompleto.');
    let m = JSON.parse(await f.slice(12, off).text());
    if (m.version !== 1 || !Array.isArray(m.tracks) || !Array.isArray(m.parts) || !Array.isArray(m.lists)) throw Error('Estrutura incompatível.');
    if (!m.full && m.parts.length) throw Error('Backup de metadados com anexos inesperados.');
    let ops = [],
      ids = new Set();
    for (let t of m.tracks) {
      if (!t || typeof t.id !== 'string' || typeof t.title !== 'string' || typeof t.name !== 'string' || !Number.isFinite(t.size) || !Number.isFinite(t.duration) || t.size < 0 || t.duration < 0 || ids.has(t.id)) throw Error('Faixa inválida no backup.');
      ids.add(t.id);
      if (!m.full && !S.track(t.id)) continue;
      ops.push(['tracks', t.id, t]);
    }
    if(!Array.isArray(m.events||[])||(m.events||[]).some(e=>!e||typeof e.id!=='string'||typeof e.track!=='string'||!Number.isFinite(e.at)||!Number.isFinite(e.seconds)||e.seconds<0))throw Error('Histórico inválido.');
    const byId=new Map(m.tracks.map(t=>[t.id,t]));
    for (let [id, len, mime, hash] of m.parts) {
      if (!ids.has(id) || !Number.isSafeInteger(len) || len < 0 || off + len > f.size) throw Error('Dados de áudio incompletos.');
      const part=f.slice(off,off+len,mime);if(byId.get(id).size!==len)throw Error('Tamanho do áudio divergente.');if(hash){const actual=await checksum(part);if(actual&&hash!==actual)throw Error('Integridade do áudio inválida.');}ops.push(['audio',id,part]);
      off += len;
    }
    if (m.lists.some(l => !l || typeof l.id !== 'string' || typeof l.name !== 'string' || !Array.isArray(l.ids) || l.smart && !Array.isArray(l.rules))) throw Error('Playlist inválida no backup.');
    if (off !== f.size || m.full && (m.parts.length !== ids.size || new Set(m.parts.map(p => p[0])).size !== ids.size)) throw Error('Backup truncado.');
    const collisions = m.tracks.filter(t => S.track(t.id)).length;
    const existingLists = new Set(S.lists.map(list => list.id));
    const replacedLists = m.lists.filter(list => existingLists.has(list.id)).length;
    const preview = [
      (m.full ? 'Faixas novas: ' : 'Faixas sem correspondência: ') + (m.tracks.length - collisions),
      'Faixas que serão atualizadas: ' + collisions,
      'Playlists novas: ' + (m.lists.length - replacedLists),
      'Playlists que serão atualizadas: ' + replacedLists
    ].join('\n');
    if (!confirm((m.full ? 'Mesclar backup com áudio?' : 'Mesclar backup de metadados?') + '\n\n' + preview)) return;
    let lists = new Map(S.lists.map(l => [l.id, l]));
    m.lists.forEach(l => lists.set(l.id, l));
    ops.push(['state', 'lists', [...lists.values()]], ['state', 'queue', m.queue || []],['state','queue110',m.queue110||null], ['state', 'layouts', m.layouts || {}], ['state', 'background', validImage(m.background) ? m.background : ''], ['state', 'resume', m.resume || null], ['state','profiles110',m.profiles110||{}],['state', 'fx', m.fx || fx.v], ['state', 'presets', m.presets || {}]);
    for (let e of m.events || []) ops.push(['events', e.id, e]);
    PlaybackManager.token++;
    audio.pause();
    StatisticsManager.end();
    await db.write(ops);
    Object.assign(S.p, m.prefs || {});
    S.pref('theme', S.p.theme);
    S.id = null;
    S.loop = null;
    AudioTransport.clear();
    PlaybackManager.waveCache.clear();
    await hydrateLibrary();
    fx.apply();
    render();
    toast('Backup restaurado.');
  }
}
