import {makeProgress,STAGES} from './progress.mjs?v=118-public';
import {RESIDENTIAL_AREAS,ARCHITECT_CRACK,ARCHITECT_DECLARATION,LEFT_CARPENTER_CRACK,RIGHT_CARPENTER_CRACK,LEFT_CARPENTER_DECLARATION,RIGHT_CARPENTER_DECLARATION,RESIDENTIAL_WOMAN_CRACK,RESIDENTIAL_WOMAN_DECLARATION,FARM_STAIR_CRACK,MISCHIEF_DECLARATION} from './residential-stages.mjs?v=100';
import {FARM_AREAS,FARM_GUIDE_CRACK,FARM_GUIDE_DECLARATION,FARM_BRUSHER_CRACK,FARM_BRUSHER_DECLARATION,FARM_CARE_CRACK,FARM_CARE_DECLARATION,FARM_LEVEL} from './farm-stages.mjs?v=4';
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
// On the residential terrace the already-open plaza polygons sit a floor
// above the walkway. They must not grant access to the northern housing.
const UPPER_STAGES=STAGES.slice(0,6);
const AREA_LIST=[STARTER_AREA,NORTHEAST_AREA,NORTH_BENCH_AREA,TWINS_AREA,WEST_PLAZA_AREA,SOUTHWEST_AREA,[HEAD_RESIDENTIAL_AREA,HEAD_RESIDENTIAL_EAST,HEAD_RESIDENTIAL_WEST]];
const areaParts=AREA_LIST.map(a=>Array.isArray(a[0][0])?a:[a]);
const GATE_IDS=[...UPPER_STAGES.map(s=>s.id),'frontier'];
const GATE_CRACKS=[STARTER_CRACK,NORTHEAST_CRACK,TWINS_CRACK,WEST_PLAZA_CRACK,SOUTHWEST_CRACK,SOUTH_STAIRS_CRACK,null];
const DECLARATIONS={northeast:{declaration:NORTHEAST_DECLARATION},northBench:{declaration:NORTH_BENCH_DECLARATION,declarationHold:11.5},twins:{declaration:TWINS_DECLARATION,declarationHold:10.5},westPlaza:{declaration:ELDER_DECLARATION,declarationHold:6.5},southwest:{declaration:SCHOLAR_DECLARATION,declarationHold:7.8},architectCrew:{declaration:ARCHITECT_DECLARATION,declarationHold:10.5},leftCarpenterCrew:{declaration:LEFT_CARPENTER_DECLARATION,declarationHold:10.5},rightCarpenterCrew:{declaration:RIGHT_CARPENTER_DECLARATION,declarationHold:8.5},residentialWoman:{declaration:RESIDENTIAL_WOMAN_DECLARATION,declarationHold:8.5},mischiefChase:{declaration:MISCHIEF_DECLARATION,declarationHold:11.5},farmGuide:{declaration:FARM_GUIDE_DECLARATION,declarationHold:7.2},farmBrusher:{declaration:FARM_BRUSHER_DECLARATION,declarationHold:9.5},farmCare:{declaration:FARM_CARE_DECLARATION,declarationHold:11.5}};
const edgesOf=area=>area.map((a,i)=>[a,area[(i+1)%area.length]]);
// Partition shared edges at every neighboring vertex and assign ownership
// once. This makes partial shared boundaries vanish as soon as both sides
// become accessible, without leaving an invisible collider or duplicate mesh.
function partitionEdges(partsList){const vertices=partsList.flat(2),owned=new Set();
return partsList.map(parts=>parts.flatMap(edgesOf).flatMap(([a,b])=>{
 const dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz;
 // Polygon vertices are rounded independently when regions are clipped.
 // Compare the perpendicular *distance* (not unscaled cross product),
 // and retain the shared vertex itself rather than re-projecting it.
 const length=Math.sqrt(l2);if(length<1e-6)return [];
 const pts=[{t:0,p:a},{t:1,p:b},...vertices.flatMap(p=>{
  const [x,z]=p,t=((x-a[0])*dx+(z-a[1])*dz)/l2;
  return t>1e-7&&t<1-1e-7&&Math.abs((x-a[0])*dz-(z-a[1])*dx)/length<1e-5?[{t,p}]:[];
 })].sort((a,b)=>a.t-b.t).filter((v,i,all)=>!i||v.t-all[i-1].t>1e-7);
 return pts.slice(1).flatMap((q,i)=>{
  const edge=[pts[i].p,q.p].map(p=>p.map(x=>+x.toFixed(6)));
  // A multi-part district can have shared edges inside that same district.
  // These aren't magic walls, even when the district is the final frontier.
  if(parts.length>1){const [[a,b],[c,d]]=edge,L=Math.hypot(c-a,d-b),x=(a+c)/2,z=(b+d)/2,nx=-(d-b)/L*.08,nz=(c-a)/L*.08;const inside=(X,Z)=>parts.some(poly=>poly.every(([px,pz],i)=>{const [qx,qz]=poly[(i+1)%poly.length];return (qx-px)*(Z-pz)-(qz-pz)*(X-px)>=-1e-7;}));if(inside(x+nx,z+nz)&&inside(x-nx,z-nz))return [];}
  const key=edge.map(v=>v.join(',')).sort().join('|');
  if(owned.has(key))return [];owned.add(key);return [edge];
 });
}));}
const edgePools=partitionEdges(areaParts),lowerParts=RESIDENTIAL_AREAS.map(a=>Array.isArray(a[0][0])?a:[a]),lowerEdgePools=partitionEdges(lowerParts);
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
export function makeStarterGate(nav,progress=makeProgress({storage:null}),treehouseLock=null){
 const state=()=>progress.gateState('starter');
 const unlockedCount=()=>{const i=UPPER_STAGES.findIndex(s=>progress.gateState(s.id)!=='open');return Math.min(AREA_LIST.length,i<0?UPPER_STAGES.length+1:i+1);};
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
 const LOWER_IDS=['architectCrew','leftCarpenterCrew','rightCarpenterCrew','residentialWoman','mischiefChase','residentialFrontier'];
 const LOWER_CRACKS=[ARCHITECT_CRACK,LEFT_CARPENTER_CRACK,RIGHT_CARPENTER_CRACK,RESIDENTIAL_WOMAN_CRACK,FARM_STAIR_CRACK,null];
 const lowerCount=()=>{if(progress.gateState('southwest')!=='open')return 0;const i=LOWER_IDS.findIndex(id=>progress.gateState(id)!=='open');return i<0?RESIDENTIAL_AREAS.length:i+1;};
 const lowerFrontierOpen=()=>lowerCount()>0;
 const lowerLevel=y=>Number.isFinite(y)&&y<-.55&&lowerFrontierOpen();
 // The southern plaza staircase passes ABOVE the new north-south wall.
 // Permit only its real elevated tread corridor, never the ground underneath.
 const southStairWay=[[-8.1315,-.01,29.4993],[-4.401,-1.3433,29.3204],[-1.7261,-2.6767,28.9882],[1.4282,-4.01,28.3659],[4.5291,-5.3433,27.5171],[7.0718,-6.6767,26.6223],[10.491,-8.01,25.1198],[12.8697,-9.3433,23.8519],[16.0233,-10.6767,21.8511],[18.1837,-12.01,20.2391],[19.7,-13.01,19.35]];
 function onSouthStair(x,z,y){
  if(!lowerFrontierOpen()||y< -12.67||y>.16)return false;
  for(let i=1;i<southStairWay.length;i++){const [a,h,b]=southStairWay[i-1],[c,H,d]=southStairWay[i],dx=c-a,dz=d-b,t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1);if(Math.hypot(x-a-dx*t,z-b-dz*t)<2.05&&Math.abs(y-(h+(H-h)*t))<.52)return true;}
  return false;
 }
 const lowerRawAllows=(x,z)=>lowerParts.slice(0,lowerCount()).some(parts=>parts.some(a=>inArea(a,x,z)));
 function lowerSeparates([a,b],[c,d]){
  const dx=c-a,dz=d-b,L=Math.hypot(dx,dz);if(L<.001)return false;
  const x=(a+c)/2,z=(b+d)/2,nx=-dz/L*.08,nz=dx/L*.08;
  return lowerRawAllows(x+nx,z+nz)!==lowerRawAllows(x-nx,z-nz);
 }
 let lowerAt=-1,lowerEdges=[];
 function lowerSolidEdges(){const count=lowerCount();if(lowerAt!==count){lowerAt=count;lowerEdges=lowerEdgePools.flat().filter(e=>lowerSeparates(...e));}return lowerEdges;}
 const farmParts=FARM_AREAS.map(a=>Array.isArray(a[0][0])?a:[a]),farmEdgePools=partitionEdges(farmParts);
 const farmCount=()=>progress.gateState('mischiefChase')==='open'?(progress.gateState('farmGuide')==='open'?(progress.gateState('farmBrusher')==='open'?(progress.gateState('farmCare')==='open'?4:3):2):1):0;
 const farmRawAllows=(x,z)=>farmParts.slice(0,farmCount()).some(parts=>parts.some(a=>inArea(a,x,z)));
 function farmSeparates([a,b],[c,d]){const dx=c-a,dz=d-b,L=Math.hypot(dx,dz);if(L<.001)return false;const x=(a+c)/2,z=(b+d)/2,nx=-dz/L*.08,nz=dx/L*.08;return farmRawAllows(x+nx,z+nz)!==farmRawAllows(x-nx,z-nz);}
 let farmAt=-1,farmEdges=[];
 function farmSolidEdges(){const count=farmCount();if(farmAt!==count){farmAt=count;farmEdges=farmEdgePools.flat().filter(e=>farmSeparates(...e));}return farmEdges;}
 const farmLevel=y=>Number.isFinite(y)&&y<=FARM_LEVEL;
 const revision=()=>unlockedCount()*128+lowerCount()*8+farmCount();
 function allows(x,z,margin=0,y=0){
  if(treehouseLock&&!treehouseLock.allows(x,z,margin,y))return false;
  if(onSouthStair(x,z,y))return true;
  if(farmLevel(y))return farmRawAllows(x,z)&&(!margin||!farmSolidEdges().some(e=>distance(x,z,e)<margin-1e-7));
  if(lowerLevel(y))return lowerRawAllows(x,z)&&(!margin||!lowerSolidEdges().some(e=>distance(x,z,e)<margin-1e-7));
  return rawAllows(x,z)&&(!margin||!solidEdges().some(e=>distance(x,z,e)<margin-1e-7));
 }
 function canMove(x,z,X,Z,margin=.2,y=0,Y=y){
  if(treehouseLock&&!treehouseLock.canMove(x,z,X,Z,margin,y,Y))return false;
  if(onSouthStair(x,z,y)||onSouthStair(X,Z,Y))return allows(x,z,0,y)&&allows(X,Z,0,Y);
  if(farmLevel(y)||farmLevel(Y)){
   if(!allows(x,z,0,y)||!allows(X,Z,0,Y))return false;
   if(farmLevel(y)&&farmLevel(Y))return !farmSolidEdges().some(e=>crosses(x,z,X,Z,e)||(distance(X,Z,e)<margin-1e-6&&distance(X,Z,e)<distance(x,z,e)+1e-6));
   return true;
  }
  if(lowerLevel(Y)){
   if(!lowerRawAllows(X,Z))return false;
   if(Math.max(y,Y)<-.55)return !lowerSolidEdges().some(e=>crosses(x,z,X,Z,e)||(distance(X,Z,e)<margin-1e-6&&distance(X,Z,e)<distance(x,z,e)+1e-6));
  }
  if(!rawAllows(X,Z))return false;
  if(Math.max(y,Y)<-.55||Math.min(y,Y)>MAGIC_WALL_HEIGHT+.18)return true;
  return !solidEdges().some(e=>crosses(x,z,X,Z,e)||(distance(X,Z,e)<margin-1e-6&&distance(X,Z,e)<distance(x,z,e)+1e-6));
 }
 function canInteract(x,z,X,Z,y=0,Y=y){
  return allows(X,Z,0,Y)&&canMove(x,z,X,Z,0,y,Y);
 }
 function learn(key,revived){
  if(!revived||!key)return false;
  progress.recordTalk(key,true);progress.markWritten(key);
  const id=activeId();return !!id&&progress.crack(id);
 }
 function tryTouch(x,z,X,Z,y=0){
  const id=activeId();if(!id||activeState()!=='cracked')return false;
  const c=id==='farmGuide'?FARM_GUIDE_CRACK:id==='farmBrusher'?FARM_BRUSHER_CRACK:id==='farmCare'?FARM_CARE_CRACK:LOWER_IDS.includes(id)?LOWER_CRACKS[LOWER_IDS.indexOf(id)]:GATE_CRACKS[GATE_IDS.indexOf(id)];if(!c||Math.abs(y-(c.level??0))>.6)return false;
  const nx=c.nx??0,nz=c.nz??1,dx=X-c.x,dz=Z-c.z;
  const tangent=dx*nz-dz*nx,normal=dx*nx+dz*nz;
  if(Math.abs(tangent)>.93||Math.abs(normal)>.33||(X-x)*nx+(Z-z)*nz>.0001)return false;
  if(!allows(x,z,.05,y)||(x-c.x)*nx+(z-c.z)*nz<.05)return false;
  return {id,x:c.x,z:c.z,y:(['farmGuide','farmBrusher','farmCare'].includes(id))?farmHeight(c.x,c.z):c.level===undefined?height(c.x,c.z):lowerHeight(c.x,c.z),nx,nz,...DECLARATIONS[id]};

 }
 function height(x,z){return nav.floor(x,z,.03,.85,.85)??.035;}
 function farmHeight(x,z){return nav.floor(x,z,-27.1,.38,.5)??-27.1;}
 function lowerHeight(x,z){return nav.floor(x,z,-13.03,.38,.5)??-13.03;}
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
 // Unlike the upper plaza, the lower paths may run underneath an open
 // upper zone. Slice their own boundary into the actual ground and allow
 // each end to overlap a nearby building/column instead of stopping short.
 function makeLowerSegments(edges,level=-13.03,maxJoin=.65){
  const rows=[];
  for(const [[a,b],[c,d]] of edges){
   const dx=c-a,dz=d-b,len=Math.hypot(dx,dz),n=Math.ceil(len/.08),nx=-dz/len,nz=dx/len;
   const at=t=>[a+dx*t,b+dz*t];
   const sample=t=>{const [x,z]=at(t);return nav.floor(x,z,level,.38,.5);};
   const spans=[];let start=null;
   for(let j=0;j<n;j++){
    const t=(j+.5)/n,h=sample(t),[x,z]=at(t);
    // A walkable center with at least one adjacent floor joins the wall
    // to the actual structure, including the point just before a column.
    const pass=h!==null&&(nav.floor(x+nx*.18,z+nz*.18,h,.3,.36)!==null||nav.floor(x-nx*.18,z-nz*.18,h,.3,.36)!==null);
    if(pass&&start===null)start=j/n;
    if(!pass&&start!==null){spans.push([start,j/n]);start=null;}
   }
   if(start!==null)spans.push([start,1]);
   const joined=[];
   for(const span of spans){const last=joined.at(-1);if(last&&(span[0]-last[1])*len<=maxJoin)last[1]=span[1];else joined.push(span);}
   for(const [lo,hi] of joined){
    // Extend over the non-walkable perimeter by 30 cm to meet the mesh.
    const from=Math.max(0,lo-.30/len),to=Math.min(1,hi+.30/len),count=Math.max(1,Math.ceil((to-from)*len/.24));
    let prevY=sample((lo+hi)/2)??level;
    for(let j=0;j<count;j++){
     const L=from+(to-from)*j/count,R=from+(to-from)*(j+1)/count,[x,z]=at(L),[X,Z]=at(R);
     const y=sample(L)??prevY,Y=sample(R)??y;prevY=Y;rows.push([x,y,z,X,Y,Z]);
    }
   }
  }
  return rows;
 }
 const segmentPools=edgePools.map(e=>makeSegments(e)),segments=segmentPools[0];
 const remaining=rows=>rows.filter(([x,y,z,X,Y,Z])=>separates([x,z],[X,Z]));
 const lowerSegments=lowerEdgePools.map(e=>makeLowerSegments(e));
 const remainingLower=rows=>rows.filter(([x,y,z,X,Y,Z])=>lowerSeparates([x,z],[X,Z]));
 const upperViews=GATE_IDS.map((id,i)=>({
  id,crack:GATE_CRACKS[i],state:()=>id==='frontier'?'locked':progress.gateState(id),height,
  segments:segmentPools[i],remainingSegments:()=>remaining(segmentPools[i]),boundaryRevision:revision,available:()=>unlockedCount()>i
 }));
 const lowerViews=LOWER_IDS.map((id,i)=>({id,crack:LOWER_CRACKS[i],state:()=>id==='residentialFrontier'?'locked':progress.gateState(id),height:lowerHeight,segments:lowerSegments[i],remainingSegments:()=>remainingLower(lowerSegments[i]),boundaryRevision:revision,available:()=>lowerCount()>i}));
 const farmSegments=farmEdgePools.map((es,i)=>makeLowerSegments(es,-27.1,i===1||i===2?2.1:.65));
 const remainingFarm=rows=>rows.filter(([x,y,z,X,Y,Z])=>farmSeparates([x,z],[X,Z]));
 const farmViews=['farmGuide','farmBrusher','farmCare','farmFrontier'].map((id,i)=>({id,crack:[FARM_GUIDE_CRACK,FARM_BRUSHER_CRACK,FARM_CARE_CRACK,null][i],state:()=>i<3?progress.gateState(id):'locked',height:farmHeight,segments:farmSegments[i],remainingSegments:()=>remainingFarm(farmSegments[i]),boundaryRevision:revision,available:()=>farmCount()>i}));
 // A second stair leads to the as-yet-locked northern farm. Show the
 // real altitude boundary there too, rather than an invisible stop.
 const northFarmStairView={id:'northFarmStair',crack:null,state:()=> 'locked',height:()=>-25.5,segments:[[-46.83,-25.5,-77.0,-45.78,-25.5,-75.28]],remainingSegments:()=>[],boundaryRevision:revision,available:()=>farmCount()>0};
 const views=[...upperViews.slice(0,6),...lowerViews.slice(0,-1),farmViews[0],upperViews[6],lowerViews.at(-1),farmViews[1],farmViews[2],farmViews[3],northFarmStairView];
 const flightNav={floor(x,z,y,up,down,highest){
  const h=nav.floor(x,z,y,up,down,highest);
  if(!allows(x,z,.28,h??y))return null;
  if(h!==null&&h>-.55&&h<MAGIC_WALL_HEIGHT+.18&&state()==='open'&&solidEdges().some(e=>distance(x,z,e)<.26))return null;
  return h;
 },constructionBlocked(x,z,y){return !allows(x,z,.28,y)||nav.constructionBlocked(x,z,y);},canFly(x,z,X,Z,y=0,Y=y){return canMove(x,z,X,Z,.27,y,Y);}};
 return {contains,containsNE,allows,canMove,canInteract,learn,tryTouch,breakWall:(id=activeId())=>!!id&&progress.open(id),segments,remainingSegments:views[0].remainingSegments,boundaryRevision:revision,flightNav,state,activeState,activeId,views,isLocked:()=>state()!=='open',height,unlockedCount};
}
