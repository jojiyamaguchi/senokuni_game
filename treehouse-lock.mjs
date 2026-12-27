// Circular purple locks follow the authored spiral centres and tread radii.
// Height-aware: a farming-tier lock never blocks the housing-tier bridge.
export const TREE_LOCK_HEIGHT=2.7;
export const TREE_LOCK_STYLE=Object.freeze({name:'ツリーハウスの魔法の壁',height:TREE_LOCK_HEIGHT,color:'#a75cff',glow:'#a25aff',core:'#b97aff'});
const TAU=2*Math.PI;
const r=(a,b,x,z)=>Math.hypot(x-a,z-b);
const clamp=(a,l,h)=>Math.max(l,Math.min(h,a));
function reachDistance(ax,az,bx,bz,cx,cz){
 const dx=bx-ax,dz=bz-az,d=dx*dx+dz*dz;
 const t=d?clamp(((cx-ax)*dx+(cz-az)*dz)/d,0,1):0;
 return r(cx,cz,ax+t*dx,az+t*dz);
}
export function makeTreehouseLock(route,nav,{isOpen=()=>false,isVisible=()=>true}={}){
 const rings=[];
 for(const opening of route.treehouseStairOpenings??[]){
  const path=route.islandStairPaths?.['樹上住宅 '+opening.id+' | spiral treads'];
  if(!path?.length)continue;
  const {id,cx,cz}=opening,bottom=path[0][1],top=path.at(-1)[1];
  const treadRadius=Math.max(...path.map(([x,,z])=>r(cx,cz,x,z)));
  // The lower base has the same authored 2.30m wide run as the top opening.
  const radius=Math.max(opening.outer+.12,treadRadius+1.15+.12);
  function ground(x,z){
   const y=nav.floor(x,z,bottom-.13,.28,.54);
   if(y!==null&&Number.isFinite(y))return y;
   // A physical obstacle can cover this location. Continue the visual ring
   // on the actual tier plane rather than snap to an overhead tread/deck.
   return bottom-.16;
  }
  const points=Array.from({length:96},(_,i)=>{
   const a=TAU*i/96,x=cx+Math.cos(a)*radius,z=cz+Math.sin(a)*radius;
   return [x,ground(x,z),z];
  });
  const segments=points.map((p,i)=>[...p,...points[(i+1)%points.length]]);
  rings.push({id,cx,cz,bottom,top,radius,segments,path,height:ground});
 }
 const locked=()=>!isOpen();
 function nearLevel(ring,y){return y>=ring.bottom-.70&&y<=ring.bottom+TREE_LOCK_HEIGHT+.23;}
 function canMove(x,z,X,Z,margin=.20,y=0,Y=y){
  if(!locked())return true;
  const m=Math.max(0,margin);
  for(const a of rings){
   const old=r(a.cx,a.cz,x,z),next=r(a.cx,a.cz,X,Z),R=a.radius+m;
   if(old>R&&next>R&&reachDistance(x,z,X,Z,a.cx,a.cz)>R)continue;
   // Base wall: block entry, including a long diagonal chord or descent
   // towards the base from just above it. Egress for existing saves inside
   // a ring is always possible; don't leave a player trapped on reload.
   if(nearLevel(a,y)||nearLevel(a,Y)){
    if(old>=R-1e-6&&reachDistance(x,z,X,Z,a.cx,a.cz)<R-1e-6)return false;
    if(old>=a.radius-.04&&next<old-1e-5&&next<a.radius+m-1e-6)return false;
   }
   // Saved players already inside may come down or escape horizontally,
   // but cannot use the authored ramp to climb beyond the first low step.
   const inFootprint=next<a.radius+1e-6;
   if(inFootprint&&Math.min(y,Y)>=a.bottom-.55&&Y>a.bottom+.22&&Y<=a.top+.20&&Y>y+.003){
    // Limit to genuine spiral radius, not terrain/upper-level paths.
    if(next>=3.1&&next<=5.80&&Math.min(y,Y)<a.top-.34){
     // Confirm the destination sits on this actual helical lane, not
     // just some unrelated terrain or overpassing balcony at the same x,z.
     for(let i=1;i<a.path.length;i++){
      const [px,py,pz]=a.path[i-1],[qx,qy,qz]=a.path[i];
      const dx=qx-px,dz=qz-pz,l=dx*dx+dz*dz;
      const t=l?clamp(((X-px)*dx+(Z-pz)*dz)/l,0,1):0;
      if(Math.hypot(X-px-t*dx,Z-pz-t*dz)<1.27&&Math.abs(Y-py-t*(qy-py))<.25)return false;
     }
    }
   }
  }
  return true;
 }
 function allows(x,z,margin=.20,y=0){
  if(!locked())return true;
  return !rings.some(a=>nearLevel(a,y)&&r(a.cx,a.cz,x,z)<a.radius+Math.max(0,margin));
 }
 const visibleRings=()=>!locked()?[]:rings.filter(a=>isVisible(a));
 const segments= rings.flatMap(a=>a.segments);
 // Use with makeBoundaryLine directly, as these rings have no local crack;
 // each ring disappears only when the shared late-game stage is open.
 return {rings,segments,visibleRings,canMove,canFly:canMove,allows,locked,style:TREE_LOCK_STYLE};
}
