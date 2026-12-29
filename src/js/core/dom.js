'use strict';
const $ = s => document.querySelector(s),
  $$ = s => Array.from(document.querySelectorAll(s)),
  esc = s => String(s ?? '').replace(/[&<>"']/g, k => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[k]),
  uid = () => crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2),
  clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  fmt = t => Number.isFinite(+t) ? Math.floor(Math.max(0, t) / 60) + ':' + String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0') : '—',
  norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(),
  money = n => (n / 1048576).toLocaleString('pt-BR', {
    maximumFractionDigits: 1
  }) + ' MB',
  pauseFrame = () => new Promise(r => setTimeout(r, 0));
