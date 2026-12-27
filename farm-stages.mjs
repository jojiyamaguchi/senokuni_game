// Farm is a separate elevation; the gates must not cut the residential
// road above. Angles are measured around the central island's actual centre.
const C=[-8.3,-13],R=240,rad=d=>d*Math.PI/180;
const point=(angle,r=R)=>[C[0]+r*Math.cos(rad(angle)),C[1]+r*Math.sin(rad(angle))];
const sector=(start,end)=>[C,point(start),point(end)].map(Object.freeze);
const EAST=85,WEST=125,NEXT=32,BRUSHER=75;
export const FARM_ENTRY_AREA=Object.freeze(sector(EAST,WEST));
// The carers' straight wall threads between the farmhouse and the two
// women, then passes south of the vegetable plot (which begins at 45.36°
// and ends at 52.55°). The bend is entirely inside the non-walkable cliff.
const inner=point(47,65),outer=point(58,110);
const dx=outer[0]-inner[0],dz=outer[1]-inner[1],len=Math.hypot(dx,dz);
const edge=[inner[0]+dx*4,inner[1]+dz*4];
const nx=-dz/len,nz=dx/len;
export const FARM_CARE_WALL=Object.freeze([Object.freeze(inner),Object.freeze(edge)]);
// The 75° boundary lies between the adjacent vegetable plots, not through either bed.
export const FARM_BRUSHER_AREA=Object.freeze(sector(BRUSHER,EAST));
export const FARM_EAST_AREA=Object.freeze([C,inner,edge,point(BRUSHER)].map(Object.freeze));
export const FARM_NEXT_AREA=Object.freeze([[C,point(NEXT),inner],[point(NEXT),edge,inner]].map(a=>Object.freeze(a.map(Object.freeze))));
export const FARM_AREAS=Object.freeze([FARM_ENTRY_AREA,FARM_BRUSHER_AREA,FARM_EAST_AREA,FARM_NEXT_AREA]);
const [x,z]=point(EAST,84);
export const FARM_GUIDE_CRACK=Object.freeze({x,z,nx:-Math.sin(rad(EAST)),nz:Math.cos(rad(EAST)),level:-27.1});
const [bx,bz]=point(BRUSHER,84);
export const FARM_BRUSHER_CRACK=Object.freeze({x:bx,z:bz,nx:-Math.sin(rad(BRUSHER)),nz:Math.cos(rad(BRUSHER)),level:-27.1});
// Radius 82.6 m: the real continuous farm ring road (82–86 m).
export const FARM_CARE_CRACK=Object.freeze({x:inner[0]+dx*.4,z:inner[1]+dz*.4,nx,nz,level:-27.1});
export const FARM_GUIDE_DECLARATION='ここは「子ガニ牧場」！ 背の国では、タイリクガニの子供たちを育てているのだ！';
export const FARM_BRUSHER_DECLARATION='';
export const FARM_CARE_DECLARATION='';
export const FARM_LEVEL=-25.5;
