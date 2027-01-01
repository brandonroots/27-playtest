// Each take is sampled from time alone so a backwards seek is frame-accurate.
const takes={
 story:34,rest:2,wait:8,cold:6,hail:5,lift:7,walk:1.12,carry:1.28,brisk:.94,twist:4,swim:4.4,potato:3.6
};
const tau=2*Math.PI;
// Heel strike and toe-off measured from the ankle on each Traveler last.
const oxfordRoll=[-.078,.177],flatRoll=[-.081,.145];
function footfall(phase,stride,pivots=flatRoll){
 // Stance travels backwards at exactly ground speed. Roll over the heel on
 // contact and the ball before lift-off, then recover with a bent knee.
 const stance=.61,air=1-stance,u=clamp((phase-stance)/air);
 const roll=-.16*(1-ease(phase,0,.095))+.42*ease(phase,.465,.65)-.58*ease(phase,.66,.96);
 const lift=.093*Math.sin(Math.PI*u)**2*(1.3-.65*u);
 const pivot=pivots[roll<0?0:1];
 const offset=V(0,-.082,pivot);
 const rotation=new T.Quaternion().setFromAxisAngle(V(1,0,0),roll);
 const ankle=offset.clone().sub(offset.clone().applyQuaternion(rotation));
 ankle.y+=.082+lift;
 ankle.z+=-.034+stride*(.29-phase+u*u*(3-2*u));
 return {ankle,rotation}
}
function sampleBody(t,neutral,seated,key=$('take').value){
 const story=key==='story',duration=takes[key];
 const ramp=(a,b)=>ease(t,a,b),pulse=(a,b,c,d)=>ramp(a,b)-ramp(c,d);
 const cycle=t/duration,angle=tau*cycle;
 const walking=['walk','carry','brisk'].includes(key);
 const gait=walking?1:story?pulse(14.3,14.95,18.05,18.7):0;
 const phase=walking?cycle:(t-14.3)/1.28;
 const stride=key==='brisk'?1.27:key==='walk'?1.15:1.01;
 const swing=Math.cos(tau*(phase-.055)),shift=Math.sin(tau*(phase-.05));
 const held=key==='carry'?1:key==='lift'?pulse(1.8,2.1,4.85,5.17):story?ramp(12.12,12.43):0;
 const bend=story?pulse(10.6,12.14,12.65,14):key==='lift'?pulse(.43,1.76,2.16,3.44)+pulse(3.7,4.84,5.24,6.66):0;
 const timing=Number($('tempo').value)*.006;
 const hail=story?pulse(6.2,7.6-timing,9,10.1):key==='hail'?pulse(.83,2.05-timing,3.15,4.22):0;
 const cold=key==='cold'?pulse(.7,1.72,3.56,5.36):0;
 const shiver=cold*(.57+.43*Math.cos(angle*3))*Math.sin(angle*29);
 const glance=story?pulse(1.2,2.9,4.15,5.25):key==='wait'?pulse(1.9,2.7,4.74,5.81):0;
 const turn=story?pulse(20,21.4,25.6,27.8):0;
 const breath=walking?Math.sin(angle):story?Math.sin(t*1.66):Math.sin(angle*(key==='wait'?2:1));
 const weight=key==='wait'?pulse(.3,1.72,5.04,6.7)-.57*pulse(5.23,6.93,7.22,8):0;
 rig.reset();root.position.set(0,0,story&&!seated?Math.max(0,Math.min(4.4,t-14.3))*stride/1.28:0);
 root.rotation.set(0,0,0);bag.visible=!seated&&(!walking&&key!=='cold'||key==='carry');
 helper.visible=$('bones').checked&&!neutral;
 if(neutral||key==='rest'){bag.position.set(.32,0,-.372);bag.rotation.set(0,Math.PI/2,0);return}
 if(['twist','swim','potato'].includes(key))return dance(key,cycle)
 const hips=B.Hips;
 hips.position.x=.038*weight+.031*gait*shift-.022*held*(1-bend)-.022*hail;
 hips.position.y-=.012+.29*bend+.008*cold+gait*(.039+.029*Math.cos(2*tau*(phase-.065)));
 hips.position.z-=.119*bend+.009*cold;
 hips.rotation.set(.055*bend,-.139*gait*swing,.045*weight-.046*gait*shift);
 B.Spine.rotation.set(.30*bend+.035*gait+.074*cold+.006*breath,-.12*glance+.121*gait*swing,-.068*bend-.045*weight);
 B.Chest.rotation.set(.336*bend+.035*hail+.061*cold+.011*shiver-.01*breath,
  .146*gait*swing+.135*hail+.16*turn,-.043*bend+.046*gait*shift-.022*held+.044*hail);
 B.Neck.rotation.set(.14*bend+.12*cold,-.24*glance+.16*turn,.03*weight);
 B.Head.rotation.set(.16*bend+.091*cold+.111*glance-.061*hail-.033*gait+.009*breath+
  (story?.22*pulse(3.5,4.5,5,5.8)+.08*pulse(22.1,22.29,22.32,22.6):0),
  -.49*glance+.25*bend+.22*hail+.48*turn+(story?-.39*ramp(28,29.4):0),
  -.038*weight-.019*shiver-.027*hail);
 for(const s of [-1,1]){
  const side=s>0?'Left':'Right',raise=s>0?hail:0,load=s>0?held:0;
  const pivots=rig.study?oxfordRoll:flatRoll;
  const f=footfall((phase+(s>0?0:.5)+10)%1,stride,pivots);
  const ankle=rig.rest[side+'Foot'].clone().lerp(f.ankle.setX(s*.067),gait);
  const sole=new T.Quaternion().slerp(f.rotation,gait);
  for(const z of pivots)ankle.y=Math.max(ankle.y,-V(0,-.082,z).applyQuaternion(sole).y);
  rig.solve(side+'UpperLeg',side+'LowerLeg',side+'Foot',ankle,V(.12*s,0,1),sole);
  const shoulder=B[side+'Shoulder'],upper=B[side+'UpperArm'],lower=B[side+'LowerArm'],hand=B[side+'Hand'];
  shoulder.rotation.z=s*(.25*raise+.099*cold+.029*shiver-.059*load+.025*breath);
  shoulder.rotation.y=-s*(.21*raise+.16*cold);
  const armSwing=s*gait*Math.cos(tau*(phase-.092))*(1-.85*load);
  upper.rotation.set(.09+.38*armSwing-1.64*raise-.25*cold-.55*bend,0,s*(.06+.314*load+.35*raise+.095*cold+.23*bend));
  lower.rotation.set(-.124-.55*raise-1.31*cold-.145*gait*(1-load)+.11*armSwing-.24*bend,
   -.42*s*cold,-s*(.475*cold+.028*gait));
  hand.rotation.set(-.18*raise+.07*armSwing+.025*cold,.82*raise,-.11*s*raise);
 }
 // Reach with a planted stance. The wrist passes through the handle target
 // before the case follows, and releases it only once it is back on the ground.
 // In the stationary studies the case rests behind the coat as on
 // the turnaround. Keep it in reach for the pickup and story takes.
 const floor=V(.335,0,story||key==='lift'?.269:-.372);
 if(bend||held){
  const wrist=B.LeftHand;
  root.updateMatrixWorld(true);
  const current=root.worldToLocal(wrist.getWorldPosition(V()));
  const target=floor.clone().add(rig.study?V(.047,.562,-.016):V(0,.559,-.018));
  current.x+=held*(1-bend)*((rig.study?.374:.335)-current.x);
  current.y+=.008*held*(1-bend);
  const upper=B.LeftUpperArm,lower=B.LeftLowerArm;
  const before=[upper,lower,wrist].map(b=>b.quaternion.clone());
  rig.solve('LeftUpperArm','LeftLowerArm','LeftHand',current.lerp(target,bend),V(.35,0,-1),
   wrist.getWorldQuaternion(new T.Quaternion()).slerp(new T.Quaternion(),rig.study?Math.max(held,bend):bend));
  const influence=Math.max(held,ease(bend,0,.55));
  [upper,lower,wrist].forEach((bone,i)=>bone.quaternion.slerp(before[i],1-influence))
 }
 root.updateMatrixWorld(true);
 const grip=root.worldToLocal(rig.study?B.LeftHand.localToWorld(V(-.047,-.069,.016)):B.LeftGrip.getWorldPosition(V()));
 bag.rotation.set(.065*gait*Math.sin(tau*phase-.6),1.47,.022*gait*shift);
 bag.position.copy(floor).lerp(grip.sub(V(0,.493,0).applyQuaternion(bag.quaternion)),held);
 bag.position.y=Math.max(0,bag.position.y);
}

// Four bars of original movement, sampled periodically for seamless scrubbing.
function dance(key,cycle){
 const twist=key==='twist',swim=key==='swim';
 const bar=tau*cycle,beat=4*bar;
 const groove=beat+.105*Math.sin(2*beat),swing=Math.sin(groove);
 const bounce=.5-.5*Math.cos(2*groove-.45);
 const lean=Math.sin(bar),hips=B.Hips;
 bag.visible=false;
 hips.position.x=(twist?.048:swim?.075:.055)*Math.sin(groove-.38);
 hips.position.y-=.063+.055*bounce+(twist?.087*(.5-.5*Math.cos(bar)):0);
 hips.position.z-=.038+.025*bounce;
 hips.rotation.set(.055+.052*bounce,(twist?.51:swim?.21:.18)*swing,-.079*Math.sin(groove-.16));
 B.Spine.rotation.set(.055+.03*lean,-hips.rotation.y*.72,.075*swing);
 B.Chest.rotation.set(swim?.125+.083*Math.cos(groove):.025,
  -(swim?.49:.26)*Math.sin(groove-.29),.087*Math.sin(groove-.5));
 B.Neck.rotation.x=.041*Math.sin(2*groove-.63);
 B.Head.rotation.set(.044*Math.sin(2*groove-.94),.17*Math.sin(groove-.56)+.26*lean,-.06*swing);
 for(const s of [-1,1]){
  const side=s>0?'Left':'Right',q=groove+(s<0?Math.PI:0);
  const lift=Math.max(0,Math.sin(q))**2;
  const yaw=twist?.52*Math.sin(groove+.25):swim?.14*s:.52*s*Math.cos(2*q-.25);
  const sole=new T.Quaternion().setFromEuler(new T.Euler((swim?.26:.17)*lift,yaw,0,'YXZ'));
  const pivot=V(0,-.082,rig.study?oxfordRoll[1]:flatRoll[1]);
  const target=V(s*(swim?.175:.137),.082,.01+s*.057);
  target.add(pivot).sub(pivot.applyQuaternion(sole));
  if(!twist&&!swim){
   target.y+=lift*.077;target.z+=lift*(.085+.047*Math.cos(bar));
   target.x+=s*.048*lift
  }
  rig.solve(side+'UpperLeg',side+'LowerLeg',side+'Foot',target,V(.18*s+.52*Math.sin(yaw),0,1),sole);
  const stroke=.5-.5*Math.cos(q),reach=Math.sin(q);
  const shoulder=B[side+'Shoulder'],upper=B[side+'UpperArm'],lower=B[side+'LowerArm'];
  shoulder.rotation.set(0,-s*.14*reach,s*(.07+.11*stroke));
  if(swim){
   upper.rotation.set(-.13-1.61*stroke,-s*.27*reach,s*(.34+.76*Math.max(0,reach)));
   lower.rotation.set(-.42-.64*(1-stroke),-s*.22,-s*.13);
  }else{
   upper.rotation.set(.23+.43*reach,0,s*(.28+.19*stroke+(twist?.16*lean:0)));
   lower.rotation.set(-1.14+.35*Math.sin(q-.51),-s*.13,-s*.11)
  }
  B[side+'Hand'].rotation.set(.21*Math.sin(q-.86),s*.19,-s*.12)
 }
}

