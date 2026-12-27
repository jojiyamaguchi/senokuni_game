// Stage the theft from the boy's real hiding location, not from the opposite
// side of the player. Residents can ignore magic walls, but not solid geometry.
export const KIDNAP_HINT='おや、次のヒビはあそこですかね？';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const smooth=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);};
export function makeSneakApproach(nav,source,player,crack,obstacles=[]){
 const y0=player.y,angle=heading(player,crack),f={x:Math.sin(angle),z:Math.cos(angle)},l={x:f.z,z:-f.x};
 const offset=(forward,left)=>({x:player.x+f.x*forward+l.x*left,z:player.z+f.z*forward+l.z*left});
 function floor(x,z,clearPlayer=true){
  if(clearPlayer&&dist({x,z},player)<.78)return null;
  const y=nav.goalFloor(x,z,y0);if(y===null||Math.abs(y-y0)>.38)return null;
  if(obstacles.some(o=>Math.abs(o.y-y)<.9&&dist(o,{x,z})<.54))return null;
  for(const [dx,dz] of [[.19,0],[-.19,0],[0,.19],[0,-.19]]){const q=nav.goalFloor(x+dx,z+dz,y);if(q===null||Math.abs(q-y)>.28)return null;}
  return y;
 }
 const pick=(pairs)=>pairs.map(([a,b])=>{const p=offset(a,b),y=floor(p.x,p.z);return y===null?null:{...p,y};}).find(Boolean);
 const rear=pick([[-2.0,-.6],[-2,0],[-1.8,.3],[-1.65,-1],[-2.5,.55]]);
 const left=pick([[-.80,1.20],[-1.05,1.05],[-.65,1.4],[-1.35,1.35],[-.9,.95]]);
 if(!rear||!left)return null;
 const start={x:source.x,z:source.z,y:nav.goalFloor(source.x,source.z,y0)??y0};
 const line=(a,b)=>{const n=Math.max(1,Math.ceil(dist(a,b)/.14));for(let i=1;i<=n;i++){const t=i/n;if(floor(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t)===null)return false;}return true;};
 // A* uses a lazily populated floor grid; final string pulling avoids visible
 // grid stair-stepping and keeps every segment in actual walkable space.
 function route(a,b){
  if(line(a,b))return [a,b];
  const step=.55,cache=new Map(),key=(i,j)=>i+','+j,open=[],best=new Map(),parents=new Map();
  const minX=Math.min(a.x,b.x)-12,maxX=Math.max(a.x,b.x)+12,minZ=Math.min(a.z,b.z)-12,maxZ=Math.max(a.z,b.z)+12;
  const point=(i,j)=>{const k=key(i,j);if(cache.has(k))return cache.get(k);const x=i*step,z=j*step,y=x<minX||x>maxX||z<minZ||z>maxZ?null:floor(x,z);const q=y===null?null:{x,y,z,i,j,k};cache.set(k,q);return q;};
  const ia=Math.round(a.x/step),ja=Math.round(a.z/step);
  for(let i=ia-2;i<=ia+2;i++)for(let j=ja-2;j<=ja+2;j++){const q=point(i,j);if(q&&line(a,q)){const g=dist(a,q);best.set(q.k,g);parents.set(q.k,null);open.push({q,g,h:g+dist(q,b)});}}
  let end=null;
  while(open.length&&best.size<18000){
   open.sort((u,v)=>v.h-u.h);const {q,g}=open.pop();if(g!==best.get(q.k))continue;
   if(dist(q,b)<2&&line(q,b)){end=q;break;}
   for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const n=point(q.i+di,q.j+dj);if(!n||!line(q,n))continue;const ng=g+dist(q,n);if(ng>=(best.get(n.k)??Infinity))continue;best.set(n.k,ng);parents.set(n.k,q);open.push({q:n,g:ng,h:ng+dist(n,b)});}
  }
  if(!end)return null;
  const raw=[b];for(let q=end;q;q=parents.get(q.k))raw.push(q);raw.push(a);raw.reverse();
  const out=[a];for(let i=0;i<raw.length-1;){let j=raw.length-1;while(j>i+1&&!line(raw[i],raw[j]))j--;out.push(raw[j]);i=j;}
  return out;
 }
 const a=route(start,rear),b=route(rear,left);if(!a||!b)return null;
 const path=[...a,...b.slice(1)],lengths=[0];for(let i=1;i<path.length;i++)lengths.push(lengths.at(-1)+dist(path[i-1],path[i]));
 const total=lengths.at(-1),duration=Math.max(3.0,total/2.8+.55);
 function sample(t){const d=total*smooth(t/duration);let i=1;while(i<lengths.length-1&&lengths[i]<d)i++;const a=path[i-1],b=path[i],u=(d-lengths[i-1])/Math.max(.00001,lengths[i]-lengths[i-1]);const x=a.x+(b.x-a.x)*u,z=a.z+(b.z-a.z)*u;return {x,y:nav.goalFloor(x,z,y0)??a.y,z,yaw:heading({x,z},player),mode:'sneak'};}
 return {path,angle,duration,total,left,rear,sample,offset,forward:f,lateral:l};
}

// Shared shot composition: more nearly aligned with the next crack, so the
// narrow portrait frustum includes both the person and the distant wall.
// The gliding camera finishes this move before the book delivers its hint.
export function kidnapHintCamera(player,crack,aspect){
 const angle=heading(player,crack),f={x:Math.sin(angle),z:Math.cos(angle)},l={x:f.z,z:-f.x};
 const portrait=aspect<1,offset=(forward,left,y)=>({x:player.x+f.x*forward+l.x*left,y:player.y+y,z:player.z+f.z*forward+l.z*left});
 return {camera:offset(-4.4,1.4,2.35),aim:offset(2.45,.23,1.23),fov:portrait?66:50};
}
