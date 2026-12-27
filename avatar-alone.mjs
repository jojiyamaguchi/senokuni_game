import {Euler,Quaternion,Vector3} from './vendor/three.module.js';
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const a=clamp(x);return a*a*(3-2*a);};
const styles=['scratch-roof','ponder','look-around'];
const duration=[2.9,3.05,2.8];
export function makeAloneTiming(random=Math.random){
 let id=-1,elapsed=0;
 function cancel(){id=-1;elapsed=0;}
 return {cancel,begin(blocked=false){
  if(blocked)return false;
  if(id!==-1)return true;
  id=Math.min(2,Math.floor(clamp(random())*3));elapsed=0;return true;
 },frame(dt,blocked=false){
  if(blocked)cancel();
  if(id===-1)return null;
  elapsed+=Math.max(0,dt);
  if(elapsed>=duration[id]){cancel();return null;}
  return {style:styles[id],t:elapsed/duration[id],weight:ease(elapsed/.32)*ease((duration[id]-elapsed)/.38)};
 }};
}
export function makeAlonePose(avatar){
 const get=n=>avatar.getObjectByName(n)??avatar.getObjectByName(n.replaceAll('.',''));
 const lantern=get('Lantern'),arm=get('Arm.L'),fore=get('Forearm.L'),hand=get('Hand.L');
 const edited=[lantern,arm,fore,hand].filter(Boolean).map(b=>({b,q:new Quaternion()}));
 const actor=new Quaternion(),parent=new Quaternion(),q=new Quaternion(),delta=new Quaternion(),rot=new Euler(0,0,0,'YXZ');
 let applied=false;
 function clear(){
  if(!applied)return;
  for(const {b,q} of edited){b.quaternion.copy(q);b.updateMatrix();}
  applied=false;
 }
 const pos=b=>b.getWorldPosition(new Vector3());
 const actorVec=(x,y,z)=>new Vector3(x,y,z).applyQuaternion(actor);
 function rotateWorld(b,turn){
  if(!b?.parent)return;
  b.parent.getWorldQuaternion(parent);
  b.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent)).normalize();b.updateMatrix();
 }
 function point(b,child,target){
  let from=pos(child).sub(pos(b)).normalize(),to=target.clone().sub(pos(b)).normalize();
  if(from.lengthSq()&&to.lengthSq())rotateWorld(b,new Quaternion().setFromUnitVectors(from,to));
 }
 function twistLantern(x,y,z){
  delta.setFromEuler(rot.set(x,y,z));
  q.copy(actor).multiply(delta).multiply(actor.clone().invert());
  rotateWorld(lantern,q);
 }
 // Two-link elbow solve with an outward elbow pole. Feet and coat untouched.
 function reach(goal,amount,dir){
  if(!(arm&&fore&&hand))return;
  let A=pos(arm),E=pos(fore),W=pos(hand),l=A.distanceTo(E),k=E.distanceTo(W);
  // Capture original direction of the hand's fingers (wrist local -Y);
  // the base rig's fingers point from wrist down the local long axis.
  const beforeHand=hand.getWorldQuaternion(new Quaternion());
  let down=pos(hand).sub(pos(fore)).normalize();
  let localFinger=down.clone().applyQuaternion(beforeHand.clone().invert());
  let target=W.clone().lerp(goal,amount),axis=target.sub(A),d=axis.length();
  if(d<.001)return;
  axis.normalize();d=Math.max(Math.abs(l-k)+.001,Math.min(l+k-.001,d));
  let pole=actorVec(.95,-.20,.28);pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  let length=(l*l-k*k+d*d)/(2*d);
  let elbow=A.clone().addScaledVector(axis,length).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-length*length)));
  let wrist=A.clone().addScaledVector(axis,d);
  point(arm,fore,elbow);point(fore,hand,wrist);
  let f=localFinger.applyQuaternion(hand.getWorldQuaternion(new Quaternion())).normalize();
  let to=f.clone().lerp(dir,amount).normalize();
  rotateWorld(hand,new Quaternion().setFromUnitVectors(f,to));
 }
 function apply({style,t,weight},soft=1){
  clear();if(!lantern)return;
  const w=clamp(weight*soft);if(w<=0)return;
  avatar.getWorldQuaternion(actor);
  for(const {b,q} of edited)q.copy(b.quaternion);
  applied=true;
  if(style==='look-around'){
   // Pause left, sweep through centre, pause right, and gently return.
   const s=t<.42?ease((t-.11)/.18):1-2*ease((t-.42)/.34);
   let yaw=.76*s*(1-ease((t-.80)/.18));
   twistLantern((.035+.026*Math.sin(t*4*Math.PI))*w,yaw*w,-.053*s*w);
   return;
  }
  const scratch=style==='scratch-roof';
  const beat=Math.sin(t*10*Math.PI);
  // The head leans into the raised hand rather than stretching the arm.
  const tilt=(scratch?-.14:-.22)*w;
  twistLantern((scratch?.025:-.06)*w,(scratch?.08:-.19)*w,tilt);
  // Offsets from lantern pivot in character coordinates, at the eave / underside
  // of the lower lantern rim. Recompute as the gait moves the head.
  const base=pos(lantern);
  let local=scratch?new Vector3(.217,.188+.012*beat,.045+.014*Math.cos(t*10*Math.PI)):
                    new Vector3(.09,-.056,.226);
  local.applyQuaternion(new Quaternion().setFromEuler(new Euler((scratch?.025:-.06)*w,(scratch?.08:-.19)*w,tilt,'YXZ')));
  const target=base.add(local.applyQuaternion(actor));
  const finger= scratch?actorVec(-.82,.52,-.09+.12*beat).normalize():actorVec(-.23,.83,-.51).normalize();
  reach(target,w,finger);
 }
 return {apply,clear};
}
