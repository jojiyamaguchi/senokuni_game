// Short wordless samples, independent of the dialogue text.
export const voiceFile=(sex,revived,rng=Math.random)=>{
 if(!['male','female'].includes(sex))return null;
 return sex+'_'+(revived?'cheerful':'tired')+'_'+String(Math.min(3,1+Math.floor(Math.max(0,rng())*3))).padStart(2,'0')+'.wav';
};
const files=['male','female'].flatMap(s=>['tired','cheerful'].flatMap(e=>[1,2,3].map(i=>s+'_'+e+'_0'+i+'.wav')));
export function makeResidentVoices({rng=Math.random,report=()=>{},reportFootfall=()=>{},reportCrack=()=>{},Audio=globalThis.AudioContext||globalThis.webkitAudioContext,load=globalThis.fetch?.bind(globalThis),storage=globalThis.localStorage}={}){
 let ctx,out,current,crackBuffer=null,sequence=0,muted=false,footfallSource=null,impactSerial=0,footfallMuted=false;
 const raw=new Map(),buffers=new Map();
 try{muted=storage?.getItem('backlands-voices-muted')==='yes';footfallMuted=storage?.getItem('backlands-footfall-muted')==='yes';}catch{}
 // preload all 12 short samples, but no sound until the player talks.
 function prepare(file){
  if(!raw.has(file))raw.set(file,Promise.resolve().then(()=>load('./voices/'+file)).then(r=>{if(!r.ok)throw Error('audio '+r.status);return r.arrayBuffer();}).catch(()=>{raw.delete(file);return null;}));
  return raw.get(file);
 }
 function preload(){if(load)for(const f of [...files,'footfall-reverb.wav','wall-crack.wav'])prepare(f);}
 function unlock(){
  if(!Audio||(muted&&footfallMuted))return;
  try{
   if(!ctx){ctx=new Audio();out=ctx.createGain();out.gain.value=.78;out.connect(ctx.destination);}
   if(!footfallMuted&&load)decode('footfall-reverb.wav');
   if(load&&!crackBuffer)decode('wall-crack.wav').then(b=>{if(b)crackBuffer=b;});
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
  sequence++;
  if(current){try{current.stop();current.disconnect();}catch{}current=null;}
  report(null);
 }
 function play(sex,revived){
  stop();if(muted||!load)return null;
  let f=voiceFile(sex,revived,rng);if(!f)return null;
  let resume=unlock();if(!ctx)return f;
  let n=sequence;
  Promise.all([decode(f),resume]).then(([buffer])=>{
   if(n!==sequence||!buffer||muted||ctx.state!=='running')return;
   const src=ctx.createBufferSource();src.buffer=buffer;src.connect(out);current=src;
   src.onended=()=>{try{src.disconnect();}catch{}if(current===src){current=null;report(null);}};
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
 function toggleFootfall(){footfallMuted=!footfallMuted;if(footfallMuted)stopFootfall();else unlock();try{storage?.setItem('backlands-footfall-muted',footfallMuted?'yes':'no');}catch{}return footfallMuted;}
 function toggle(){muted=!muted;if(muted)stop();else unlock();try{storage?.setItem('backlands-voices-muted',muted?'yes':'no');}catch{}return muted;}
 return {preload,unlock,play,stop,toggle,isMuted:()=>muted,footfall,crack,stopFootfall,toggleFootfall,isFootfallMuted:()=>footfallMuted};
}
