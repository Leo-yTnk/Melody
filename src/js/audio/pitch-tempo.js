'use strict';
/* WSOLA aligns overlapping grains on the same stereo timeline. The baked PCM keeps
   the original duration, so seeking, lyrics and the native speed control share one clock. */
function renderPitchPCM({channels, sampleRate, cents}) {
  const ratio = 2 ** (cents / 1200);
  const frames = channels[0].length;
  const hop = Math.round(sampleRate * .022);
  const search = Math.round(sampleRate * .010);
  const stride = Math.max(1, Math.round(sampleRate / 7500));
  const wave = new ArrayBuffer(44 + frames * channels.length * 2);
  const header = new DataView(wave);
  const pcm = new Int16Array(wave, 44);
  const tag = (offset, str) => [...str].forEach((ch, i) => header.setUint8(offset + i, ch.charCodeAt(0)));
  tag(0, 'RIFF'); tag(8, 'WAVE'); tag(12, 'fmt '); tag(36, 'data');
  header.setUint32(4, wave.byteLength - 8, true);
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, channels.length, true);
  header.setUint32(24, sampleRate, true);
  header.setUint32(28, sampleRate * channels.length * 2, true);
  header.setUint16(32, channels.length * 2, true);
  header.setUint16(34, 16, true);
  header.setUint32(40, wave.byteLength - 44, true);

  // Fractional sampling with a low-pass cutoff when shifting up.
  const phases = 128, taps = 16, left = Math.floor(taps / 2) - 1;
  const cutoff = Math.min(1, 1 / ratio);
  const kernel = new Float32Array((phases + 1) * taps);
  for (let phase = 0; phase <= phases; phase++) {
    let sum = 0;
    const start = phase * taps;
    for (let tap = 0; tap < taps; tap++) {
      const x = tap - left - phase / phases;
      const a = Math.PI * x * cutoff;
      const window = .5 + .5 * Math.cos(Math.PI * x / (taps / 2));
      kernel[start + tap] = cutoff * window * (Math.abs(a) < 1e-8 ? 1 : Math.sin(a) / a);
      sum += kernel[start + tap];
    }
    for (let tap = 0; tap < taps; tap++) kernel[start + tap] /= sum;
  }
  const sample = (ch, at) => {
    const base = Math.floor(at);
    const bin = Math.round((at - base) * phases) * taps;
    let sum = 0;
    for (let tap = 0; tap < taps; tap++) sum += (ch[base + tap - left] || 0) * kernel[bin + tap];
    return sum;
  };
  const quick = (ch, at) => {
    const base = Math.floor(at);
    const a = ch[base] || 0, b = ch[base + 1] || 0;
    return a + (b - a) * (at - base);
  };
  const tail = channels.map(() => new Float32Array(hop));
  const fade = Float32Array.from({length: hop}, (_, i) => .5 - .5 * Math.cos(Math.PI * i / hop));
  const probe = Math.max(1, Math.floor(hop / 72));

  for (let pos = 0; pos < frames; pos += hop) {
    let anchor = pos;
    const previous = Math.min(hop, frames - pos);
    if (pos && previous > probe) {
      const lo = Math.max(0, pos - search), hi = Math.min(frames - 1, pos + search);
      let reference = 0;
      for (const ch of tail) for (let i = 0; i < previous; i += probe) reference += ch[i] ** 2;
      if (reference > 1e-6) {
        let best = -Infinity;
        const compare = candidate => {
          let cross = 0, energy = 0;
          for (let ch = 0; ch < channels.length; ch++) {
            for (let i = 0; i < previous; i += probe) {
              const value = quick(channels[ch], candidate + i * ratio);
              cross += tail[ch][i] * value;
              energy += value * value;
            }
          }
          return cross / Math.sqrt(reference * energy + 1e-12) - .045 * Math.abs(candidate - pos) / search;
        };
        for (let candidate = lo; candidate <= hi; candidate += stride) {
          const score = compare(candidate);
          if (score > best) { best = score; anchor = candidate; }
        }
        const coarse = anchor;
        for (let candidate = Math.max(lo, coarse - stride + 1); candidate <= Math.min(hi, coarse + stride - 1); candidate++) {
          const score = compare(candidate);
          if (score > best) { best = score; anchor = candidate; }
        }
      }
    }
    const next = Math.min(hop, frames - pos - hop);
    for (let ch = 0; ch < channels.length; ch++) {
      for (let i = 0; i < previous; i++) {
        const fresh = sample(channels[ch], anchor + i * ratio);
        const mixed = pos ? tail[ch][i] * (1 - fade[i]) + fresh * fade[i] : fresh;
        pcm[(pos + i) * channels.length + ch] = Math.round(Math.max(-1, Math.min(1, mixed)) * 32767);
      }
      for (let i = 0; i < next; i++) tail[ch][i] = sample(channels[ch], anchor + (i + hop) * ratio);
    }
  }
  return wave;
}

class PitchEngine {
  static controls = {
    transpose: {label: 'Transposição', min: -12, max: 12, unit: ' semitons'},
    tuning: {label: 'Ajuste fino de tom', min: -100, max: 100, unit: ' cents'}
  };
  static read(key) {
    const {min, max} = this.controls[key];
    return clamp(Math.round(Number(S.p[key]) || 0), min, max);
  }
  static total() {
    return this.read('transpose') * 100 + this.read('tuning');
  }
  static label(key, value) {
    return (value > 0 ? '+' : '') + value + this.controls[key].unit;
  }
  static control() {
    return '<div class="pitch-controls">' + Object.entries(this.controls).map(([key, {label, min, max}]) => {
      const value = this.read(key);
      return '<label class="sl"><span>' + esc(label) + '<output data-pitch-readout="' + key + '">' +
        this.label(key, value) + '</output></span><input type="range" aria-label="' + esc(label) + '"' +
        ' aria-valuetext="' + this.label(key, value) + '" data-pitch="' + key + '" min="' + min +
        '" max="' + max + '" step="1" value="' + value + '"></label>';
    }).join('') + B('Zerar ajustes de tom', 'pitchreset', '', 'btn') +
      '<small class="help" data-pitch-status role="status">' + esc(this.message || '') + '</small></div>';
  }
  static status(message) {
    this.message = message;
    $$('[data-pitch-status]').forEach(el => el.textContent = S.p.lang === 'en' ? english[message] || message : message);
  }
  static updateUI(key, value, source) {
    $$('[data-pitch="' + key + '"]').forEach(input => {
      if (input !== source) input.value = value;
      input.setAttribute('aria-valuetext', this.label(key, value));
    });
    $$('[data-pitch-readout="' + key + '"]').forEach(output => output.textContent = this.label(key, value));
  }
  static set(input, commit) {
    const key = input.dataset.pitch;
    const value = input.valueAsNumber;
    if (!Object.hasOwn(this.controls, key) || !Number.isFinite(value)) return;
    this.updateUI(key, value, input);
    if (commit) {
      S.pref(key, value);
      this.prepare(180);
    }
  }
  static reset() {
    for (const key of Object.keys(this.controls)) {
      S.pref(key, 0);
      this.updateUI(key, 0);
    }
    this.prepare();
  }
  static cancel() {
    clearTimeout(this.timer);
    this.job?.abort();
    this.job = null;
    this.runningKey = null;
  }
  static clear() {
    this.cancel();
    this.ready = null;
    this.runningKey = null;
    this.status('');
  }
  static async prepare(delay = 0) {
    const cents = this.total(), file = PlaybackManager.file;
    if (!S.current || !file) return;
    const key = S.id + ':' + cents;
    if (this.runningKey === key) return;
    this.cancel();
    if (AudioTransport.goal !== AudioTransport.url) {
      AudioTransport.goal = AudioTransport.url;
      ++AudioTransport.revision;
      AudioTransport.cancelPending();
    }
    if (!cents || this.ready?.key === key) {
      try {
        return await this.use(cents ? this.ready.url : PlaybackManager.url, cents);
      } catch {
        this.status('A transposição falhou. A reprodução continua com o último tom aplicado.');
      }
      return;
    }
    if (S.current.duration > 128 * 1048576 / (44100 * 2 * 4) || file.size > 128 * 1048576) {
      this.status('Faixa longa demais para preparar a transposição neste player.');
      return;
    }
    const job = this.job = new AbortController();
    this.runningKey = key;
    this.status('Preparando transposição. A reprodução continua.');
    this.timer = setTimeout(async () => {
      const stop = () => job.signal.aborted || this.job !== job;
      try {
        // Serialize decoding so rapid edits never allocate two full decoded tracks.
        const turn = this.decodeQueue.catch(() => {}).then(async () => {
          if (stop()) return;
          const Context = window.OfflineAudioContext || window.webkitOfflineAudioContext;
          if (!Context || !window.Worker) throw Error();
          const buffer = await new Context(1, 1, 44100).decodeAudioData(await file.arrayBuffer());
          if (stop()) return;
          const count = Math.min(buffer.numberOfChannels, 2);
          if (buffer.length * count * 4 > 128 * 1048576) throw Error();
          return {sampleRate: buffer.sampleRate, channels: Array.from({length: count}, (_, i) => buffer.getChannelData(i).slice()), cents};
        });
        this.decodeQueue = turn.then(() => {}, () => {});
        const data = await turn;
        if (!data || stop()) return;
        const wav = await this.render(data, job.signal);
        if (stop()) return;
        const url = URL.createObjectURL(new Blob([wav], {type: 'audio/wav'}));
        if (this.ready && this.ready.url !== AudioTransport.url) URL.revokeObjectURL(this.ready.url);
        this.ready = {key, url};
        await this.use(url, cents);
      } catch {
        if (!stop()) this.status('A transposição falhou. A reprodução continua com o último tom aplicado.');
      } finally {
        if (this.job === job) {
          this.job = null;
          this.runningKey = null;
        }
      }
    }, delay);
  }
  static decodeQueue = Promise.resolve();
  static render(data, signal) {
    const script = URL.createObjectURL(new Blob([
      'self.onmessage = ({data}) => { const wav = (' + renderPitchPCM.toString() + ')(data); self.postMessage(wav, [wav]); };'
    ], {type: 'text/javascript'}));
    return new Promise((resolve, reject) => {
      let worker;
      const finish = () => {
        signal.removeEventListener('abort', cancel);
        worker?.terminate();
        URL.revokeObjectURL(script);
      };
      const cancel = () => { finish(); reject(new DOMException('Cancelado', 'AbortError')); };
      try {
        worker = new Worker(script);
        signal.addEventListener('abort', cancel, {once: true});
        worker.onmessage = ({data}) => { finish(); resolve(data); };
        worker.onerror = error => { finish(); reject(error); };
        worker.postMessage(data, data.channels.map(ch => ch.buffer));
      } catch (error) {
        finish();
        reject(error);
      }
    });
  }
  static async use(url, cents) {
    if (!url) return false;
    const previous = AudioTransport.url;
    if (!await AudioTransport.update(url)) {
      if (url === AudioTransport.goal) this.status('O tom preparado será aplicado quando o player puder trocar o áudio.');
      return;
    }
    if (previous !== url && previous !== PlaybackManager.url && previous !== this.ready?.url) URL.revokeObjectURL(previous);
    this.status(cents ? 'Transposição pronta para reproduzir em segundo plano.' : '');
    return true;
  }
}
class TimeStretchEngine {
  static value() {
    return clamp(Number(S.current?.tempoOverride || S.p.rate) || 1, .5, 2);
  }
  static apply(v = this.value(), element = audio) {
    const pitch = 'preservesPitch' in element ? 'preservesPitch' :
      'webkitPreservesPitch' in element ? 'webkitPreservesPitch' : null;
    const correct = !S.p.varispeed;
    if (pitch && element[pitch] !== correct) element[pitch] = correct;
    if (element.playbackRate !== v) element.playbackRate = v;
  }
  static control() {
    const v = this.value();
    const correct = 'Corrigir tom ao mudar a velocidade';
    const local = 'Velocidade só nesta faixa';
    return '<div class="tempo"><div class="flex">' +
      '<button type="button" data-step="-.01" aria-label="Diminuir velocidade">−</button>' +
      '<input data-tempo type="number" aria-label="Multiplicador de velocidade" min=".5" max="2" step=".01" value="' + v + '">' +
      '<button type="button" data-step=".01" aria-label="Aumentar velocidade">+</button><output>' + this.label(v) + '</output></div>' +
      '<input type="range" data-tempo aria-label="Velocidade" min=".5" max="2" step=".01" value="' + v + '"><div class="tools">' +
      [.5,.75,1,1.25,1.5,2].map(n => '<button type="button" class="chip" data-speed="' + n + '">' + n + '×</button>').join('') +
      '</div>' + ('preservesPitch' in audio || 'webkitPreservesPitch' in audio ?
        '<label class="tempo-switch">' + switchControl(correct, 'data-pitch-correction', !S.p.varispeed) + ' ' + correct + '</label>' : '') +
      (S.current ? '<label class="tempo-switch">' + switchControl(local, 'data-localtempo', S.current.tempoOverride) + ' ' + local + '</label>' : '') +
      '</div>';
  }
  static label(v) {
    const bpm = S.current?.manualBpm || S.current?.analysis?.bpm;
    return Math.round(v * 100) + '%' + (bpm ? ' · ' + (bpm * v).toFixed(1) + ' BPM' : '');
  }
  static set(n, commit = false) {
    if (!Number.isFinite(n)) return;
    const v = clamp(Math.round(n * 100) / 100, .5, 2);
    cancelAnimationFrame(this.frame);
    const update = () => {
      this.apply(v);
      $$('[data-tempo]').forEach(input => { if (document.activeElement !== input || commit) input.value = v; });
      $$('.tempo output').forEach(output => output.textContent = this.label(v));
    };
    if (!commit) {
      this.frame = requestAnimationFrame(update);
      return;
    }
    update();
    if (S.current?.tempoOverride) {
      S.current.tempoOverride = v;
      void saveT(S.current);
    } else S.pref('rate', v);
  }
}
actions.pitchreset = () => PitchEngine.reset();
document.addEventListener('input', safe(e => {
  const input = e.target;
  if (input.matches('[data-tempo][type="range"]')) TimeStretchEngine.set(input.valueAsNumber);
  if (input.matches('[data-pitch]')) return PitchEngine.set(input, false);
}));
document.addEventListener('change', safe(e => {
  const input = e.target;
  if (input.matches('[data-tempo]')) TimeStretchEngine.set(input.valueAsNumber, true);
  if (input.matches('[data-pitch]')) return PitchEngine.set(input, true);
  if (input.matches('[data-pitch-correction]')) {
    S.pref('varispeed', !input.checked);
    TimeStretchEngine.apply();
  }
  if (input.matches('[data-localtempo]') && S.current) {
    S.current.tempoOverride = input.checked ? audio.playbackRate : null;
    void saveT(S.current);
    TimeStretchEngine.set(TimeStretchEngine.value(), true);
  }
}));
document.addEventListener('click', e => {
  const button = e.target.closest('[data-step],[data-speed]');
  if (button) TimeStretchEngine.set(button.dataset.speed ? +button.dataset.speed : audio.playbackRate + (+button.dataset.step), true);
});
