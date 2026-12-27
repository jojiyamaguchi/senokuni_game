export const QUAKE_MIN=30_000, QUAKE_MAX=60_000, STUMBLE_MS=1180;
export function makeQuakeClock(rng=Math.random,min=QUAKE_MIN,max=QUAKE_MAX){
 let remaining,stamp=null,visible=true,event=null;
 const choose=()=>min+(max-min)*rng();
 remaining=choose();
 function update(now,playing=true){
  if(!playing||!visible){stamp=null;return null;}
  const elapsed=stamp===null?0:Math.max(0,now-stamp);stamp=now;
  remaining-=elapsed;
  if(remaining<=0){
   event={variant:Math.min(2,Math.floor(rng()*3)),start:now};
   remaining=choose();
   return {...event,progress:0,impact:true};
  }
  if(event){
   const progress=(now-event.start)/STUMBLE_MS;
   if(progress<1)return {...event,progress,impact:false};
   event=null;
  }
  return null;
 }
 function setVisible(value){
  if(visible!==value){visible=value;stamp=null;event=null;}
 }
 return {update,setVisible};
}
// Heavy footfall: a clear first downward shock, then diagonal rocking
// and progressively smaller returning beats. The timing follows the same
// 1.18-second event as the avatar's three stumble animations.
const MOTION=[
 [0,0,0,0],[.075,1,.70,.68],[.20,-.66,-1,-1],
 [.34,.53,.81,.73],[.49,-.31,-.52,-.46],
 [.64,.20,.30,.27],[.79,-.09,-.15,-.13],[.96,.025,.035,.03],[1.06,0,0,0]
];
function envelope(progress){
 const time=progress*STUMBLE_MS/1000;
 if(!Number.isFinite(time)||time<=0||time>=MOTION.at(-1)[0])return [0,0,0];
 let i=1;while(i<MOTION.length&&time>MOTION[i][0])i++;
 const a=MOTION[i-1],b=MOTION[i],u=(time-a[0])/(b[0]-a[0]),f=u*u*(3-2*u);
 return [1,2,3].map(k=>a[k]+(b[k]-a[k])*f);
}
export function quakeOffset(progress){return envelope(progress)[0];}
export function quakeVisualFrame(progress,variant,width,height){
 const [v,h,r]=envelope(progress),W=Math.max(1,width),H=Math.max(1,height);
 // Roughly 3.4% height, 1.7% width, and a 2.6-degree roll. The
 // direction mirrors the left/right stumble; HUD and stick stay still.
 const sign=variant===1?-1:1;
 const x=sign*h*Math.min(25,Math.max(6,W*.017)),y=v*Math.min(36,Math.max(14,H*.034)),roll=sign*r*2.6;
 if(!x&&!y&&!roll)return {x:0,y:0,roll:0,scale:1};
 // Exact uniform overscan for a translated/rotated rectangle. Inverse
 // transform the viewport corners, so no background can peek through.
 const angle=roll*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 const X=Math.abs(c)*W/2+Math.abs(s)*H/2+Math.abs(c*x+s*y);
 const Y=Math.abs(s)*W/2+Math.abs(c)*H/2+Math.abs(-s*x+c*y);
 const scale=Math.max(1,X/(W/2),Y/(H/2))+.004;
 return {x,y,roll,scale};
}
// Rounded onset: low harmonics carry the weight without a percussive crack.
export function footfallSamples(rate){
 const length=Math.round(rate*.69),out=new Float32Array(length);
 const tau=2*Math.PI,attack=.093,end=length/rate;
 let p0=0,p1=0,p2=0,p3=0,p4=0,p5=0,seed=52891,noise=0;
 const alpha=1-Math.exp(-tau*290/rate);
 for(let i=0;i<length;i++){
  const t=i/rate;
  const u=Math.min(1,t/attack),v=Math.max(0,(t-(end-.14))/.14);
  const edge=.5-.5*Math.cos(Math.PI*u);
  const tail=Math.exp(-Math.max(0,t-attack)*5.9)*(.5+.5*Math.cos(Math.PI*v));
  const bend=Math.exp(-t*6);
  p0+=tau*(44+8*bend)/rate;p1+=tau*(89+10*bend)/rate;p2+=tau*(138+11*bend)/rate;
  p3+=tau*(181+14*bend)/rate;p4+=tau*(231+15*bend)/rate;p5+=tau*(281+17*bend)/rate;
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  noise+=alpha*(2*seed/4294967296-1-noise);
  // Phone-sized speakers lose the low fundamental; the gentle upper harmonics
  // carry the same rumble, without adding an abrupt or high-frequency transient.
  out[i]=edge*tail*(.17*Math.sin(p0)+.088*Math.sin(p1+.38)+.064*Math.sin(p2+.6)+.09*Math.sin(p3+1.2)+.065*Math.sin(p4+2.0)+.039*Math.sin(p5+.4)+.024*noise);
 }
 return out;
}
const FOOTFALL_GAIN=.57;
export function makeFootfallAudio(report=()=>{}){
 let ctx,buffer,out,muted=false;
 try{muted=localStorage.getItem('backlands-footfall-muted')==='yes';}catch{}
 function unlock(){
  try{
   const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio||muted)return;
   if(!ctx){
    ctx=new Audio();out=ctx.createGain();out.gain.value=FOOTFALL_GAIN;out.connect(ctx.destination);
    const wave=footfallSamples(ctx.sampleRate);buffer=ctx.createBuffer(1,wave.length,ctx.sampleRate);buffer.getChannelData(0).set(wave);
   }
   if(ctx.state!=='running')ctx.resume().catch(()=>{});
  }catch{}
 }
 let lastImpact=0;
 function play(){
  if(!ctx||muted||!buffer)return;
  const id=++lastImpact,stamp=performance.now();
  const start=()=>{
   if(muted||id!==lastImpact||ctx.state!=='running'||performance.now()-stamp>350)return;
   const voice=ctx.createBufferSource();voice.buffer=buffer;voice.connect(out);voice.start();
   report();
   voice.onended=()=>voice.disconnect();
  };
  if(ctx.state==='running')start();
  else ctx.resume().then(start).catch(()=>{});
 }
 function toggle(){
  muted=!muted;lastImpact++;
  if(out&&ctx)out.gain.setTargetAtTime(muted?0:FOOTFALL_GAIN,ctx.currentTime,.018);
  if(!muted)unlock();
  try{localStorage.setItem('backlands-footfall-muted',muted?'yes':'no');}catch{}
  return muted;
 }
 return {unlock,play,toggle,isMuted:()=>muted};
}
