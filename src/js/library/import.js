'use strict';
class MetadataParser {
  static async parse(file) {
    let buf = new Uint8Array(await file.slice(0, 12 * 1048576).arrayBuffer()),
      v = new DataView(buf.buffer),
      txt = (p, n, e = 'utf-8') => new TextDecoder(e).decode(buf.subarray(p, p + n)).replace(/\0+$/g, '').trim(),
      u32 = (p, l = false) => v.getUint32(p, l),
      sync = p => (buf[p] << 21) + (buf[p + 1] << 14) + (buf[p + 2] << 7) + buf[p + 3],
      m = {},
      map = {
        TIT2: 'title',
        TPE1: 'artist',
        TPE2: 'albumArtist',
        TALB: 'album',
        TCOM: 'composer',
        TCON: 'genre',
        TDRC: 'year',
        TYER: 'year',
        TRCK: 'track',
        TPOS: 'disc',
        TLAN: 'language'
      },
      commentMap = {
        TITLE: 'title',
        ARTIST: 'artist',
        ALBUMARTIST: 'albumArtist',
        ALBUM: 'album',
        DATE: 'year',
        GENRE: 'genre',
        LANGUAGE: 'language',
        COMPOSER: 'composer',
        TRACKNUMBER: 'track',
        DISCNUMBER: 'disc',
        LYRICS: 'lyrics'
      };
    const pic = async (p, n, mime) => {
      if (n > 0 && n < 8 * 1048576 && p + n <= buf.length) {
        let d = await dataURL(new Blob([buf.subarray(p, p + n)], {
          type: mime
        }));
        if (validImage(d)) m.cover = d;
      }
    };
    function comments(p, end) {
      if (p + 4 > end) return;
      p += 4 + u32(p, true);
      if (p + 4 > end) return;
      let count = u32(p, true);
      p += 4;
      while (count-- > 0 && p + 4 <= end) {
        let n = u32(p, true);
        p += 4;
        if (p + n > end) break;
        let s = txt(p, n),
          i = s.indexOf('='),
          key = commentMap[s.slice(0, i).toUpperCase()];
        if (key) m[key] = s.slice(i + 1);else if (s.slice(0, i).toUpperCase() === 'METADATA_BLOCK_PICTURE' && n < 9 * 1048576) {
          try {
            let raw = atob(s.slice(i + 1)),
              bytes = Uint8Array.from(raw, c => c.charCodeAt(0)),
              dv = new DataView(bytes.buffer),
              j = 4,
              mimeLen = dv.getUint32(j);
            j += 4;
            let mime = new TextDecoder().decode(bytes.subarray(j, j + mimeLen));
            j += mimeLen;
            j += 4 + dv.getUint32(j) + 16;
            let len = dv.getUint32(j);
            j += 4;
            if (j + len <= bytes.length) {
              let parts = [];
              for (let h = j; h < j + len; h += 8192) parts.push(String.fromCharCode(...bytes.subarray(h, Math.min(j + len, h + 8192))));
              let cover = 'data:' + mime + ';base64,' + btoa(parts.join(''));
              if (validImage(cover)) m.cover = cover;
            }
          } catch {}
        }
        p += n;
      }
    }
    try {
      if (txt(0, 3) === 'ID3') {
        let ver = buf[3],
          end = Math.min(buf.length, 10 + sync(6)),
          p = 10;
        if (buf[5] & 64) p += ver === 4 ? sync(p) : 4 + u32(p);
        while (p + 10 <= end && buf[p]) {
          let k = txt(p, 4),
            n = ver === 4 ? sync(p + 4) : u32(p + 4),
            a = p + 10,
            b = a + n;
          if (!n || b > end) break;
          let en = ['windows-1252', 'utf-16', 'utf-16be', 'utf-8'][buf[a]] || 'utf-8';
          if (map[k]) m[map[k]] = txt(a + 1, n - 1, en).replace(/\0/g, ', ');
          if (k === 'APIC' || k === 'USLT') {
            let j = a + 1,
              mime;
            if (k === 'APIC') {
              let z = buf.indexOf(0, j);
              if (z < 0 || z > b) break;
              mime = txt(j, z - j);
              j = z + 2;
            } else j += 3;
            let width = buf[a] === 1 || buf[a] === 2 ? 2 : 1;
            while (j + width <= b && (buf[j] || width === 2 && buf[j + 1])) j += width;
            j += width;
            if (k === 'APIC') await pic(j, b - j, mime);else m.lyrics = txt(j, b - j, en);
          }
          p = b;
        }
      }
      if (txt(0, 4) === 'fLaC') {
        let p = 4;
        while (p + 4 <= buf.length) {
          let type = buf[p] & 127,
            last = buf[p] & 128,
            n = (buf[p + 1] << 16) + (buf[p + 2] << 8) + buf[p + 3],
            j = p + 4,
            end = j + n;
          if (end > buf.length) break;
          if (type === 4) comments(j, end);
          if (type === 6) {
            j += 4;
            let a = u32(j),
              mime = txt(j + 4, a);
            j += 4 + a;
            j += 4 + u32(j) + 16;
            await pic(j + 4, u32(j), mime);
          }
          p = end;
          if (last) break;
        }
      }
      if (txt(0, 4) === 'OggS') {
        let packets = [],
          chunks = [],
          p = 0;
        while (p + 27 <= buf.length && packets.length < 3 && txt(p, 4) === 'OggS') {
          let count = buf[p + 26],
            j = p + 27 + count;
          for (let i = 0; i < count; i++) {
            let n = buf[p + 27 + i];
            if (j + n > buf.length) break;
            chunks.push(buf.slice(j, j + n));
            j += n;
            if (n < 255) {
              packets.push(new Uint8Array(await new Blob(chunks).arrayBuffer()));
              chunks = [];
            }
          }
          if (j <= p) break;
          p = j;
        }
        for (let b of packets) {
          let sig = new TextDecoder().decode(b.subarray(0, 8)),
            o = sig.startsWith('OpusTags') ? 8 : b[0] === 3 && sig.slice(1, 7) === 'vorbis' ? 7 : 0;
          if (o) {
            buf = b;
            v = new DataView(b.buffer);
            comments(o, b.length);
            break;
          }
        }
      }
      if (txt(4, 4) === 'ftyp') {
        let p = 0;
        while (p + 8 <= file.size) {
          let h = new DataView(await file.slice(p, p + 16).arrayBuffer()),
            n = h.getUint32(0),
            k = String.fromCharCode(...new Uint8Array(h.buffer, 4, 4));
          if (n === 1 && h.byteLength >= 16) n = Number(h.getBigUint64(8));
          if (n < 8 || p + n > file.size) break;
          if (k === 'moov' && n <= 32 * 1048576) {
            buf = new Uint8Array(await file.slice(p, p + n).arrayBuffer());
            v = new DataView(buf.buffer);
            const atoms = async (a, b, parent = '') => {
              while (a + 8 <= b) {
                let n = u32(a),
                  k = String.fromCharCode(...buf.slice(a + 4, a + 8));
                if (n < 8 || a + n > b) break;
                let data = a + 16;
                if (['moov', 'udta', 'meta', 'ilst'].includes(k) || parent === 'ilst') await atoms(a + 8 + (k === 'meta' ? 4 : 0), a + n, k);else if (k === 'data' && data <= a + n) {
                  let prop = {
                    '©nam': 'title',
                    '©ART': 'artist',
                    'aART': 'albumArtist',
                    '©alb': 'album',
                    '©day': 'year',
                    '©gen': 'genre',
                    '©wrt': 'composer',
                    '©lyr': 'lyrics'
                  }[parent];
                  if (prop) m[prop] = txt(data, a + n - data);
                  if (parent === 'covr') await pic(data, a + n - data, u32(a + 8) === 14 ? 'image/png' : 'image/jpeg');
                  if (['trkn', 'disk'].includes(parent) && data + 4 <= a + n) m[parent === 'trkn' ? 'track' : 'disc'] = String(v.getUint16(data + 2));
                }
                a += n;
              }
            };
            await atoms(0, n);
            break;
          }
          p += n;
        }
      }
      if (file.size >= 128) {
        let end = new Uint8Array(await file.slice(-128).arrayBuffer());
        if (String.fromCharCode(...end.slice(0, 3)) === 'TAG') {
          let d = new TextDecoder('windows-1252');
          for (let [key, p, n] of [['title', 3, 30], ['artist', 33, 30], ['album', 63, 30], ['year', 93, 4]]) m[key] ||= d.decode(end.slice(p, p + n)).replace(/\0/g, '').trim();
        }
      }
    } catch {/* Preserve readable tags when optional frames are damaged. */}
    return m;
  }
}
function probeAudio(file, signal) {
  return new Promise(resolve => {
    const a = new Audio();
    const url = URL.createObjectURL(file);
    let timer, settled = false;
    const finish = (duration, warning = '', invalid = false) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      a.onloadedmetadata = a.onerror = null;
      a.removeAttribute('src'); a.load(); URL.revokeObjectURL(url);
      resolve({duration, warning, invalid});
    };
    const cancel = () => finish(0, 'Verificação cancelada');
    a.onloadedmetadata = () => Number.isFinite(a.duration) && a.duration > 0
      ? finish(a.duration) : finish(0, 'Duração não identificada');
    a.onerror = () => finish(0, 'O navegador não conseguiu ler o áudio (codec incompatível ou arquivo danificado)', true);
    timer = setTimeout(() => finish(0, 'Tempo limite para ler o áudio; reprodução não confirmada'), 10000);
    if (signal?.aborted) return cancel();
    signal?.addEventListener('abort', cancel, {once:true});
    a.preload = 'metadata'; a.src = url;
  });
}
async function durationOf(file) { return (await probeAudio(file)).duration; }
const localizedText = (pt,en) => S.p.lang === 'en' ? en : pt;
class LibraryManager {
  static message(e) {
    return ({QuotaExceededError:'Espaço insuficiente no navegador. Libere armazenamento e tente novamente.',NotReadableError:'Não foi possível ler o arquivo. Verifique se está baixado no dispositivo.',NotFoundError:'Arquivo não encontrado no dispositivo.',SecurityError:'O navegador bloqueou o acesso ao arquivo ou armazenamento.',NotAllowedError:'Permissão de acesso negada.',AbortError:'Operação interrompida pelo navegador.',InvalidStateError:'Armazenamento indisponível ou ocupado.'})[e?.name] || e?.message || 'Erro desconhecido';
  }
  static summary() {
    if (this.summaryReport !== S.report) {
      this.summaryReport = S.report;
      this.summaryIndex = 0;
      this.totals = {added:0,warnings:0,duplicates:0,errors:0};
    }
    for (; this.summaryIndex < S.report.length; this.summaryIndex++) {
      const [, message, id, state] = S.report[this.summaryIndex];
      if (id) {
        this.totals.added++;
        if (state === 'warning' || !state && message !== 'Importada') this.totals.warnings++;
      } else if (state === 'duplicate' || message === 'Duplicata ignorada') this.totals.duplicates++;
      else this.totals.errors++;
    }
    return this.totals;
  }
  static status(stage, file = S.importFile || '') {
    S.importStage = stage; S.importFile = file;
    this.update();
  }
  static update() {
    if(S.route.key!=='import')return;
    const set = (id,value) => { const el=document.getElementById(id); if(el)el.textContent=value; };
    const progress=$('#import-progress');
    if(progress){progress.max=Math.max(1,S.progress?.[1]||0);progress.value=S.progress?.[0]||0;}
    set('import-count',(S.progress||[0,0]).join(' / '));
    set('import-stage',S.importStage||'');set('import-file',S.importFile||'');
    set('import-summary',this.summaryText());
    const log = $('#import-live-log');
    if (log && log.reportLength !== S.report.length) {
      const start = Math.max(log.reportLength || 0, S.report.length - 300);
      for (let index = start; index < S.report.length; index++) {
        log.insertAdjacentHTML('afterbegin', importReportRow(S.report[index]));
        translateInterface(log.firstElementChild);
      }
      while (log.children.length > 300) log.lastElementChild.remove();
      log.reportLength = S.report.length;
    }
    const cancel=$('[data-act=cancelimport]');if(cancel)cancel.disabled=!!S.cancel;
  }
  static summaryText(){const {added,warnings,duplicates,errors}=this.summary();return `${added} ${localizedText('adicionadas','added')} · ${warnings} ${localizedText('com avisos','with warnings')} · ${duplicates} ${localizedText('duplicatas','duplicates')} · ${errors} ${localizedText('falhas','errors')}`;}
  static cancel(){if(!S.importing)return;S.cancel=true;this.controller?.abort();this.status(localizedText('Cancelando… as faixas já salvas serão mantidas.','Canceling… saved tracks will be kept.'));}
  static async add(files, initialReport=[]) {
    if (S.importing || BackupManager.restoring) return toast('Aguarde a importação ou restauração em andamento.');
    if (!files.length && !initialReport.length) return toast(localizedText('Nenhum arquivo selecionado.','No files selected.'));
    S.importing = true; S.cancel = false; S.report = [...initialReport];
    S.progress = [0,files.length]; S.importFile=''; S.importSaveError='';
    this.controller = new AbortController();
    S.importStage=localizedText('Preparando importação…','Preparing import…');
    if(S.route.key==='import')render();else Router.go('import');
    try {
      for (const f of files) {
        if (S.cancel) break;
        const label=f.webkitRelativePath||f.name;
        this.status(localizedText('Verificando arquivo…','Checking file…'),label);
        await pauseFrame();
        try {
          if (!f.size) throw Error('Arquivo vazio (0 bytes).');
          if (!/\.(mp3|m4a|mp4|aac|wav|wave|flac|alac|ogg|oga|opus|aif|aiff|wma|webm|mka|caf|amr|mp2|ac3|3gp)$/i.test(f.name) && !f.type.startsWith('audio/')) throw Error('Formato não reconhecido como áudio.');
          let hash='', warnings=[];
          if(S.p.dedup && crypto.subtle && f.size < 128*1048576){
            this.status(localizedText('Verificando duplicatas…','Checking duplicates…'));
            try {hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');}
            catch(e){warnings.push('Verificação por conteúdo indisponível; comparação por nome e tamanho.');}
          }
          if(S.cancel)break;
          if(S.p.dedup && S.duplicate(f, hash)){
            S.report.push([label,'Duplicata ignorada',null,'duplicate']);
          }else{
            this.status(localizedText('Lendo metadados e capa…','Reading metadata and artwork…'));
            let m={};
            try {m=await MetadataParser.parse(f);}catch(e){warnings.push('Metadados não lidos: '+this.message(e));}
            if(S.cancel)break;
            this.status(localizedText('Verificando duração e compatibilidade…','Checking duration and compatibility…'));
            const {duration,warning,invalid}=await probeAudio(f,this.controller.signal);
            if(S.cancel)break;
            if(invalid)throw Error(warning);
            if(warning)warnings.push(warning);
            const t={id:uid(),title:f.name.replace(/\.[^.]+$/,''),artist:'',album:'',folder:f.webkitRelativePath?.split('/').slice(0,-1).join('/')||'',format:f.name.split('.').pop().toUpperCase(),name:f.name,mime:f.type,size:f.size,duration,hash,added:Date.now(),...m};
            this.status(localizedText('Salvando na biblioteca…','Saving to library…'));
            await db.write([['audio',t.id,f],['tracks',t.id,t]]);
            S.addTrack(t);
            S.report.push([label,warnings.length?'Importada com aviso: '+warnings.join(' · '):'Importada',t.id,warnings.length?'warning':'success']);
          }
        }catch(e){S.report.push([label,this.message(e),null,'error']);}
        S.progress[0]++; this.update(); await pauseFrame();
      }
    }finally{
      S.importing=false;this.controller=null;S.importFile='';
      S.importStage=S.cancel?localizedText('Importação cancelada.','Import canceled.'):localizedText('Importação concluída.','Import finished.');
      try{await db.save('report',S.report);}catch(e){S.importSaveError='O relatório não pôde ser salvo: '+this.message(e);}
      if(S.route.key==='import')render();
      toast(S.importStage+' '+this.summaryText());
    }
  }
}
