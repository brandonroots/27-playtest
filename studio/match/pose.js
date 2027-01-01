// Ordered by view, independent of the order of the painted panels.

function fittingPose(id,j,model='original'){
 clearLab();
 const a=fit(id),k=a.height/1.82,b=a.rig.bones;
 if(typeof dressAtelier==='function')dressAtelier(a,model);
 lab=makeLab(id,'rest');
 // Remove the floor shadows and rebuild a still life in mannequin units.
 lab.props.clear();
 const stand=group(lab.props);stand.scale.setScalar(k);
 lab.track.sample=()=>{
  sampleBody(0,true,false,'rest');
  if(id!=='traveler')standAtEase(a,true);
  if(id==='present')b.Spine.rotation.x-=.046;
  if(id==='watchman')b.Spine.rotation.x-=.022;
  if(id==='watchman'||id==='patron'||id==='present'){
   const stride=id==='watchman'?.071:id==='present'?.064:.055;
   b.LeftUpperLeg.rotation.x-=stride;
   b.RightUpperLeg.rotation.x+=stride;
   b.LeftFoot.rotation.x+=stride;
   b.RightFoot.rotation.x-=stride
  }
  if(id==='physicist'&&j===2){
   b.RightUpperLeg.rotation.x+=.117;
   b.RightFoot.rotation.x-=.117
  }
  if(j===0&&['present','patron','watchman'].includes(id)){
   const bend=id==='patron'?.113:id==='present'?.047:.05;
   for(const side of ['Left','Right']){
    b[side+'UpperLeg'].rotation.x-=bend;
    b[side+'LowerLeg'].rotation.x+=2*bend;
    b[side+'Foot'].rotation.x-=bend
   }
  }
  if(id==='mother'||id==='socialite'||id==='physicist'||id==='matron'){
   for(const side of ['Left','Right'])b[side+'UpperArm'].rotation.z+=(side==='Left'?-1:1)*.042
  }
  if(j===0&&['child','engineer','reader','guest','driver','nurse'].includes(id)){
   const step={child:.061,engineer:.042,reader:model==='original'?.034:0,guest:.022,driver:.036,nurse:model==='original'?.055:.045}[id];
   b.LeftUpperLeg.rotation.x-=step;
   b.LeftLowerLeg.rotation.x+=step*1.85;b.LeftFoot.rotation.x-=step*.85;
   b.RightUpperLeg.rotation.x+=step;b.RightLowerLeg.rotation.x-=step*1.85;b.RightFoot.rotation.x+=step*.85
  }
  if(id==='child')b.Head.rotation.x+=model!=='original'?(j===0?.11:.073):.107;
  if(id==='guest'||id==='reader')b.Head.rotation.x-=.045;
  if(id==='waitress'){
   b.RightUpperArm.rotation.x-=.039;
   b.RightLowerArm.rotation.x-=.045;
   b.LeftUpperArm.rotation.z-=.027;
   b.RightUpperArm.rotation.z+=.024;
   b.LeftUpperArm.rotation.x-=.04
  }
  if(id==='mother')b.RightUpperArm.rotation.z-=j===1?.031:0;
  if(id==='waitress')for(const side of ['Left','Right'])b[side+'LowerLeg'].rotation.z+=(side==='Left'?-1:1)*.04;
  if(id==='present'){
   if(model!=='original'){
    b.Hips.position.y-=k*(j===0?.005:.0023);
    b.Spine.rotation.x+=j===0?.0088:.0169;
    b.Head.rotation.x-=j===0?.0095:.0421;
    b.Head.rotation.y+=j===0?-.015:.0287;
    if(j!==0)b.Chest.rotation.x-=.0018
   }
   b.LeftUpperLeg.rotation.x-=.095;b.RightUpperLeg.rotation.x-=.095;
   b.Hips.rotation.x+=.095;
   b.Spine.rotation.x-=.095
  }
  if(id==='nurse')b.LeftLowerArm.rotation.x-=.14;
  // Small pitch offsets selected from registered profile silhouettes.
  const profile={
   socialite:[-.033,-.081],guest:[.033,-.081],matron:[-.033,-.081],
   waitress:[0,.081],reader:[0,-.081],patron:[0,.081],child:[-.033,0],
   watchman:[-.033,-.081],engineer:[-.066,.081],driver:[0,.081],
   mother:[-.033,.081],present:[-.033,-.081],nurse:[-.033,model==='original'?-.081:-.065]
  };
  const correction=j===0?profile[id]:j===1&&id==='nurse'?(model==='original'?[.066,.081]:[.044,.081]):
   j===3&&id==='physicist'?[-.066,-.081]:null;
  if(correction){
   b.Spine.rotation.x+=correction[0];b.Head.rotation.x+=correction[1]
  }
  if(id==='waitress'&&model!=='original'){
   b.RightUpperArm.rotation.z-=j===1?.036:.0475;
   if(j!==1)b.LeftUpperArm.rotation.z+=.0075;
   b.RightLowerArm.rotation.z+=.0095;
   if(j===0){
    b.Spine.rotation.x-=.009;b.Head.rotation.x+=.034;
    b.RightUpperLeg.rotation.x-=.008;b.LeftUpperLeg.rotation.x+=.011;
    b.RightUpperArm.rotation.x-=.030;
    b.LeftUpperArm.rotation.x-=.022;
    b.LeftLowerArm.rotation.x+=.037;
    b.RightLowerArm.rotation.x+=.04675
   }
   if(j<2)for(const side of ['Left','Right']){
    const s=side==='Left'?1:-1;
    b[side+'UpperLeg'].rotation.z+=j===1?-.018*s:0;
    b[side+'LowerLeg'].rotation.z+=j===1?.019*s:.04*s;
    // Keep the pump level despite the narrow fitting stance.
    const ankle=b[side+'Foot'];
    ankle.parent.updateWorldMatrix(true,false);
    ankle.quaternion.copy(ankle.parent.getWorldQuaternion(new T.Quaternion())).invert()
    if(j===1){
     ankle.rotateY(s>0?.14:-.068);
     b[side+'LowerArm'].rotation.z-=.016*s;
     b[side+'Hand'].rotation.z-=.075*s;
     b[side+'Hand'].rotation.y+=.28*s
    }
   }
  }
  a.root.updateMatrixWorld(true);
  if(id==='traveler'){
   stageTravelerCase(j);
   if(model!=='original'&&j===1)bag.position.x-=.003
  }
  if(['reader','guest','patron','watchman','socialite','driver'].includes(id)){
   for(const s of [-1,1]){
    const side=s>0?'Left':'Right';
    b[side+'UpperArm'].rotation.z-=s*.034;
    b[side+'UpperArm'].rotation.x+=({guest:.047,reader:.029,socialite:.007}[id]??-.042)
   }
  }
  if(model!=='original'&&['mother','matron','socialite'].includes(id)){
   // Rest in the close, level stance of the drawing. The walking track
   // stays wider so the free heel clears the opposite stocking.
   for(const s of [-1,1]){
    const side=s>0?'Left':'Right';
    if(id==='socialite'){
     b[side+'UpperArm'].rotation.z+=s*.082;
     b[side+'LowerArm'].rotation.z-=s*.048
    }
    if(j===0){
     // A slight stagger in profile leaves the weight over both pumps.
     const pitch=id==='socialite'?.010:.026;
     b[side+'UpperLeg'].rotation.x-=s*pitch;
     b[side+'Foot'].rotation.x+=s*pitch
    }
    b[side+'UpperLeg'].rotation.z-=s*(id==='mother'?.014:.028);
    // Counter the leg tilt at the ankle to keep the shoe level.
    b[side+'LowerLeg'].rotation.z+=s*(id==='socialite'?.021:id==='mother'?.015:.029);
    b[side+'Foot'].rotation.z+=s*(id==='socialite'?.007:-.001)
   }
  }
  if(model!=='original'&&id==='patron'){
   // Let the knees take the weight of the stoop without lifting the soles.
   b.Hips.position.y-=k*(j===0?.0112:.001);
   for(const side of ['Left','Right']){
    const s=side==='Left'?1:-1;
    b[side+'LowerArm'].rotation.x+=.052;
    b[side+'Hand'].rotation.z-=s*.116;
    if(j===0){
     const pitch=.004+.006*s;
     b[side+'UpperLeg'].rotation.x-=pitch;
     b[side+'LowerLeg'].rotation.x+=pitch*2;
     b[side+'Foot'].rotation.x-=pitch
    }
   }
  }
  if(model!=='original'&&id==='matron'){
   for(const side of ['Left','Right']){
    const s=side==='Left'?1:-1;
    b[side+'UpperArm'].rotation.x+=.028;
    b[side+'LowerArm'].rotation.x+=.077;
    b[side+'Hand'].rotation.z-=s*.123;
    if(j===0){
     b[side+'UpperLeg'].rotation.x+=s*.015;
     b[side+'Foot'].rotation.x-=s*.015
    }
    // Draw the heels together. The pumps stay level and the knees
    // remain separated as they are in the painted front stance.
    b[side+'UpperLeg'].rotation.z+=s*.012;
    b[side+'LowerLeg'].rotation.z-=s*.037;
    b[side+'Foot'].rotation.z+=s*.025
   }
  }
  if(model!=='original'&&id==='reader'){
   if(j===0){
    // Relax the forward hand over the trouser crease.
    b.LeftHand.rotation.x+=.033;
    // The sleeve hangs under the shoulder, with the forearm resting
    // just ahead of the outseam in the profile drawing.
    for(const side of ['Left','Right']){
     b[side+'UpperArm'].rotation.x+=.033;
     b[side+'LowerArm'].rotation.x+=.054
    }
   }
   for(const s of [-1,1]){
    const side=s>0?'Left':'Right';
    b[side+'LowerArm'].rotation.z+=s*(s>0?.014:.029);
    b[side+'Hand'].rotation.z-=.041*s;
    b[side+'LowerArm'].rotation.x-=.039
   }
  }
  if(id==='guest'&&model!=='original'){
   for(const s of [-1,1]){
    const side=s>0?'Left':'Right';
    if(j===0){
     b[side+'UpperArm'].rotation.x-=s>0?.041:.062;
     b[side+'LowerArm'].rotation.x-=.002;
     b[side+'Hand'].rotation.x+=.222
    }
    b[side+'LowerArm'].rotation.z-=s*.04;
    b[side+'Hand'].rotation.z-=s*.087
   }
  }
  if(model!=='original'&&j<2){
   // Tune the stance independently of the gait. Preserve the ankle basis
   // while bringing the knees and heels towards the painted centre line.
   if(id==='watchman')b.Hips.position.y-=k*(j===0?.0043:.0021);
   if(id==='engineer'&&j===0)b.Hips.position.y-=k*.0006;
   const stance={
    traveler:[0,0],engineer:[.001,-.004],mother:[.008,-.035],
    child:[.002,-.007],driver:[-.003,.009],physicist:[-.005,.001],watchman:[.001,-.004]
   }[id];
   for(const s of [-1,1]){
    const side=s>0?'Left':'Right';
    if(stance&&j===1){
     const [hip,knee]=stance;
     b[side+'UpperLeg'].rotation.z+=s*hip;
     b[side+'LowerLeg'].rotation.z+=s*knee;
     b[side+'Foot'].rotation.z-=s*(hip+knee)
    }
    if(id==='child'){
     b[side+'UpperArm'].rotation.z-=s*.014;
     b[side+'LowerArm'].rotation.z-=s*.007
    }
    if(id==='engineer'&&s===1){
     b.LeftLowerArm.rotation.z-=j===0?.012:.026;
     if(j===0)b.LeftUpperArm.rotation.x+=.073
    }
    if(id==='traveler'&&j===1)b[side+'Hand'].rotation.z+=s*.056;
    if(id==='mother'&&j===0){
     b[side+'UpperLeg'].rotation.x+=s*.007;
     b[side+'Foot'].rotation.x-=s*.007
    }
    if(id==='driver'||id==='watchman'||id==='physicist'){
     const delta={driver:.109,watchman:.047,physicist:.089}[id];
     b[side+'LowerArm'].rotation.z+=s*delta;
     b[side+'LowerArm'].rotation.x+={watchman:.133,physicist:-.057,driver:.033}[id];
     b[side+'Hand'].rotation.z-=s*(delta+.06)
    }
    if(id==='watchman'&&j===0){
     b[side+'UpperLeg'].rotation.x+=s*.010;
     b[side+'Foot'].rotation.x-=s*.010
    }
   }
  }
  if(model!=='original'&&j<2){
   // Relax the extended palms against the trouser or skirt line.
   // Leave the prop-bearing wrist to the grip solver below.
   for(const s of [-1,1]){
    const side=s>0?'Left':'Right';
    const hand=b[side+'Hand'];
    if(j===1){
     const roll={traveler:-.075,guest:-.12,reader:-.095,patron:-.15,
      watchman:-.15,driver:-.105,socialite:-.075,child:.075,mother:-.075};
     hand.rotation.z+=s*(roll[id]||0);
     if(id==='watchman'||id==='socialite')hand.rotation.y-=s*.28;
     if(id==='watchman')b[side+'LowerArm'].rotation.z+=s*.014;
     if(id==='mother')hand.rotation.y+=s*.14;
     if(id==='reader'){
      hand.rotation.y+=s*.42;
      b[side+'UpperLeg'].rotation.z-=s*.004;
      b[side+'LowerLeg'].rotation.z+=s*.004
     }
     if(id==='matron'){
      b[side+'LowerArm'].rotation.z+=s*.016;
      hand.rotation.y-=s*.245;
      hand.rotation.x-=.15;
      b[side+'LowerArm'].rotation.x+=.18
     }
     if(id==='socialite'){
      hand.rotation.z+=s*.075;
      hand.rotation.y-=s*.28
     }
     if(id==='traveler'){
      b[side+'UpperLeg'].rotation.z-=s*.009;
      b[side+'LowerLeg'].rotation.z+=s*.009
     }
    }else if(id==='socialite'||id==='guest'){
     hand.rotation.x+=.228;
     if(id!=='socialite')b[side+'LowerArm'].rotation.x-=.018
    }else if(id==='mother'||id==='watchman'){
     hand.rotation.x-=.114;hand.rotation.y+=s*.30;
     if(id==='mother')b[side+'LowerArm'].rotation.x-=.018
    }
   }
  }
  if(model!=='original'&&id==='driver'&&j<2){
   // Tuck the chin into the scarf without rolling the entire trunk.
   if(j===0){
    b.Spine.rotation.x+=.004;
    b.Head.rotation.x+=.046;
    b.Neck.rotation.x-=.044
   }
   for(const s of [-1,1]){
    const side=s>0?'Left':'Right';
    if(j===1){
     b[side+'Hand'].rotation.z+=s*.028;
     b[side+'Hand'].rotation.y+=s*.28;
     b[side+'Foot'].rotateY(s*.105)
    }
   }
  }
  const grip=s=>socket(a,s).divideScalar(k);
  const reach=(s,x,y,z)=>hold(a,s,V(x,y,z).multiplyScalar(k));
  if(id==='engineer'){
   const {cups}=makeProps(stand,'coffees');
   if(model!=='original'&&j<2){
    // Balance the two paper cups on a tray, palm underneath.
    const tray=V(-.044,1.239,.224);
    const palm=new T.Quaternion().setFromEuler(new T.Euler(-1.695,1.16,0,"YXZ"));
    palm.multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),-1.51));
    hold(a,-1,V(-.075,1.186,.252).multiplyScalar(k),1,palm,V(-.39,-1,-.202));
    const board=box(stand,...tray.toArray(),.195,.025,.166,new T.MeshStandardMaterial({color:0x4b4338}));
    board.userData.tray=true;
    for(const s of [-1,1]){
     cups[s].scale.set(.64,.53,.64);
     cups[s].traverse(o=>{if(o.isMesh)o.material.color.multiplyScalar(2.3)});
     cups[s].position.copy(tray).add(V(.040*s,.042,.037*s))
    }
   }else{
    reach(-1,-.105,1.185,.176);
    for(const s of [-1,1])cups[s].position.set(-.048+s*.068,1.206,.229)
   }
  }
  if(id==='present'){
   const {parcel}=makeProps(stand,'parcel');
   if(model!=='original'){
    // Different holds in the paintings. Keep one rigid parcel and solve
    // both arms to it, just as in the carrying and adjustment takes.
    setParcelCut(parcel,true);
    if(j===0){
     parcel.position.set(.0622,1.293,.2922);
     parcel.rotation.set(-.302,.0661,.1002);
     supportParcel(a,parcel,k,{
      width:.322,stagger:.0163,depth:.011,spread:1.275,elbow:.690,pole:.085,turn:.305,
      tilt:-.113,bias:.058,cup:.197
     })
    }else if(j===3){
     // The ribbon clears the far shoulder on the rear plate.
     parcel.position.set(-.085,1.283,.374);
     parcel.rotation.set(-.19,-.058,.009);
     supportParcel(a,parcel,k,{stagger:-.016,depth:.009,spread:.49,elbow:.05})
    }else if(j===2){
     parcel.position.set(.046,1.274,.356);
     parcel.rotation.set(-.19,-.31,-.004);
     supportParcel(a,parcel,k,{height:-.143,spread:.93,depth:.0028})
    }else{
     parcel.position.set(.0229,1.248,.3354);
     parcel.rotation.set(-.208,-.3004,.0694);
     supportParcel(a,parcel,k,{
      width:.3266,height:-.1351,stagger:-.0288,depth:.0028,spread:.855,elbow:.0296,pole:-.364,turn:.299,
      tilt:-.032,bias:.11,cup:.143,offset:.009
     })
    }
   }else{
    parcel.position.set(.022,j===0?1.27:1.215,.243);parcel.rotation.set(j===0?-.242:-.06,0,j===0?0:.19);
    for(const s of [-1,1])hold(a,s,V(s*.302,-.14,0).applyQuaternion(parcel.quaternion).add(parcel.position).multiplyScalar(k))
   }
  }
  if(id==='nurse'&&model!=='original'){
   // Hang the straps from the crook of the elbow, with the free
   // hand holding the cape closed at the chest.
   const palm=new T.Quaternion().setFromEuler(new T.Euler(-2.60,.05,-1.20));
   hold(a,1,V(-.017,1.331,j===0?.149:.21).multiplyScalar(k),1,palm,V(.24,-1,-.28));
   const elbow=a.root.worldToLocal(b.LeftLowerArm.getWorldPosition(V())).divideScalar(k);
   const bag=group(stand);
   const block=(g,x,y,z,w,h,d,color)=>box(g,x,y,z,w,h,d,new T.MeshBasicMaterial({color}));
   // Turn the bag broadside to the picture plane in each drawing.
   const wrist=a.root.worldToLocal(b.LeftHand.getWorldPosition(V())).divideScalar(k);
   const crook=elbow.clone().lerp(wrist,.24);
   bag.position.set(j===0?.331:.239,1.222,j===0?-.103:.254);
   bag.name='Bag';
   bag.rotation.y=j===0?-.04:-.072;
   block(bag,0,-.30,0,.116,.172,.182,0x352d24);
   block(bag,0,-.229,0,.119,.042,.186,0x40362a);
   if(j===0)block(bag,.062,-.254,0,.005,.012,.024,0x907957);
   else block(bag,0,-.254,.095,.021,.012,.005,0x907957);
   // The leather loop emerges from under the cape, then falls
   // outside the sleeve. Keep the strap clear of the wool.
   const loop=V(0,crook.y-bag.position.y+.054,0);
   if(j===0)loop.set(-.038,loop.y,.006);
   else loop.set(-.033,loop.y,-.031);
   for(const s of [-1,1]){
    const end=j===0?V(.042,-.21,.075*s):V(.051*s,-.21,.044),mid=end.clone().lerp(loop,.5);
    const dir=loop.clone().sub(end);
    block(bag,mid.x,mid.y,mid.z,.012,dir.length(),.014,0x453b30)
     .quaternion.setFromUnitVectors(V(0,1,0),dir.normalize())
   }
   bag.traverse(m=>{if(m.isMesh)m.name='Bag'})
  }else if(id==='mother'||id==='nurse'){
   const s=1;
   b[s>0?'LeftUpperArm':'RightUpperArm'].rotation.x-=id==='nurse'?-.115:.022;
   if(id==='mother'){
    b.RightUpperArm.rotation.x-=j===0?.25:.235;
    b.RightLowerArm.rotation.x-=.112;
    b.RightLowerArm.rotation.z-=.151;
    b.LeftUpperArm.rotation.z+=.034
   }
   if(id==='mother'&&model!=='original'&&j<2){
    b.LeftUpperArm.rotation.x+=j===0?.135:-.046;b.LeftLowerArm.rotation.x+=j===0?.15:-.079;
    b.RightLowerArm.rotation.z-=j===0?0:.013;
    b.RightLowerArm.rotation.x+=j===0?.047:.04;
    b.RightHand.rotation.z-=j===0?.085:.38;
    b.RightHand.rotation.x-=j===0?.26:.245;
    if(j===0)b.RightHand.rotateY(-.31);
    b.LeftLowerArm.rotation.z+=.045;
    if(j===0)b.LeftUpperArm.rotation.z+=.060
   }
   const prop=makeProps(stand,'bag',undefined,id==='mother'&&model!=='original').bag;
   prop.position.copy(grip(s));prop.rotation.y=id==='mother'?.45:.55;prop.scale.setScalar(.87);
   if(id==='mother'&&model!=='original'){
    prop.rotation.y=j===1?.17:.04;
    prop.position.y-=j===1?.047:.022;prop.position.x+=j===1?.012:.010;prop.scale.setScalar(.98)
   }
  }
  if(id==='waitress'&&model!=='original'){
   b.RightUpperArm.rotation.z+=.008;
   b.RightLowerArm.rotation.z-=j===1?.054:.04;
   b.LeftLowerArm.rotation.z+=j===1?.033:.012;
   b.RightUpperArm.rotation.x-=.009;
   b.RightHand.rotation.z-=j===1?.164:.082;
   if(j<2)lab.fittingGrip={side:j===0?1:-1,curl:1.56};
   // The drawings are separately staged. In profile the carafe
   // hangs from the near hand, in front it is on the viewer's left.
   if(j===0){
    b.LeftLowerArm.rotation.x+=.044;
    b.RightLowerArm.rotation.x+=.045
   }
   const pot=group(stand);
   pot.position.copy(grip(j===0?1:-1));
   // Socket to centre of the bail, including the wrist roll.
   pot.position.add(j===0?V(.009,-.008,-.002):V(-.013,-.019,.003));
   pot.rotation.z=-.016;
   pot.scale.set(.972,1.012,1.012);
   const enamel=new T.MeshBasicMaterial({color:0x302e26});
   const rim=new T.MeshBasicMaterial({color:0x544b38});
   const bowl=[0,-.202,.036,-.202,.067,-.188,.080,-.162,.082,-.119,.078,-.105,.073,-.092,.059,-.073,.056,-.064,.052,-.057,0,-.057];
   const profile=[];
   for(let k=0;k<bowl.length;k+=2)profile.push(new T.Vector2(bowl[k],bowl[k+1]));
   mesh(pot,new T.LatheGeometry(profile.slice(0,5),36),enamel);
   mesh(pot,new T.CylinderGeometry(.057,.058,.012,32),rim,0,-.063,0);
   // Catch the window light along the curved glass and the coffee level.
   const glass=new T.MeshBasicMaterial({color:0x393729,transparent:true,opacity:.47,depthWrite:false});
   mesh(pot,new T.LatheGeometry(profile.slice(4),36),glass);
   mesh(pot,new T.CylinderGeometry(.082,.082,.002,32),glass,0,-.119,0);
   const glint=new T.MeshBasicMaterial({color:0x797262,side:T.DoubleSide});
   for(const start of [-.76,1.02])mesh(pot,new T.LatheGeometry(profile.slice(4,8),4,start,.10),glint).scale.setScalar(1.012);
   // A short bail seats in the palm. Turn it across the near
   // hand so the handle reads in the side drawing as well.
   const bail=group(pot);
   bail.rotation.y=j===0?1.35:.33;
   if(j===1)bail.position.y=.005;
   const bow=new T.CatmullRomCurve3([V(-.041,-.064-bail.position.y,0),V(-.040,-.025,0),V(-.030,-.006,0),
    V(0,0,0),V(.030,-.006,0),V(.040,-.025,0),V(.041,-.064-bail.position.y,0)]);
   mesh(bail,new T.TubeGeometry(bow,24,.0065,8,false),enamel).userData.bail=true;
   pot.traverse(m=>{if(m.isMesh)m.name='Carafe'})
  }else if(id==='waitress'){
   const s=-1,prop=makeProps(stand,'serve').pot;
   // Suspend the carafe by its handle below the glove.
   prop.scale.setScalar(.74);prop.rotation.z=-1.99;prop.rotation.y=.06;
   prop.position.copy(grip(s)).add(V(.156,-.01,0).multiplyScalar(.74).applyQuaternion(prop.quaternion))
  }
  if(id==='physicist'){
   b.Spine.rotation.x-=.041;
   if(j===0)b.RightUpperArm.rotation.x+=model==='original'?.13:.065;
   const obj=makeProps(stand,'reel').item;
   if(j===2){
    if(model==='original'){
     b.Head.rotation.x=.35;obj.position.set(0,1.382,.344);obj.rotation.x=.59;
     for(const s of [-1,1])reach(s,.15*s,1.309,.328)
    }else{
     b.Head.rotation.x=.25;
     b.Spine.rotation.x-=.10;
     obj.position.set(.01,1.377,.372);obj.rotation.x=.57;
     for(const s of [-1,1])hold(a,s,V(.151*s,1.308,.350).multiplyScalar(k),1,-1.15,V(s*.27,-1,-.77))
    }
   }else{
    if(model!=='original'){
     obj.scale.setScalar(.69);obj.position.set(.158,1.18,.053);obj.rotation.y=1.28;
     hold(a,1,V(.186,1.049,.109).multiplyScalar(k),1,-1.06,V(.43,-.96,j===0?.29:-.51))
    }else{
    obj.scale.setScalar(.76);obj.position.set(.155,1.147,.039);obj.rotation.y=1.28;
    hold(a,1,V(.166,1.013,.061).multiplyScalar(k),1,-.82,V(.52,-.81,j===0?.05:-.69))
    }
   }
  }
  if(id==='driver'){
   const o=group(stand);o.position.copy(grip(-1));o.rotation.x=-.73;
   if(model!=='original'){
    o.position.x+=.004;o.rotation.z=-.04;
    if(j===1){o.rotation.x=-.32;o.rotation.z=-.045}
    o.position.y-=.012;o.scale.setScalar(.94);
    if(j===0){
     b.LeftLowerArm.rotation.x+=.09;
     o.position.copy(grip(1)).add(V(.015,-.021,0))
    }
   }
   mesh(o,new T.CylinderGeometry(.023,.022,.19),new T.MeshBasicMaterial({color:0x484842}),0,-.047,0);
   mesh(o,new T.CylinderGeometry(.026,.046,.055),new T.MeshBasicMaterial({color:0x656052}),0,-.148,0)
  }
  const propName={engineer:'Coffee',mother:'Bag',driver:'Lamp',physicist:'Reel'}[id];
  if(propName)stand.traverse(o=>{if(o.isMesh)o.name=propName})
 };
 updateLab(0,false);
 a.root.updateMatrixWorld(true);lab.props.updateMatrixWorld(true);
 return a
}
