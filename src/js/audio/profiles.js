'use strict';
class SoundProfiles {
 static keys(t){return [['track',t.id],['version',t.versionLabel&&t.family?t.family+'|'+t.versionLabel:null],['playlist',S.playlistOrigin],['album',t.album?JSON.stringify([t.albumArtist||t.artist,t.album]):null],['artist',t.artist],['global','all']].filter(x=>x[1]).map(([k,v])=>[k,k+'|'+v])}
 static async apply(t){if(!S.p.autoProfiles||!S.profiles)return;let match=this.keys(t).find(([,k])=>Object.hasOwn(S.profiles,k));if(match){Object.assign(fx.v,structuredClone(S.profiles[match[1]]));fx.apply();S.activeProfile=match[0]}else{Object.assign(fx.v,S.baseSound||{});fx.apply();S.activeProfile=null}}
 static edit(){let t=S.current;if(!t)return toast('Escolha uma faixa.');modal('Perfis sonoros','<p class="help">Prioridade: faixa, versão, playlist, álbum, artista e biblioteca. Selecione onde aplicar o ajuste atual do estúdio.</p>'+this.keys(t).map(([k,v])=>B(({track:'Faixa',version:'Versão',playlist:'Playlist',album:'Álbum',artist:'Artista',global:'Biblioteca'})[k],'saveprofile','studio','item',attr('value',v))).join('')+setting('Aplicação automática',togglePref('autoProfiles')))}
}
actions.profiles=()=>SoundProfiles.edit();actions.saveprofile=async d=>{S.profiles??={};S.profiles[d.value]=structuredClone(fx.v);await db.save('profiles110',S.profiles);S.pref('autoProfiles',true);await SoundProfiles.apply(S.current);refresh()};

