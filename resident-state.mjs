export function makeResidentState({holdSeconds=.7,reviveSeconds=.82,tiredStumbleSeconds=1.05,bracedStumbleSeconds=.90,initialRevived=false}={}){
 let phase=initialRevived?'revived':'tired',heat=initialRevived?holdSeconds:0,warm=initialRevived?reviveSeconds:0,earned=initialRevived,stumble=null,pendingQuake=false,lastId,wasPulse=false,serial=0,previous=initialRevived?'RevivedIdle':'TiredIdle';
 function snapshot(){
  // Recovery is earned when WarmUp starts, not when its animation ends.
  // Keep phase separate so the animation and quake priority stay unchanged.
  return {phase,revived:earned,heat:Math.min(1,heat/holdSeconds),motion:phase==='warming'?'WarmUp':stumble?.motion??(phase==='revived'?'RevivedIdle':'TiredIdle'),elapsed:phase==='warming'?warm:stumble?.elapsed??0,serial,entered:false};
 }
 function startStumble(){
  const braced=phase==='revived';
  stumble={motion:braced?'BracedStumble':'TiredStumble',elapsed:0,duration:braced?bracedStumbleSeconds:tiredStumbleSeconds};
 }
 function update(dt,{isLit=false,quake=null}={}){
  const step=Number.isFinite(dt)?Math.min(.1,Math.max(0,dt)):0;
  const id=quake&&typeof quake==='object'?(quake.id??quake.start??null):quake;
  let fresh=false;
  if(id===true){fresh=!wasPulse;wasPulse=true;}else{
   wasPulse=false;
   if(typeof id==='number'||typeof id==='string'){fresh=id!==lastId;lastId=id;}
  }
  // Healing during a quake is still meaningful. Once earned, WarmUp is
  // never interrupted or restarted; an overlapping quake is played once
  // after recovery, using the now-healthy resident's bracing motion.
  if(!earned){
   heat=isLit?Math.min(holdSeconds,heat+step):0;
   if(heat+1e-9>=holdSeconds){earned=true;heat=holdSeconds;}
  }
  let restarted=false;
  if(phase==='tired'&&earned){
   pendingQuake=pendingQuake||fresh||!!stumble;
   stumble=null;phase='warming';warm=0;
  }else if(phase==='warming'){
   pendingQuake=pendingQuake||fresh;
   warm+=step;
   if(warm+1e-9>=reviveSeconds){
    warm=reviveSeconds;phase='revived';
    if(pendingQuake){pendingQuake=false;startStumble();}
   }
  }else if(fresh){
   startStumble();restarted=true;
  }else if(stumble){
   stumble.elapsed+=step;
   if(stumble.elapsed+1e-9>=stumble.duration)stumble=null;
  }
  const next=snapshot();
  if(next.motion!==previous||restarted){previous=next.motion;next.serial=++serial;next.entered=true;}
  return next;
 }
 return {update,read:snapshot};
}
