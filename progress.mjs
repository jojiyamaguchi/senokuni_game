// Stable save schema, deliberately independent of deployed asset versions.
// Each wall has its own roster; the array is the only permitted unlock order.
// Add later areas here, along with their matching geometry when implemented.
export const PROGRESS_KEY='backlands-progress-v1';
export const STAGES=Object.freeze([
 Object.freeze({id:'starter',required:Object.freeze(['residentMotion'])}),
 Object.freeze({id:'northeast',required:Object.freeze(['libraryScholar'])}),
 Object.freeze({id:'northBench',required:Object.freeze(['northRight','northLeft'])}),
 Object.freeze({id:'twins',required:Object.freeze(['westTwinGreen','westTwinBlue'])}),
 Object.freeze({id:'westPlaza',required:Object.freeze(['libraryElder'])}),
 Object.freeze({id:'southwest',required:Object.freeze(['southwestScholar'])})
]);
const unique=a=>Array.isArray(a)?[...new Set(a.filter(x=>typeof x==='string'&&x.length<=100))]:[];
function safeStorage(){try{return globalThis.localStorage??null;}catch{return null;}}
function sanitizePoint(p){
 if(!p||typeof p!=='object')return null;
 const keys=['x','y','z','yaw','facing','pitch','zoom'];
 if(!keys.every(k=>Number.isFinite(p[k])))return null;
 if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>10000)return null;
 return Object.fromEntries(keys.map(k=>[k,p[k]]));
}
export function makeProgress({stages=STAGES,storage=safeStorage(),key=PROGRESS_KEY,releaseStop=null}={}){
 const ids=stages.map(s=>s.id);
 if(new Set(ids).size!==ids.length||stages.some(s=>!s.id||!Array.isArray(s.required)||!s.required.length||new Set(s.required).size!==s.required.length))throw Error('invalid ordered stages');
 let record=null,available=!!storage;
 if(storage)try{const raw=storage.getItem(key);if(raw)record=JSON.parse(raw);}catch{available=false;}
 let introComplete=record?.version===1&&record.introComplete===true;
 let spoken=new Set(record?.version===1?unique(record.spoken):[]);
 let knowledge=new Set(record?.version===1?unique(record.knowledge):[]);
 // Prior saves did not distinguish heard and written knowledge; those
 // conversations are already recorded, and must never replay the animation.
 let written=new Set(record?.version===1?unique(record.written??record.knowledge).filter(k=>knowledge.has(k)):[]);
 let revived=new Set(record?.version===1?unique(record.revived):[]);
 for(const k of knowledge){revived.add(k);spoken.add(k);}
 let checkpoint=record?.version===1?sanitizePoint(record.checkpoint):null;
 const gates=new Map();let prefix=true;
 for(const s of stages){
  const saved=record?.version===1&&Object.hasOwn(record.gates??{},s.id)?record.gates[s.id]:null;
  const value=prefix&&['open','cracked'].includes(saved)&&s.required.every(k=>knowledge.has(k))?(s.id===releaseStop?'cracked':saved):'locked';
  gates.set(s.id,value);if(value!=='open')prefix=false;
 }
 // Progress can only exist after the opening. Older/malformed saves retain
 // safe completed facts instead of replaying a tutorial over a live save.
 if(spoken.size||revived.size||[...gates.values()].some(s=>s!=='locked'))introComplete=true;
 function snapshot(){return {version:1,introComplete,spoken:[...spoken],knowledge:[...knowledge],written:[...written],revived:[...revived],gates:Object.fromEntries(gates),checkpoint:checkpoint?{...checkpoint}:null};}
 function save(point){
  if(point!==undefined){const valid=sanitizePoint(point);if(valid)checkpoint=valid;}
  if(!storage){available=false;return false;}
  try{storage.setItem(key,JSON.stringify(snapshot()));available=true;return true;}catch{available=false;return false;}
 }
 function markIntro(point){introComplete=true;return save(point);}
 function recordTalk(id,healthy,point){
  if(typeof id!=='string'||!id)return false;
  spoken.add(id);if(healthy){revived.add(id);knowledge.add(id);}
  return save(point);
 }
 function markWritten(id,point){
  if(!knowledge.has(id)||written.has(id))return false;
  written.add(id);save(point);return true;
 }
 function markRevived(id,point){
  if(!id||revived.has(id))return false;
  revived.add(id);save(point);return true;
 }
 function next(){return stages.find(s=>gates.get(s.id)!=='open')??null;}
 function canCrack(id){
  const s=next();return s?.id===id&&gates.get(id)==='locked'&&s.required.every(k=>written.has(k));
 }
 function crack(id,point){if(!canCrack(id))return false;gates.set(id,'cracked');save(point);return true;}
 function open(id,point){if(id===releaseStop||next()?.id!==id||gates.get(id)!=='cracked')return false;gates.set(id,'open');save(point);return true;}
 function clear(){
  // Do not clear audio preferences or any other localStorage items.
  try{storage?.removeItem(key);}catch{available=false;return false;}
  introComplete=false;spoken.clear();knowledge.clear();written.clear();revived.clear();checkpoint=null;
  for(const id of ids)gates.set(id,'locked');return true;
 }
 return {snapshot,save,markIntro,recordTalk,markRevived,markWritten,hasWritten:id=>written.has(id),pendingWriting:()=>[...knowledge].filter(k=>!written.has(k)),hasRevived:id=>revived.has(id),hasKnowledge:id=>knowledge.has(id),introDone:()=>introComplete,gateState:id=>gates.get(id)??'locked',next,canCrack,crack,open,clear,available:()=>available};
}
