'use strict';
function processingStatus() {
  if (!AudioEngine.requested) return 'Efeitos, normalização e monitor pausados. Os ajustes de velocidade e tom ficam disponíveis.';
  if (document.hidden) return 'Efeitos pausados em segundo plano. A música continua.';
  if (!AudioEngine.active) return 'Toque em Reproduzir para iniciar o processamento.';
  return 'Processamento ativo';
}
function processingControl() {
  return '<div class="setting processing-control"><div><strong>Processamento de áudio</strong>' +
    '<small data-processing-status role="status">' + esc(processingStatus()) + '</small></div>' +
    switchControl('Processamento de áudio', 'data-processing', AudioEngine.requested) + '</div>';
}
function updateProcessingStatus() {
  const text = processingStatus();
  $$('[data-processing-status]').forEach(status => {
    status.textContent = S.p.lang === 'en' ? english[text] || text : text;
  });
  SmartMaster.updateUI();
}
function updateProcessingUI() {
  render();
  $$('[data-processing]').forEach(input => input.checked = AudioEngine.requested);
  updateProcessingStatus();
}
function outputMonitor(mode) {
  return AudioEngine.active ? visualCanvas(mode) :
    empty('Monitor pausado', 'Ative o processamento de áudio para visualizar o sinal.', 'vis');
}
const EQ_PRESETS = [
 ['flat','Plano',[0,0,0,0,0,0,0,0,0,0]],
 ['pop','Pop / K-pop',[2,3,1,-1,-1,1,2,2,1,1]],
 ['vocal','Clareza vocal',[-3,-2,-1,-1,1,2,3,2,0,-1]],
 ['ballad','Baladas',[0,1,1,-1,0,1,2,1,1,2]],
 ['bass','Graves reforçados',[5,5,3,1,0,0,-1,-1,0,0]],
 ['sub','Subgrave',[6,4,1,0,0,0,0,0,0,0]],
 ['treble','Brilho e detalhes',[-1,-1,0,0,0,0,1,2,3,3]],
 ['rock','Rock',[3,2,0,-1,-1,1,2,3,2,1]],
 ['electronic','Eletrônica',[4,3,1,-2,-1,0,1,2,3,2]],
 ['dance','Dance',[3,4,2,0,-1,0,1,2,2,1]],
 ['hiphop','Hip-hop / R&B',[4,4,2,-1,0,1,1,0,1,1]],
 ['jazz','Jazz',[2,1,0,1,1,0,1,2,2,1]],
 ['classical','Clássica',[2,1,0,0,0,0,0,1,2,2]],
 ['acoustic','Acústica',[1,2,1,0,0,1,2,2,1,1]],
 ['soft','Suave',[1,1,0,0,0,-1,-2,-2,-3,-3]],
 ['night','Escuta noturna',[-3,-2,-1,0,1,2,1,0,-2,-3]],
 ['speech','Voz falada',[-6,-4,-2,0,1,2,3,1,-2,-3]]
];
function eqValues(){return Array.from({length:10},(_,i)=>clamp(Number(fx.v.eq?.[i])||0,-12,12))}
function eqResponse(f, values=eqValues(), rate=fx.c?.sampleRate||48000){
 const w=2*Math.PI*Math.min(f,rate*.499)/rate, c=Math.cos(w), q=Math.sin(w), c2=Math.cos(2*w),q2=Math.sin(2*w);
 let db=0;
 for(let i=0;i<10;i++){
   const g=values[i]; if(!g)continue;
   const a=10**(g/40), w0=2*Math.PI*Math.min(fx.freq[i],rate*.49)/rate, alpha=Math.sin(w0)/2.2, b=-2*Math.cos(w0);
   const power=(x,y,z)=>(x+y*c+z*c2)**2+(y*q+z*q2)**2;
   db+=10*Math.log10(Math.max(1e-12,power(1+alpha*a,b,1-alpha*a)/power(1+alpha/a,b,1-alpha/a)));
 } return db;
}
function eqReserve(){if(!S.p.eqHeadroom)return 0;const vals=eqValues();let max=0;for(let i=0;i<180;i++)max=Math.max(max,eqResponse(20*1000**(i/179),vals));return max?max+.25:0;}
function presetSelection(){const v=eqValues();return EQ_PRESETS.find(p=>p[2].every((x,i)=>x===v[i]))?.[0]||'';}
function updatePresetSelection(){const el=$('#fxpreset');if(el){const id=presetSelection();el.value=id?'factory:'+id:'';}}
function eqGraph(){
 const x=f=>40+Math.log(f/20)/Math.log(1000)*552, y=d=>88-d*4;
 const lines=[-18,-12,-6,0,6,12,18].map(d=>`<path d="M40 ${y(d)}H592" stroke="var(--line)" ${d?'stroke-dasharray="3 4"':''}/><text x="32" y="${y(d)+3}" text-anchor="end">${d>0?'+':''}${d}</text>`).join('');
 const ticks=[20,50,100,200,500,1000,2000,5000,10000,20000].map(f=>`<path d="M${x(f)} 16V160" stroke="var(--line)" stroke-dasharray="2 5"/><text x="${x(f)}" y="177" text-anchor="middle">${f>=1000?f/1000+'k':f}</text>`).join('');
 return `<svg class="eq-graph" viewBox="0 0 615 185" role="img" aria-label="Resposta em frequência do equalizador em decibéis"><g fill="var(--muted)" font-size="10">${lines}${ticks}<text x="8" y="12">dB</text></g><path id="eqfill" fill="var(--signature)" opacity=".10"/><path id="eqcurve" fill="none" stroke="var(--signature)" stroke-width="2.7" stroke-linejoin="round"/><g id="eqdots" fill="var(--signature)" stroke="var(--inset)" stroke-width="1.5"></g></svg>`;
}
function studio() {
 const v=fx.v, current=presetSelection(), vals=eqValues();
 const effects=[['Ganho','gain',-18,12,.1,' dB'],['Balanço','pan',-1,1,.01,''],['Compressor · limiar','threshold',-60,0,1,' dB'],['Passa-alta','hp',10,4000,1,' Hz'],['Passa-baixa','lp',1000,22000,1,' Hz'],['Reverberação','reverb',0,1,.01,''],['Delay','delay',0,.8,.01,'']];
 const presets='<select id="fxpreset" aria-label="Predefinição do equalizador"><option value="">Personalizado</option><optgroup label="Predefinições de fábrica">'+opts(EQ_PRESETS.map(p=>['factory:'+p[0],p[1]]),'factory:'+current)+'</optgroup>'+(Object.keys(fx.presets).length?'<optgroup label="Meus presets">'+opts(Object.keys(fx.presets).map(n=>['user:'+n,n]))+'</optgroup>':'')+'</select>';
 return head('Estúdio de áudio')+'<p class="tagline">Equalização, dinâmica e acabamento sonoro.</p><div class="group">'+processingControl()+setting('Ouvir original · comparação A/B',switchControl('Ouvir original para comparar','data-bypass',v.bypass))+'</div>'+
 sec('Equalizador de 10 bandas',B('Zerar EQ','eqreset','history'))+'<section class="eq-panel"><div class="eq-preset-row"><div><b>Perfil sonoro</b><small>Predefinições editáveis</small></div>'+presets+'</div>'+eqGraph()+'<div class="eq-strip"><div class="eq-bands">'+fx.freq.map((f,i)=>'<div class="eq-band">'+range(f>=1000?f/1000+'k':String(f),'eq'+i,vals[i],-12,12,.5,' dB')+'<button class="eq-zero" data-act="eqzero" '+attr('i',i)+' aria-label="Zerar '+f+' Hz">0</button></div>').join('')+'</div></div><div class="eq-regions"><span>Graves</span><span>Médios</span><span>Agudos</span></div><div class="eq-meta"><span>Margem automática <strong id="eqreserve">0 dB</strong></span><span>Curva do EQ manual</span></div>'+setting('Compensar ganhos do EQ',togglePref('eqHeadroom','Compensar ganhos do EQ'))+'<div class="tools">'+B('Salvar preset','savepreset','save')+B('Perfis sonoros','profiles','studio')+'</div></section>'+
 sec('Masterização inteligente')+SmartMaster.panel()+sec('Efeitos avançados')+'<div class="fx">'+effects.map(([l,k,a,b,step,u])=>range(l,k,v[k],a,b,step,u)).join('')+'</div>'+sec('Monitor de saída')+outputMonitor('Espectro linear');
}
const visualModes = ['Espectro linear', 'Espectro circular', 'Forma de onda', 'Espectrograma', 'Partículas', 'Ondas abstratas', 'Estéreo', 'Campos cromáticos'],
  visualCanvas = m => '<canvas class="visual" ' + attr('mode', m) + ' aria-label="' + esc(m) + '"></canvas><meter class="meters" min="0" max="1" value="0" aria-label="Amplitude de saída"></meter>';
class VisualizerEngine {
  static draw() {
    if (document.hidden || !AudioEngine.active || !fx.an) return;
    let list = $$('.visual');
    if (!list.length) return;
    let now = performance.now(),
      pref = S.p;
    let interval = 1000 / (pref.vfps || 30);
    if (now - (this.last || 0) < interval) return;
    this.last = now;
    let a = fx.an;
    a.smoothingTimeConstant = +(pref.smoothing ?? .78);
    let f = this.freq ??= new Uint8Array(a.frequencyBinCount),
      t = this.time ??= new Uint8Array(a.fftSize);
    a.getByteFrequencyData(f);
    a.getByteTimeDomainData(t);
    let rms = Math.sqrt(t.reduce((s, v) => s + ((v - 128) / 128) ** 2, 0) / t.length);
    $$('.meters').forEach(el => el.value = rms);
    for (let c of list) {
      let rect = c.getBoundingClientRect();
      if (!rect.width || rect.bottom < 0 || rect.top > innerHeight) continue;
      let w = Math.round(rect.width),
        h = Math.round(rect.height);
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      let x = c.getContext('2d'),
        mode = c.dataset.mode,
        color = pref.vcolor || '#39847a',
        gain = +(pref.intensity ?? 1) * +(pref.sensitivity ?? 1),
        speed = +(pref.vspeed ?? 1),
        amp = i => Math.min(1, f[Math.floor((i / 96) ** 1.8 * (f.length - 1))] / 255 * gain);
      x.globalAlpha = 1;
      if (mode !== 'Espectrograma') x.clearRect(0, 0, w, h);
      x.fillStyle = x.strokeStyle = color;
      x.globalAlpha = +(pref.brightness ?? .85);
      x.lineWidth = 2;
      if (mode === 'Espectrograma') {
        let dx = Math.max(1, Math.round(speed * 2));
        x.drawImage(c, -dx, 0);
        for (let i = 0; i < 96; i++) {
          x.globalAlpha = 1;
          x.fillStyle = 'hsl(173 32% ' + (12 + amp(i) * 68) + '%)';
          x.fillRect(w - dx, h - (i + 1) * h / 96, dx, h / 96 + 1);
        }
      } else if (mode === 'Estéreo') {
        fx.stereo.forEach((n, i) => {
          n.getByteTimeDomainData(t);
          let v = Math.sqrt(t.reduce((s, k) => s + ((k - 128) / 128) ** 2, 0) / t.length);
          x.fillRect(w * .12, h * (.34 + i * .29), w * .76 * Math.min(1, v * 3 * gain), h * .11);
          x.fillText(i ? 'R' : 'L', w * .05, h * (.4 + i * .29));
        });
      } else if (mode === 'Forma de onda' || mode === 'Ondas abstratas') {
        let lines = mode === 'Forma de onda' ? 1 : 5;
        for (let j = 0; j < lines; j++) {
          x.beginPath();
          for (let i = 0; i < w; i += 2) {
            let k = (Math.floor(i / w * t.length / (lines > 1 ? 3 : 1)) + j * 32) % t.length,
              y = h / 2 + (t[k] - 128) / 128 * h * .45 * gain + (j - (lines - 1) / 2) * h * .09;
            i ? x.lineTo(i, y) : x.moveTo(i, y);
          }
          x.stroke();
        }
      } else for (let i = 0; i < 96; i++) {
        let b = amp(i),
          ang = i * Math.PI / 48,
          r = Math.min(w, h) * .18;
        if (mode === 'Espectro linear') x.fillRect(i * w / 96, h * (1 - b * .93) - 1, Math.max(1, w / 96 - 2), h * b * .93 + 1);else if (mode === 'Espectro circular') {
          x.beginPath();
          x.moveTo(w / 2 + Math.cos(ang) * r, h / 2 + Math.sin(ang) * r);
          x.lineTo(w / 2 + Math.cos(ang) * (r + b * r * 1.5), h / 2 + Math.sin(ang) * (r + b * r * 1.5));
          x.stroke();
        } else if (mode === 'Partículas') {
          let ph = ang + now * .00005 * speed,
            rad = r * (.3 + i % 9 / 5 + b);
          x.beginPath();
          x.arc(w / 2 + Math.cos(ph) * rad, h / 2 + Math.sin(ph) * rad, 1 + b * 4, 0, 7);
          x.fill();
        } else {
          x.globalAlpha = (.05 + b * .85) * (pref.brightness ?? .85);
          x.fillRect(i % 12 * w / 12, Math.floor(i / 12) * h / 8, w / 12 + 1, h / 8 + 1);
        }
      }
    }
  }
}
function visualPage() {
  return head('Visualizador', AudioEngine.active ? B('Tela cheia', 'fullscreen', 'space') : '') +
    '<div class="group">' + processingControl() + setting('Modo do visualizador', sel('vmode', S.p.vmode || visualModes[0], visualModes)) +
    '</div>' + outputMonitor(S.p.vmode || visualModes[0]) + sec('Aparência') + '<div class="fx">' + [['Intensidade', 'intensity', 1, .1, 2], ['Sensibilidade', 'sensitivity', 1, .1, 2], ['Velocidade', 'vspeed', 1, .25, 3], ['Brilho', 'brightness', .85, .1, 1], ['Suavização', 'smoothing', .78, 0, .99]].map(([l, k, d, a, b]) => range(l, k, S.p[k] ?? d, a, b, .01)).join('') + '</div>' + setting('Cor', '<input type="color" data-pref="vcolor" value="' + esc(S.p.vcolor || '#39847a') + '">') + setting('Quadros por segundo', segments('Quadros por segundo', 'vfps', S.p.vfps || 30, [15, 30, 60]));
}
