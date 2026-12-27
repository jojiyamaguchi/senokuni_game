// Optional first-juvenile comedy. No knowledge or gate state is modified.
export const CUTE_LINES=['か、かわいい…！','子ガニはすごくかわいい！これも書いときます！重要重要！！'];
export const CUTE_TIMING=Object.freeze({close:.85,land:1.42,flop:1.98,hearts:2.08,rise:4.38,write:5.35,return:9.65,end:10.45});
export const clamp01=x=>Math.max(0,Math.min(1,x));
export const smooth=x=>{x=clamp01(x);return x*x*(3-2*x);};
export function cuteFrame(t){
 const q=CUTE_TIMING,phase=t<q.close?'closing':t<q.land?'falling':t<q.flop?'flopping':t<q.rise?'hearts':t<q.write?'rising':t<q.return?'writing':'returning';
 return {phase,close:smooth(t/q.close),fall:clamp01((t-q.close)/(q.land-q.close))**2,
  flop:smooth((t-q.land-.10)/(q.flop-q.land-.10)),rise:smooth((t-q.rise)/(q.write-q.rise)),writeTime:Math.max(0,t-q.write),writeDuration:q.return-q.write,
  returnAmount:smooth((t-q.return)/(q.end-q.return)),line:t>=q.hearts&&t<q.rise?0:t>=q.write&&t<q.return?1:-1,done:t>=q.end};
}
// Geometry-independent placement of translucent, rising and gently pulsing hearts.
export function cuteHearts(t){
 return Array.from({length:7},(_,i)=>{
  const u=(t-CUTE_TIMING.hearts-i*.26)/1.35;
  return {visible:u>0&&u<1,x:(i%2?1:-1)*(.08+.045*(i%3))+Math.sin(u*4+i*2.4)*.12,y:.14+u*.72,z:Math.sin(i*2.4)*.12,
   opacity:Math.max(0,Math.sin(Math.PI*clamp01(u)))*.74,scale:(.75+.22*Math.sin(u*10+i))*Math.min(1,Math.max(0,u)*9)};
 });
}
