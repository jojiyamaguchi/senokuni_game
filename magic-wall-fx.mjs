import {makeBoundaryLine} from './boundary-line.mjs?v=42';
import {MAGIC_WALL_HEIGHT,STARTER_CRACK} from './magic-wall.mjs?v=110';
export function makeMagicWallDisplay(T,gate){
 const root=new T.Group();root.name='Enchanted barrier '+(gate.id??'starter');
 const style={name:'魔法の壁：'+(gate.id??'starter'),height:MAGIC_WALL_HEIGHT,color:'#a75cff',glow:'#a25aff',core:'#b97aff'};
 const intact=makeBoundaryLine(gate.segments,style),broken=new T.Group();
 // Refresh after any area unlock, including already-open earlier walls.
 let remainingKey=null;
 function refreshRemaining(){
  const key=gate.boundaryRevision?.()??gate.activeId?.()??gate.state();
  if(key===remainingKey)return;remainingKey=key;
  const rows=gate.remainingSegments?.()??gate.openSegments??[];
  for(const m of [...broken.children]){m.visible=false;broken.remove(m);m.geometry.dispose();m.material.dispose();}
  const fresh=makeBoundaryLine(rows,style);for(const m of [...fresh.children]){m.userData.magicWallRuntime=true;m.userData.wallBaseOpacity=m.material.opacity;m.userData.wallBaseAlpha=m.userData.groundGuideAlpha;broken.add(m);}
 }
 const crack=new T.Group(),debris=new T.Group(),precursor=new T.Group();
 intact.name='Intact magic wall';broken.name='Magic wall after local break';crack.name='Large branching crack';debris.name='Magic shards';
 precursor.name='Faint precursor crack';
 root.add(intact,broken,crack,debris,precursor);broken.visible=false;crack.visible=false;debris.visible=false;precursor.visible=false;
 const {x,z,nx=0,nz=1}=gate.crack??STARTER_CRACK,y=gate.height(x,z);
 const point=(u,v,w=.026)=>[x+u*nz+w*nx,y+v,z-u*nx+w*nz];
 const paths=[
  [[-.16,.09],[.17,.44],[-.12,.83],[.13,1.23],[-.19,1.66],[.14,2.04],[-.04,2.66]],
  [[.13,1.23],[.55,1.42],[.78,1.67],[1.01,1.77]],
  [[-.12,.83],[-.52,1.02],[-.82,1.34],[-1.27,1.35]],
  [[-.19,1.66],[-.60,1.94],[-.83,2.28],[-1.08,2.37]],
  [[.17,.44],[.53,.52],[.85,.83]],[[.55,1.42],[.65,1.12],[1.02,.97]],[[.14,2.04],[.48,2.23],[.75,2.60]]
 ];
 function meshStrip(points,width,color,alpha,order,group=crack){
  const v=[],idx=[];
  for(let i=0;i<points.length-1;i++){
   const [a,b]=points[i],[c,d]=points[i+1],len=Math.hypot(c-a,d-b),dx=-(d-b)/len*width/2,dy=(c-a)/len*width/2,n=v.length/3;
   v.push(...point(a+dx,b+dy),...point(c+dx,d+dy),...point(a-dx,b-dy),...point(c-dx,d-dy));idx.push(n,n+1,n+2,n+1,n+3,n+2);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeBoundingSphere();
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color,opacity:alpha,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false}));m.renderOrder=order;m.userData.groundGuideAlpha=alpha;group.add(m);return m;
 }
 for(let i=0;i<paths.length;i++){meshStrip(paths[i],i===0?.23:.14,'#c45bff',.55,40);meshStrip(paths[i],i===0?.105:.062,'#fff4ff',.96,41);}
 // The first half of the future crack is already present as a quiet visual cue.
 // It shares the eventual lower crack's shape and position, but is thinner and dimmer.
 if(gate.crack!==null){
  const hints=[paths[0].slice(0,4),paths[4],paths[2].slice(0,3)];
  for(let i=0;i<hints.length;i++){
   meshStrip(hints[i],i===0?.12:.075,'#c45bff',.16,38,precursor);
   meshStrip(hints[i],i===0?.052:.034,'#e8caff',.47,39,precursor);
  }
 }
 const pieces=[];
 for(let i=0;i<22;i++){
  const u=(i%5)/4,v=Math.floor(i/5)/4,sz=.22+(i%3)*.1;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-sz,-sz*.7,0,sz*.85,-sz*.35,0,sz*.22,sz,0],3));g.computeVertexNormals();
  const mat=new T.MeshBasicMaterial({color:i%3===0?'#f7d6ff':'#ae65ff',transparent:true,opacity:.85,depthWrite:false,side:T.DoubleSide,toneMapped:false});
  const o=new T.Mesh(g,mat);o.userData.groundGuideAlpha=.85;o.userData.dynamicGuidebook=true;o.renderOrder=42;debris.add(o);
  const tangent=(u-.5)*3.0,normal=(i%2===0?1:-1)*(.5+(i%5)*.2);
  pieces.push({o,base:point((u-.5)*2.5,.3+v*2.1,0),vx:tangent*nz+normal*nx,vy:.7+(i%4)*.26,vz:-tangent*nx+normal*nz});
 }
 const cinemaMaterials=[...intact.children,...crack.children,...precursor.children].map(m=>({m,opacity:m.material.opacity,alpha:m.userData.groundGuideAlpha}));
 // A camera looking through the translucent wall can otherwise have the
 // white crack entirely cover the performer. Only the camera-side visual
 // opacity changes; the wall stays present and solid until actual impact.
 function cameraFade(amount=1){
  const f=Math.max(.035,Math.min(1,amount));
  for(const {m,opacity,alpha} of [...cinemaMaterials,...broken.children.map(m=>({m,opacity:m.userData.wallBaseOpacity,alpha:m.userData.wallBaseAlpha}))]){
   m.material.opacity=opacity*f;
   if(alpha!=null)m.userData.groundGuideAlpha=alpha*f;
  }
 }
 let last=gate.state(),elapsed=0;
 root.visible=gate.available?.()??true;
 intact.visible=last!=='open';if(last==='open')refreshRemaining();broken.visible=last==='open'&&broken.children.length>0;crack.visible=last==='cracked';debris.visible=false;precursor.visible=root.visible&&last==='locked'&&precursor.children.length>0;
 function frame(dt){
  root.visible=gate.available?.()??true;
  const state=gate.state();
  precursor.visible=root.visible&&state==='locked'&&precursor.children.length>0;
  if(last!==state){
   intact.visible=state!=='open';crack.visible=state==='cracked';
   if(state==='open'){elapsed=0;debris.visible=true;}
   last=state;
  }
  if(state==='open'){refreshRemaining();broken.visible=broken.children.length>0;}else broken.visible=false;
  if(debris.visible){
   elapsed+=dt;const t=elapsed,a=Math.max(0,.9*(1-t/1.0));
   for(const p of pieces){p.o.position.set(p.base[0]+p.vx*t,p.base[1]+p.vy*t-2.1*t*t,p.base[2]+p.vz*t);p.o.rotation.set(t*3.3,t*4.7+p.vx,t*-2.4);p.o.material.opacity=a;p.o.userData.groundGuideAlpha=a;}
   if(elapsed>=1)debris.visible=false;
  }
 }
 return {root,frame,cameraFade};
}

export function makeOrderedMagicWalls(T,gate){
 const root=new T.Group(),displays=gate.views.map(v=>({id:v.id,fx:makeMagicWallDisplay(T,v)}));
 for(const d of displays)root.add(d.fx.root);
 return {root,frame(dt){for(const d of displays)d.fx.frame(dt);},cameraFade(amount=1,id=null){for(const d of displays)d.fx.cameraFade(!id||d.id===id||((id==='northBench'||id==='southwest')&&d.id==='starter')?amount:1);}};
}
