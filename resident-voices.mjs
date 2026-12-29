// Short wordless samples, independent of the dialogue text.
export const juvenilePitch=scale=>Math.max(.46,Math.min(1.48,.90*Math.pow(Math.max(.1,scale),-.38)));
export const voiceFile=(sex,revived,rng=Math.random)=>{
 if(!['male','female'].includes(sex))return null;
 return sex+'_'+(revived?'cheerful':'tired')+'_'+String(Math.min(3,1+Math.floor(Math.max(0,rng())*3))).padStart(2,'0')+'.wav';
};
export const guidebookVoiceFile=(rng=Math.random)=>'guidebook-0'+Math.min(5,1+Math.floor(Math.max(0,rng())*5))+'.wav';
const boyCounts=Object.freeze({happy:3,cry:3,sorry:2});
export function boyVoiceFile(kind,rng=Math.random){const count=boyCounts[kind];return count?'boy-'+kind+'-0'+Math.min(count,1+Math.floor(Math.max(0,rng())*count))+'.wav':null;}
const boyFiles=Object.entries(boyCounts).flatMap(([kind,count])=>Array.from({length:count},(_,i)=>'boy-'+kind+'-0'+(i+1)+'.wav'));
const bookFiles=Array.from({length:5},(_,i)=>'guidebook-0'+(i+1)+'.wav');
const files=['male','female'].flatMap(s=>['tired','cheerful'].flatMap(e=>[1,2,3].map(i=>s+'_'+e+'_0'+i+'.wav')));
function safeStorage(){try{return globalThis.localStorage??null;}catch{return null;}}
export function makeResidentVoices({rng=Math.random,report=()=>{},reportFootfall=()=>{},reportCrack=()=>{},reportMischief=()=>{},Audio=globalThis.AudioContext||globalThis.webkitAudioContext,load=globalThis.fetch?.bind(globalThis),storage=safeStorage()}={}){
 let ctx,out,current,pendingFile=null,crackBuffer=null,sequence=0,muted=false,footfallSource=null,impactSerial=0,footfallMuted=false,effectSerial=0;const effects=new Set(),delighted=new Set();let delightSerial=0;
 const raw=new Map(),buffers=new Map();
 try{muted=storage?.getItem('backlands-voices-muted')==='yes';footfallMuted=storage?.getItem('backlands-footfall-muted')==='yes';}catch{}
 // preload all 12 short samples, but no sound until the player talks.
 function prepare(file){
  if(!raw.has(file))raw.set(file,Promise.resolve().then(()=>load('./voices/'+file)).then(r=>{if(!r.ok)throw Error('audio '+r.status);return r.arrayBuffer();}).catch(()=>{raw.delete(file);return null;}));
  return raw.get(file);
 }
 function preload(){if(load)for(const f of [...files,...bookFiles,...boyFiles,'guidebook-distress.wav','juvenile-01.wav','juvenile-02.wav','juvenile-03.wav','juvenile-delight.wav','footfall-reverb.wav','wall-crack.wav','mischief-roll.wav','mischief-impact.wav'])prepare(f);}
 function unlock(force=false){
  if(!Audio||(muted&&footfallMuted&&!force))return;
  try{
   if(!ctx){ctx=new Audio();out=ctx.createGain();out.gain.value=.78;out.connect(ctx.destination);}
   if(!footfallMuted&&load)decode('footfall-reverb.wav');
   if(load&&!crackBuffer)decode('wall-crack.wav').then(b=>{if(b)crackBuffer=b;});
   if(load){decode('juvenile-delight.wav');decode('guidebook-distress.wav');decode('mischief-roll.wav');decode('mischief-impact.wav');for(const file of boyFiles)decode(file);}
   if(ctx.state!=='running')return ctx.resume().catch(()=>{});
  }catch{}
 }
 function decode(f){
  if(!buffers.has(f)){
   let p=prepare(f).then(v=>v?ctx.decodeAudioData(v.slice(0)):null).catch(()=>null);
   buffers.set(f,p);p.then(v=>{if(!v)buffers.delete(f);});
  }
  return buffers.get(f);
 }
 function stop(){
  sequence++;pendingFile=null;
  if(current){try{current.stop();current.disconnect();}catch{}current=null;}
  report(null);
 }
 function play(sex,revived){
  return playFile(voiceFile(sex,revived,rng));
 }
 function boy(kind){return playFile(boyVoiceFile(kind,rng));}
 function juvenile(index,scale=1){return playFile('juvenile-0'+(index+1)+'.wav',juvenilePitch(scale));}
 // Delight is a short independent vocal effect, never interrupts dialogue.
 function stopJuvenileDelight(){delightSerial++;for(const src of delighted){try{src.stop();src.disconnect();}catch{}}delighted.clear();}
 function juvenileDelight(scale=1){
  if(muted||!load)return;
  const resume=unlock();if(!ctx)return;
  const serial=delightSerial,stamp=performance.now();
  Promise.all([decode('juvenile-delight.wav'),resume]).then(([buffer])=>{
   if(!buffer||muted||serial!==delightSerial||ctx.state!=='running'||performance.now()-stamp>800||delighted.size>=4)return;
   const src=ctx.createBufferSource(),gain=ctx.createGain(),n=delighted.size;
   src.buffer=buffer;if(src.playbackRate)src.playbackRate.value=juvenilePitch(scale);
   gain.gain.value=.62/(1+n*.45);src.connect(gain);gain.connect(out);delighted.add(src);
   src.onended=()=>{try{src.disconnect();gain.disconnect();}catch{}delighted.delete(src);};
   src.start(ctx.currentTime+n*.085);
  }).catch(()=>{});
 }
 function guidebook(){return playFile(guidebookVoiceFile(rng));}
 function guidebookDistress(){return playFile('guidebook-distress.wav');}
 function stopGuidebook(){if(pendingFile?.startsWith('guidebook-'))stop();}
 function playFile(f,rate=1){
  stop();if(muted||!load||!f)return null;
  let resume=unlock();if(!ctx)return f;
  pendingFile=f;let n=sequence;
  Promise.all([decode(f),resume]).then(([buffer])=>{
   if(n!==sequence||!buffer||muted||ctx.state!=='running')return;
   const src=ctx.createBufferSource();src.buffer=buffer;if(src.playbackRate)src.playbackRate.value=rate;src.connect(out);current=src;
   src.onended=()=>{try{src.disconnect();}catch{}if(current===src){current=null;pendingFile=null;report(null);}};
   src.start();report(f);
  }).catch(()=>{});
  return f;
 }
 function stopFootfall(){
  impactSerial++;
  if(footfallSource){try{footfallSource.stop();footfallSource.disconnect();}catch{}footfallSource=null;}
 }
 function footfall(){
  stopFootfall();if(footfallMuted||!load)return;
  const resume=unlock();if(!ctx)return;
  const serial=impactSerial,stamp=performance.now();
  Promise.all([decode('footfall-reverb.wav'),resume]).then(([buffer])=>{
   if(!buffer||footfallMuted||serial!==impactSerial||ctx.state!=='running'||performance.now()-stamp>1300)return;
   const src=ctx.createBufferSource();src.buffer=buffer;src.connect(out);footfallSource=src;
   src.onended=()=>{try{src.disconnect();}catch{}if(footfallSource===src)footfallSource=null;};
   src.start();reportFootfall();
  }).catch(()=>{});
 }
 function crack(){
  if(!load||muted&&footfallMuted)return;
  const resume=unlock();if(!ctx)return;
  const stamp=performance.now();
  function start(buffer){
   if(!buffer||ctx.state!=='running'||performance.now()-stamp>900)return;
   const src=ctx.createBufferSource(),gain=ctx.createGain();
   gain.gain.value=.65;src.buffer=buffer;src.connect(gain);gain.connect(out);
   src.onended=()=>{try{src.disconnect();gain.disconnect();}catch{}};
   src.start();reportCrack();
  }
  if(crackBuffer&&ctx.state==='running'){try{start(crackBuffer);}catch{}return;}
  Promise.all([decode('wall-crack.wav'),resume]).then(([buffer])=>start(buffer)).catch(()=>{});
 }
 function stopMischief(){effectSerial++;for(const src of effects){try{src.stop();src.disconnect();}catch{}}effects.clear();}
 function mischief(kind){
  if(!['roll','impact'].includes(kind)||!load||muted&&footfallMuted)return;
  const resume=unlock();if(!ctx)return;
  const serial=effectSerial,stamp=performance.now(),file='mischief-'+kind+'.wav';
  Promise.all([decode(file),resume]).then(([buffer])=>{
   if(!buffer||serial!==effectSerial||ctx.state!=='running'||(muted&&footfallMuted)||performance.now()-stamp>650)return;
   const src=ctx.createBufferSource(),gain=ctx.createGain();gain.gain.value=kind==='impact'?.82:.69;
   src.buffer=buffer;src.connect(gain);gain.connect(out);effects.add(src);
   src.onended=()=>{try{src.disconnect();gain.disconnect();}catch{}effects.delete(src);};
   src.start();reportMischief(kind);
  }).catch(()=>{});
 }
 function toggleFootfall(){footfallMuted=!footfallMuted;if(footfallMuted)stopFootfall();else unlock();try{storage?.setItem('backlands-footfall-muted',footfallMuted?'yes':'no');}catch{}return footfallMuted;}
 function toggle(){muted=!muted;if(muted){stop();stopJuvenileDelight();}else unlock();try{storage?.setItem('backlands-voices-muted',muted?'yes':'no');}catch{}return muted;}
 return {preload,unlock,audioContext:()=>ctx,play,boy,juvenile,juvenileDelight,stopJuvenileDelight,guidebook,guidebookDistress,stopGuidebook,stop,toggle,isMuted:()=>muted,footfall,crack,mischief,stopMischief,stopFootfall,toggleFootfall,isFootfallMuted:()=>footfallMuted};
}

