import {WORLD_GEOMETRY_REPAIR as fix} from './world-geometry-repair-data.mjs?v=126-public';
// The compact patch is generated from the exact GLBs. Apply atomically: if a
// future asset has changed, never remove triangles by stale index.
export function repairWorldGeometry(T,roots){
 const nodes=roots.map(root=>{const a=[];root.traverse(o=>{if(o.isMesh)a.push(o);});return a;});
 for(const [key,edit] of Object.entries(fix.edits)){
  const [f,m]=key.split(':').map(Number),mesh=nodes[f]?.[m],index=mesh?.geometry?.index;
  if(!index||index.count!==edit.faces*3)throw Error('World geometry repair does not match the loaded island model');
 }
 for(const [key,edit] of Object.entries(fix.edits)){
  const [f,m]=key.split(':').map(Number),mesh=nodes[f][m],g=mesh.geometry,src=g.index.array,remove=new Set(edit.remove),out=new src.constructor(src.length-remove.size*3);
  let at=0;for(let i=0;i<src.length;i+=3)if(!remove.has(i/3)){out[at++]=src[i];out[at++]=src[i+1];out[at++]=src[i+2];}
  g.setIndex(new T.BufferAttribute(out,1));
 }
 const group=new T.Group();group.name='Repaired roads and residential fixtures';
 const mat=()=>new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.89,metalness:0});
 function meshFor(name,p,n,c,material){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));geometry.setAttribute('normal',new T.Float32BufferAttribute(n,3));geometry.setAttribute('color',new T.Float32BufferAttribute(c,3));geometry.computeBoundingSphere();
  const mesh=new T.Mesh(geometry,material);mesh.name=name;if(name.includes(' road '))mesh.userData.groundDrapedRoad=true;group.add(mesh);
 }
 // The continuous brown ring wins at junctions, then gray paving, then terrain. Separate
 // materials also stop iOS's lower depth precision from causing z-fighting.
 for(const [kind,triangles] of Object.entries(fix.roads)){
  const bins=new Map();
  for(const t of triangles){const key=Math.floor((t[0][0]+t[1][0]+t[2][0])/72)+','+Math.floor((t[0][2]+t[1][2]+t[2][2])/72);if(!bins.has(key))bins.set(key,[]);bins.get(key).push(t);}
  const m=mat();m.polygonOffset=true;m.polygonOffsetFactor=kind==='brown'?-4:-2;m.polygonOffsetUnits=kind==='brown'?-6:-3;
  const col=(kind==='gray'?[75,80,69]:[82,55,27]).map(v=>v/255);
  for(const [key,tri] of bins){const p=[],n=[],c=[];for(const t of tri){const a=new T.Vector3(...t[0]),b=new T.Vector3(...t[1]).sub(a),d=new T.Vector3(...t[2]).sub(a),normal=b.cross(d).normalize().toArray();for(const v of t){p.push(...v);n.push(...normal);c.push(...col);}}meshFor(kind+' road '+key,p,n,c,m);}
 }
 // Merge all the closed window, sill and door boxes into neighborhood batches.
 // Every window frame extends into the host wall instead of floating above it.
 const boxes=new Map(),unit=new T.BoxGeometry(1,1,1).toNonIndexed(),vp=unit.attributes.position,vn=unit.attributes.normal;
 for(const [x,y,z,w,h,d,yaw,r,g,b] of fix.boxes){
  const key=Math.floor(x/24)+','+Math.floor(z/24);
  if(!boxes.has(key))boxes.set(key,{p:[],n:[],c:[]});
  const q=boxes.get(key),s=Math.sin(yaw),co=Math.cos(yaw),color=[r/255,g/255,b/255];
  for(let i=0;i<vp.count;i++){const X=vp.getX(i)*w,Z=vp.getZ(i)*d;q.p.push(x+co*X+s*Z,y+vp.getY(i)*h,z-s*X+co*Z);const a=vn.getX(i),v=vn.getZ(i);q.n.push(co*a+s*v,vn.getY(i),-s*a+co*v);q.c.push(...color);}
 }
 unit.dispose();const m=mat();for(const [key,q] of boxes)meshFor('Complete facade '+key,q.p,q.n,q.c,m);
 roots[0].add(group);
 return {houses:fix.report.length,windows:fix.report.reduce((a,b)=>a+b.windows,0),roads:fix.roads.gray.length+fix.roads.brown.length};
}
