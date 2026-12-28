// Independent eyelid timing. The two eye joints are weighted only to the eyes.
// The idle/recovery/quake animation mixer may update them on any frame;
// apply this layer afterwards so every motion can blink.
export const BLINK_PERIOD=5, BLINK_DURATION=.18;
export function makeResidentBlink(root,report=()=>{}){
 const eyes=['Blink.L','Blink.R'].map(n=>root.getObjectByName(n)??root.getObjectByName(n.replaceAll('.',''))).filter(Boolean);
 let elapsed=0,count=0;
 return {frame(dt){
  if(!eyes.length)return;
  elapsed+=Math.max(0,Number.isFinite(dt)?dt:0);
  const cycles=Math.floor(elapsed/BLINK_PERIOD),phase=elapsed-cycles*BLINK_PERIOD;
  const closure=cycles>0&&phase<BLINK_DURATION?Math.sin(Math.PI*phase/BLINK_DURATION):0;
  const scale=1-.96*closure;
  for(const eye of eyes){eye.scale.y=scale;eye.updateMatrix();}
  if(cycles>count){count=cycles;report(count);}
 },count:()=>count};
}
