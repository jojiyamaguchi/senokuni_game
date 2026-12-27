import {Euler,Quaternion} from './vendor/three.module.js';

export const INTRO_LINES=[
 {text:'ハロー灯台さん！ワタシは「異世界ガイドブック」。この不思議な世界をワタシのガイドブックに載せたくて、アナタを連れてきました。',pose:'listen'},
 {text:'「なんで僕を連れてきたの？」という顔をしてますね？',pose:'tilt'},
 {text:'ワタシはこの世界のことを知りたいのだけど、ここの住人達はなぜかグッタリしてて話になりません！そこでアナタになら、話してくれるかもと思ったのです。ハハッ、ただの思いつき！',pose:'tilt'},
 {text:'この世界のことを知らないワタシたちは、魔法の壁によってこの世界に拒まれてます。この世界の知識を得たら、壁を壊していけます！',pose:'exasperated'},
 {text:'さあ、この世界を知る旅の始まりです！',pose:'listen'}
];
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export const DESCENT_SECONDS=1.65, PAUSE_SECONDS=.85;
const FIRST_LINE_AT=DESCENT_SECONDS+PAUSE_SECONDS;
export function makeIntroSequence(){
 let step=-1,time=0,started=false,done=false;
 function start(){if(started)return false;started=true;step=0;time=0;return true;}
 function advance(){if(!started||done||step>=INTRO_LINES.length||time<(step===0?FIRST_LINE_AT:.55))return false;
  step++;time=0;return true;}
 function frame(dt){
  if(started&&!done){time+=Math.max(0,dt);if(step===INTRO_LINES.length&&time>=2.0)done=true;}
  return read();
 }
 function read(){return {started,done,step,time,arriving:step===0&&time<FIRST_LINE_AT,
  closing:step===INTRO_LINES.length,readyForNext:step>=0&&step<INTRO_LINES.length&&time>=(step===0?FIRST_LINE_AT:.55),
  line:INTRO_LINES[step]??null,pose:step===INTRO_LINES.length?'shrug':INTRO_LINES[step]?.pose??'listen'};}
 return {start,advance,frame,read};
}
// Layered reactions on the actual avatar's rig, preserving legs and feet.
export function makeIntroPose(avatar){
 const names=['Lantern','Arm.L','Arm.R','Forearm.L','Forearm.R','Hand.L','Hand.R'];
 const bones=names.map(n=>({name:n,bone:avatar.getObjectByName(n)??avatar.getObjectByName(n.replaceAll('.','')),rest:new Quaternion()})).filter(x=>x.bone);
 const actor=new Quaternion(),parent=new Quaternion(),delta=new Quaternion(),euler=new Euler(0,0,0,'YXZ');
 let applied=false;
 function clear(){if(!applied)return;for(const {bone,rest} of bones){bone.quaternion.copy(rest);bone.updateMatrix();}applied=false;}
 function apply(style,time,soft=1){
  clear();if(style==='listen')return;
  avatar.getWorldQuaternion(actor);for(const {bone,rest} of bones)rest.copy(bone.quaternion);applied=true;
  const w=smooth(time/.38)*soft;
  const turn=(n,x,y,z,weight=w)=>{
   const b=bones.find(o=>o.name===n)?.bone;if(!b?.parent)return;
   b.parent.getWorldQuaternion(parent).invert().multiply(actor);
   delta.setFromEuler(euler.set(x*weight,y*weight,z*weight));
   b.quaternion.premultiply(parent.clone().multiply(delta).multiply(parent.clone().invert())).normalize();b.updateMatrix();
  };
  if(style==='surprise'){
   const up=smooth(time/.16)*(1-.30*smooth((time-1.5)/1.4));turn('Lantern',-.17,0,0,up);
   for(const s of ['L','R']){const sign=s==='L'?1:-1;turn('Arm.'+s,-.40,0,sign*2.10,up);turn('Forearm.'+s,-.52,0,sign*.30,up);turn('Hand.'+s,.12,0,sign*.13,up);}
   return;
  }
  if(style==='tilt'){turn('Lantern',-.07,.13,-.33);return;}
  if(style==='exasperated'){
   const sigh=smooth((time-.12)/.55),drop=smooth((time-.8)/.65);
   turn('Lantern',.28+.08*drop,-.17,-.10);
   for(const s of ['L','R']){const sign=s==='L'?1:-1;turn('Arm.'+s,-.74*(1-drop),0,sign*(.65*(1-drop)+.13));turn('Forearm.'+s,-.67*(1-drop),0,sign*.22*(1-drop));}
   return;
  }
  // A little "good grief" head shake and two upturned hands, then relax.
  const hold=smooth(time/.32)*(1-smooth((time-1.20)/.66))*soft;
  turn('Lantern',.12,.22*Math.sin(time*7.5),-.14,hold);
  for(const s of ['L','R']){const sign=s==='L'?1:-1;
   turn('Arm.'+s,-.58,0,sign*.93,hold);turn('Forearm.'+s,-.72,-sign*.25,sign*.53,hold);turn('Hand.'+s,.26,-sign*.42,sign*.14,hold);
  }
 }
 return {apply,clear};
}
// Closed guidebook glides down, holds position for a beat, then speaks.
export function introBookFrame(base,p,yaw,state,camera){
 const sn=Math.sin(yaw),cs=Math.cos(yaw),u=smooth(state.time/DESCENT_SECONDS);
 const descend=state.step===0?1-u:0;
 const side=-.47,forward=1.48;
 const bob=.035*Math.sin(base.time*2.1);
 const pos={x:p.x+sn*forward+cs*side,y:p.y+1.65+bob+2.85*descend,z:p.z+cs*forward-sn*side};
 const closedYaw=camera?Math.atan2(camera.x-pos.x,camera.z-pos.z):yaw+Math.PI;
 return {...base,pos,closed:1,closedYaw};
}
// Only the first real step starts the opening / following transition.
export function makeBookDeparture(){
 let started=false,remaining=1;
 return {reset(){started=false;remaining=1;},frame(dt,moved){
  if(moved)started=true;
  if(started)remaining=Math.max(0,remaining-Math.max(0,dt)/1.15);
  return {started,closed:remaining,blend:smooth(remaining)};
 }};
}
