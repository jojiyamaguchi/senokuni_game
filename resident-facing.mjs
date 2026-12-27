// Stationary standing residents turn in place to the person speaking to them.
// Seated residents never change their pose or root heading.
export function makeResidentFacing(root,seated=false,returnHome=false){
 const initial=root.rotation.y;
 let tracking=false,target=null;
 function bearing(player){
  if(!player)return null;
  const dx=player.x-root.position.x,dz=player.z-root.position.z;
  if(Math.hypot(dx,dz)<.05)return null;
  return Math.atan2(dx,dz);
 }
 function begin(player){
  if(seated)return;
  const angle=bearing(player);if(angle===null)return;
  tracking=true;target=angle;
 }
 function stop(){tracking=false;if(returnHome&&!seated)target=initial;}
 function reset(){tracking=false;target=null;root.rotation.y=initial;}
 function frame(dt,player,blocked=false){
  if(seated||blocked||target===null||!(dt>0))return;
  if(tracking){
   const d=player?Math.hypot(player.x-root.position.x,player.z-root.position.z):Infinity;
   if(d>3.1)stop();
   else{const angle=bearing(player);if(angle!==null)target=angle;}
  }
  const delta=Math.atan2(Math.sin(target-root.rotation.y),Math.cos(target-root.rotation.y));
  const increment=Math.min(Math.abs(delta),Math.min(7.5*dt,Math.max(.025,Math.abs(delta))*(1-Math.exp(-13*dt))));
  if(Math.abs(delta)<.008){root.rotation.y=target;if(!tracking)target=null;}
  else root.rotation.y+=Math.sign(delta)*increment;
 }
 return {begin,stop,reset,frame};
}
