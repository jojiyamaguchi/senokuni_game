// Background juvenile positions beyond the currently released farm gate.
export const FEEDER_BUCKET=Object.freeze({x:35.52,z:66.05});
export const HUNGRY_CRABS=Object.freeze([
 {x:33.45,z:65.45,y:-27.1,scale:.51},
 {x:36.55,z:65.65,y:-27.1,scale:.43},
 {x:34.45,z:68.10,y:-27.1,scale:.36}
].map(p=>Object.freeze({...p,green:false,trees:0,hungry:false,yaw:Math.atan2(FEEDER_BUCKET.x-p.x,FEEDER_BUCKET.z-p.z)})));
export const BRUSHER_CRAB=Object.freeze({x:37.25,z:52.5,y:-27.1,scale:.61,green:true,trees:0,yaw:Math.atan2(39-37.25,53-52.5)});
