'use strict';
const nativeAudio = $('#audio'), spareAudio = new Audio(), effectsAudio = new Audio();
const mediaElements = [nativeAudio, spareAudio, effectsAudio];
let audio = nativeAudio;
for (const element of mediaElements) element.preload = 'auto';
nativeAudio.after(spareAudio, effectsAudio);
const onAudio = (type, handler) => mediaElements.forEach(element => {
  element.addEventListener(type, event => { if (element === audio) handler(event); });
});
