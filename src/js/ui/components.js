'use strict';
const paths = {
  trash: 'M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5',
  info: 'M12 11v5m0-8h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  history: 'M4 5v5h5M4 10a9 9 0 1 1 1 8M12 7v5l3 2',
  logo: 'M3 14v-4m4 9V6m5 15V3m5 15V7m4 7v-4',
  home: 'M3 10 12 3l9 7v10h-6v-7H9v7H3z',
  library: 'M3 5h4v15H3z M10 5h3v15h-3z M15 6l3-1 4 14-3 1z',
  playlist: 'M3 5h17M3 10h12M3 15h7m7-2v8m-4-4h8',
  explore: 'M12 2a10 10 0 1 0 .01 0 M16 8l-2 6-6 2 2-6z',
  search: 'M10 3a7 7 0 1 0 .01 0m5 12 6 6',
  settings: 'M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6',
  study: 'M4 3h16v14H9l-5 4z M8 7h8m-8 4h6',
  recording: 'M3 20h18M6 16v-4m4 4V8m4 8V4m4 12V9',
  studio: 'M3 14v-4m4 8V6m5 15V3m5 14V7m4 7v-4',
  loop: 'M4 9a4 4 0 0 1 4-4h10l-2-2m4 12a4 4 0 0 1-4 4H6l2 2M18 5l-2 3M6 19l2-3',
  lyrics: 'M4 3h16v14H9l-5 4z M8 7h8m-8 4h6',
  version: 'M5 4v10a4 4 0 1 0 4 4M5 9c10 0 13-2 13-6m-3 3 3-3 3 3',
  stats: 'M3 21h18M6 17v-6m6 6V4m6 13V8',
  space: 'M3 3h18v18H3zM9 3v18m0-10h12',
  import: 'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
  folder: 'M3 7V4h7l2 3h9v13H3z',
  back: 'm15 4-8 8 8 8',
  next: 'm9 4 8 8-8 8',
  panel: 'M3 4h18v16H3zM9 4v16',
  play: 'm7 4 13 8-13 8z',
  pause: 'M7 4h3v16H7zM15 4h3v16h-3z',
  skip: 'm4 5 12 7-12 7zM19 5v14',
  prev: 'm20 5-12 7 12 7zM5 5v14',
  heart: 'M12 21 3.5 12A5.3 5.3 0 0 1 12 5a5.3 5.3 0 0 1 8.5 7z',
  music: 'M9 17V5l11-2v12m-11 2a3 2.5 0 1 1-.01 0m11-2a3 2.5 0 1 1-.01 0M9 9l11-2',
  more: 'M4 12h1m6 0h1m6 0h1',
  x: 'm6 6 12 12M6 18 18 6',
  plus: 'M12 4v16m-8-8h16',
  album: 'M12 2a10 10 0 1 0 .01 0m0 7a3 3 0 1 0 .01 0',
  artist: 'M12 3a4 4 0 1 0 .01 0M4 21a8 8 0 0 1 16 0',
  universe: 'M5 16 11 6l8 10-14 1M5 15a2 2 0 1 0 .01 0m6-11a2 2 0 1 0 .01 0m8 10a2 2 0 1 0 .01 0',
  clock: 'M12 2a10 10 0 1 0 .01 0M12 6v6l4 3',
  volume: 'M3 9h4l5-5v16l-5-5H3zM16 8q5 4 0 8',
  queue: 'M3 5h18M3 10h18M3 15h10m3-1 5 3-5 3z',
  shuffle: 'M3 5c8 0 9 14 17 14m-4-4 4 4-4 2M3 19c4 0 6-4 8-7m3-5q3-2 6-2l-3-3m3 3-3 3',
  check: 'm4 12 5 5L20 6',
  down: 'm5 9 7 7 7-7',
  save: 'M12 3v13m-5-5 5 5 5-5M3 18v3h18v-3',
  disk: 'M2 5h20v14H2zM5 15h2m3 0h1',
  edit: 'm4 16 12-12 4 4L8 20H4z',
  vis: 'M3 16q4-17 9-4t9-4',
  menu: 'M3 6h18M3 12h18M3 18h18'
};
const ic = k => '<svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="' + (paths[k] || paths.music) + '"/></svg>';
const B = (label, act, icon = '', cls = 'btn', data = '') => '<button type="button" class="' + cls + '" data-act="' + act + '" ' + data + '>' + (icon ? ic(icon) : '') + esc(label) + '</button>',
  I = (label, act, icon, data = '') => '<button type="button" class="icon" aria-label="' + esc(label) + '" title="' + esc(label) + '" data-act="' + act + '" ' + data + '>' + ic(icon) + '</button>',
  attr = (k, v) => 'data-' + k + '="' + esc(v) + '"',
  opts = (a, v) => a.map(x => {
    let [k, l] = Array.isArray(x) ? x : [x, x];
    return '<option value="' + esc(k) + '" ' + (String(k) === String(v) ? 'selected' : '') + '>' + esc(l) + '</option>';
  }).join(''),
  field = (l, k, v = '', type = 'text') => '<label class="field">' + esc(l) + '<input name="' + k + '" type="' + type + '" value="' + esc(v) + '"></label>',
  sec = (s, right = '') => '<div class="sectionhead"><h2>' + esc(s) + '</h2>' + right + '</div>',
  head = (s, right = '') => '<div class="heading"><h1>' + esc(s) + '</h1>' + right + '</div>',
  empty = (s, p, icon = 'music') => '<div class="empty">' + ic(icon) + '<div><b>' + esc(s) + '</b><p>' + esc(p) + '</p></div></div>',
  art = (t, size = '') => '<span class="art ' + size + '"' + (t?.id?' data-art-id="'+esc(t.id)+'"':'') + '>' + (validImage(t?.cover) ? '<img loading="lazy" alt="" src="' + esc(t.cover) + '">' : ic('album')) + '</span>',
  validImage = s => typeof s === 'string' && /^data:image\/(jpeg|png|webp|gif|avif|bmp);base64,/i.test(s);
const toast = s => {
    let t = $('#toast');
    t.textContent = s;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.hidden = true, 3200);
  },
  modal = (s, b) => {
    MotionEngine.running?.get($('#sheet'))?.cancel();
    $('#sheetTitle').textContent = s;
    $('#sheetBody').innerHTML = b;
    let sheet = $('#sheet');
    sheet.classList.remove('pop');
    sheet.style.removeProperty('left');
    sheet.style.removeProperty('top');
    sheet.style.removeProperty('transform');
    sheet.setAttribute('aria-labelledby', 'sheetTitle');
    if (!sheet.open) {
      sheet.showModal();
      MotionEngine.animate(sheet, [{
        opacity: .4,
        transform: 'translateY(20px) scale(.98)'
      }, {
        opacity: 1,
        transform: 'none'
      }], MotionEngine.spring());
    }
    sheet.scrollTop = 0;
    translateInterface(sheet);
  },
  closeSheet = () => $('#sheet').close(),
  dataURL = b => new Promise((r, j) => {
    let f = new FileReader();
    f.onload = () => r(f.result);
    f.onerror = j;
    f.readAsDataURL(b);
  }),
  download = (name, blob) => {
    let u = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = u;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 10000);
  },
  jsonFile = (n, x) => download(n, new Blob([JSON.stringify(x)], {
    type: 'application/json'
  }));
function pick(accept, multiple = false, folder = false) {
  return new Promise((resolve, reject) => {
    const f = document.createElement('input');
    f.type = 'file';
    f.accept = accept;
    f.multiple = multiple;
    if (folder) f.webkitdirectory = true;
    Object.assign(f.style,{position:'fixed',left:'-10000px',width:'1px',height:'1px',opacity:'0'});
    const finish = files => { f.remove(); resolve(files); };
    f.onchange = () => finish([...f.files]);
    f.oncancel = () => finish([]);
    document.body.append(f);
    try { f.click(); } catch(e) { f.remove(); reject(e); }
  });
}
