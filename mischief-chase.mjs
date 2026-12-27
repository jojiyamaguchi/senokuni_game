// Non-persistent chase prototype. The residential lane leads toward
// the western end of the purple frontier. No route may go back toward the starting area.
import {WEST_CHASE_RANKS} from "./mischief-west-ranks.mjs?v=78";
export const PLAYER_RUN_SPEED=2.35;
export const BOY_RUN_SPEED=3.65;
export const APPROACH_DISTANCE=3.65;
export const STOP_DISTANCE=9.0;
export const BOY_SPAWN=Object.freeze({x:24.8,y:-13.13,z:25.8});
// West end of the head-side residential zone, still south of the locked wall.
export const FINISH=Object.freeze({minX:-51.5,maxX:-44.5,minZ:4.05,maxZ:8.0});
export const FALL_SECONDS=1.84;
export const FALL_IMPACT_SECONDS=1.48;
export const FALL_ROLL_SECONDS=.25;
const STEP=.85,FLOOR=-13.13,RADIUS=.22;
const forward=[[-1,0],[0,1],[0,-1],[-1,1],[-1,-1]];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angle=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const turn=(a,b,dt)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*(1-Math.exp(-15*dt));
export function inFinish(p){return p.x>=FINISH.minX&&p.x<=FINISH.maxX&&p.z>=FINISH.minZ&&p.z<=FINISH.maxZ;}
export function makeMischiefChase(nav,gate,{spawn=BOY_SPAWN,obstacles=[],random=Math.random,precomputed=WEST_CHASE_RANKS}={}){
 let pos={...spawn},yaw=-2.25,mode='idle',path=[],pause=0,fallTimer=0,finished=false;
 const pointCache=new Map(),edgeCache=new Map();let ranks=null;
 function floor(x,z){
  const y=nav.goalFloor(x,z,FLOOR);if(y===null||Math.abs(y-FLOOR)>.34||!gate.allows(x,z,RADIUS,y))return null;
  for(const o of obstacles){if(Math.abs(o.y-y)<.9&&Math.hypot(x-o.x,z-o.z)<.66)return null;}
  for(const [a,b] of [[RADIUS,0],[-RADIUS,0],[0,RADIUS],[0,-RADIUS]]){const h=nav.goalFloor(x+a,z+b,y);if(h===null||Math.abs(h-y)>.24)return null;}
  return y;
 }
 function point(i,j){const key=i+','+j;if(!pointCache.has(key)){const x=i*STEP,z=j*STEP;if(x<FINISH.minX||x>spawn.x+.001||z<FINISH.minZ||z>46){pointCache.set(key,null);}else{const y=floor(x,z);pointCache.set(key,y===null?null:{i,j,key,x,y,z});}}return pointCache.get(key);}
 function line(a,b){
  if(b.x>a.x+.0001)return false;
  const n=Math.max(1,Math.ceil(dist(a,b)/.16));let prev=a;
  for(let i=1;i<=n;i++){const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,y=floor(x,z);
   if(y===null||!gate.canMove(prev.x,prev.z,x,z,RADIUS,prev.y,y))return false;prev={x,y,z};}
  return true;
 }
 function connected(a,b){const key=a.key+'|'+b.key;if(!edgeCache.has(key))edgeCache.set(key,line(a,b));return edgeCache.get(key);}
 // Reverse breadth-first search guarantees every selected point still has
 // a forward-only route to the end; lateral zigzags cannot dead-end.
 function buildRanks(){
  const map=new Map(),queue=[];
  for(let i=Math.ceil(FINISH.minX/STEP);i<=Math.floor(FINISH.maxX/STEP);i++)for(let j=Math.ceil(FINISH.minZ/STEP);j<=Math.floor(FINISH.maxZ/STEP);j++){
   const p=point(i,j);if(p){map.set(p.key,0);queue.push(p);}
  }
  for(let k=0;k<queue.length;k++){const p=queue[k],rank=map.get(p.key);for(const [u,v] of forward){const q=point(p.i-u,p.j-v);if(q&&!map.has(q.key)&&connected(q,p)){map.set(q.key,rank+1);queue.push(q);}}}
  return map;
 }
 function startCell(){
  ranks??=precomputed?new Map(precomputed):buildRanks();const i=Math.floor(pos.x/STEP),j=Math.round(pos.z/STEP),p=[];
  for(let u=-3;u<=0;u++)for(let v=-3;v<=3;v++){const c=point(i+u,j+v);if(c&&ranks.has(c.key))p.push(c);}
  return p.sort((a,b)=>dist(pos,a)-dist(pos,b)).find(c=>line(pos,c));
 }
 function plan(player){
  const start=startCell();if(!start)return [];
  const out=[start];let p=start,side=random()<.5?-1:1,turnIn=1+Math.floor(random()*3);
  for(let k=0;k<360&&!inFinish(p);k++){
   const rank=ranks.get(p.key);
   let candidates=forward.map(([u,v])=>({u,v,q:point(p.i+u,p.j+v)})).filter(({q})=>q&&ranks.has(q.key)&&ranks.get(q.key)<rank&&connected(p,q));
   if(!candidates.length)break;
   if(--turnIn<=0){side=-side;turnIn=1+Math.floor(random()*3);}
   // Strong lateral bias alternates randomly, with a random nudge each step.
   candidates=candidates.map(c=>({...c,score:(c.v===side?2.4:c.v===0?.15:-.75)+(c.u<0?.55:0)+random()*1.5+Math.min(dist(c.q,player),4)*.7-(dist(c.q,player)<.8?6:0)}));
   candidates.sort((a,b)=>b.score-a.score);p=candidates[0].q;out.push(p);
  }
  return inFinish(p)?out:[];
 }
 function reset(){pos={...spawn,y:nav.goalFloor(spawn.x,spawn.z,spawn.y)??spawn.y};yaw=-2.25;mode='idle';path=[];pause=0;fallTimer=0;finished=false;ranks=null;pointCache.clear();edgeCache.clear();}
 function read(){return {x:pos.x,y:pos.y,z:pos.z,yaw,mode,fallTime:fallTimer};}
 function frame(dt,player,{active=true,shaking=false}={}){
  dt=Math.min(.09,Math.max(0,dt));
  if(!active||!player)return read();
  if(finished){
   if(mode==='fall'){fallTimer+=dt;if(fallTimer>.28)yaw=turn(yaw,angle(pos,player),dt*.42);if(fallTimer>=FALL_SECONDS)mode='cry';}
   return read();
  }
  const same=Math.abs(player.y-pos.y)<1.25,d=dist(pos,player);
  if(shaking)return {...read(),mode:'stumble'};
  if(!same){mode='idle';return read();}
  pause=Math.max(0,pause-dt);
  if(mode==='run'&&d>=STOP_DISTANCE){mode='taunt';pause=.6;}
  if(mode!=='run'&&d<APPROACH_DISTANCE&&pause<=0){mode='run';if(path.length){const alternative=plan(player);if(alternative.length)path=alternative;}}
  if(mode!=='run'){
   mode=d<18?'taunt':'idle';if(d<22)yaw=turn(yaw,angle(pos,player),dt);return read();
  }
  if(!path.length){path=plan(player);if(!path.length&&precomputed){precomputed=null;ranks=null;path=plan(player);}}
  if(!path.length){mode='taunt';pause=.35;yaw=turn(yaw,angle(pos,player),dt);return read();}
  let remaining=BOY_RUN_SPEED*dt,moved=false;
  while(remaining>1e-5&&path.length){
   const q=path[0],l=dist(pos,q);if(l<1e-6){path.shift();continue;}
   const amount=Math.min(remaining,l,.08),x=pos.x+(q.x-pos.x)*amount/l,z=pos.z+(q.z-pos.z)*amount/l,y=floor(x,z);
   if(y===null||!gate.canMove(pos.x,pos.z,x,z,RADIUS,pos.y,y)){path=[];break;}
   const heading=angle(pos,{x,z});yaw=turn(yaw,heading,dt);pos={x,y,z};remaining-=amount;moved=true;
   if(inFinish(pos)){mode='fall';finished=true;fallTimer=0;path=[];break;}
  }
  if(!moved&&path.length===0){mode='taunt';pause=.2;}
  return read();
 }
 reset();
 return {reset,frame,read,bakeRanks:()=>[...buildRanks()]};
}
