'use strict';
async function localTest() {
  modal('Verificação local', '<p class="help">Verificando armazenamento, decodificação e processamento com um sinal de teste silencioso.</p><div id="testresults" class="group" aria-live="polite"></div>');
  const out = $('#testresults'),
    check = async (label, fn) => {
      try {
        let result = await fn();
        out.insertAdjacentHTML('beforeend', setting(label, esc(result || 'Disponível')));
      } catch (e) {
        out.insertAdjacentHTML('beforeend', setting(label, esc(e.message || 'Indisponível')));
      }
    };
  out.insertAdjacentHTML('afterend', '<p class="help">Os testes de desenvolvimento verificaram metadados, capas e restauração dos bytes de áudio. Use esta verificação para testar o motor de áudio deste navegador. O comportamento em um iPhone físico ainda precisa de validação.</p>');
  const sampleRate = 16000,
    length = 8000,
    bytes = new ArrayBuffer(44 + length * 2),
    v = new DataView(bytes),
    tag = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
  tag(0, 'RIFF');
  v.setUint32(4, bytes.byteLength - 8, true);
  tag(8, 'WAVE');
  tag(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  tag(36, 'data');
  v.setUint32(40, length * 2, true);
  for (let i = 0; i < length; i++) v.setInt16(44 + i * 2, Math.round(10000 * Math.sin(2 * Math.PI * 1000 * i / sampleRate)), true);
  let b = new Blob([bytes], {
      type: 'audio/wav'
    }),
    key = 'probe-' + uid();
  await check(db.temporary ? 'Armazenamento em memória · gravação e leitura' : 'IndexedDB · gravação e leitura', async () => {
    try {
      await db.save(key, b);
      let copy = await db.read('state', key);
      if (!copy || copy.size !== b.size) throw Error('Leitura incompleta');
      return 'Verificado';
    } finally {
      await db.write([['state', key]]);
    }
  });
  await check('Reprodução de WAV', async () => {
    let player = new Audio(),
      url = URL.createObjectURL(b);
    player.muted = true;
    try {
      await new Promise((res, rej) => {
        let id = setTimeout(() => rej(Error('O navegador exige interação para o teste')), 3000);
        player.onended = () => {
          clearTimeout(id);
          res();
        };
        player.onerror = () => {
          clearTimeout(id);
          rej(Error('Codec indisponível'));
        };
        player.src = url;
        player.play().catch(e => {
          clearTimeout(id);
          rej(e);
        });
      });
      return 'Verificada';
    } finally {
      player.pause();
      player.removeAttribute('src');
      player.load();
      URL.revokeObjectURL(url);
    }
  });
  await check('Equalização · ganho medido a 1 kHz', async () => {
    let C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!C) throw Error('Indisponível');
    let c = new C(1, length, sampleRate),
      buffer = await c.decodeAudioData(bytes.slice(0)),
      src = c.createBufferSource(),
      filter = c.createBiquadFilter();
    filter.type = 'peaking';
    filter.frequency.value = 1000;
    filter.gain.value = 6;
    src.buffer = buffer;
    src.connect(filter).connect(c.destination);
    src.start();
    let result = await c.startRendering(),
      a = buffer.getChannelData(0),
      o = result.getChannelData(0),
      rms = x => Math.sqrt(x.subarray(1000, 6000).reduce((s, n) => s + n * n, 0) / 5000),
      gain = 20 * Math.log10(rms(o) / rms(a));
    if (Math.abs(gain - 6) > .3) throw Error('Medição fora do esperado');
    return '+' + gain.toFixed(1) + ' dB';
  });
  await check('Sincronização de letras', () => {
    let a = LyricsEngine.parse('[00:01.25]A\n[00:02.50]B');
    if (LyricsEngine.active(a, 2.6) !== 1) throw Error('Falha de sincronização');
    return 'Verificada';
  });
}
