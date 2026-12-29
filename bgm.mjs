// User's own humming arranged for the Backlands. AudioBufferSource looping
// avoids the media element's end/restart gap, including on mobile Safari.
export const BGM_SECONDS=4032000/44100;
export const BGM_FILES=['./music/senokuni-theme.ogg?v=1','./music/senokuni-theme.m4a?v=1'];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function safeStorage(){try{return globalThis.localStorage??null;}catch{return null;}}
export function makeBgm({getContext,load=globalThis.fetch?.bind(globalThis),storage=safeStorage(),report=()=>{}}={}){
 let muted=false,volume=.18,active=false,visible=true,ducked=false,buffer=null,source=null,gain=null,loading=null,offset=0,startTime=0,format=null;
 try{muted=storage?.getItem('backlands-bgm-muted')==='yes';const raw=storage?.getItem('backlands-bgm-volume');if(raw!=null&&Number.isFinite(Number(raw)))volume=clamp(Number(raw),0,1);}catch{}
 function save(){try{storage?.setItem('backlands-bgm-muted',muted?'yes':'no');storage?.setItem('backlands-bgm-volume',String(volume));}catch{}}
 function updateGain(){
  const ctx=getContext?.();if(!ctx||!gain)return;
  const value=muted?0:volume*(ducked?.5:1);
  const param=gain.gain;
  if(typeof param.setTargetAtTime==='function'){param.cancelScheduledValues(ctx.currentTime);param.setTargetAtTime(value,ctx.currentTime,.085);}
  else param.value=value;
 }
 function duration(){return Math.min(BGM_SECONDS,buffer?.duration||BGM_SECONDS);}
 function stop({remember=true}={}){
  const ctx=getContext?.();
  if(source){
   if(remember&&ctx)offset=(offset+Math.max(0,ctx.currentTime-startTime))%duration();else offset=0;
   const old=source;source=null;try{old.stop();old.disconnect();}catch{}
  }
  report(muted?'muted':active&&visible?'paused':'idle',format);
 }
 function maybePlay(){
  const ctx=getContext?.();
  if(!active||!visible||muted||source||!ctx||ctx.state!=='running'||!buffer)return;
  try{
   if(!gain){gain=ctx.createGain();gain.gain.value=0;gain.connect(ctx.destination);}
   const s=ctx.createBufferSource();s.buffer=buffer;s.loop=true;s.loopStart=0;s.loopEnd=duration();
   s.connect(gain);source=s;startTime=ctx.currentTime;offset%=duration();
   s.start(0,offset);updateGain();report('playing',format);
  }catch(e){source=null;report('unavailable',format);}
 }
 // Called inside the player's start/tap gesture after the shared context is
 // resumed. Try Ogg first for exact length, AAC fallback for older iOS.
 async function prepare(resumed){
  const ctx=getContext?.();if(!ctx||!load||muted)return;
  if(!buffer&&!loading){
   report('loading',null);
   loading=(async()=>{
    for(const file of BGM_FILES){
     try{
      const r=await load(file);if(!r.ok)continue;
      const decoded=await ctx.decodeAudioData(await r.arrayBuffer());
      if(!decoded||!Number.isFinite(decoded.duration)||decoded.duration<90)continue;
      buffer=decoded;format=file.endsWith('ogg?v=1')?'ogg':'aac';break;
     }catch{}
    }
    if(!buffer)report('unavailable',null);
   })().finally(()=>{loading=null;});
  }
  if(loading)await loading;
  try{await resumed;}catch{}
  maybePlay();
 }
 function setActive(on){active=!!on;if(!active)stop();else{maybePlay();if(!buffer&&!muted)prepare();}}
 function setVisible(on){visible=!!on;if(!visible)stop();else{maybePlay();if(active&&!muted)prepare();}}
 function toggle(){muted=!muted;save();if(muted){stop();updateGain();}else{maybePlay();prepare();}return muted;}
 function setVolume(v){if(Number.isFinite(v)){volume=clamp(v,0,1);save();updateGain();}return volume;}
 return {prepare,setActive,setVisible,toggle,setVolume,duck(on){ducked=!!on;updateGain();},isMuted:()=>muted,volume:()=>volume,state:()=>source?'playing':muted?'muted':loading?'loading':'idle'};
}

