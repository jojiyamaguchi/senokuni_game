// Low-detail interactive mode for browsers where WebGL is unavailable.
// Uses the same meshes, animation, path and controls, with Canvas 2D rasterization.
import * as T from 'three';
export class SoftwareRenderer{
 constructor(){
  this.domElement=document.createElement('canvas');this.ctx=this.domElement.getContext('2d',{alpha:false});
  if(!this.ctx)throw Error('Canvas unavailable');
  this.w=640;this.h=400;this.last=-100;this.towns=[];this.skin=[];this.ready=false;this.opacity=1;
 }
 setPixelRatio(){}
 setSize(w,h){const f=Math.min(1,640/Math.max(w,h));this.w=Math.max(1,Math.round(w*f));this.h=Math.max(1,Math.round(h*f));this.domElement.width=this.w;this.domElement.height=this.h;this.image=this.ctx.createImageData(this.w,this.h);this.depth=new Float32Array(this.w*this.h);}
 setAnimationLoop(fn){const f=t=>{if(this.run!==fn)return;fn(t);requestAnimationFrame(f);};this.run=fn;if(fn)requestAnimationFrame(f);}
 registerMesh(o){
   if(o.isSpotLight)this.light=o;
   if((!o.visible&&!o.userData.dynamicGuidebook)||!o.isMesh||(o.material.transparent&&!o.userData.groundGuideAlpha)||o.material.map)return;
   const g=o.geometry,p=g.attributes.position,n=g.attributes.normal,c=g.attributes.color;
   if(!p||p.count<3)return;
   const face=g.index?.array??Uint32Array.from({length:p.count},(_,i)=>i);
   const dynamic=o.isSkinnedMesh||o.userData.dynamicGuidebook===true;
   const mesh={o,g,p,n,c,face,dynamic,buf:new Float32Array(p.count*4),world:new Float32Array(p.count*3),cache:new Map()};
   if(!dynamic){
    const v=new T.Vector3();o.updateWorldMatrix(true,false);
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);mesh.world.set([v.x,v.y,v.z],i*3);}
    g.computeBoundingSphere();const sphere=g.boundingSphere.clone().applyMatrix4(o.matrixWorld);mesh.sphere=sphere;this.towns.push(mesh);
   }else {
    if(o.userData.stationaryResident){
     o.updateWorldMatrix(true,false);g.computeBoundingSphere();mesh.sphere=g.boundingSphere.clone().applyMatrix4(o.matrixWorld);mesh.sphere.radius+=.65;
    }
    this.skin.push(mesh);
   }
 }
 setup(scene){
  scene.traverse(o=>this.registerMesh(o));this.ready=true;
 }
 // Boundary variants are rebuilt at an unlock. Drop the old cached meshes
 // and register the new ones without rescanning static town geometry.
 refreshMagicWalls(scene){
  if(!this.ready)return;
  this.towns=this.towns.filter(({o})=>!o.userData.magicWallRuntime);
  this.skin=this.skin.filter(({o})=>!o.userData.magicWallRuntime);
  scene.traverse(o=>{if(o.userData.magicWallRuntime)this.registerMesh(o);});
 }
 render(scene,camera){
  const now=performance.now();if(now-this.last<this.delay)return;const start=now;this.last=now;
  if(!this.ready)this.setup(scene);
  camera.updateMatrixWorld();scene.updateMatrixWorld(true);
  const e=camera.matrixWorldInverse.elements,frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const W=this.w,H=this.h,aspect=W/H,f=.5*H/Math.tan(camera.fov*Math.PI/360),cx=W/2,cy=H/2;
  const above=camera.position.y>-7?1:.68;
  const shell=new T.Vector3(),pt=new T.Vector3(),lp=this.light?.position,li=this.light?.intensity??0,
   ld=this.light?this.light.target.position.clone().sub(lp).normalize():null,candidates=[],overlays=[];
  for(const mesh of [...this.towns,...this.skin]){
   const {o,g,p,n,c,face,buf,world,dynamic}=mesh;
   let vis=o;while(vis&&vis.visible)vis=vis.parent;if(vis)continue;
   if(mesh.sphere&&!frustum.intersectsSphere(mesh.sphere))continue;
   if(dynamic){o.skeleton?.update();for(let a=0;a<p.count;a++){o.getVertexPosition(a,pt).applyMatrix4(o.matrixWorld);world.set([pt.x,pt.y,pt.z],a*3);}}
   for(let a=0;a<p.count;a++){const s=a*3,t=a*4,x=world[s],y=world[s+1],z=world[s+2],
    X=e[0]*x+e[4]*y+e[8]*z+e[12],Y=e[1]*x+e[5]*y+e[9]*z+e[13],Z=-(e[2]*x+e[6]*y+e[10]*z+e[14]);
    buf[t]=X;buf[t+1]=Y;buf[t+2]=Z;if(Z>.10){buf[t]=cx+f*X/Z;buf[t+1]=cy-f*Y/Z;}buf[t+3]=Z;
   }
   for(let i=0;i<face.length;i+=3){
    const a=face[i],b=face[i+1],d=face[i+2],u=a*4,v=b*4,w=d*4,za=buf[u+2],zb=buf[v+2],zc=buf[w+2];
    if(Math.max(za,zb,zc)<.105||Math.min(za,zb,zc)>90)continue;
    let q;
    if(Math.min(za,zb,zc)<.105){
     const P=[u,v,w].map(j=>[buf[j+2]>.10?(buf[j]-cx)*buf[j+2]/f:buf[j],buf[j+2]>.10?(cy-buf[j+1])*buf[j+2]/f:buf[j+1],buf[j+2]]);
     const K=[];
     for(let h=0;h<3;h++){const A=P[h],B=P[(h+1)%3],i=A[2]>=.105,j=B[2]>=.105;if(i)K.push(A);if(i!==j){const t=(.105-A[2])/(B[2]-A[2]);K.push([A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,.105]);}}
     q=K.flatMap(a=>[cx+f*a[0]/a[2],cy-f*a[1]/a[2],1/a[2]]);
     if(q.length<9)continue;
    } else {
     const ax=buf[u],ay=buf[u+1],bx=buf[v],by=buf[v+1],dx=buf[w],dy=buf[w+1];
     if(Math.max(ax,bx,dx)<0||Math.min(ax,bx,dx)>W||Math.max(ay,by,dy)<0||Math.min(ay,by,dy)>H)continue;
     const determinant=(bx-ax)*(dy-ay)-(by-ay)*(dx-ax);
     // Resident garments are double-sided glTF surfaces. Cull only degenerate
     // triangles so the CPU renderer uses the same visible layers as WebGL.
     const doubleResident=(o.userData.stationaryResident||o.userData.movingResident)&&o.material.side===T.DoubleSide;
     if(o.userData.groundGuideAlpha||o.userData.groundDrapedRoad||doubleResident ? Math.abs(determinant)<.04 : determinant<.23)continue;
     q=[ax,ay,1/za,bx,by,1/zb,dx,dy,1/zc];
    }
    const depth=(za+zb+zc)/3;
    const s=a*3,t=b*3,j=d*3;let r=c?c.getX(a):o.material.color?.r??.4,gr=c?c.getY(a):o.material.color?.g??.4,bl=c?c.getZ(a):o.material.color?.b??.4;
    const intensity=o.material.emissiveIntensity??0,em=o.material.emissive;
    const glow=o.userData.dynamicGuidebook&&em&&intensity>0;
    const emit=!glow&&intensity&&em?.r>0?.18:0;
    const er=glow?em.r*intensity:emit,eg=glow?em.g*intensity:emit*.55,eb=glow?em.b*intensity:emit*.19;
    let shade=above*(.57+.43*Math.max(0,n?.getY(a)??1)),honey=0;
 
    const fog=Math.min(.87,Math.max(0,(depth-10)/82)),channel=(p,b)=>Math.max(0,Math.min(255,Math.round((Math.sqrt(Math.max(0,p))*255)*(1-fog)+b*fog)));
    r=channel(r*(shade+honey)+er,129);gr=channel(gr*(shade+honey*.60)+eg,152);bl=channel(bl*(shade+honey*.23)+eb,173);
    if(o.userData.groundGuideAlpha)overlays.push([q,r,gr,bl,o.userData.groundGuideAlpha]);
    else candidates.push([q,r,gr,bl]);
   }
  }
  const pixels=this.image.data,zbuf=this.depth,mat=camera.matrixWorld.elements;
  zbuf.fill(0);
  for(let y=0;y<H;y++)for(let x=0,p=(y*W)*4;x<W;x++,p+=4){pixels[p]=118+Math.floor(54*y/H);pixels[p+1]=145+Math.floor(45*y/H);pixels[p+2]=172+Math.floor(33*y/H);pixels[p+3]=255;}
  const fx=1/f;
  function raster(A,B,C,r,g,b,alpha=1){
   const ax=A[0],ay=A[1],bx=B[0],by=B[1],cx0=C[0],cy0=C[1],az=A[2],bz=B[2],cz=C[2];
   const minX=Math.max(0,Math.floor(Math.min(ax,bx,cx0))),maxX=Math.min(W-1,Math.ceil(Math.max(ax,bx,cx0)));
   const minY=Math.max(0,Math.floor(Math.min(ay,by,cy0))),maxY=Math.min(H-1,Math.ceil(Math.max(ay,by,cy0)));
   if(minX>maxX||minY>maxY)return;
   const ux=bx-ax,uy=by-ay,vx=cx0-ax,vy=cy0-ay,det=ux*vy-uy*vx;
   if(Math.abs(det)<.03)return;const i=1/det;
   const ds=vy*i,dt=-uy*i,dyS=-vx*i,dyT=ux*i;
   const dlx=ds*(bz-az)+dt*(cz-az);
   let rowS=((minX+.5-ax)*vy-(minY+.5-ay)*vx)*i,rowT=(ux*(minY+.5-ay)-uy*(minX+.5-ax))*i;
   for(let y=minY;y<=maxY;y++,rowS+=dyS,rowT+=dyT){
    let s=rowS,t=rowT,z=az+s*(bz-az)+t*(cz-az);
    for(let x=minX,idx=y*W+x,p=idx*4;x<=maxX;x++,idx++,p+=4,s+=ds,t+=dt,z+=dlx){
     if(s<-.0002||t<-.0002||s+t>1.0002||z<=zbuf[idx])continue;
     if(alpha<1){pixels[p]+=(r-pixels[p])*alpha;pixels[p+1]+=(g-pixels[p+1])*alpha;pixels[p+2]+=(b-pixels[p+2])*alpha;continue;}
     zbuf[idx]=z;
     let honey=0;
     if(li>1&&z>.08){
      const depth=1/z,xv=(x+.5-cx)*fx*depth,yv=(cy-y-.5)*fx*depth,zv=-depth;
      const px=mat[0]*xv+mat[4]*yv+mat[8]*zv+mat[12]-lp.x,py=mat[1]*xv+mat[5]*yv+mat[9]*zv+mat[13]-lp.y,pz=mat[2]*xv+mat[6]*yv+mat[10]*zv+mat[14]-lp.z;
      const dist2=px*px+py*py+pz*pz,dot=px*ld.x+py*ld.y+pz*ld.z;
      if(dot>0&&dist2<100&&dist2>.10&&dot*dot>dist2*.875){const cone=dot/Math.sqrt(dist2);honey=Math.min(94,li*31/(22+dist2*2))*Math.min(1,(cone-.935)/.049);}
     }
     pixels[p]=r+honey;pixels[p+1]=g+honey*.52;pixels[p+2]=b+honey*.12;
    }
   }
  }
  for(const [q,r,g,b] of candidates){const A=q.slice(0,3);for(let i=3;i+5<q.length;i+=3)raster(A,q.slice(i,i+3),q.slice(i+3,i+6),r,g,b);}
  for(const [q,r,g,b,alpha] of overlays){const A=q.slice(0,3);for(let i=3;i+5<q.length;i+=3)raster(A,q.slice(i,i+3),q.slice(i+3,i+6),r,g,b,alpha);}
  this.ctx.putImageData(this.image,0,0);
  this.delay=Math.max(40,Math.min(115,(performance.now()-start)*1.25));
 }
}
SoftwareRenderer.prototype.delay=40;
