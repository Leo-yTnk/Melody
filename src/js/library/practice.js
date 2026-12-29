'use strict';
function practiceItems(t){const layer=S.p.practiceLayer||'lyrics',offset=+t.offset||0;let lyrics=LyricsEngine.parse(t[layer]).filter(x=>x.s!=null);return [...lyrics.map((x,i)=>({id:layer+'|'+x.s+'|'+x.text,label:x.text,a:Math.max(0,x.s-offset),b:Math.min(t.duration,(lyrics.slice(i+1).find(n=>n.s>x.s)?.s??t.duration+offset)-offset)})),...(t.chapters||[]).map((c,i)=>({id:'chapter|'+c.name+'|'+c.time,label:c.name,a:c.time,b:t.chapters[i+1]?.time||t.duration}))].filter(x=>x.b>x.a)}
function practice() {
  const items = practiceItems(S.current);
  const index = clamp(S.practiceIndex || 0, 0, Math.max(0, items.length - 1));
  const line = items[index], log = S.current.practiceLog || [];
  const review = new Map(log.map(entry => [entry.item, entry]));
  const layer = segments('Camada da letra', 'practiceLayer', S.p.practiceLayer || 'lyrics', [
    ['lyrics', 'Original'], ['roman', 'Romanização'], ['translation', 'Tradução']
  ]);
  let exercise = empty('Nenhum trecho nesta camada', 'Sincronize a letra ou crie um capítulo para treinar.', 'lyrics') +
    '<div class="tools">' + B('Abrir letra', 'toolsection', 'lyrics', 'btn', attr('section', 'lyrics')) +
    B('Abrir capítulos', 'toolsection', 'clock', 'btn', attr('section', 'loop')) + '</div>';
  if (line) {
    const selection = '<select aria-label="Trecho" id="practiceitem">' +
      opts(items.map((l, i) => [i, fmt(l.a) + ' · ' + l.label.slice(0, 55)]), index) + '</select>';
    exercise = '<div class="group">' + setting('Trecho', selection) +
      prefSlider('Repetições', 'practiceCount', Number(S.p.practiceCount) || 3, 1, 8, 1) +
      setting('Velocidade', TimeStretchEngine.control()) + '</div>' +
      '<div class="practice-card"><h2 dir="auto">' + esc(S.reveal ? line.label : line.label.replace(/[^\s.,!?]/gu, '·')) +
      '</h2><div class="tools">' + B('Ouvir trecho', 'practiceplay', 'play', 'btn primary') +
      B(S.reveal ? 'Ocultar resposta' : 'Conferir resposta', 'practicereveal', 'lyrics') +
      B('Revisar depois', 'practicegrade', '', 'btn', 'data-grade="0"') +
      B('Dominei', 'practicegrade', 'check', 'btn', 'data-grade="1"') + '</div></div>';
  }
  const pending = items.map((x, i) => review.get(x.id)?.grade === 0
    ? B(x.label, 'practicereview', 'lyrics', 'item', attr('i', i)) : '').join('');
  const history = log.slice(-12).reverse().map(v =>
    setting(v.label, (v.grade ? 'Dominado' : 'Revisar') + ' · ' + new Date(v.at).toLocaleDateString())).join('');
  return layer + exercise + (pending ? sec('Para revisar') + '<div class="group">' + pending + '</div>' : '') +
    (history ? sec('Histórico do treino') + '<div class="group">' + history + '</div>' : '');
}
const chosenPractice=()=>practiceItems(S.current)[clamp(S.practiceIndex||0,0,practiceItems(S.current).length-1)];
Object.assign(actions,{practiceplay:()=>{let x=chosenPractice();LoopManager.use(x.a,x.b);S.practiceLoop={id:S.id,left:Number(S.p.practiceCount)||3,loop:S.loop};S.reveal=false;render()},practicereveal:()=>{S.reveal=!S.reveal;render()},practicereview:d=>{S.practiceIndex=+d.i;S.reveal=false;render()},practicegrade:async d=>{let t=S.current,l=chosenPractice();(t.practiceLog??=[]).push({at:Date.now(),label:l.label,item:l.id,grade:+d.grade});await saveT(t);render()}});
document.addEventListener('change',e=>{if(e.target.id==='practiceitem'){S.practiceIndex=+e.target.value;S.reveal=false;render()}});
