import {writingStroke} from './book-writing.mjs?v=73';
import {COVER_PIXELS} from './guidebook-cover-palette.mjs?v=93';
// Follower rendered using the approved runic-cover design, hinged covers and a flexible binding.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

export function makeGuidebookMotion({random=Math.random}={}){
 let time=0,phase=0,driftClock=0,driftTime=.2,jitter=[0,0,0],from=[0,0,0],target=[0,0,0],heading=0,side=1,pos=null;
 function reset(p,yaw,nav){
  time=0;phase=0;driftClock=0;driftTime=.2;from=[0,0,0];target=[0,0,0];jitter=[0,0,0];heading=yaw;side=1;pos=null;
  return frame(.016,p,yaw,nav,false);
 }
 function frame(step,p,yaw,nav,running=false){
  const dt=clamp(Number(step)||.016,.001,.09);time+=dt;driftClock+=dt;
  if(driftClock>=driftTime){
   from=jitter.slice();target=[(random()-.5)*.6,(random()-.5)*.48,(random()-.5)*.5];
   driftClock=0;driftTime=.14+random()*.32;
  }
  const u=clamp(driftClock/driftTime,0,1),s=u*u*(3-2*u);jitter=from.map((v,i)=>lerp(v,target[i],s));
  heading+=wrap(yaw-heading)*(1-Math.exp(-dt*5.6));
  phase+=dt*(2.05+.48*Math.sin(time*4.1)+.30*Math.sin(time*9.7)+(running?.36:0))*Math.PI*2;
  const flap=Math.sin(phase), irregular=Math.sin(phase*.48+1.15)*.4;
  const sn=Math.sin(yaw),cs=Math.cos(yaw),back=1.0+(running?.25:0),lateral=.95;
  const candidate=(d,l)=>({x:p.x-sn*d+cs*l,z:p.z-cs*d-sn*l});
  function floorAt(q){
   if(!nav)return p.y;
   const h=nav.floor(q.x,q.z,p.y,1.5,1.75);
   return h==null||nav.constructionBlocked?.(q.x,q.z,h)?null:h;
  }
  const picks=[[back,lateral*side],[back,-lateral*side],[.65,.64*side],[.65,-.64*side],[.45,0],[0,.55*side],[0,0]];
  let q,h;
  for(const [d,l] of picks){const c=candidate(d,l),f=floorAt(c);if(f!=null){q=c;h=f;if(l!==0)side=Math.sign(l);break;}}
  if(!q){q=candidate(.15,0);h=p.y;}
  const bouncy=.125*flap+.11*Math.sin(time*5.3+1.2)+jitter[1];
  const targetPos={x:q.x+cs*(jitter[0]+.13*Math.sin(time*6.9))-sn*jitter[2],y:Math.max(p.y,h)+1.74+bouncy,z:q.z-sn*(jitter[0]+.13*Math.sin(time*6.9))-cs*jitter[2]};
  // Keep jitter on the walkable side of walls and near the player; no clipping into terrain on lower terraces.
  if(floorAt(targetPos)==null){targetPos.x=q.x;targetPos.z=q.z;}
  if(!pos||Math.hypot(pos.x-p.x,pos.z-p.z)>4.2||Math.abs(pos.y-p.y)>4.5){
   pos={...targetPos};
  }else{
   const w=1-Math.exp(-dt*(running?7.4:6.3)),wy=1-Math.exp(-dt*9.5);
   let x=lerp(pos.x,targetPos.x,w),z=lerp(pos.z,targetPos.z,w);
   if(nav?.canFly&&!nav.canFly(pos.x,pos.z,x,z,p.y,p.y)){x=pos.x;z=pos.z;}
   if(floorAt({x,z})==null){x=lerp(p.x,q.x,.84);z=lerp(p.z,q.z,.84);if(floorAt({x,z})==null){x=q.x;z=q.z;}}
   if(nav?.canFly&&!nav.canFly(pos.x,pos.z,x,z,p.y,p.y)){x=pos.x;z=pos.z;}
   pos={x,z,y:lerp(pos.y,targetPos.y,wy)};
   const f=floorAt(pos);if(f!=null)pos.y=Math.max(pos.y,f+1.16);
   // Turning on the spot should not drag the book through the lighthouse body.
   let dx=pos.x-p.x,dz=pos.z-p.z,len=Math.hypot(dx,dz);
   if(len<.58){const safe=candidate(.56,.3*side);if(floorAt(safe)!=null){pos.x=safe.x;pos.z=safe.z;}pos.y=Math.max(pos.y,p.y+1.94);}
  }
  const mean=20+31*flap+6*irregular;
  return {time,pos:{...pos},yaw:heading+.22*Math.sin(time*4.9)+.28*jitter[0],
   pitch:.16*Math.sin(phase*.72+1)+.13*Math.sin(time*8.1)+.28*jitter[2],
   roll:.28*Math.sin(phase*.55)+.19*Math.sin(time*8.4+.6)+.42*jitter[0],
   left:clamp(mean+5*Math.sin(phase*.77),-13,64)*Math.PI/180,
   right:-clamp(mean-6*Math.sin(phase*.83+.7),-13,64)*Math.PI/180,
   page:.045+.08*Math.sin(phase-.75)};
 }
 return {reset,frame};
}

export function makeGuidebook(T,{textures=null,random=Math.random,softwareFallback=false}={}){
 const motion=makeGuidebookMotion({random}),root=new T.Group();root.name='異世界ガイドブック';
 const model=new T.Group();model.rotation.x=-Math.PI/2;model.scale.setScalar(.17);root.add(model);
 const cloth=new T.MeshStandardMaterial({color:'#326e73',roughness:.84});
 const leather=new T.MeshStandardMaterial({color:'#30585a',roughness:.88});
 const brass=new T.MeshStandardMaterial({color:'#c49b4e',roughness:.68,metalness:.12});
 const paper=new T.MeshStandardMaterial({color:'#e8d5ad',roughness:.93});
 const cream=new T.MeshStandardMaterial({color:'#f5e7c7',roughness:.94});
 const pageLine=new T.MeshStandardMaterial({color:'#baa47f',roughness:.94});
 const fallbackCover=new T.MeshStandardMaterial({color:'#f6eab6',roughness:.86});
 const toMesh=(geom,mat,p,name)=>{const o=new T.Mesh(geom,mat);o.name=name||'Guidebook detail';o.userData.dynamicGuidebook=true;p.add(o);return o;};
 const box=(p,m,x,y,z,w,h,d)=>{const o=toMesh(new T.BoxGeometry(w,h,d),m,p);o.position.set(x,y,z);return o;};
 const plane=(p,m,x,y,z,w,h,rot=0)=>{const o=toMesh(new T.PlaneGeometry(w,h),m,p);o.position.set(x,y,z);o.rotation.y=rot;return o;};
 const texmat=(texture)=>texture?new T.MeshStandardMaterial({map:texture,color:0xffffff,side:T.DoubleSide,roughness:.9}):null;
 const coverMat=texmat(textures?.cover),pageMats=[texmat(textures?.left),texmat(textures?.right)];
 const wings=[-1,1].map((side,i)=>{
  const h=new T.Group();h.position.x=side*.105;h.name=side<0?'Guidebook left hinge':'Guidebook right hinge';model.add(h);
  const x=side*1.16;
  box(h,cloth,x,0,-.34,2.32,3.14,.135);
  if(side===1){
   box(h,fallbackCover,x,0,-.409,2.22,2.98,.009);
   if(coverMat)plane(h,coverMat,x,0,-.416,2.22,2.98,Math.PI);
   // The CPU renderer deliberately skips texture-mapped meshes. Paint the
   // approved cover into a single vertex-colour mosaic for that mode only.
   if(softwareFallback){
    const W=26,H=35,verts=[],colors=[],col=new T.Color();
    for(let row=0;row<H;row++)for(let colx=0;colx<W;colx++){
     const i=(row*W+colx)*3;col.setRGB(COVER_PIXELS[i]/255,COVER_PIXELS[i+1]/255,COVER_PIXELS[i+2]/255,T.SRGBColorSpace);
     const x0=x+1.11-colx*2.22/W,x1=x+1.11-(colx+1)*2.22/W,y0=1.49-row*2.98/H,y1=1.49-(row+1)*2.98/H,z=-.465;
     // Both windings: the CPU renderer does not honour material sidedness.
     for(const [a,b] of [[x0,y0],[x0,y1],[x1,y1],[x0,y0],[x1,y1],[x1,y0],[x1,y1],[x0,y1],[x0,y0],[x1,y0],[x1,y1],[x0,y0]]){verts.push(a,b,z);colors.push(col.r,col.g,col.b);}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();toMesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.9}),h,'Guidebook painted cover for CPU');
   }
  }else{
   for(const a of [-1,1]){
    box(h,brass,x+a*1.05,0,-.412,.022,2.96,.012);
    box(h,brass,x,a*1.46,-.412,2.10,.022,.012);
   }
  }
  for(const a of [-1,1])for(const b of [-1,1])box(h,brass,x+a*1.08,b*1.49,-.42,.13,.13,.032);
  box(h,paper,side*1.08,0,-.13,2.16,2.94,.27);
  for(let n=0;n<7;n++)box(h,n%2===0?cream:pageLine,side*1.09,0,-.25+n*.04,2.19,2.955,.009);
  const top=new T.Group();top.position.set(side*.018,0,.014);h.add(top);
  box(top,cream,side*1.08,0,0,2.13,2.89,.009);
  if(pageMats[i])plane(top,pageMats[i],side*1.08,0,.006,2.13,2.89);
  return {h,top,side};
 });
 // Quill, glowing ink and falling violet sparks are actual scene meshes.
 const writing=new T.Group();writing.name='Magic writing';model.add(writing);writing.visible=false;
 const purple=new T.MeshBasicMaterial({color:0xc06bff});
 const violet=new T.MeshBasicMaterial({color:0x8b43ef});
 const white=new T.MeshBasicMaterial({color:0xf8deff});
 const gold=new T.MeshBasicMaterial({color:0xffdd9a});
 const pen=new T.Group();writing.add(pen);
 // A tapered nib and raised shaft; feather silhouette is sculpted with a
 // central spine and individual swept vanes, not a flat icon.
 const shaft=toMesh(new T.CylinderGeometry(.032,.018,2.08,7),gold,pen,'Quill shaft');
 shaft.rotation.x=Math.PI/2;shaft.position.z=1.04;
 const nib=toMesh(new T.ConeGeometry(.045,.30,6),white,pen,'Quill tip');nib.rotation.x=-Math.PI/2;nib.position.z=.08;
 const feather=new T.Group();feather.position.z=.85;pen.add(feather);
 for(let j=0;j<9;j++)for(const side of [-1,1]){
  const u=j/8,vanes=toMesh(new T.SphereGeometry(1,8,5),j%3===0?white:purple,feather,'Violet feather vane');
  const w=.065+.17*Math.sin(Math.PI*(u*.97+.02));
  vanes.position.set(side*w*.60+.07*u*u,0,.12+u*1.12);
  vanes.scale.set(w,.023,.14);vanes.rotation.y=-side*.57;
 }
 const tip=toMesh(new T.OctahedronGeometry(.06),white,feather,'Feather tip');tip.position.set(.07,0,1.30);
 const ink=[];
 for(let i=0;i<36;i++){
  const stroke=toMesh(new T.BoxGeometry(.085,.026,.018),violet,writing,'Glowing runic ink');
  const row=Math.floor(i/12),u=(i%12+.5)/12;
  stroke.position.set(.47+1.40*u,.92-row*.73+.085*Math.sin(85*u),.045);
  stroke.rotation.z=.7*Math.sin(i*2.4);ink.push(stroke);
 }
 const sparks=[];
 for(let i=0;i<44;i++){
  const m=toMesh(new T.OctahedronGeometry(1,0),i%4===0?white:i%3===0?violet:purple,writing,'Falling magic spark');
  m.visible=false;sparks.push(m);
 }
 const glow=new T.PointLight(0xc36cff,0,3.2,2);glow.position.set(0,.25,1.0);writing.add(glow);
 const glowMats=[cloth,leather,brass,paper,cream,pageLine, fallbackCover,...[coverMat,...pageMats].filter(Boolean)];
 for(const mat of glowMats)mat.emissive?.set(0x8c2df1);
 function writingFX(frame,time,total){
  if(!frame){writing.visible=false;pen.visible=false;for(const o of sparks)o.visible=false;for(const mat of glowMats)mat.emissiveIntensity=0;glow.intensity=0;return;}
  writing.visible=true;
  const g=frame.writingGlow??0,stroke=writingStroke(time,total);
  for(const mat of glowMats)mat.emissiveIntensity=g*(mat===brass?.6:.86);
  glow.intensity=g*1.5;
  pen.visible=stroke.show>.01;pen.scale.setScalar(stroke.show*1.28);
  pen.position.set(stroke.x,stroke.y,stroke.z+(.16*(1-stroke.show)));
  pen.rotation.set(.39+.12*Math.sin(time*11),-.34+.19*Math.sin(time*24),.22);
  for(let i=0;i<ink.length;i++){const m=ink[i];m.visible=(i+1)/ink.length<stroke.progress&&g>.03;m.scale.setScalar(Math.min(1,g*2));}
  for(let i=0;i<sparks.length;i++){
   const age=time-.25-i*.051,life=.92+(i%5)*.073,u=age/life,m=sparks[i];
   m.visible=u>0&&u<1;
   if(!m.visible)continue;
   const a=i*2.39996,r=.25+u*1.48,x=(i%2?1:-1)*(.70+(i%5)*.18);
   m.position.set(x+Math.cos(a)*r,.65*Math.sin(a)+u*.45*Math.sin(a),.1+1.28*u-3.2*u*u);
   const size=(.098+.038*(i%4))*Math.sin(Math.PI*u);
   m.scale.set(size,size,size*(i%3===0?2.0:1.1));m.rotation.set(u*4,a,u*6);
  }
 }
 writingFX(null);
 // Wide flexible leather spine and matching raised gold straps follow the actual cover edges.
 const strips=[];
 function strip(n,y0,y1,offset,thickness,mat){
  const count=25,g=new T.BufferGeometry(),a=new Float32Array(count*4*3),index=[];
  for(let i=0;i<count-1;i++){const j=i*4,k=j+4;
   for(const [u,v] of [[0,1],[1,3],[3,2],[2,0]])index.push(j+u,k+u,j+v,j+v,k+u,k+v);
  }
  index.push(0,1,2,1,3,2);
  const end=(count-1)*4;index.push(end,end+2,end+1,end+1,end+2,end+3);
  g.setAttribute('position',new T.BufferAttribute(a,3).setUsage(T.DynamicDrawUsage));g.setIndex(index);
  const mesh=toMesh(g,mat,model,n);mesh.frustumCulled=false;
  mat.side=T.DoubleSide;strips.push({count,g,a,y0,y1,offset,thickness});
 }
 strip('Flexible leather binding',-1.565,1.565,0,.062,leather);
 for(const y of [-1.20,-.75,.75,1.20])strip('Flexible brass decoration',y-.035,y+.035,.037,.022,brass);
 function bend(left,right,hinge=.105){
  function edge(a,side){
   const w=hinge+.407*Math.sin(a)+.035*Math.cos(a),z=-.407*Math.cos(a)+.012;
   return [side*Math.max(.022,w),z];
  }
  const a=left,b=-right,[lx,lz]=edge(a,-1),[rx,rz]=edge(b,1);
  const L=clamp((rx-lx)*.32,.01,.35);
  const x1=lx+Math.cos(a)*L,z1=lz-Math.sin(a)*L,x2=rx-Math.cos(b)*L,z2=rz-Math.sin(b)*L;
  for(const st of strips){
   const {count,g,a:arr,y0,y1,offset,thickness}=st;
   for(let i=0;i<count;i++){
    const u=i/(count-1),v=1-u,x=v*v*v*lx+3*v*v*u*x1+3*v*u*u*x2+u*u*u*rx,z=v*v*v*lz+3*v*v*u*z1+3*v*u*u*z2+u*u*u*rz-offset;
    arr.set([x,y0,z-thickness/2,x,y1,z-thickness/2,x,y0,z+thickness/2,x,y1,z+thickness/2],i*12);
   }
   g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
  }
 }
 // Closed binding: right-hand cover faces the camera, with the title upright.
 const closedBasis=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(
  new T.Vector3(0,0,1),new T.Vector3(-1,0,0),new T.Vector3(0,-1,0)));
 const facing=new T.Quaternion(),up=new T.Vector3(0,1,0),openRotation=new T.Quaternion();
 function apply(f){
  const c=clamp(f.closed??0,0,1),hinge=lerp(.105,.006,c);
  root.position.set(f.pos.x,f.pos.y,f.pos.z);
  openRotation.setFromEuler(new T.Euler(f.pitch,f.yaw,f.roll,'YXZ'));
  facing.setFromAxisAngle(up,f.closedYaw??f.yaw).multiply(closedBasis);
  root.quaternion.copy(openRotation).slerp(facing,c);
  model.position.y=-.197*c;
  const left=lerp(f.left,Math.PI/2,c),right=lerp(f.right,-Math.PI/2,c);
  wings[0].h.position.x=-hinge;wings[1].h.position.x=hinge;
  wings[0].h.rotation.y=left;wings[1].h.rotation.y=right;
  wings[0].top.rotation.y=f.page*(1-c);wings[1].top.rotation.y=-f.page*.82*(1-c);
  bend(left,right,hinge);
 }
 function reset(p,yaw,nav){const v=motion.reset(p,yaw,nav);apply(v);return v;}
 function frame(dt,p,yaw,nav,run){const v=motion.frame(dt,p,yaw,nav,run);apply(v);return v;}
 // The left page is the materialization and return surface of the magic key.
 function pageAnchor(){return wings[0].top.localToWorld(new T.Vector3(-1.08,0,.012));}
 return {root,reset,frame,apply,writingFX,pageAnchor};
}
