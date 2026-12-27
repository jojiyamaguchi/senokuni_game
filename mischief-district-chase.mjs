// The kidnapping chase follows the residential ring from the head side around
// the west rim toward the northwest boundary. A reverse path graph prevents random zigzags from
// leading to a dead end or back toward the entrance.
import {BOY_RUN_SPEED,APPROACH_DISTANCE,STOP_DISTANCE,FALL_SECONDS} from './mischief-chase.mjs?v=79';
export const CHASE_SPAWN=Object.freeze({x:2.7,y:-13.13,z:40.1});
import {CHASE_WALL_Z} from './residential-stages.mjs?v=100';
export const CHASE_FINISH=Object.freeze({minX:-70,maxX:-40,minZ:CHASE_WALL_Z+.35,maxZ:CHASE_WALL_Z+2.95});
export const CHASE_SAFE_FINISH=Object.freeze({x:-52,y:-13.1268,z:CHASE_WALL_Z+2});
export const inDistrictFinish=p=>p.x>=CHASE_FINISH.minX&&p.x<=CHASE_FINISH.maxX&&p.z>=CHASE_FINISH.minZ&&p.z<=CHASE_FINISH.maxZ;
const STEP=.8,FLOOR=-13.13,RADIUS=.22;
const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),angle=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const turn=(a,b,dt)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*(1-Math.exp(-15*dt));
const along=p=>{let a=Math.atan2(-(p.x+8.3),p.z+13);if(a< -1.4)a+=Math.PI*2;return a;};
const radius=p=>Math.hypot(p.x+8.3,p.z+13);
export function makeDistrictChase(nav,gate,{spawn=CHASE_SPAWN,obstacles=[],random=Math.random,precomputed=null,restored=null}={}){
 let pos={...spawn},yaw=0,mode='idle',path=[],pause=0,fallTimer=0,finished=false;
 const points=new Map(),edges=new Map();let ranks=null;
 function floor(x,z){
  const y=nav.goalFloor(x,z,FLOOR);if(y===null||Math.abs(y-FLOOR)>.34||!gate.allows(x,z,RADIUS,y))return null;
  for(const o of obstacles)if(Math.abs(o.y-y)<.9&&Math.hypot(x-o.x,z-o.z)<.66)return null;
  for(const [dx,dz] of [[RADIUS,0],[-RADIUS,0],[0,RADIUS],[0,-RADIUS]]){const h=nav.goalFloor(x+dx,z+dz,y);if(h===null||Math.abs(h-y)>.24)return null;}
  return y;
 }
 function point(i,j){const key=i+','+j;if(!points.has(key)){const x=i*STEP,z=j*STEP,a=along({x,z});let y=null;
  if(x>=-84&&x<=3.6&&z>=CHASE_WALL_Z+.22&&z<=54.8&&a>=-.40&&a<=4.2)y=floor(x,z);
  points.set(key,y===null?null:{i,j,key,x,y,z,a});}return points.get(key);}
 function line(a,b){
  if(along(b)<along(a)-.025)return false;
  const n=Math.max(1,Math.ceil(dist(a,b)/.24));let prev=a;
  for(let i=1;i<=n;i++){const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,y=floor(x,z);if(y===null||!gate.canMove(prev.x,prev.z,x,z,RADIUS,prev.y,y))return false;prev={x,y,z};}return true;
 }
 function connected(a,b){const key=a.key+'|'+b.key;if(!edges.has(key))edges.set(key,line(a,b));return edges.get(key);}
 function buildRanks(){
  const map=new Map(),q=[];
  for(let i=Math.ceil(CHASE_FINISH.minX/STEP);i<=Math.floor(CHASE_FINISH.maxX/STEP);i++)for(let j=Math.ceil(CHASE_FINISH.minZ/STEP);j<=Math.floor(CHASE_FINISH.maxZ/STEP);j++){const p=point(i,j);if(p){map.set(p.key,0);q.push(p);}}
  for(let n=0;n<q.length;n++){const p=q[n],rank=map.get(p.key);for(const [u,v] of dirs){const a=point(p.i-u,p.j-v);if(a&&!map.has(a.key)&&connected(a,p)){map.set(a.key,rank+1);q.push(a);}}}
  return map;
 }
 function startCell(){ranks??=precomputed?new Map(precomputed):buildRanks();const i=Math.round(pos.x/STEP),j=Math.round(pos.z/STEP),cand=[];for(let u=-3;u<=3;u++)for(let v=-3;v<=3;v++){const p=point(i+u,j+v);if(p&&ranks.has(p.key))cand.push(p);}return cand.sort((a,b)=>dist(pos,a)-dist(pos,b)).find(p=>line(pos,p));}
 function plan(player){
  const s=startCell();if(!s)return [];let p=s,side=random()<.5?1:-1,change=2+Math.floor(random()*4),out=[p];
  for(let i=0;i<900&&!inDistrictFinish(p);i++){
   if(--change<=0){side=-side;change=2+Math.floor(random()*4);}
   const rank=ranks.get(p.key),c=dirs.map(([u,v])=>point(p.i+u,p.j+v)).filter(q=>q&&ranks.has(q.key)&&ranks.get(q.key)<rank&&connected(p,q));
   if(!c.length)break;
   const score=q=>side*(radius(q)-radius(p))*2.5+(q.a-p.a)*22+random()*1.6+Math.min(dist(q,player),4)*.4;
   p=c.map(q=>({q,s:score(q)})).sort((a,b)=>b.s-a.s)[0].q;out.push(p);
  }
  return inDistrictFinish(p)?out:[];
 }
 function read(){return {...pos,yaw,mode,fallTime:fallTimer};}
 function reset(){pos={...spawn,y:nav.goalFloor(spawn.x,spawn.z,spawn.y)??spawn.y};yaw=0;mode='idle';path=[];pause=0;fallTimer=0;finished=false;}
 function restore(r){if(!r)return;let x=r.x,z=r.z,y=floor(x,z);if(y===null){x=CHASE_SAFE_FINISH.x;z=CHASE_SAFE_FINISH.z;y=floor(x,z);if(y===null)return;}pos={x,y,z};yaw=r.yaw??0;mode=r.phase==='cry'?'cry':'taunt';finished=mode==='cry';fallTimer=finished?FALL_SECONDS:0;}
 function frame(dt,player,{active=true,shaking=false}={}){
  dt=Math.min(.09,Math.max(0,dt));if(!active||!player)return read();
  if(finished){if(mode==='fall'){fallTimer+=dt;if(fallTimer>.28)yaw=turn(yaw,angle(pos,player),dt*.42);if(fallTimer>=FALL_SECONDS)mode='cry';}return read();}
  if(shaking)return {...read(),mode:'stumble'};
  if(Math.abs(player.y-pos.y)>1.25){mode='idle';return read();}
  const d=dist(pos,player);pause=Math.max(0,pause-dt);
  if(mode==='run'&&d>=STOP_DISTANCE){mode='taunt';pause=.6;}
  if(mode!=='run'&&d<APPROACH_DISTANCE&&pause<=0){mode='run';if(path.length){const alternative=plan(player);if(alternative.length)path=alternative;}}
  if(mode!=='run'){mode=d<22?'taunt':'idle';if(d<25)yaw=turn(yaw,angle(pos,player),dt);return read();}
  if(inDistrictFinish(pos)){mode='fall';finished=true;fallTimer=0;path=[];return read();}
  if(!path.length){path=plan(player);if(!path.length&&precomputed){precomputed=null;ranks=null;path=plan(player);}}
  if(!path.length){mode='taunt';pause=.4;return read();}
  let remain=BOY_RUN_SPEED*dt;
  while(remain>1e-5&&path.length){const q=path[0],l=dist(pos,q);if(l<1e-6){path.shift();continue;}const amount=Math.min(remain,l,.08),x=pos.x+(q.x-pos.x)*amount/l,z=pos.z+(q.z-pos.z)*amount/l,y=floor(x,z);if(y===null||!gate.canMove(pos.x,pos.z,x,z,RADIUS,pos.y,y)){path=[];break;}
   yaw=turn(yaw,angle(pos,{x,z}),dt);pos={x,y,z};remain-=amount;
   if(inDistrictFinish(pos)){mode='fall';finished=true;fallTimer=0;path=[];break;}
  }
  return read();
 }
 reset();restore(restored);
 return {read,frame,reset,bakeRanks:()=>[...buildRanks()],route:plan};
}
