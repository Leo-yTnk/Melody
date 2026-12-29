'use strict';
class AudioEffects {
  constructor() {
    this.freq = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
    this.v = {
      eq: Array(10).fill(0),
      gain: 0,
      pan: 0,
      threshold: 0,
      hp: 10,
      lp: 22000,
      reverb: 0,
      delay: 0,
      bypass: false
    };
    this.presets = {};
  }
  init(c, source) {
    this.c = c;
    this.source = source;
    this.bus = c.createGain();
    source.connect(this.bus);
    this.input = c.createGain();
    this.output = c.createGain();
    this.raw = c.createGain();
    this.wet = c.createGain();
    this.raw.gain.value = this.v.bypass ? 1 : 0;
    this.wet.gain.value = this.v.bypass ? 0 : 1;
    this.an = c.createAnalyser();
    this.an.fftSize = 2048;
    this.direct = c.createGain();
    this.processed = c.createGain();
    this.processed.gain.value = 0;
    this.bus.connect(this.direct).connect(c.destination);
    this.raw.connect(this.output);
    this.headroom = c.createGain();
    this.input.connect(this.headroom);
    let last = this.headroom;
    this.filters = this.freq.map(f => {
      let n = c.createBiquadFilter();
      n.type = 'peaking';
      n.frequency.value = Math.min(f,c.sampleRate*.49);
      n.Q.value = 1.1;
      last.connect(n);
      last = n;
      return n;
    });
    this.hp = c.createBiquadFilter();
    this.hp.type = 'highpass';
    this.lp = c.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.comp = c.createDynamicsCompressor();
    this.pan = c.createStereoPanner?.();
    this.gain = c.createGain();
    for (let n of [this.hp, this.lp, this.comp, this.pan, this.gain].filter(Boolean)) {
      last.connect(n);
      last = n;
    }
    last.connect(this.wet);
    this.masterDry = c.createGain(); this.masterWet = c.createGain();
    this.wet.connect(this.masterDry).connect(this.output);
    let m = this.wet;
    this.masterFilters = [140, 1050, 6500].map((f,i) => {
      const n = c.createBiquadFilter(); n.type = ['lowshelf','peaking','highshelf'][i];
      n.frequency.value = Math.min(f,c.sampleRate*.45); n.Q.value = .65; m.connect(n); m=n; return n;
    });
    this.masterComp = c.createDynamicsCompressor(); this.masterGain = c.createGain();
    this.masterLimit = c.createDynamicsCompressor(); this.masterShape = c.createWaveShaper();
    this.masterLimit.threshold.value = -2; this.masterLimit.knee.value = 0;
    this.masterLimit.ratio.value = 20; this.masterLimit.attack.value = .001; this.masterLimit.release.value = .075;
    const ceiling = 10**(-1/20), knee = .76;
    this.masterShape.curve = Float32Array.from({length:16385},(_,i)=>{
      const x=i/8192-1, a=Math.abs(x);
      return Math.sign(x)*(a<=knee?a:knee+(ceiling-knee)*Math.tanh((a-knee)/(ceiling-knee)));
    });
    m.connect(this.masterComp).connect(this.masterGain).connect(this.masterLimit).connect(this.masterShape).connect(this.masterWet).connect(this.output);
    this.masterDry.gain.value=1; this.masterWet.gain.value=0;
    this.echo = c.createGain();
    let delay = c.createDelay(2);
    delay.delayTime.value = .265;
    last.connect(delay).connect(this.echo).connect(this.wet);
    let conv = c.createConvolver(),
      length = Math.floor(c.sampleRate * 1.6),
      imp = c.createBuffer(2, length, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      let data = imp.getChannelData(ch);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
    }
    conv.buffer = imp;
    this.rev = c.createGain();
    last.connect(conv).connect(this.rev).connect(this.wet);
    this.norm = c.createGain();
    this.output.connect(this.norm).connect(this.an).connect(this.processed);
    let split = c.createChannelSplitter(2);
    this.output.connect(split);
    this.stereo = [0, 1].map(i => {
      let a = c.createAnalyser();
      split.connect(a, i);
      return a;
    });
    this.apply();
  }
  apply() {
    if (!this.c) { drawEQ(); SmartMaster.updateUI(); return; }
    let v = this.v,
      set = (n, x) => n?.setTargetAtTime(x, this.c.currentTime, .025);
    const eq=eqValues(); this.filters.forEach((n, i) => set(n.gain, eq[i]));
    set(this.headroom.gain, 10**(-eqReserve()/20));
    set(this.gain.gain, 10 ** (v.gain / 20));
    set(this.pan?.pan, v.pan);
    set(this.hp.frequency, v.hp);
    set(this.lp.frequency, Math.min(v.lp, this.c.sampleRate / 2 - 1));
    set(this.comp.threshold, v.threshold);
    set(this.comp.ratio, v.threshold < 0 ? 4 : 1);
    set(this.echo.gain, v.delay);
    set(this.rev.gain, v.reverb);
    set(this.raw.gain, v.bypass ? 1 : 0);
    set(this.wet.gain, v.bypass ? 0 : 1);
    SmartMaster.apply(set);
    const level = !v.bypass && !S.p.masterEnabled && S.p.normalize ? S.current?.loudness : 1;
    set(this.norm.gain, Number.isFinite(level) ? level : 1);
    this.route(AudioEngine.requested);
    drawEQ(); SmartMaster.updateUI();
  }
  route(enabled) {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    clearTimeout(this.detach);
    this.detach = null;
    if (enabled && !this.attached) {
      this.bus.connect(this.input);
      this.bus.connect(this.raw);
      this.processed.connect(this.c.destination);
      this.attached = true;
    }
    const now = this.c.currentTime;
    for (const [node, value] of [[this.direct, enabled ? 0 : 1], [this.processed, enabled ? 1 : 0]]) {
      if (this.c.state === 'running') {
        node.gain.setTargetAtTime(value, now, .014);
      } else {
        node.gain.cancelScheduledValues(now);
        node.gain.setValueAtTime(value, now);
      }
    }
    if (!enabled && this.attached) {
      const detach = () => {
        // Keep the media source and the direct output connected for the lifetime of the player.
        this.direct.gain.cancelScheduledValues(this.c.currentTime);
        this.direct.gain.setValueAtTime(1, this.c.currentTime);
        this.bus.disconnect(this.input);
        this.bus.disconnect(this.raw);
        this.processed.disconnect(this.c.destination);
        this.attached = false;
        this.detach = null;
      };
      if (this.c.state === 'running') this.detach = setTimeout(detach, 140);
      else detach();
    }
  }
}
class AudioTransport {
  static url = '';
  static goal = '';
  static revision = 0;
  static native = nativeAudio;

  static configure(element, url, time, rate = TimeStretchEngine.value()) {
    if (!url) return;
    if (element.src !== url) element.src = url;
    TimeStretchEngine.apply(rate, element);
    const volume = Number(S.p.volume ?? 1);
    element.volume = Number.isFinite(volume) ? clamp(volume, 0, 1) : 1;
    element.muted = element.volume === 0;
    if (time !== undefined) element.currentTime = Math.max(0, time);
  }
  static release(element) {
    element.pause();
    if (element.hasAttribute('src')) {
      element.removeAttribute('src');
      element.load();
    }
  }
  static load(url, time) {
    ++this.revision;
    this.cancelPending();
    for (const element of mediaElements) this.release(element);
    audio = audio === effectsAudio && AudioEngine.available ? effectsAudio : this.native;
    this.url = this.goal = url;
    this.configure(audio, url, time);
    if (audio === effectsAudio) this.standby();
  }
  static async returnToOriginal(url) {
    if (await this.update(url)) return;
    if (!S.current || url !== this.goal) return;
    const wasPlaying = !audio.paused, time = audio.currentTime;
    this.load(url, time);
    if (wasPlaying) await PlaybackManager.play();
    else mini();
    syncMediaSession(true);
  }
  static clear() {
    const original = PlaybackManager.url;
    for (const url of new Set([original, this.url, this.goal, PitchEngine.ready?.url])) {
      if (url) URL.revokeObjectURL(url);
    }
    this.load('', 0);
    if (navigator.mediaSession) navigator.mediaSession.metadata = null;
    syncMediaSession(true);
    PitchEngine.clear();
    PlaybackManager.file = null;
    PlaybackManager.url = '';
  }
  static standby() {
    if (audio === effectsAudio && this.url) this.configure(this.native, this.url);
  }
  static wait(element, event, signal) {
    return new Promise((resolve, reject) => {
      const finish = error => {
        clearTimeout(timer);
        element.removeEventListener(event, ready);
        element.removeEventListener('error', fail);
        signal.removeEventListener('abort', fail);
        error ? reject(error) : resolve();
      };
      const ready = () => finish();
      const fail = () => finish(Error('A troca de áudio foi interrompida.'));
      const timer = setTimeout(fail, 2200);
      element.addEventListener(event, ready);
      element.addEventListener('error', fail);
      signal.addEventListener('abort', fail, {once: true});
      if (signal.aborted) fail();
    });
  }
  static cancelPending() {
    this.pending?.abort();
    this.pending = null;
    if (this.staged && this.staged !== audio) this.release(this.staged);
    this.staged = null;
  }
  static async update(url = this.goal) {
    if (!url || !S.current) return false;
    this.goal = url;
    const source = audio;
    const useEffects = AudioEngine.available;
    const target = useEffects ? effectsAudio : source === effectsAudio ? this.native :
      source === nativeAudio ? spareAudio : nativeAudio;
    // Leave a playing element alone if its source and route already match.
    if (url === this.url && useEffects === (source === effectsAudio)) {
      ++this.revision;
      this.cancelPending();
      this.standby();
      return true;
    }
    const revision = ++this.revision;
    this.cancelPending();
    const pending = this.pending = new AbortController();
    const valid = () => revision === this.revision && source === audio;
    const rate = source.playbackRate;
    if (source === target || (source.paused && useEffects === (source === effectsAudio))) {
      const playing = !source.paused;
      this.configure(source, url, source.currentTime, rate);
      this.url = url;
      if (playing) await source.play();
      if (valid()) { this.pending = null; this.standby(); syncMediaSession(true); }
      return valid();
    }
    this.staged = target;
    this.configure(target, url, undefined, rate);
    try {
      if (target.readyState < 1) await this.wait(target, 'loadedmetadata', pending.signal);
      if (!valid()) return false;
      // Align to the latest seek or rate change while the replacement was loading.
      this.configure(target, url, Math.min(source.currentTime, Math.max(0, target.duration - .025)), source.playbackRate);
      if (target.seeking) await this.wait(target, 'seeked', pending.signal);
      if (!valid() || source.ended) return false;
      const position = source.currentTime;
      if (!source.paused && Math.abs(target.currentTime - position) > .065) target.currentTime = position;
      if (!source.paused) {
        await Promise.race([target.play(), this.wait(target, 'playing', pending.signal)]);
      }
      if (!valid()) return false;
      if (source.paused) {
        target.pause();
        target.currentTime = source.currentTime;
      }
      audio = target;
      if (target !== effectsAudio) this.native = target;
      this.url = url;
      this.release(source);
      this.standby();
      if (!audio.paused) audio.dispatchEvent(new Event('playing'));
      else mini();
      syncMediaSession(true);
      timeUI();
      return true;
    } catch {
      if (!valid()) return false;
      this.release(target);
      if (useEffects !== (source === effectsAudio)) return false;
      // Some browsers grant playback per element. Keep the previously authorized element in that case.
      const playing = !source.paused;
      this.configure(source, url, source.currentTime, source.playbackRate);
      this.url = url;
      if (playing) await source.play();
      return valid();
    } finally {
      pending.abort();
      if (revision === this.revision) {
        this.pending = null;
        this.staged = null;
        if (target !== audio && !(target === this.native && audio === effectsAudio && target.src === this.url)) this.release(target);
      }
    }
  }
}

class AudioEngine {
  static get requested() {
    return S.p.processing === true;
  }
  static get available() {
    return this.requested && !document.hidden && fx.c?.state === 'running';
  }
  static get active() {
    return this.available && audio === effectsAudio;
  }
  static async setProcessing(enabled) {
    S.pref('processing', enabled);
    if (enabled) await this.enable();
    fx.apply();
    await AudioTransport.update();
    if (this.active && S.p.normalize) void normalizeTrack();
    SmartMaster.ensure();
  }
  static async enable() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) throw Error('Processamento indisponível neste navegador.');
    const context = fx.c || (this.context ??= new Context());
    if (context.state !== 'running') {
      let timeout;
      try {
        await Promise.race([context.resume(), new Promise((_, reject) => {
          timeout = setTimeout(() => reject(Error('Processamento de áudio temporariamente indisponível.')), 2200);
        })]);
      } finally {
        clearTimeout(timeout);
      }
    }
    if (!fx.c && this.requested) fx.init(context, context.createMediaElementSource(effectsAudio));
  }
}
const fx = new AudioEffects();
