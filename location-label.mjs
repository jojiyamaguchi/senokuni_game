// Identify real authored stair paths by horizontal distance AND elevation;
// a rooftop or hillside at the same radius is not necessarily a treehouse.
const closeToPath=(p,path,r=1.55,v=.48)=>{
 for(let i=1;i<path.length;i++){
  const [x,y,z]=path[i-1],[X,Y,Z]=path[i],dx=X-x,dz=Z-z,L=dx*dx+dz*dz;
  const t=L?Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/L)):0;
  if(Math.hypot(p.x-x-dx*t,p.z-z-dz*t)<r&&Math.abs(p.y-y-(Y-y)*t)<v)return true;
 }
 return false;
};
export function locationLabel(route,p){
 const {x,y:ground,z}=p,paths=route.islandStairPaths??{};
 for(const [name,path] of Object.entries(paths))if(name.startsWith('農場へ')&&closeToPath(p,path))return '農地への階段';
 if(ground< -28.45)return '甲羅・甲羅への石段';
 if(ground< -25.5)return '農場地帯';
 for(const o of route.treehouseStairOpenings??[]){
  const path=paths['樹上住宅 '+o.id+' | spiral treads'];
  if(!path?.length)continue;
  const low=path[0][1],top=path.at(-1)[1];
  if(ground>low+.7&&((Math.abs(ground-top)<.5&&Math.hypot(x-o.cx,z-o.cz)<o.outer+.8)||closeToPath(p,path,1.3,.38)))return low< -20?'農地のツリーハウス':'ツリーハウス・通路';
 }
 const radius=Math.hypot(x+8.3,z+13);
 const inClockSteps=Math.max(Math.abs(x+8.3),Math.abs(z+13))<5.02&&ground>.08;
 const southEntrance=Math.abs(x+8.3)<2.25&&Math.abs(z-27.55)<2.1&&ground>-.45;
 const northBench=Math.abs(x+8.3)<3.2&&Math.abs(z+25.62)<3.5&&ground>-.2;
 const byLibrary=x>-37.8&&x<-22.2&&z>-24&&z<-15.5&&ground>-.4;
 if(ground< -14)return '農地への階段';
 if(ground< -12.72)return '住宅街';
 if(radius>42&&Math.abs(z+13)<4&&ground>-.55&&ground<1)return '陸橋・ワイヤー塔周辺';
 if(radius>40&&ground>-12.6)return 'ツリーハウス・通路';
 return southEntrance?'南の石段の入口':ground<-.40?'南の石段':inClockSteps?'時計塔の石段':northBench?'時計塔北側のベンチ':byLibrary?'図書館前':'時計塔の広場';
}
