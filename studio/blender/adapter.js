// Blender's evaluated vertices use the actor's existing rest skeleton.
// The static script format keeps the studio usable from a file URL.
function bindAtelier(a,[name,layer,color,finish,count,paint,data]){
 const raw=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
 const g=new T.BufferGeometry(),v=new DataView(raw.buffer);
 const gloss=new Float32Array(count).fill(finish);
 const pos=new Float32Array(count*3),dye=pos.slice(),weights=new Float32Array(count*4),indices=new Uint16Array(count*4);
 for(let i=0;i<count;i++){
  const j=i*14;
  for(let k=0;k<3;k++)pos[i*3+k]=v.getInt16(j+k*2,true)/10000;
  for(let k=0;k<4;k++){
   indices[i*4+k]=raw[j+6+k];weights[i*4+k]=raw[j+10+k]/255
  }
  if(paint){
   const at=count*14+i*4;
   for(let k=0;k<3;k++)dye[3*i+k]=raw[at+k]/255;
   gloss[i]=raw[at+3]/255
  }else dye.set(color,i*3)
 }
 g.setAttribute('position',new T.BufferAttribute(pos,3));
 g.setAttribute('dye',new T.BufferAttribute(dye,3));
 g.setAttribute('finish',new T.BufferAttribute(gloss,1));
 g.setAttribute('skinIndex',new T.BufferAttribute(indices,4));
 g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
 g.setIndex(new T.BufferAttribute(new Uint16Array(raw.buffer,count*(paint?18:14)),1));
 g.computeVertexNormals();
 const m=tailoring();
 m.uniforms={...lighting,chestSpace:{value:a.space}};
 m.defines.TRAVELER=1;
 if(/^(Shoe|Heel|Court shoe|Stacked heel|Laces)(\.|$)/.test(name))m.defines.PATENT_LEATHER=1;
 if(studyCuts[a.id]||name==='Greatcoat'||name.includes('Linen'))m.side=T.DoubleSide;
 const mesh=new T.SkinnedMesh(g,m);
 mesh.name=name.replace(/\.\d+$/,'');mesh.userData.layer=layer;mesh.frustumCulled=false;
 a.root.add(mesh);mesh.bind(a.rig.skeleton,new T.Matrix4());
 return mesh
}
function dressAtelier(a,mode,seated=false){
 if(!a.motionSource&&a.id!=='traveler'&&rig.study)fitStudyRig(fit('traveler'),false);
 if(!atelierMeshes[a.id])return;
 fitStudyRig(a,mode!=='original');
 if(!a.wardrobe){
  const original=a.root.children.filter(o=>o.isSkinnedMesh&&o.visible);
  const cloth=a.id==='traveler'?[garment.panel,...a.root.children.filter(o=>o.name.endsWith('sleeve wool')),a.seated.panels[0].mesh]:a.fabric.panels.filter(p=>a.id!=='reader'||p.kind!=='coat').map(p=>p.mesh);
  const studyCloth=a.fabric?.waist?[...cloth,a.fabric.waist]:cloth;
  a.wardrobe={original,cloth,studyCloth}
 }
 const w=a.wardrobe;
 if(mode!=='original'&&!w.pieces){
  w.pieces=atelierMeshes[a.id].map(part=>bindAtelier(a,part));
  w.clay=tailoring();w.clay.side=T.DoubleSide;w.clay.uniforms={...lighting,chestSpace:{value:a.space}};
  w.clay.vertexShader=w.clay.vertexShader.replace('c=dye;gloss=finish','c=vec3(.42,.397,.344);gloss=.09');
  for(const o of [...w.pieces,...w.studyCloth])o.userData.fabricMaterial=o.material;
  for(const o of w.studyCloth){
   const wool=tailoring();
   wool.uniforms={...lighting,chestSpace:{value:a.space}};
   wool.defines.TRAVELER=1;wool.defines.SIMULATED_WOOL=1;wool.side=T.DoubleSide;
   if(a.id==='waitress'){
    wool.vertexShader=wool.vertexShader.replace('c=dye;',o.name.includes('apron')?'c=vec3(.323,.307,.263);':'c=vec3(.19,.18,.16);')
   }
   o.userData.study=wool
  }
 }
 const body=mode==='body';
 for(const o of w.original)o.visible=mode==='original';
 for(const o of w.pieces||[]){
  const layer=o.userData.layer;
  // Evening shoes carry a second, posed stocking surface. Only the
  // foundation leg belongs in the body study for these cast members.
  const covered=layer==='Dress'||layer==='Hair'||(studyCuts[a.id]&&layer==='Stocking');
  o.visible=mode!=='original'&&(body?!covered:layer!=='Form');
  o.material=body||mode==='clay'?w.clay:o.userData.fabricMaterial
 }
 for(const o of w.studyCloth){
  o.visible=!body&&(o!==a.fabric?.waist||mode!=='original')&&(a.id!=='traveler'||(o===garment.panel?!seated:o===a.seated.panels[0].mesh?seated:true));
  if(w.clay)o.material=mode==='clay'?w.clay:mode==='original'?o.userData.fabricMaterial:o.userData.study
 }
}

// Bend the individual Blender digits in bind space. The hand bone still
// owns the wrist and prop socket. Sampling from rest makes scrubs reversible.
function poseDigits(a,key,u,board){
 const w=a.wardrobe;
 if(!w?.pieces)return;
 if(!w.digits){
  w.digits=[];w.thumbs=[];
  for(const m of w.pieces){
   if(m.name!=='Finger'&&m.name!=='Thumb')continue;
   const g=m.geometry,p=g.attributes.position;
   g.computeBoundingBox();
   const {min,max}=g.boundingBox,side=Math.sign(max.x+min.x);
   if(m.name==='Thumb'){
    w.thumbs.push({m,p,side,rest:p.array.slice(),base:max.y,length:max.y-min.y,last:20});
    continue
   }
   const span=max.y-min.y;
   const pivots=[.1,.46,.74].map(t=>{
    const y=max.y-span*t;
    let x=0,n=0;
    for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-y)<span*.09){x+=p.getX(i);n++}
    return {x:n?x/n:(min.x+max.x)/2,y}
   });
   w.digits.push({m,p,rest:p.array.slice(),side,span,pivots,z:min.z+max.z,last:0})
  }
  // Blender object suffixes can change on re-export. Rank by anatomy.
  for(const side of [-1,1]){
   w.digits.filter(d=>d.side===side).sort((a,b)=>a.z-b.z).forEach((d,i)=>d.rank=i)
  }
 }
 if(!w.digits.length)return; // The Child wears mittens.
 const reach=ease(u,.10,.34)*(1-ease(u,.66,.92));
 const grip=side=>{
  if(key==='rest'&&lab?.fittingGrip?.side===side)return lab.fittingGrip.curl;
  if(board||key==='rest')return 0;
  if(key==='parcel'||key==='adjust')return .38;
  if(key==='coffees'||key==='offer'||(key==='sip'&&side>0))return 1;
  if(key==='steer'||key==='ignition'||key==='glovebox')return 1.15;
  if(key==='battery'||key==='batteryInstall')return side>0?1.27*(ease(u,.08,.25)-ease(u,.81,.99)):0;
  if((key==='enter'||key==='exit')&&a.id==='engineer')return .59;
  if(key==='passCup'){
   if(a.id==='engineer')return side>0?.75:.75*(1-ease(u,.55,.64));
   if(side<0)return .75*ease(u,.36,.49)
  }
  if(key==='reel'||key==='read')return 1.05;
  if(key==='sip')return -.24;
  if(key==='sit')return -.24*reach;
  if(side<0){
   if(key==='pour'||key==='serve')return 1.94;
   if(key==='search')return 1.48;
   if((key==='enter'||key==='exit')&&lab?.track.caseCarry)return 1.75
  }else{
   if(key==='bag'||key==='carry'||key==='lift'||key==='story'){
    const t=key==='bag'?0:u*takes[key];
    const amount=key==='lift'?ease(t,1.66,1.95)-ease(t,5.02,5.32):key==='story'?ease(t,12.05,12.38):1;
    return (key==='bag'?2.74:2.56)*amount
   }
   if(key==='toast')return a.id==='guest'?2.77:1.72;
   if(key==='reach'||key==='signal')return -.24*reach
  }
  return 0
 };
 const k=a.height/1.82;
 for(const d of w.thumbs){
  const {m,p,side,rest,base,length}=d;
  const amount=grip(side);
  if(!m.visible)continue;
  // Oppose the fingers from the other side of the handle. Keep the
  // thumb saddle fixed inside the moving palm.
  const wide=key==='coffees'||key==='offer'||key==='passCup'||key==='sip'&&side>0||key==='search'&&side<0;
  const turn=Math.min(1,Math.abs(amount)/.7);
  // The thumb rests on the near wall of a mug, across a stem or
  // under a handle. Its opposition is independent of finger flexion.
  const opposition=wide?(key==='search'?.18:key==='sip'?-.06:.39):1;
  const loose=board||key==='rest'?0:1-turn;
  if(d.last===amount&&d.opposition===opposition&&d.loose===loose&&d.wide===wide)continue;
  Object.assign(d,{last:amount,opposition,loose,wide});
  for(let i=0;i<p.count;i++){
   const pad=ease((base-rest[3*i+1])/length,.14,1)*k;
   const t=pad*turn*opposition;
   const tuck=pad*pad*loose;
   p.setXYZ(i,rest[3*i]-side*(.006*tuck)-side*t*(wide?.042:amount<0?-.014:.016),
    rest[3*i+1]+t*(wide?.025:amount<0?.009:-.013),rest[3*i+2]-.011*tuck-t*(wide?.015:.022))
  }
  p.needsUpdate=true;m.geometry.computeVertexNormals()
 }
 for(const d of w.digits){
  const {m,p,rest,side,rank,span,pivots}=d;
  if(!m.visible)continue;
  let curl=grip(side);
  // Let the little and ring fingers close first in an unloaded hand.
  // A brief lag at toe-off keeps the fingers from swinging as one fan.
  const relaxed=[.62,.45,.32,.16][rank];
  if(!board&&key!=='rest'){
   const blend=Math.min(1,Math.abs(curl)/(curl<0?.24:1));
   const load=curl;
   curl+=relaxed*(1-blend);
   if(key==='coffees'||key==='offer'||key==='passCup')
    curl=relaxed+([1.14,.94,1.22,1.53][rank]-relaxed)*Math.min(1,load/.69);
   if(key==='sip'&&side>0)curl=[.95,1.11,1.27,1.36][rank];
   if((key==='pour'||key==='serve')&&side<0)curl=[1.76,1.68,1.93,2.08][rank];
   if(key==='parcel'||key==='adjust')curl=.38;
  }
  if(key==='walk'||key==='brisk')curl=relaxed+.084*side*Math.sin(2*Math.PI*u-.16*rank);
  if(side>0&&(key==='point'||key==='tape'))curl=relaxed+(rank===3?-.48:1.12)*reach;
  const angle=board?0:curl*(1.07-.045*rank);
  if(d.last===angle)continue;
  d.last=angle;
  p.array.set(rest);
  // Fold tip to base so each joint carries all its children.
  if(angle)for(let j=2;j>=0;j--){
   const {x,y}=pivots[j];
   const theta=-side*angle*(j===0?.23:j===1?.51:.26);
   for(let i=0;i<p.count;i++){
    const r=theta*ease(y-rest[i*3+1],-.095*span,.095*span);
    if(!r)continue;
    const dx=p.getX(i)-x,dy=p.getY(i)-y,c=Math.cos(r),s=Math.sin(r);
    p.setXY(i,x+c*dx-s*dy,y+s*dx+c*dy)
   }
  }
  p.needsUpdate=true;m.geometry.computeVertexNormals()
 }
}

// The trilby and the roots ride the skull. Only the combed ends lag
// behind a turn, with a shorter, stiffer response in front of the ears.
// Measure in head space so orbiting the camera cannot stir the hair.
function followHair(a,dt,reset,render){
 const w=a.wardrobe;
 if(!a.rig.study||!w?.pieces)return;
 if(!w.hair){
  const locks=[];
  for(const m of w.pieces){
   if(m.name!=='Nape lock'&&m.name!=='Underbrim lock')continue;
   const g=m.geometry,p=g.attributes.position;
   g.computeBoundingBox();
   const {min,max}=g.boundingBox,h=max.y-min.y;
   const free=Float32Array.from({length:p.count},(_,i)=>ease(max.y-p.getY(i),h*.28,h));
   const temple=m.name==='Underbrim lock';
   locks.push({g,p,rest:p.array.slice(),free,side:Math.sign(min.x+max.x),
    length:h/.125,frequency:temple?36:24,lag:V(),speed:V()})
  }
  w.hair={locks,previous:new T.Quaternion(),current:new T.Quaternion(),spin:new T.Quaternion(),height:0,target:V()}
 }
 const {locks,previous,current,spin,target}=w.hair;
 a.rig.bones.Head.getWorldQuaternion(current);
 spin.copy(previous).invert().multiply(current);
 previous.copy(current);
 const height=a.rig.bones.Head.matrixWorld.elements[13];
 const bounce=reset?0:T.MathUtils.clamp((height-w.hair.height)/dt,-.28,.28);
 w.hair.height=height;
 for(const {g,p,rest,free,side,length,frequency,lag,speed} of locks){
  if(reset){
   lag.set(0,0,0);speed.set(0,0,0)
  }else{
   // Tangential lag from yaw, pitch and roll, with a hard bound on
   // abrupt take changes. Integrate a damped spring at the cloth rate.
   target.set(.007*spin.y-.004*spin.z,0,.005*spin.x+.0035*side*spin.y)
    .multiplyScalar((spin.w<0?-2:2)/dt);
   // On the downstroke the tips lift and spread slightly.
   target.y=-.011*bounce;
   target.z+=.007*bounce;
   target.x-=.003*side*bounce;
   target.clampLength(0,.006).multiplyScalar(length);
   const k=frequency*dt;
   speed.addScaledVector(target.sub(lag),k*frequency).multiplyScalar(1/(1+1.48*k+k*k));
   lag.addScaledVector(speed,dt);
  }
  if(!render)continue;
  for(let i=0;i<p.count;i++){
   p.setXYZ(i,rest[3*i]+free[i]*lag.x,rest[3*i+1]+free[i]*lag.y,rest[3*i+2]+free[i]*lag.z)
  }
  p.needsUpdate=true;g.computeVertexNormals()
 }
}
