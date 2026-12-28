// Six original farm juveniles and one forest-bearing older juvenile.
// Local +Z is the face. Positions and sizes match the six Blender instances.
import {FARM_GUIDE_CRAB} from './farm-guide.mjs?v=123-public';
import {HUNGRY_CRABS,BRUSHER_CRAB} from './farm-care.mjs?v=118-public';
export const JUVENILES=Object.freeze([
 {x:51.85,z:46.75,y:-27.05,scale:1,yaw:.95,green:true,trees:2},
 {...FARM_GUIDE_CRAB,scale:.79,green:true,trees:1},
 BRUSHER_CRAB,
 ...HUNGRY_CRABS,
 {x:80.5,z:-24.5,y:-27.10,scale:8.0,yaw:Math.PI,green:true,trees:60,large:true,collision:8.0,talkRadius:12.1}
]);
export const JUVENILE_LINES=['ミュ？','ミュミュ','キュッキュッ'];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function makeJuvenileMotion(profile,phase=0){
 let yaw=profile.yaw,time=phase,targetYaw=yaw,reaction=0,joy=0;
 return {delight(){joy=2.6;},talk(p){targetYaw=Math.atan2(p.x-profile.x,p.z-profile.z);reaction=2.8;},
  frame(dt,p,soft=false){time+=dt;joy=Math.max(0,joy-dt);reaction=Math.max(0,reaction-dt);if(reaction>0&&p)targetYaw=Math.atan2(p.x-profile.x,p.z-profile.z);
   if(profile.hungry&&reaction===0)targetYaw=profile.yaw;
   const d=wrap(targetYaw-yaw),step=Math.min(Math.abs(d),dt*(profile.large?.46:.80));yaw+=Math.sign(d)*step;
   const t=time*(profile.hungry?5.2:profile.large?.94:1.7),amount=(soft?.45:1)*(profile.hungry?1.75:1),curious=reaction>0?Math.min(1,reaction*2):0;
   const elapsed=2.6-joy,delight=joy>0?Math.min(1,elapsed*8,joy*2):0,shake=Math.sin(elapsed*13)*delight*(soft?.45:1);
   return {yaw,roll:Math.sin(t)*.065*amount+shake*(profile.large?.085:.235),shift:Math.sin(t)*.048*amount+shake*(profile.large?.045:.14),bob:(1-Math.cos(t*2))*(profile.hungry?.028:.012)*amount+(1-Math.cos(elapsed*26))*.045*delight,headTilt:shake*.09+curious*.07*Math.sin(reaction*3.2)+(profile.hungry?.09*Math.sin(t*1.1):0),turning:Math.abs(d)>.04,reaction,joy};
  }
 };
}
function smoothShell(T,green){
 // A single closed ellipsoid surface, including the vegetation. The color
 // seam follows one continuous gently curved ring, not jagged voxel edges.
 const N=44,R=24,CAP=10,positions=[],idx=[];
 const brown=new T.Color().setRGB(.385,.137,.055),leaf=new T.Color().setRGB(.192,.314,.090);
 for(let i=0;i<=R;i++){
  for(let j=0;j<=N;j++){
   const a=2*Math.PI*j/N,limit=1.24+.055*Math.sin(a*3)+.03*Math.cos(a*5);
   const theta=i<=CAP?limit*i/CAP:limit+(Math.PI-limit)*(i-CAP)/(R-CAP),sy=Math.cos(theta),r=Math.sin(theta),front=Math.max(0,Math.cos(a));
   const notch=.18*Math.pow(front,10)*Math.exp(-Math.pow((sy+.28)/.31,2));
   positions.push(.92*r*Math.sin(a),.78+.65*sy,(.94-notch)*r*Math.cos(a));
  }
 }
 for(let i=0;i<R;i++)for(let j=0;j<N;j++){let a=i*(N+1)+j,b=a+N+1;idx.push(a,b,a+1,b,b+1,a+1);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(idx);g.computeVertexNormals();
 if(g.attributes.normal.getZ(12*(N+1))<0){for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];g.setIndex(idx);g.computeVertexNormals();}
 // Preserve the calculated smooth normals across the material boundary.
 // All triangles in a band have the same color, including at the seam.
 const result=g.toNonIndexed(),colors=[];
 for(let i=0;i<R;i++)for(let j=0;j<N;j++)for(let k=0;k<6;k++){
  const col=green&&i<CAP?leaf:brown;colors.push(col.r,col.g,col.b);
 }
 result.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.dispose();return result;
}
function legGeometry(T,large){
 // Rounded, continuous tapered plates with a shoulder arch and planted
 // end. Wider front/rear plates reproduce the distinctive folding limbs.
 const rings=13,N=16,vertices=[],idx=[];
 const knots=large?[[.46,.61,.08,.10],[.72,.77,.145,.16],[.96,.78,.245,.24],[1.17,.65,.31,.26],[1.34,.39,.32,.24],[1.40,.18,.26,.14],[1.41,.075,.16,.065]]:[[.50,.52,.06,.08],[.73,.57,.12,.10],[.91,.54,.20,.16],[1.07,.39,.24,.19],[1.15,.19,.18,.14],[1.17,.08,.12,.07],[1.17,.045,.04,.035]];
 const path=new T.CatmullRomCurve3(knots.map(k=>new T.Vector3(0,k[1],k[0])));
 const radii=new T.CatmullRomCurve3(knots.map(k=>new T.Vector3(k[2],k[3],0)));
 for(let i=0;i<=rings;i++){
  const t=i/rings,p=path.getPoint(t),d=path.getTangent(t),v=radii.getPoint(t),cross=new T.Vector3(0,d.z,-d.y).normalize();
  const f=i===0||i===rings?.06:1;
  for(let j=0;j<=N;j++){const a=j/N*2*Math.PI;vertices.push(Math.cos(a)*Math.max(.012,v.x)*f,p.y+Math.sin(a)*Math.max(.014,v.y)*cross.y*f,p.z+Math.sin(a)*Math.max(.014,v.y)*cross.z*f);}
 }
 for(let i=0;i<rings;i++)for(let j=0;j<N;j++){const a=i*(N+1)+j,b=a+N+1;idx.push(a,a+1,b,b,a+1,b+1);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(idx);g.computeVertexNormals();
 if(g.attributes.normal.getX(6*(N+1))<0){for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];g.setIndex(idx);g.computeVertexNormals();}
 return g;
}
// Beam contact is edge triggered: a sustained light produces just one response.
export function makeJuvenileDelight(){
 let exposure=0,away=0,latched=false;
 return {frame(dt,hit){if(hit){away=0;exposure+=dt;if(!latched&&exposure>=.22){latched=true;return true;}}else {exposure=0;away+=dt;if(away>=.65)latched=false;}return false;}};
}
export function makeJuveniles(T,scene,{random=Math.random,soft=false}={}){
 const material=(r,g,b)=>new T.MeshStandardMaterial({color:new T.Color().setRGB(r,g,b),roughness:.88});
 const rust=material(.385,.137,.055),joint=material(.075,.11,.106),headMat=material(.28,.10,.04),eye=material(.017,.021,.017),bark=material(.137,.094,.047);
 const leaves=[material(.16,.29,.103),material(.235,.357,.106),material(.208,.306,.125)];
 const shellMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.88});
 const sphere=new T.SphereGeometry(1,18,12),smallSphere=new T.SphereGeometry(1,12,8),largeLeg=legGeometry(T,true),midLeg=legGeometry(T,false),greenShell=smoothShell(T,true),bareShell=smoothShell(T,false);
 function mesh(parent,geo,mat,x=0,y=0,z=0,sx=1,sy=sx,sz=sx){const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.userData.dynamicGuidebook=true;o.userData.stationaryResident=true;parent.add(o);return o;}
 const heartShape=new T.Shape();heartShape.moveTo(0,-.49);heartShape.bezierCurveTo(-.12,-.32,-.58,-.04,-.49,.27);heartShape.bezierCurveTo(-.42,.55,-.13,.56,0,.30);heartShape.bezierCurveTo(.13,.56,.42,.55,.49,.27);heartShape.bezierCurveTo(.58,-.04,.12,-.32,0,-.49);
 const heartGeometry=new T.ShapeGeometry(heartShape,12);
 const crabs=JUVENILES.map((profile,i)=>{
  const root=new T.Group();root.name='子ガニ '+(i+1);root.position.set(profile.x,profile.y,profile.z);root.scale.setScalar(profile.scale);root.rotation.y=profile.yaw;scene.add(root);
  const sway=new T.Group();root.add(sway);
  mesh(sway,smallSphere,joint,0,.40,0,.71,.26,.69);
  mesh(sway,profile.green?greenShell:bareShell,shellMat);
  const head=new T.Group();head.position.set(0,.48,.84);sway.add(head);
  mesh(head,sphere,headMat,0,0,.065,.27,.21,.24);
  // The eyes are the only facial detail, as on the original Tairikugani.
  for(const sign of [-1,1])mesh(head,smallSphere,eye,.128*sign,.082,.236,.057,.064,.050);
  const legs=[];
  for(const side of [-1,1])for(let k=0;k<4;k++){
   const angle=side*[.61,1.23,1.91,2.53][k],large=k===0||k===3;
   const leg=new T.Group();leg.rotation.y=angle;root.add(leg);
   mesh(leg,smallSphere,joint,0,.50,.58,.16,.14,.21);
   mesh(leg,large?largeLeg:midLeg,rust);
   // The tiny rounded end touches the terrain as the body sways.
   mesh(leg,smallSphere,rust,0,.105,large?1.38:1.15,large?.18:.10,.105,large?.15:.115);
   legs.push({leg,angle,side,k});
  }
  function tree(x,z,height,style,forest=false){
   const y=.78+.65*Math.sqrt(Math.max(0,1-(x/.92)**2-(z/.94)**2))-(forest?.022:.070);
   const thin=forest?Math.min(.68,2.72/profile.scale):1,trunk=new T.CylinderGeometry(.035*thin,.057*thin,height,10);mesh(sway,trunk,bark,x,y+height*.49,z);
   if(forest&&style%4===2){
    // Narrow evergreens interspersed with deciduous trees.
    for(let k=0;k<3;k++)mesh(sway,new T.ConeGeometry(height*(.28-.06*k),height*.42,12),leaves[(style+k)%3],x,y+height*(.69+.20*k),z);
   }else{
    for(let k=0;k<3;k++){const a=k*2.4+style;mesh(sway,smallSphere,leaves[(k+style)%3],x+Math.sin(a)*height*.13,y+height*(.83+k*.105),z+Math.cos(a)*height*.15,height*(forest?.39:.31),height*(style%4===0?.36:.29),height*(forest?.39:.31));}
   }
  }
  if(profile.trees===2){tree(-.19,-.32,.59,0);tree(.18,.24,.44,1);}
  if(profile.trees===1)tree(-.11,-.12,.55,1);
  if(profile.large){
   // Golden-angle spacing, deliberately varied heights, an unbroken cap.
   for(let k=0;k<profile.trees;k++){
    const a=k*2.39996323+.4,r=.74*Math.sqrt((k+.35)/profile.trees);
    tree(r*Math.sin(a),r*Math.cos(a),(.25+.24*(.5+.5*Math.sin(k*2.23+.7)))*4.8/profile.scale,k,true);
   }
  }
  const hearts=Array.from({length:5},(_,n)=>{const h=new T.Mesh(heartGeometry,new T.MeshBasicMaterial({color:n%2?0xff8da5:0xff6d99,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));h.visible=false;scene.add(h);return h;});
  return {profile,root,sway,head,legs,motion:makeJuvenileMotion(profile,i*1.21),point:root.position,line:-1,delight:makeJuvenileDelight(),hearts,heartTime:Infinity,heartOrigin:new T.Vector3()};
 });
 function nearest(p,canInteract=()=>true){
  let target=null,rank=Infinity;
  for(const c of crabs){const d=Math.hypot(c.point.x-p.x,c.point.z-p.z)-(c.profile.talkRadius??c.profile.scale*.78);if(d>2.18||Math.abs(c.point.y-p.y)>1.5||!canInteract(c.point))continue;if(d<rank){rank=d;target=c;}}
  return target?{target,rank}:null;
 }
 function talk(c,p){c.motion.talk(p);let i=Math.floor(random()*3)%3;if(i===c.line)i=(i+1)%3;c.line=i;return {line:JUVENILE_LINES[i],index:i,point:c.point,scale:c.profile.scale};}
 function illuminate(dt,beamTest,onDelight=()=>{}){
  for(const c of crabs){
   let hit=beamTest(c);
   if(c.delight.frame(dt,!!hit)){
    c.motion.delight();c.heartTime=0;
    c.heartOrigin.copy(hit);if(!c.profile.large)c.heartOrigin.set(c.point.x,c.point.y+1.52*c.profile.scale,c.point.z);
    onDelight(c);
   }
  }
 }
 function frame(dt,p,camera){for(const c of crabs){
   const m=c.motion.frame(dt,p,soft);c.root.rotation.y=m.yaw;c.sway.rotation.z=m.roll;c.sway.position.x=m.shift;c.sway.position.y=m.bob;c.head.rotation.z=m.headTilt;
   c.heartTime+=dt;
   for(let i=0;i<c.hearts.length;i++){
    const h=c.hearts[i],age=c.heartTime-i*.15,u=age/2.4,visible=u>=0&&u<1;
    h.visible=visible;if(!visible)continue;
    const size=c.profile.large?.85:Math.max(.25,c.profile.scale*.39),rise=c.profile.large?2.3:1.05*c.profile.scale;
    const side=(i-2)*size*.77,spread=side*(.6+u),wiggle=Math.sin(u*9+i*1.7)*size*.25;
    const camYaw=camera?Math.atan2(camera.position.x-c.heartOrigin.x,camera.position.z-c.heartOrigin.z):m.yaw;
    h.position.copy(c.heartOrigin);h.position.x+=Math.sin(camYaw)*size*.65;h.position.z+=Math.cos(camYaw)*size*.65;h.position.x+=Math.cos(camYaw)*(spread+wiggle);h.position.z-=Math.sin(camYaw)*(spread+wiggle);h.position.y+=rise*(.18+u)+size*.15*Math.sin(u*9);
    if(camera)h.quaternion.copy(camera.quaternion);else h.rotation.y=camYaw;
    h.rotateZ(Math.sin(u*6+i)*.17);
    h.scale.setScalar(size*(.55+.45*Math.sin(Math.min(1,u*4)*Math.PI/2))*(1+.17*Math.sin(u*11)));
    h.material.opacity=.82*Math.min(1,u*9,(1-u)*4);
   }
   // The lower limb plates stay planted; a small sympathetic tilt at each
   // shoulder gives the gentle body motion an organic eight-legged feel.
   for(const q of c.legs){q.leg.rotation.z=m.roll*.22*Math.cos(q.angle);q.leg.rotation.x=m.roll*.16*Math.sin(q.angle);}
  }}
 // The mountain-sized juvenile straddles parts of the farm roads. Use the
 // actual belly and eight individual low leg footprints instead of blocking
 // the entire leg-span circle, so people can walk between the planted legs.
 function footprints(c){
  const p=c.profile,yaw=c.root.rotation.y,out=[{x:p.x,z:p.z,r:p.collision}];
  if(!p.large)return out;
  for(const {angle,k} of c.legs){
   const big=k===0||k===3,ar=yaw+angle,d=p.scale*(big?1.345:1.115),r=p.scale*(big?.205:.155);
   out.push({x:p.x+Math.sin(ar)*d,z:p.z+Math.cos(ar)*d,r});
  }
  return out;
 }
 function blocksMove(p,x,z,y,margin=.20){
  for(const c of crabs){if(!c.profile.collision||Math.abs(y-c.point.y)>1.1)continue;
   for(const q of footprints(c)){const d=Math.hypot(x-q.x,z-q.z),before=Math.hypot(p.x-q.x,p.z-q.z);if(d<q.r+margin&&d<before-1e-6)return true;}
  }
  return false;
 }
 function insideOlder(p,margin=.2){return crabs.some(c=>c.profile.large&&Math.abs(p.y-c.point.y)<1.1&&footprints(c).some(q=>Math.hypot(p.x-q.x,p.z-q.z)<q.r+margin));}
 return {crabs,nearest,talk,frame,illuminate,blocksMove,insideOlder,footprints};
}
