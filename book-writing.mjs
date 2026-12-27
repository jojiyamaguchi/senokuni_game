// A stationary, open book and a feather pen that writes a few lines of runes.
export const clamp01=x=>Math.max(0,Math.min(1,x));
export const smooth=x=>{x=clamp01(x);return x*x*(3-2*x);};
const lerp=(a,b,t)=>a+(b-a)*t;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// The camera sees the pages from above, with the book beside (not behind) the avatar.
export function writingBookFrame(base,source,anchor,time,total){
 const a=smooth(time/.42),b=smooth((time-(total-.34))/.34),u=a*(1-b);
 // Rotate the whole writing plane by 180 degrees, keeping its normal facing
 // the camera. Invert pitch with the yaw so the open pages do not turn away.
 const locked={left:.025,right:-.025,page:0,pitch:.64,roll:0,yaw:anchor.yaw+Math.PI,closed:0};
 const pose={...base,closed:lerp(source.closed??0,0,a)*(1-b),closedYaw:source.closedYaw??source.yaw};
 for(const k of ['left','right','page','pitch','roll'])pose[k]=lerp(lerp(source[k]??0,locked[k],a),base[k],b);
 pose.yaw=source.yaw+wrap(locked.yaw-source.yaw)*a;pose.yaw+=wrap(base.yaw-pose.yaw)*b;
 pose.pos={};for(const axis of ['x','y','z'])pose.pos[axis]=lerp(lerp(source.pos[axis],anchor.pos[axis],a),base.pos[axis],b);
 return {...pose,writingGlow:u*smooth((time-.22)/.22)*(1-smooth((time-(total-.46))/.28))};
}
// Pen nib coordinates are on the book's right-hand page in its local plane.
export function writingStroke(t,total){
 const begin=.52,end=total-.55,progress=clamp01((t-begin)/(end-begin));
 const rows=3,at=progress*rows,row=Math.min(rows-1,Math.floor(at)),u=at-row;
 const penX=.47+1.40*u,penY=.92-row*.73+.085*Math.sin(85*u)+.035*Math.sin(163*u);
 const show=smooth((t-.30)/.22)*(1-smooth((t-(total-.38))/.20));
 return {x:penX,y:penY,z:.11+.10*Math.sin(Math.PI*u),show,progress,active:t>=begin&&t<end};
}
