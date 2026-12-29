import {initLocale,readingMs,lightLabel} from './i18n.mjs?v=126-public';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {makeNav,makeIslandGrid} from './nav.js?v=126-public';
import {repairWorldGeometry} from './world-geometry-repair.mjs?v=126-public';
import {makeShellClosure,SHELL_RETURN} from './shell-closure.mjs?v=55';
import {SoftwareRenderer} from './software.js?v=99';
import {STARTER_FATIGUE,STARTER_REVIVED,starterHint} from './starter-dialogue.mjs?v=48';
import {makeProgress} from './progress.mjs?v=118-public';
import {makeCrackNarration,WRITING_SECONDS} from './crack-narration.mjs?v=122';
import {writingBookFrame} from './book-writing.mjs?v=73';
import {makeGuidebook} from './guidebook.mjs?v=93';
import {makeIntroSequence,makeIntroPose,introBookFrame,makeBookDeparture} from './guidebook-intro.mjs?v=91';
import {createMovementInput} from './keyboard.mjs';
import {makeBoundaryProbe} from './boundary.mjs';
import {makeBoundaryLine} from './boundary-line.mjs?v=42';
import {makeStarterGate} from './magic-wall.mjs?v=118-public';
import {makeTreehouseLock} from './treehouse-lock.mjs?v=83';
import {makeUnlockSequence,makeKnowledgeKey,makeKeyPose,poseKey,returnKeyPose,FIRST_DECLARATION,UNLOCK_TIMING} from './wall-unlock.mjs?v=71';
import {makeOrderedMagicWalls} from './magic-wall-fx.mjs?v=110';
import {makeQuakeClock,quakeVisualFrame} from './quake.mjs?v=97';
import {makeStumble} from './quake-avatar.mjs?v=11';
import {bindTouchAction} from './touch-actions.mjs?v=10';
import {bindJoystick} from './joystick.mjs?v=27';
import {makeResidentBlink} from './resident-blink.mjs?v=123-public';
import {makeResidentFacing} from './resident-facing.mjs?v=74';
import {makeResidentState} from './resident-state.mjs?v=62';
import {makeFatiguePosture,fatigueWeight,relaxedArmWeight} from './resident-posture.mjs?v=14';
import {makeTalkTiming,makeTalkPose} from './resident-talk.mjs?v=72';
import {makeAvatarTalk} from './avatar-talk.mjs?v=19';
import {makeAloneTiming,makeAlonePose} from './avatar-alone.mjs?v=22';
import {makeMischiefChase,PLAYER_RUN_SPEED,FALL_IMPACT_SECONDS,FALL_ROLL_SECONDS} from './mischief-chase.mjs?v=79';
import {makeMischiefObserver} from './mischief-observer.mjs?v=82';
import {makeSneakApproach,KIDNAP_HINT,kidnapHintCamera} from './mischief-sneak.mjs?v=104';
import {makeDistrictChase,CHASE_SPAWN,CHASE_SAFE_FINISH} from './mischief-district-chase.mjs?v=100';
import {locationLabel} from './location-label.mjs?v=94';
import {DISTRICT_CHASE_RANKS} from './mischief-district-ranks.mjs?v=94';
import {KIDNAP_LINE,CRY_LINE,RETURN_LINE,KNOWLEDGE_LINE,KNOWLEDGE_KEY,KIDNAP_TIMING,RETURN_TIMING,makeRescueState} from './mischief-story.mjs?v=91';
import {RESIDENTIAL_WOMAN_CRACK,FARM_STAIR_CRACK} from './residential-stages.mjs?v=100';
import {makeBgm} from './bgm.mjs?v=127-startup-public';
import {makeResidentVoices} from './resident-voices.mjs?v=127-startup-public';
import {cuteFrame,cuteHearts,CUTE_LINES,CUTE_TIMING} from './juvenile-cute.mjs?v=1';
import {makeJuveniles} from './juveniles.mjs?v=123-public';
import {FARM_GUIDE_PROFILE} from './farm-guide.mjs?v=123-public';
const avatarSpeech=makeTalkTiming(Math.random,3),aloneTiming=makeAloneTiming();
let avatarTalk,alonePose,avatarTalkTarget=null;
const el=id=>document.getElementById(id),view=el('view'),msg=el('msg');
const {lang,tr}=initLocale();
if(lang==='en')for(const link of document.querySelectorAll('a[href="https://www.toudaisan.com/game/"]'))link.href='https://www.toudaisan.com/game/?lang=en';
const opening=el('opening'),video=el('flyIn'),launch=el('journey'),skip=el('skipJourney'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
let entering=true,ready=false,launchError='',cutoff=0,stall=0;
const RELEASE_STOP='farmGuide';
const progress=makeProgress({releaseStop:RELEASE_STOP});let restarting=false;
if(progress.canCrack(RELEASE_STOP))progress.crack(RELEASE_STOP);
if(progress.introDone())launch.textContent=tr('続きからはじめる');
function saveStatus(){
 const e=el('saveStatus');
 if(e)e.textContent=tr(progress.available()?'進捗はこのブラウザに自動保存されます。':'進捗を保存できません。ブラウザの保存設定をご確認ください。');
}
function checkpoint(){
 if(!pivot||!ready)return undefined;
 return {x:pivot.position.x,y:ground,z:pivot.position.z,yaw,facing:pivot.rotation.y,pitch,zoom};
}
function saveNow(){if(!restarting&&progress.introDone()){if(!mischief?.persist())progress.save(checkpoint());saveStatus();}}

const story=makeIntroSequence(),storyPanel=el('storyIntro'),storyCard=el('storyCard'),storyLine=el('storyLine'),storyNext=el('storyNext');
let introducing=false,introPose=null,lastStoryStep=-1,lastStoryVoiceStep=-1,lastBookFrame=null;
const bookDeparture=makeBookDeparture();let bookWaiting=false;
storyNext.onclick=()=>{if(introducing)story.advance();};
function renderStoryUI(state){
 storyCard.hidden=state.arriving||state.closing;
 storyNext.disabled=!state.readyForNext;
 if(state.step!==lastStoryStep){
  lastStoryStep=state.step;
  storyLine.textContent=tr(state.line?.text??'');
  storyNext.textContent=tr(state.step===4?'散策へ ›':'次へ ›');
 }
 // First voice starts only when the descent AND pause have completed.
 if(state.line&&!state.arriving&&!state.closing&&state.step!==lastStoryVoiceStep){
  lastStoryVoiceStep=state.step;voices.guidebook();
 }else if(state.closing)voices.stopGuidebook();
}
function beginStory(){
 if(!story.start())return;
 introducing=true;lastTime=0;
 document.body.classList.add('story-intro');storyPanel.hidden=false;el('intro').hidden=true;
 renderStoryUI(story.read());
 renderer.setAnimationLoop(tick);
}
function finishStory(){
 introducing=false;voices.stopGuidebook();storyPanel.hidden=true;document.body.classList.remove('story-intro');
 introPose?.clear();bookWaiting=true;bookDeparture.reset();wide=0;lastTime=0;
 delete worldRoot.dataset.introPose;worldRoot.dataset.storyIntro='complete';
 movement.clear();releaseJoy();progress.markIntro(checkpoint());saveStatus();grantControls();
}

const quakeClock=makeQuakeClock(),worldRoot=el('world'),quakeCue=el('quakeCue'),audioToggle=el('quakeAudio');
let stumble,worldShaking=false;
const music=makeBgm({getContext:()=>voices.audioContext(),report(state,format){worldRoot.dataset.bgm=state;if(format)worldRoot.dataset.bgmFormat=format;}});
const voices=makeResidentVoices({report(file){music.duck(!!file);if(file)worldRoot.dataset.residentVoice=file;else delete worldRoot.dataset.residentVoice;if(file?.startsWith('guidebook-'))worldRoot.dataset.guidebookVoice=file;else delete worldRoot.dataset.guidebookVoice;if(file?.startsWith('boy-'))worldRoot.dataset.boyVoice=file;else delete worldRoot.dataset.boyVoice;},reportFootfall(){worldRoot.dataset.footfallPlayed=String(performance.now());},reportCrack(){worldRoot.dataset.crackSoundPlayed=String(performance.now());},reportMischief(kind){worldRoot.dataset.mischiefSound=kind;worldRoot.dataset['mischief'+(kind==='roll'?'Roll':'Land')+'SoundPlayed']=String(performance.now());}});
const voiceToggle=el('voiceAudio');
function voiceLabel(){voiceToggle.textContent=tr('話し声：'+(voices.isMuted()?'オフ':'オン'));voiceToggle.setAttribute('aria-pressed',String(!voices.isMuted()));}
voiceToggle.onclick=()=>{voices.toggle();voiceLabel();};voiceLabel();voices.preload();
const bgmToggle=el('bgmAudio'),bgmVolume=el('bgmVolume');
function bgmLabel(){bgmToggle.textContent=tr('BGM：'+(music.isMuted()?'オフ':'オン'));bgmToggle.setAttribute('aria-pressed',String(!music.isMuted()));bgmVolume.value=Math.round(music.volume()*100);}
function armAudio(){try{const resumed=voices.unlock(!music.isMuted());music.prepare(resumed).catch(()=>{});}catch(error){console.warn('Audio unavailable',error);}}
bgmToggle.onclick=()=>{music.toggle();bgmLabel();if(!music.isMuted())armAudio();};
bgmVolume.oninput=()=>{music.setVolume(Number(bgmVolume.value)/100);};
bgmLabel();music.setVisible(!document.hidden);
quakeClock.setVisible(!document.hidden);
function updateQuakeAudioLabel(){
 const muted=voices.isFootfallMuted();
 audioToggle.textContent=tr('足音：'+(muted?'オフ':'オン'));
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
 music.setActive(true);
 if(!progress.introDone()&&!story.read().done){beginStory();return;}
 enabled=true;lastTime=0;buttons.forEach(b=>b.disabled=false);el('intro').hidden=true;
 // On a continued game the cutscene animation loop has not started.
 if(!story.read().done){worldRoot.dataset.storyIntro='complete';renderer.setAnimationLoop(tick);}
 // A conversation saved before the reveal still completes the next wall.
 mischief?.resume();
 queueSavedKnowledge();
 saveStatus();
}
function arrive(){
 if(!entering)return;
 entering=false;
 clearTimeout(cutoff);clearTimeout(stall);
 try{video.pause();}catch{}
 opening.classList.add('fade');
 opening.inert=true;
 document.body.classList.remove('entering');
 if(!ready||launchError){el('intro').hidden=false;setTimeout(()=>{if(!ready&&!launchError)msg.textContent=lang==='en'?'Still loading. If the game does not start, open it in Safari or Chrome.':'読み込みに時間がかかっています。始まらない場合はSafariまたはChromeで開いてください。';},30000);}
 grantControls();
 setTimeout(()=>{opening.hidden=true;},reduced.matches?0:490);
}
launch.onclick=()=>{
 armAudio();
 // LINE's embedded browser may restrict media autoplay or run short on memory.
 if(progress.introDone()||reduced.matches||/\bLine\//i.test(navigator.userAgent)){arrive();return;}
 opening.classList.add('flying');skip.hidden=false;
 // Set the timeout before attempting playback so a rejected or stalled movie never gates the game.
 cutoff=setTimeout(arrive,17000);
 try{const playback=video.play();if(playback?.catch)playback.catch(arrive);}catch{arrive();}
};
skip.onclick=()=>{armAudio();arrive();};
video.addEventListener('ended',arrive);
video.addEventListener('error',()=>{if(opening.classList.contains('flying'))arrive();});
video.addEventListener('waiting',()=>{if(opening.classList.contains('flying')&&entering){clearTimeout(stall);stall=setTimeout(arrive,4500);}});
video.addEventListener('playing',()=>clearTimeout(stall));
const buttons=['light','talk'].map(el);buttons.forEach(b=>b.disabled=true);
const movement=createMovementInput(),joy={id:null,x:0,y:0,run:false,cx:0,cy:0,radius:1};
let drag=null,enabled=false,running=false,lit=false,yaw=0,pitch=.24,zoom=4.4;
let scene,renderer,camera,nav,avatar,pivot,beam,mix,active,spot,shadow,data,spawn,sun,sky,ground=0,lastTime=0,camFirst=true,wide=1;
let cutePending=false,cuteScene=null;
const cuteBusy=()=>cutePending||!!cuteScene;
let talkTimer=0,townRoot=null,guidebook=null,magicGate=null,magicDisplay=null,treehouseLock=null,treehouseWallGroup=null;
const unlock=makeUnlockSequence();let unlockStart=null,keyProp=null,keyPose=null;
const unlockPanel=el('unlockScene'),unlockText=el('unlockText');
const residents=[];
let mischief=null,juveniles=null,mischiefImpactElapsed=Infinity;
function clearMischiefImpact(){
 mischiefImpactElapsed=Infinity;worldRoot.classList.remove('boy-impact');
 worldRoot.style.removeProperty('--boy-impact-y');worldRoot.style.removeProperty('--boy-impact-scale');delete worldRoot.dataset.mischiefGroundShake;
}
function mischiefImpact(){
 voices.mischief('impact');mischiefImpactElapsed=0;worldRoot.dataset.mischiefImpact=String(performance.now());
}
function mischiefImpactFrame(dt){
 if(mischiefImpactElapsed>.68){if(worldRoot.classList.contains('boy-impact'))clearMischiefImpact();return;}
 mischiefImpactElapsed+=dt;
 const t=mischiefImpactElapsed,offset=18*Math.sin(t*2*Math.PI*7.6)*Math.min(1,t*45)*Math.exp(-t*6.2)*Math.max(0,1-t/.70);
 if(reduced.matches||worldShaking)return;
 worldRoot.classList.add('boy-impact');worldRoot.dataset.mischiefGroundShake=t.toFixed(3);
 worldRoot.style.setProperty('--boy-impact-y',offset.toFixed(2)+'px');
 worldRoot.style.setProperty('--boy-impact-scale',(1+2.4*Math.abs(offset)/Math.max(1,view.clientHeight)).toFixed(5));
}

function makeMischiefActor(gltf){
 const root=gltf.scene;root.name='いたずらっ子';
 root.traverse(o=>{if(o.isSkinnedMesh){o.userData.movingResident=true;o.frustumCulled=false;}});
 scene.add(root);
 const obstacles=residents.map(r=>r.point);
 let brain=makeMischiefObserver(nav,{obstacles}),phase='observer',current=null;
 const rescue=makeRescueState();let cinema=null,returnSource=null;
 const bone=name=>root.getObjectByName(name)??root.getObjectByName(name.replaceAll('.',''));
 const chest=bone('Chest'),upper=bone('Upper.L'),fore=bone('Fore.L'),hand=bone('Hand.L');
 const carryBones=[upper,fore,hand,bone('Upper.R'),bone('Fore.R'),bone('Hand.R')].filter(Boolean),carryRestore=carryBones.map(b=>b.quaternion.clone());let carryApplied=false;
 const chestQ=new T.Quaternion(),carryCenter=new T.Vector3();
 function clearCarry(){if(carryApplied){carryBones.forEach((b,i)=>{b.quaternion.copy(carryRestore[i]);b.updateMatrix();});carryApplied=false;}}
 function pointBone(b,child,target){
  if(!b||!child)return;
  const a=child.getWorldPosition(new T.Vector3()).sub(b.getWorldPosition(new T.Vector3())).normalize(),d=target.clone().sub(b.getWorldPosition(new T.Vector3())).normalize();
  if(a.lengthSq()<.01||d.lengthSq()<.01)return;
  const parent=b.parent.getWorldQuaternion(new T.Quaternion()),q=new T.Quaternion().setFromUnitVectors(a,d);
  b.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent)).normalize();b.updateMatrix();root.updateMatrixWorld(true);
 }
 function carryPose(){
  if(!chest||!upper||!fore||!hand)return;
  carryBones.forEach((b,i)=>carryRestore[i].copy(b.quaternion));carryApplied=true;root.updateMatrixWorld(true);
  const a=upper.getWorldPosition(new T.Vector3()),m=fore.getWorldPosition(new T.Vector3()),w=hand.getWorldPosition(new T.Vector3()),L=a.distanceTo(m),K=m.distanceTo(w);
  const target=chest.localToWorld(new T.Vector3(.34,-.23,.27)),v=target.clone().sub(a),d=Math.max(Math.abs(L-K)+.001,Math.min(L+K-.001,v.length()));v.normalize();
  const pole=new T.Vector3(.93,-.65,.05).applyQuaternion(chest.getWorldQuaternion(new T.Quaternion()));pole.addScaledVector(v,-pole.dot(v)).normalize();
  const k=(L*L-K*K+d*d)/(2*d),elbow=a.clone().addScaledVector(v,k).addScaledVector(pole,Math.sqrt(Math.max(0,L*L-k*k)));
  pointBone(upper,fore,elbow);pointBone(fore,hand,a.clone().addScaledVector(v,d));
 }
 function grabPose(book,amount){
  if(!book||!chest)return;carryBones.forEach((b,i)=>carryRestore[i].copy(b.quaternion));carryApplied=true;
  const target=new T.Vector3(book.pos.x,book.pos.y,book.pos.z);
  for(const side of ['L','R']){const a=bone('Upper.'+side),m=bone('Fore.'+side),w=bone('Hand.'+side);if(!a||!m||!w)continue;
   const sign=side==='L'?1:-1,point=target.clone().add(new T.Vector3(sign*.18,0,.04));const shoulder=a.getWorldPosition(new T.Vector3());
   const raised=m.getWorldPosition(new T.Vector3()).lerp(shoulder.clone().lerp(point,.48),amount);pointBone(a,m,raised);pointBone(m,w,w.getWorldPosition(new T.Vector3()).lerp(point,amount));
  }
 }
 function carryFrame(base){
  root.updateMatrixWorld(true);chest?.getWorldQuaternion(chestQ);
  const center=chest?chest.localToWorld(carryCenter.set(.34,-.13,.13)):root.position.clone().add(new T.Vector3(.34,1.07,0));
  return {...base,pos:center.clone(),closed:1,closedYaw:.48,yaw:0,pitch:0,roll:0,left:0,right:0,page:0};
 }
 function setCarry(base,amount=1){if(!guidebook||!base)return null;let g=carryFrame(base);
  if(amount<1){const p=new T.Vector3(base.pos.x,base.pos.y,base.pos.z).lerp(g.pos,amount);g={...g,pos:p,closed:(base.closed??0)+(1-(base.closed??0))*amount};}
  guidebook.apply(g);guidebook.root.quaternion.premultiply(chestQ);worldRoot.dataset.guidebookFlight='kidnapped';worldRoot.dataset.guidebookClosed=(g.closed??0).toFixed(3);worldRoot.dataset.guidebookPosition=[g.pos.x,g.pos.y,g.pos.z].map(n=>n.toFixed(3)).join(',');lastVisibleBookFrame=g;return g;
 }
 let boyVoiceTimer=0;
 function storyLine(text,duration=0){
  clearTimeout(talkTimer);clearTimeout(boyVoiceTimer);talkName.hidden=false;talkName.textContent=tr('いたずらっ子');talkLine.textContent=tr(text);dialog.hidden=false;
  const kind=text===CRY_LINE?'cry':text===RETURN_LINE?'sorry':'happy';
  // Give the guidebook its complete weak capture cry before the boy starts.
  if(text===KIDNAP_LINE)boyVoiceTimer=setTimeout(()=>{if(!dialog.hidden&&talkLine.textContent===tr(text)&&phase==='intro')voices.boy(kind);},780);
  else voices.boy(kind);
  if(duration)talkTimer=setTimeout(()=>{if(talkLine.textContent===tr(text))dialog.hidden=true;},duration);
 }
 const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
 const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
 function record(override){
  if(phase==='observer'||!current)return false;
  const s=current;return progress.setMischief({phase:override??phase,x:s.x,y:s.y,z:s.z,yaw:s.yaw},checkpoint());
 }

 const mixer=new T.AnimationMixer(root),clips=Object.fromEntries(gltf.animations.map(c=>[c.name,mixer.clipAction(c)]));
 let action=null,tearTime=0,rolled=false,landed=false;
 const clipFor={watch:'Watch',sneak:'Sneak',flee:'Run',idle:'Idle',run:'Run',taunt:'Taunt',stumble:'Stumble',fall:'Fall',cry:'Cry'};
 if(clips.Fall){clips.Fall.setLoop(T.LoopOnce,1);clips.Fall.clampWhenFinished=true;}
 // A small pool of bright blue droplets. Their origin follows the animated
 // eye positions, including the head bob and body motion of the sobbing pose.
 const head=bone('Head'),boyBlink=makeResidentBlink(root,count=>worldRoot.dataset.mischiefBlink=String(count)),origin=new T.Vector3(),direction=new T.Vector3(),tearGroup=new T.Group();
 tearGroup.name='いたずらっ子の涙';scene.add(tearGroup);tearGroup.visible=false;
 const tearMaterial=new T.MeshStandardMaterial({color:0x76dfff,emissive:0x32bce8,emissiveIntensity:.72,roughness:.25});
 const dropGeo=new T.SphereGeometry(1,8,6),drops=[];
 for(let i=0;i<14;i++){const o=new T.Mesh(dropGeo,tearMaterial);o.userData.dynamicGuidebook=true;o.frustumCulled=false;tearGroup.add(o);drops.push(o);}
 function updateTears(s,dt){
  const crying=s.mode==='cry'&&root.visible&&head;
  tearGroup.visible=!!crying;if(!crying){tearTime=0;return;}
  tearTime+=dt;root.updateMatrixWorld(true);
  for(let i=0;i<drops.length;i++){
   const t=(tearTime*1.55+i*.137)%1,side=i%2?1:-1,o=drops[i];
   const eye=bone(side>0?'Blink.L':'Blink.R');if(eye){eye.getWorldPosition(origin);origin.addScaledVector(new T.Vector3(Math.sin(s.yaw),0,Math.cos(s.yaw)),.012);}else{origin.set(side*.065,.188,.158);head.localToWorld(origin);}
   direction.set(side*(.22+.09*(i%3)),.18+.06*(i%4),.28+.05*(i%3)).applyAxisAngle(new T.Vector3(0,1,0),s.yaw);
   o.position.copy(origin).addScaledVector(direction,t*1.7);o.position.y-=.63*t*t;
   const size=(.04+.012*(i%3))*(1-.37*t);
   o.visible=t<.93&&o.position.y>s.y+.07;o.scale.set(size,size*1.55,size*.86);o.rotation.z=side*(.42+.3*t);
  }
 }

 function apply(s,dt){
  clearCarry();current={...s};root.position.set(s.x,s.y+.005,s.z);root.rotation.y=s.yaw;
  const next=clips[clipFor[s.mode]]??clips.Idle;
  if(next&&next!==action){const fade=s.mode==='fall'?.055:.12;if(action)action.fadeOut(fade);next.reset().setEffectiveWeight(1).fadeIn(fade).play();action=next;}
  if(action===clips.Run)action.timeScale=1.18;if(action===clips.Sneak)action.timeScale=1.0;
  mixer.update(dt);boyBlink.frame(dt);if(rescue.carrying()||(phase==='intro'&&cinema?.grabbed))carryPose();updateTears(s,dt);
  if(s.mode==='fall'||s.mode==='cry'){
   if(!rolled&&s.fallTime>=FALL_ROLL_SECONDS){rolled=true;voices.mischief('roll');}
   if(!landed&&s.fallTime>=FALL_IMPACT_SECONDS){landed=true;mischiefImpact();}
  }
  worldRoot.dataset.mischiefFallTime=(s.fallTime??0).toFixed(3);
  worldRoot.dataset.mischiefState=s.mode;worldRoot.dataset.mischiefPhase=phase;
  if(s.cliffDistance!==undefined)worldRoot.dataset.mischiefCliffDistance=s.cliffDistance.toFixed(3);else delete worldRoot.dataset.mischiefCliffDistance;
  worldRoot.dataset.mischiefPosition=[s.x,s.y,s.z].map(n=>n.toFixed(3)).join(',');
 }
 function reset(){phase='observer';rescue.set(phase);cinema=null;returnSource=null;brain=makeMischiefObserver(nav,{obstacles});rolled=false;landed=false;clearMischiefImpact();voices.stopMischief();apply(brain.read(),0);}
 function startChase(restored=null){
  phase=restored?.phase==='cry'?'cry':'chase';rescue.set(phase);
  brain=makeDistrictChase(nav,magicGate,{spawn:CHASE_SPAWN,obstacles,precomputed:DISTRICT_CHASE_RANKS,restored});
  rolled=landed=phase==='cry';apply(brain.read(),0);record();
 }
 function startKidnap(source=lastVisibleBookFrame,oldSave=false){
  if(!guidebook||phase!=='observer')return;
  if(oldSave){
   const p=pivot.position,c=RESIDENTIAL_WOMAN_CRACK;
   const x=c.x+1.05,z=c.z,y=nav.goalFloor(x,z,-13.13)??-13.13;p.set(x,y,z);ground=y;
   pivot.rotation.y=-Math.PI/2;yaw=pivot.rotation.y;source=guidebook.reset(p,pivot.rotation.y,magicGate.flightNav);
  }
  const p=pivot.position,book=source??guidebook.reset(p,pivot.rotation.y,magicGate.flightNav);
  const land={...CHASE_SPAWN,y:nav.goalFloor(CHASE_SPAWN.x,CHASE_SPAWN.z,-13.13)??-13.13};
  // Begin at the actual observer position, from the plaza cliff. On a saved
  // intro replay, the observer has reset to its original hiding spot.
  const observer=brain.read();
  const approach=makeSneakApproach(nav,observer,p,FARM_STAIR_CRACK,obstacles)
   ??makeSneakApproach(nav,observer,p,FARM_STAIR_CRACK,[]);
  const angle=heading(p,FARM_STAIR_CRACK),f=new T.Vector3(Math.sin(angle),0,Math.cos(angle)),l=new T.Vector3(Math.cos(angle),0,-Math.sin(angle));
  const initial=approach?.left??{x:p.x+l.x*1.1-f.x*.9,y:p.y,z:p.z+l.z*1.1-f.z*.9};
  const target=p.clone().addScaledVector(l,.95).addScaledVector(f,.78);target.y=ground+1.52;
  const gx=p.x+l.x*.92+f.x*.63,gz=p.z+l.z*.92+f.z*.63;
  const grab={x:gx,y:nav.goalFloor(gx,gz,land.y)??land.y,z:gz};
  const sneakDuration=approach?.duration??3.2;
  phase='intro';rescue.set(phase);cinema={time:0,source:book,land,grab,initial,approach,observer,sneakDuration,angle,f,l,target,fromYaw:pivot.rotation.y,grabbed:false,cried:false,said:false,hinted:false,hintHidden:false,cam:camera.position.clone(),look:camera.position.clone().addScaledVector(camera.getWorldDirection(new T.Vector3()),4)};
  movement.clear();releaseJoy();drag=null;clearEdge();clearTimeout(talkTimer);dialog.hidden=true;hideGuideRemark();endAvatarSpeech();endAlone();voices.stop();stumble?.reset();clearQuakeVisual();
  document.body.classList.add('wall-unlock');el('instructions').hidden=true;el('help').setAttribute('aria-expanded','false');
  root.visible=true;apply({...observer,mode:'watch'},0);record();
 }
 function cinemaFrame(dt){
  if(!cinema)return false;
  const a=cinema;a.time+=dt;const t=a.time,p=pivot.position,pre=a.sneakDuration+.22,s=t-pre,grab=KIDNAP_TIMING.grab,land=KIDNAP_TIMING.land;
  const turn=(from,to,u)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*u;
  const lookAmount=smooth((t-.18)/.85);
  const original=a.source,bookPos=new T.Vector3(original.pos.x,original.pos.y,original.pos.z).lerp(a.target,lookAmount);
  bookPos.y+=.035*Math.sin(t*3.2)*lookAmount;
  const base={...original,pos:bookPos,yaw:turn(original.yaw,a.angle,lookAmount),pitch:original.pitch*(1-lookAmount),roll:original.roll*(1-lookAmount),left:.10*Math.sin(t*6),right:-.10*Math.sin(t*6),page:0};
  let pose;
  if(s<0){
   const q=a.approach?.sample(Math.max(0,t-.06))??a.observer;
   pose={...q,mode:t>=a.sneakDuration?'watch':'sneak'};
   if(!a.hinted&&t>=1.05){a.hinted=true;showGuideRemark(KIDNAP_HINT,'kidnap-hint');clearTimeout(guideRemarkTimer);}
   if(!a.hintHidden&&t>=Math.min(4.2,pre-.18)){a.hintHidden=true;hideGuideRemark();}
   pivot.rotation.y=turn(a.fromYaw,a.angle,lookAmount);
   guidebook.apply(base);lastVisibleBookFrame=base;
  }else if(s<grab){
   const u=smooth(s/grab);pose={x:a.initial.x+(a.grab.x-a.initial.x)*u,y:a.initial.y+(a.grab.y-a.initial.y)*u+.64*Math.sin(Math.PI*Math.min(1,s/(grab*1.65))),z:a.initial.z+(a.grab.z-a.initial.z)*u,yaw:heading(a.initial,a.grab),mode:'run'};
  }else if(s<land){
   const u=smooth((s-grab)/(land-grab));pose={x:a.grab.x+(a.land.x-a.grab.x)*u,y:a.grab.y+(a.land.y-a.grab.y)*u+.60*Math.sin(Math.PI*(.5+.5*u)),z:a.grab.z+(a.land.z-a.grab.z)*u,yaw:heading(a.grab,a.land),mode:'run'};
  }else pose={...a.land,yaw:heading(a.land,p),mode:'taunt'};
  a.grabbed=s>=grab;apply(pose,dt);
  if(a.grabbed&&!a.cried){a.cried=true;hideGuideRemark();voices.guidebookDistress();}
  if(a.grabbed)setCarry(base,smooth((s-grab)/.28));else if(s>=0){grabPose(base,smooth((s-.10)/.56));guidebook.apply(base);lastVisibleBookFrame=base;}
  introPose?.clear();clip('Idle');mix.update(dt);
  if(s>grab-.10){const desired=heading(p,pose),d=Math.atan2(Math.sin(desired-pivot.rotation.y),Math.cos(desired-pivot.rotation.y));pivot.rotation.y+=d*(1-Math.exp(-dt*7));introPose?.apply('surprise',s-grab+.1,reduced.matches?.65:1);}
  // From diagonally behind, the book and Lighthouse-san look toward the
  // distant crack; the boy can slip into the same shot from the cliff side.
  const portrait=camera.aspect<1;
  const hintCam=kidnapHintCamera(p,FARM_STAIR_CRACK,camera.aspect);
  const sneakCam=vec(hintCam.camera),sneakLook=vec(hintCam.aim);
  // After the spring, keep the established composition with the next
  // crack directly behind the boy as he talks and says goodbye.
  const f=FARM_STAIR_CRACK,back=new T.Vector3(a.land.x-f.x,0,a.land.z-f.z).normalize();
  const cam=new T.Vector3(a.land.x+1.05,a.land.y+2.1,a.land.z).addScaledVector(back,portrait?7.6:6.6);
  const aim=new T.Vector3((a.land.x+p.x)*.5,a.land.y+1.15,a.land.z).addScaledVector(back,-1.20);
  const jump=smooth((s-.15)/1.30);
  camera.position.copy(sneakCam).lerp(cam,jump);camera.lookAt(sneakLook.clone().lerp(aim,jump));camera.fov=hintCam.fov+((portrait?59:48)-hintCam.fov)*jump;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  magicDisplay?.frame(dt);shadow.position.set(p.x,ground+.038,p.z);renderer.render(scene,camera);
  worldRoot.dataset.mischiefCinematic=t.toFixed(3);worldRoot.dataset.mischiefCinematicBeat=s<0?'sneak':s<grab?'jump':s<land?'grab':'taunt';worldRoot.dataset.mischiefPlayerFacing=pivot.rotation.y.toFixed(3);
  if(s>=KIDNAP_TIMING.speech&&!a.said){a.said=true;hideGuideRemark();storyLine(KIDNAP_LINE);}
  if(s>=KIDNAP_TIMING.end){
   dialog.hidden=true;introPose?.clear();document.body.classList.remove('wall-unlock');delete worldRoot.dataset.mischiefCinematic;delete worldRoot.dataset.mischiefCinematicBeat;delete worldRoot.dataset.mischiefPlayerFacing;
   cinema=null;startChase();yaw=heading(p,{x:-5,z:37.8});pivot.rotation.y=yaw;wide=0;camFirst=true;lastTime=0;movement.clear();releaseJoy();saveNow();
  }
  return true;
 }
 function illuminated(){
  if(!lit||spot.intensity<14||!current)return false;
  if(!magicGate.canInteract(pivot.position.x,pivot.position.z,current.x,current.z,pivot.position.y,current.y))return false;
  beamForward.copy(spotDir).normalize();
  for(const h of [.42,.67,.92]){beamAim.set(current.x,current.y+h,current.z).sub(local);const len=beamAim.length();if(len<.08||len>9.5)continue;beamAim.divideScalar(len);if(beamAim.dot(beamForward)<Math.cos(spot.angle*.98))continue;beamRay.set(local,beamAim);beamRay.near=.045;beamRay.far=Math.max(.045,len-.23);beamHits.length=0;beamRay.intersectObject(townRoot,true,beamHits);if(!beamHits.some(h=>h.object.visible))return true;}
  return false;
 }
 function beginReturn(){
  phase='returning';rescue.set(phase);returnSource=carryFrame(lastVisibleBookFrame??{yaw:0,pitch:0,roll:0,left:0,right:0,page:0});
  storyLine(RETURN_LINE);record();
 }
 function talkTo(p){
  if(phase==='returning')return true;
  if(!current||!rescue.talkable()||Math.abs(current.y-p.y)>1.5||Math.hypot(current.x-p.x,current.z-p.z)>2.65||!magicGate.canInteract(p.x,p.z,current.x,current.z,p.y,current.y))return false;
  if(phase==='cry'){storyLine(CRY_LINE,3500);record();return true;}
  if(phase==='reunited'){
   storyLine(KNOWLEDGE_LINE,Math.max(6500,KNOWLEDGE_LINE.length*115));record();progress.recordTalk(KNOWLEDGE_KEY,true,checkpoint());crackNarration.heard(KNOWLEDGE_KEY,true);saveStatus();endAlone();if(avatarSpeech.begin(worldShaking))avatarTalkTarget=current;return true;
  }return false;
 }
 function resume(){
  if(progress.gateState('residentialWoman')!=='open'||phase!=='observer')return;
  let r=progress.snapshot().mischief;
  if(r&&r.phase!=='intro'&&progress.gateState('mischiefChase')!=='open'&&!magicGate.allows(r.x,r.z,.22,r.y))r={...r,...CHASE_SAFE_FINISH};
  if(!r){if(!progress.hasKnowledge(KNOWLEDGE_KEY))startKidnap(lastVisibleBookFrame,true);return;}
  if(r.phase==='intro'){startKidnap(lastVisibleBookFrame,true);return;}
  if(r.phase==='chase'||r.phase==='cry'){startChase(r);return;}
  phase=r.phase;rescue.set(phase);current={x:r.x,y:r.y,z:r.z,yaw:r.yaw,mode:'idle',fallTime:0};apply(current,0);
  if(phase==='returning'){beginReturn();}else record();
 }
 function afterBook(base,dt){
  if(!guidebook||!current||!base)return;
  if(phase==='chase'||phase==='cry'){setCarry(base);return;}
  if(phase==='returning'){
   const t=rescue.read().time;
   if(t<RETURN_TIMING.release){setCarry(base);return;}
   const u=smooth((t-RETURN_TIMING.release)/(RETURN_TIMING.arrive-RETURN_TIMING.release)),src=returnSource??carryFrame(base);
   const pos=new T.Vector3(src.pos.x,src.pos.y,src.pos.z).lerp(new T.Vector3(base.pos.x,base.pos.y,base.pos.z),u);
   const wob=(1-u)*Math.sin(t*22);pos.y+=Math.sin(Math.PI*u)*.46+.08*wob;pos.x+=.10*wob;
   const g={...base,pos,closed:1-smooth(u*2.2),closedYaw:current.yaw+Math.sin(t*9)*.27,pitch:base.pitch+.35*wob,roll:base.roll+.46*wob,left:base.left+.20*wob,right:base.right-.18*wob};
   guidebook.apply(g);lastVisibleBookFrame=g;worldRoot.dataset.guidebookFlight='returning';worldRoot.dataset.guidebookPosition=[g.pos.x,g.pos.y,g.pos.z].map(n=>n.toFixed(3)).join(',');worldRoot.dataset.guidebookClosed=(g.closed??0).toFixed(3);
  }
 }
 reset();
 return {root,reset,startKidnap,resume,cinemaFrame,isCinema:()=>!!cinema,persist:()=>record(),talkTo,afterBook,
  frame(dt,p,active,shaking){
   if(phase==='intro')return;
   root.visible=progress.gateState('southwest')==='open'&&Math.hypot(root.position.x-p.x,root.position.z-p.z)<65;
   const simActive=active&&root.visible;
   if(phase==='observer'){const s=brain.frame(dt,p,{active:simActive,shaking});apply(s,dt);return;}
   if(phase==='chase'){
    const s=brain.frame(dt,p,{active:simActive,shaking});apply(s,s.mode==='fall'&&!simActive?0:dt);
    if(s.mode==='cry'){phase='cry';rescue.set(phase);record();voices.boy('cry');}
   }else if(phase==='cry'){
    const s=brain.read();apply(s,dt);
    if(rescue.update(dt,{mode:'cry',illuminated:simActive&&illuminated()}).phase==='returning')beginReturn();
   }else if(phase==='returning'){
    const q=rescue.update(dt);apply({...current,mode:'idle',yaw:heading(current,p)},dt);
    if(q.phase==='reunited'){phase='reunited';rescue.set(phase);dialog.hidden=true;record();saveStatus();}
   }else if(phase==='reunited'){apply({...current,mode:'idle',yaw:heading(current,p)},dt);}
  }};

}
const northBenchProfiles=[
 {key:'northLeft',sex:'female',label:'紺のショールの住人',faded:'フラフラ',well:'カニ達は暖かい気候を求めて常に移動してるの。',x:-8.90,z:-25.62,turn:0.055,scale:.955,patternCount:2,authoredPosture:true,blink:true,talkSoft:.40},
 {key:'northRight',sex:'female',label:'緑のショールの住人',faded:'ねむいわー',well:'あら楽になった。\nいつもは夜は揺れなくてグッスリ眠れるのに、ここ数日夜もずっと揺れてて全然眠れないのよ。',x:-7.70,z:-25.62,turn:-0.055,scale:1.015,patternCount:2,authoredPosture:true,blink:true,talkSoft:.40}
];
const plazaProfile={key:'residentMotion',sex:'male',label:'時計塔前の住人',faded:STARTER_FATIGUE,well:STARTER_REVIVED,x:-3.26,z:-6.58,scale:1.035,patternCount:2,authoredPosture:true,blink:true,talkSoft:.45};
const libraryProfile={key:'libraryElder',sex:'male',label:'図書館前のお爺さん',faded:'むにゃむにゃ、癒しの灯りを…むにゃむにゃ。',well:'おお、おぬしは「灯台さん」というのか。カニの正式名称は「タイリクガニ」。寿命は、少なくとも千年以上にはなるのう。',x:-26.9,z:-19.0,turn:.45,scale:1,patternCount:2,authoredPosture:true,blink:true,talkSoft:.40};
const scholarProfile={key:'libraryScholar',sex:'male',label:'時計塔そばの学者',faded:'ふひー…',well:'カニが歩けば、その背は揺れる…これこそ真理じゃ！',x:5.2,z:-15.6,turn:0,scale:.988,patternCount:2,authoredPosture:true,blink:true,talkSoft:.40};
const southwestScholarProfile={key:'southwestScholar',sex:'female',label:'南西広場の女性学者',faded:'素数…素数を数えるのよ…',well:'2、3、5、7、11、13…頭スッキリ！タイリクガニはね、分類学的にはカニよりヤドカリに近い仲間なの。巨大化するのはメスのタイリクガニだけなのよ。',x:-22.2,z:15.5,turn:.65,scale:.965,patternCount:2,authoredPosture:true,blink:true,talkSoft:.34};
const treehouseProfile={key:'treehouseResident',sex:'female',label:'住宅街の女性',faded:'はぁ…',well:'アタシら「背の民」は元は戦争から逃れた難民の集まりさ。だから、争いをしないことがアタシらの誇りなんだ。',x:10,z:51.452,groundY:-13.1305,turn:-1.16,scale:.996,patternCount:2,authoredPosture:true,blink:true,talkSoft:.40};
const constructionHouse={x:26.723,z:36.943};
const carpenterProfile={key:'headCarpenter',watchConstruction:true,sex:'male',label:'建築現場の大工さん',faded:'アネゴ、無理っスー',well:'背の国の家は、内装や家具も揺れが前提の作りなんだぜ！ですよね、アネゴ！',x:29.33,z:34.13,groundY:-13.14,turn:-2.53,scale:1,patternCount:2,authoredPosture:true,blink:true,talkSoft:.34};
// Worksite team. The reference concept's remaining five characters occupy
// the road-facing forecourt and the two sides of the construction house.
// Each recovered conversation contributes distinct knowledge to its stage.
const constructionTeamProfiles=[
 {key:'headCarpenterBlue',watchConstruction:true,sex:'male',label:'青いターバンの大工さん',faded:'筋肉あってもねむいもんは、ねむい',well:'タイリクガニの痛点を避けて柱を建てる。甲殻建築士じゃないと設計できない神業さぁ。ですよね、アネゴ！',x:30.520,z:35.564,groundY:-13.14,turn:-2.53,scale:1,patternCount:2,authoredPosture:true,blink:true,talkSoft:.34,asset:'resident11-carpenter-blue-sculpted.glb'},
 {key:'headCarpenterElder',watchConstruction:true,sex:'male',label:'白ひげの大工さん',faded:'疲れすぎて大胸筋も動かせないっス…。',well:'元気ムキムキっス。タイリクガニは植物の光合成から栄養を得てるので、木を残すのは大切なんっス！ですよね、アネゴ！',x:22.382,z:38.764,groundY:-13.14,turn:-2.62,scale:1,patternCount:2,authoredPosture:true,blink:true,talkSoft:.34,asset:'resident12-carpenter-gold-sculpted.glb'},
 {key:'headForewoman',watchConstruction:true,sex:'female',label:'アネゴ',faded:'あと500分ねかせてくれ…',well:'タイリクガニの健康を損ねないように、自然を豊かに残した都市設計をするのも甲殻建築士先生の大事な仕事さ。',x:23.444,z:40.280,groundY:-13.14,turn:-2.42,scale:1.015,patternCount:2,authoredPosture:true,blink:true,talkSoft:.34,asset:'resident13-anego-sculpted.glb'},
 {key:'shellArchitect',watchConstruction:true,sex:'female',label:'甲殻建築士',faded:'みんながんばって、ぐぅ…。',well:'タイリクガニの上に建築物を建てるには、甲殻建築士という特殊な資格が必要なのよ。',x:24.549,z:32.360,groundY:-13,turn:-2.45,scale:1,patternCount:2,authoredPosture:true,blink:true,talkSoft:.38,asset:'resident14-architect-sculpted.glb'},
 {key:'architectAssistant',watchConstruction:true,sex:'male',label:'甲殻建築士の助手',faded:'2級甲殻建築士試験、問1、ゴニョニョ。問2、ムニャムニャ。',well:'タイリクガニを傷つけず、かつ揺れに強い建物を設計する甲殻建築士はものすごく難しい資格なのです。先生はなんと、一級甲殻建築士ですぞ！ﾖｲｼｮ!',x:23.157,z:33.336,groundY:-13,turn:-2.70,scale:1,patternCount:2,asset:'resident15-assistant-sculpted.glb',authoredPosture:true,blink:true,talkSoft:.42,protectedArm:'R'}
];
const twinProfiles=[
 {key:'westTwinBlue',sex:'male',label:'双子の住人（青）',faded:'ねむねむ…',well:'カニは今、浅い海を歩いていて、ここでは寝れないんだ。海で丸くなると波で転がされてしまうからかね？だから夜通し歩きっぱなしの揺れっぱなし。な？',x:-20.288,z:-6.564,turn:2.094395102,scale:1,patternCount:2,seated:true,groundY:0,authoredPosture:true,blink:true,talkSoft:.40},
 {key:'westTwinGreen',sex:'male',label:'双子の住人（緑）',faded:'ねむ…',well:'カニは普段は夜は脚を畳んで丸くなって眠るんだ。だけどここ数日歩きっぱなしの揺れっぱなし。な？',x:-19.868,z:-5.836,turn:2.094395102,scale:1,patternCount:2,seated:true,groundY:0,authoredPosture:true,blink:true,talkSoft:.40}
];
const beamRay=new T.Raycaster(),beamAim=new T.Vector3(),beamForward=new T.Vector3(),beamHits=[];
// Same line-of-sight and cone checks as residents, sampled on the crabs'
 // visible shells. The giant juvenile uses the near side, not its distant centre.
 const juvenileBeamPoint=new T.Vector3(),juvenileBeamCache=new Map();let juvenileProbe=0;
 function juvenileInLight(c){
  const p=pivot.position,q=c.point,s=c.profile.scale,dx=p.x-q.x,dz=p.z-q.z,d=Math.hypot(dx,dz);
  if(d>9.6+s||Math.abs(q.y-p.y)>1.5)return null;
  const radius=c.profile.large?Math.min(d,s*.78):0,nx=d>.01?dx/d:0,nz=d>.01?dz/d:0;
  const x=q.x+nx*radius,z=q.z+nz*radius;
  if(magicGate&&!magicGate.canInteract(p.x,p.z,x,z,p.y,q.y))return null;
  beamForward.copy(spotDir).normalize();
  for(const h of (c.profile.large?[.27,.48,.69]:[.36,.58,.84,1.03])){
   juvenileBeamPoint.set(x,q.y+s*h,z);beamAim.copy(juvenileBeamPoint).sub(local);
   const len=beamAim.length();if(len<.08||len>9.5)continue;beamAim.divideScalar(len);
   if(beamAim.dot(beamForward)<Math.cos(spot.angle*.98))continue;
   beamRay.set(local,beamAim);beamRay.near=.045;beamRay.far=Math.max(.045,len-.23);
   beamHits.length=0;beamRay.intersectObject(townRoot,true,beamHits);
   if(!beamHits.some(v=>v.object.visible))return juvenileBeamPoint.clone();
  }return null;
 }
 function updateJuvenileLight(dt,play){
  if(!juveniles)return;
  if(!lit||!play||spot.intensity<14){juvenileBeamCache.clear();juvenileProbe=0;}
  else{juvenileProbe-=dt;if(juvenileProbe<=0){juvenileProbe=.09;for(const c of juveniles.crabs)juvenileBeamCache.set(c,juvenileInLight(c));}}
  juveniles.illuminate(dt,c=>juvenileBeamCache.get(c),c=>{
   voices.juvenileDelight(c.profile.scale);worldRoot.dataset.juvenileDelight=String(juveniles.crabs.indexOf(c)+1);
  });
 }
 function createResidentMotion(gltf,profile){
 const speaking=makeTalkTiming(Math.random,profile.patternCount??2),talkPose=makeTalkPose(gltf.scene,{protectedSide:profile.protectedArm}),talkKey=profile.key+'Talk';
 const clips={TiredIdle:'Tired',RevivedIdle:'Revived',WarmUp:'WarmUp',TiredStumble:'TiredStumble',BracedStumble:'BracedStumble'};
 const mixer=new T.AnimationMixer(gltf.scene), moves={},posture=makeFatiguePosture(gltf.scene);
 const blink=profile.blink?makeResidentBlink(gltf.scene,count=>worldRoot.dataset[profile.key+'Blink']=String(count)):null;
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
  if(active&&!profile.seated&&!profile.authoredPosture){
   const duration=active.getClip().duration;
   posture.apply(fatigueWeight(next.motion,next.elapsed,duration),relaxedArmWeight(next.motion,next.elapsed,duration));
  }
  // The talk layer never touches a quake pose, even on the impact frame.
  const gesture=speaking.frame(dt,!!quake||!next.motion.endsWith('Idle'));
  if(gesture){
   talkPose.apply(gesture,(profile.seated?.62:(reduced.matches?.62:1))*(profile.talkSoft??1));
   if(worldRoot.dataset[talkKey]!==gesture.style)worldRoot.dataset[talkKey]=gesture.style;
  }else if(talkKey in worldRoot.dataset)delete worldRoot.dataset[talkKey];
  blink?.frame(dt);
 }
 return {frame,isRevived:()=>state.read().revived,canFace:()=>state.read().motion.endsWith('Idle'),
  speak:()=>speaking.begin(worldShaking||!state.read().motion.endsWith('Idle')),
  quiet:()=>speaking.cancel()};
}
const dialog=el('talkNotice'),talkName=el('talkName'),talkLine=el('talkLine');
const guideRemark=el('guideRemark'),guideRemarkLine=el('guideRemarkLine');
let guideRemarkTimer=0,releaseRemarkAt=-Infinity;
const RELEASE_REMARK='おっと…今行けるのはここまでらしいですねぇ。「あっぷでーと」というのを待たなきゃいけなそうです。今しばらくお待ちください…！';
function showGuideRemark(line,kind){
 clearTimeout(guideRemarkTimer);guideRemarkLine.textContent=tr(line);guideRemark.hidden=false;
 guideRemark.dataset.kind=kind;worldRoot.dataset.guideRemarkAt=String(performance.now());voices.guidebook();
 guideRemarkTimer=setTimeout(()=>{guideRemark.hidden=true;voices.stopGuidebook();},kind==='release'?10000:5500);
}
function hideGuideRemark(){clearTimeout(guideRemarkTimer);if(!guideRemark.hidden)voices.stopGuidebook();guideRemark.hidden=true;delete guideRemark.dataset.kind;}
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
 onRemark(line){showGuideRemark(line,'crack');}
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
     edgeNotice.dataset.kind=h.kind;el('edgeTitle').textContent=tr(message[0]);el('edgeDetail').textContent=tr(message[1]);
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
function updateLightButton(){const button=el('light');button.textContent=lightLabel(lit,lang);button.setAttribute('aria-pressed',String(lit));}
function spotToggle(){if(!enabled||unlock.active()||mischief?.isCinema()||cuteBusy())return;lit=!lit;updateLightButton();}
function runToggle(){if(enabled)running=!running;}
function help(){const q=el('instructions');q.hidden=!q.hidden;el('help').setAttribute('aria-expanded',String(!q.hidden));}
function talk(){
 if(!enabled||!pivot||crackNarration.writing()||unlock.active()||mischief?.isCinema()||cuteBusy())return;
 if(mischief?.talkTo(pivot.position))return;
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
 const child=juveniles?.nearest(p,q=>!magicGate||magicGate.canInteract(p.x,p.z,q.x,q.z,p.y,q.y));
 if(child&&child.rank<best){
  for(const entry of residents){entry.motion?.quiet();entry.facing?.stop();}
  const result=juveniles.talk(child.target,p);clearTimeout(talkTimer);hideGuideRemark();endAlone();endAvatarSpeech();
  if(avatarSpeech.begin(worldShaking))avatarTalkTarget=result.point;
  talkName.hidden=false;talkName.textContent=tr('子ガニ');talkLine.textContent=tr(result.line);dialog.hidden=false;
  voices.juvenile(result.index,result.scale);worldRoot.dataset.juvenileTalk=String(juveniles.crabs.indexOf(child.target)+1);
  const first=!progress.juvenileCuteSeen()&&!!guidebook;
  if(first){cutePending=true;movement.clear();releaseJoy();drag=null;}
  talkTimer=setTimeout(()=>{dialog.hidden=true;delete worldRoot.dataset.juvenileTalk;if(first)beginCuteScene();},first?1900:child.target.profile.large?4500:3200);return;
 }
 for(const entry of residents)if(entry!==target){entry.motion?.quiet();entry.facing?.stop();}
 target?.facing?.begin(p);
 target?.motion?.speak();
 const revived=!!target?.motion?.isRevived();
 if(guideRemark.dataset.kind==='hint')hideGuideRemark();
 if(target){const earned=revived&&!target.profile.placeholder;progress.recordTalk(target.profile.key,earned,checkpoint());saveStatus();crackNarration.heard(target.profile.key,earned);}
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
 talkName.textContent=tr(target?.profile.label??'');
 talkLine.textContent=tr(target
  ? (revived ? target.profile.well : target.profile.faded)
  : '近くの住人に話しかけられます。');
 dialog.hidden=false;clearTimeout(talkTimer);
 const hint=starterHint(target?.profile.key,revived);
 talkTimer=setTimeout(()=>{dialog.hidden=true;target?.facing?.stop();if(hint)showGuideRemark(hint,'hint');},target?readingMs(talkLine.textContent,lang):2000);
}
function positionLabel(){
 const {x,z}=pivot.position,place=tr(locationLabel(data,{x,y:ground,z}));
 const location=el('location');if(location.textContent!==place)location.textContent=place;
}
function endAlone(){aloneTiming.cancel();alonePose?.clear();delete worldRoot.dataset.avatarAlone;}
function endAvatarSpeech(){avatarSpeech.cancel();avatarTalkTarget=null;avatarTalk?.clear();delete worldRoot.dataset.avatarTalk;}
function reset(){
 if(!enabled||unlock.active()||mischief?.isCinema()||cuteBusy())return;voices.stop();
 clearEdge();clearTimeout(talkTimer);dialog.hidden=true;hideGuideRemark();crackNarration.reset();
 for(const entry of residents){entry.motion?.quiet();entry.facing?.reset();}
 if(!ready)mischief?.reset();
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
 restarting=true;enabled=false;introducing=false;voices.stop();voices.stopJuvenileDelight();voices.stopFootfall();voices.stopMischief();clearMischiefImpact();movement.clear();releaseJoy();
 location.reload();
};
saveStatus();
// Restore audio contexts when mobile browsers suspend them after a video or tab switch.
function rearmAudio(){if(!entering){armAudio();}}
window.addEventListener('pointerdown',rearmAudio,{capture:true,passive:true});
window.addEventListener('touchend',rearmAudio,{capture:true,passive:true});
window.addEventListener('click',rearmAudio,{capture:true,passive:true});
window.addEventListener('keydown',rearmAudio,{capture:true});
window.addEventListener('keydown',e=>{
 if(!enabled||unlock.active()||mischief?.isCinema()||cuteBusy())return;
 if(e.code==='Escape'&&!el('instructions').hidden){help();return;}
 if(e.ctrlKey||e.metaKey||e.altKey){movement.update(e,false);return;}
 if(e.code==='KeyT'||e.key?.toLowerCase()==='t'){e.preventDefault();if(!e.repeat)talk();return;}
 const code=movement.update(e,true);if(!code)return;e.preventDefault();
 if(!e.repeat&&code==='KeyE')spotToggle();if(!e.repeat&&code==='KeyR')reset();if(!e.repeat&&code==='KeyF')runToggle();
});
window.addEventListener('keyup',e=>movement.update(e,false));
window.addEventListener('blur',()=>{movement.clear();releaseJoy();drag=null;});
document.addEventListener('visibilitychange',()=>{music.setVisible(!document.hidden);quakeClock.setVisible(!document.hidden);if(document.hidden){if(enabled)saveNow();voices.stop();voices.stopJuvenileDelight();voices.stopFootfall();voices.stopMischief();clearMischiefImpact();movement.clear();releaseJoy();endAvatarSpeech();endAlone();stumble?.reset();clearQuakeVisual();}});
view.addEventListener('pointerdown',e=>{if(!enabled||unlock.active()||mischief?.isCinema()||cuteBusy()||drag||e.button>0)return;if(e.cancelable)e.preventDefault();drag={id:e.pointerId,x:e.clientX,y:e.clientY};try{view.setPointerCapture(e.pointerId);}catch{}},{passive:false});
view.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;yaw-=(e.clientX-drag.x)*.008;pitch=clamp(pitch+(e.clientY-drag.y)*.006,-.19,1.05);drag.x=e.clientX;drag.y=e.clientY;});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(ev,e=>{if(drag?.id===e.pointerId)drag=null;});
view.addEventListener('wheel',e=>{if(!enabled||unlock.active()||mischief?.isCinema()||cuteBusy())return;e.preventDefault();zoom=clamp(zoom+e.deltaY*.007,2.3,7);},{passive:false});
const stick=el('joystick'),knob=el('knob');
const joystick=bindJoystick(stick,knob,joy,{enabled:()=>enabled&&!unlock.active()&&!mischief?.isCinema()&&!cuteBusy()});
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
window.addEventListener('pageshow',()=>music.setVisible(!document.hidden));
window.addEventListener('pagehide',()=>{music.setVisible(false);if(enabled)saveNow();movement.clear();releaseJoy();drag=null;});
function resize(){if(!renderer)return;const w=view.clientWidth,h=view.clientHeight;if(!(w&&h))return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=(w<h?59:52)+22*wide;camera.updateProjectionMatrix();}
window.addEventListener('resize',resize);
function disk(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,30);g.addColorStop(0,'rgba(12,20,26,.42)');g.addColorStop(.45,'rgba(12,20,26,.32)');g.addColorStop(1,'rgba(12,20,26,0)');x.fillStyle=g;x.fillRect(0,0,64,64);const m=new T.Mesh(new T.PlaneGeometry(.75,.75),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));m.rotation.x=-Math.PI/2;scene.add(m);return m;}
// The wall remains collidable and cracked throughout the cinematic, until
// the key's thrust hits it. Save only finished world facts (not camera state).
function beginUnlock(hit){
 if(lang==='en')hit={...hit,declarationHold:Math.max(hit.declarationHold??0,readingMs(tr(hit.id==='starter'?FIRST_DECLARATION:hit.declaration??''),lang)/1000)};
 if(!unlock.begin(hit))return;
 // The player has already found the crack; do not announce it after the cutscene.
 crackNarration.cancelRemark();
 const p=pivot.position,back=new T.Vector3(hit.x,ground,hit.z).addScaledVector(new T.Vector3(hit.nx,0,hit.nz),1.05);
 const h=nav.floor(back.x,back.z,ground,.6,.6);if(h!==null)back.y=h;
 const angle=Math.atan2(-hit.nx,-hit.nz),dir=camera.getWorldDirection(new T.Vector3());
 unlockStart={p:p.clone(),back,angle,fromYaw:pivot.rotation.y,cam:camera.position.clone(),look:camera.position.clone().addScaledVector(dir,zoom),fov:camera.fov,book:lastVisibleBookFrame};
 bookWaiting=false;movement.clear();releaseJoy();drag=null;clearEdge();clearTimeout(talkTimer);dialog.hidden=true;hideGuideRemark();endAvatarSpeech();endAlone();voices.stop();stumble?.reset();clearQuakeVisual();
 document.body.classList.add('wall-unlock');el('instructions').hidden=true;el('help').setAttribute('aria-expanded','false');
 unlockText.textContent=tr(hit.id==='starter'?FIRST_DECLARATION:(hit.declaration??'この世界について、新しい知識を得ました！'));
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
 if(state.dialog!==!unlockPanel.hidden){unlockPanel.hidden=!state.dialog;if(state.dialog)voices.guidebook();else voices.stopGuidebook();}
 if(state.impact){
  if(magicGate.breakWall(hit.id)){
   magicDisplay.frame(0);renderer.refreshMagicWalls?.(scene);worldRoot.dataset.magicWall=magicGate.activeState();worldRoot.dataset.wallImpact=String(performance.now());
   // Use the game's existing crack recording for the local shatter.
   voices.crack();
   lit=false;updateLightButton();spot.intensity=0;saveNow();
  }
 }
 magicDisplay?.frame(dt);if(treehouseWallGroup)treehouseWallGroup.visible=treehouseLock.locked();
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
 if(state.done||(hit.id==='residentialWoman'&&state.t>=state.timing.vanish+.07)){
  keyPose?.clear();keyProp?.hide();magicDisplay?.cameraFade(1);unlock.clear();unlockStart=null;unlockPanel.hidden=true;document.body.classList.remove('wall-unlock');
  delete worldRoot.dataset.wallUnlock;delete worldRoot.dataset.keyTwistDegrees;delete worldRoot.dataset.keyReturn;delete worldRoot.dataset.keyGaze;movement.clear();releaseJoy();camFirst=false;wide=0;if(hit.id==='residentialWoman')mischief?.startKidnap(lastVisibleBookFrame);saveNow();
 }
}
function gatedFloor(x,z){
 const p=pivot.position,h=nav.goalFloor(x,z,ground);
 if(h===null)return null;
 if(juveniles?.blocksMove(p,x,z,h))return null;
 if(unlock.active())return null;
 const hit=magicGate?.tryTouch(p.x,p.z,x,z,ground);
 if(hit){
  if(hit.id===RELEASE_STOP){
   const now=performance.now();
   if(now-releaseRemarkAt>11000){releaseRemarkAt=now;clearTimeout(talkTimer);dialog.hidden=true;showGuideRemark(RELEASE_REMARK,'release');saveNow();}
   return null;
  }
  beginUnlock(hit);return null;
 }
 return magicGate&&!magicGate.canMove(p.x,p.z,x,z,.20,ground,h)?null:h;
}
function move(dx,dz,dt){const x=pivot.position.x,z=pivot.position.z;
 let nx=x+dx,nz=z+dz,h=gatedFloor(nx,nz);
 if(h===null){h=gatedFloor(nx,z);nz=z;}
 if(h===null){nx=x;nz=z+dz;h=gatedFloor(nx,nz);}
 if(h===null)return false;
 ground=h;pivot.position.x=nx;pivot.position.z=nz;pivot.position.y+=(h-pivot.position.y)*(1-Math.exp(-dt*22));
 return Math.hypot(nx-x,nz-z)>.0005;
}
// Only the first actual crab conversation leads to this optional vignette.
const heartLayer=document.createElement('div');heartLayer.className='cute-hearts';heartLayer.hidden=true;heartLayer.setAttribute('aria-hidden','true');worldRoot.append(heartLayer);
const heartNodes=Array.from({length:7},()=>{const e=document.createElement('span');e.textContent='♥';heartLayer.append(e);return e;});
function visibleBookBottom(){
 guidebook.root.updateMatrixWorld(true);
 const box=new T.Box3(),tmp=new T.Box3();
 guidebook.root.traverseVisible(o=>{if(!o.isMesh)return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();tmp.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);box.union(tmp);});
 return box.isEmpty()?guidebook.root.position.y-.26:box.min.y;
}
function beginCuteScene(){
 cutePending=false;if(!guidebook||progress.juvenileCuteSeen())return;
 const p=pivot.position,src=lastVisibleBookFrame??guidebook.reset(p,pivot.rotation.y,magicGate?.flightNav??nav);
 const pos=vec(src.pos),floor=nav.floor(pos.x,pos.z,ground,1.5,1.5)??ground;
 // Choose a camera direction that does not point through the avatar and
 // stays on the walkable terrace. The book falls at its real follower location.
 const away=pos.clone().sub(p);away.y=0;if(away.lengthSq()<.1)away.set(1,0,0);away.normalize();
 const choices=[0,.75,-.75,1.45,-1.45,2.3,-2.3,Math.PI];
 let side=away.clone();
 for(const angle of choices){
  const q=away.clone().applyAxisAngle(new T.Vector3(0,1,0),angle),test=pos.clone().addScaledVector(q,1.72),h=nav.floor(test.x,test.z,floor,1.5,1.5);
  if(h==null||nav.constructionBlocked?.(test.x,test.z,h)||Math.abs(h-floor)>.35||!magicGate.canInteract(pos.x,pos.z,test.x,test.z,floor,h))continue;
  side=q;break;
 }
 const closeYaw=Math.atan2(side.x,side.z);
 cuteScene={t:0,src:{...src,pos:{...src.pos}},pos,floor,side,closeYaw,cam:camera.position.clone(),look:camera.position.clone().add(camera.getWorldDirection(new T.Vector3()).multiplyScalar(zoom)),fov:camera.fov,line:-1};
 movement.clear();releaseJoy();drag=null;clearEdge();endAvatarSpeech();endAlone();hideGuideRemark();voices.stop();stumble?.reset();clearQuakeVisual();
 document.body.classList.add('wall-unlock');unlockPanel.setAttribute('aria-label',tr('子ガニとの出会い'));unlockPanel.hidden=true;heartLayer.hidden=false;bookWaiting=false;worldRoot.dataset.juvenileCute='closing';
}
function cuteTick(dt){
 const a=cuteScene;a.t=Math.min(CUTE_TIMING.end,a.t+dt);
 const s=cuteFrame(a.t),p=pivot.position,base=guidebook.frame(dt,p,pivot.rotation.y,magicGate.flightNav,false);
 // Closed book lands vertically first. Rotate around the cover's horizontal
 // axis, then correct against its visible mesh bounds so it lies cover-up.
 const yaw=a.closeYaw,axis=new T.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
 const anchor={x:a.pos.x,y:a.floor+1.52,z:a.pos.z},closed={...base,pos:{...a.pos},pitch:a.src.pitch,roll:a.src.roll,yaw:a.src.yaw,left:a.src.left,right:a.src.right,page:a.src.page,closed:s.close,closedYaw:yaw};
 let book=closed;
 guidebook.writingFX(null);
 if(s.phase==='closing'){guidebook.apply(closed);}
 else if(s.phase==='falling'||s.phase==='flopping'||s.phase==='hearts'||s.phase==='rising'){
  book={...closed,closed:1,pos:{...closed.pos}};
  book.pos.x-=a.side.x*.23*s.flop*(1-s.rise);book.pos.z-=a.side.z*.23*s.flop*(1-s.rise);
  guidebook.apply(book);guidebook.root.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,-Math.PI/2*s.flop));
  const contact=a.floor-visibleBookBottom()+guidebook.root.position.y+.012;
  const fallingHeight=contact+(Math.max(contact,a.pos.y)-contact)*(1-s.fall);
  guidebook.root.position.y=fallingHeight+(anchor.y-contact)*s.rise;
  book.pos.y=guidebook.root.position.y;
  if(s.phase==='rising'){
   // Straighten during the lift, then open onto the writing pose.
   book.closed=1-s.rise;book.yaw=yaw;book.pitch=.64;book.roll=0;book.left=.025;book.right=-.025;book.page=0;
   guidebook.apply(book);guidebook.root.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,-Math.PI/2*(1-s.rise)));
  }
 }else if(s.phase==='writing'){
  const source={...base,pos:anchor,yaw:yaw,pitch:.64,roll:0,left:.025,right:-.025,page:0,closed:0};
  // Existing quill effect, but no call to recordTalk, markWritten or wall logic.
  // Keep the writing pose until the last frame of this scene.
  const t=Math.min(s.writeTime,s.writeDuration-.40);
  book=writingBookFrame(base,source,{pos:anchor,yaw:yaw+Math.PI},t,s.writeDuration+.4);
  guidebook.apply(book);guidebook.writingFX(book,t,s.writeDuration+.4);
 }else {
  book=writingBookFrame(base,{...base,pos:anchor,yaw:yaw,pitch:.64,roll:0,left:.025,right:-.025,page:0,closed:0},{pos:anchor,yaw:yaw+Math.PI},.85,5);
  const u=s.returnAmount;book={...base,pos:{x:anchor.x+(base.pos.x-anchor.x)*u,y:anchor.y+(base.pos.y-anchor.y)*u,z:anchor.z+(base.pos.z-anchor.z)*u},yaw:book.yaw+Math.atan2(Math.sin(base.yaw-book.yaw),Math.cos(base.yaw-book.yaw))*u,pitch:.64+(base.pitch-.64)*u};
  guidebook.apply(book);
 }
 lastVisibleBookFrame=book;
 if(s.line!==a.line){a.line=s.line;unlockPanel.hidden=s.line<0;if(s.line>=0){unlockText.textContent=tr(CUTE_LINES[s.line]);voices.guidebook();}else voices.stopGuidebook();}
 clip('Idle');mix.update(dt);juveniles?.frame(dt,p,camera);
 const q=guidebook.root.position,portrait=camera.aspect<1;
 const target=new T.Vector3(q.x,q.y+(s.phase==='hearts'?.34:.16),q.z);
 const cam=target.clone().addScaledVector(a.side,portrait?1.9:1.67);cam.y=Math.max(a.floor+.78,target.y+(s.phase==='hearts'?.68:.48));
 const amount=s.close*(1-s.returnAmount);
 camera.position.copy(a.cam).lerp(cam,amount);camera.fov=a.fov+((portrait?49:41)-a.fov)*amount;
 const look=a.look.clone().lerp(target,amount);camera.updateProjectionMatrix();camera.lookAt(look);camera.updateMatrixWorld();
 const hearts=cuteHearts(a.t),w=view.clientWidth,h=view.clientHeight;
 for(let i=0;i<hearts.length;i++){const v=hearts[i],e=heartNodes[i];e.hidden=!v.visible;if(!v.visible)continue;
  const point=new T.Vector3(q.x+axis.x*v.x+a.side.x*v.z,q.y+v.y,q.z+axis.z*v.x+a.side.z*v.z).project(camera);
  e.style.left=(point.x*.5+.5)*w+'px';e.style.top=(.5-point.y*.5)*h+'px';e.style.opacity=String(v.opacity);e.style.transform='translate(-50%,-50%) scale('+v.scale+')';
 }
 worldRoot.dataset.juvenileCute=s.phase;worldRoot.dataset.guidebookClosed=(book.closed??0).toFixed(3);
 worldRoot.dataset.guidebookPosition=[q.x,q.y,q.z].map(n=>n.toFixed(3)).join(',');worldRoot.dataset.guidebookFlight='cute-'+s.phase;
 magicDisplay?.frame(dt);renderer.render(scene,camera);
 if(s.done){
  cuteScene=null;heartLayer.hidden=true;unlockPanel.hidden=true;unlockPanel.setAttribute('aria-label',tr('魔法の壁の解放'));voices.stopGuidebook();guidebook.writingFX(null);document.body.classList.remove('wall-unlock');
  delete worldRoot.dataset.juvenileCute;progress.markJuvenileCute(checkpoint());saveStatus();movement.clear();releaseJoy();wide=0;camFirst=false;
 }
}
function tick(time){if(!enabled&&!introducing)return;const realDt=lastTime?Math.max(.001,(time-lastTime)/1000):.016,dt=clamp(realDt,.001,.09);lastTime=time;
 if(introducing){storyTick(dt,time);return;}
 if(cuteScene){cuteTick(dt);return;}
 if(unlock.active()){unlockTick(Math.min(realDt,.18));return;}
 if(mischief?.isCinema()){mischief.cinemaFrame(Math.min(realDt,.09));return;}
 const input=movement.read(running);
 const recording=!!crackNarration.writing()||cutePending;
 const x=recording?0:joy.x+input.x,z=recording?0:joy.y+input.z;
 const length=Math.hypot(x,z),run=input.run||joy.run,speed=run?PLAYER_RUN_SPEED:1.22,k=speed*dt/Math.max(length,1);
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
 const quake=quakeClock.update(time,!entering&&ready&&!cutePending);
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
 if(!cutePending)crackNarration.frame(crackNarration.writing()?dt:Math.min(realDt,1),!dialog.hidden);
 magicDisplay?.frame(dt);if(treehouseWallGroup)treehouseWallGroup.visible=treehouseLock.locked();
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
 updateJuvenileLight(dt,!entering&&ready&&!recording);juveniles?.frame(dt,pivot.position,camera);
 mischief?.frame(dt,pivot.position,!entering&&ready&&!recording,!!quake||worldShaking);mischief?.afterBook(lastVisibleBookFrame,dt);mischiefImpactFrame(dt);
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
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();enabled=false;ready=false;launchError='3Dの表示が中断しました。ページを再読み込みしてください。';msg.textContent=tr(launchError);if(!entering)el('intro').hidden=false;});
 scene=new T.Scene();scene.background=new T.Color('#8198ad');scene.fog=new T.FogExp2('#8198ad',.0125);
 camera=new T.PerspectiveCamera(52,1,.20,240);resize();
 sky=new T.HemisphereLight('#dce9ff','#635250',1.49);scene.add(sky);sun=new T.DirectionalLight('#fff0ce',1.54);sun.position.set(-8,18,12);scene.add(sun);
 spot=new T.SpotLight('#ffb96f',0,13,.34,.63,1.71);scene.add(spot,spot.target);
 const load=new GLTFLoader();
 const expansionReady=Promise.all([... [1,2,3,4].map(i=>load.loadAsync('./island-expansion-'+i+'.glb?v=118')),load.loadAsync('./tree-surface-repair.glb?v=1')]);
 const farmGuideReady=load.loadAsync('./'+FARM_GUIDE_PROFILE.asset+'?v=123-public').catch(error=>{console.warn('Farm guide unavailable',error);return null;});
 const constructionTeamReady=Promise.all(constructionTeamProfiles.map(profile=>load.loadAsync('./'+profile.asset+'?v=123-public').catch(error=>{console.warn(profile.label+' unavailable',error);return null;})));
 const mischiefReady=load.loadAsync('./resident16-mischief-boy.glb?v=123-public').catch(error=>{console.warn('いたずらっ子が読み込めません',error);return null;});
 const navigationReady=fetch('./island-walkmesh.bin?v=118').then(r=>{if(!r.ok)throw Error('島の探索データを読み込めませんでした');return r.arrayBuffer();});
 const [town,char,info,resident,frontier,leftResident,rightResident,elderResident,treehouseResident,blueTwin,greenTwin,scholarResident,carpenterResident,purpleScholar]=await Promise.all([load.loadAsync('./district.glb?v=118'),load.loadAsync('./avatar.glb'),fetch('./route.json?v=118').then(r=>{if(!r.ok)throw Error('route.json '+r.status);return r.json();}),load.loadAsync('./resident01-olive-sculpted.glb?v=123-public').catch(error=>{console.warn('Resident asset unavailable',error);return null;}),fetch('./ground-boundary.json?v=53').then(r=>{if(!r.ok)throw Error('Ground boundary unavailable');return r.json();}).catch(error=>{console.warn(error);return [];}),
 load.loadAsync('./resident02-indigo-sculpted.glb?v=123-public').catch(error=>{console.warn('North bench resident 02 is unavailable',error);return null;}),
 load.loadAsync('./resident03-sage-sculpted.glb?v=123-public').catch(error=>{console.warn('North bench resident 03 is unavailable',error);return null;}),
 load.loadAsync('./resident04-elder-sculpted.glb?v=123-public').catch(error=>{console.warn('Library elder resident is unavailable',error);return null;}),
 load.loadAsync('./resident05-russet-sculpted.glb?v=123-public').catch(error=>{console.warn('Treehouse resident is unavailable',error);return null;}),
 load.loadAsync('./resident06-twin-blue-sculpted.glb?v=123-public').catch(error=>{console.warn('Blue twin unavailable',error);return null;}),
 load.loadAsync('./resident07-twin-green-sculpted.glb?v=123-public').catch(error=>{console.warn('Green twin unavailable',error);return null;}),
 load.loadAsync('./resident08-scholar-sculpted.glb?v=123-public').catch(error=>{console.warn('Library scholar unavailable',error);return null;}),
 load.loadAsync('./resident09-carpenter-red-sculpted.glb?v=123-public').catch(error=>{console.warn('Construction carpenter unavailable',error);return null;}),
 load.loadAsync('./resident10-scholar-purple-sculpted.glb?v=123-public').catch(error=>{console.warn('Southwest scholar unavailable',error);return null;})]);
 data=info;townRoot=town.scene;
 const expansions=await expansionReady;
 // Validate the original meshes before replacing any triangles. An unexpected
 // stale asset must never prevent loading a player's saved game.
 try{const fixed=repairWorldGeometry(T,[townRoot,...expansions.slice(0,4).map(e=>e.scene)]);worldRoot.dataset.geometryRepair=String(fixed.houses);}
 catch(error){console.error('Geometry repair asset mismatch',error);worldRoot.dataset.geometryRepair='unavailable';}
 for(const expansion of expansions)townRoot.add(expansion.scene);
 scene.add(townRoot);
 juveniles=makeJuveniles(T,scene,{soft:reduced.matches});
 const islandGrid=makeIslandGrid(data.fullIslandGrid,await navigationReady);
 nav=makeNav(data,town.scene,islandGrid);probeEdge=makeBoundaryProbe(town.scene);if(!nav.count)throw Error('no walkable area');
 scene.add(makeBoundaryLine(frontier));
 scene.add(makeShellClosure(T));
 treehouseLock=makeTreehouseLock(data,nav,{isOpen:()=>progress.gateState('treehouses')==='open'});
 treehouseWallGroup=new T.Group();for(const ring of treehouseLock.rings)treehouseWallGroup.add(makeBoundaryLine(ring.segments,treehouseLock.style));
 treehouseWallGroup.name='十二のツリーハウスの魔法の壁';treehouseWallGroup.visible=treehouseLock.locked();scene.add(treehouseWallGroup);
 magicGate=makeStarterGate(nav,progress,treehouseLock,{});
 magicDisplay=makeOrderedMagicWalls(T,magicGate);scene.add(magicDisplay.root);
 worldRoot.dataset.magicWall=magicGate.activeState();
 spawn=vec(data.spawn?.position||data.spawn);
 // All residents are terrain-snapped and stationary. The bench couple face the approach.
 for(const [r,profile] of [[resident,plazaProfile],[leftResident,northBenchProfiles[0]],[rightResident,northBenchProfiles[1]],[elderResident,libraryProfile],[treehouseResident,treehouseProfile],[blueTwin,twinProfiles[0]],[greenTwin,twinProfiles[1]],[scholarResident,scholarProfile],[carpenterResident,carpenterProfile],[purpleScholar,southwestScholarProfile],...(await constructionTeamReady).map((resident,i)=>[resident,constructionTeamProfiles[i]]),[await farmGuideReady,FARM_GUIDE_PROFILE]]){
  if(!r)continue;
  const {x,z}=profile,at=profile.seated?profile.groundY:nav.floor(x,z,profile.groundY??spawn.y,.55,.55);
  if(at===null)continue;
  r.scene.name=profile.label;
  r.scene.position.set(x,at+.002,z);
  r.scene.rotation.y=profile.watchConstruction?Math.atan2(constructionHouse.x-x,constructionHouse.z-z):(profile.turn??Math.atan2(spawn.x-x,spawn.z-z));
  r.scene.scale.setScalar(profile.scale);
  r.scene.traverse(o=>{if(o.isSkinnedMesh)o.userData.stationaryResident=true;});
  scene.add(r.scene);residents.push({point:r.scene.position,profile,motion:createResidentMotion(r,profile),facing:makeResidentFacing(r.scene,!!profile.seated,!!profile.watchConstruction)});
  const contact=disk();contact.scale.set(1.13*profile.scale,1.13*profile.scale,1);contact.position.set(x,at+.035,z);
 }
 const boyAsset=await mischiefReady;if(boyAsset)mischief=makeMischiefActor(boyAsset);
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
  guidebook=makeGuidebook(T,{textures,softwareFallback:renderer instanceof SoftwareRenderer});scene.add(guidebook.root);
 }catch(error){console.warn('Guidebook unavailable',error);}
 // Pre-render the plaza behind the opening so that the fly-in fades into the same camera and landmark.
 enabled=true;reset();
 // Resume only at a saved walkable location; if a later world edit invalidates
 // the checkpoint, the normal starting plaza is a safe fallback.
 let saved=progress.snapshot().checkpoint;
 if(saved&&nav.shellClosed(saved.x,saved.z,saved.y))saved={...saved,...SHELL_RETURN};
 // A previous sandbox save may have been on a deck that is now locked.
 // Keep its story facts, but resume on the approach rather than bypassing the new wall.
 const savedTreehouse=!!saved&&treehouseLock.locked()&&treehouseLock.rings.some(r=>
  (Math.hypot(saved.x-r.cx,saved.z-r.cz)<r.radius&&Math.abs(saved.y-r.top)<.45)||
  r.path.some(([x,y,z])=>Math.hypot(saved.x-x,saved.z-z)<1.27&&Math.abs(saved.y-y)<.26));
 if(saved&&progress.gateState("starter")==="open"&&(savedTreehouse||!magicGate.allows(saved.x,saved.z,.2,saved.y)||(saved.y<-.55&&progress.gateState("southwest")!=="open"))){
  const safe=progress.gateState("southwest")==="open"?((saved.y<-.55||savedTreehouse)?{x:19.7,y:-13.01,z:19.35}:{x:-8.3,y:0,z:26}):progress.gateState("westPlaza")==="open"?{x:-36.5,y:0,z:4.2}:progress.gateState("twins")==="open"?{x:-27.2,y:0,z:-2.8}:progress.gateState("northBench")==="open"?{x:-18,y:0,z:-6.2}:progress.gateState("northeast")==="open"?{x:-8.3,y:0,z:-24.6}:{x:4.13,y:0,z:-14.2};
  const oldChase=progress.snapshot().mischief;
  const chaseReturn=oldChase&&['chase','cry','returning','reunited'].includes(oldChase.phase)&&progress.gateState('mischiefChase')!=='open'&&saved.y<-12.7&&!savedTreehouse?{x:CHASE_SAFE_FINISH.x,y:CHASE_SAFE_FINISH.y,z:CHASE_SAFE_FINISH.z+1}:null;
  const farmReturn=saved.y<-25.5&&progress.gateState('mischiefChase')==='open'?(progress.gateState('farmGuide')==='open'?{x:5.6,y:-27.1,z:68.5}:{x:-30.4,y:-27.1,z:64.65}):null;
  saved={...saved,...(farmReturn??chaseReturn??safe)};
 }
 if(saved&&juveniles?.insideOlder(saved)){
  let best=null;
  const big=juveniles.crabs.find(c=>c.profile.large)?.point;
  for(let r=0;r<=17;r+=.5)for(let a=0;a<Math.PI*2;a+=Math.PI/24){
   const x=big.x+r*Math.sin(a),z=big.z+r*Math.cos(a),y=nav.goalFloor(x,z,big.y);
   if(y===null||!magicGate.allows(x,z,.2,y)||juveniles.insideOlder({x,y,z},.35))continue;
   const d=Math.hypot(x-saved.x,z-saved.z);
   if(!best||d<best.d)best={x,y,z,d};
  }
  if(best)saved={...saved,x:best.x,y:best.y,z:best.z};
 }
 if(saved&&progress.introDone()&&magicGate.allows(saved.x,saved.z,.20,saved.y)){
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
// Install the start handler before consuming a tap received during module loading.
const startup=window.senokuniStartup;startup?.attach();if(startup?.requested)queueMicrotask(()=>launch.click());
init().catch(e=>{console.error(e);startup?.fail();launchError='町を表示できませんでした。通信状況を確認して、ページを再読み込みしてください。';msg.textContent=tr(launchError);if(!entering)el('intro').hidden=false;});

