import {Vector3,Quaternion} from './vendor/three.module.js';

const smooth = x => {const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
const styles=['open-arms','one-hand','alternating'];
const seconds=[2.55,2.45,2.75];

// One gesture per reply. A quake cancels rather than pauses old conversation.
export function makeTalkTiming(random=Math.random,patternCount=2){
 const count=patternCount===3?3:2;
 let current=-1,last=-1,time=0;
 function cancel(){current=-1;time=0;}
 function begin(blocked=false){
  if(blocked)return false;
  if(current!==-1)return true; // Rapid taps should not reset the movement.
  current=last<0?Math.min(count-1,Math.floor(random()*count)):(last+1)%count;
  last=current; time=0; return true;
 }
 function frame(dt,blocked=false){
  if(blocked)cancel();
  if(current===-1)return null;
  const duration=seconds[current];
  time+=Math.max(0,dt);
  if(time>=duration){cancel();return null;}
  return {style:styles[current],t:time/duration,weight:smooth(time/.23)*smooth((duration-time)/.36)};
 }
 return {begin,frame,cancel};
}

export function makeTalkPose(root,{protectedSide=null}={}){
 const get=name=>root.getObjectByName(name)??root.getObjectByName(name.replaceAll('.',''));
 const arms=['L','R'].filter(side=>side!==protectedSide).map(side=>({u:get('Upper.'+side),f:get('Fore.'+side),h:get('Hand.'+side),sign:side==='R'?-1:1}));
 const head=get('Head');
 const edited=[...arms.flatMap(a=>[a.u,a.f]),head].filter(o=>o?.parent).map(b=>({b,rest:new Quaternion()}));
 const a=new Vector3(),b=new Vector3(),c=new Vector3(),wrist=new Vector3(),elbow=new Vector3(),
  axis=new Vector3(),pole=new Vector3(),from=new Vector3(),to=new Vector3();
 const actor=new Quaternion(),parent=new Quaternion(),inv=new Quaternion(),turn=new Quaternion();
 const nodAxis=new Vector3();
 let applied=false;
 function clear(){
  if(!applied)return;
  for(const {b,rest} of edited){b.quaternion.copy(rest);b.updateMatrix();}
  applied=false;
 }
 function point(bone,child,dest){
  bone.getWorldPosition(a);child.getWorldPosition(from);from.sub(a).normalize();
  to.copy(dest).sub(a).normalize();
  turn.setFromUnitVectors(from,to);
  bone.parent.getWorldQuaternion(parent);inv.copy(parent).invert();
  bone.quaternion.premultiply(inv.multiply(turn).multiply(parent)).normalize();bone.updateMatrix();
 }
 function apply({style,t,weight},soft=1){
  if(weight<=0)return;
  root.getWorldQuaternion(actor);
  for(const {b,rest} of edited)rest.copy(b.quaternion);
  applied=true;
  const pulse=Math.sin(2*Math.PI*t);
  for(const {u,f,h,sign} of arms){
   if(!u?.parent||!f?.parent||!h)continue;
   u.getWorldPosition(a);f.getWorldPosition(b);h.getWorldPosition(c);
   const l1=a.distanceTo(b),l2=b.distanceTo(c),len=l1+l2;
   if(l1<.001||l2<.001)continue;
   let x,y,z,mix=weight*soft;
   if(style==='open-arms'){
    // Both palms sweep forward, then far apart.
    const sweep=smooth((t-.07)/.63),beat=Math.sin(5.5*Math.PI*t);
    x=sign*(.42+.40*sweep);y=-.35+.39*sweep+.062*beat;z=.59-.30*sweep;
   }else if(style==='one-hand'){
    if(sign>0){x=.43+.085*Math.sin(6*Math.PI*t);y=-.05+.20*Math.sin(6*Math.PI*t);z=.51;}
    else{x=-.28;y=-.66;z=.45;mix*=.58;}
   }else{
    // Trade the lead hand twice with clear asymmetric poses at each beat.
    const lead=.5+.5*sign*Math.sin(4*Math.PI*t-.56);
    x=sign*(.49-.14*lead);y=-.56+.83*lead;z=.31+.39*lead;
   }
   wrist.set(x,y,z).multiplyScalar(len).applyQuaternion(actor).add(a);
   wrist.lerp(c,1-mix);
   axis.copy(wrist).sub(a);
   const dist=axis.length();
   if(dist<.001)continue;
   axis.divideScalar(dist);
   const reach=Math.min(len-.002,Math.max(Math.abs(l1-l2)+.002,dist));
   wrist.copy(a).addScaledVector(axis,reach);
   const along=(l1*l1-l2*l2+reach*reach)/(2*reach);
   pole.set(sign*.80,-.74,-.38).applyQuaternion(actor);
   pole.addScaledVector(axis,-pole.dot(axis)).normalize();
   // Preserve the idle elbow plane as the wrists leave/return to their pose.
   to.copy(b).sub(a);to.addScaledVector(axis,-to.dot(axis));
   if(to.lengthSq()>1e-7)pole.lerp(to.normalize(),1-mix).normalize();
   elbow.copy(a).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
   point(u,f,elbow);point(f,h,wrist);
  }
  if(head?.parent){
   const nod=(.03+.085*pulse+(style==='one-hand'?.045*Math.sin(6*Math.PI*t):0))*weight*soft;
   nodAxis.set(1,0,0).applyQuaternion(actor);
   head.parent.getWorldQuaternion(parent);inv.copy(parent).invert();
   nodAxis.applyQuaternion(inv);
   head.quaternion.premultiply(turn.setFromAxisAngle(nodAxis,nod)).normalize();head.updateMatrix();
  }
 }
 return {clear,apply};
}
