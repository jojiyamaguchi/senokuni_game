// Each new recovered conversation is recorded in the guidebook after the
// dialogue closes. Wall cracks wait for the writing animation to finish.
export const CRACK_LINE='おっと！今魔法の壁のどこかにヒビが入ったのではないですか？';
export const MISCHIEF_CRACK_LINE='やれやれ…ヒビからずいぶん遠くに来ちゃいましたが、割れたみたいですよー…。ふぅ。';
export const CRACK_AFTER_DIALOG=.12, BOOK_REMARK_DELAY=1, WRITING_SECONDS=2.85;
export function makeCrackNarration({learn,onCrack,onRemark,shouldWrite=()=>false,onWriteStart=()=>{},onWriteDone=()=>{},onWriteCancel=()=>{}}){
 const pending=new Set(),remarks=[];
 let quiet=0,writing=null;
 function heard(key,revived){if(revived&&key&&writing?.key!==key)pending.add(key);}
 // A successful touch starts the wall-unlock cutscene. Discard only the delayed
 // crack announcement, not pending knowledge, writing, or the next gate.
 function cancelRemark(){remarks.length=0;}
 function reset(){pending.clear();cancelRemark();quiet=0;if(writing)onWriteCancel();writing=null;}
 function finish(key){if(learn(key,true)){onCrack();remarks.push({time:BOOK_REMARK_DELAY,line:key==='mischiefRescued'?MISCHIEF_CRACK_LINE:CRACK_LINE});}}
 function frame(dt,dialogVisible){
  dt=Math.max(0,dt);
  for(let i=remarks.length-1;i>=0;i--){
   remarks[i].time-=dt;
   if(remarks[i].time<=1e-7){const {line}=remarks.splice(i,1)[0];onRemark(line);}
  }
  if(writing){
   if(dialogVisible)return;
   writing.time=Math.min(WRITING_SECONDS,writing.time+dt);
   if(writing.time+1e-7>=WRITING_SECONDS){const key=writing.key;writing=null;onWriteDone(key);finish(key);quiet=0;}
   return;
  }
  if(dialogVisible||!pending.size){quiet=0;return;}
  quiet+=dt;if(quiet+1e-7<CRACK_AFTER_DIALOG)return;quiet=0;
  while(pending.size){
   const key=pending.values().next().value;pending.delete(key);
   if(shouldWrite(key)){writing={key,time:0};onWriteStart(key);break;}
   finish(key);
  }
 }
 return {heard,frame,reset,cancelRemark,writing:()=>writing?{...writing}:null};
}
