import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {makeNav,makeIslandGrid} from './nav.js?v=68';
import {makeShellClosure,SHELL_RETURN} from './shell-closure.mjs?v=55';
import {SoftwareRenderer} from './software.js?v=63';
import {STARTER_FATIGUE,STARTER_REVIVED,starterHint} from './starter-dialogue.mjs?v=48';
import {makeProgress} from './progress.mjs?v=69';
import {makeCrackNarration,WRITING_SECONDS} from './crack-narration.mjs?v=50';
import {writingBookFrame} from './book-writing.mjs?v=73';
import {makeGuidebook} from './guidebook.mjs?v=73';
import {makeIntroSequence,makeIntroPose,introBookFrame,makeBookDeparture} from './guidebook-intro.mjs?v=45';
import {createMovementInput} from './keyboard.mjs';
import {makeBoundaryProbe} from './boundary.mjs';
import {makeBoundaryLine} from './boundary-line.mjs?v=42';
import {makeStarterGate} from './magic-wall.mjs?v=67';
import {makeUnlockSequence,makeKnowledgeKey,makeKeyPose,poseKey,returnKeyPose,FIRST_DECLARATION,UNLOCK_TIMING} from './wall-unlock.mjs?v=71';
import {makeOrderedMagicWalls} from './magic-wall-fx.mjs?v=67';
import {makeQuakeClock,quakeVisualFrame} from './quake.mjs?v=97';
import {makeStumble} from './quake-avatar.mjs?v=11';
import {bindTouchAction} from './touch-actions.mjs?v=10';
import {bindJoystick} from './joystick.mjs?v=27';
import {makeResidentFacing} from './resident-facing.mjs?v=39';
import {makeResidentState} from './resident-state.mjs?v=62';
import {makeFatiguePosture,fatigueWeight,relaxedArmWeight} from './resident-posture.mjs?v=14';
import {makeTalkTiming,makeTalkPose} from './resident-talk.mjs?v=21';
import {makeAvatarTalk} from './avatar-talk.mjs?v=19';
import {makeAloneTiming,makeAlonePose} from './avatar-alone.mjs?v=22';
import {makeResidentVoices} from './resident-voices.mjs?v=47';
const avatarSpeech=makeTalkTiming(Math.random,3),aloneTiming=makeAloneTiming();
let avatarTalk,alonePose,avatarTalkTarget=null;
const el=id=>document.getElementById(id),view=el('view'),msg=el('msg');
const opening=el('opening'),video=el('flyIn'),launch=el('journey'),skip=el('skipJourney'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
let entering=true,ready=false,launchError='',cutoff=0,stall=0;
const RELEASE_STOP='southwest';
const progress=makeProgress({releaseStop:RELEASE_STOP});let restarting=false;
if(progress.introDone())launch.textContent='続きからはじめる';
function saveStatus(){
 const e=el('saveStatus');
 if(e)e.textContent=progress.available()?'進捗はこのブラウザに自動保存されます。':'進捗を保存できません。ブラウザの保存設定をご確認ください。';
}
function checkpoint(){
 if(!pivot||!ready)return undefined;
 return {x:pivot.position.x,y:ground,z:pivot.position.z,yaw,facing:pivot.rotation.y,pitch,zoom};
}
function saveNow(){if(!restarting&&progress.introDone()){progress.save(checkpoint());saveStatus();}}

const story=makeIntroSequence(),storyPanel=el('storyIntro'),storyCard=el('storyCard'),storyLine=el('storyLine'),storyNext=el('storyNext');
let introducing=false,introPose=null,lastStoryStep=-1,lastBookFrame=null;
const bookDeparture=makeBookDeparture();let bookWaiting=false;
storyNext.onclick=()=>{if(introducing)story.advance();};
function renderStoryUI(state){
 storyCard.hidden=state.arriving||state.closing;
 storyNext.disabled=!state.readyForNext;
 if(state.step!==lastStoryStep){
  lastStoryStep=state.step;
  storyLine.textContent=state.line?.text??'';
  storyNext.textContent=state.step===4?'散策へ ›':'次へ ›';
 }
}
function beginStory(){
 if(!story.start())return;
 introducing=true;lastTime=0;
 document.body.classList.add('story-intro');storyPanel.hidden=false;el('intro').hidden=true;
 renderStoryUI(story.read());
 renderer.setAnimationLoop(tick);
}
function finishStory(){
 introducing=false;storyPanel.hidden=true;document.body.classList.remove('story-intro');
 introPose?.clear();bookWaiting=true;bookDeparture.reset();wide=0;lastTime=0;
 delete worldRoot.dataset.introPose;worldRoot.dataset.storyIntro='complete';
 movement.clear();releaseJoy();progress.markIntro(checkpoint());saveStatus();grantControls();
}

const quakeClock=makeQuakeClock(),worldRoot=el('world'),quakeCue=el('quakeCue'),audioToggle=el('quakeAudio');
let stumble,worldShaking=false;
const voices=makeResidentVoices({report(file){if(file)worldRoot.dataset.residentVoice=file;else delete worldRoot.dataset.residentVoice;},reportFootfall(){worldRoot.dataset.footfallPlayed=String(performance.now());},reportCrack(){worldRoot.dataset.crackSoundPlayed=String(performance.now());}});
const voiceToggle=el('voiceAudio');
function voiceLabel(){voiceToggle.textContent='住人の声：'+(voices.isMuted()?'オフ':'オン');voiceToggle.setAttribute('aria-pressed',String(!voices.isMuted()));}
voiceToggle.onclick=()=>{voices.toggle();voiceLabel();};voiceLabel();voices.preload();
quakeClock.setVisible(!document.hidden);
function updateQuakeAudioLabel(){
 const muted=voices.isFootfallMuted();
 audioToggle.textContent='足音：'+(muted?'オフ':'オン');
 audioToggle.setAttribute('aria-pressed',String(!muted));
}
audioToggle.onclick=()=>{voices.toggleFootfall();updateQuakeAudioLabel();};updateQuakeAudioLabel();
function clearQuakeVisual(){
 if(!worldShaking)return;
 worldShaking=false;
 worldRoot.classList.remove('quake');
 for(const key of ['--quake-x','--quake-y','--quake-roll','--quake-scale'])worldRoot.style.removeProperty(key);
 delete worldRoot.dataset.stumble;
 quakeCue.hidden=true;
}
function quakeFrame(e,moving,run){
 if(!e){clearQuakeVisual();return;}
 if(e.impact){voices.footfall();voices.stop();}
 const soft=reduced.matches;
 worldShaking=true;worldRoot.dataset.stumble=String(e.variant);
 const shake=soft?null:quakeVisualFrame(e.progress,e.variant,view.clientWidth,view.clientHeight);
 worldRoot.classList.toggle('quake',!soft);
 if(!soft){
  worldRoot.style.setProperty('--quake-x',shake.x.toFixed(3)+'px');
  worldRoot.style.setProperty('--quake-y',shake.y.toFixed(3)+'px');
  worldRoot.style.setProperty('--quake-roll',shake.roll.toFixed(4)+'deg');
  worldRoot.style.setProperty('--quake-scale',(Math.ceil(shake.scale*100000)/100000).toFixed(5));
 }
 quakeCue.hidden=!(soft||voices.isFootfallMuted());
 // Fixed feet follow their original locomotion; the coat and arms catch the balance.
 stumble?.apply(e.variant,e.progress,(soft ? .42 : 1)*(moving ? (run ? .69 : .83) : 1));
}

function grantControls(){
 if(entering||!ready||enabled||launchError)return;
 if(!progress.introDone()&&!story.read().done){beginStory();return;}
 enabled=true;lastTime=0;buttons.forEach(b=>b.disabled=false);el('intro').hidden=true;
 // On a continued game the cutscene animation loop has not started.
 if(!story.read().done){worldRoot.dataset.storyIntro='complete';renderer.setAnimationLoop(tick);}
 // A conversation saved before the reveal still completes the next wall.
 queueSavedKnowledge();
 saveStatus();
}
function arrive(){
 if(!entering)return;
 entering=false;
 clearTimeout(cutoff);clearTimeout(stall);
 video.pause();
 opening.classList.add('fade');
 opening.inert=true;
 document.body.classList.remove('entering');
 if(!ready||launchError)el('intro').hidden=false;
 grantControls();
 setTimeout(()=>{opening.hidden=true;},reduced.matches?0:490);
}
launch.onclick=()=>{
 voices.unlock();
 if(progress.introDone()||reduced.matches){arrive();return;}
 opening.classList.add('flying');skip.hidden=false;
 // Set the timeout before attempting playback so a rejected or stalled movie never gates the game.
 cutoff=setTimeout(arrive,17000);
 video.play().catch(arrive);
};
skip.onclick=()=>{voices.unlock();arrive();};
video.addEventListener('ended',arrive);
video.addEventListener('error',()=>{if(opening.classList.contains('flying'))arrive();});
video.addEventListener('waiting',()=>{if(opening.classList.contains('flying')&&entering){clearTimeout(stall);stall=setTimeout(arrive,4500);}});
video.addEventListener('playing',()=>clearTimeout(stall));
const buttons=['light','talk'].map(el);buttons.forEach(b=>b.disabled=true);
const movement=createMovementInput(),joy={id:null,x:0,y:0,run:false,cx:0,cy:0,radius:1};
let drag=null,enabled=false,running=false,lit=false,yaw=0,pitch=.24,zoom=4.4;
let scene,renderer,camera,nav,avatar,pivot,beam,mix,active,spot,shadow,data,spawn,sun,sky,ground=0,lastTime=0,camFirst=true,wide=1;
let talkTimer=0,townRoot=null,guidebook=null,magicGate=null,magicDisplay=null;
const unlock=makeUnlockSequence();let unlockStart=null,keyProp=null,keyPose=null;
const unlockPanel=el('unlockScene'),unlockText=el('unlockText');
const residents=[];
const northBenchProfiles=[
 {key:'northLeft',sex:'female',label:'紺のショールの住人',faded:'フラフラ',well:'カニ達は暖かい気候を求めて常に移動してるの。',x:-8.90,z:-25.62,turn:0.055,scale:.955,patternCount:3},
 {key:'northRight',sex:'female',label:'緑のショールの住人',faded:'ねむいわー',well:'あら楽になった。\nいつもは夜は揺れなくてグッスリ眠れるのに、ここ数日夜もずっと揺れてて全然眠れないのよ。',x:-7.70,z:-25.62,turn:-0.055,scale:1.015,patternCount:3}
];
const plazaProfile={key:'residentMotion',sex:'male',label:'時計塔前の住人',faded:STARTER_FATIGUE,well:STARTER_REVIVED,x:-3.26,z:-6.58,scale:1,patternCount:3};
const libraryProfile={key:'libraryElder',sex:'male',label:'図書館前のお爺さん',faded:'むにゃむにゃ、癒しの灯りを…むにゃむにゃ。',well:'おお、おぬしは「灯台さん」というのか。カニの正式名称は「タイリクガニ」。寿命は、少なくとも千年以上にはなるのう。',x:-26.9,z:-19.0,turn:.45,scale:1,patternCount:2};
const scholarProfile={key:'libraryScholar',sex:'male',label:'時計塔そばの学者',faded:'ふひー…',well:'カニが歩けば、その背は揺れる…これこそ真理じゃ！',x:5.2,z:-15.6,turn:0,scale:1,patternCount:2};
const southwestScholarProfile={key:'southwestScholar',sex:'female',label:'南西広場の女性学者',faded:'素数…素数を数えるのよ…',well:'2、3、5、7、11、13…頭スッキリ！タイリクガニはね、分類学的にはカニよりヤドカリに近い仲間なの。巨大化するのはメスのタイリクガニだけなのよ。',x:-22.2,z:15.5,turn:.65,scale:.965,patternCount:2};
const treehouseProfile={key:'treehouseResident',sex:'female',label:'ツリーハウスの階段のそばの住人',faded:'はぁ…',well:'カニも寝てないんだから、アタシらも弱音はいてちゃいけないね！よーし！',x:38.45,z:15.6,groundY:-13.03,turn:-1.16,scale:1,patternCount:2};
const carpenterProfile={key:'headCarpenter',sex:'male',label:'建築現場の大工さん',faded:'アネゴ、無理っスー',well:'背の国の家は、内装や家具も揺れが前提の作りなんだぜ！ですよね、アネゴ！',x:29.33,z:34.13,groundY:-13.14,turn:-2.53,scale:1,patternCount:2};
const twinProfiles=[
 {key:'westTwinBlue',sex:'male',label:'双子の住人（青）',faded:'ねむねむ…',well:'カニは今、浅い海を歩いていて、ここでは寝れないんだ。海で丸くなると波で転がされてしまうからかね？だから夜通し歩きっぱなしの揺れっぱなし。な？',x:-20.288,z:-6.564,turn:2.094395102,scale:1,patternCount:2,seated:true,groundY:0},
 {key:'westTwinGreen',sex:'male',label:'双子の住人（緑）',faded:'ねむ…',well:'カニは普段は夜は脚を畳んで丸くなって眠るんだ。だけどここ数日歩きっぱなしの揺れっぱなし。な？',x:-19.868,z:-5.836,turn:2.094395102,scale:1,patternCount:2,seated:true,groundY:0}
];
const beamRay=new T.Raycaster(),beamAim=new T.Vector3(),beamForward=new T.Vector3(),beamHits=[];
function createResidentMotion(gltf,profile){
 const speaking=makeTalkTiming(Math.random,profile.patternCount??2),talkPose=makeTalkPose(gltf.scene),talkKey=profile.key+'Talk';
 const clips={TiredIdle:'Tired',RevivedIdle:'Revived',WarmUp:'WarmUp',TiredStumble:'TiredStumble',BracedStumble:'BracedStumble'};
 const mixer=new T.AnimationMixer(gltf.scene), moves={},posture=makeFatiguePosture(gltf.scene);
 for(const [state,name] of Object.entries(clips)){
  const clip=gltf.animations.find(a=>a.name===name);if(!clip)return null; moves[state]=mixer.clipAction(clip);
 }
 const state=makeResidentState({holdSeconds:.70,reviveSeconds:moves.WarmUp.getClip().duration,tiredStumbleSeconds:moves.TiredStumble.getClip().duration,bracedStumbleSeconds:moves.BracedStumble.getClip().duration,initialRevived:progress.hasRevived(profile.key)});
 let active=null,serial=-1,untilProbe=0,hit=false,lastMode='';
 function isInLight(){
  if(magicGate&&!magicGate.canInteract(pivot.position.x,pivot.position.z,profile.x,profile.z,pivot.position.y,profile.groundY??0))return false;
  if(!lit||spot.intensity<14)return false;
  beamForward.copy(spotDir).normalize();
  for(const y of (profile.seated?[.82,1.02,1.23]:[.54,.82,1.09])){
   beamAim.copy(gltf.scene.position);beamAim.y+=y*profile.scale;beamAim.sub(local);
   const len=beamAim.length();
   if(len>.08&&len<9.5){
    beamAim.divideScalar(len);
    if(beamAim.dot(beamForward)<Math.cos(spot.angle*.98))continue;
    beamRay.set(local,beamAim);beamRay.near=.045;beamRay.far=Math.max(.045,len-.23);
    beamHits.length=0;beamRay.intersectObject(townRoot,true,beamHits);
    if(!beamHits.some(h=>h.object.visible))return true;
   }
  }
  return false;
 }
 function frame(dt,quake,play){
  talkPose.clear();
  posture.clear();
  if(!play)dt=0;
  const before=state.read();
  if(before.phase==='tired'&&before.heat<1&&dt>0){
   if(!lit){hit=false;untilProbe=0;}
   else{
    untilProbe-=dt;
    if(untilProbe<=0){untilProbe=.11;hit=isInLight();}
   }
  }
  const next=state.update(dt,{isLit:hit&&lit,quake});
  if(play&&next.revived&&!before.revived){progress.markRevived(profile.key,checkpoint());saveStatus();}
  if(next.motion!==lastMode||next.serial!==serial){
   active?.stop();active=moves[next.motion];active.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
   const idle=next.motion.endsWith('Idle');active.setLoop(idle?T.LoopRepeat:T.LoopOnce,idle?Infinity:1);active.clampWhenFinished=!idle;active.play();
   active.time=next.elapsed;mixer.update(0);lastMode=next.motion;serial=next.serial;
   worldRoot.dataset[profile.key]=next.motion;
  }else if(active){
   if(next.motion.endsWith('Idle'))mixer.update(dt);
   else {active.time=next.elapsed;mixer.update(0);}
  }
  if(active&&!profile.seated){
   const duration=active.getClip().duration;
   posture.apply(fatigueWeight(next.motion,next.elapsed,duration),relaxedArmWeight(next.motion,next.elapsed,duration));
  }
  // The talk layer never touches a quake pose, even on the impact frame.
  const gesture=speaking.frame(dt,!!quake||!next.motion.endsWith('Idle'));
  if(gesture){
   talkPose.apply(gesture,profile.seated?.62:(reduced.matches?.62:1));
   if(worldRoot.dataset[talkKey]!==gesture.style)worldRoot.dataset[talkKey]=gesture.style;
  }else if(talkKey in worldRoot.dataset)delete worldRoot.dataset[talkKey];
 }
 return {frame,isRevived:()=>state.read().revived,canFace:()=>state.read().motion.endsWith('Idle'),
  speak:()=>speaking.begin(worldShaking||!state.read().motion.endsWith('Idle')),
  quiet:()=>speaking.cancel()};
}
const dialog=el('talkNotice'),talkName=el('talkName'),talkLine=el('talkLine');
const guideRemark=el('guideRemark'),guideRemarkLine=el('guideRemarkLine');
let guideRemarkTimer=0;
let releaseRemarkAt=-Infinity;
const RELEASE_REMARK='おっと…今行けるのはここまでらしいですねぇ。「あっぷでーと」というのを待たなきゃいけなそうです。今しばらくお待ちください…！';
function showGuideRemark(line,kind){
 clearTimeout(guideRemarkTimer);guideRemarkLine.textContent=line;guideRemark.hidden=false;
 guideRemark.dataset.kind=kind;worldRoot.dataset.guideRemarkAt=String(performance.now());
 guideRemarkTimer=setTimeout(()=>{guideRemark.hidden=true;},kind==='release'?10000:5500);
}
function hideGuideRemark(){clearTimeout(guideRemarkTimer);guideRemark.hidden=true;delete guideRemark.dataset.kind;}
let writingAnchor=null,writingSource=null,lastVisibleBookFrame=null;
function clearWritingVisual(){
 writingAnchor=null;writingSource=null;guidebook?.writingFX(null);delete worldRoot.dataset.guidebookWriting;
}
function queueSavedKnowledge(){
 for(const key of progress.pendingWriting())crackNarration.heard(key,true);
 const stage=progress.next();
 if(stage&&progress.canCrack(stage.id))for(const key of stage.required)crackNarration.heard(key,true);
}
function makeWritingAnchor(){
 const p=pivot.position,angle=yaw,sn=Math.sin(angle),cs=Math.cos(angle);
 const n=magicGate?.flightNav??nav;
 // Keep the fixed hover point on the walkable side of the nearest wall,
 // and prioritize the screen-right side so the writing is easy to see.
 const standard=[[1.05,-.34],[-1.05,-.34],[.82,.32],[-.82,.32],[.75,-.15],[-.75,-.15]];
 // On a phone, bringing the open book a little closer to screen center
 // prevents the pen and page from being cut off in the tighter portrait view.
 const narrow=Math.max(.56,Math.min(.79,zoom*.21*camera.aspect/.57));
 const candidates=camera.aspect<.82?[[narrow,.29],[-narrow,.29],[.62,.08],[-.62,.08],...standard]:standard;
 for(const [side,front] of candidates){
  const x=p.x+cs*side+sn*front,z=p.z-sn*side+cs*front,h=n.floor(x,z,p.y,1.5,1.75);
  if(h==null||n.constructionBlocked?.(x,z,h)||n.canFly&&!n.canFly(p.x,p.z,x,z,p.y,h))continue;
  return {yaw:angle,pos:{x,y:Math.max(p.y,h)+1.79,z}};
 }
 return {yaw:angle,pos:{x:p.x+cs*.60,y:p.y+2.05,z:p.z-sn*.60}};
}
const crackNarration=makeCrackNarration({
 shouldWrite:key=>progress.hasKnowledge(key)&&!progress.hasWritten(key),
 onWriteStart(key){
  writingAnchor=makeWritingAnchor();writingSource=lastVisibleBookFrame;
  worldRoot.dataset.guidebookWriting=key;bookWaiting=false;movement.clear();releaseJoy();endAvatarSpeech();endAlone();
 },
 onWriteDone(key){progress.markWritten(key,checkpoint());clearWritingVisual();saveStatus();},
 onWriteCancel:clearWritingVisual,
 learn:(key,revived)=>magicGate?.learn(key,revived),
 onCrack(){
  magicDisplay?.frame(0);worldRoot.dataset.magicWall='cracked';worldRoot.dataset.crackAt=String(performance.now());
  voices.crack();saveNow();
 },
 onRemark(line){if(guideRemark.hidden||guideRemark.dataset.kind!=='release')showGuideRemark(line,'crack');}
});
const actions={};const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
const gaze=new T.Vector3(),ideal=new T.Vector3(),local=new T.Vector3(),spotDir=new T.Vector3(),head=new T.Quaternion(),vdir=new T.Vector3(),wdir=new T.Vector3();
const vec=p=>new T.Vector3(...(Array.isArray(p)?p:[p?.x??0,p?.y??0,p?.z??0]));
let probeEdge,edgeAt=0,probeAt=-1000,edgeHold=0,edgeHit=null;
const edgeNotice=el('edgeNotice'),edgePoint=new T.Vector3();
const edgeCopy={
 solid:['壁や柵があります','向きを変えて進めます'],
 drop:['足元に段差があります','階段や通路から進めます']
};
function hideEdge(){edgeNotice.hidden=true;edgeHit=null;}
function clearEdge(){edgeHold=0;edgeAt=0;probeAt=-1000;hideEdge();}
function blockedFeedback(dt,time,dx,dz,fx,fz){
 if(!probeEdge)return;
 const request=Math.hypot(dx,dz);
 const forward=request<1e-6?0:((pivot.position.x-fx)*dx+(pivot.position.z-fz)*dz)/(request*request);
 if(request>.004&&forward<.40){
  edgeHold+=dt;
  if(edgeHold>.14&&time-probeAt>440){
   probeAt=time;
   const worksite=nav.constructionBlocked(pivot.position.x+dx/request*.65,pivot.position.z+dz/request*.65,ground);
   const nearConstruction=(magicGate&&!magicGate.canMove(pivot.position.x,pivot.position.z,pivot.position.x+dx/request*.65,pivot.position.z+dz/request*.65,.20,ground,ground));
   const h=worksite?{kind:'solid',x:pivot.position.x+dx/request*.45,z:pivot.position.z+dz/request*.45,y:ground}:nearConstruction?{kind:'limit'}:probeEdge(pivot.position.x,ground,pivot.position.z,dx,dz);
   if(h?.kind==='limit')hideEdge();
   else if(h&&edgeCopy[h.kind]){
    const message=edgeCopy[h.kind];
    if(!edgeHit||edgeHit.kind!==h.kind){
     edgeNotice.dataset.kind=h.kind;el('edgeTitle').textContent=message[0];el('edgeDetail').textContent=message[1];
    }
    edgeHit=h;edgeAt=time+1660;edgeNotice.hidden=false;
   }
  }
 }else{
  edgeHold=0;
  if(request>.005&&forward>.55&&edgeHit)edgeAt=Math.min(edgeAt,time+325);
 }
 if(edgeHit&&time>edgeAt)hideEdge();
}
function positionEdge(){
 if(!edgeHit||edgeNotice.hidden)return;
 edgePoint.set(edgeHit.x,edgeHit.y+.59,edgeHit.z).project(camera);
 const w=view.clientWidth,h=view.clientHeight;
 const x=edgePoint.z>1?w*.50:clamp((edgePoint.x*.5+.5)*w,Math.min(w*.44,132),w-Math.min(w*.44,132));
 const y=edgePoint.z>1?h*.60:clamp((.5-edgePoint.y*.5)*h,Math.min(138,h*.35),h*.78);
 edgeNotice.style.left=x+'px';edgeNotice.style.top=y+'px';
}
function clip(name){const next=actions[name];if(!next||next===active)return;if(active)active.fadeOut(.12);active=next;next.reset().setEffectiveWeight(1).fadeIn(.12).play();}
function spotToggle(){if(!enabled||unlock.active())return;lit=!lit;el('light').setAttribute('aria-pressed',String(lit));}
function runToggle(){if(enabled)running=!running;}
function help(){const q=el('instructions');q.hidden=!q.hidden;el('help').setAttribute('aria-expanded',String(!q.hidden));}
function talk(){
 if(!enabled||!pivot||crackNarration.writing()||unlock.active())return;
 const p=pivot.position,x=Math.sin(pivot.rotation.y),z=Math.cos(pivot.rotation.y);
 let target=null,best=Infinity;
 for(const entry of residents){
  const q=entry.point,dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);
  if(d>2.65||Math.abs(q.y-p.y)>=1.5||(magicGate&&!magicGate.canInteract(p.x,p.z,q.x,q.z,p.y,q.y)))continue;
  const ahead=d>.001?(x*dx+z*dz)/d:1;
  // Keep distance predominant, but allow turning toward either neighbor at the bench.
  const rank=d-.31*ahead;
  if(rank<best){target=entry;best=rank;}
 }
 for(const entry of residents)if(entry!==target){entry.motion?.quiet();entry.facing?.stop();}
 target?.facing?.begin(p);
 target?.motion?.speak();
 const revived=!!target?.motion?.isRevived();
 if(guideRemark.dataset.kind==='hint')hideGuideRemark();
 if(target){progress.recordTalk(target.profile.key,revived,checkpoint());saveStatus();crackNarration.heard(target.profile.key,revived);}
 if(target&&!worldShaking)voices.play(target.profile.sex,revived);
 else voices.stop();
 if(target){
  endAlone();
  if(avatarSpeech.begin(worldShaking))avatarTalkTarget=target.point;
 }else{
  endAvatarSpeech();
  aloneTiming.begin(worldShaking);
 }
 talkName.hidden=!target;
 talkName.textContent=target?.profile.label??'';
 talkLine.textContent=target
  ? (revived ? target.profile.well : target.profile.faded)
  : '近くの住人に話しかけられます。';
 dialog.hidden=false;clearTimeout(talkTimer);
 const hint=starterHint(target?.profile.key,revived);
 talkTimer=setTimeout(()=>{dialog.hidden=true;target?.facing?.stop();if(hint)showGuideRemark(hint,'hint');},target?Math.max(5500,talkLine.textContent.length*115):2000);
}
function positionLabel(){
 const {x,z}=pivot.position;
 const inClockSteps=Math.max(Math.abs(x+8.3),Math.abs(z+13))<5.02&&ground>.08;
 const southEntrance=Math.abs(x+8.3)<2.25&&Math.abs(z-27.55)<2.1&&ground>-.45;
 const northBench=Math.abs(x+8.3)<3.2&&Math.abs(z+25.62)<3.5&&ground>-.2;
 const byLibrary=x>-37.8&&x<-22.2&&z>-24&&z<-15.5&&ground>-.4;
 const radius=Math.hypot(x+8.3,z+13);
 const place=ground<-28.45?'甲羅・甲羅への石段':ground<-25.5?'農場地帯':ground<-14.0?'農地への階段':ground<-12.72?(radius>72?'農地のツリーハウス':'住宅街'):radius>42&&Math.abs(z+13)<4&&ground>-.55&&ground<1?'陸橋・ワイヤー塔周辺':radius>40&&ground>-12.6?'ツリーハウス・通路':southEntrance?'南の石段の入口':ground<-.40?'南の石段':inClockSteps?'時計塔の石段':northBench?'時計塔北側のベンチ':byLibrary?'図書館前':'時計塔の広場';
 const location=el('location');if(location.textContent!==place)location.textContent=place;
}
function endAlone(){aloneTiming.cancel();alonePose?.clear();delete worldRoot.dataset.avatarAlone;}
function endAvatarSpeech(){avatarSpeech.cancel();avatarTalkTarget=null;avatarTalk?.clear();delete worldRoot.dataset.avatarTalk;}
function reset(){
 if(!enabled||unlock.active())return;voices.stop();
 clearEdge();clearTimeout(talkTimer);dialog.hidden=true;hideGuideRemark();crackNarration.reset();
 for(const entry of residents){entry.motion?.quiet();entry.facing?.reset();}
 endAvatarSpeech();endAlone();
 yaw=data.spawnYaw??0;pitch=.24;zoom=4.4;ground=nav.floor(spawn.x,spawn.z,spawn.y,2,4)??spawn.y;pivot.position.set(spawn.x,ground,spawn.z);pivot.rotation.y=yaw;
 lastVisibleBookFrame=guidebook?.reset(pivot.position,pivot.rotation.y,magicGate?.flightNav??nav)??null;bookWaiting=false;bookDeparture.reset();
 camFirst=true;wide=1;positionLabel();movement.clear();releaseJoy();if(lit)spotToggle();running=false;
 if(ready){queueSavedKnowledge();saveNow();}
}
bindTouchAction(el('light'),spotToggle);bindTouchAction(el('talk'),talk);el('help').onclick=help;
const restartConfirm=el('restartConfirm');
el('restartGame').onclick=()=>{restartConfirm.hidden=false;};
el('restartNo').onclick=()=>{restartConfirm.hidden=true;};
el('restartYes').onclick=()=>{
 if(!progress.clear()){saveStatus();return;}
 // Suppress pagehide checkpoint writes from this old session.
 restarting=true;enabled=false;introducing=false;voices.stop();voices.stopFootfall();movement.clear();releaseJoy();
 location.reload();
};
saveStatus();
// Restore audio contexts when mobile browsers suspend them after a video or tab switch.
function rearmAudio(){if(enabled){voices.unlock();}}
window.addEventListener('pointerdown',rearmAudio,{capture:true,passive:true});
window.addEventListener('touchend',rearmAudio,{capture:true,passive:true});
window.addEventListener('click',rearmAudio,{capture:true,passive:true});
window.addEventListener('keydown',rearmAudio,{capture:true});
window.addEventListener('keydown',e=>{
 if(!enabled||unlock.active())return;
 if(e.code==='Escape'&&!el('instructions').hidden){help();return;}
 if(e.ctrlKey||e.metaKey||e.altKey){movement.update(e,false);return;}
 if(e.code==='KeyT'||e.key?.toLowerCase()==='t'){e.preventDefault();if(!e.repeat)talk();return;}
 const code=movement.update(e,true);if(!code)return;e.preventDefault();
 if(!e.repeat&&code==='KeyE')spotToggle();if(!e.repeat&&code==='KeyR')reset();if(!e.repeat&&code==='KeyF')runToggle();
});
window.addEventListener('keyup',e=>movement.update(e,false));
window.addEventListener('blur',()=>{movement.clear();releaseJoy();drag=null;});
document.addEventListener('visibilitychange',()=>{quakeClock.setVisible(!document.hidden);if(document.hidden){if(enabled)saveNow();voices.stop();voices.stopFootfall();movement.clear();releaseJoy();endAvatarSpeech();endAlone();stumble?.reset();clearQuakeVisual();}});
view.addEventListener('pointerdown',e=>{if(!enabled||unlock.active()||drag||e.button>0)return;if(e.cancelable)e.preventDefault();drag={id:e.pointerId,x:e.clientX,y:e.clientY};try{view.setPointerCapture(e.pointerId);}catch{}},{passive:false});
view.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;yaw-=(e.clientX-drag.x)*.008;pitch=clamp(pitch+(e.clientY-drag.y)*.006,-.19,1.05);drag.x=e.clientX;drag.y=e.clientY;});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(ev,e=>{if(drag?.id===e.pointerId)drag=null;});
view.addEventListener('wheel',e=>{if(!enabled||unlock.active())return;e.preventDefault();zoom=clamp(zoom+e.deltaY*.007,2.3,7);},{passive:false});
const stick=el('joystick'),knob=el('knob');
const joystick=bindJoystick(stick,knob,joy,{enabled:()=>enabled&&!unlock.active()});
function releaseJoy(){joystick.release();}
// Browser-native text selection and long-press menus can steal a pointer.
// Do not allow them over the game UI; recover to a neutral stick if Safari
// nevertheless enters selection mode.
function clearGameSelection(){
 const selection=window.getSelection?.();
 if(!selection||selection.isCollapsed)return;
 if(!worldRoot.contains(selection.anchorNode)&&!worldRoot.contains(selection.focusNode))return;
 selection.removeAllRanges();releaseJoy();drag=null;
}
document.addEventListener('selectionchange',clearGameSelection);
worldRoot.addEventListener('selectstart',e=>{e.preventDefault();releaseJoy();drag=null;});
worldRoot.addEventListener('contextmenu',e=>{e.preventDefault();releaseJoy();drag=null;});
worldRoot.addEventListener('dragstart',e=>e.preventDefault());
window.addEventListener('pagehide',()=>{if(enabled)saveNow();movement.clear();releaseJoy();drag=null;});
function resize(){if(!renderer)return;const w=view.clientWidth,h=view.clientHeight;if(!(w&&h))return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=(w<h?59:52)+22*wide;camera.updateProjectionMatrix();}
window.addEventListener('resize',resize);
function disk(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,30);g.addColorStop(0,'rgba(12,20,26,.42)');g.addColorStop(.45,'rgba(12,20,26,.32)');g.addColorStop(1,'rgba(12,20,26,0)');x.fillStyle=g;x.fillRect(0,0,64,64);const m=new T.Mesh(new T.PlaneGeometry(.75,.75),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));m.rotation.x=-Math.PI/2;scene.add(m);return m;}
// The wall remains collidable and cracked throughout the cinematic, until
// the key's thrust hits it. Save only finished world facts (not camera state).
function beginUnlock(hit){
 if(!unlock.begin(hit))return;
 const p=pivot.position,back=new T.Vector3(hit.x,ground,hit.z).addScaledVector(new T.Vector3(hit.nx,0,hit.nz),1.05);
 const h=nav.floor(back.x,back.z,ground,.6,.6);if(h!==null)back.y=h;
 const angle=Math.atan2(-hit.nx,-hit.nz),dir=camera.getWorldDirection(new T.Vector3());
 unlockStart={p:p.clone(),back,angle,fromYaw:pivot.rotation.y,cam:camera.position.clone(),look:camera.position.clone().addScaledVector(dir,zoom),fov:camera.fov,book:lastVisibleBookFrame};
 bookWaiting=false;movement.clear();releaseJoy();drag=null;clearEdge();clearTimeout(talkTimer);dialog.hidden=true;hideGuideRemark();endAvatarSpeech();endAlone();voices.stop();stumble?.reset();clearQuakeVisual();
 document.body.classList.add('wall-unlock');el('instructions').hidden=true;el('help').setAttribute('aria-expanded','false');
 unlockText.textContent=hit.id==='starter'?FIRST_DECLARATION:(hit.declaration??'この世界について、新しい知識を得ました！');
 saveNow();
}
function unlockTick(dt){
 const state=unlock.frame(dt);if(!state||!unlockStart)return;
 const u=unlockStart,hit=state.info,p=pivot.position,forward=new T.Vector3(Math.sin(u.angle),0,Math.cos(u.angle)),right=new T.Vector3(Math.cos(u.angle),0,-Math.sin(u.angle));
 const d=Math.atan2(Math.sin(u.angle-u.fromYaw),Math.cos(u.angle-u.fromYaw));
 pivot.rotation.y=u.fromYaw+d*Math.min(1,state.back*2.6);
 p.copy(u.p).lerp(u.back,state.back).addScaledVector(forward,.125*state.thrust);
 ground=p.y;
 // Feet actually step backwards in the existing walk cycle, not a teleport.
 const retreat=state.phase==='retreat'&&state.back<.995;
 keyPose?.clear();avatarTalk?.clear();alonePose?.clear();stumble?.reset();
 clip(retreat?'Walk':'Idle');if(retreat&&active)active.timeScale=-1.15;
 mix.update(Math.max(.001,dt));pivot.updateMatrixWorld(true);
 const prop=poseKey(state,p,hit);
 // Right hand and key use exactly the same grip point after grasp.
 const toWorld=v=>v.clone().applyAxisAngle(new T.Vector3(0,1,0),u.angle).add(p);
 const keyAxis=prop.axis.clone().applyAxisAngle(new T.Vector3(0,1,0),u.angle);
 const desiredGrip=toWorld(prop.grip);
 const held=state.t>=state.timing.grasp&&state.t<state.timing.release;
 const relaxed=1-state.returnAmount;
 const palm=keyPose?.apply(desiredGrip,prop.reach,Math.max(state.ready,state.thrust)*relaxed,keyAxis,prop.twist*relaxed)??desiredGrip;
 // Remember the last real hand position, and detach the key once retracted.
 if(held)u.keyRelease={grip:palm.clone(),axis:keyAxis.clone(),twist:prop.twist};
 if(!state.keyReturning&&state.t>=state.timing.rise&&prop.scale>.002){
  keyProp?.show(held?palm:desiredGrip,keyAxis,prop.scale,prop.twist,right);
 }else keyProp?.hide();
 if(guidebook){
  const base=guidebook.frame(Math.max(.001,dt),p,pivot.rotation.y,magicGate.flightNav,false);
  const b=toWorld(new T.Vector3(.60*state.pull,.59+.10*state.pull,.48-.04*state.pull));
  const old=u.book??base,amount=Math.min(1,state.back*1.6),returning=state.endBlend;
  const pos=new T.Vector3(old.pos.x,old.pos.y,old.pos.z).lerp(b,amount).lerp(new T.Vector3(base.pos.x,base.pos.y,base.pos.z),returning);
  const blend=(x,y)=>x+(y-x)*amount;
  const angle=old.yaw+Math.atan2(Math.sin(u.angle-old.yaw),Math.cos(u.angle-old.yaw))*amount;
  const book={...base,pos,closed:(old.closed??0)*(1-amount)*(1-returning),closedYaw:old.closedYaw??old.yaw,yaw:angle+Math.atan2(Math.sin(base.yaw-angle),Math.cos(base.yaw-angle))*returning,
   pitch:blend(old.pitch,0)*(1-returning)+base.pitch*returning,roll:blend(old.roll,0)*(1-returning)+base.roll*returning,
   left:blend(old.left,0)*(1-returning)+base.left*returning,right:blend(old.right,0)*(1-returning)+base.right*returning,page:base.page*returning};
  guidebook.apply(book);lastVisibleBookFrame=book;worldRoot.dataset.guidebookFlight='unlock';
 }
 let lookTarget=state.keyLook>0? (held?palm:desiredGrip).clone().addScaledVector(keyAxis,prop.scale*.21):null;
 if(state.keyReturning){
  const origin=u.keyRelease??{grip:palm.clone(),axis:keyAxis.clone(),twist:prop.twist};
  const page=guidebook?.pageAnchor()??toWorld(new T.Vector3(.40,.70,.44));
  const flying=returnKeyPose(origin,page,state.returnAmount);
  keyProp?.show(flying.grip,flying.axis,flying.scale,flying.twist,right);
  lookTarget=flying.grip.clone().addScaledVector(flying.axis,.21*flying.scale);
  worldRoot.dataset.keyReturn=state.returnAmount.toFixed(3);
 }else delete worldRoot.dataset.keyReturn;
 // Let him watch the key disappear into the page, pause there, and return
 // to a forward gaze as the camera leaves the close-up.
 if(state.t>=state.timing.vanish&&state.keyLook>0)lookTarget=guidebook?.pageAnchor()??toWorld(new T.Vector3(.40,.70,.44));
 const keyLook=lookTarget?keyPose?.lookAt(lookTarget,state.keyLook):null;
 if(keyLook)worldRoot.dataset.keyGaze=[keyLook.yaw,keyLook.pitch,keyLook.weight].map(n=>n.toFixed(3)).join(',');
 else delete worldRoot.dataset.keyGaze;
 if(state.dialog!==!unlockPanel.hidden)unlockPanel.hidden=!state.dialog;
 if(state.impact){
  if(magicGate.breakWall(hit.id)){
   magicDisplay.frame(0);renderer.refreshMagicWalls?.(scene);worldRoot.dataset.magicWall=magicGate.activeState();worldRoot.dataset.wallImpact=String(performance.now());
   // Use the game's existing crack recording for the local shatter.
   voices.crack();
   lit=false;el('light').setAttribute('aria-pressed','false');spot.intensity=0;saveNow();
  }
 }
 magicDisplay?.frame(dt);
 const portrait=camera.aspect<1;
 // Front three-quarter close-up looks at the avatar, flat book and rising key.
 const closeCam=p.clone().addScaledVector(forward,portrait?2.17:2.35).addScaledVector(right,portrait?-.68:-1.03);closeCam.y=ground+(portrait?1.65:1.72);
 const closeLook=p.clone().addScaledVector(forward,.24);closeLook.y=ground+.94;
 // Switch gently to a front-side angle before impact, so the crack itself
 // and the tip of the key remain in the same frame without occluding the actor.
 const swing=state.ready*(1-.60*state.returnAmount);
 const sideCam=p.clone().addScaledVector(forward,.66).addScaledVector(right,portrait?-2.02:-1.94);sideCam.y=ground+1.68;
 closeCam.lerp(sideCam,swing);closeLook.addScaledVector(forward,.25*swing).addScaledVector(right,.17*state.returnAmount);

 const normalLook=p.clone();normalLook.y+=1.43;normalLook.x+=Math.sin(yaw)*.42;normalLook.z+=Math.cos(yaw)*.42;
 const normalCam=normalLook.clone();normalCam.x-=Math.sin(yaw)*zoom*Math.cos(pitch);normalCam.z-=Math.cos(yaw)*zoom*Math.cos(pitch);normalCam.y+=zoom*Math.sin(pitch);
 const behind=nav.floor(normalCam.x,normalCam.z,ground,8,12);if(behind!==null)normalCam.y=Math.max(normalCam.y,behind+.72);
 const camAmount=state.cinema;
 camera.position.copy(u.cam).lerp(closeCam,camAmount).lerp(normalCam,state.endBlend);
 const cameraInside=(camera.position.x-hit.x)*hit.nx+(camera.position.z-hit.z)*hit.nz;
 const fadeWeight=clamp((.18-cameraInside)/.36,0,1);
 magicDisplay?.cameraFade(1-.88*state.cinema*fadeWeight,hit.id);
 const look=u.look.clone().lerp(closeLook,camAmount).lerp(normalLook,state.endBlend);
 camera.fov=u.fov+((portrait?56+8*swing:43+9*swing)-u.fov)*camAmount;camera.fov+=( (portrait?59:52)-camera.fov)*state.endBlend;
 camera.updateProjectionMatrix();camera.lookAt(look);camera.updateMatrixWorld();
 shadow.position.set(p.x,ground+.038,p.z);
 spot.position.copy(p).add(new T.Vector3(0,1.15,0));spot.target.position.copy(spot.position).addScaledVector(forward,4);
 spot.intensity+=(lit?113-spot.intensity:-spot.intensity)*(1-Math.exp(-dt*7));
 worldRoot.dataset.playerPosition=[p.x,p.y,p.z].map(n=>n.toFixed(3)).join(',');worldRoot.dataset.wallUnlock=state.phase;worldRoot.dataset.keyTwistDegrees=(prop.twist*180/Math.PI).toFixed(1);
 renderer.render(scene,camera);
 if(state.done){
  keyPose?.clear();keyProp?.hide();magicDisplay?.cameraFade(1);unlock.clear();unlockStart=null;unlockPanel.hidden=true;document.body.classList.remove('wall-unlock');
  delete worldRoot.dataset.wallUnlock;delete worldRoot.dataset.keyTwistDegrees;delete worldRoot.dataset.keyReturn;delete worldRoot.dataset.keyGaze;movement.clear();releaseJoy();camFirst=false;wide=0;saveNow();
 }
}
function gatedFloor(x,z){
 const p=pivot.position,h=nav.goalFloor(x,z,ground);
 if(h===null)return null;
 if(unlock.active())return null;
 const hit=magicGate?.tryTouch(p.x,p.z,x,z,ground);
 if(hit){
  if(hit.id===RELEASE_STOP){
   // The crack remains visible and recorded. Never start the key cinematic.
   const now=performance.now();
   if(now-releaseRemarkAt>11000){
    releaseRemarkAt=now;clearTimeout(talkTimer);dialog.hidden=true;
    showGuideRemark(RELEASE_REMARK,'release');saveNow();
   }
   return null;
  }
  beginUnlock(hit);return null;
 }
 return h<-.55||magicGate&&!magicGate.canMove(p.x,p.z,x,z,.20,ground,h)?null:h;
}
function move(dx,dz,dt){const x=pivot.position.x,z=pivot.position.z;
 let nx=x+dx,nz=z+dz,h=gatedFloor(nx,nz);
 if(h===null){h=gatedFloor(nx,z);nz=z;}
 if(h===null){nx=x;nz=z+dz;h=gatedFloor(nx,nz);}
 if(h===null)return false;
 ground=h;pivot.position.x=nx;pivot.position.z=nz;pivot.position.y+=(h-pivot.position.y)*(1-Math.exp(-dt*22));
 return Math.hypot(nx-x,nz-z)>.0005;
}
function tick(time){if(!enabled&&!introducing)return;const realDt=lastTime?Math.max(.001,(time-lastTime)/1000):.016,dt=clamp(realDt,.001,.09);lastTime=time;
 if(introducing){storyTick(dt,time);return;}
 if(unlock.active()){unlockTick(Math.min(realDt,.18));return;}
 const input=movement.read(running);
 const recording=!!crackNarration.writing();
 const x=recording?0:joy.x+input.x,z=recording?0:joy.y+input.z;
 const length=Math.hypot(x,z),run=input.run||joy.run,speed=run?2.35:1.22,k=speed*dt/Math.max(length,1);
 let dx=(z*Math.sin(yaw)-x*Math.cos(yaw))*k,dz=(z*Math.cos(yaw)+x*Math.sin(yaw))*k;
 const fx=pivot.position.x,fz=pivot.position.z;
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.055));let moved=false;
 for(let i=0;i<steps;i++){moved=move(dx/steps,dz/steps,dt/steps)||moved;if(unlock.active())break;}
 if(unlock.active()){unlockTick(0);return;}
 blockedFeedback(dt,time,dx,dz,fx,fz);
 if(moved){const dest=Math.atan2(dx,dz),d=Math.atan2(Math.sin(dest-pivot.rotation.y),Math.cos(dest-pivot.rotation.y));pivot.rotation.y+=d*(1-Math.exp(-16*dt));}
 clip(moved?(run?'Run':'Walk'):(lit?'Illuminate':'Idle'));if(active===actions.Walk)active.timeScale=1.52;if(active===actions.Run)active.timeScale=1.52;
 avatarTalk?.clear();alonePose?.clear();
 stumble?.reset();
 mix.update(dt);
 const quake=quakeClock.update(time,!entering&&ready);
 const gesture=avatarSpeech.frame(dt,!!quake);
 if(gesture){
  if(!moved&&!lit&&avatarTalkTarget){
   const q=avatarTalkTarget,p=pivot.position;
   const dest=Math.atan2(q.x-p.x,q.z-p.z);
   const d=Math.atan2(Math.sin(dest-pivot.rotation.y),Math.cos(dest-pivot.rotation.y));
   pivot.rotation.y+=d*(1-Math.exp(-13*dt));
  }
  avatarTalk?.apply(gesture,(reduced.matches ? .64 : 1)*(moved ? (run ? .77 : .91) : 1));
  if(worldRoot.dataset.avatarTalk!==gesture.style)worldRoot.dataset.avatarTalk=gesture.style;
 }else if(avatarTalkTarget||'avatarTalk' in worldRoot.dataset)endAvatarSpeech();
 const solo=aloneTiming.frame(dt,!!quake);
 if(solo){
  alonePose?.apply(solo,(reduced.matches?.78:1)*(moved?(run?.83:.92):1));
  worldRoot.dataset.avatarAlone=solo.style;
 }else if('avatarAlone' in worldRoot.dataset)endAlone();
 // The quake wins before any gesture rotation is applied, including impact.
 quakeFrame(quake,moved,run);
 positionLabel();
 crackNarration.frame(crackNarration.writing()?dt:Math.min(realDt,1),!dialog.hidden);
 magicDisplay?.frame(dt);
 if(guidebook){
  let g=guidebook.frame(dt,pivot.position,pivot.rotation.y,magicGate?.flightNav??nav,moved&&run),flight='following';
  if(bookWaiting&&lastBookFrame){
   const d=bookDeparture.frame(dt,moved);
   if(!d.started){lastBookFrame=introBookFrame(g,pivot.position,pivot.rotation.y,{step:1,time:0},camera.position);g=lastBookFrame;flight='waiting-closed';}
   else if(d.closed>0){
    const f=d.blend,src=lastBookFrame;
    g={...g,closed:d.closed,closedYaw:src.closedYaw,pos:{x:g.pos.x+(src.pos.x-g.pos.x)*f,y:g.pos.y+(src.pos.y-g.pos.y)*f,z:g.pos.z+(src.pos.z-g.pos.z)*f}};flight='opening';
   }else bookWaiting=false;
   guidebook.apply(g);
  }
  const writing=crackNarration.writing();
  if(writing&&writingAnchor){
   writingSource??=lastVisibleBookFrame??g;
   g=writingBookFrame(g,writingSource,writingAnchor,writing.time,WRITING_SECONDS);
   guidebook.apply(g);guidebook.writingFX(g,writing.time,WRITING_SECONDS);flight='writing';
  }
  lastVisibleBookFrame=g;
  worldRoot.dataset.guidebookFlight=flight;worldRoot.dataset.guidebookClosed=(g.closed??0).toFixed(3);
  worldRoot.dataset.guidebookPosition=[g.pos.x,g.pos.y,g.pos.z].map(v=>v.toFixed(3)).join(",");
 }
 shadow.position.set(pivot.position.x,ground+.038,pivot.position.z);worldRoot.dataset.playerPosition=[pivot.position.x,pivot.position.y,pivot.position.z].map(v=>v.toFixed(3)).join(",");
 pivot.updateMatrixWorld(true);
 const f=pivot.rotation.y;vdir.set(Math.sin(f),0,Math.cos(f));
 local.copy(pivot.position).addScaledVector(vdir,.16);local.y+=1.15;spotDir.copy(vdir);spotDir.y=-.31;
 if(beam&&active===actions.Illuminate){beam.getWorldPosition(local);beam.getWorldQuaternion(head);wdir.set(0,1,0).applyQuaternion(head);if(wdir.dot(vdir)>.64)spotDir.copy(wdir);}
 spot.position.copy(local);spot.target.position.copy(local).addScaledVector(spotDir,5);
 spot.intensity+=(lit?113-spot.intensity:-spot.intensity)*(1-Math.exp(-dt*7));
 for(const entry of residents){
  entry.motion?.frame(dt,quake,!entering&&ready);
  // Recovery and bracing both take precedence over turning the resident.
  if(!entering&&ready)entry.facing?.frame(dt,pivot.position,!!quake||worldShaking||entry.motion?.canFace()===false);
 }
 const shade=clamp((-ground-8)/5,0,1);
 sun.intensity+=((1.54-.97*shade)-sun.intensity)*(1-Math.exp(-dt*2.5));
 sky.intensity+=((1.49-.54*shade)-sky.intensity)*(1-Math.exp(-dt*2.5));
 gaze.copy(pivot.position);gaze.y+=1.43;gaze.x+=Math.sin(yaw)*.42;gaze.z+=Math.cos(yaw)*.42;
 const clear=zoom+3.35*wide;ideal.copy(gaze);ideal.x-=Math.sin(yaw)*clear*Math.cos(pitch);ideal.z-=Math.cos(yaw)*clear*Math.cos(pitch);ideal.y+=clear*Math.sin(pitch);
 const behind=nav.floor(ideal.x,ideal.z,ground,8,12);if(behind!==null)ideal.y=Math.max(ideal.y,behind+.72);
 if(camFirst){camera.position.copy(ideal);camFirst=false;}else camera.position.lerp(ideal,1-Math.exp(-dt*11));
 if(moved||drag)wide*=Math.exp(-dt*2.5);
 camera.fov=(camera.aspect<1?59:52)+22*wide;camera.updateProjectionMatrix();gaze.y+=3.3*wide;
 camera.lookAt(gaze);camera.updateMatrixWorld();positionEdge();renderer.render(scene,camera);
}
function storyTick(dt,time){
 const state=story.frame(dt);
 if(state.done){finishStory();return;}
 renderStoryUI(state);worldRoot.dataset.storyIntro=String(state.step);worldRoot.dataset.introPose=state.pose;
 // No navigation, lighting, NPC interaction or quake while the introduction plays.
 introPose?.clear();clip('Idle');mix.update(dt);
 introPose?.apply(state.pose,state.time,reduced.matches?.72:1);
 const p=pivot.position,f=pivot.rotation.y,sn=Math.sin(f),cs=Math.cos(f);
 // Slightly behind the lighthouse; its back and the book's cover are both readable.
 const portrait=camera.aspect<1;
 // Waist-up dialogue framing. The lower body falls behind the text panel,
 // with a slightly wider lens only on very narrow phones.
 const distance=portrait?2.02:1.95;
 const side=.60*distance,forward=-.86*distance;
 const lookSide=-.22,lookForward=.60;
 ideal.set(p.x+cs*side+sn*forward,p.y+1.29,p.z-sn*side+cs*forward);
 gaze.set(p.x+cs*lookSide+sn*lookForward,p.y+(portrait?.99:1.05),p.z-sn*lookSide+cs*lookForward);
 let storyFov=portrait?Math.max(48,48+Math.max(0,.44-camera.aspect)*42):46;
 if(state.closing){
  const u=Math.max(0,Math.min(1,(state.time-1.20)/.8));
  const normal=new T.Vector3(p.x-Math.sin(yaw)*zoom*Math.cos(pitch),p.y+1.43+zoom*Math.sin(pitch),p.z-Math.cos(yaw)*zoom*Math.cos(pitch));
  ideal.lerp(normal,u*u*(3-2*u));gaze.lerp(new T.Vector3(p.x+sn*.42,p.y+1.43,p.z+cs*.42),u);storyFov+=( (portrait?59:52)-storyFov)*u;
 }
 camera.position.copy(ideal);camera.fov=storyFov;camera.updateProjectionMatrix();camera.lookAt(gaze);camera.updateMatrixWorld();
 if(guidebook){const base=guidebook.frame(dt,p,f,magicGate?.flightNav??nav,false);
  lastBookFrame=introBookFrame(base,p,f,state,camera.position);guidebook.apply(lastBookFrame);lastVisibleBookFrame=lastBookFrame;
  worldRoot.dataset.guidebookFlight=state.arriving?'descending-closed':'speaking-closed';
  worldRoot.dataset.guidebookClosed='1.000';
  worldRoot.dataset.guidebookPosition=[lastBookFrame.pos.x,lastBookFrame.pos.y,lastBookFrame.pos.z].map(v=>v.toFixed(3)).join(',');}
 shadow.position.set(p.x,ground+.038,p.z);pivot.updateMatrixWorld(true);
 worldRoot.dataset.playerPosition=[p.x,p.y,p.z].map(v=>v.toFixed(3)).join(',');
 renderer.render(scene,camera);
}
async function init(){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
 if(ctx)renderer=new T.WebGLRenderer({canvas,context:ctx,antialias:true,alpha:false,powerPreference:'high-performance'});
 else{renderer=new SoftwareRenderer();}renderer.setPixelRatio(Math.min(devicePixelRatio||1,window.matchMedia('(pointer:coarse)').matches?1.5:1.6));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;view.append(renderer.domElement);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();enabled=false;ready=false;launchError='3Dの表示が中断しました。ページを再読み込みしてください。';msg.textContent=launchError;if(!entering)el('intro').hidden=false;});
 scene=new T.Scene();scene.background=new T.Color('#8198ad');scene.fog=new T.FogExp2('#8198ad',.0125);
 camera=new T.PerspectiveCamera(52,1,.08,240);resize();
 sky=new T.HemisphereLight('#dce9ff','#635250',1.49);scene.add(sky);sun=new T.DirectionalLight('#fff0ce',1.54);sun.position.set(-8,18,12);scene.add(sun);
 spot=new T.SpotLight('#ffb96f',0,13,.34,.63,1.71);scene.add(spot,spot.target);
 const load=new GLTFLoader();
 const expansionReady=Promise.all([1,2,3,4].map(i=>load.loadAsync('./island-expansion-'+i+'.glb?v=68')));
 const navigationReady=fetch('./island-walkmesh.bin?v=53').then(r=>{if(!r.ok)throw Error('島の探索データを読み込めませんでした');return r.arrayBuffer();});
 const [town,char,info,resident,frontier,leftResident,rightResident,elderResident,treehouseResident,blueTwin,greenTwin,scholarResident,carpenterResident,purpleScholar]=await Promise.all([load.loadAsync('./district.glb?v=68'),load.loadAsync('./avatar.glb'),fetch('./route.json?v=68').then(r=>{if(!r.ok)throw Error('route.json '+r.status);return r.json();}),load.loadAsync('./resident01-motion.glb?v=11').catch(()=>load.loadAsync('./resident01-tired.glb?v=9').catch(error=>{console.warn('Resident asset unavailable',error);return null;})),fetch('./ground-boundary.json?v=53').then(r=>{if(!r.ok)throw Error('Ground boundary unavailable');return r.json();}).catch(error=>{console.warn(error);return [];}),
 load.loadAsync('./resident02-indigo.glb?v=16').catch(error=>{console.warn('North bench resident 02 is unavailable',error);return null;}),
 load.loadAsync('./resident03-sage.glb?v=63').catch(error=>{console.warn('North bench resident 03 is unavailable',error);return null;}),
 load.loadAsync('./resident04-elder.glb?v=21').catch(error=>{console.warn('Library elder resident is unavailable',error);return null;}),
 load.loadAsync('./resident05-lively.glb?v=63').catch(error=>{console.warn('Treehouse resident is unavailable',error);return null;}),
 load.loadAsync('./resident06-twin-blue.glb?v=63').catch(error=>{console.warn('Blue twin unavailable',error);return null;}),
 load.loadAsync('./resident07-twin-green.glb?v=63').catch(error=>{console.warn('Green twin unavailable',error);return null;}),
 load.loadAsync('./resident08-scholar-red.glb?v=63').catch(error=>{console.warn('Library scholar unavailable',error);return null;}),
 load.loadAsync('./resident09-carpenter.glb?v=38').catch(error=>{console.warn('Construction carpenter unavailable',error);return null;}),
 load.loadAsync('./resident10-scholar-purple.glb?v=67').catch(error=>{console.warn('Southwest scholar unavailable',error);return null;})]);
 data=info;townRoot=town.scene;
 for(const expansion of await expansionReady)townRoot.add(expansion.scene);
 scene.add(townRoot);
 const islandGrid=makeIslandGrid(data.fullIslandGrid,await navigationReady);
 nav=makeNav(data,town.scene,islandGrid);probeEdge=makeBoundaryProbe(town.scene);if(!nav.count)throw Error('no walkable area');
 scene.add(makeBoundaryLine(frontier));
 scene.add(makeShellClosure(T));
 magicGate=makeStarterGate(nav,progress);
 magicDisplay=makeOrderedMagicWalls(T,magicGate);scene.add(magicDisplay.root);
 worldRoot.dataset.magicWall=magicGate.activeState();
 spawn=vec(data.spawn?.position||data.spawn);
 // All residents are terrain-snapped and stationary. The bench couple face the approach.
 for(const [r,profile] of [[resident,plazaProfile],[leftResident,northBenchProfiles[0]],[rightResident,northBenchProfiles[1]],[elderResident,libraryProfile],[treehouseResident,treehouseProfile],[blueTwin,twinProfiles[0]],[greenTwin,twinProfiles[1]],[scholarResident,scholarProfile],[carpenterResident,carpenterProfile],[purpleScholar,southwestScholarProfile]]){
  if(!r)continue;
  const {x,z}=profile,at=profile.seated?profile.groundY:nav.floor(x,z,profile.groundY??spawn.y,.55,.55);
  if(at===null)continue;
  r.scene.name=profile.label;
  r.scene.position.set(x,at+.002,z);
  r.scene.rotation.y=profile.turn??Math.atan2(spawn.x-x,spawn.z-z);
  r.scene.scale.setScalar(profile.scale);
  r.scene.traverse(o=>{if(o.isSkinnedMesh)o.userData.stationaryResident=true;});
  scene.add(r.scene);residents.push({point:r.scene.position,profile,motion:createResidentMotion(r,profile),facing:makeResidentFacing(r.scene,!!profile.seated)});
  const contact=disk();contact.scale.set(1.13*profile.scale,1.13*profile.scale,1);contact.position.set(x,at+.035,z);
 }
 pivot=new T.Group();avatar=char.scene;stumble=makeStumble(avatar);avatarTalk=makeAvatarTalk(avatar);alonePose=makeAlonePose(avatar);introPose=makeIntroPose(avatar);pivot.add(avatar);scene.add(pivot);keyPose=makeKeyPose(avatar);keyProp=makeKnowledgeKey();scene.add(keyProp.root);beam=avatar.getObjectByName('BeamAim');mix=new T.AnimationMixer(avatar);
 for(const animation of char.animations)actions[animation.name]=mix.clipAction(animation);
 if(!actions.Idle||!actions.Walk||!actions.Run||!actions.Illuminate)throw Error('avatar animations missing');
 shadow=disk();
 // The guidebook is a companion, not a collidable resident. Its asset load must not block the town.
 try{
  const textures={},textureLoader=new T.TextureLoader();
  for(const [key,file] of [['cover','guidebook-cover.png'],['left','guidebook-left.png'],['right','guidebook-right.png']]){
   const tex=textureLoader.load('./'+file+'?v=41',undefined,undefined,e=>console.warn('Guidebook texture unavailable',e));tex.colorSpace=T.SRGBColorSpace;textures[key]=tex;
  }
  guidebook=makeGuidebook(T,{textures});scene.add(guidebook.root);
 }catch(error){console.warn('Guidebook unavailable',error);}
 // Pre-render the plaza behind the opening so that the fly-in fades into the same camera and landmark.
 enabled=true;reset();
 // Resume only at a saved walkable location; if a later world edit invalidates
 // the checkpoint, the normal starting plaza is a safe fallback.
 let saved=progress.snapshot().checkpoint;
 if(saved&&nav.shellClosed(saved.x,saved.z,saved.y))saved={...saved,...SHELL_RETURN};
 if(saved&&progress.gateState("starter")==="open"&&(!magicGate.allows(saved.x,saved.z,.2)||(saved.y<-.55&&progress.gateState("southwest")!=="open"))){
  const safe=progress.gateState("southwest")!=="locked"?{x:-8.3,y:0,z:26}:progress.gateState("westPlaza")==="open"?{x:-36.5,y:0,z:4.2}:progress.gateState("twins")==="open"?{x:-27.2,y:0,z:-2.8}:progress.gateState("northBench")==="open"?{x:-18,y:0,z:-6.2}:progress.gateState("northeast")==="open"?{x:-8.3,y:0,z:-24.6}:{x:4.13,y:0,z:-14.2};
  saved={...saved,...safe};
 }
 if(saved&&progress.introDone()&&magicGate.allows(saved.x,saved.z,.20)){
  const at=nav.floor(saved.x,saved.z,saved.y,.65,.65);
  if(at!==null&&!nav.shellClosed(saved.x,saved.z,at)&&!nav.constructionBlocked(saved.x,saved.z,at)){
   ground=at;pivot.position.set(saved.x,at,saved.z);yaw=saved.yaw;pivot.rotation.y=saved.facing;
   pitch=clamp(saved.pitch,-.19,1.05);zoom=clamp(saved.zoom,2.3,7);wide=0;camFirst=true;
   guidebook?.reset(pivot.position,pivot.rotation.y,magicGate.flightNav);
  }
 }
 tick(performance.now());enabled=false;ready=true;
 grantControls();
}
init().catch(e=>{console.error(e);launchError='町を表示できませんでした。通信状況を確認して、ページを再読み込みしてください。';msg.textContent=launchError;if(!entering)el('intro').hidden=false;});
