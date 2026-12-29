'use strict';
async function hydrateLibrary() {
  const keys = ['lists', 'queue', 'fx', 'presets', 'layouts', 'resume', 'report', 'background', 'last', 'profiles110', 'queue110'];
  const [tracks, events, lists, queue, v, presets, layouts, resume, report, bg, last, profiles, queueDetails] =
    await db.readMany([['tracks'], ['events'], ...keys.map(key => ['state', key])]);
  S.setTracks(tracks);
  S.profiles = profiles || {};
  S.baseSound = structuredClone(v || fx.v);
  S.lists = lists || [];
  const storedQueue = Array.isArray(queue) ? queue : [];
  const validEntries = storedQueue.map((id, index) => [id, queueDetails?.entries?.[index]]).filter(([id]) => S.track(id));
  QueueManager.hydrate(validEntries.map(([id]) => id), {...queueDetails, entries:validEntries.map(([, entry]) => entry)});
  S.events = events.sort((a, b) => a.at - b.at);
  S.layouts = layouts || {};
  S.bg = bg;
  S.report = report || [];
  Object.assign(fx.v, v || {});
  fx.presets = presets || {};
  if (S.route.key === 'last') S.route = last || {
    key: 'home'
  };
  S.route = Router.normalize(S.route);
  if (S.p.contextWidth) document.documentElement.style.setProperty('--context', clamp(S.p.contextWidth, 235, 460) + 'px');
  if (S.p.side) document.documentElement.style.setProperty('--side', clamp(S.p.side, 150, 340) + 'px');
  if (S.p.resume && resume && S.track(resume.id)) await PlaybackManager.load(resume.id, false, resume.time, false);
}
async function init() {
  await db.open();
  await hydrateLibrary();
  HoldControls.init();
  GestureEngine.init();
  SongGesture.init();
  render();
  animationTick();
  if ('mediaSession' in navigator) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    const previous = () => QueueManager.next(true, {restartCurrent: false});
    const next = () => QueueManager.next();
    const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    // iOS can expose time-skip controls even when track controls are registered.
    // Treat those two commands as track changes while preserving timeline scrubbing.
    const handlers = {
      play: () => PlaybackManager.play(),
      pause: () => audio.pause(),
      seekbackward: isIOS ? previous : null,
      seekforward: isIOS ? next : null,
      previoustrack: previous,
      nexttrack: next,
      seekto: ({seekTime, fastSeek}) => {
        if (!Number.isFinite(audio.duration) || !Number.isFinite(seekTime)) return;
        const time = clamp(seekTime, 0, audio.duration);
        if (fastSeek && typeof audio.fastSeek === 'function') audio.fastSeek(time);
        else audio.currentTime = time;
      }
    };
    for (const [action, handler] of Object.entries(handlers)) {
      try { navigator.mediaSession.setActionHandler(action, handler); } catch {}
    }
  }
}
