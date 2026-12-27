export function readStick(dx,dy,radius,running=false){
 const r=Number.isFinite(radius)&&radius>0?radius:1;
 const x=Number.isFinite(dx)?dx/r:0,y=Number.isFinite(dy)?dy/r:0;
 const length=Math.hypot(x,y),scale=Math.max(1,length);
 return {x:x/scale,y:y/scale,run:running?length>.72:length>=.85};
}

// Kick off the action at touch-down, including non-primary fingers.
// A separate browser-generated click must not toggle the same action again.
export function bindTouchAction(button,activate,{now=()=>performance.now(),pointerEvents=typeof globalThis.PointerEvent==='function'}={}){
 const history=[];
 let realMouseAt=-Infinity;
 const enabled=()=>!button.disabled&&button.getAttribute?.('aria-disabled')!=='true';
 function remember(e,c,id){
  history.push({time:now(),x:c?.clientX,y:c?.clientY,id});
  if(history.length>8)history.shift();
  if(e.cancelable)e.preventDefault();
  activate(e);
 }
 function refresh(c,id){
  let rec;
  for(let i=history.length-1;i>=0;i--)if(history[i].id===id){rec=history[i];break;}
  if(!rec)return;
  rec.time=now();rec.x=c.clientX;rec.y=c.clientY;
 }
 function onPointer(e){
  if(e.pointerType==='mouse'){realMouseAt=now();return;}
  if(e.pointerType==='touch'&&enabled())remember(e,e,e.pointerId);
 }
 function onTouch(e){
  if(enabled()&&e.changedTouches?.length){const c=e.changedTouches[0];remember(e,c,c.identifier);}
 }
 function pointerUp(e){if(e.pointerType==='touch')refresh(e,e.pointerId);}
 function touchEnd(e){for(const c of Array.from(e.changedTouches||[]))refresh(c,c.identifier);}
 function onClick(e){
  if(!enabled())return;
  const time=now(),last=history.at(-1);
  const touch=e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents===true;
  if(touch&&last&&time-last.time<=900){if(e.cancelable)e.preventDefault();return;}
  if(e.detail>0&&e.sourceCapabilities?.firesTouchEvents!==false&&last&&realMouseAt<last.time){
   if(history.some(p=>time-p.time<=900&&(!Number.isFinite(e.clientX)||!Number.isFinite(p.x)||Math.hypot(e.clientX-p.x,e.clientY-p.y)<=36))){
    if(e.cancelable)e.preventDefault();return;
   }
  }
  activate(e);
 }
 const type=pointerEvents?'pointerdown':'touchstart',down=pointerEvents?onPointer:onTouch;
 const endType=pointerEvents?'pointerup':'touchend',end=pointerEvents?pointerUp:touchEnd;
 button.addEventListener(type,down,{passive:false});button.addEventListener(endType,end);button.addEventListener('click',onClick);
 return ()=>{button.removeEventListener(type,down);button.removeEventListener(endType,end);button.removeEventListener('click',onClick);};
}
