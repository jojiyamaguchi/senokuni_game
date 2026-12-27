// Three sectors share the construction site's center. The rays run through
// the two front corners and midpoint of the rear wall, then to the existing
// head-side frontier. Their portions through buildings are not rendered.
const H=[26.723,36.943];
export const RESIDENTIAL_FRONTIER=[[-53,3],[47,3],[47,55],[-53,55]];
const frontRight=[22.67810128772143,36.243450187686996],frontLeft=[27.443373688003213,32.901757953038114],rear=[(30.76789871227857+26.002626311996785)/2,(37.642549812313+40.98424204696188)/2];
const dir=p=>{const x=p[0]-H[0],z=p[1]-H[1],l=Math.hypot(x,z);return [x/l,z/l];};
const r=dir(frontRight),l=dir(frontLeft),b=dir(rear);
const cross=(a,p)=>a[0]*(p[1]-H[1])-a[1]*(p[0]-H[0]);
function clip(poly,normal,sign){
 const result=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],A=cross(normal,a)*sign,B=cross(normal,b)*sign;
  if(A>=-1e-9)result.push(a);
  if((A>=0)!=(B>=0)){const t=A/(A-B);result.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
 }
 return result.map(p=>p.map(x=>+x.toFixed(7)));
}
const wedge=(a,b)=>clip(clip(RESIDENTIAL_FRONTIER,a,1),b,-1);
const architectWedge=wedge(r,l);
export const LEFT_CARPENTER_AREA=wedge(l,b);
const rightWedge=wedge(b,r);
// The residents west of the worksite belong to the next zone, not the
// builders' two-person roster. A north-south seam separates them.
const westSplit=16;
function splitWest(poly,sign,split=westSplit){
 const out=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],A=(a[0]-split)*sign,B=(b[0]-split)*sign;
  if(A>=0)out.push(a);
  if((A>=0)!=(B>=0)){const t=A/(A-B);out.push([split,+(a[1]+(b[1]-a[1])*t).toFixed(7)]);}
 }
 return out;
}
export const RIGHT_CARPENTER_AREA=splitWest(rightWedge,1);
const westResidential=splitWest(rightWedge,-1);
// A separate knowledge zone for the woman on the outer residential road.
const womanSplit=3.8;
// Stop the previously-open approach at the same north-south seam.
// Its north end now touches the inner plaza cliff, not the diagonal lot line.
export const ARCHITECT_AREA=splitWest(architectWedge,1,womanSplit);
export const WEST_RESIDENTIAL_AREA=splitWest(westResidential,1,womanSplit);
// End the chase on the northwest approach, well before the north farm stair.
export const CHASE_WALL_Z=-50;
export const FAR_WEST_RESIDENTIAL_AREA=[[-84,CHASE_WALL_Z],[womanSplit,CHASE_WALL_Z],[womanSplit,55],[-84,55]];
// Once the last knowledge gate is broken, there is no artificial narrow
// strip at the farm stair. Natural terrain, the treehouse rings and the
// permanent shell closure remain authoritative.
export const FARM_APPROACH_AREA=[[-130,-140],[116,-140],[116,116],[-130,116]];
export const FARM_STAIR_CRACK=Object.freeze({x:1.6634,z:55,nx:0,nz:-1,level:-13.03});
export const MISCHIEF_DECLARATION='背の民には、争いごとを起こすと「オスガニ」が出てきて食べられる、という言い伝えがあるらしい。\nあと、背の民にもどうしようもないいたずらっ子はいる！';
export const ARCHITECT_CRACK=Object.freeze({x:H[0]+l[0]*7.5,z:H[1]+l[1]*7.5,nx:l[1],nz:-l[0],level:-13.03});
export const ARCHITECT_DECLARATION='タイリクガニの上に建物を建てるには甲殻建築士という資格が必要。甲殻建築士はタイリクガニを傷つけず、かつ揺れに強い建物を設計する難しい職業。';
export const LEFT_CARPENTER_CRACK=Object.freeze({x:H[0]+b[0]*6.5,z:H[1]+b[1]*6.5,nx:b[1],nz:-b[0],level:-13.03});
export const RIGHT_CARPENTER_CRACK=Object.freeze({x:westSplit,z:47.5,nx:1,nz:0,level:-13.03});
export const LEFT_CARPENTER_DECLARATION='甲殻建築士はタイリクガニの痛点を避けた柱の設計ができる。「背の国」の建物の内装や家具には揺れを前提とした工夫がされている！';
export const RIGHT_CARPENTER_DECLARATION='タイリクガニは植物の光合成から栄養を得てる。木を残した都市設計も甲殻建築士の大事な仕事！';
export const RESIDENTIAL_WOMAN_CRACK=Object.freeze({x:womanSplit,z:37.8,nx:1,nz:0,level:-13.03});
export const RESIDENTIAL_WOMAN_DECLARATION='「背の民」は、もともと戦争から逃れてきた難民の集まり。争いをしないことが、背の民の誇りなのだ！';
export const RESIDENTIAL_AREAS=[ARCHITECT_AREA,LEFT_CARPENTER_AREA,RIGHT_CARPENTER_AREA,WEST_RESIDENTIAL_AREA,FAR_WEST_RESIDENTIAL_AREA,FARM_APPROACH_AREA];
