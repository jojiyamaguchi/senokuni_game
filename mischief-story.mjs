export const KIDNAP_LINE='すごいや、これ魔法の本だろ？ちょうだい！！ありがとう！バイバイ！！';
export const CRY_LINE='うぇーん、いたいよー！';
export const RETURN_LINE='痛くなくなった…ありがとう。本、返すね。ごめんなさい。';
export const KNOWLEDGE_LINE='ごめんなさい！オイラも背の民だから、争わないでいさぎよくあきらめる！争いをしたらオスガニが出てきて食べられちゃうし！そういう言い伝えだよ！';
export const KNOWLEDGE_KEY='mischiefRescued';
export const KIDNAP_TIMING=Object.freeze({grab:.82,land:1.56,speech:1.74,end:6.8});
export const RETURN_TIMING=Object.freeze({release:.85,arrive:3.55,end:4.7});
export function makeRescueState(){
 let phase='observer',heat=0,time=0;
 function set(p){phase=p;heat=0;time=0;return phase;}
 function update(dt,{mode,illuminated=false}={}){
  dt=Math.max(0,dt);time+=dt;
  if(phase==='chase'&&mode==='cry')set('cry');
  if(phase==='cry'){heat=illuminated?Math.min(.7,heat+dt):Math.max(0,heat-dt*.65);if(heat>=.7)set('returning');}
  if(phase==='returning'&&time>=RETURN_TIMING.end)set('reunited');
  return {phase,time,heat};
 }
 return {set,update,read:()=>({phase,time,heat}),carrying:()=>phase==='chase'||phase==='cry'||(phase==='returning'&&time<RETURN_TIMING.release),talkable:()=>phase==='cry'||phase==='reunited'};
}
