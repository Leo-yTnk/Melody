import { readFileSync, existsSync } from 'node:fs';
import { Script } from 'node:vm';
import { strict as assert } from 'node:assert';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const refs = [...html.matchAll(/(?:src|href)="(\.\/src\/[^"]+)"/g)].map(x=>x[1]);
assert(refs.length > 20);
assert.equal(new Set(refs).size, refs.length);
for (const ref of refs) {
  const url = new URL('../'+ref.split('?')[0], import.meta.url);
  assert(existsSync(url), 'Arquivo ausente: '+ref);
  if (ref.split('?')[0].endsWith('.js')) new Script(readFileSync(url,'utf8'), {filename:ref});
}
assert(html.includes("connect-src 'none'"));
assert(!/<script(?:\s[^>]*)?>\s*[^<\s]/.test(html), 'Script inline inesperado');
console.log('OK: '+refs.length+' referências locais; sintaxe JavaScript e CSP verificadas.');

