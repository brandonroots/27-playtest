// Keep fitted meshes resident, with only the cast of this take in the scene.
const fittings=new Map();
let lab=null,panX=0,panY=0;
function frameCamera(view){
 view.zoom=+$('zoom').value/100;
 view.translateX(panX);view.translateY(panY)
}
function fit(id,unique=false){
 if(!unique&&fittings.has(id))return fittings.get(id);
 const original=id==='traveler';
 const a=original?{root,rig,height:1.82,helper}:buildCast(id);
 a.id=id;
 if(original){
  // The Traveler keeps his original open-front pattern for the station.
  // Reuse its actual rest rings in the seated solver for the new chair and cab poses.
  const geometry=garment.panel.geometry.clone();
  const bind=geometry.attributes.patternPosition.clone();
  geometry.setAttribute('position',bind);
  const skin=rig.skin(geometry,garment.panel.material,()=>({Hips:1}));
  skin.name='Seated wool';
  a.garments=[{mesh:skin,kind:'coat',columns:57,rows:11,closed:false}];
  // Station wool was cut waist-first, the newer dress patterns are hem-first.
  for(const attr of Object.values(geometry.attributes)){
   const row=57*attr.itemSize,copy=attr.array.slice();
   for(let i=0;i<11;i++)attr.array.set(copy.subarray(i*row,(i+1)*row),(10-i)*row)
  }
  geometry.index.array.reverse();
  a.space=lighting.chestSpace.value;a.seated=fitFabric(a);a.seated.panels[0].mesh.visible=false;
 }else{
  a.helper=new T.SkeletonHelper(a.rig.bones.Root);
  Object.assign(a.helper.material,{depthTest:false,transparent:true});a.helper.renderOrder=100;
  a.fabric=fitFabric(a);
  a.guides=group(a.root);a.fabric.debug(a.guides);
  a.space=new T.Matrix4();
  a.root.traverse(o=>{
   const m=o.material;
   if(m?.uniforms?.chestSpace)m.uniforms={...m.uniforms,chestSpace:{value:a.space}}
  })
 }
 if(!unique)fittings.set(id,a);
 return a
}
function clearLab(){
 if(!lab)return;
 for(const a of lab.actors){
  a.root.removeFromParent();a.helper.removeFromParent()
 }
 lab.props.removeFromParent();
 lab.props.traverse(o=>{
  if(!o.isSprite)o.geometry?.dispose();
  o.material?.dispose()
 });
 const traveler=fittings.get('traveler');
 if(traveler)traveler.seated.panels[0].mesh.visible=false;
 garment.panel.visible=true;
 scene.add(root,helper);lastPose=null;lab=null
}
function makeLab(id,key){
 const props=group(scene),a=fit(id),actors=[a];
 if(['together','attend'].includes(key))actors.push(fit(id==='mother'?'child':'mother'));
 if(key==='passCup')actors.push(fit(id==='engineer'?'driver':'engineer'));
 const car=key in vehicleClips;
 const seated=id==='traveler'&&(car||key==='sit');
 if(seated){
  garment.panel.visible=false;
  a.seated.panels[0].mesh.visible=true
 }
 const track=car?makeVehicle(props,a,key):makeAction(props,actors,key);
 for(const member of actors){
  scene.add(member.root,member.helper);
  member.root.visible=true;
  member.shadow=pool(props,0,0,1.48,.86,.85);
  member.soles=['LeftFoot','RightFoot'].map(k=>[member.rig.bones[k],pool(props,0,0,.32,.54,.95)])
 }
 return {id,key,actors,track,props,car,seated}
}
function updateLab(time,board){
 const {actors,track,key}=lab;
 let dt=board!==lab.board?Infinity:time-lab.last;
 if(dt<0&&dt+duration()<.18&&!lab.car)dt+=duration();
 const reset=!Number.isFinite(dt)||dt<0||dt>.18;
 const gait=['crossing','walk','brisk','serve','approach','bag','coffees','parcel','together'].includes(key);
 const n=reset?1:Math.max(1,Math.ceil(dt*90-1e-6));
 for(let i=n-1;i>=0;i--){
  const t=time-(i?dt*i/n:0);
  for(const a of actors){
   a.rig.reset();a.root.position.set(0,0,0);a.root.rotation.set(0,0,0)
  }
  track.sample(t<0?t+duration():t);
  if(board&&carriage[lab.id])standAtEase(actors[0],true);
  bag.visible=lab.id==='traveler'&&['lift','carry','rest','wait','hail'].includes(key);
  for(const a of actors){
   if(!board&&!lab.car)clearCuffs(a,key,t/duration());
   a.root.updateMatrixWorld(true);
   if(!reset&&dt<1e-6)continue;
   const step=reset?1/90:dt/n;
   if(a.id==='engineer'&&typeof followHair==='function')followHair(a,step,reset||board,i===0);
   if(a.fabric){
    const u=t/duration();
    const opening=key==='reach'?ease(u,.02,.16)*(1-ease(u,.85,.99)):0;
    a.fabric.step(step,reset,track.colliders||[],gait,opening)
   }
   else{
    if(lab.seated)a.seated.step(step,reset,track.colliders||[]);
    else if(reset)garment.reset();else garment.integrate(step,1);
    for(const s of sleeves)s.integrate(step,reset)
   }
  }
 }
 lab.last=time;lab.board=board;
 for(const a of actors){
  if(typeof poseDigits==="function")poseDigits(a,key,time/duration(),board);
  a.helper.visible=$('bones').checked;
  if(a.fabric){
   a.guides.visible=$('cloth').checked;
   a.fabric.render()
  }else{(lab.seated?a.seated:garment).render();for(const s of sleeves)s.render()}
  a.space.copy(a.rig.bones.Chest.matrixWorld).invert();
  a.shadow.position.copy(a.root.position).setY(.003);
  for(const [b,o] of a.soles){
   b.getWorldPosition(o.position);
   o.material.opacity=.94*(1-ease(o.position.y,.08,.2));
   o.position.y=.006
  }
 }
 track.cutaway?.($('cut').checked)
}
function studyShot(time,cam,orbit,model='original'){
 const id=$('person').value,board=cam===4,key=board?'rest':$('take').value;
 const legacy=id==='traveler'&&key!=='walk'&&!board&&key in takes&&(cam<=4||key==='story');
 // The frame bag is built once per take. Rebind it to the selected
 // hand socket even if the model changes halfway through a stride.
 const bagChanged=lab&&id==='mother'&&key==='bag'&&!!lab.actors[0].rig.study!==(model!=='original');
 if(lab&&(legacy||lab.id!==id||lab.key!==key||bagChanged))clearLab();
 if(typeof dressAtelier==='function')dressAtelier(fit(id),model,!board&&(key==='sit'||key in vehicleClips));
 if(legacy){shot(time,cam>5?3:cam,orbit);return}
 if(!lab){
  lab=makeLab(id,key);
  if(model==='body'&&id==='traveler'&&lab.seated)lab.actors[0].seated.panels[0].mesh.visible=false
 }
 const {actors:[a],track,car}=lab;
 if(typeof dressAtelier==='function'&&lab.actors.length>1&&lab.partnerMode!==model){
  dressAtelier(lab.actors[1],model);
  lab.partnerMode=model
 }
 root.visible=id==='traveler';helper.visible=false;
 cab.visible=paper.visible=shade.visible=train.visible=dust.visible=false;
 for(const o of [...breath,...floorMarks,...contacts.map(c=>c.shadow)])o.visible=false;
 updateLab(board?0:time,board);
 if(id!=='traveler')helper.visible=false;
 const crossingTake=key==='crossing';
 const stride=crossingTake||key==='walk'&&rhythms[id]?heelStride(a,'walk'):
  steps[id]&&a.rig.study?(['walk','brisk','bag','parcel','coffees'].includes(key)?heelStride(a,key):0)
  :id==='waitress'?(key==='approach'?0:heelStride(a,key)):{walk:1.15,brisk:1.27,bag:1.15,parcel:1.15,coffees:1.15}[key]*a.height/1.82;
 const distance=crossingTake?crossing(id,time).travel:time/duration();
 if(stride)floorMarks.forEach((mark,i)=>{
  mark.visible=true;mark.position.z=((i-5)*(crossingTake?3.38:1)-distance)*stride
 });
 const footwear=cam===10,hand=cam===11||cam===12,flat=hand||board||cam===2||cam>=6&&cam<=8||footwear;
 // In the close-up let the individual contact shadows carry the weight.
 for(const member of lab.actors)member.shadow.material.opacity=footwear?.32:.85;
 platform.visible=!flat&&!car&&!track.interior;
 scene.background=flat?profileBackdrop:new T.Color(car?0x444e4b:0x53605e);
 scene.fog=flat?null:fog;
 const l=$('light').selectedIndex;
 lighting.keyDir.value.set(...[[.66,1,-.87],[-.4,1,.4],[.52,-.14,1],[0,1,-1]][l]);
 lighting.fill.value=[.96,1.29,1,.54][l];lighting.edge.value=+$('rim').value/50*[1,.72,1.15,.15][l];
 lighting.warm.value.set(...(l===1||l===3?[.61,.79,1]:[1,.76,.47]));
 const aspect=camera.aspect/(board?4:1),h=a.height,base=a.root.position;
 if(flat){
  // Keep the floor steady through heel strike. Follow the ankle midpoint
  // only when the feet leave their normal mark at a chair or in the cab.
  const k=h/1.82,focus=V(base.x,h*.51,base.z);
  let r=Math.max(h*.57,(id==='child'?.34:.52)/aspect);
  if(footwear){
   const still=['rest','wait','cold','hail'].includes(key);
   r=k*Math.max(.22,(still?.36:.60)/aspect);
   focus.set(base.x,.13*k,base.z+(still?.03*k:0));
   if(car||['sit','sip','read'].includes(key)){
    const {LeftFoot,RightFoot}=a.rig.bones;
    LeftFoot.getWorldPosition(focus).lerp(RightFoot.getWorldPosition(V()),.5);
    focus.y+=.04*k
   }
  }
  if(hand){
   // The socket follows the palm even when the prop changes hands.
   // Keep the lens level during wrist rolls.
   a.rig.bones[cam===11?'LeftGrip':'RightGrip'].getWorldPosition(focus);
   r=k*Math.max(.204,.177/aspect);
   lighting.fill.value*=1.31
  }
  const w=r*aspect;
  const height=footwear||hand?.45:1,crop=board?.59:aspect*height;
  profileBackdrop.repeat.set(crop,height);profileBackdrop.offset.set((1-crop)/2,footwear?.12:hand?.27:0);
  Object.assign(elevation,{left:-w,right:w,top:r,bottom:-r});
  const side=cam===11?1:-1;
  // Start outside the near sleeve, or above the shared handhold.
  const shared=key==='together'&&side===(id==='mother'?1:-1);
  const angle=orbit+(hand?(shared?0:side*1.38):({2:Math.PI/2,7:Math.PI,8:.72,10:.78}[cam]||0));
  elevation.position.set(8*Math.sin(angle),footwear?1.6:hand?1.34:0,8*Math.cos(angle)).add(focus);
  elevation.lookAt(focus);frameCamera(elevation);elevation.updateProjectionMatrix();
  if(board){
   // Match the single warm pool on the left of the concept sheets.
   lighting.fill.value*=1.16;
   lighting.edge.value*=.8;
   scene.background=castBackdrop
  }
  // Turn the camera around the live rig for every panel.
  const angles=id==='traveler'?[Math.PI/2,0,.70,Math.PI]:[Math.PI/2,0,.73,Math.PI];
  renderStudy(elevation,board?angles:null);return
 }
 const portrait=cam===1,action=cam===9;
 const at=portrait?a.rig.bones.Head.getWorldPosition(V()).add(V(0,-h*.05,0)):base.clone().add(V(0,h*.51,0));
 const d=V(.38,.045,1).normalize().multiplyScalar(h*(portrait?.74:2.28));
 if(action&&track.eye){
  at.copy(track.at.isVector3?track.at:V(...track.at));
  d.copy(track.eye.isVector3?track.eye:V(...track.eye)).sub(at)
 }
 d.applyAxisAngle(V(0,1,0),orbit);
 camera.position.copy(at).add(d);camera.lookAt(at);camera.fov=31;
 frameCamera(camera);camera.updateProjectionMatrix();
 // Clear the bench only while reviewing footwork from behind it.
 const hideBench=(crossingTake||key==='walk')&&camera.position.x<-.82&&camera.position.z<.2;
 const wasVisible=bench.visible;
 if(hideBench)bench.visible=false;
 try{renderStudy(camera)}finally{bench.visible=wasVisible}
}
