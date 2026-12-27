import {readStick} from './touch-actions.mjs';
/* Touch events on iOS retain the original touch target even when a finger
   leaves the stick. Use the matching identifier, never the other thumb. */
export function bindJoystick(stick,knob,joy,{enabled=()=>true,host=window,doc=document,touchSupported=('ontouchstart' in host)}={}){
 let owner=null;const removers=[];
 function on(target,name,fn,opt){target.addEventListener(name,fn,opt);removers.push(()=>target.removeEventListener(name,fn,opt));}
 function prevent(e){if(e.cancelable)e.preventDefault();}
 function clear(){
  const old=owner;owner=null;joy.id=null;joy.x=joy.y=0;joy.run=false;
  knob.style.transform='';stick.classList.remove('at-run');
  if(old?.kind==='pointer'){try{if(stick.hasPointerCapture(old.id))stick.releasePointerCapture(old.id);}catch{}}
 }
 function steer(point){
  Object.assign(joy,readStick(point.clientX-joy.cx,joy.cy-point.clientY,joy.radius,joy.run));
  knob.style.transform='translate('+joy.x*30+'px,'+(-joy.y*30)+'px)';
  stick.classList.toggle('at-run',joy.run);
 }
 function begin(point,kind,id){
  if(!enabled()||owner)return;
  const box=stick.getBoundingClientRect();if(!box.width)return;
  joy.cx=box.left+box.width/2;joy.cy=box.top+box.height/2;joy.radius=box.width*.34;
  joy.id=id;owner={kind,id};
  if(kind==='pointer'){try{stick.setPointerCapture(id);}catch{/* Window release handlers still catch it. */}}
  steer(point);
 }
 function pointerDown(e){
  if(e.pointerType==='touch'&&touchSupported)return;
  if(!enabled()||e.button>0)return;prevent(e);begin(e,'pointer',e.pointerId);
 }
 function pointerMove(e){
  if(owner?.kind!=='pointer'||owner.id!==e.pointerId)return;
  if(e.pointerType==='mouse'&&e.buttons===0){clear();return;}
  prevent(e);steer(e);
 }
 function pointerEnd(e){if(owner?.kind==='pointer'&&owner.id===e.pointerId)clear();}
 function pointIn(list,id){return Array.from(list||[]).find(t=>t.identifier===id);}
 function touchStart(e){
  if(!enabled())return;
  prevent(e);if(owner)return;
  const t=e.changedTouches?.[0];if(t)begin(t,'touch',t.identifier);
 }
 function touchMove(e){
  if(owner?.kind!=='touch')return;
  if(!pointIn(e.touches,owner.id)){clear();return;}
  const t=pointIn(e.changedTouches,owner.id);
  if(t){prevent(e);steer(t);}
 }
 function touchEnd(e){
  if(owner?.kind!=='touch')return;
  if(pointIn(e.changedTouches,owner.id)||!pointIn(e.touches,owner.id))clear();
 }
 const nonpassive={passive:false,capture:true};
 on(stick,'pointerdown',pointerDown,{passive:false});
 on(host,'pointermove',pointerMove,nonpassive);
 for(const name of ['pointerup','pointercancel'])on(host,name,pointerEnd,true);
 on(stick,'lostpointercapture',pointerEnd);
 if(touchSupported){
  on(stick,'touchstart',touchStart,{passive:false});
  on(host,'touchmove',touchMove,nonpassive);
  on(host,'touchend',touchEnd,true);on(host,'touchcancel',touchEnd,true);
 }
 for(const name of ['blur','pagehide'])on(host,name,clear);
 on(doc,'visibilitychange',()=>{if(doc.hidden)clear();});
 return {release:clear,dispose(){clear();for(const fn of removers)fn();}};
}
