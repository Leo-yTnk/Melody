'use strict';
function timeUI() {
  if (S.loop) LoopManager.check();
  if (document.hidden) return;$('#mini').style.setProperty('--progress',100*(audio.currentTime/(audio.duration||1))+'%');
  let dur = audio.duration || S.current?.duration || 0;
  $$('.seek').forEach(e => {
    const songId = e.closest('[data-song]')?.dataset.song;
    if (songId && songId !== S.id) {
      const max = String(S.track(songId)?.duration || 1);
      if (e.max !== max) e.max = max;
      if (e.value !== '0') e.value = 0;
      e.style.setProperty('--song-progress', '0%');
      return;
    }
    const max = String(Number.isFinite(dur) && dur > 0 ? dur : 1);
    if (e.max !== max) e.max = max;
    if (!e.matches(':active')) e.value = audio.currentTime;
    if (songId) e.style.setProperty('--song-progress', clamp(Number(e.value) / Number(max) * 100, 0, 100) + '%');
  });
  const setTime = (element, value) => {
    if (element && element.textContent !== value) element.textContent = value;
  };
  const song = $('.song-page');
  setTime(song?.querySelector('[data-song-elapsed]'), fmt(song?.dataset.song === S.id ? audio.currentTime : 0));
  setTime($('.elapsed'), fmt(audio.currentTime));
  setTime($('.remaining'), '−' + fmt((dur - audio.currentTime)/(audio.playbackRate||1)));
  let el = $('.lyviewport');
  if (el && S.current) {
    let raw = S.current.lyrics || S.current.roman || S.current.translation || '';
    if (S.lycache?.raw !== raw) S.lycache = {
      raw,
      lines: LyricsEngine.parse(raw)
    };
    let i = LyricsEngine.active(S.lycache.lines, audio.currentTime + (+S.current.offset || 0));
    if (el.dataset.active !== String(i)) {
      el.dataset.active = i;
      el.querySelector('.now')?.classList.remove('now');
      let row = el.children[i];
      if (row) {
        row.classList.add('now');
        el.scrollTo({
          top: row.offsetTop - el.firstElementChild.offsetTop - el.clientHeight * .35,
          behavior: MotionEngine.reduced ? 'instant' : 'smooth'
        });
      }
    }
  }
}
onAudio('playing', () => {
  StatisticsManager.start();
  if (document.hidden) return;
  mini();
  updateSongControls();
  if ($('.player')) {
    $('.player').classList.remove('paused');
    let b = $('.playbig');
    if(!b)return;
    b.innerHTML = ic('pause');
    b.setAttribute('aria-label', 'Pausar');
  }
});
onAudio('pause', () => {
  StatisticsManager.stop();
  savePlaybackPosition();
  if (document.hidden) return;
  mini();
  updateSongControls();
  if ($('.player')) {
    $('.player').classList.add('paused');
    const b=$('.playbig');if(b){b.innerHTML=ic('play');b.setAttribute('aria-label','Reproduzir');}
  }
});
for (let ev of ['waiting', 'seeking']) onAudio(ev, () => StatisticsManager.stop());
onAudio('seeked', () => {
  if (!audio.paused && audio.readyState >= 3) StatisticsManager.start();
  savePlaybackPosition();
});
onAudio('ended', safe(async () => {
  StatisticsManager.end(true);
  if (S.loop) {
    if (LoopManager.advancePractice()) return;
    audio.currentTime = S.loop.a;
    await PlaybackManager.play();
  } else if (S.p.repeat === 'Faixa') {
    audio.currentTime = 0;
    await PlaybackManager.play();
  } else if (S.p.continuous) await QueueManager.next(false, {automatic: true});
}));
onAudio('timeupdate', () => {
  timeUI();
  syncMediaSession();
  if (!document.hidden) waveDraw(true);
});
for (const event of ['play', 'pause', 'loadedmetadata', 'ratechange', 'seeked', 'ended']) {
  onAudio(event, () => syncMediaSession(true));
}
function syncMediaSession(force = false) {
  const session = navigator.mediaSession;
  if (!session) return;
  const duration = audio.duration;
  if (force) {
    session.playbackState = S.current && AudioTransport.url ? (audio.paused || audio.ended ? 'paused' : 'playing') : 'none';
  }
  if (!force && syncMediaSession.second === Math.floor(audio.currentTime)) return;
  syncMediaSession.second = Math.floor(audio.currentTime);
  try {
    session.setPositionState?.(Number.isFinite(duration) && duration > 0 ? {
      duration, playbackRate: audio.playbackRate, position: clamp(audio.currentTime, 0, duration)
    } : undefined);
  } catch {}
}
function seekBy(seconds) {
  if (Number.isFinite(audio.duration)) audio.currentTime = clamp(audio.currentTime + seconds, 0, audio.duration);
}

onAudio('loadedmetadata', () => {
  const track = S.current;
  if (track && AudioTransport.url === PlaybackManager.url && Number.isFinite(audio.duration) &&
      (!Number.isFinite(track.duration) || Math.abs(track.duration - audio.duration) > .2)) {
    void saveTrackFields(track, {duration:audio.duration}).then(updateSongControls).catch(() => {});
  }
});
onAudio('error', () => toast('Falha ao reproduzir. Verifique o codec e a integridade do arquivo.'));
setInterval(() => {
  if (StatisticsManager.e && StatisticsManager.mark !== null) void StatisticsManager.flush()?.catch(() => {});
  if (!audio.paused) savePlaybackPosition();
}, 5000);
function savePlaybackPosition() {
  if (S.current && !S.deleting.has(S.id) && S.p.resume && audio.readyState >= 1 && Number.isFinite(audio.currentTime)) {
    const position = {id:S.id, time:audio.currentTime};
    const previous = savePlaybackPosition.last;
    if (previous?.id === position.id && previous.time === position.time) return;
    savePlaybackPosition.last = position;
    db.save('resume', position).catch(() => {
      if (savePlaybackPosition.last === position) savePlaybackPosition.last = null;
    });
  }
}
function checkpoint(){
  try{if(StatisticsManager.e)StatisticsManager.flush()?.catch(()=>{});}catch{}
  savePlaybackPosition();
  if(S.p.start==='last')db.save('last',{...S.route,y:$('#scroll').scrollTop}).catch(()=>{});
}
function recoverVisible(){
  if(document.hidden)return;
  TransitionManager.clean();
  if (PlaybackManager.renderOnReturn) {
    PlaybackManager.renderOnReturn = false;
    render();
  }
  // Recover a retained document after suspension, not a destroyed process.
  mini();
  const playButton = $('.playbig');
  if (playButton) {
    $('.player')?.classList.toggle('paused', audio.paused);
    playButton.innerHTML = ic(audio.paused ? 'play' : 'pause');
    playButton.setAttribute('aria-label', audio.paused ? 'Reproduzir' : 'Pausar');
  }
  updateSongControls();
  timeUI();waveDraw();if($('#map'))MusicUniverse.draw();
  if(animationTick.idle&&!audio.paused){animationTick.idle=false;animationTick()}
}
window.addEventListener('pagehide',()=>{checkpoint();TransitionManager.clean();});
window.addEventListener('pageshow',e=>{if(e.persisted)recoverVisible()});
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) {
    checkpoint();
    TransitionManager.clean();
    MusicAnalysisEngine.cancel();
  } else recoverVisible();
  if (AudioTransport.url) {
    void AudioTransport.update().then(ok => {
      if (!document.hidden && ok) {
        updateProcessingStatus();
        if (PitchEngine.ready?.url === AudioTransport.url) PitchEngine.status('Transposição pronta para reproduzir em segundo plano.');
        if (AudioEngine.active && S.p.normalize) void normalizeTrack();
      }
    }).catch(() => {});
  }
});
function animationTick() {
  if (!document.hidden) {
    if (document.querySelector('.visual')) VisualizerEngine.draw();
    LoopManager.check();
  }
  if (!document.hidden&&!audio.paused&&(S.loop||document.querySelector('.visual')))requestAnimationFrame(animationTick);else animationTick.idle=true;
}
onAudio('playing', () => {
  updateProcessingStatus();
  if (animationTick.idle) {
    animationTick.idle = false;
    animationTick();
  }
});
