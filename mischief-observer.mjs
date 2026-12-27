// Before the kidnapping: the boy quietly shadows the retaining cliff. This
// state deliberately does not count as knowledge or start the chase event.
import {BOY_RUN_SPEED} from './mischief-chase.mjs?v=79';
export const WATCH_DISTANCE=8, ALERT_DISTANCE=3, FOLLOW_SPEED=1.48;
export const CLIFF_CENTER=Object.freeze({x:-8.3,z:-13});
// Actual cliff intersection at residential height has radius 39.09–39.104m.
// The walking line is 1.1m beyond the cliff; keep even fleeing inside 2m.
export const CLIFF_RADIUS=40.2, CLIFF_WALL_RADIUS=39.10;
const FLOOR=-13.13,R=.20,ARC_START=1.03,MAX_CLIFF_RADIUS=41.07;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const radial=p=>Math.hypot(p.x-CLIFF_CENTER.x,p.z-CLIFF_CENTER.z);
const pointOn=(theta,r=CLIFF_RADIUS)=>({x:CLIFF_CENTER.x+r*Math.cos(theta),z:CLIFF_CENTER.z+r*Math.sin(theta)});
const thetaOf=p=>Math.atan2(p.z-CLIFF_CENTER.z,p.x-CLIFF_CENTER.x);
const diff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const facing=(p,q)=>Math.atan2(q.x-p.x,q.z-p.z);
export const OBSERVER_SPAWN=Object.freeze({...pointOn(ARC_START),y:FLOOR});
export function makeMischiefObserver(nav,{spawn=OBSERVER_SPAWN,obstacles=[]}={}){
 let pos,yaw,mode,escapeDir=-1;
 function floor(x,z){
  const rr=radial({x,z});if(rr<39.35||rr>MAX_CLIFF_RADIUS)return null;
  const y=nav.goalFloor(x,z,FLOOR);if(y===null||Math.abs(y-FLOOR)>.34)return null;
  for(const o of obstacles)if(Math.abs(o.y-y)<.9&&Math.hypot(x-o.x,z-o.z)<.58)return null;
  for(const [u,v] of [[R,0],[-R,0],[0,R],[0,-R]]){const h=nav.goalFloor(x+u,z+v,y);if(h===null||Math.abs(h-y)>.24)return null;}
  return y;
 }
 function validLine(a,b){
  const l=dist(a,b),n=Math.max(1,Math.ceil(l/.12));
  for(let i=1;i<=n;i++){const t=i/n;if(floor(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t)===null)return false;}return true;
 }
 // Physical geometry only, no magical-wall collision: he's a resident.
 function stepToward(q,amount,player,limit=null){
  const l=dist(pos,q);if(l<1e-6)return 0;let n=Math.min(l,amount),x=pos.x+(q.x-pos.x)*n/l,z=pos.z+(q.z-pos.z)*n/l;
  if(limit){
   const {value,increasing}=limit,d0=dist(pos,player),d1=dist({x,z},player);
   if((increasing&&d1>value&&d0<value)||(!increasing&&d1<value&&d0>=value)){
    let lo=0,hi=n;
    for(let k=0;k<17;k++){const m=(lo+hi)/2;const p={x:pos.x+(q.x-pos.x)*m/l,z:pos.z+(q.z-pos.z)*m/l};if((dist(p,player)<value)===increasing)lo=m;else hi=m;}
    n=increasing?hi:lo;x=pos.x+(q.x-pos.x)*n/l;z=pos.z+(q.z-pos.z)*n/l;
   }
  }
  const y=floor(x,z);if(n<.00001||y===null||!validLine(pos,{x,z}))return 0;
  pos={x,y,z};return n;
 }
 // Keep following the genuine curve. Minor radial alternatives are only
 // used to bypass an obstruction and never exceed the 2m cliff band.
 function advanceArc(delta,speed,dt,player,fleeing){
  const theta=thetaOf(pos),r=radial(pos),step=Math.min(Math.abs(delta),speed*dt/r),a=theta+Math.sign(delta)*step;
  const radii=[r,CLIFF_RADIUS,40.05,40.40,40.65,39.90,40.82];
  if(fleeing&&dist(pos,player)<2&&Math.sign(diff(theta,thetaOf(player)))===escapeDir){
   const side=radial(player)>r?39.85:40.85;radii.unshift(side);
  }
  for(const rr of radii){
   const q=pointOn(a,rr);
   if(!fleeing&&dist(q,player)>dist(pos,player)+.01)continue;
   const old=pos,n=stepToward(q,speed*dt,player,{value:WATCH_DISTANCE,increasing:fleeing});
   if(n>.00001)return {n,heading:facing(old,pos)};
  }
  return null;
 }
 function reset(){pos={...spawn,y:floor(spawn.x,spawn.z)??spawn.y};yaw=facing(pos,{x:19.7,z:19.35});mode='watch';escapeDir=-1;}
 function read(){return {...pos,yaw,mode,cliffDistance:radial(pos)-CLIFF_WALL_RADIUS,fallTime:0};}
 const face=(player,dt)=>yaw+=diff(yaw,facing(pos,player))*(1-Math.exp(-16*dt));
 function frame(dt,player,{active=true,shaking=false}={}){
  dt=Math.min(.09,Math.max(0,dt));if(!active||!player)return read();
  const same=Math.abs(player.y-pos.y)<1.25,d=dist(pos,player);
  if(!same){mode='watch';face(player,dt);return read();}
  if(shaking){if(mode!=='flee')face(player,dt);return {...read(),mode:'stumble'};}
  if(mode!=='flee'&&d<=ALERT_DISTANCE){
   // East is +X. On the southern side of the cliff, decreasing bearing
   // leads east. On the far side choose the opposite arc towards +X.
   escapeDir=thetaOf(pos)>=0?-1:1;mode='flee';
  }
  if(mode==='flee'){
   if(d>=WATCH_DISTANCE-.00005){mode='watch';face(player,dt);return read();}
   // Continue wrapping the eastern curve if it reaches the east corner.
   // Unlike a straight-line escape the boy never leaves the cliff.
   const moved=advanceArc(escapeDir*.4,BOY_RUN_SPEED,dt,player,true);
   if(moved)yaw+=diff(yaw,moved.heading)*(1-Math.exp(-16*dt));
   if(dist(pos,player)>=WATCH_DISTANCE-.00005){mode='watch';face(player,dt);}
   return read();
  }
  face(player,dt);
  if(d<=WATCH_DISTANCE+.025){mode='watch';return read();}
  const a=thetaOf(pos),to=thetaOf(player),dd=diff(a,to);
  if(Math.abs(dd)<.001){mode='watch';return read();}
  mode=advanceArc(dd,FOLLOW_SPEED,dt,player,false)?'sneak':'watch';
  return read();
 }
 reset();return {reset,read,frame};
}
