const keysByName={
 ArrowUp:'ArrowUp',ArrowDown:'ArrowDown',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',
 shift:'Shift',w:'KeyW',a:'KeyA',s:'KeyS',d:'KeyD',e:'KeyE',r:'KeyR',f:'KeyF'
};
const relevant=new Set([...Object.values(keysByName),'ShiftLeft','ShiftRight']);
export function createMovementInput(){
 const down=new Set();let shift=false;
 return {
  clear(){down.clear();shift=false;},
  update(e,pressed){
   const code=relevant.has(e.code)?e.code:keysByName[e.key]??keysByName[e.key?.toLowerCase()];
   if(code&&/^Shift/.test(code)){
    if(pressed)down.add(code);else {down.delete(code);if(code==='Shift'){down.delete('ShiftLeft');down.delete('ShiftRight');}}
   }
   const hasState=typeof e.getModifierState==='function'||typeof e.shiftKey==='boolean';
   if(hasState){
    shift=!!(e.shiftKey||e.getModifierState?.('Shift'));
    if(!shift&&!(pressed&&code?.startsWith('Shift')))for(const k of ['Shift','ShiftLeft','ShiftRight'])down.delete(k);
   }else if(code?.startsWith('Shift'))shift=pressed;
   if(code&&!/^Shift/.test(code)){if(pressed)down.add(code);else down.delete(code);}
   return code;
  },
  read(toggle=false){
   const is=(a,b)=>down.has(a)||down.has(b),x=+is('KeyD','ArrowRight')-+is('KeyA','ArrowLeft'),z=+is('KeyW','ArrowUp')-+is('KeyS','ArrowDown');
   return {x,z,run:toggle||shift||is('ShiftLeft','ShiftRight')||down.has('Shift')};
  }
 };
}
