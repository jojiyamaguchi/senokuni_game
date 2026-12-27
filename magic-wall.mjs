import {makeProgress,STAGES} from './progress.mjs?v=67';
export const MAGIC_WALL_HEIGHT=2.7;
// Keep the clock-tower split and the twins outside to the west. The eastern
// limit sits beyond the actual terrace edge, and the head-side limit is
// just before the southern staircase entrance (z=27.55).
export const STARTER_AREA=Object.freeze([[-16.5,-13],[32,-13],[32,27],[-16.5,27]].map(Object.freeze));
// East of the clock tower, in front of the elderly resident (5.2,-15.6).
export const STARTER_CRACK=Object.freeze({x:4.13,z:-13,minX:2.55,maxX:5.72});
// Northeastern plaza: only the east-side scholar is within the region.
// The library elder to the west and the women to the north remain outside.
export const NORTHEAST_AREA=Object.freeze([[-16.5,-23.4],[32,-23.4],[32,-13],[-16.5,-13]].map(Object.freeze));
export const NORTHEAST_CRACK=Object.freeze({x:-8.3,z:-23.4,minX:-9.89,maxX:-6.71});
export const NORTHEAST_DECLARATION='カニが歩けば「背の国」は揺れる！';
// The northern bench and western twin pocket each have exactly their own
// residents. The library elder and lower districts remain beyond the frontier.
export const NORTH_BENCH_AREA=Object.freeze([[-16.5,-36],[32,-36],[32,-23.4],[-16.5,-23.4]].map(Object.freeze));
export const TWINS_AREA=Object.freeze([[-26,-12],[-16.5,-12],[-16.5,3],[-26,3]].map(Object.freeze));
export const TWINS_CRACK=Object.freeze({x:-16.5,z:-6.2,nx:1,nz:0});
export const NORTH_BENCH_DECLARATION='カニ達は暖かい気候を求めて常に移動している。\n背の国は夜は揺れないらしいけど、どういうわけかここ数日夜も揺れているらしい。住人達は寝不足でグッタリしてるようだ。';
// Behind the seated twins: the west plaza and approach to the library.
export const WEST_PLAZA_AREA=Object.freeze([[-39,-23.4],[-26,-23.4],[-26,3],[-39,3]].map(Object.freeze));
export const WEST_PLAZA_CRACK=Object.freeze({x:-26,z:-2.8,nx:1,nz:0});
export const TWINS_DECLARATION='カニは普段、夜になると脚を畳んで丸くなって眠る。ところが今は浅い海を渡っているため、波に転がされないように昼も夜も歩き続けているらしい！';
// Southwest plaza is the next knowledge zone after the library elder.
export const SOUTHWEST_AREA=Object.freeze([[-39,3],[-16.5,3],[-16.5,27],[-39,27]].map(Object.freeze));
export const SOUTHWEST_CRACK=Object.freeze({x:-36.5,z:3,nx:0,nz:-1});
export const ELDER_DECLARATION='この巨大なカニの正式名称は「タイリクガニ」。その寿命は、少なくとも千年以上にもなる！';
// The next wall sits at the entrance to the head-side stair, not on the cliff.
export const SOUTH_STAIRS_CRACK=Object.freeze({x:-8.3,z:27,nx:0,nz:-1});
export const SCHOLAR_DECLARATION='タイリクガニは、分類学的にはカニよりヤドカリに近い仲間。しかも、巨大化するのはメスだけなのだ！';
export const HEAD_RESIDENTIAL_AREA=Object.freeze([[-53,27],[47,27],[47,55],[-53,55]].map(Object.freeze));
export const HEAD_RESIDENTIAL_EAST=Object.freeze([[32,3],[47,3],[47,27],[32,27]].map(Object.freeze));
export const HEAD_RESIDENTIAL_WEST=Object.freeze([[-53,3],[-39,3],[-39,27],[-53,27]].map(Object.freeze));
const AREA_LIST=[STARTER_AREA,NORTHEAST_AREA,NORTH_BENCH_AREA,TWINS_AREA,WEST_PLAZA_AREA,SOUTHWEST_AREA,[HEAD_RESIDENTIAL_AREA,HEAD_RESIDENTIAL_EAST,HEAD_RESIDENTIAL_WEST]];
const areaParts=AREA_LIST.map(a=>Array.isArray(a[0][0])?a:[a]);
const GATE_IDS=[...STAGES.map(s=>s.id),'frontier'];
const GATE_CRACKS=[STARTER_CRACK,NORTHEAST_CRACK,TWINS_CRACK,WEST_PLAZA_CRACK,SOUTHWEST_CRACK,SOUTH_STAIRS_CRACK,null];
const DECLARATIONS={northeast:{declaration:NORTHEAST_DECLARATION},northBench:{declaration:NORTH_BENCH_DECLARATION,declarationHold:11.5},twins:{declaration:TWINS_DECLARATION,declarationHold:10.5},westPlaza:{declaration:ELDER_DECLARATION,declarationHold:6.5},southwest:{declaration:SCHOLAR_DECLARATION,declarationHold:7.8}};
const edgesOf=area=>area.map((a,i)=>[a,area[(i+1)%area.length]]);
// Partition shared edges at every neighboring vertex and assign ownership
// once. This makes partial shared boundaries vanish as soon as both sides
// become accessible, without leaving an invisible collider or duplicate mesh.
const vertices=areaParts.flat(2),owned=new Set();
const edgePools=areaParts.map(parts=>parts.flatMap(edgesOf).flatMap(([a,b])=>{
 const dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz;
 const ts=[0,1,...vertices.flatMap(([x,z])=>{
  const t=((x-a[0])*dx+(z-a[1])*dz)/l2;
  return t>0&&t<1&&Math.abs((x-a[0])*dz-(z-a[1])*dx)<1e-7?[t]:[];
 })].sort((a,b)=>a-b).filter((t,i,all)=>!i||t-all[i-1]>1e-8);
 return ts.slice(1).flatMap((t,i)=>{
  const edge=[ts[i],t].map(u=>[a[0]+u*dx,a[1]+u*dz].map(x=>+x.toFixed(6)));
  // A multi-part district can have shared edges inside that same district.
  // These aren't magic walls, even when the district is the final frontier.
  if(parts.length>1){const [[a,b],[c,d]]=edge,L=Math.hypot(c-a,d-b),x=(a+c)/2,z=(b+d)/2,nx=-(d-b)/L*.08,nz=(c-a)/L*.08;const inside=(X,Z)=>parts.some(poly=>poly.every(([px,pz],i)=>{const [qx,qz]=poly[(i+1)%poly.length];return (qx-px)*(Z-pz)-(qz-pz)*(X-px)>=-1e-7;}));if(inside(x+nx,z+nz)&&inside(x-nx,z-nz))return [];}
  const key=edge.map(v=>v.join(',')).sort().join('|');
  if(owned.has(key))return [];owned.add(key);return [edge];
 });
}));
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function distance(x,z,edge){
 const [[a,b],[c,d]]=edge,dx=c-a,dz=d-b,u=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1);
 return Math.hypot(x-a-u*dx,z-b-u*dz);
}
function crosses(x,z,X,Z,edge){
 const [[a,b],[c,d]]=edge,dx=X-x,dz=Z-z,ux=c-a,uz=d-b,det=dx*uz-dz*ux;
 if(Math.abs(det)<1e-9)return false;
 const t=((a-x)*uz-(b-z)*ux)/det,u=((a-x)*dz-(b-z)*dx)/det;
 return t>1e-8&&t<=1+1e-8&&u>=-1e-8&&u<=1+1e-8;
}
export function makeStarterGate(nav,progress=makeProgress({storage:null})){
 const state=()=>progress.gateState('starter');
 const unlockedCount=()=>{const i=STAGES.findIndex(s=>progress.gateState(s.id)!=='open');return Math.min(AREA_LIST.length,i<0?STAGES.length+1:i+1);};
 const activeId=()=>progress.next()?.id??null;
 const activeState=()=>activeId()?progress.gateState(activeId()):'open';
 function inArea(area,x,z,margin=0){
  if(!Number.isFinite(x)||!Number.isFinite(z))return false;
  for(let i=0;i<area.length;i++){
   const [a,b]=area[i],[c,d]=area[(i+1)%area.length],dx=c-a,dz=d-b;
   if(dx*(z-b)-dz*(x-a)<margin*Math.hypot(dx,dz)-1e-7)return false;
  }
  return true;
 }
 const contains=(x,z,margin=0)=>inArea(STARTER_AREA,x,z,margin);
 const containsNE=(x,z,margin=0)=>inArea(NORTHEAST_AREA,x,z,margin);
 function rawAllows(x,z){return areaParts.slice(0,unlockedCount()).some(parts=>parts.some(a=>inArea(a,x,z)));}
 function separates([a,b],[c,d]){
  const dx=c-a,dz=d-b,len=Math.hypot(dx,dz);
  if(len<.001)return false;
  const x=(a+c)/2,z=(b+d)/2,nx=-dz/len*.08,nz=dx/len*.08;
  return rawAllows(x+nx,z+nz)!==rawAllows(x-nx,z-nz);
 }
 let boundaryAt=0,edges=[];
 function solidEdges(){
  const count=unlockedCount();
  if(boundaryAt!==count){boundaryAt=count;edges=edgePools.flat().filter(e=>separates(...e));}
  return edges;
 }
 function allows(x,z,margin=0){
  return rawAllows(x,z)&&(!margin||!solidEdges().some(e=>distance(x,z,e)<margin-1e-7));
 }
 function canMove(x,z,X,Z,margin=.2,y=0,Y=y){
  if(!rawAllows(X,Z))return false;
  if(Math.max(y,Y)<-.55||Math.min(y,Y)>MAGIC_WALL_HEIGHT+.18)return true;
  return !solidEdges().some(e=>crosses(x,z,X,Z,e)||(distance(X,Z,e)<margin-1e-6&&distance(X,Z,e)<distance(x,z,e)+1e-6));
 }
 function canInteract(x,z,X,Z,y=0,Y=y){
  return allows(X,Z,0)&&canMove(x,z,X,Z,0,y,Y);
 }
 function learn(key,revived){
  if(!revived||!key)return false;
  progress.recordTalk(key,true);progress.markWritten(key);
  const id=activeId();return !!id&&progress.crack(id);
 }
 function tryTouch(x,z,X,Z,y=0){
  const id=activeId();if(!id||Math.abs(y)>.6||activeState()!=='cracked')return false;
  const c=GATE_CRACKS[GATE_IDS.indexOf(id)];if(!c)return false;
  const nx=c.nx??0,nz=c.nz??1,dx=X-c.x,dz=Z-c.z;
  const tangent=dx*nz-dz*nx,normal=dx*nx+dz*nz;
  if(Math.abs(tangent)>.93||Math.abs(normal)>.33||(X-x)*nx+(Z-z)*nz>.0001)return false;
  if(!allows(x,z,.05)||(x-c.x)*nx+(z-c.z)*nz<.05)return false;
  return {id,x:c.x,z:c.z,y:height(c.x,c.z),nx,nz,...DECLARATIONS[id]};

 }
 function height(x,z){return nav.floor(x,z,.03,.85,.85)??.035;}
 // The area boundary is a logical polygon, not a literal fence along
 // every side. Render only where the polygon cuts a connected upper-terrace
 // walking surface. A building or a cliff already blocks that route.
 // Sampling both sides at the same height also prevents wall strips from
 // appearing above the residential terrace far below.
 function makeSegments(edges,level=.03){
  const rows=[];
  for(const [[a,b],[c,d]] of edges){
   const dx=c-a,dz=d-b,len=Math.hypot(dx,dz),nx=-dz/len,nz=dx/len;
   if(len<.001)continue;
   const n=Math.ceil(len/.24),at=t=>[a+dx*t,b+dz*t];
   function sample(t){
    const [x,z]=at(t),h=nav.floor(x,z,level,.38,.50);
    if(h==null)return null;
    const inFloor=nav.floor(x+nx*.18,z+nz*.18,h,.30,.36);
    const outFloor=nav.floor(x-nx*.18,z-nz*.18,h,.30,.36);
    if(inFloor==null||outFloor==null||Math.abs(inFloor-outFloor)>.36)return null;
    return h;
   }
   // Detect the walkable interval inside each sampling bin; refine its
   // boundaries so the light stops neatly at walls and stair railings.
   for(let j=0;j<n;j++){
    let lo=j/n,hi=(j+1)/n,mid=(lo+hi)/2;const y=sample(mid);
    if(y==null)continue;
    if(sample(lo)==null){let l=lo,r=mid;for(let k=0;k<6;k++){const m=(l+r)/2;if(sample(m)==null)l=m;else r=m;}lo=r;}
    if(sample(hi)==null){let l=mid,r=hi;for(let k=0;k<6;k++){const m=(l+r)/2;if(sample(m)==null)r=m;else l=m;}hi=l;}
    const [x,z]=at(lo),[X,Z]=at(hi);
    if(Math.hypot(X-x,Z-z)>.018)rows.push([x,sample(lo)??y,z,X,sample(hi)??y,Z]);
   }
  }
  return rows;
 }
 const segmentPools=edgePools.map((e,i)=>i===AREA_LIST.length-1?[...makeSegments(e),...makeSegments(e,-13.03)]:makeSegments(e)),segments=segmentPools[0];
 const remaining=rows=>rows.filter(([x,y,z,X,Y,Z])=>separates([x,z],[X,Z]));
 const views=GATE_IDS.map((id,i)=>({
  id,crack:GATE_CRACKS[i],state:()=>id==='frontier'?'locked':progress.gateState(id),height,
  segments:segmentPools[i],remainingSegments:()=>remaining(segmentPools[i]),boundaryRevision:()=>unlockedCount(),available:()=>unlockedCount()>i
 }));
 const flightNav={floor(x,z,y,up,down,highest){
  if(!allows(x,z,.28))return null;
  const h=nav.floor(x,z,y,up,down,highest);
  if(h!==null&&h>-.55&&h<MAGIC_WALL_HEIGHT+.18&&state()==='open'&&solidEdges().some(e=>distance(x,z,e)<.26))return null;
  return h;
 },constructionBlocked(x,z,y){return !allows(x,z,.28)||nav.constructionBlocked(x,z,y);},canFly(x,z,X,Z,y=0,Y=y){return canMove(x,z,X,Z,.27,y,Y);}};
 return {contains,containsNE,allows,canMove,canInteract,learn,tryTouch,breakWall:(id=activeId())=>!!id&&progress.open(id),segments,remainingSegments:views[0].remainingSegments,boundaryRevision:views[0].boundaryRevision,flightNav,state,activeState,activeId,views,isLocked:()=>state()!=='open',height,unlockedCount};
}
