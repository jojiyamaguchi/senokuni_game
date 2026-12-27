import {Euler,Quaternion,Vector3} from 'three';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
const bell=(t,a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)));
export function makeStumble(avatar){
 const names=['Coat','Lantern','Arm.L','Arm.R','Forearm.L','Forearm.R','Hand.L','Hand.R'];
 const items=Object.fromEntries(names.map(name=>{const node=avatar?.getObjectByName(name) ?? avatar?.getObjectByName(name.replaceAll('.',''));return [name,node?{node,q:new Quaternion(),p:new Vector3()}:null];}));
 const e=new Euler(0,0,0,'YXZ'),local=new Quaternion(),parent=new Quaternion(),world=new Quaternion(),inverse=new Quaternion(),actor=new Quaternion(),lift=new Vector3();
 let changes=false;
 function reset(){if(!changes)return;for(const x of Object.values(items))if(x){x.node.quaternion.copy(x.q);x.node.position.copy(x.p);x.node.updateMatrix();}changes=false;}
 function twist(name,x,y,z){const a=items[name];if(!a||!a.node.parent)return;const o=a.node;o.parent.getWorldQuaternion(parent);parent.invert().multiply(actor);inverse.copy(parent).invert();world.setFromEuler(e.set(x,y,z));local.copy(parent).multiply(world).multiply(inverse);o.quaternion.premultiply(local).normalize();o.updateMatrix();}
 function apply(variant,progress,impact=1){
  if(changes)reset();
  const t=clamp(Number(progress)||0,0,1),m=clamp(Number.isFinite(impact)?impact:1,0,1);if(t===0||t===1||!m)return;
  const n=variant==='left'?0:variant==='right'?1:(variant==='brace'||variant==='both')?2:((Math.trunc(Number(variant)||0)%3)+3)%3;
  for(const a of Object.values(items))if(a){a.q.copy(a.node.quaternion);a.p.copy(a.node.position);}changes=true;avatar.getWorldQuaternion(actor);
  const j=bell(t,.01,.105,.17,.37)*m,w=bell(t,.06,.23,.32,.68)*m,r=bell(t,.33,.50,.57,.82)*m,s=bell(t,.61,.72,.78,.96)*m;
  // Big shoulder-level flaps, with offset beats so a left/right catch stays legible.
  const flap=bell(t,.025,.105,.50,.78)*m;
  const beat=phase=>.28+.72*(.5+.5*Math.sin(t*Math.PI*10+phase));
  const flutterL=flap*beat(.10),flutterR=flap*beat(1.48);
  if(n===2){
   const f=bell(t,.05,.19,.43,.76)*m;
   twist('Coat',.174*f-.07*r,.04*r,.038*(j-r));
   twist('Lantern',-.11*f+.05*r,0,-.028*(j-r));
   for(const side of ['L','R']){
    const z=side==='L'?1:-1,b=side==='L'?flutterL:flutterR;
    twist('Arm.'+side,-.76*f-.19*j+.13*s-.20*b,0,z*(.48*f+.13*j+.63*b));
    twist('Forearm.'+side,-.34*f+.12*r-.52*b,0,z*(.11*f+.16*b));
    twist('Hand.'+side,.28*f+.26*b,0,-z*(.08*f+.16*b));
   }
  }else{
   const x=n===0?1:-1,lead=n===0?'L':'R',trail=n===0?'R':'L',b=n===0?flutterL:flutterR,c=n===0?flutterR:flutterL;
   const lean=x*(-.21*w+.082*r-.029*s),pitch=-.073*j+.065*w+.047*r;
   twist('Coat',pitch,x*(.084*j-.048*r),lean);
   twist('Lantern',-.72*pitch,x*(-.065*j+.030*r),-.72*lean);
   twist('Arm.'+lead,-.50*j-.40*w+.19*r-.17*b,x*.11*w,x*(.60*j+.67*w-.13*s+.55*b));
   twist('Forearm.'+lead,-.46*w+.24*r-.49*b,0,x*(.18*j+.15*w+.10*b));
   twist('Hand.'+lead,.28*w-.13*r+.27*b,0,x*(.15*w+.12*b));
   twist('Arm.'+trail,-.20*j+.23*w-.42*r-.13*c,-x*.12*r,-x*(.35*w+.49*r+.50*c));
   twist('Forearm.'+trail,-.31*r-.16*j-.42*c,0,-x*(.17*r+.10*c));
   twist('Hand.'+trail,.21*r+.24*c,0,-x*(.11*r+.12*c));
  }
  // Upper robe only; the planted feet and navigation collider do not move.
  const a=items.Coat;if(a?.node.parent){a.node.parent.getWorldQuaternion(parent);lift.set(0,-.025*(j+w),0).applyQuaternion(actor).applyQuaternion(parent.invert());a.node.position.add(lift);a.node.updateMatrix();}
 }
 return {apply,reset};
}
