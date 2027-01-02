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

