import {BufferGeometry,Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,DoubleSide,Color} from 'three';

// At the existing unfinished (not physical) edges only, raise a translucent
// world-space curtain to Lighthouse-san's waist. Keep the original ground mark.
export const BOUNDARY_WALL_HEIGHT=.76;
export function makeBoundaryLine(descriptor,style={}){
 const result=new Group();result.name=style.name??'Unfinished area boundary';
 const raw=Array.isArray(descriptor)?descriptor:descriptor?.segments??[];
 const segments=raw.flatMap(segment=>{
  if(!Array.isArray(segment))return [];
  const a=segment.flat();if(a.length!==6||a.some(n=>!Number.isFinite(n)))return [];
  return Math.hypot(a[3]-a[0],a[5]-a[2])<.018?[]:[a];
 });
 function meshFor(xyz,idx,material,order,alpha,name,rgba){
  if(!xyz.length)return;
  const geo=new BufferGeometry();geo.setAttribute('position',new Float32BufferAttribute(xyz,3));geo.setIndex(idx);
  if(rgba)geo.setAttribute('color',new Float32BufferAttribute(rgba,4));
  geo.computeBoundingSphere();
  const mesh=new Mesh(geo,material);mesh.name=name;mesh.renderOrder=order;
  mesh.userData.groundGuideAlpha=alpha; // software renderer's uniform-band fallback
  result.add(mesh);
 }
 const flat=(opacity,color)=>new MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 for(const [width,opacity,color,height,order] of [[.215,.15,style.glow??'#df463b',.025,10],[.074,.62,style.core??'#e6574d',.031,11]]){
  const xyz=[],idx=[];
  for(const [x,y,z,X,Y,Z] of segments){
   const d=Math.hypot(X-x,Z-z),dx=-(Z-z)*width*.5/d,dz=(X-x)*width*.5/d,n=xyz.length/3;
   xyz.push(x+dx,y+height,z+dz,X+dx,Y+height,Z+dz,x-dx,y+height,z-dz,X-dx,Y+height,Z-dz);
   idx.push(n,n+1,n+2,n+1,n+3,n+2);
  }
  meshFor(xyz,idx,flat(opacity,color),order,opacity,'Boundary ground ribbon');
 }
 // Interpolate the opacity smoothly in WebGL. Separate bands use their mean
 // opacity in the optional Canvas software renderer for the same visual cue.
 const bands=10,c=new Color(style.color??'#ec393c'),base=.03,wallHeight=style.height??BOUNDARY_WALL_HEIGHT;
 const opacity=t=>.50*Math.pow(1-t,1.22)+.035;
 for(let band=0;band<bands;band++){
  const t0=band/bands,t1=(band+1)/bands,h0=base+wallHeight*t0,h1=base+wallHeight*t1;
  const a0=opacity(t0),a1=opacity(t1),xyz=[],idx=[],rgba=[];
  for(const [x,y,z,X,Y,Z] of segments){
   const n=xyz.length/3;
   xyz.push(x,y+h0,z,X,Y+h0,Z,x,y+h1,z,X,Y+h1,Z);
   rgba.push(c.r,c.g,c.b,a0,c.r,c.g,c.b,a0,c.r,c.g,c.b,a1,c.r,c.g,c.b,a1);
   idx.push(n,n+1,n+2,n+1,n+3,n+2);
  }
  const mat=new MeshBasicMaterial({color:0xffffff,vertexColors:true,transparent:true,opacity:1,depthWrite:false,side:DoubleSide,toneMapped:false,forceSinglePass:true});
  meshFor(xyz,idx,mat,12+band,(a0+a1)*.5,'Boundary wall band '+band,rgba);
 }
 return result;
}
