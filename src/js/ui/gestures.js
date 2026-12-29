'use strict';
class SongGesture {
  static direction = 0;

  static browse(direction) {
    if (S.route.key !== 'track' || ![-1, 1].includes(direction)) return false;
    const [previous, next] = adjacentSongs();
    const id = direction < 0 ? previous : next;
    if (!id) return false;
    this.direction = direction;
    try {
      Router.replace('track', id);
    } finally {
      this.direction = 0;
    }
    return true;
  }

  static init() {
    let drag;
    const returnCover = (cover, offset, speed) => {
      cover.style.removeProperty('transform');
      if (!offset || !cover.isConnected) return;
      MotionEngine.animate(cover, [
        {transform:'translateX(' + offset + 'px)'}, {transform:'none'}
      ], MotionEngine.spring(260, 23, clamp(-speed / offset, -12, 12)));
    };
    document.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || drag) return;
      const cover = event.target.closest('.song-cover:is([data-previous],[data-next])');
      if (!cover) return;
      let offset = 0;
      const animation = MotionEngine.running?.get(cover);
      if (animation && !MotionEngine.reduced) {
        const transform = getComputedStyle(cover).transform;
        if (transform !== 'none') offset = new DOMMatrixReadOnly(transform).m41;
        cover.style.transform = 'translateX(' + offset + 'px)';
        animation.cancel();
      }
      drag = {
        cover, pointer:event.pointerId, x:event.clientX, y:event.clientY,
        offset, position:offset, lastX:event.clientX, lastTime:performance.now(),
        width:cover.offsetWidth, speed:0, active:false
      };
    });
    document.addEventListener('pointermove', event => {
      if (drag?.pointer !== event.pointerId) return;
      const {cover} = drag;
      if (!cover.isConnected) {
        drag = null;
        return;
      }
      const x = event.clientX - drag.x;
      const y = event.clientY - drag.y;
      if (!drag.active) {
        if (Math.abs(y) > 8 && Math.abs(y) >= Math.abs(x)) {
          returnCover(cover, drag.position, 0);
          drag = null;
          return;
        }
        if (Math.abs(x) <= 8) return;
        drag.active = true;
        cover.classList.add('is-dragging');
        cover.setPointerCapture(event.pointerId);
      }
      const now = performance.now();
      const elapsed = now - drag.lastTime;
      if (elapsed > 8) {
        drag.speed = (event.clientX - drag.lastX) / elapsed * 1000;
        drag.lastX = event.clientX;
        drag.lastTime = now;
      }
      if (MotionEngine.reduced) return;
      const position = x + drag.offset;
      const available = position > 0 ? cover.hasAttribute('data-previous') : cover.hasAttribute('data-next');
      const limit = available ? drag.width * .45 : 0;
      const excess = Math.max(0, Math.abs(position) - limit);
      drag.position = Math.sign(position) * (Math.min(Math.abs(position), limit) + 24 * (1 - Math.exp(-excess / 24)));
      cover.style.transform = 'translateX(' + drag.position + 'px)';
    });
    const finish = (event, cancelled) => {
      if (!drag || (event && drag.pointer !== event.pointerId)) return;
      const {cover, x, position, width, active, lastTime, speed} = drag;
      drag = null;
      cover.classList.remove('is-dragging');
      const distance = event ? event.clientX - x : 0;
      const velocity = performance.now() - lastTime < 90 ? speed : 0;
      const flick = Math.abs(distance) >= 20 && Math.sign(distance) === Math.sign(velocity) && Math.abs(velocity) >= 600;
      if (!cancelled && active && cover.isConnected && (Math.abs(distance) >= Math.min(76, width * .35) || flick)) {
        if (this.browse(distance < 0 ? 1 : -1)) return;
      }
      returnCover(cover, position, cancelled ? 0 : velocity);
    };
    document.addEventListener('pointerup', event => finish(event, false));
    document.addEventListener('pointercancel', event => finish(event, true));
    document.addEventListener('lostpointercapture', event => finish(event, true));
    window.addEventListener('blur', () => finish(null, true));
  }
}
class GestureEngine {
  static init() {
    let drag = null,
      suppress = 0;
    document.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      let el = e.target;
      if (el.closest('[data-grip]')) {
        let grip = el.closest('[data-grip]'),
          r = grip.closest('.row');
        drag = {
          grip,
          r,
          i: +grip.dataset.grip,
          x: e.clientX,
          y: e.clientY
        };
        grip.setPointerCapture(e.pointerId);
        e.preventDefault();
        return;
      }
      const rect = el.closest('.resize,.map,#mini,.player,.sheethead');
      if (!rect || el.closest('input,select,textarea')) {
        drag = {
          x: e.clientX,
          y: e.clientY
        };
        return;
      }
      const target = rect.matches('.sheethead') ? $('#sheet') : rect;
      const previous = MotionEngine.running?.get(target);
      let offset = {x: 0, y: 0};
      if (previous && !el.closest('button')) {
        const transform = getComputedStyle(target).transform;
        if (transform !== 'none') {
          const matrix = new DOMMatrixReadOnly(transform);
          offset = {x: matrix.m41, y: matrix.m42};
          target.style.transform = 'translate(' + offset.x + 'px,' + offset.y + 'px)';
        }
        previous.cancel();
      }
      drag = {
        el: rect,
        offset,
        x: e.clientX,
        y: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        sampledAt: performance.now(),
        dx: MusicUniverse.dx || 0,
        dy: MusicUniverse.dy || 0
      };
      if (rect.matches('.map,.resize')) rect.setPointerCapture(e.pointerId);
    });
    document.addEventListener('pointermove', e => {
      if (!e.isPrimary || !drag) return;
      let x = e.clientX - drag.x,
        y = e.clientY - drag.y,
        el = drag.el;
      const now = performance.now(), elapsed = now - drag.sampledAt;
      if (elapsed > 6) {
        drag.vx = clamp((e.clientX - drag.lastX) / elapsed * 1000, -1600, 1600);
        drag.vy = clamp((e.clientY - drag.lastY) / elapsed * 1000, -1600, 1600);
        drag.sampledAt = now;
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
      }
      if (drag.grip) {
        drag.r.style.transform = 'translateY(' + y + 'px)';
        drag.r.style.zIndex = 2;
        drag.r.style.background = 'var(--soft)';
        return;
      }
      if (!el) return;
      if (el.matches('.resize')) {
        if (el.dataset.resize === 'right') {
          let w = clamp(innerWidth - e.clientX, 235, 460);
          document.documentElement.style.setProperty('--context', w + 'px');
          S.p.contextWidth = w;
        } else {
          let w = clamp(e.clientX, 150, 340);
          document.documentElement.style.setProperty('--side', w + 'px');
          S.p.side = w;
        }
      } else if (el.matches('.map')) {
        MusicUniverse.dx = drag.dx + x / (MusicUniverse.zoom || 1);
        MusicUniverse.dy = drag.dy + y / (MusicUniverse.zoom || 1);
        MusicUniverse.draw();
      } else if (!MotionEngine.reduced && Math.abs(y) > 8 && Math.abs(y) > Math.abs(x)) {
        const target = el.matches('.sheethead') ? $('#sheet') : el;
        const mini = el.matches('#mini');
        const value = y + drag.offset.y;
        const limited = clamp(value, mini ? -110 : 0, mini ? 0 : 160);
        const extra = value - limited;
        const elastic = (mini ? value < 0 : value > 0) ? Math.sign(extra) * 40 * (1 - Math.exp(-Math.abs(extra) / 40)) : 0;
        target.style.transform = 'translateY(' + (limited + elastic) + 'px)';
      } else if (!MotionEngine.reduced && el.matches('.player') && Math.abs(x) > 12) {
        el.style.transform = 'translateX(' + clamp(x + drag.offset.x, -95, 95) + 'px)';
      }
    });
    const end = (e, cancel = false) => {
      if (!e.isPrimary || !drag) return;
      let d = drag;
      drag = null;
      if (d.grip) {
        let delta = e.clientY - d.y,
          h = d.r.offsetHeight,
          arr = S.route.key === 'queue' ? S.queue : getList()?.ids || [];
        d.r.removeAttribute('style');
        if (!cancel && arr.length) {
          let j = clamp(d.i + Math.round(delta / Math.max(1, h)), 0, arr.length - 1);
          if (j !== d.i) manageOrder(d.i, j);
        }
        return;
      }
      if (!d.el) return;
      let el = d.el,
        x = e.clientX - d.x,
        y = e.clientY - d.y,
        lastMove = performance.now() - d.sampledAt < 100,
        verticalSpeed = lastMove ? (d.vy || 0) : 0,
        threshold = Math.abs(verticalSpeed) > 600 && Math.sign(verticalSpeed) === Math.sign(y) ? 32 : 65,
        target = el.matches('.sheethead') ? $('#sheet') : el,
        old = target.style.transform;
      const expand = !cancel && el.matches('#mini') && y < -threshold && Math.abs(y) > Math.abs(x);
      const dismiss = !cancel && el.matches('.sheethead') && y > threshold && Math.abs(y) > Math.abs(x);
      if (!expand && !dismiss) target.style.transform = '';
      if (old && !expand && !dismiss) {
        const horizontal = old.startsWith('translateX') || (old.startsWith('translate(') && !d.offset.y);
        const delta = old.startsWith('translate(') ? d.offset.y || d.offset.x : parseFloat(old.slice(old.indexOf('(') + 1)) || 0;
        const speed = lastMove ? (horizontal ? d.vx || 0 : verticalSpeed) : 0;
        const velocity = Math.abs(delta) > 4 ? clamp(-speed / delta, -12, 12) : 0;
        MotionEngine.animate(target, [{transform: old}, {transform: 'none'}],
          MotionEngine.spring(260, 23, velocity));
      }
      if (cancel) return;
      if (el.matches('.resize')) S.pref('side', S.p.side);
      if (el.matches('.map') && Math.hypot(x, y) < 7) MusicUniverse.hit(el, e.clientX, e.clientY);else if (expand) {
        suppress = Date.now() + 450;
        Router.go('player', '', el.querySelector('.art'));
        target.style.transform='';
      } else if (el.matches('.player') && y > threshold && Math.abs(y) > Math.abs(x)) {
        suppress = Date.now() + 450;
        Router.back();
      } else if (el.matches('.player,#mini') && Math.abs(x) > 65 && Math.abs(x) > Math.abs(y)) {
        suppress = Date.now() + 450;
        QueueManager.next(x > 0);
      } else if (dismiss) animateSheetClose();
    };
    document.addEventListener('pointerup', e => end(e));
    document.addEventListener('pointercancel', e => end(e, true));
    document.addEventListener('click', e => {
      if (Date.now() < suppress) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, true);
    document.addEventListener('contextmenu', e => {
      let r = e.target.closest('[data-track]');
      if (r) {
        e.preventDefault();
        trackMenu(r.dataset.track);
      }
    });
    document.addEventListener('dragstart', e => {
      let r = e.target.closest('[data-order],[data-moduleorder]');
      if (r) e.dataTransfer.setData('text/lyria', JSON.stringify({
        type: r.dataset.order !== undefined ? 'track' : 'module',
        i: +(r.dataset.order ?? r.dataset.moduleorder)
      }));
    });
    document.addEventListener('dragover', e => {
      if (e.dataTransfer.types.includes('Files') || e.dataTransfer.types.includes('text/lyria')) e.preventDefault();
      $('#drop')?.classList.add('over');
    });
    document.addEventListener('dragleave', () => $('#drop')?.classList.remove('over'));
    document.addEventListener('drop', safe(async e => {
      e.preventDefault();
      $('#drop')?.classList.remove('over');
      if (e.dataTransfer.files.length) return LibraryManager.add([...e.dataTransfer.files]);
      let raw = e.dataTransfer.getData('text/lyria');
      if (!raw) return;
      let d = JSON.parse(raw);
      if (d.type === 'track') {
        let r = e.target.closest('[data-order]');
        if (r) await manageOrder(d.i, +r.dataset.order);
      } else {
        let r = e.target.closest('.module'),
          a = WorkspaceManager.current();
        if (r) {
          let j = a.indexOf(r.dataset.module);
          a.splice(j, 0, a.splice(d.i, 1)[0]);
          await WorkspaceManager.save(a);
        }
      }
    }));
    document.addEventListener('wheel', e => {
      if (e.target.id === 'map') {
        e.preventDefault();
        MusicUniverse.zoom = clamp((MusicUniverse.zoom || 1) * (e.deltaY < 0 ? 1.12 : .89), .04, 6);
        MusicUniverse.draw();
      }
    }, {
      passive: false
    });
  }
}
class HoldControls {
  static init() {
    let active, consumed;
    const stop = () => {
      if (!active) return;
      clearTimeout(active.timer);
      const {element, fired, nextTempo} = active;
      if (fired && nextTempo !== undefined) TimeStretchEngine.set(nextTempo, true);
      element.classList.remove('hold-active', 'hold-static', 'hold-fired');
      if (element.isConnected && !MotionEngine.reduced) {
        MotionEngine.animate(element, [{scale: element.matches('.row') ? '.988' : '.94'}, {scale: '1'}],
          MotionEngine.spring(520, 38));
      }
      if (fired) consumed = {element, until: performance.now() + 550};
      active = null;
    };
    document.addEventListener('pointerdown', e => {
      if (active) stop();
      consumed = null;
      if (!e.isPrimary || e.button !== 0) return;
      const button = e.target.closest('.controls [data-act="prev"],.controls [data-act="skip"],#mini [data-act="prev"],#mini [data-act="skip"],.tempo [data-step]');
      const row = e.pointerType !== 'mouse' && !e.target.closest('input,select,textarea,[data-grip],.row button:not([data-act="play"])')
        ? e.target.closest('.row[data-track]') : null;
      const element = button || row;
      if (!element) return;
      const hold = active = {element, x: e.clientX, y: e.clientY, id: e.pointerId, fired: false};
      const repeat = button?.hasAttribute('data-step')
        ? () => {
          hold.nextTempo = clamp((hold.nextTempo ?? audio.playbackRate) + Number(button.dataset.step), .5, 2);
          TimeStretchEngine.set(hold.nextTempo);
        }
        : button ? () => seekBy(button.dataset.act === 'prev' ? -10 : 10) : null;
      MotionEngine.running?.get(element)?.cancel();
      element.classList.add(MotionEngine.reduced ? 'hold-static' : 'hold-active');
      const fire = () => {
        if (active !== hold || !element.isConnected) return stop();
        hold.fired = true;
        element.classList.add('hold-fired');
        if (repeat) {
          repeat();
          hold.timer = setTimeout(fire, button.hasAttribute('data-step') ? 105 : 360);
        } else {
          stop();
          trackMenu(row.dataset.track);
        }
      };
      hold.timer = setTimeout(fire, 460);
    }, {passive: true, capture: true});
    document.addEventListener('pointermove', e => {
      if (active?.id === e.pointerId && Math.hypot(e.clientX - active.x, e.clientY - active.y) > 8) stop();
    }, {passive: true});
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      document.addEventListener(type, e => { if (active?.id === e.pointerId) stop(); }, true);
    }
    document.addEventListener('scroll', stop, {capture: true, passive: true});
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', stop);
    document.addEventListener('click', e => {
      if (e.detail && consumed && performance.now() < consumed.until && consumed.element.contains(e.target)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        consumed = null;
      }
    }, true);
    document.addEventListener('contextmenu', e => {
      if (e.pointerType !== 'mouse' && (active || consumed?.element.contains(e.target))) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, true);
  }
}

const keyboardShortcuts = [
  ['Buscar', 'Ctrl / ⌘ + K'], ['Reproduzir ou pausar', 'Espaço / K'],
  ['Voltar ou avançar 5 segundos', '← / →'], ['Faixa anterior ou próxima', 'Shift + ← / →'],
  ['Silenciar ou restaurar volume', 'M'], ['Atalhos de teclado', '?']
];
function showKeyboardShortcuts() {
  modal('Atalhos de teclado', '<div class="group">' +
    keyboardShortcuts.map(([label, key]) => setting(label, '<kbd>' + esc(key) + '</kbd>')).join('') +
    '</div><p class="help">Segure Anterior ou Próxima para buscar de 10 em 10 segundos. Segure − ou + para ajustar continuamente a velocidade. Segure uma faixa para abrir suas opções.</p>');
}
document.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.isComposing) return;
  const key = e.key.toLowerCase();
  const target = e.target;
  const sheet = $('#sheet');
  if (sheet.open) return;
  if ((e.metaKey || e.ctrlKey) && !e.altKey && key === 'k') {
    e.preventDefault();
    if (S.route.key === 'search') $('#globalq')?.select();
    else Router.go('search');
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (['Enter', ' '].includes(e.key) && target.dataset?.act === 'chartdetail') {
    e.preventDefault();
    if (!e.repeat) actions.chartdetail(target.dataset);
    return;
  }
  if (e.key === 'Escape' && S.history.length) {
    e.preventDefault();
    if (!e.repeat) Router.back();
    return;
  }
  if (S.route.key === 'search' && ['ArrowDown', 'ArrowUp'].includes(e.key) &&
      target.closest('#globalq,#results')) {
    const results = $$('#results button:enabled');
    const index = results.indexOf(document.activeElement);
    if (results.length) {
      e.preventDefault();
      const next = index + (e.key === 'ArrowDown' ? 1 : -1);
      (next < 0 && index === 0 ? $('#globalq') : results[clamp(next, 0, results.length - 1)])?.focus();
    }
    return;
  }
  if (target.isContentEditable || target.closest('input,select,textarea,[role="slider"],[role="textbox"]')) return;
  if (e.code === 'Space' && target.closest('button,summary,a,[role="button"]')) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    if (!S.current) return;
    e.preventDefault();
    const back = e.key === 'ArrowLeft';
    if (!e.shiftKey) seekBy(back ? -5 : 5);
    else if (!e.repeat) (back ? actions.prev() : actions.skip());
  } else if (e.code === 'Space' || key === 'k' || key === 'm' || key === '?') {
    e.preventDefault();
    if (e.repeat) return;
    if (key === '?') showKeyboardShortcuts();
    else if (key === 'm') {
      if (+S.p.volume > 0) AudioTransport.lastVolume = +S.p.volume;
      const volume = +S.p.volume > 0 ? 0 : AudioTransport.lastVolume ?? 1;
      S.pref('volume', volume);
      for (const element of mediaElements) { element.volume = volume; element.muted = volume === 0; }
      $$('[data-range="volume"]').forEach(el => { el.value = volume; });
      toast(volume ? 'Volume restaurado.' : 'Som silenciado.');
    } else PlaybackManager.toggle();
  }
});
$('#close').innerHTML = ic('x');
function animateSheetClose() {
  const sheet = $('#sheet');
  if (!sheet.open) return;
  const style = getComputedStyle(sheet);
  const start = {opacity: style.opacity, transform: style.transform};
  const end = {opacity: 0, transform: innerWidth < 741 ?
    (sheet.style.transform ? 'translateY(100%)' : 'translateY(24px)') : 'scale(.97)'};
  const animation = MotionEngine.animate(sheet, [start, end], 170);
  if (animation) animation.finished.then(() => { if (sheet.open) closeSheet(); }, () => {});
  else closeSheet();
}
$('#close').onclick = animateSheetClose;
$('#sheet').addEventListener('cancel', event => {
  event.preventDefault();
  animateSheetClose();
});
$('#sheet').addEventListener('click', e => {
  if (e.target === $('#sheet')) {
    let r = e.target.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) animateSheetClose();
  }
});
$('#sheet').addEventListener('close', () => {
  $('#sheet').style.transform = '';
  S.seed = null;
});
document.addEventListener('toggle', e => {
  let el = e.target;
  if (!el.matches?.('.module') || !el.isConnected) return;
  let a = (S.p.closed || []).filter(v => v !== el.dataset.module);
  if (!el.open) a.push(el.dataset.module);
  S.pref('closed', a);
}, true);
document.addEventListener('pointerup', e => {
  let m = e.target.closest('.module');
  if (m?.open && m.style.height) S.pref('heights', {
    ...S.p.heights,
    [m.dataset.module]: parseFloat(m.style.height)
  });
});
$('#scroll').addEventListener('scroll', () => $('#bar').classList.toggle('scrolled', $('#scroll').scrollTop > 50), {
  passive: true
});
window.addEventListener('resize', () => {
  TransitionManager.clean();
  MusicUniverse.draw();
  waveDraw();
});
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => ThemeManager.apply());
