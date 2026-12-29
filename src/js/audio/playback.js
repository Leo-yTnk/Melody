'use strict';
class StatisticsManager {
  static flush() {
    let e = this.e;
    if (!e) return;
    if (this.mark !== null) {
      let now = performance.now();
      e.seconds += (now - this.mark) / 1000;
      this.mark = now;
    }
    return db.write([['events', e.id, e]]);
  }
  static start() {
    if (!S.id) return;
    if (!this.e || this.e.track !== S.id) {
      this.e = {
        id: uid(),
        track: S.id,
        at: Date.now(),
        seconds: 0,
        completed: false
      };
      S.events.push(this.e);
    }
    if (this.mark == null) this.mark = performance.now();
  }
  static stop() {
    if (this.e) void this.flush()?.catch(() => {});
    this.mark = null;
  }
  static end(done = false) {
    this.stop();
    if (this.e) {
      this.e.completed = done;
      void this.flush()?.catch(() => {});
      this.e = null;
    }
  }
}
StatisticsManager.mark = null;
class QueueManager {
 static entries=[];static history=[];static played=new Set();static current=null;
 static hydrate(ids,extra){const seen=new Set();this.entries=ids.map((id,i)=>{let prior=extra?.entries?.[i],key=prior?.id===id&&typeof prior.key==='string'&&!seen.has(prior.key)?prior.key:uid();seen.add(key);return {id,key}});this.current=seen.has(extra?.current)?extra.current:null;this.history=(extra?.history||[]).filter(k=>seen.has(k));this.played=new Set((extra?.played||[]).filter(k=>seen.has(k)));S.queue=ids}
 static snapshot(entries = this.entries) {
   const keys = new Set(entries.map(entry => entry.key));
   return {entries, current:keys.has(this.current) ? this.current : null,
     history:this.history.filter(key => keys.has(key)), played:[...this.played].filter(key => keys.has(key))};
 }
 static operations(entries = this.entries) {
   const queue = entries.filter(entry => !S.deleting.has(entry.id));
   return [['state','queue',queue.map(entry => entry.id)],['state','queue110',this.snapshot(queue)]];
 }
 static save(){S.queue=this.entries.map(e=>e.id);return db.write(this.operations())}
 static set(ids){this.hydrate([...ids]);return this.save()}
 static append(id,next=false){let entry={id,key:uid()};let i=this.entries.findIndex(e=>e.key===this.current);this.entries.splice(next?i+1:this.entries.length,0,entry);return this.save()}
 static select(entry,remember=true){if(!entry)return;if(remember&&this.current&&this.current!==entry.key)this.history.push(this.current);this.current=entry.key;this.played.add(entry.key);return this.save()}
 static libraryIds(){
   const sort = S.lib.sort;
   return [...S.tracks].sort((a,b)=>['added','rating','duration'].includes(sort)
     ? (+b[sort]||0)-(+a[sort]||0)
     : String(a[sort]||'').localeCompare(String(b[sort]||''),'pt-BR')).map(t=>t.id);
 }
 static async next(back=false, {restartCurrent = true, automatic = false} = {}){
   if(back && restartCurrent && audio.currentTime>3){audio.currentTime=0;return;}
   // Keep the explicit queue first; when it runs out, continuous playback uses the library.
   if(!this.entries.length) this.hydrate(this.libraryIds());
   let a=this.entries.filter(e=>S.track(e.id));
   if(!a.length)return;
   let i=a.findIndex(e=>e.key===this.current && e.id===S.id);
   if(i<0)i=a.findIndex(e=>e.id===S.id);
   let entry;
   if(back){
     while(!entry&&this.history.length){let key=this.history.pop();entry=a.find(e=>e.key===key);}
     entry??=a[i<0?a.length-1:(i-1+a.length)%a.length];
   } else if(S.p.shuffle){
     if(i>=0)this.played.add(a[i].key);
     let rest=a.filter(e=>!this.played.has(e.key)&&e.id!==S.id);
     if(!rest.length){
       if(automatic && S.p.repeat!=='Fila'){
         this.hydrate(this.libraryIds());
         a=this.entries;
         rest=a.filter(e=>e.id!==S.id);
         if(!rest.length)return;
         const current=a.find(e=>e.id===S.id);
         if(current){this.current=current.key;this.played.add(current.key);}
         S.playlistOrigin=null;
       } else {
         this.played.clear();
         rest=a.filter(e=>e.id!==S.id);
         if(!rest.length)rest=a;
         if(i>=0)this.played.add(a[i].key);
       }
     }
     entry=rest[Math.floor(Math.random()*rest.length)];
   } else {
     entry=a[i+1];
     if(!entry){
       if(automatic && S.p.repeat!=='Fila'){
         const ids=this.libraryIds();
         if(!ids.some(id=>id!==S.id))return;
         this.hydrate(ids);
         a=this.entries;
         i=a.findIndex(e=>e.id===S.id);
         if(i>=0){this.current=a[i].key;this.played.add(this.current);}
         entry=a[(i+1)%a.length];
         S.playlistOrigin=null;
       } else entry=a[0];
     }
   }
   if(!entry)return;
   void this.select(entry,!back).catch(()=>{});
   return PlaybackManager.load(entry.id,true);
 }
}
class PlaybackManager {
  static token = 0;

  static async load(id, play = true, time = 0, refreshPage = true) {
    let t = S.track(id);
    if (!t) return;
    let seq = ++this.token;
    const file = await db.read('audio', id);
    if (seq !== this.token || S.track(id) !== t || S.deleting.has(id)) return;
    if (!(file instanceof Blob) || file.size === 0) return toast('Áudio ausente ou vazio. Restaure um backup com áudio.');
    time = Number.isFinite(time) && time > 0 ? time : 0;
    audio.pause();
    StatisticsManager.end();
    S.id = id;
    S.loop = null;
    S.practiceIndex = 0;
    S.practiceLoop = null;
    S.reveal = false;
    this.wave = null;
    AudioTransport.clear();
    this.file = file;
    this.url = URL.createObjectURL(file);
    AudioTransport.load(this.url, time);
    const starting = play ? this.play() : null;
    savePlaybackPosition.last = null;
    if (S.p.resume) void db.save('resume', {id, time}).catch(() => {});
    syncTrackMetadata(t);
    ThemeManager.art(t);
    SoundProfiles.apply(t);
    fx.apply();
    if (AudioEngine.active && S.p.normalize) void normalizeTrack();
    SmartMaster.ensure();
    await starting;
    if (seq !== this.token) return;
    void PitchEngine.prepare();
    if (!refreshPage) return;
    if (document.hidden) this.renderOnReturn = true;
    else if (S.route.key === 'track') {
      mini();
      contextPanel();
      updateSongControls();
      timeUI();
    } else render();
  }
  static async play() {
    if (!S.current) return this.toggle();
    const token = this.token;
    try {
      if (audio === effectsAudio && !AudioEngine.available && AudioTransport.url && audio.paused) {
        const time = audio.currentTime;
        AudioTransport.load(AudioTransport.url, time);
      }
      const startProcessing = AudioEngine.requested && !AudioEngine.active;
      const start = audio.play();
      if (startProcessing && !document.hidden) {
        void AudioEngine.enable().then(async () => {
          if (token !== this.token || !AudioEngine.available) return;
          await AudioTransport.update();
          if (token === this.token && AudioEngine.active && S.p.normalize) void normalizeTrack();
        }).catch(() => {});
      }
      await start;
    } catch (e) {
      if (token !== this.token || e.name === 'AbortError') return;
      toast(e.name === 'NotSupportedError' ? 'Este navegador não decodifica o arquivo.' :
        e.name === 'NotAllowedError' ? 'Faixa carregada. Toque em Reproduzir para iniciar o áudio.' : e.message);
    }
  }
  static toggle() {
    if (!S.current) {
      const ids=QueueManager.libraryIds();
      if(ids.length){QueueManager.hydrate(ids);const entry=S.p.shuffle?QueueManager.entries[Math.floor(Math.random()*ids.length)]:QueueManager.entries[0];void QueueManager.select(entry).catch(()=>{});return this.load(entry.id);}
      return Router.go('import');
    }
    if (audio.paused) return this.play();
    audio.pause();
  }
  static waveCache = new Map();
  static waveJobs = new WeakMap();

  static async waveform() {
    const track = S.current;
    if (!track || !this.file) return;
    const file = this.file;
    if (this.waveCache.has(track.id)) {
      this.wave = this.waveCache.get(track.id);
      return;
    }
    let job = this.waveJobs.get(file);
    if (!job) {
      job = this.decodeWave(file).catch(() => null);
      this.waveJobs.set(file, job);
    }
    const wave = await job;
    if (S.track(track.id) !== track || this.waveJobs.get(file) !== job) return;
    this.waveCache.set(track.id, wave);
    if (this.waveCache.size > 24) this.waveCache.delete(this.waveCache.keys().next().value);
    if (this.file === file) {
      this.wave = wave;
      waveDraw();
    }
  }
  static async decodeWave(file) {
    const Context = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Context || file.size > 75 * 1048576) return null;
    const context = new Context(1, 1, 16000);
    const buffer = await context.decodeAudioData(await file.arrayBuffer());
    const samples = buffer.getChannelData(0);
    return Array.from({length:320}, (_, index) => {
      const start = Math.floor(index * samples.length / 320);
      const end = Math.floor((index + 1) * samples.length / 320);
      const step = Math.max(1, Math.floor((end - start) / 200));
      let peak = 0;
      for (let i = start; i < end; i += step) peak = Math.max(peak, Math.abs(samples[i]));
      return peak;
    });
  }
}

