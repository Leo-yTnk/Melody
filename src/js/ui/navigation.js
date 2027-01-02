'use strict';
class ThemeManager {
  static apply() {
    let p = S.p,
      r = document.documentElement;
    r.classList.toggle('dark', p.theme === 'Escura' || ['Automática', 'Adaptativa'].includes(p.theme) && matchMedia('(prefers-color-scheme: dark)').matches);
    r.classList.toggle('reduce', !!p.reduce);
    r.classList.toggle('compact-density', p.density === 'Compacta');
    r.classList.toggle('solid', !!p.solid);
    r.classList.toggle('contrast', !!p.contrast);
    for (let [k, v] of Object.entries({
      '--unit': p.size + 'px',
      '--row': p.density === 'Compacta' ? '46px' : '58px',
      '--blur': p.blur + 'px',
      '--accent': p.theme === 'Adaptativa' && S.tint ? S.tint : p.accent,
      '--lysize': p.lysize + 'px'
    })) r.style.setProperty(k, v);
    $('#shell').classList.toggle('fold', !!p.fold);
  }
  static art(t) {
    S.tint = '#343640';
    document.documentElement.style.setProperty('--adaptive', S.tint);
    if (!validImage(t?.cover)) return this.apply();
    const cover = t.cover;
    let img = new Image();
    img.onload = () => {
      if (S.current !== t || t.cover !== cover) return;
      let c = document.createElement('canvas');
      c.width = c.height = 16;
      let x = c.getContext('2d');
      x.drawImage(img, 0, 0, 16, 16);
      let data = x.getImageData(0, 0, 16, 16).data,
        bins = new Map();
      for (let i = 0; i < data.length; i += 4) {
        let k = [0, 1, 2].map(j => data[i + j] >> 5).join(',');
        bins.set(k, (bins.get(k) || 0) + 1);
      }
      let key = [...bins].sort((a, b) => b[1] - a[1])[0][0];
      S.tint = 'rgb(' + key.split(',').map(v => Math.round(16 + v * 13)).join(',') + ')';
      document.documentElement.style.setProperty('--adaptive', S.tint);
      this.apply();
    };
    img.src = t.cover;
  }
}
class MotionEngine {
  static get reduced() {
    return S.p.reduce || matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  static spring(stiffness = 360, damping = 34, velocity = 0) {
    const decay = damping / 2;
    const frequency = Math.sqrt(stiffness - decay ** 2);
    const duration = Math.max(.24, Math.log(200) / decay);
    const values = Array.from({length: 25}, (_, i) => {
      const t = duration * i / 24;
      return (1 - Math.exp(-decay * t) *
        (Math.cos(frequency * t) + (decay - velocity) / frequency * Math.sin(frequency * t))).toFixed(4);
    });
    values[24] = '1';
    return {duration: duration * 1000, easing: CSS.supports('animation-timing-function', 'linear(0, 1)')
      ? 'linear(' + values.join(',') + ')' : 'cubic-bezier(.18,.85,.28,1)'};
  }
  static animate(el, frames, timing = 250) {
    if (!el || this.reduced || typeof el.animate !== 'function') return;
    this.running ??= new WeakMap();
    this.running.get(el)?.cancel();
    const a = el.animate(frames, typeof timing === 'number'
      ? {duration: timing, easing: 'cubic-bezier(.22,.78,.26,1)'} : timing);
    this.running.set(el,a);
    a.finished.catch(()=>{}).then(()=>{if(this.running.get(el)===a)this.running.delete(el)});
    return a;
  }
}
class TransitionManager {
  static flights = new Map();
  static markers = new Set();
  static busy = false;
  static duration = 250;
  static artKey(el){return el?.querySelector('img')?.getAttribute('src')||el?.querySelector('svg path')?.getAttribute('d')||'';}
  static rect(el) {
    if (!el || !el.isConnected) return null;
    const r=el.getBoundingClientRect();
    if(r.width<1||r.height<1||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)return null;
    return r;
  }
  static snapshot(el,key='') {
    if(!el)return null;
    const flight=[...this.flights.values()].find(f=>f.slot===el);
    const rect=this.rect(flight?.wrap||el);
    return rect?{el,rect,artId:el.dataset.artId}:null;
  }
  static clean() {
    for(const f of [...this.flights.values()]) f.finish();
    for(const m of [...this.markers]) m.finish();
  }
  // One artwork flight at a time; never detach live controls or animate painted
  // properties such as radius, shadow or background. A small visual proxy follows
  // a compositor transform while the real destination stays in the DOM.
  static morph(key,from,dest,{duration=this.duration}={}) {
    if(!from||!dest||MotionEngine.reduced||document.hidden||!dest.animate)return false;
    const b=this.rect(dest),a=from.rect;
    if(!b||!a||!from.el.classList.contains('art')||!dest.classList.contains('art'))return false;
    if(from.artId&&dest.dataset.artId&&from.artId!==dest.dataset.artId)return false;
    if(this.artKey(from.el)!==this.artKey(dest))return false;
    if(Math.abs(a.left-b.left)+Math.abs(a.top-b.top)+Math.abs(a.width-b.width)+Math.abs(a.height-b.height)<3)return false;
    this.clean();
    const wrap=document.createElement('div'), style=getComputedStyle(dest);
    wrap.className='motion-flight art-flight';
    wrap.setAttribute('aria-hidden','true');
    Object.assign(wrap.style,{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px',
      borderRadius:style.borderRadius,backgroundColor:style.backgroundColor,color:style.color});
    const image=dest.firstElementChild?.cloneNode(true);
    if(image){image.removeAttribute('loading');wrap.append(image);}
    document.body.append(wrap);
    dest.classList.add('art-in-flight');
    let done=false,animation;
    const flight={wrap,slot:dest,finish:()=>{
      if(done)return;done=true;
      animation?.cancel();
      dest.classList.remove('art-in-flight');
      wrap.remove();
      if(this.flights.get(key)===flight)this.flights.delete(key);
    }};
    this.flights.set(key,flight);
    animation=wrap.animate([
      {transform:`translate(${a.left-b.left}px,${a.top-b.top}px) scale(${a.width/b.width},${a.height/b.height})`},
      {transform:'none'}
    ],{duration,easing:'cubic-bezier(.2,.76,.25,1)',fill:'both'});
    animation.finished.then(flight.finish,flight.finish);
    return true;
  }
  static cover(player) {
    return player?$('.player .art'):$('#mini:not([hidden]) .art');
  }
  static navSnapshot() {
    const selector=innerWidth>740?'#side .nav.active':'#tabs .tab.active';
    const el=$(selector);
    return {selector,key:el?.dataset.key,rect:this.rect(el?.querySelector('.nav-motion-marker')||el)};
  }
  static marker(target,oldRect,className,moving,axis='both') {
    const b=this.rect(target);
    if(!oldRect||!b||!target)return;
    const dx=oldRect.left-b.left,dy=axis==='x'?0:oldRect.top-b.top;
    if(Math.abs(dx)+Math.abs(dy)<2)return;
    const marker=document.createElement('span');
    marker.className=className;marker.setAttribute('aria-hidden','true');
    target.prepend(marker);target.classList.add(moving);
    const animation=MotionEngine.animate(marker,[
      {transform:`translate(${dx}px,${dy}px) scale(${oldRect.width/b.width},${oldRect.height/b.height})`},
      {transform:'none'}
    ],180);
    const entry={finish:()=>{animation?.cancel();marker.remove();target.classList.remove(moving);this.markers.delete(entry);}};
    this.markers.add(entry);
    if(animation)animation.finished.then(entry.finish,entry.finish);else entry.finish();
  }
  static change(fn,back,origin,previous,next) {
    const animate=!MotionEngine.reduced&&!document.hidden;
    const navBefore=animate?this.navSnapshot():null;
    const sectionChange=previous?.key===next?.key&&['study','recording'].includes(next.key)&&previous.arg!==next.arg;
    const segmentBefore=animate&&sectionChange?this.rect($('.segment-flight')||$('.tool-segments [aria-current]')):null;
    const isPlayer=previous?.key==='player',toPlayer=next?.key==='player';
    const songTransition=previous?.key==='track'||next?.key==='track';
    const playerMorph=animate&&!songTransition&&isPlayer!==toPlayer&&!!S.current;
    const trackPlayer=animate&&songTransition&&(isPlayer||toPlayer);
    const cover=animate?this.snapshot(playerMorph?(toPlayer&&origin?.dataset.artId===S.id?origin:this.cover(isPlayer)):
      trackPlayer?$('#page .shared'):(origin||(back?$('#page .shared'):null))):null;
    if(!back&&cover&&origin){
      const btn=origin.closest('button');
      this.collectionOrigin=btn?{act:btn.dataset.act,id:btn.dataset.id,key:btn.dataset.key,value:btn.dataset.value}:null;
    }
    this.clean();this.busy=true;
    try{fn()}finally{this.busy=false;}
    if(!animate)return;
    if(sectionChange){
      this.marker($('.tool-segments [aria-current]'),segmentBefore,'segment-flight','segment-moving','x');
      return;
    }
    if(playerMorph){this.morph('cover',cover,this.cover(toPlayer));return;}
    let dest=$('#page .shared');
    if(back&&cover&&!dest){
      const key=this.collectionOrigin;
      dest=$$('#page .card .art,#page .item .art,#page .row .art,#page .resume-art .art').find(el=>{
        const b=el.closest('button');
        return key&&b&&b.dataset.act===key.act&&b.dataset.id===key.id&&b.dataset.key===key.key&&b.dataset.value===key.value&&this.rect(el);
      });
      this.collectionOrigin=null;
    }
    if(cover&&dest&&this.morph('collection',cover,dest))return;
    if(SongGesture.direction&&previous?.key==='track'&&next?.key==='track'){
      MotionEngine.animate($('.song-cover'),[{opacity:.8,transform:'translateX('+12*SongGesture.direction+'px)'},{opacity:1,transform:'none'}],180);
      return;
    }
    if(navBefore){
      const target=$(navBefore.selector);
      if(target&&navBefore.key!==target.dataset.key){
        this.marker(target,navBefore.rect,'nav-motion-marker','nav-moving');return;
      }
    }
    // No entrance animation on large lists, whole screens or content panels.
    MotionEngine.animate($('#page .heading h1'),[{opacity:.76,transform:'translateY(3px)'},{opacity:1,transform:'none'}],150);
  }
}
class Router {
  static normalize(route) {
    const key = route.key;
    if (['lyrics', 'practice', 'loop', 'chapters'].includes(key)) {
      return {...route, key: 'study', arg: key === 'chapters' ? 'loop' : key};
    }
    if (['intel', 'version'].includes(key)) return {...route, key: 'recording', arg: key};
    if (key === 'study' && !['lyrics', 'practice', 'loop'].includes(route.arg)) return {...route, arg: 'lyrics'};
    if (key === 'recording' && !['intel', 'version'].includes(route.arg)) return {...route, arg: 'intel'};
    return route;
  }
  static go(key, arg = '', origin = null) {
    ({key, arg} = this.normalize({key, arg}));
    if ($('#sheet').open) closeSheet();
    if (S.route.key === key && JSON.stringify(S.route.arg || '') === JSON.stringify(arg) && key !== 'search') return;
    let prev = {
      ...S.route,
      y: $('#scroll').scrollTop
    };
    const next={key,arg,parent:primary.includes(key)?key:prev.parent||prev.key};if(location.protocol!=='data:'&&self.origin!=='null')try{history.replaceState({lyria:prev},'');history.pushState({lyria:next},'')}catch{}
    S.history.push(prev);
    this.visit(next,false,origin);
  }
  static replace(key, arg = '') {
    const next = {key, arg, parent:primary.includes(key) ? key : S.route.parent};
    if (history.state?.lyria && self.origin !== 'null') {
      try { history.replaceState({lyria:next}, ''); } catch {}
    }
    this.visit(next, false);
  }
  static visit(r, back, origin) {
    const previous = S.route;
    r = this.normalize(r);
    S.route = r;
    if (S.p.start === 'last') void db.save('last', r).catch(() => {});
    TransitionManager.change(() => {
      render();
      $('#scroll').scrollTop = r.y || 0;
      $('#bar').classList.toggle('scrolled', $('#scroll').scrollTop > 50);
      if (r.key === 'search') $('#globalq')?.focus();
      if (r.key === 'track') $('.song-copy h1')?.focus({preventScroll:true});
      if (back && previous.key === 'track') {
        const action = $$('#page [data-act=trackdetail]').find(el => el.dataset.id === previous.arg);
        (action || $('#bar [data-act=back]'))?.focus({preventScroll:true});
      }
    }, back, origin, previous, r);
  }
  static back() {
    if(location.protocol!=='data:'&&self.origin!=='null'&&history.state?.lyria&&S.history.length){history.back();return}if (S.history.length) this.visit(S.history.pop(), true, $('#page .shared'));else this.go('home');
  }
}
window.addEventListener('popstate',e=>{if(e.state?.lyria){if($('#sheet').open)closeSheet();let r=e.state.lyria;if(S.history.at(-1)?.key===r.key)S.history.pop();Router.visit(r,true,$('#page .shared'))}});

