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
   const step={child:.061,engineer:.042,reader:.034,guest:.022,driver:.036,nurse:.055}[id];
   b.LeftUpperLeg.rotation.x-=step;
   b.LeftLowerLeg.rotation.x+=step*1.85;b.LeftFoot.rotation.x-=step*.85;
   b.RightUpperLeg.rotation.x+=step;b.RightLowerLeg.rotation.x-=step*1.85;b.RightFoot.rotation.x+=step*.85
  }
  if(id==='child')b.Head.rotation.x+=.107;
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
   mother:[-.033,.081],present:[-.033,-.081],nurse:[-.033,-.081]
  };
  const correction=j===0?profile[id]:j===1&&id==='nurse'?[.066,.081]:
   j===3&&id==='physicist'?[-.066,-.081]:null;
  if(correction){
   b.Spine.rotation.x+=correction[0];b.Head.rotation.x+=correction[1]
  }
  if(id==='waitress'&&model!=='original'){
   b.RightUpperArm.rotation.z-=.0475;
   b.LeftUpperArm.rotation.z+=.0075;
   b.RightLowerArm.rotation.z+=.0095;
   if(j===0){
    b.Spine.rotation.x-=.009;b.Head.rotation.x+=.034;
    b.RightUpperLeg.rotation.x-=.0115;b.LeftUpperLeg.rotation.x+=.0085;
    b.RightUpperArm.rotation.x-=.040;
    b.LeftUpperArm.rotation.x-=.03;
    b.LeftLowerArm.rotation.x+=.048;
    b.RightLowerArm.rotation.x+=.04675
   }
   if(j<2)for(const side of ['Left','Right']){
    const s=side==='Left'?1:-1;
    b[side+'UpperLeg'].rotation.z+=j===1?-.019*s+.017:0;
    b[side+'LowerLeg'].rotation.z+=j===1?.021*s-.024:.04*s;
    // Keep the pump level despite the narrow fitting stance.
    const ankle=b[side+'Foot'];
    ankle.parent.updateWorldMatrix(true,false);
    ankle.quaternion.copy(ankle.parent.getWorldQuaternion(new T.Quaternion())).invert()
    if(j===1)ankle.rotateY(.095*s)
   }
  }
  a.root.updateMatrixWorld(true);
  if(id==='traveler')stageTravelerCase(j);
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
     b[side+'UpperArm'].rotation.z+=s*.071;
     b[side+'LowerArm'].rotation.z-=s*.048
    }
    if(j===0){
     const pitch=id==='socialite'?.042:.026;
     b[side+'UpperLeg'].rotation.x-=s*pitch;
     b[side+'Foot'].rotation.x+=s*pitch
    }
    b[side+'UpperLeg'].rotation.z-=s*.028;
    b[side+'LowerLeg'].rotation.z+=s*.029;
    b[side+'Foot'].rotation.z-=s*.001
   }
  }
  const grip=s=>socket(a,s).divideScalar(k);
  const reach=(s,x,y,z)=>hold(a,s,V(x,y,z).multiplyScalar(k));
  if(id==='engineer'){
   const {cups}=makeProps(stand,'coffees');
   reach(-1,-.105,1.185,.176);
   for(const s of [-1,1])cups[s].position.set(-.048+s*.068,1.206,.229)
  }
  if(id==='present'){
   const {parcel}=makeProps(stand,'parcel');
   parcel.position.set(.022,j===0?1.27:1.215,.243);parcel.rotation.set(j===0?-.242:-.06,0,j===0?0:.19);
   for(const s of [-1,1])hold(a,s,V(s*.302,-.14,0).applyQuaternion(parcel.quaternion).add(parcel.position).multiplyScalar(k))
  }
  if(id==='mother'||id==='nurse'){
   const s=1;
   b[s>0?'LeftUpperArm':'RightUpperArm'].rotation.x-=id==='nurse'?-.115:.022;
   if(id==='mother'){
    b.RightUpperArm.rotation.x-=j===0?.25:.235;
    b.RightLowerArm.rotation.x-=.112;
    b.RightLowerArm.rotation.z-=.151;
    b.LeftUpperArm.rotation.z+=.034
   }
   const prop=makeProps(stand,'bag').bag;
   prop.position.copy(grip(s));prop.rotation.y=id==='mother'?.45:.55;prop.scale.setScalar(.87)
  }
  if(id==='waitress'&&model!=='original'){
   const pot=group(stand);
   pot.position.copy(grip(-1));
   pot.position.y-=.0155;
   pot.rotation.z=-.025;
   pot.scale.set(1.24,1.061,1.03625);
   const enamel=new T.MeshBasicMaterial({color:0x302e26});
   const rim=new T.MeshBasicMaterial({color:0x544b38});
   const bowl=[0,-.182,.054,-.182,.067,-.176,.077,-.16,.082,-.137,.080,-.114,.073,-.095,.059,-.077,.056,-.064,.052,-.057,0,-.057];
   const profile=[];
   for(let k=0;k<bowl.length;k+=2)profile.push(new T.Vector2(bowl[k],bowl[k+1]));
   mesh(pot,new T.LatheGeometry(profile.slice(0,5),36),enamel);
   mesh(pot,new T.CylinderGeometry(.057,.058,.012,32),rim,0,-.063,0);
   // Catch the window light along the curved glass and the coffee level.
   const glass=new T.MeshBasicMaterial({color:0x33322b});
   mesh(pot,new T.LatheGeometry(profile.slice(4),36),glass);
   mesh(pot,new T.CylinderGeometry(.082,.082,.002,32),glass,0,-.136,0);
   const glint=new T.MeshBasicMaterial({color:0x5b5749,side:T.DoubleSide});
   for(const start of [-.57,1.02])mesh(pot,new T.LatheGeometry(profile.slice(4,8),4,start,.10),glint).scale.setScalar(1.012);
   for(const s of [-1,1])box(pot,s*.041,-.031,0,.01,.07,.012,enamel);
   box(pot,0,0,0,.091,.013,.013,enamel)
  }else if(id==='waitress'){
   const s=-1,prop=makeProps(stand,'serve').pot;
   // Suspend the carafe by its handle below the glove.
   prop.scale.setScalar(.74);prop.rotation.z=-1.99;prop.rotation.y=.06;
   prop.position.copy(grip(s)).add(V(.142,-.01,0).multiplyScalar(.74).applyQuaternion(prop.quaternion))
  }
  if(id==='physicist'){
   b.Spine.rotation.x-=.041;
   if(j===0)b.RightUpperArm.rotation.x+=.13;
   const obj=makeProps(stand,'reel').item;
   if(j===2){
    b.Head.rotation.x=.35;obj.position.set(0,1.382,.344);obj.rotation.x=.59;
    for(const s of [-1,1])reach(s,.15*s,1.309,.328)
   }else{
    obj.scale.setScalar(.76);obj.position.set(.155,1.147,.039);obj.rotation.y=1.28;
    hold(a,1,V(.166,1.013,.061).multiplyScalar(k),1,-.82,V(.52,-.81,j===0?.05:-.69))
   }
  }
  if(id==='driver'){
   const o=group(stand);o.position.copy(grip(-1));o.rotation.x=-.73;
   mesh(o,new T.CylinderGeometry(.023,.022,.19),new T.MeshBasicMaterial({color:0x484842}),0,-.047,0);
   mesh(o,new T.CylinderGeometry(.026,.046,.055),new T.MeshBasicMaterial({color:0x656052}),0,-.148,0)
  }
 };
 updateLab(0,false);
 a.root.updateMatrixWorld(true);lab.props.updateMatrixWorld(true);
 return a
}
