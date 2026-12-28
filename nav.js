import {WALKABLE_ROADS} from './world-geometry-repair-data.mjs?v=126-public';
import {shellClosed} from './shell-closure.mjs?v=55';
import {FARM_NAV_SPEC,FARM_NAV_CELLS} from './farm-nav-repair.mjs?v=1';
// A compact layered grid adds actual GLB-derived terrain, stairs and decks.
 // Legacy authored navigation remains the fast, precise base for the original routes.
export function makeIslandGrid(spec,buffer){
 if(!spec||!buffer)return null;
 const {nx,nz,step,x0,z0,entries}=spec,offsetBytes=(nx*nz+1)*4;
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength!==offsetBytes+entries*2)throw Error('Invalid island navigation grid');
 const offsets=new Uint32Array(buffer,0,nx*nz+1),heights=new Int16Array(buffer,offsetBytes,entries);
 if(offsets[0]!==0||offsets[offsets.length-1]!==entries)throw Error('Invalid island navigation offsets');
 const repaired=new Map();
 if(Object.entries(FARM_NAV_SPEC).every(([k,v])=>spec[k]===v))for(let k=0;k<FARM_NAV_CELLS.length;k+=2)repaired.set(FARM_NAV_CELLS[k],FARM_NAV_CELLS[k+1]/100);
 function candidates(x,z,visit){
  const i=Math.floor((x-x0)/step),j=Math.floor((z-z0)/step);
  if(i<0||j<0||i>=nx||j>=nz)return;
  const cell=j*nx+i;for(let k=offsets[cell];k<offsets[cell+1];k++)visit(heights[k]/100);
  if(repaired.has(cell))visit(repaired.get(cell));
 }
 return {candidates,count:entries+repaired.size};
}
export function makeNav(data,world,grid=null){
 const raw=[...(data.navTriangles||data.triangles||[])];
 if(raw.length&&typeof raw[0]==='number'){
  const f=raw.splice(0);for(let i=0;i+8<f.length;i+=9)raw.push(f.slice(i,i+9));
 }
 world.updateMatrixWorld(true);
 world.traverse(o=>{if(!o.isMesh||!/^WalkSurface/i.test(o.name))return;
  o.visible=false;if(raw.length&&data.navTriangles?.length)return;
  const a=o.geometry.attributes.position,idx=o.geometry.index,m=o.matrixWorld.elements;
  function pos(i){const x=a.getX(i),y=a.getY(i),z=a.getZ(i);return [m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];}
  const n=idx?idx.count:a.count;for(let j=0;j+2<n;j+=3)raw.push([0,1,2].flatMap(k=>pos(idx?idx.getX(j+k):j+k)));
 });
 const size=3,map=new Map();const key=(x,z)=>x+','+z;let count=0;
 for(const [ti,t0] of raw.entries()){const t=t0?.flat?.(2)||[];if(t.length!==9||!t.every(Number.isFinite))continue;
  const [x,y,z,bx,by,bz,cx,cy,cz]=t,ux=bx-x,uz=bz-z,vx=cx-x,vz=cz-z,det=ux*vz-uz*vx;
  if(Math.abs(det)<1e-6)continue;
  const stair=data.stairRibbonRange&&ti>=data.stairRibbonRange[0]&&ti<data.stairRibbonRange[1];
  const item=[x,y,z,ux,uz,vx,vz,by-y,cy-y,1/det,stair];count++;
  for(let i=Math.floor(Math.min(x,bx,cx)/size);i<=Math.floor(Math.max(x,bx,cx)/size);i++)for(let j=Math.floor(Math.min(z,bz,cz)/size);j<=Math.floor(Math.max(z,bz,cz)/size);j++){
   const k=key(i,j);if(!map.has(k))map.set(k,[]);map.get(k).push(item);
  }
 }
 // The authored stair ribbon remains walkable, but the now-open deck
 // slot must not retain an old floor-height candidate from the coarse grid.
 const stairOpenings=data.treehouseStairOpenings??[],tau=Math.PI*2;
 function isDeckOpening(x,z,y){
  for(const o of stairOpenings){if(Math.abs(y-o.top)>.095)continue;const dx=x-o.cx,dz=z-o.cz,r2=dx*dx+dz*dz;if(r2<o.holeInner**2||r2>o.holeOuter**2)continue;const a=((o.direction*(Math.atan2(dz,dx)-o.start))%tau+tau)%tau;if(a<o.span)return true;}return false;
 }
 // The paving is an overlay, not new permission to walk. Correct only
 // a selected residential-tier floor inside the draped road footprint.
 const roadMap=new Map();
 for(const t of WALKABLE_ROADS){
  const [x,y,z,bx,by,bz,cx,cy,cz]=t;
  const ux=bx-x,uz=bz-z,vx=cx-x,vz=cz-z,det=ux*vz-uz*vx;
  if(Math.abs(det)<1e-8)continue;
  const r=[x,y,z,ux,uz,vx,vz,by-y,cy-y,1/det];
  for(let i=Math.floor(Math.min(x,bx,cx)/size);i<=Math.floor(Math.max(x,bx,cx)/size);i++)for(let j=Math.floor(Math.min(z,bz,cz)/size);j<=Math.floor(Math.max(z,bz,cz)/size);j++){
   const k=key(i,j);if(!roadMap.has(k))roadMap.set(k,[]);roadMap.get(k).push(r);
  }
 }
 function roadHeight(x,z,base,h,up,down){
  if(base===null||!((base>=-13.36&&base<=-12.84)||(base>=-27.45&&base<=-26.55)))return base;
  let top=null;
  for(const [ax,ay,az,ux,uz,vx,vz,dy,ey,inv] of roadMap.get(key(Math.floor(x/size),Math.floor(z/size)))||[]){
   const X=x-ax,Z=z-az,u=(X*vz-Z*vx)*inv,v=(ux*Z-uz*X)*inv;
   if(u<-.0001||v<-.0001||u+v>1.0001)continue;
   const y=ay+u*dy+v*ey;if(Math.abs(y-base)>.43)continue;if(top===null||y>top)top=y;
  }
  if(top===null||top-h>up||h-top>down||base>top+.09)return base;
  return top;
 }
 function floor(x,z,h,up=.34,down=.43,highest=false){let nearest=null,best=Infinity,stairNearest=null,stairBest=Infinity;
  for(const [ax,ay,az,ux,uz,vx,vz,dy,ey,inv,stair] of map.get(key(Math.floor(x/size),Math.floor(z/size)))||[]){
   const X=x-ax,Z=z-az,u=(X*vz-Z*vx)*inv,v=(ux*Z-uz*X)*inv;if(u<-.0001||v<-.0001||u+v>1.0001)continue;
   const y=ay+u*dy+v*ey,d=y-h;if(d>up||d< -down||(!stair&&isDeckOpening(x,z,y)))continue;
   if(stair&&Math.abs(d)<stairBest){stairNearest=y;stairBest=Math.abs(d);}
   if(highest?nearest!==null&&y<=nearest:Math.abs(d)>=best)continue;
   nearest=y;best=Math.abs(d);
  }
  // Preserve the authored elevation when raw ground and a sampled floor
  // represent the same surface. Otherwise select the closest valid layer.
  if(highest&&stairNearest!==null)return stairNearest;
  const authored=nearest;
  grid?.candidates(x,z,y=>{
   const d=y-h;if(d>up||d< -down||isDeckOpening(x,z,y))return;
   if(authored!==null&&Math.abs(authored-y)<.08)return;
   if(highest?nearest!==null&&y<=nearest:Math.abs(d)>=best)return;
   nearest=y;best=Math.abs(d);
  });
  return roadHeight(x,z,nearest,h,up,down);
 }
 const posts=data.postObstacles??[];
 const site=data.constructionFence??[];
 function constructionBlocked(x,z,y){
  if(site.length<3||Math.abs(y-site[0][1])>1.1)return false;
  let inside=false;
  for(let i=0,j=site.length-1;i<site.length;j=i++){
   const [ax,,az]=site[i],[bx,,bz]=site[j];
   if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
  }
  return inside;
 }
 function goalFloor(x,z,y){const q=floor(x,z,y,.34,.43,true);if(q===null||shellClosed(x,z,q)||constructionBlocked(x,z,q))return null;
  for(const [ox,oy,oz,r] of posts)if(Math.abs(q-oy)<.45&&(x-ox)**2+(z-oz)**2<r*r)return null;
  for(const [u,v] of [[.07,0],[-.07,0],[0,.07],[0,-.07]])if(floor(x+u,z+v,q,.54,.57)===null)return null;
  return q;
 }
 return {floor,goalFloor,count:count+(grid?.count??0),constructionBlocked,shellClosed};
}
