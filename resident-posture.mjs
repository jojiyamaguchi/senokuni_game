import {Euler,Quaternion,Vector3} from 'three';

export function fatigueWeight(motion,elapsed,duration){
 if(motion==='TiredIdle')return 1;
 const t=Math.max(0,Math.min(1,elapsed/Math.max(duration,.001)));
 if(motion==='TiredStumble')return 1-.35*Math.sin(Math.PI*t);
 if(motion==='WarmUp')return 1-t*t*(3-2*t);
 return 0;
}

export function relaxedArmWeight(motion,elapsed,duration){
 if(motion!=='TiredStumble')return fatigueWeight(motion,elapsed,duration);
 const t=Math.max(0,Math.min(1,elapsed/Math.max(duration,.001)));
 const smooth=n=>{const u=Math.max(0,Math.min(1,n));return u*u*(3-2*u);};
 // Keep the authored arm swing during the quake, easing in and out of the relaxed idle.
 return 1-smooth(t/.15)*(1-smooth((t-.76)/.24));
}

// Add the exhausted droop to the upper body only, in resident-space axes.
export function makeFatiguePosture(root){
 const get=name=>root.getObjectByName(name)??root.getObjectByName(name.replaceAll('.',''));
 const targets=[['Spine',.19,0],['Chest',.105,.035],['Clav.L',.055,-.07],['Clav.R',.06,.065],['Head',.235,-.035]]
  .map(([name,x,z])=>({b:get(name),x,z,rest:new Quaternion()}))
  .filter(({b})=>b?.parent);
 const arms=['L','R'].flatMap((side,i)=>{
  const upper=get('Upper.'+side),fore=get('Fore.'+side),hand=get('Hand.'+side);
  return [{b:upper,child:fore,sgn:i?-1:1,rest:new Quaternion()},{b:fore,child:hand,sgn:i?-1:1,rest:new Quaternion()}];
 }).filter(({b,child})=>b?.parent&&child);
 const edited=[...targets,...arms];
 const parent=new Quaternion(),actor=new Quaternion(),inv=new Quaternion(),swing=new Quaternion(),turn=new Quaternion(),e=new Euler();
 const base=new Vector3(),from=new Vector3(),down=new Vector3();
 let applied=false;
 function clear(){
  if(!applied)return;
  for(const {b,rest} of edited){b.quaternion.copy(rest);b.updateMatrix();}
  applied=false;
 }
 function apply(w,hang=0){
  clear();
  if(!(w>0||hang>0))return;
  root.getWorldQuaternion(actor);
  for(const {b,x,z,rest} of targets){
   rest.copy(b.quaternion);
   b.parent.getWorldQuaternion(parent).invert().multiply(actor);
   inv.copy(parent).invert();
   swing.setFromEuler(e.set(x*w,0,z*w));
   b.quaternion.premultiply(parent.multiply(swing).multiply(inv)).normalize();
   b.updateMatrix();
  }
  // Align both arm segments toward gravity after the upper body has slumped.
  // A few degrees of clearance prevents the sleeves from sinking into the coat.
  for(const {b,child,sgn,rest} of arms){
   rest.copy(b.quaternion);
   if(hang<=0)continue;
   b.getWorldPosition(base);child.getWorldPosition(from);from.sub(base).normalize();
   down.set(sgn*.065,-1,.022).normalize().applyQuaternion(actor);
   turn.identity().slerp(swing.setFromUnitVectors(from,down),hang);
   b.parent.getWorldQuaternion(parent);
   inv.copy(parent).invert();
   b.quaternion.premultiply(inv.multiply(turn).multiply(parent)).normalize();b.updateMatrix();
  }
  applied=true;
 }
 return {clear,apply};
}
