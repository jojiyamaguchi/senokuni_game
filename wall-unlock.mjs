// The knowledge key is a cinematic prop, and the wall only opens on the
// authored impact frame. A reload before impact leaves the crack intact.
import * as T from './vendor/three.module.js';
export const FIRST_DECLARATION='ここは巨大ガニの背中の上の国、「背の国」！';
export const UNLOCK_TIMING=Object.freeze({retreat:1.1,closeup:1.75,declare:1.80,declared:4.45,rise:4.95,risingDone:6.15,grasp:6.65,pull:7.22,ready:7.88,inserted:8.13,twistStart:8.27,impact:8.98,recover:9.57,release:10.02,vanish:11.30,end:12.42});
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;
const ramp=(t,a,b)=>smooth((t-a)/(b-a));
export function makeUnlockSequence(){
 let event=null;
 function begin(info){if(event||!info)return false;const extra=Math.max(0,(info.declarationHold??(UNLOCK_TIMING.declared-UNLOCK_TIMING.declare))-(UNLOCK_TIMING.declared-UNLOCK_TIMING.declare));
  const timing=Object.fromEntries(Object.entries(UNLOCK_TIMING).map(([key,value])=>[key,value+(value>=UNLOCK_TIMING.declared?extra:0)]));event={info,time:0,hit:false,timing};return true;}
 function frame(dt){if(!event)return null;const e=event;const a=e.timing;e.time=Math.min(a.end,e.time+Math.max(0,dt));const t=e.time;
  const impact=!e.hit&&t>=a.impact;if(impact)e.hit=true;
  const phase=t<a.retreat?'retreat':t<a.declare?'closeup':t<a.declared?'declaration':t<a.rise?'pause':t<a.risingDone?'key-rise':t<a.grasp?'grasp':t<a.pull?'pull':t<a.ready?'ready':t<a.inserted?'thrust':t<a.twistStart?'inserted':t<a.impact?'twist':t<a.recover?'shatter':'return';
  return {info:e.info,timing:a,t,phase,impact,hit:e.hit,done:t>=a.end,dialog:t>=a.declare&&t<a.declared,
    back:ramp(t,0,a.retreat),cinema:ramp(t,a.retreat,a.closeup)*(1-ramp(t,a.vanish,a.end)),
    reveal:ramp(t,a.rise,a.risingDone)*(1-ramp(t,a.release,a.vanish)),
    keyReturning:t>=a.release&&t<a.vanish,returnAmount:ramp(t,a.release,a.vanish),
    keyLook:ramp(t,a.recover,a.release)*(1-ramp(t,a.vanish+.33,a.end)),
    reach:ramp(t,a.risingDone,a.grasp),pull:ramp(t,a.grasp,a.pull),ready:ramp(t,a.pull,a.ready),
    thrust:ramp(t,a.ready,a.inserted)*(1-ramp(t,a.recover,a.release)),
    twist:ramp(t,a.twistStart,a.impact),
    endBlend:ramp(t,a.vanish,a.end)};
 }
 return {begin,frame,active:()=>!!event,clear(){event=null;}};
}
export const KEY_REACH=.67;
// Warm old paper and deep blue-green ink form the key; holes in the bow read
// clearly in silhouette. The key is not a sword and has a squared key bit.
export function makeKnowledgeKey(){
 const root=new T.Group();root.name='Magic key from the page';
 const paper=new T.MeshStandardMaterial({color:'#f0deb4',roughness:.78,emissive:'#bfa16b',emissiveIntensity:.16});
 const ink=new T.MeshStandardMaterial({color:'#30585a',roughness:.84,emissive:'#193e40',emissiveIntensity:.10});
 function mesh(g,m,x,y,z){const o=new T.Mesh(g,m);o.userData.dynamicGuidebook=true;o.position.set(x,y,z);root.add(o);return o;}
 function ring(x,y,r,tube,m,sy=1){const x0=mesh(new T.TorusGeometry(r,tube,8,24),m,x,y,0);x0.scale.y=sy;return x0;}
 ring(0,-.12,.096,.022,paper,1.12);ring(0,-.12,.068,.009,ink,1.12);
 for(const s of [-1,1]){ring(s*.071,-.12,.036,.012,paper);mesh(new T.OctahedronGeometry(.024),ink,s*.115,-.12,0);}
 mesh(new T.OctahedronGeometry(.037),paper,0,-.245,0);mesh(new T.OctahedronGeometry(.015),ink,0,-.246,.025);
 mesh(new T.CylinderGeometry(.025,.032,.66,10),paper,0,.33,0);
 for(const y of [.0,.065,.12,.45,.59])mesh(new T.CylinderGeometry(.035,.035,.023,10),ink,0,y,0);
 mesh(new T.BoxGeometry(.13,.16,.044),paper,.053,.565,0);
 for(const [x,y,w,h] of [[.117,.615,.049,.07],[.116,.518,.046,.06],[.061,.652,.075,.035]])mesh(new T.BoxGeometry(w,h,.045),paper,x,y,0);
 // Recess-like ink lines on both sides of the key bit.
 for(const z of [-.023,.023]){mesh(new T.BoxGeometry(.052,.016,.004),ink,.07,.58,z);mesh(new T.BoxGeometry(.016,.065,.004),ink,.072,.555,z);}
 const up=new T.Vector3(0,1,0),shaft=new T.Vector3(0,1,0),basis=new T.Matrix4();
 function show(grip,axis,scale,twist=0,right=null){
  root.visible=scale>0.002;root.position.copy(grip);
  const y=axis.clone().normalize();
  if(right){
   // The tooth always starts on the actor's right, even on the western gate.
   // Rotate about the inserted shaft, not around the grip in screen space.
   const x=right.clone().addScaledVector(y,-right.dot(y)).normalize();
   basis.makeBasis(x,y,x.clone().cross(y));root.quaternion.setFromRotationMatrix(basis);
  }else root.quaternion.setFromUnitVectors(up,y);
  root.quaternion.multiply(new T.Quaternion().setFromAxisAngle(shaft,-twist));
  root.scale.setScalar(Math.max(.001,scale));
 }
 root.visible=false;
 return {root,show,hide(){root.visible=false;}};
}
export function makeKeyPose(avatar){
 const get=n=>avatar.getObjectByName(n)??avatar.getObjectByName(n.replaceAll('.',''));
 const arm=get('Arm.R'),fore=get('Forearm.R'),hand=get('Hand.R');
 const armL=get('Arm.L'),foreL=get('Forearm.L'),handL=get('Hand.L'),coat=get('Coat'),lantern=get('Lantern');
 const bones=[arm,fore,hand,armL,foreL,handL,coat,lantern].filter(Boolean).map(b=>({b,q:new T.Quaternion()}));
 const pos=b=>b.getWorldPosition(new T.Vector3());
 let applied=false;
 function clear(){if(!applied)return;for(const {b,q} of bones){b.quaternion.copy(q);b.updateMatrix();}applied=false;}
 function rotateWorld(b,q){if(!b?.parent)return;const p=b.parent.getWorldQuaternion(new T.Quaternion());b.quaternion.premultiply(p.clone().invert().multiply(q).multiply(p)).normalize();b.updateMatrix();}
 function point(b,child,target){const a=pos(child).sub(pos(b)).normalize(),c=target.clone().sub(pos(b)).normalize();if(a.lengthSq()&&c.lengthSq())rotateWorld(b,new T.Quaternion().setFromUnitVectors(a,c));}
 const actor=new T.Quaternion();
 function actorVec(x,y,z){return new T.Vector3(x,y,z).applyQuaternion(actor);}
 function reach(a,e,w,target,amount,side){
  if(!(a&&e&&w))return null;
  const shoulder=pos(a),elbow=pos(e),wrist=pos(w),l=shoulder.distanceTo(elbow),k=elbow.distanceTo(wrist);
  const path=wrist.clone().lerp(target,amount).sub(shoulder);let d=path.length();if(d<.001)return wrist;
  path.normalize();d=Math.max(Math.abs(l-k)+.001,Math.min(l+k-.001,d));
  let pole=actorVec(side*.9,-.28,.35);pole.addScaledVector(path,-pole.dot(path));if(pole.lengthSq()<.001)pole=actorVec(side,.0,0);pole.normalize();
  const h=(l*l-k*k+d*d)/(2*d),elbowTarget=shoulder.clone().addScaledVector(path,h).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-h*h)));
  const wristTarget=shoulder.clone().addScaledVector(path,d);
  point(a,e,elbowTarget);point(e,w,wristTarget);
  return pos(w);
 }
 function apply(gripTarget,amount,attack,gripDirection,twist=0){
  clear();if(!hand)return gripTarget.clone();
  for(const {b,q} of bones)q.copy(b.quaternion);applied=true;avatar.getWorldQuaternion(actor);
  const a=clamp(amount);
  // Bring the free hand up in a small counterbalance as he readies the key.
  if(armL&&foreL&&handL&&attack>0){
   const p=avatar.getWorldPosition(new T.Vector3()).add(actorVec(.24,.81,.07-.08*attack));
   reach(armL,foreL,handL,p,attack*.95,1);
  }
  // Place the palm around the shaft; the prop is attached to the actual wrist.
  const finger=actorVec(.77,-.04,.12).normalize();
  const oldFinger=pos(hand).sub(pos(fore)).normalize();
  const target=gripTarget.clone().addScaledVector(finger,-.040);
  const wrist=reach(arm,fore,hand,target,a,-1)??target;
  const now=pos(hand).sub(pos(fore)).normalize();
  if(now.lengthSq())rotateWorld(hand,new T.Quaternion().setFromUnitVectors(now,now.clone().lerp(finger,a).normalize()));
  // Turn the grasping hand around the key shaft without retracting the arm.
  if(twist&&gripDirection?.lengthSq())rotateWorld(hand,new T.Quaternion().setFromAxisAngle(gripDirection.clone().normalize(),-twist));
  return wrist.clone().addScaledVector(finger,.040*a);
 }
 // Lantern is the avatar's expressive head. Use the actual key position in
 // world coordinates, not the camera direction, then gently blend to rest.
 function lookAt(target,weight=1){
  if(!lantern?.parent||!applied||weight<=0)return null;
  avatar.getWorldQuaternion(actor);
  const origin=pos(lantern).add(actorVec(0,.117,0));
  const delta=target.clone().sub(origin).applyQuaternion(actor.clone().invert());
  if(delta.lengthSq()<1e-6)return null;
  const yaw=Math.max(-1.40,Math.min(1.40,Math.atan2(delta.x,delta.z)));
  const pitch=Math.max(-.60,Math.min(1.14,-Math.atan2(delta.y,Math.hypot(delta.x,delta.z))));
  const facing=actor.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0,'YXZ')));
  const local=lantern.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(facing);
  lantern.quaternion.slerp(local,clamp(weight)).normalize();lantern.updateMatrix();lantern.updateMatrixWorld(true);
  return {yaw,pitch,weight:clamp(weight)};
 }
 return {clear,apply,lookAt};
}
export function poseKey(state,base,wall){
 const t=state.t,a=state.timing??UNLOCK_TIMING,side=-.12;
 // Coordinates relative to the avatar, whose +Z is the crack direction.
 const page=new T.Vector3(side,.60,.25),raised=new T.Vector3(side,.60+KEY_REACH*.93,.25);
 const rise=ramp(t,a.rise,a.risingDone);
 const grip=page.clone().lerp(raised,rise);
 let axis=new T.Vector3(0,-1,0),scale=state.reveal;
 if(t>=a.grasp){
  const pulled=new T.Vector3(side,1.29,.16);
  grip.lerp(pulled,state.pull);
  const ready=new T.Vector3(side,.96,.08);
  grip.lerp(ready,state.ready);
  const thrust=new T.Vector3(side,1.045,.34);
  grip.lerp(thrust,state.thrust);
  const tilt=state.pull*.38+state.ready*.88;
  axis.set(0,-Math.cos(tilt*Math.PI*.5),Math.sin(tilt*Math.PI*.5)).normalize();
  // Small upward angle lets the key meet the tall branching crack.
  if(state.thrust>0)axis.set(0,.12*state.thrust,Math.sqrt(1-.0144*state.thrust*state.thrust));
 }
 return {grip,axis,scale,twist:Math.PI/4*(state.twist??0),reach:state.reach*(1-ramp(t,a.release,a.release+.53))};
}

// After the key is pulled free, it travels visibly from the last grip to
// the real page surface. Shrink only while in flight, tip-first into the page.
export function returnKeyPose(start,page,amount){
 const u=clamp(amount),scale=1-smooth((u-.12)/.88);
 const axis=start.axis.clone().lerp(new T.Vector3(0,-1,0),smooth(u)).normalize();
 const landing=page.clone().add(new T.Vector3(0,KEY_REACH*scale+.012,0));
 const grip=start.grip.clone().lerp(landing,smooth(u));
 grip.y+=.32*Math.sin(Math.PI*u);
 return {grip,axis,scale,twist:start.twist*(1-smooth(u))};
}
