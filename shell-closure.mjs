// Permanent chain at the top of the farm-to-shell staircase.
// The shell is scenery, not a progression-locked area.
export const SHELL_CLOSURE={x:-8.18,y:-27.1738,z:94.15,halfWidth:.99};
export const SHELL_RETURN={x:-8.85,y:-27,z:93.7};
export function shellClosed(x,z,y){
 if(y<-29)return true; // no accessible floors below the agricultural terrace
 const c=SHELL_CLOSURE;
 // Catch the entire staircase width at its entrance, including the edge
 // margin of the avatar, without blocking the adjacent farm path.
 return y<-26.65&&x>=c.x-.20&&x<-4.5&&z>=c.z-c.halfWidth-.14&&z<=c.z+c.halfWidth+.14;
}
export function makeShellClosure(T){
 const g=new T.Group(),c=SHELL_CLOSURE;g.name='Shell staircase — no entry';g.position.set(c.x,c.y,c.z);g.rotation.y=-Math.PI/2;
 const wood=new T.MeshStandardMaterial({color:0x665041,roughness:.87});
 const metal=new T.MeshStandardMaterial({color:0x45464a,roughness:.52,metalness:.48});
 const rim=new T.MeshStandardMaterial({color:0x352d28,roughness:.9});
 const cream=new T.MeshBasicMaterial({color:0xf2e5ca});
 const red=new T.MeshBasicMaterial({color:0xa53b32});
 function mesh(geo,mat,x,y,z){const o=new T.Mesh(geo,mat);o.position.set(x,y,z);g.add(o);return o;}
 function box(w,h,d,mat,x,y,z){return mesh(new T.BoxGeometry(w,h,d),mat,x,y,z);}
 for(const x of [-c.halfWidth,c.halfWidth]){
  box(.15,.98,.15,wood,x,.42,0);
  box(.20,.10,.20,rim,x,.89,0);
  box(.24,.12,.24,rim,x,.02,0);
 }
 // Small interlocking chain rings alternate the direction of their planes.
 const links=21,ring=new T.TorusGeometry(.061,.016,6,12);
 for(let i=0;i<links;i++){
  const t=i/(links-1),x=(t*2-1)*(c.halfWidth-.08);
  const y=.80-.19*4*t*(1-t);
  const o=mesh(ring,metal,x,y,.045);
  o.rotation.z=Math.atan(.19*4*(2*t-1)/(2*(c.halfWidth-.08)));
  if(i%2)o.rotateX(Math.PI/2);
 }
 // Language-independent prohibition symbol: a red ring and diagonal
 // slash on an ivory enamel sign. Solid geometry also works in Canvas.
 const sx=-.83,sy=1.36;
 box(.13,1.55,.13,wood,-c.halfWidth,.70,0);
 function disc(radius,depth,mat,z){
  const o=mesh(new T.CylinderGeometry(radius,radius,depth,48),mat,sx,sy,z);
  o.rotation.x=Math.PI/2;return o;
 }
 disc(.37,.066,rim,.075);
 disc(.351,.025,red,.119);
 disc(.264,.012,cream,.138);
 const slash=box(.585,.086,.014,red,sx,sy,.152);
 slash.rotation.z=-Math.PI/4;
 return g;
}
