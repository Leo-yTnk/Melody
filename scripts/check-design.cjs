const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const noop = () => {};
const node = new Proxy({}, {get: (_, k) => k === 'style' || k === 'classList' ? node : k === 'paused' ? true : k === 'dataset' ? {} : noop, set: () => true});
const document = {querySelector: () => node, querySelectorAll: () => [], addEventListener: noop, documentElement: node, body: node};
const context = vm.createContext({document, window:{addEventListener:noop},self:{origin:'http://localhost'},location:{protocol:'http:'},console,Audio:class{addEventListener(){}},matchMedia:()=>({addEventListener:noop}),localStorage:{getItem:()=>null,setItem:noop},setInterval:noop,setTimeout:noop,clearTimeout:noop,structuredClone,URL,TextDecoder,TextEncoder,crypto:require('node:crypto').webcrypto,navigator:{},performance});
const root = path.resolve(__dirname,'..');
const scripts = [...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script defer src="\.\/([^"]+)"/g)].map(m=>m[1].split('?')[0]);
assert.equal(scripts.at(-1),'src/js/main.js');
for(const ref of scripts.slice(0,-1)) vm.runInContext(fs.readFileSync(path.join(root,ref),'utf8'),context,{filename:ref});
assert.equal(vm.runInContext('typeof init',context),'function');
assert.equal(vm.runInContext("LyricsEngine.active(LyricsEngine.parse('[00:01.25]A\\n[00:02.50]B'), 2.6)",context),1);
assert.equal(vm.runInContext('eqValues().length',context),10);
console.log('OK: scripts carregados em ordem em ambiente simulado; inicialização disponível, letras e EQ verificados.');

assert.ok(vm.runInContext("home().includes('Sua biblioteca começa aqui') && !home().includes('collection-summary')",context));
vm.runInContext("S.setTracks([{id:'test',name:'test.wav',title:'Faixa de teste',artist:'Artista',album:'Álbum de teste',duration:60,added:1,size:100,mime:'audio/wav',format:'WAV'}])",context);
assert.ok(vm.runInContext("home().includes('Faixa de teste') && home().includes('resume-line') && library().includes('library-toolbar')",context));
assert.ok(vm.runInContext("library().includes('library-views') && library().includes('data-lib=\"group\"') && library().includes('library-display')",context));
assert.ok(vm.runInContext("settings().includes('setting-glyph') && explore().includes('tool-list')",context));
assert.equal(vm.runInContext("navSection({key:'studio',parent:'home'})",context),'explore');
assert.equal(vm.runInContext("navSection({key:'list',parent:'home'})",context),'playlist');
assert.equal(vm.runInContext("mainNav.length",context),4);
vm.runInContext("S.id='test'",context);
assert.ok(vm.runInContext("player().includes('player-cover') && player().includes('player-body') && player().includes('player-options')",context));
console.log('OK: início vazio e preenchido, navegação, biblioteca, ferramentas, player e ajustes renderizados.');

assert.ok(vm.runInContext("home().includes('quick-grid') && home().includes('quick-tile') && explore().includes('tool-grid') && explore().includes('tool-group')",context));
assert.ok(vm.runInContext("typeof TransitionManager.layoutSnapshot === 'undefined' && TransitionManager.duration <= 260",context));
const styles=fs.readFileSync(path.join(root,'src/styles/layout.css'),'utf8');
assert.match(styles,/\.track-list,\.flat-list,\.group:has\(>\.row\) \{ background:var\(--inset\)/);
assert.match(styles,/\.shell\.motion-fold \{ transition:none; \}/);
const nav=fs.readFileSync(path.join(root,'src/js/ui/navigation.js'),'utf8');
assert.ok(!nav.includes('replaceWith(') && !nav.includes('layoutSnapshot()'));
assert.match(nav,/dest\.classList\.add\('art-in-flight'\)/);
assert.match(nav,/dest\.classList\.remove\('art-in-flight'\)/);
// Exercise the artwork proxy without replacing a live DOM control.
const fakeImage={getAttribute:()=> 'same-art',cloneNode:()=>({removeAttribute:noop})};
const artNode=(left,size)=> {
  const classes=new Set(['art']);
  return {isConnected:true,dataset:{artId:'test'},classList:{contains:x=>classes.has(x),add:x=>classes.add(x),remove:x=>classes.delete(x)},
    getBoundingClientRect:()=>({left,top:20,width:size,height:size,right:left+size,bottom:20+size}),
    querySelector:()=>fakeImage,firstElementChild:fakeImage,animate:noop};
};
const origin=artNode(10,44),destination=artNode(120,200);
let played,removed=false;
context.innerWidth=1000;context.innerHeight=800;
context.getComputedStyle=()=>({borderRadius:'12px',backgroundColor:'#fff',color:'#000'});
context.document.createElement=()=>({style:{},setAttribute:noop,append:noop,remove:()=>{removed=true},
  animate:(frames,timing)=>{played={frames,timing};return {cancel:noop,finished:new Promise(()=>{})}}});
context.origin=origin;context.destination=destination;
assert.equal(vm.runInContext("TransitionManager.morph('cover',TransitionManager.snapshot(origin),destination)",context),true);
assert.equal(played.timing.duration,250);
assert.ok(played.frames.every(f=>Object.keys(f).join()==='transform'));
assert.ok(destination.classList.contains('art-in-flight'));
vm.runInContext('TransitionManager.clean()',context);
assert.ok(removed && !destination.classList.contains('art-in-flight'));
vm.runInContext('S.p.reduce=true',context);
assert.equal(vm.runInContext("TransitionManager.morph('cover',TransitionManager.snapshot(origin),destination)",context),false);
console.log('OK: cards por função, capa com transform exclusivo, limpeza e movimento reduzido; sem varredura de layout em renderizações comuns.');
