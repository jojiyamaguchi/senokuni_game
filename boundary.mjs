import {Raycaster,Vector3,Matrix3} from './vendor/three.module.js';

// Only an open, approximately level surface beyond the walkable data counts
// as an unfinished edge. Nearby walls, fences and actual ledges do not.
export function makeBoundaryProbe(town){
 const meshes=[];
 town.updateMatrixWorld(true);
 town.traverse(o=>{if(o.isMesh&&o.visible&&!/^WalkSurface/i.test(o.name)){
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
  if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
  meshes.push(o);
 }});
 const ray=new Raycaster(),origin=new Vector3(),dir=new Vector3(),normal=new Vector3(),mat=new Matrix3(),down=new Vector3(0,-1,0);
 return (x,y,z,dx,dz)=>{
  const l=Math.hypot(dx,dz);if(l<.0001)return null;
  const u=dx/l,v=dz/l;dir.set(u,0,v);
  ray.near=.027;ray.far=.68;
  for(const h of [.26,.67,1.10]){
   origin.set(x,y+h,z);ray.set(origin,dir);
   for(const hit of ray.intersectObjects(meshes,false)){
    if(!hit.face)continue;
    normal.copy(hit.face.normal).applyNormalMatrix(mat.getNormalMatrix(hit.object.matrixWorld));
    if(Math.abs(normal.y)<.76)return {kind:'solid',x:hit.point.x,y,z:hit.point.z};
   }
  }
  // Sample more than one point beyond the feet so a narrow curb or a
  // round trim band cannot be mistaken for missing ground.
  ray.near=.02;ray.far=3.3;
  let used=0,flat=0,jump=0;
  for(const d of [.34,.58,.87]){
   origin.set(x+u*d,y+1.42,z+v*d);ray.set(origin,down);
   const hit=ray.intersectObjects(meshes,false).find(q=>{
    if(!q.face)return false;
    return Math.abs(normal.copy(q.face.normal).applyNormalMatrix(mat.getNormalMatrix(q.object.matrixWorld)).y)>.55;
   });
   if(hit){
    used++;
    if(Math.abs(hit.point.y-y)<=.32)flat++;
    else jump++;
   }
  }
  if(flat>=2&&flat>=jump)return {kind:'limit',x:x+u*.53,y,z:z+v*.53};
  return {kind:'drop',x:x+u*.43,y,z:z+v*.43,groundFound:used>0};
 };
}
