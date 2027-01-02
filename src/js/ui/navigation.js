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
  static panels = new Set();
  static busy = false;
  static duration = 420;
  static artKey(el){return el?.querySelector('img')?.getAttribute('src')||el?.querySelector('svg path')?.getAttribute('d')||'';}
  static rect(el) {
    if (!el || !el.isConnected) return null;
    const r=el.getBoundingClientRect();
    if(r.width<1||r.height<1||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)return null;
    return r;
  }
  static snapshot(el,key='') {
    const flight=this.flights.get(key);
    if(flight && flight.slot===el) return {el:flight.node,rect:flight.wrap.getBoundingClientRect(),radius:getComputedStyle(flight.wrap).borderRadius};
    const rect=this.rect(el);return rect?{el,rect,radius:getComputedStyle(el).borderRadius}:null;
  }
  static clean() {
    for(const f of [...this.flights.values()]) f.finish();
    for(const p of [...this.panels]){p.animation?.cancel();p.el.remove();this.panels.delete(p);}
  }
  static morph(key,from,dest,{art=false,duration=this.duration}={}) {
    const b=this.rect(dest);if(!from||!b||MotionEngine.reduced||!dest.animate)return;
    const a=from.rect, cs=getComputedStyle(dest);
    const props=['color','backgroundColor','fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','textAlign','whiteSpace','textOverflow','overflow','display','alignItems','justifyContent','placeItems','borderRadius','boxShadow'];
    const look=Object.fromEntries(props.map(k=>[k,cs[k]]));
    if (art && cs.backgroundImage !== 'none') look.backgroundImage = cs.backgroundImage;
    // Artwork retains the actual source DOM node when it represents the same image.
    const sameArt=art&&from.el.classList.contains('art')&&dest.classList.contains('art')&&this.artKey(from.el)===this.artKey(dest);
    const node=sameArt?from.el:dest;
    if(sameArt&&node.isConnected&&node!==dest&&!node.closest('.motion-flight'))node.replaceWith(node.cloneNode(true));
    const slot=sameArt?dest:dest.cloneNode(true);
    if(!sameArt)dest.replaceWith(slot);
    const previousStyle=dest.getAttribute('style'),previousClass=dest.className,previousAria=dest.getAttribute('aria-hidden'),previousArtId=dest.getAttribute('data-art-id');
    slot.classList.add('motion-slot');slot.setAttribute('aria-hidden','true');
    const wrap=document.createElement('div');wrap.className='motion-flight'+(art?' art-flight':'');wrap.setAttribute('aria-hidden','true');
    Object.assign(wrap.style,{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px',borderRadius:look.borderRadius});
    node.className=previousClass;if(previousArtId===null)node.removeAttribute('data-art-id');else node.setAttribute('data-art-id',previousArtId);Object.assign(node.style,look,{width:'100%',height:'100%',margin:'0',transform:'none',transition:'none',maxWidth:'none',maxHeight:'none',minWidth:'0',minHeight:'0',position:'static',opacity:'1',visibility:'visible'});
    if(!art&&node.matches('button')){const icon=node.querySelector('svg');if(icon&&['toggle','prev','skip'].includes(key))icon.style.fill='currentColor';}
    if(art){const child=node.querySelector('img,svg');if(child?.tagName.toLowerCase()==='svg'){child.style.width='40%';child.style.height='40%';}else if(child){child.style.width='100%';child.style.height='100%';}}
    wrap.append(node);document.body.append(wrap);
    const f={wrap,node,slot,finish:null};
    let done=false, animation;
    f.finish=()=>{if(done)return;done=true;animation?.cancel();
      node.className=previousClass;previousStyle===null?node.removeAttribute('style'):node.setAttribute('style',previousStyle);previousAria===null?node.removeAttribute('aria-hidden'):node.setAttribute('aria-hidden',previousAria);
      if(!art&&node.matches('button')){const icon=node.querySelector('svg');icon?.style.removeProperty('fill');if(icon?.getAttribute('style')==='')icon.removeAttribute('style');}
      if(art){const child=node.querySelector('img,svg');child?.style.removeProperty('width');child?.style.removeProperty('height');if(child?.getAttribute('style')==='')child.removeAttribute('style');}
      if(slot.isConnected)slot.replaceWith(node);wrap.remove();if(this.flights.get(key)===f)this.flights.delete(key);
    };
    this.flights.set(key,f);
    animation=wrap.animate([{transform:`translate(${a.left-b.left}px,${a.top-b.top}px) scale(${a.width/b.width},${a.height/b.height})`,borderRadius:from.radius},{transform:'none',borderRadius:look.borderRadius}],{duration,easing:MotionEngine.spring(360,34).easing,fill:'both'});
    animation.finished.then(f.finish,f.finish);
  }
  static panel(from,dest) {
    const b=this.rect(dest);if(!from||!b||!dest.animate)return;
    const a=from.rect, el=document.createElement('div'), cs=getComputedStyle(dest);
    el.className='motion-panel';el.setAttribute('aria-hidden','true');
    Object.assign(el.style,{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px',borderRadius:cs.borderRadius,backgroundColor:cs.backgroundColor});
    document.body.append(el);let p={el};this.panels.add(p);
    p.animation=el.animate([{transform:`translate(${a.left-b.left}px,${a.top-b.top}px) scale(${a.width/b.width},${a.height/b.height})`,borderRadius:from.radius,backgroundColor:from.background,opacity:1},{opacity:.85,offset:.45},{transform:'none',borderRadius:cs.borderRadius,backgroundColor:cs.backgroundColor,opacity:0}],{duration:360,easing:'cubic-bezier(.22,.8,.22,1)',fill:'both'});
    const finish=()=>{el.remove();this.panels.delete(p)};p.animation.finished.then(finish,finish);
  }
  static elements(player) {
    const root=player?$('.player'):$('#mini:not([hidden])');if(!root)return {};
    const q=s=>root.querySelector(s);
    return {cover:q('.art'),title:q(player?'h2':'.trackname b'),artist:q(player?'.sub':'.trackname small'),toggle:q('[data-act=toggle]'),prev:q('[data-act=prev]'),skip:q('[data-act=skip]'),queue:q('[data-act=go][data-key=queue]')};
  }
  static navSnapshot() {
    return ['#side .nav.active','#tabs .tab.active'].map(selector=>{
      const el=$(selector); return {selector,key:el?.dataset.key,rect:this.rect(el)};
    });
  }
  static navTransition(snapshots) {
    if(MotionEngine.reduced)return;
    for(const old of snapshots){
      const target=$(old.selector),rect=this.rect(target);
      if(!old.rect||!rect||!target||old.key===target.dataset.key)continue;
      const marker=document.createElement('div');
      marker.className='nav-motion-marker'; marker.setAttribute('aria-hidden','true');
      target.prepend(marker);target.classList.add('nav-moving');
      const animation=MotionEngine.animate(marker,[
        {transform:`translate(${old.rect.left-rect.left}px,${old.rect.top-rect.top}px) scale(${old.rect.width/rect.width},${old.rect.height/rect.height})`},
        {transform:'none'}
      ],MotionEngine.spring(360,34));
      const finish=()=>{marker.remove();target.classList.remove('nav-moving')};
      if(animation)animation.finished.then(finish,finish);else finish();
    }
  }
  static change(fn,back,origin,previous,next) {
    const navBefore=this.navSnapshot();
    const sectionChange = previous?.key === next?.key &&
      ['study', 'recording'].includes(next.key) && previous.arg !== next.arg;
    const previousSegment = sectionChange && this.rect($('.segment-flight') || $('.tool-segments [aria-current]'));
    const isPlayer=previous?.key==='player',toPlayer=next?.key==='player';
    const songTransition=previous?.key==='track'||next?.key==='track';
    const playerMorph=!songTransition&&isPlayer!==toPlayer&&!!S.current;
    const old=playerMorph?this.elements(isPlayer):{};
    const from=Object.fromEntries(Object.entries(old).map(([k,v])=>[k,this.snapshot(v,k)]));
    if(playerMorph&&toPlayer&&origin?.dataset.artId===S.id)from.cover=this.snapshot(origin,'cover');
    const trackPlayer = songTransition && (isPlayer||toPlayer);
    const cover=playerMorph?null:this.snapshot(trackPlayer?$('#page .shared'):(origin||(back?$('#page .shared'):null)),'collection');
    if(!back&&cover&&origin){const btn=origin.closest('button');this.collectionOrigin=btn?{act:btn.dataset.act,id:btn.dataset.id,key:btn.dataset.key,value:btn.dataset.value}:null;}
    this.clean();this.busy=true;
    try{fn()}finally{this.busy=false;}
    if(MotionEngine.reduced||document.hidden)return;
    this.navTransition(navBefore);
    if (sectionChange) {
      const segment = $('.tool-segments [aria-current]');
      const bounds = this.rect(segment);
      const offset = previousSegment && bounds ? previousSegment.left - bounds.left : 0;
      if (offset) {
        const marker = document.createElement('span');
        marker.className = 'segment-flight';
        marker.ariaHidden = 'true';
        segment.prepend(marker);
        segment.classList.add('segment-moving');
        const movement = MotionEngine.animate(marker, [
          {transform: 'translateX(' + offset + 'px) scaleX(' + previousSegment.width / bounds.width + ')'},
          {transform: 'none'}
        ], MotionEngine.spring());
        const finish = () => { marker.remove(); segment.classList.remove('segment-moving'); };
        if (movement) movement.finished.then(finish, finish); else finish();
      }
      MotionEngine.animate($('.tool-content'), [{opacity: .55}, {opacity: 1}], 160);
      return;
    }
    if(playerMorph){
      const targets=this.elements(toPlayer);
      // Only shared objects travel; avoid expanding an artificial background panel.
      for(const [k,d] of Object.entries(targets))this.morph(k,from[k],d,{art:k==='cover',duration:k==='cover'?420:380});
      const extra=toPlayer?$$('.player > select,.player .wave,.player .seek,.player .times,.player .controls > button:not([data-act=toggle]):not([data-act=prev]):not([data-act=skip]):not([data-key=queue]),.fullplayer .heading'):$$('#tabs,#bar');
      extra.filter(el=>!el.classList.contains('motion-slot')).forEach((el,i)=>MotionEngine.animate(el,[{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],Math.min(380,240+i*12)));
      return;
    }
    let dest=$('#page .shared');
    if(back&&cover&&!dest){const key=this.collectionOrigin;dest=$$('#page .card .art,#page .item .art,#page .row .art').find(el=>{const b=el.closest('button');return key&&b&&b.dataset.act===key.act&&b.dataset.id===key.id&&b.dataset.key===key.key&&b.dataset.value===key.value&&this.rect(el)});this.collectionOrigin=null;}
    if(cover&&dest&&(!songTransition||cover.el.dataset.artId===dest.dataset.artId))
      this.morph('collection',cover,dest,{art:true});
    if (SongGesture.direction && previous.key === 'track' && next.key === 'track') {
      const shift = 28 * SongGesture.direction;
      const timing = MotionEngine.spring(360, 34);
      MotionEngine.animate($('.song-cover'), [
        {opacity:.48,transform:'translateX(' + shift + 'px)'}, {opacity:1,transform:'none'}
      ], timing);
      MotionEngine.animate($('.song-copy'), [
        {opacity:.6,transform:'translateX(' + shift / 2 + 'px)'}, {opacity:1,transform:'none'}
      ], timing);
      return;
    }
    if(songTransition&&next.key==='track'){
      MotionEngine.animate($('.song-copy'),[{opacity:.55,transform:'translateY(5px)'},{opacity:1,transform:'none'}],220);
      MotionEngine.animate($('.song-panels'),[{opacity:.4,transform:'translateY(8px)'},{opacity:1,transform:'none'}],260);
      if(!cover)MotionEngine.animate($('.song-hero .art'),[{opacity:.55},{opacity:1}],220);
      return;
    }
    // Animate only entering sections rather than fading or moving the entire app.
    const sections=Array.from($('#page').children).filter(e=>!e.contains(dest)&&!e.matches('.motion-slot')&&!e.querySelector('.motion-slot')).slice(0,7);
    sections.forEach((el,i)=>MotionEngine.animate(el,[{opacity:.72,transform:`translateY(${back?-4:5}px)`},{opacity:1,transform:'none'}],Math.min(240,175+i*8)));
    
  }
  static layoutSnapshot(){
    if(this.busy||MotionEngine.reduced||document.hidden)return new Map();
    const map=new Map(), counts=new Map();
    for(const el of $$('#page .row[data-track],#page .card[data-act],#page .item[data-id],#page .player .art')){
      let raw=el.dataset.track||[el.dataset.act,el.dataset.id,el.dataset.key,el.dataset.value].join('|');
      if(el.matches('.player .art'))raw='player-cover|'+el.dataset.artId;
      let n=counts.get(raw)||0;counts.set(raw,n+1);let r=this.rect(el);if(r)map.set(raw+'|'+n,{el,rect:r});if(map.size>=24)break;
    }return map;
  }
  static layout(before,after){
    if(!before.size||this.busy||MotionEngine.reduced)return;
    for(const [key,b] of after){const a=before.get(key);if(!a||a.el===b.el)continue;const dx=a.rect.left-b.rect.left,dy=a.rect.top-b.rect.top;
      if(key.startsWith('player-cover|')&&Math.abs(a.rect.width-b.rect.width)>3) this.morph('mode-cover',{...a,radius:getComputedStyle(b.el).borderRadius},b.el,{art:true,duration:350});
      else if(Math.abs(dx)+Math.abs(dy)>2&&Math.abs(dx)+Math.abs(dy)<900)MotionEngine.animate(b.el,[{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],300);
    }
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

