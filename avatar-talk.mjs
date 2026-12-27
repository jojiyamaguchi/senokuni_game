import {Euler,Quaternion} from './vendor/three.module.js';
const ease=x=>{const y=Math.max(0,Math.min(1,x));return y*y*(3-2*y);};

// Add a readable upper-body performance over every existing locomotion clip.
// The lantern, feet and root are never written.
export function makeAvatarTalk(avatar){
 const names=['Arm','Forearm','Hand'].flatMap(part=>['L','R'].map(side=>part+'.'+side));
 const bones=new Map(names.map(n=>[n,{
  bone:avatar.getObjectByName(n)??avatar.getObjectByName(n.replaceAll('.','')), rest:new Quaternion()
 }]));
 const rotation=new Euler(0,0,0,'YXZ'),parent=new Quaternion(),inv=new Quaternion(),
  actor=new Quaternion(),delta=new Quaternion();
 let applied=false;
 function clear(){
  if(!applied)return;
  for(const {bone,rest} of bones.values())if(bone){
   bone.quaternion.copy(rest);bone.updateMatrix();
  }
  applied=false;
 }
 function apply({style,t,weight},scale=1){
  clear();
  const w=weight*scale;if(w<=0)return;
  avatar.getWorldQuaternion(actor);
  for(const {bone,rest} of bones.values())if(bone)rest.copy(bone.quaternion);
  applied=true;
  function turn(name,x,y,z){
   const bone=bones.get(name)?.bone;if(!bone?.parent)return;
   bone.parent.getWorldQuaternion(parent).invert().multiply(actor);
   inv.copy(parent).invert();
   delta.setFromEuler(rotation.set(x*w,y*w,z*w));
   bone.quaternion.premultiply(parent.multiply(delta).multiply(inv)).normalize();
   bone.updateMatrix();
  }
  for(const side of ['L','R']){
   const s=side==='L'?1:-1;
   if(style==='one-hand'){
    // One high wave, flicking at both the elbow and the wrist.
    const b=Math.sin(t*6*Math.PI),c=Math.sin(t*6*Math.PI-.65);
    if(s===1){
     turn('Arm.L',-.34,.035,1.49+.13*b);
     turn('Forearm.L',-.20,-.17,.64+.34*b);
     turn('Hand.L',-.12,.22,.26*c);
    }else{
     turn('Arm.R',-.22,.06,-.25);turn('Forearm.R',-.18,0,-.10);
    }
   }else if(style==='open-arms'){
    // An opening invitation: little gather forward, then a wide double sweep.
    const sweep=ease((t-.035)/.49),beat=Math.sin(t*4.7*Math.PI);
    turn('Arm.'+side,-.79+.48*sweep,0,s*(.39+.81*sweep+.06*beat));
    turn('Forearm.'+side,-.65+.38*sweep,-s*.09,s*(.10+.12*sweep));
    turn('Hand.'+side,.18,-s*.28,s*.14*beat);
   }else{
    // Two alternating emphases, like bobbing open palms through an explanation.
    const lead=.5+.5*s*Math.sin(t*4*Math.PI-.47);
    turn('Arm.'+side,-.24-.76*lead,-s*.08,s*(.31+.14*lead));
    turn('Forearm.'+side,-.16-.31*lead,0,s*.12);
    turn('Hand.'+side,.10+.17*lead,-s*.15,s*.10*lead);
   }
  }
 }
 return {apply,clear};
}
