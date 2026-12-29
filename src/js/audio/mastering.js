'use strict';
/* Local, non-destructive analysis: no network, no changes to the source audio. */
class SmartMaster {
 static cache=new WeakMap(); static failures=new WeakMap(); static job=null;
 static modes={natural:{name:'Natural',target:-20,ratio:1.35,tone:0},balanced:{name:'Equilibrado',target:-17,ratio:1.8,tone:0},vocal:{name:'Clareza vocal',target:-18,ratio:1.65,tone:1},impact:{name:'Impacto',target:-15,ratio:2.25,tone:-1}};
 static db(x){return 20*Math.log10(Math.max(1e-9,x))}
 static get mode(){return this.modes[S.p.masterMode]||this.modes.balanced}
 static get amount(){return clamp(Number(S.p.masterAmount)||0,0,100)/100}
 static get metrics(){return S.current?this.cache.get(S.current):null}
 static panel(){return `<section class="master-panel"><div class="master-top"><div><span class="master-tag">Melody · Adaptive audio</span><h3>Acabamento adaptativo</h3></div><div class="setting">${togglePref('masterEnabled','Ativar masterização inteligente')}</div></div><p class="help">Analisa a faixa localmente, ajusta o equilíbrio tonal, a dinâmica e o nível de saída. O arquivo original permanece intacto.</p><div class="master-status" id="master-status" role="status">${esc(this.status())}</div><div class="master-metrics"><div><small>RMS ativo</small><strong id="master-rms">—</strong></div><div><small>Pico amostral</small><strong id="master-peak">—</strong></div><div><small>Fator de crista</small><strong id="master-crest">—</strong></div></div>${setting('Estilo de masterização',sel('masterMode',S.p.masterMode,Object.entries(this.modes).map(([k,m])=>[k,m.name])))}<div class="setting slider-setting">${range('Intensidade','masterAmount',Math.round(this.amount*100),0,100,5,'%')}</div><div class="eq-meta"><span>Correção tonal <strong id="master-tone">—</strong></span><span>Ganho <strong id="master-gain">—</strong></span></div><div class="eq-meta"><span>Compressão <strong id="master-comp">—</strong></span><span>Teto amostral <strong>≈ −1 dBFS</strong></span></div><div class="tools">${B('Analisar faixa','masteranalyse','vis')}</div><p class="help">RMS estimado, não LUFS. A proteção de pico é amostral, não true peak. O controle de nível inteligente substitui a normalização comum enquanto ativado. Efeitos pausam em segundo plano, conforme a reprodução do Melody.</p></section>`}
 static status(){const t=S.current;if(!t)return 'Escolha uma faixa da biblioteca para analisar.';if(this.job?.track===t)return 'Analisando áudio localmente…';if(this.failures.has(t))return this.failures.get(t);if(this.metrics){if(this.metrics.silent)return 'Faixa silenciosa: sem reforço automático.';if(!S.p.masterEnabled)return 'Análise pronta. Ative a masterização para ouvir.';if(fx.v.bypass)return 'Comparação A/B: ouvindo o original.';if(!AudioEngine.requested)return 'Ative o processamento para ouvir a masterização.';if(!AudioEngine.active)return 'Análise pronta. Reproduza com processamento ativo.';if(!this.amount)return 'Intensidade zero: sem masterização.';return 'Masterização adaptativa ativa · '+this.mode.name;}return S.p.masterEnabled?'Aguardando análise desta faixa.':'Desativada · analise uma faixa para começar.';}
 static settings(){const m=this.metrics, p=this.mode, amount=this.amount;if(!m||m.silent||!amount)return {tone:[0,0,0],gain:0,ratio:1,threshold:0};
 const t=m.bands, mid=t[1];
 const tilt=[clamp((-1-(t[0]-mid))*.32,-2.5,2.5),clamp(((t[0]+t[2])/2-mid+3)*.18,-1.5,1.5),clamp((-6-(t[2]-mid))*.30,-2.5,2.5)];
 if(p.tone===1){tilt[0]-=.6;tilt[1]+=1.0;tilt[2]+=.4;}if(p.tone===-1){tilt[0]+=.8;tilt[2]+=.5;}
 const tone=tilt.map(x=>clamp(x,-3,3)*amount);
 const dyn=clamp((m.crest-8)/10,0,1);const ratio=1+(p.ratio-1)*dyn*amount;
 const threshold=clamp(m.rms+5,-30,-8);
 // Compensate for manual preamp reserve and output gain, without excessive boosts.
 const gain=clamp(p.target-m.rms+eqReserve()-Number(fx.v.gain||0),-10,8)*amount;
 return {tone,gain,ratio,threshold};}
 static apply(set){if(!fx.masterDry)return;const cfg=this.settings(),active=!!(S.p.masterEnabled&&this.metrics&&!this.metrics.silent&&this.amount);
 set(fx.masterDry.gain,active?0:1);set(fx.masterWet.gain,active?1:0);
 fx.masterFilters.forEach((n,i)=>set(n.gain,cfg.tone[i]));set(fx.masterComp.threshold,cfg.threshold);set(fx.masterComp.ratio,cfg.ratio);set(fx.masterComp.knee,12);set(fx.masterComp.attack,.018);set(fx.masterComp.release,.18);set(fx.masterGain.gain,10**(cfg.gain/20));
 if(S.p.masterEnabled)this.ensure();}
 static updateUI(){const set=(id,v)=>{const el=document.getElementById(id);if(el&&el.textContent!==v)el.textContent=v};const m=this.metrics,c=this.settings(),signed=n=>(n>=0?'+':'')+n.toFixed(1)+' dB';set('master-status',this.status());set('master-rms',m?m.rms.toFixed(1)+' dBFS':'—');set('master-peak',m?m.peak.toFixed(1)+' dBFS':'—');set('master-crest',m?m.crest.toFixed(1)+' dB':'—');set('master-tone',m?c.tone.map(signed).join(' / '):'—');set('master-gain',m?signed(c.gain):'—');set('master-comp',m?c.ratio.toFixed(2)+':1':'—');}
 static ensure(force=false){const t=S.current,f=PlaybackManager.file;if(!t||!f||(!force&&!S.p.masterEnabled))return;if(force){this.cache.delete(t);this.failures.delete(t);}if(this.cache.has(t)||this.failures.has(t)||this.job)return;const job=this.job={track:t,file:f};this.updateUI();void this.analyse(t,f).then(m=>{if(m&&S.track(t.id)===t)this.cache.set(t,m)}).catch(e=>{if(S.track(t.id)===t)this.failures.set(t,e.message||'Não foi possível analisar a faixa.')}).finally(()=>{if(this.job===job)this.job=null;fx.apply();this.updateUI();if(S.current!==t&&S.p.masterEnabled)this.ensure();});}
 static async analyse(t,file){
   const Context=window.OfflineAudioContext||window.webkitOfflineAudioContext;
   if(!Context)throw Error('Análise de áudio indisponível neste navegador.');
   if(file.size>100*1048576||t.duration>1200)throw Error('Faixa muito longa para análise local (limite: 100 MB ou 20 minutos).');
   const ctx=new Context(1,1,32000),buffer=await ctx.decodeAudioData(await file.arrayBuffer());
   if(S.current!==t)return null;
   const sr=buffer.sampleRate,n=buffer.length,channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
   if(n>sr*1200)throw Error('Faixa muito longa para análise local (20 minutos).');
   // Active 400 ms block RMS (relative gate). Peaks are sampled at decoded rate.
   const block=Math.round(sr*.4),powers=[];let peak=0;
   for(let start=0;start<n;start+=block){if(S.current!==t)return null;let sum=0,count=0;const end=Math.min(n,start+block);for(const ch of channels)for(let i=start;i<end;i++){const x=ch[i];peak=Math.max(peak,Math.abs(x));sum+=x*x;count++;}powers.push(sum/Math.max(1,count));if(powers.length%24===0)await pauseFrame();}
   const nonSilent=powers.filter(p=>p>1e-7),mean=nonSilent.reduce((a,b)=>a+b,0)/Math.max(1,nonSilent.length),active=nonSilent.filter(p=>p>=mean*.1),rms=Math.sqrt(active.reduce((a,b)=>a+b,0)/Math.max(1,active.length));
   // Hann-window FFT of up to 72 evenly spaced excerpts, separately per channel.
   const bands=[0,0,0],N=2048,windows=Math.min(72,Math.max(1,Math.floor(n/N))),win=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(N-1)));
   for(let w=0;w<windows;w++){if(S.current!==t)return null;const start=Math.max(0,Math.floor((n-N)*(w+.5)/windows));for(const ch of channels){let re=Float64Array.from(win,(h,i)=>h*(ch[start+i]||0)),im=new Float64Array(N);this.fft(re,im);for(let i=1;i<N/2;i++){const f=i*sr/N;if(f<45||f>14000)continue;bands[f<250?0:f<4000?1:2]+=re[i]**2+im[i]**2;}}if(w%12===0)await pauseFrame();}
   const total=bands.reduce((a,b)=>a+b,0)||1;return {rms:this.db(rms),peak:this.db(peak),crest:clamp(this.db(peak)-this.db(rms),0,60),bands:bands.map(e=>10*Math.log10(Math.max(1e-8,e/total))),silent:rms<.00032};
 }
 static fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j)[re[i],re[j]]=[re[j],re[i]];}for(let len=2;len<=n;len*=2){const a=-2*Math.PI/len,cr=Math.cos(a),ci=Math.sin(a);for(let i=0;i<n;i+=len){let wr=1,wi=0;for(let j=0;j<len/2;j++){const u=i+j,v=u+len/2,r=re[v]*wr-im[v]*wi,m=re[v]*wi+im[v]*wr;re[v]=re[u]-r;im[v]=im[u]-m;re[u]+=r;im[u]+=m;const x=wr*cr-wi*ci;wi=wr*ci+wi*cr;wr=x;}}}}
}
Object.assign(actions,{
 eqreset:async()=>{fx.v.eq=Array(10).fill(0);S.baseSound=structuredClone(fx.v);fx.apply();await db.save('fx',fx.v);render();},
 eqzero:async d=>{const i=Number(d.i);if(i<0||i>=10)return;fx.v.eq=eqValues();fx.v.eq[i]=0;if(!S.activeProfile)S.baseSound=structuredClone(fx.v);fx.apply();await db.save('fx',fx.v);render();},
 masteranalyse:()=>{if(!S.current)return toast('Escolha uma faixa da biblioteca.');if(SmartMaster.job)return toast('Uma análise já está em andamento.');SmartMaster.ensure(true);}
});
