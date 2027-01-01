// Spine pitch, head pitch, shoulder drop, elbow flexion and arm clearance.
// Keep the bind pose accessible for rig inspection. Give the turnaround
// and the waiting loop the same relaxed carriage, without moving the feet.
const carriage={
 engineer:[.039,-.045,.021,.17,.068],present:[-.023,.023,-.024,.2,.103],
 driver:[.068,.025,.019,.21,.083],watchman:[-.038,.006,-.021,.18,.089],
 child:[.013,-.33,.02,.15,.095],mother:[-.025,-.011,.027,.155,.096],
 waitress:[-.018,-.027,-.014,.18,.055],physicist:[.02,.022,.013,.245,.074],
 nurse:[-.017,-.043,.01,.24,.067],reader:[-.008,.026,-.027,.23,.045],
 patron:[.139,.086,.035,.255,.107],matron:[-.018,-.026,-.03,.225,.085],
 guest:[-.038,-.012,-.028,.135,.061],socialite:[-.023,-.028,.033,.157,.064]
};
function standAtEase(a,board){
 const [lean,gaze,tilt,bend,open]=carriage[a.id],b=a.rig.bones;
 b.Spine.rotation.x+=lean;
 b.Chest.rotation.z+=tilt;
 b.Head.rotation.x+=gaze;
 b.Neck.rotation.z-=tilt*.72;
 for(const s of [-1,1]){
  const arm=s>0?'Left':'Right';
  b[arm+'UpperArm'].rotation.x+=bend*.56-(board?0:.09)+s*tilt;
  b[arm+'UpperArm'].rotation.z+=s*(open*.49-(board?0:.06))-tilt;
  b[arm+'LowerArm'].rotation.x-=(bend-(board?0:.124))+s*.022;
  b[arm+'Hand'].rotation.y+=s*.21
 }
}
// A relaxed wrist swings in an arc around the cut of the garment. Use
// the pelvis as the reference so a turn or a cab translation cannot
// change the clearance. Dimensions are half width, depth, knuckle ease
// and forward offset in millimetres on the standard pattern.
const handRoom={
 traveler:[221,219,57,6],engineer:[232,240,66,0],waitress:[218,187,49,9],
 present:[304,246,55,49],mother:[297,283,56,-20],child:[240,280,81,9],
 nurse:[231,243,76,-15],driver:[280,268,72,0],physicist:[215,175,51,0],
 watchman:[253,177,57,15],reader:[179,149,49,4],patron:[264,289,63,26],
 matron:[220,190,57,0],guest:[184,155,48,10],socialite:[176,183,65,5]
};
function clearCuffs(a,key,u){
 const {id,rig}=a;
 if(!rig.study||key==='rest')return;
 const b=rig.bones,k=a.height/1820,[width,depth,pad,centre]=handRoom[id];
 const hip=b.Hips;
 hip.updateWorldMatrix(true,false);
 const inv=hip.matrixWorld.clone().invert();
 for(const sign of [-1,1]){
  const side=sign>0?'Left':'Right';
  const arm=b[side+'UpperArm'],grip=b[side+'Grip'];
  // Respect the hand that carries a prop, two-handed grips and the
  // shared handhold. A free arm still clears the fabric on those takes.
  if(['coffees','offer','parcel','adjust','read','reel'].includes(key)||
     (key==='together'&&sign===(id==='mother'?1:-1))||
     (key==='passCup'&&(id==='engineer'||sign<0&&u>=.45))||
     (sign>0&&['bag','lift','story','carry','toast','sip','wipe'].includes(key))||
     (sign<0&&['pour','serve','search'].includes(key)))continue;
  const p=grip.getWorldPosition(V()).applyMatrix4(inv).divideScalar(k);
  const low=1-ease(p.y,-24,102);
  if(!low||p.x*sign<0)continue;
  const sideZ=(p.z-centre)/(depth+pad+(id==='nurse'&&key==='reach'&&sign>0?112:0));
  const room=id==='nurse'&&key==='reach'&&sign>0?47:0;
  const radius=(width+pad+room)*Math.sqrt(Math.max(0,1-sideZ*sideZ));
  const gap=radius-p.x*sign;
  if(gap<=-12)continue;
  // Ease into contact over the last centimetre. Rotate the chain as
  // a unit to keep the wrist, forearm and sleeve on the same axis.
  const release=key==='passCup'&&sign<0?1-ease(u,.32,.45):1;
  const push=low*release*(gap<12?(gap+12)**2/48:gap);
  const shoulder=arm.getWorldPosition(V()).applyMatrix4(inv).divideScalar(k);
  const from=p.sub(shoulder),to=from.clone();to.x+=sign*push;
  const q=arm.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(hip.getWorldQuaternion(new T.Quaternion()));
  arm.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(from.normalize().applyQuaternion(q),to.normalize().applyQuaternion(q)))
 }
}

// Distance per full cycle, in actor metres. The floor and feet must agree.
// Stride, half-track and weight shift in pattern metres, hip rotation,
// heel and toe pivots in mm, and relative arm swing.
const steps={
 engineer:[1.15,.068,.024,.089,-113,132,.80],present:[.94,.077,.033,.068,-121,127,.65],
 mother:[.99,.056,.028,.084,-61,103,.83],child:[.973,.068,.036,.123,-113,155,1.38],
 nurse:[1.1,.062,.023,.078,-109,115,.73],driver:[1.06,.061,.027,.083,-103,160,.85],
 physicist:[1.04,.063,.025,.089,-79,117,.8],watchman:[1.16,.065,.026,.087,-89,145,.86],
 reader:[1.09,.064,.021,.083,-103,132,.69],patron:[.88,.074,.035,.066,-72,153,.58],
 matron:[.92,.055,.029,.075,-79,85,.68],guest:[1.19,.065,.024,.099,-104,118,.98],
 socialite:[.89,.051,.032,.104,-58,94,.72]
};
function heelStride(a,key){
 if(a.id==='traveler')return 1.15;
 if(steps[a.id]&&(a.rig.study||key==='walk'&&rhythms[a.id]))return steps[a.id][0]*a.height/1.82*(key==='brisk'?1.1:key==='approach'?.78:1);
 return ({walk:1,brisk:1.12,serve:.91,approach:.80}[key]||0)*(a.rig.study?1:.89)
}
// Keep the shoe targets on a continuous strip of floor. Two strides
// arrive, the station beat plays once, then two strides lead into the loop.
// During braking and push-off integrate a linear ramp in floor speed.
function crossing(id,t){
 const {cycle,gather}=rhythms[id],arrive=2*cycle,leave=arrive+8+gather;
 const wait=Math.max(0,Math.min(8,t-arrive));
 const v=t<arrive?t/cycle:2+Math.max(0,t-leave)/cycle;
 const d=v-2,ramp=Math.min(.62,Math.abs(d));
 const travel=1.69+Math.sign(d)*(ramp*ramp/1.24+Math.abs(d)-ramp);
 const drive=1-ease(t,arrive-.53*cycle,arrive+.19)+ease(t,leave-gather,leave+.54*cycle);
 return {v,wait,travel,drive,prepare:ease(t,leave-gather,leave)-ease(t,leave,leave+.29*cycle)}
}
function crossStation(a,t){
 const path=crossing(a.id,t),b=a.rig.bones;
 // Capture the actual waiting carriage, including head and shoulder lag.
 retarget(a,'wait',path.wait/8,a.id);
 if(carriage[a.id])standAtEase(a,false);
 if(!path.drive)return;
 path.hip=b.Hips.position.clone();
 path.pose=Object.fromEntries(Object.entries(b).map(([name,j])=>[name,j.quaternion.clone()]));
 a.rig.reset();
 heelWalk(a,'walk',path.v%1,1,path,true)
}
function crossingPlant(n){
 // The last two steps close to one mark. The first step away is shorter.
 return n<1.5?n+.277:n<=2?1.69:n+.277-.62
}
function heelWalk(a,key,u,blend=1,path=null,solo=false){
 const {bones:b,rest,study,solve}=a.rig;
 const brisk=key==='brisk',carry=key==='serve',stride=heelStride(a,key);
 const rhythm=solo?rhythms[a.id]:null;
 const style=steps[a.id],k=style?a.height/1.82:1;
 const traveler=a.id==='traveler';
 const bias=rhythm?rhythm.bias*Math.sin(tau*u):0;
 const r=tau*u+bias,load=Math.sin(r-.19),turn=Math.cos(r-.23);
 // Accept weight just after heel contact. The free side of the pelvis
 // drops as the stance hip rises. Counter-rotate to keep the gaze level.
 const roll=.053*Math.sin(r+.12),twist=(style?style[3]*(brisk?1.2:1):brisk?.112:.091)*turn;
 const rise=Math.cos(2*r-.22);
 b.Hips.position.copy(rest.Hips);
 b.Hips.position.x=(style?style[2]*k:carry?.025:.030)*load;
 b.Hips.position.y-=(brisk?.025:.021)+(rhythm?rhythm.bob:.014)*rise+(study?0:.003);
 b.Hips.position.z=.004*Math.sin(2*r-.35);
 b.Hips.rotation.set(.016,-twist,roll);
 b.Spine.rotation.set(brisk?.021:.002,.72*twist,-.76*roll);
 b.Chest.rotation.set(-.008,(carry?.48:.98)*twist,-.38*roll);
 b.Neck.rotation.set(0,-.20*twist,.09*roll);
 b.Head.rotation.set(.012-.004*rise,-(carry?0:.43)*twist,.05*roll);
 for(const s of [-1,1]){
  const side=s>0?'Left':'Right';
  const swing=s*Math.cos(r-(rhythm?rhythm.lag:.39));
  b[side+'Shoulder'].rotation.set(0,.024*swing*s,-s*.012);
  b[side+'UpperArm'].rotation.set(.097+(brisk?.278:carry?.155:.219)*swing,0,s*.082);
  b[side+'LowerArm'].rotation.set(-.245+.072*s*Math.cos(r-.76),-.083*s,-s*.018);
  b[side+'Hand'].rotation.set(.04*swing,.18*s,-s*.026)
 }
 if(style){
  const [lean,gaze,tilt,bend,open]=carriage[a.id];
  b.Hips.position.y=rest.Hips.y+(b.Hips.position.y-rest.Hips.y)*k;
  b.Hips.position.z*=k;
  b.Spine.rotation.x+=lean;b.Head.rotation.x+=gaze;
  b.Chest.rotation.z+=tilt*.5;
  for(const s of [-1,1]){
   const side=s>0?'Left':'Right',arm=b[side+'UpperArm'];
   arm.rotation.x=(arm.rotation.x-.097)*style[6]+bend*.5;
   arm.rotation.z=s*open-tilt*.5;
   b[side+'LowerArm'].rotation.x+=.21-bend
  }
 }
 if(rhythm){
  const glance=Math.sin(r-.32);
  if(traveler){
   b.Spine.rotation.x+=.046;b.Head.rotation.x+=.034;
   for(const side of ['Left','Right'])b[side+'UpperArm'].rotation.x*=.76
  }
  if(a.id==='engineer'){b.Spine.rotation.x+=.042;b.Head.rotation.y-=.083*glance}
  if(a.id==='driver'){
   b.Chest.rotation.x+=.032;b.Neck.rotation.x+=.019*rise;
   b.RightLowerArm.rotation.x-=.065
  }
  if(a.id==='child'){
   b.Head.rotation.y+=.21*glance;b.Chest.rotation.z+=.042*glance;
   b.LeftLowerArm.rotation.x-=.18+.07*glance
  }
  if(a.id==='nurse'){
   b.Spine.rotation.x+=.04;b.Head.rotation.x+=.062;
   b.RightUpperArm.rotation.x*=.74
  }
  if(a.id==='waitress'){b.Chest.rotation.z-=.016*load;b.Head.rotation.x-=.024}
 }
 if(path){
  for(const [name,j] of Object.entries(b))j.quaternion.slerp(path.pose[name],1-path.drive);
  b.Hips.position.lerp(path.hip,1-path.drive);
  // Linger over the planted side before the trailing shoe lifts.
  b.Hips.position.x+=.025*k*path.prepare;
  b.Spine.rotation.x+=.052*path.prepare
 }
 if(blend<1){
  b.Hips.position.lerp(rest.Hips,1-blend);
  for(const j of Object.values(b))j.quaternion.slerp(new T.Quaternion(),1-blend)
 }
 // Resolve both targets before IK so neither knee snaps straight at
 // the ends of the stride. Settle the pelvis as either leg nears reach.
 const targets=[];
 for(const s of [-1,1]){
  const side=s>0?'Left':'Right',phase=(u+(s<0?.5:0))%1;
  const contact=path?Math.round((path.v-phase)*2)/2:0;
  const air=clamp((phase-.61)/.39),swing=ease(air,0,1);
  const closing=path&&(contact===1.5||contact===2);
  const arriving=path&&(contact===.5||contact===1);
  const track=closing?swing:arriving?1-swing:1;
  // Short heel rocker, quiet midstance, then pivot over the toe.
  // Recover the foot low, with a little clearance past the other shoe.
  const strike=brisk?.114:.085,push=brisk?.38:.298;
  let pitchAngle=-strike*(1-ease(phase,0,.087))
   +push*ease(phase,.45,.66)-(push+strike)*ease(phase,.66,.967);
  if(arriving)pitchAngle+=strike*ease(phase,.66,.967);
  if(closing)pitchAngle=push*ease(phase,.55,.70)-(push+strike)*ease(phase,.70,.967);
  const arc=Math.sin(Math.PI*air)**2;
  const lift=(brisk?.056:rhythm?rhythm.lift:.041)*arc*(1.32-.64*air);
  const ankle=rest[side+'Foot'],yaw=s*.061*blend*track;
  const pitch=new T.Quaternion().setFromAxisAngle(V(1,0,0),pitchAngle*blend);
  const q=new T.Quaternion().setFromAxisAngle(V(0,1,0),yaw);
  const pivot=V(0,-ankle.y,pitchAngle<0?(study?-.037:-.045):(study?.139:.137));
  if(traveler)pivot.z=(study?oxfordRoll:flatRoll)[pitchAngle<0?0:1];
  if(style)pivot.z=style[pitchAngle<0?4:5]*.001*k-ankle.z;
  const offset=pivot.clone().sub(pivot.applyQuaternion(pitch)).applyQuaternion(q);
  const p=V(s*k*((style?style[1]:traveler?.069:study?.046:.0475)+.012*arc),ankle.y+lift*k,
   ankle.z+stride*(.277-phase+air*air*(3-2*air)));
  if(path){
   const z=crossingPlant(contact)*(1-swing)+crossingPlant(contact+1)*swing;
   p.z=ankle.z+stride*(z-path.travel);
   p.x=ankle.x+(p.x-ankle.x)*track;
  }
  p.lerp(ankle,1-blend).add(offset);
  targets.push({side,s,p,q:q.multiply(pitch)});
  const hip=b[side+'UpperLeg'].position.clone().applyQuaternion(b.Hips.quaternion).add(b.Hips.position);
  const length=b[side+'LowerLeg'].position.length()+b[side+'Foot'].position.length();
  const gap=length-hip.distanceTo(p),soft=.008*blend*(path?path.drive:1);
  if(gap<soft&&soft>0)b.Hips.position.y-=soft-gap-.68*soft*(1-Math.exp((gap-soft)/soft))
 }
 for(const {side,s,p,q} of targets){
  solve(side+'UpperLeg',side+'LowerLeg',side+'Foot',p,V(.068*s,0,1),q)
 }
}
function retarget(a,key,u,actor=null){
 if(a.rig.study&&steps[a.id]&&(key==='walk'||key==='brisk'))return heelWalk(a,key,u);
 if(a.id==='waitress'&&(key==='walk'||key==='brisk'||key==='serve'))return heelWalk(a,key,u);
 if(!(key in takes))key='wait';
 const source=a.motionSource||stationSource;
 const {root,rig,B}=source;
 sampleBody(u*takes[key],false,false,key,actor,source);
 if(a.root===root)return;
 const bones=a.rig.bones;
 for(const name in bones)bones[name].quaternion.copy(B[name].quaternion);
 bones.Hips.position.copy(B.Hips.position).sub(rig.rest.Hips).multiplyScalar(a.height/1.82).add(a.rig.rest.Hips);
 // A different femur length requires a fresh solve against the source
 // ankle targets. Copying angles alone drags the planted foot.
 if(a.rig.study&&key!=='rest'){
  root.updateMatrixWorld(true);
  for(const s of [-1,1]){
   const source=B[s>0?'LeftFoot':'RightFoot'];
   foot(a,s,root.worldToLocal(source.getWorldPosition(V())).multiplyScalar(a.height/1.82),
    root.getWorldQuaternion(new T.Quaternion()).invert().multiply(source.getWorldQuaternion(new T.Quaternion())))
  }
 }
 // Let the gait keep its original planted feet while giving the upper
 // body a different carriage and swing on the same underlying step.
 if(key==='walk'||key==='brisk'){
  const [stoop,swing,look]={
   child:[.046,1.38,-.16],nurse:[.02,.73,.075],driver:[.073,.85,.083],
   patron:[.136,.58,.086],present:[.049,.71,.049],matron:[.043,.68,.048],
   mother:[-.027,.83,-.032],engineer:[.036,.74,.012],
   physicist:[.042,.8,.05],watchman:[-.03,.86,0],socialite:[-.035,.72,-.048]
  }[a.id]||[0,1,0];
  bones.Spine.rotation.x+=stoop;bones.Head.rotation.x+=look-stoop*.54;
  for(const side of ['Left','Right'])bones[side+'UpperArm'].rotation.x*=swing
 }
}

// Pose the grip socket, not the wrist. Targets and poles are in actor metres.
function hold(a,s,target,amount=1,pitch=-.98,pole=V(.62*s,-.92,-.54)){
 const {bones:b,rest,solve}=a.rig,k=s>0?'Left':'Right';
 const q=typeof pitch==="number"?new T.Quaternion().setFromEuler(new T.Euler(pitch,0,0)):pitch;
 const offset=rest[k+'Grip'].clone().sub(rest[k+'Hand']).applyQuaternion(q);
 const keys=['UpperArm','LowerArm','Hand'].map(j=>k+j);
 const old=keys.map(j=>b[j].quaternion.clone());
 solve(...keys,target.clone().sub(offset),pole,q);
 keys.forEach((j,i)=>b[j].quaternion.slerp(old[i],1-amount))
}
// Cup the front corners, with the two hand sockets turning with
// the package. Its shallower depth keeps the paper clear of the chest.
function supportParcel(a,parcel,k,{
 height=-.155,stagger=0,depth=.026,width=.323, // hand sockets relative to the parcel
 spread=.85,elbow=0,pole=-.5,turn=0, // elbow poles in the actor frame
 tilt=0,bias=0,cup=.245,offset=0 // wrist pitch and inward turn
}={}){
 for(const s of [-1,1]){
  const wrist=new T.Euler(-1.46+tilt+s*bias,-s*(cup+s*offset),0,'YXZ');
  const q=parcel.quaternion.clone().multiply(new T.Quaternion().setFromEuler(wrist));
  const point=V(s*width,height+s*stagger,depth).applyQuaternion(parcel.quaternion).add(parcel.position);
  hold(a,s,point.multiplyScalar(k),1,q,V(spread*s+elbow,-1,pole+s*turn))
 }
}
function socket(a,s){
 return a.rig.bones[s>0?'LeftGrip':'RightGrip'].getWorldPosition(V())
}
function foot(a,s,p,q=new T.Quaternion()){
 const k=s>0?'Left':'Right';
 // Exchange the flat shoe's roll pivot for the pump's heel or toe.
 // Both offsets are relative to the ankle. Preserve swing height.
 if(a.rig.study&&a.id==='waitress'&&Math.abs(q.x)>1e-6){
  const heel=q.x<0,scale=a.height/1.82;
  const delta=V(0,0,(heel?-.037:.139)-flatRoll[heel?0:1]*scale);
  p.z+=delta.z;
  p.sub(delta.applyQuaternion(q))
 }
 a.rig.solve(k+'UpperLeg',k+'LowerLeg',k+'Foot',p,V(.12*s,0,1),q)
}
// Clearance under the seated thigh varies with tailoring. Keep the
// feet planted and reserve space for wool between leg and cushion.
function seatHeight(a){
 const radius=a.id==='traveler'?.133:legClearance(a.id);
 return Math.min(.421,.502-radius)
}
function sitDown(a,f){
 const k=a.height/1.82,b=a.rig.bones;
 b.Hips.position.addScaledVector(V(0,.54*k-a.rig.rest.Hips.y,-.30*k),f);
 b.Spine.rotation.x+=.09*f+.33*Math.sin(Math.PI*f);
 b.Head.rotation.x-=.16*Math.sin(Math.PI*f);
 for(const s of [-1,1]){
  foot(a,s,V(s*.09,.082,-.034+.08*f).multiplyScalar(k));
  // Turn the palm onto the thigh, clearing the gathered skirt or wool.
  const y=.683+({traveler:.014,child:.026,present:.027,driver:.02,patron:.038,
   engineer:.014,waitress:.019,socialite:.012,guest:-.02,reader:-.015}[a.id]||0);
  const palm=new T.Quaternion().setFromEuler(new T.Euler(-1.53,-s*.19,s*1.28,'ZYX'));
  if(a.rig.study){
   // Clear the hip before turning in to rest on the thigh.
   const lift=Math.sin(Math.PI*f);
   const out=(handRoom[a.id][0]*.001+.034)*lift;
   hold(a,s,V(s*(.126+out),y+.352*lift,(a.id==='present'?.046:a.id==='patron'?.058:.012)+.28*lift).multiplyScalar(k),ease(f,0,.61),palm)
  }
  else hold(a,s,V(s*.126,.632,-.014).multiplyScalar(k),f)
 }
}
function pivot(a,u){
 const b=a.rig.bones,k=a.height/1.82;
 const t=Math.min(u,1-u)*2,theta=1.49;
 const rot=x=>new T.Quaternion().setFromAxisAngle(V(0,1,0),x);
 const hip=ease(t,.26,.83);
 a.root.rotation.y=hip*theta;
 b.Head.rotation.y+=.84*(ease(t,.05,.37)-hip);
 b.Chest.rotation.y+=.56*(ease(t,.15,.56)-hip);
 for(const s of [-1,1]){
  const f=ease(t,s>0?.2:.52,s>0?.58:.89);
  const turn=rot((f-hip)*theta);
  const up=Math.sin(f*Math.PI);
  b.Hips.position.y-=up*.027*k;
  b.Hips.position.x-=s*up*.034*k;
  b[s>0?'LeftUpperArm':'RightUpperArm'].rotation.x+=.21*s*Math.sin(t*tau);
  foot(a,s,V(s*.082,.082+.063*up,-.034).multiplyScalar(k).applyQuaternion(turn),turn)
 }
}
function makeAction(stage,actors,key,inCity=false){
 const a=actors[0],b=a.rig.bones,k=a.height/1.82;
 const info={sample,colliders:[]};
 const walking=['coffees','serve','parcel','bag'].includes(key);
 const seated=['sip','read'].includes(key);
 const diner=['pour','wipe','read','sip'].includes(key),desk=['map','tape'].includes(key);
 const local=group(stage);local.scale.setScalar(k);
 const props=makeProps(local,key,seatHeight(a),a.id==='mother'&&!!a.rig.study,inCity);
 info.props=props;
 if(key==='passCup'){
  local.scale.setScalar(1);
  info.eye=[.17,1.52,2.89];info.at=[0,1.18,0];
  return {...info,sample:t=>exchange(actors,props,t/duration())}
 }
 // Keep loose hems outside furniture. The boxes live in each actor's frame.
 const solid=(min,max)=>info.colliders.push(new T.Box3(V(...min).multiplyScalar(k),V(...max).multiplyScalar(k)));
 if(seated||key==='sit'){
  const seat=seatHeight(a);
  solid([-.246,seat-.074,-.555],[.246,seat,-.153]);
  info.colliders[0].cushion=true;
  info.colliders[0].chair=true;
  solid([-.23,.7,-.565],[.23,.93,-.524])
 }
 if(diner||desk){
  const y=seated?.704:.938,z=seated?.335:.58;
  solid([-1.82,y-.084,z-.30],[1.82,y,z+.30])
 }
 if(props.parcel)solid([-.25,.91,.187],[.25,1.36,.46]);
 const move=(obj,point)=>obj.position.copy(point).divideScalar(k);
 const aim=(eye,at)=>{info.eye=eye.map(x=>x*k);info.at=at.map(x=>x*k)};
 if(diner||desk||seated){
  info.interior=true;aim([1.36,1.68,2.76],[0,1.16,.29]);
  if(seated)aim([1.75,1.36,1.85],[0,.88,-.04])
 }
 if(key==='sit')aim([2.8,1.4,2.98],[0,.86,0]);
 if(key==='approach')aim([3.84,1.09,2.25],[0,.91,0]);
 if(['offer','adjust','reel','watch','toast'].includes(key))aim([.96,1.5,2.27],[0,1.24,.13]);
 if(actors.length>1){info.eye=[1.19,1.2,3.6];info.at=[0,.86,.05]}
 function sample(t){
  const u=inCity?t:t/duration(),r=tau*u,w=Math.sin(r),beat=(i,j,l,m)=>ease(u,i,j)-ease(u,l,m);
  const f=beat(.12,.43,.60,.91),look=beat(.035,.26,.62,.84);
  if(key==='crossing')return crossStation(a,t);
  if(key==='walk'&&rhythms[a.id])return heelWalk(a,key,u,1,null,true);
  const pose=walking?'walk':key==='approach'?'rest':key in takes?key:'wait';
  retarget(a,key==='serve'?key:pose,u,key==='wait'?a.id:null);
  if(key==='rest')return;
  if(key==='wait'&&carriage[a.id])standAtEase(a,false);
  if(pose==='wait'&&key!=='wait'){
   // Keep the station glance out of concentrated work.
   b.Head.rotation.y=0;b.Neck.rotation.y=0;b.Spine.rotation.y=0
  }
  if(key==='turn')pivot(a,u);
  if(key==='approach'){
   // Integrate travel from gait phase. Place both feet at rest at the bookends.
   const v=4*ease(u,.06,.94),blend=ease(v,0,.54)-ease(v,3.46,4);
   if(a.id==='waitress'||(a.rig.study&&steps[a.id])){
    a.root.position.z=(v-2)*heelStride(a,key);
    heelWalk(a,key,v%1,blend);
    return
   }
   retarget(a,'walk',v%1);
   a.root.position.z=(v-2)*.86*k;
   for(const [name,j] of Object.entries(b))if(!name.includes('Leg'))j.quaternion.slerp(new T.Quaternion(),1-blend);
   b.Hips.position.lerp(a.rig.rest.Hips,1-blend);
   for(const s of [-1,1]){
    const p=footfall((v+(s===1?0:.5))%1,.86,rig.study?oxfordRoll:flatRoll);
    foot(a,s,V(.067*s,.082,-.034).lerp(p.ankle.setX(s*.067),blend).multiplyScalar(k),p.rotation.slerp(new T.Quaternion(),1-blend))
   }
  }
  if(key==='sit'||seated)sitDown(a,seated?1:f);
  const reach=(s,x,y,z,m=1,pitch)=>hold(a,s,V(x,y,z).multiplyScalar(k),m,pitch);
  if(key==='reach'||key==='point'||key==='signal'){
   b.Head.rotation.set((key==='point'?-.5:.04)*look,.37*look,0);
   b.Chest.rotation.y=-.28*f;
   reach(1,.29+(key==='signal'?.25*Math.sin(2*r)*f:0),key==='point'?1.81:key==='signal'?1.52+.12*Math.sin(3*r):1.32,.43,f,-1.58)
  }
  if(key==='bag'){
   if(a.rig.study&&a.id==='nurse')b.LeftLowerArm.rotation.x-=.64;
   b.LeftUpperArm.rotation.z+=a.rig.study&&a.id==='nurse'?.298:.16;
   b.LeftUpperArm.rotation.x*=.48;
   move(props.bag,socket(a,1));
   if(a.rig.study)props.bag.position.add(V(-.017,-.018,0));
   props.bag.rotation.x=.15*Math.cos(r-.42)
  }
  if(key==='together'||key==='attend')return family(actors,key,u,f);
  if(key==='parcel'||key==='adjust'){
   const lift=key==='adjust'?f:0;
   const parcel=props.parcel;
   b.Head.rotation.x+=lift*.23;
   b.Spine.rotation.x-=.09;
   // Switching the model can reuse this take and its props.
   setParcelCut(parcel,a.rig.study);
   info.colliders[0].min.y=(a.rig.study?1.008:.91)*k;
   if(a.rig.study){
    parcel.position.set(.01*w,1.25+.047*lift-.009*Math.cos(r*2),.332);
    parcel.rotation.set(-.18+.033*w,.024*w,.047-.102*lift);
    supportParcel(a,parcel,k)
   }else{
    parcel.position.set(.026*w,1.151+.065*lift-.017*Math.cos(r*2),.324);
    parcel.rotation.set(-.12+.065*w,.073*w,.085-.14*lift);
    for(const s of [-1,1])hold(a,s,V(s*.306,-.131,.009).applyQuaternion(parcel.quaternion).add(parcel.position).multiplyScalar(k))
   }
  }
  if(key==='coffees'||key==='offer'){
   const give=key==='offer'?f:0;
   b.Head.rotation.set(.23*(1-look),.34*look,0);
   b.Chest.rotation.y-=.23*give;
   for(const s of [-1,1]){
    const hand=s===1?give:0;
    reach(s,s*(.166+.062*hand),1.177+.024*w*s+.11*hand,.324+.214*hand+.012*w);
    const cup=move(props.cups[s],socket(a,s));
    if(a.rig.study)cup.add(V(-s*.089,0,.031));else cup.x-=s*.044
   }
  }
  if(key==='pour'||key==='serve'){
   const pour=key==='pour'?beat(.26,.46,.59,.79):0,tilt=-1.06*pour;
   const pot=props.pot;
   b.Head.rotation.set(.44*look,-.07*look,0);
   b.Spine.rotation.x+=f*.085;
   pot.rotation.z=tilt;
   const lip=V(.145,.105,0).applyQuaternion(pot.quaternion);
   pot.position.set(-.20+(.244-lip.x)*f,1.03+f*(.218-lip.y),.25+.15*f);
   // Keep the knuckles parallel to the handle as the spout tips.
   const q=pot.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(-1.5,0,0)));
   if(!a.rig.study)hold(a,-1,V(-.145,.025,0).applyQuaternion(pot.quaternion).add(pot.position).multiplyScalar(k));
   else hold(a,-1,V(-.210,.011,-.014).applyQuaternion(pot.quaternion).add(pot.position).multiplyScalar(k),1,q);
   if(key==='pour'){
    const start=lip.add(pot.position);
    props.stream.position.copy(start);props.stream.scale.y=Math.max(0,start.y-1.052);
    props.stream.visible=pour>.64;
    reach(1,.249,.993,.34,look);
    props.liquid.position.y=1.051+.003*ease(u,.37,.69);
    props.steam.forEach((o,i)=>{
     const v=(u*5+i/6)%1;
     o.position.set(.044+.016*Math.sin(v*6),1.055+.24*v,.4);
     o.scale.setScalar(.068+.13*v);o.material.opacity=.092*Math.sin(Math.PI*v)*beat(.34,.62,.83,1)
    })
   }
  }
  if(key==='wipe'||key==='map'||key==='tape'){
   b.Spine.rotation.x+=.24*look;b.Head.rotation.set(.43*look,0,0);
   const wipe=key==='wipe',tap=beat(.32,.36,.39,.44)+beat(.49,.53,.56,.62);
   const hand=wipe?V(.079+.20*Math.cos(3*r),.979,.356+.047*Math.sin(3*r)):
     key==='map'?V(.092+.108*Math.cos(2*r),.981-.022*tap,.401+.073*Math.sin(2*r)):V(.133,1.062-.018*tap,.334);
   hold(a,1,hand.multiplyScalar(k),wipe?1:look,-.52);
   if(wipe)move(props.rag,socket(a,1)).y=.953;
   if(key==='tape')for(const reel of props.reels)reel.rotation.y=-Math.max(0,u-.37)*14;
  }
  if(key==='search'){
   b.Chest.rotation.y=.4*w;b.Head.rotation.y=.42*Math.sin(r+.41);
   // Keep the torch barrel across the knuckles through the sweep.
   const torch=props.torch;
   torch.rotation.set(.46+.16*Math.cos(2*r),.94*w,0,'YXZ');
   const palm=V(-.26+.11*w,1.04+.11*Math.cos(2*r),.31);
   hold(a,-1,palm.multiplyScalar(k),1,a.rig.study?torch.quaternion:undefined);
   move(torch,socket(a,-1));
   if(a.rig.study)torch.position.add(V(.071,-.023,0).applyQuaternion(torch.quaternion))
  }
  if(key==='watch'){
   b.Head.rotation.set(.51*look,.16*look,0);
   reach(1,.004,1.24,.32,f);reach(-1,-.083,1.223,.328,f);
   move(props.watch,a.rig.bones.LeftHand.getWorldPosition(V()))
  }
  if(key==='reel'||key==='read'){
   const ob=props.item;
   b.Head.rotation.set(.25+.09*w,.14*Math.cos(r),0);
   ob.position.set(0,seated?.89:1.163+.18*f,seated?.18:.34);
   ob.rotation.set(-.4+.2*f,.21*w,seated?.055*w:.36*w);
   const half=a.rig.study?(seated?.255:.188):(seated?.229:.167);
   for(const s of [-1,1])hold(a,s,V(s*half,-.037,seated&&a.rig.study?-.044:0).applyQuaternion(ob.quaternion).add(ob.position).multiplyScalar(k),1,a.rig.study?-1.5:undefined)
  }
  if(key==='sip'||key==='toast'){
   const drink=key==='sip';
   b.Head.rotation.set(-.14*f,.12*look,0);
   if(drink&&a.id==='patron'&&a.rig.study){
    // The Regular looks into the cup before lifting. Steer the near
    // rim to his lower lip and turn the palm with the tilted cup.
    const cup=props.glass;
    const tilt=-.49*f;
    cup.rotation.x=tilt;
    const lip=b.Head.localToWorld(V(0,.003,.130).multiplyScalar(k));
    const rim=V(0,.055,-.046).applyQuaternion(cup.quaternion);
    const end=a.root.worldToLocal(lip).divideScalar(k).sub(rim);
    cup.position.set(.143,.849,.226).lerp(end,f);
    cup.position.z+=.21*f*(1-f);
    const grip=V(.089,0,-.03).applyQuaternion(cup.quaternion).add(cup.position);
    hold(a,1,grip.multiplyScalar(k),1,-1.51+tilt);
    return
   }
   reach(1,.232-(drink?.182:.038)*f,(drink?.849:1.14)+(drink?.295:.327)*f,drink?(a.rig.study?.196-.13*f:.151-.161*f):.29+.13*f,1,a.rig.study?-1.51:undefined);
   const glass=move(props.glass,socket(a,1));
   if(a.rig.study)glass.add(drink?V(-.089,0,.03):V(-.017,0,.016));else glass.x-=.045;
   props.glass.rotation.x=drink?-.48*f:0
  }
 }
 return info
}
function family(pair,key,u,f){
 const mom=pair.find(a=>a.id==='mother'),kid=pair.find(a=>a.id==='child'),walk=key==='together';
 for(const [a,s] of [[mom,1],[kid,-1]]){
  retarget(a,walk?'walk':'wait',walk?u*(s>0?2:3)%1:u);
  a.root.position.set(-s*(a.rig.study?.324:.299),0,s<0?.078:0);
  a.root.rotation.y=walk?0:s*1.24;
  const b=a.rig.bones;
  b.Head.rotation.y+=s*(walk?.32:.1)*f;
  b.Head.rotation.x+=s*(walk?.35:.42)*f;
  if(!walk&&s>0){b.Spine.rotation.x+=.24*f;b.Chest.rotation.x+=.17*f}
 }
 if(walk){
  const p=V(0,.836+.027*Math.sin(4*tau*u),.089+.036*Math.cos(2*tau*u));
  for(const [a,s] of [[mom,1],[kid,-1]])hold(a,s,a.root.worldToLocal(p.clone()),1,-.35)
 }else{
  const chin=kid.rig.bones.Neck.getWorldPosition(V()).add(V(-.086,0,0));
  for(const s of [-1,1])hold(mom,s,mom.root.worldToLocal(chin.clone().add(V(0,.017*Math.sin(2*tau*u),-.075*s))),f)
 }
}

// Both actors converge on the same rim before the receiving hand takes the load.
function exchange(pair,props,u){
 const giver=pair.find(a=>a.id==='engineer'),receiver=pair.find(a=>a.id==='driver');
 const give=ease(u,.09,.43),take=ease(u,.27,.47),release=ease(u,.56,.81),draw=ease(u,.57,.91);
 const center=V(0,1.226,.21);
 for(const [person,s] of [[giver,1],[receiver,-1]]){
  retarget(person,'wait',u);
  person.root.position.set(-s*.485,0,0);
  person.root.rotation.y=s*1.34;
  const b=person.rig.bones;
  b.Spine.rotation.y=0;b.Neck.rotation.y=0;
  b.Head.rotation.y=-s*.14;
  b.Head.rotation.x=.31*(ease(u,.04,.22)-ease(u,.63,.89))-.04+.073*Math.sin(u*tau*3);
  b.Spine.rotation.x=.082*(s===1?give-release:take-draw)
 }
 const send=V(-.243,1.137,.226).lerp(center,give-release);
 const receive=V(.24,1.12,.216).lerp(center,take-draw);
 // In the study, the socket sits inside the palm. Offset the cup
 // along the palm normal in each character's own frame. Use the same
 // offset for both the reach and attachment through the transfer.
 if(giver.rig.study&&receiver.rig.study){
  const offset=(person,side)=>{
   // The cup stays full size when it changes hands.
   const k=person.height/1.82;
   return V(-side*(.044+.045*k),0,.031*k).applyQuaternion(person.root.quaternion)
  };
  const left=offset(giver,1),right=offset(giver,-1),catcher=offset(receiver,-1);
  hold(giver,1,V(.145,1.164,.284));
  hold(giver,-1,giver.root.worldToLocal(send.sub(right)));
  const arrival=receiver.root.worldToLocal(receive.sub(catcher));
  // Bring the empty glove around the belly before closing on the cup.
  arrival.x-=.14*Math.sin(Math.PI*take);
  arrival.z+=.12*Math.sin(Math.PI*take)+.064*draw;
  hold(receiver,-1,arrival,take);
  props.cups[1].position.copy(socket(giver,1)).add(left);
  props.cups[-1].position.copy(socket(giver,-1)).add(right)
   .lerp(socket(receiver,-1).add(catcher),ease(u,.47,.56));
  return
 }
 hold(giver,1,V(.145,1.164,.284));
 hold(giver,-1,giver.root.worldToLocal(send.add(V(-.047,.018,0))));
 hold(receiver,-1,receiver.root.worldToLocal(receive.add(V(.047,-.018,0))),take);
 props.cups[1].position.copy(socket(giver,1)).z+=.046;
 props.cups[-1].position.copy(socket(giver,-1)).add(V(.047,-.018,0))
  .lerp(socket(receiver,-1).add(V(-.047,.018,0)),ease(u,.47,.56))
}
