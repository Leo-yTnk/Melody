'use strict';
function drawEQ(){
 const el=$('#eqcurve');if(!el)return; const vals=eqValues(), x=f=>40+Math.log(f/20)/Math.log(1000)*552, y=d=>88-clamp(d,-18,18)*4;
 const points=Array.from({length:180},(_,i)=>{const f=20*1000**(i/179);return x(f).toFixed(2)+' '+y(eqResponse(f,vals)).toFixed(2)});
 el.setAttribute('d','M'+points.join('L'));$('#eqfill')?.setAttribute('d','M40 88L'+points.join('L')+'L592 88Z');
 if($('#eqdots'))$('#eqdots').innerHTML=fx.freq.map(f=>`<circle cx="${x(f)}" cy="${y(eqResponse(f,vals))}" r="3.7"/>`).join('');
 if($('#eqreserve'))$('#eqreserve').textContent='−'+eqReserve().toFixed(1)+' dB';
}
window.addEventListener('beforeunload',e=>{if(db.temporary&&S.tracks.length){e.preventDefault();e.returnValue=''}});
