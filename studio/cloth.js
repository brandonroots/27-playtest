// Open-front wool panel. Retain the bodice down to the first ring below
// the last button. Both free edges start at the same point on that ring.
function makeCoat(){
 const bodice=overcoat.geometry,waist=11*56;
 const indices=[];
 for(let i=0;i<bodice.index.count;i+=3){
  const [a,b,c]=bodice.index.array.subarray(i,i+3);
  if(Math.min(a,b,c)>=waist)indices.push(a,b,c)
 }
 bodice.setIndex(indices);
 const width=29,rows=11,points=[],rest=[],edges=[],faces=[],dye=[];
 const top=Array.from({length:57},(_,j)=>V().fromBufferAttribute(bodice.attributes.position,waist+(14+j)%56));

 function link(i,j,compliance){
  edges.push({i,j,length:rest[i].distanceTo(rest[j]),compliance,lambda:0})
 }
 for(let r=0;r<rows;r++)for(let j=0;j<width;j++){
  const u=r/(rows-1),i=points.length;
  const p=top[2*j].clone();
  p.y-=.467*u;
  p.x*=1+.125*u;p.z*=1+(p.z<0?.20:.18)*u;
  rest.push(p);points.push(p.clone());
  if(j)link(i,i-1,1e-6);
  if(r){
   if(j)link(i,i-width-1,4e-5);
   if(j<width-1)link(i,i-width+1,4e-5);
   if(r>1)link(i,i-2*width,.00012);
   if(j>1)link(i,i-2,.00017);
   link(i,i-width,5e-7)
  }
  for(let k=0;k<(j===width-1?1:2);k++){
   const idx=r*57+2*j+k;
   const border=j===0&&!k||j===width-1||r===rows-1;
   const tint=border?.76:1;
   // Carry the bodice's baked side shading across the moving seam.
   const color=waist+(14+2*j+k)%56;
   for(let c=0;c<3;c++)dye.push(bodice.attributes.dye.array[3*color+c]*tint);
   if(r&&idx%57)faces.push(idx-1,idx-58,idx-57,idx-1,idx-57,idx)
  }
 }
 const g=new T.BufferGeometry();
 g.setIndex(faces);
 const position=new T.Float32BufferAttribute(new Float32Array(dye.length),3);
 g.setAttribute('position',position);g.setAttribute('dye',new T.Float32BufferAttribute(dye,3));
 g.setAttribute('finish',new T.Float32BufferAttribute(new Float32Array(position.count).fill(.04),1));
 const mat=tailoring();mat.side=T.DoubleSide;
 mat.defines.SIMULATED_WOOL=1;mat.defines.TRAVELER=1;
 const pattern=position.clone();
 for(let i=0;i<rest.length;i++){
  const j=i%width,k=2*i-Math.floor(i/width),a=rest[i];
  pattern.setXYZ(k,a.x,a.y,a.z);
  if(j<width-1){
   const b=rest[i+1];
   pattern.setXYZ(k+1,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2)
  }
 }
 g.setAttribute('patternPosition',pattern);
 const panel=mesh(B.Hips,g,mat,0,-.91,0);
 panel.frustumCulled=false;panel.name='Open coat';
 const delta=V(),offset=V();
 const velocity=points.map(()=>V()),previous=points.map(()=>V());
 const contacts=new Float32Array(points.length);
 const oldFrame=new T.Matrix4(),frame=new T.Matrix4(),relative=new T.Matrix4();
 const axes=['Right','Left'].map(side=>[B[side+'UpperLeg'],B[side+'LowerLeg'],B[side+'Foot']]);
 const joints=axes.flat().map(()=>V());
 const capsules=[];
 for(const base of [0,3]){
  for(const [start,radius] of [[base,.112],[base+1,.128]]){
   capsules.push({start,radius,a:joints[start],axis:V(),inv:0})
  }
 }
 // The top of the trouser leg blends into the pelvis during a squat.
 const seat=[-1,1].map(s=>({a:V(s*.075,.89,-.014),axis:V(0,-.093,0),inv:1/.093**2,radius:.095}));
 // XPBD distance constraints with unit particle mass. The two-hop links
 // resist bending. Multipliers live for one substep, velocities persist.
 function project(edge,invDt2){
  const {i,j,length,compliance}=edge;
  const a=points[i],b=points[j];
  delta.subVectors(a,b);
  const d=delta.length();
  if(d<1e-8)return;
  const alpha=compliance*invDt2;
  const correction=(length-d-alpha*edge.lambda)/((j<width?1:2)+alpha);
  edge.lambda+=correction;
  a.addScaledVector(delta,correction/d);
  if(j>=width)b.addScaledVector(delta,-correction/d)
 }
 function collide(p,c){
  offset.subVectors(p,c.a);
  const t=offset.dot(c.axis)*c.inv;
  offset.addScaledVector(c.axis,-Math.max(0,Math.min(1,t)));
  const d=offset.lengthSq();
  if(d>=c.radius*c.radius||d<1e-12)return false;
  p.addScaledVector(offset,c.radius/Math.sqrt(d)-1);
  return true
 }
 function integrate(dt,initial){
  root.updateMatrixWorld(true);
  // Simulate in moving pelvis coordinates, excluding constant root travel.
  frame.copy(B.Hips.matrix).multiply(new T.Matrix4().makeTranslation(0,-rig.rest.Hips.y,0));
  relative.copy(frame).invert().multiply(oldFrame);
  const inv=panel.matrixWorld.clone().invert();
  const gravity=V(0,-1,0).transformDirection(inv).multiplyScalar(9.81*dt*dt);
  for(let j=0;j<6;j++){
   const bone=axes[j<3?0:1][j%3];
   const point=joints[j].setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inv);
   if(initial<1)point.lerp(rig.rest[bone.name],1-initial)
  }
  for(const c of seat)c.a.y=rig.rest.Hips.y-.02;
  for(const c of capsules){
   c.axis.subVectors(joints[c.start+1],c.a);
   c.inv=1/c.axis.lengthSq()
  }
  const rot=new T.Matrix3().setFromMatrix4(relative);
  const damping=Math.exp(-dt*(rig.study?7.6:6));
  contacts.fill(0);
  for(let i=width;i<points.length;i++){
   const p=points[i],v=velocity[i];
   if(initial===1){
    p.applyMatrix4(relative);v.applyMatrix3(rot)
   }
   previous[i].copy(p);
   p.addScaledVector(v,dt*damping).add(gravity);
   // Weak shape memory of heavy wool, strongest near the waist.
   p.lerp(rest[i],dt*dt*(50+75*(1-i/points.length)))
  }
  oldFrame.copy(frame);
  for(const e of edges)e.lambda=0;
  const invDt2=1/(dt*dt);
  const limit=.0476+(rig.rest.Hips.y-.91)/10;
  for(let pass=0;pass<9;pass++){
   for(let k=width-1;k<edges.length;k++)project(edges[pass%2?edges.length+width-2-k:k],invDt2);
   for(let i=width;i<points.length;i++){
    const p=points[i],j=i%width;
    // Smooth only the excess curvature of the wool between contacts,
    // leaving the open edges and the original cross section untouched.
    if(rig.study&&j>0&&j<width-1&&(pass===2||pass===5)){
     delta.addVectors(points[i-1],points[i+1]).sub(rest[i-1]).sub(rest[i+1])
          .multiplyScalar(.5).add(rest[i]).sub(p);
     p.addScaledVector(delta.clampLength(0,.014),.32)
    }
    for(const c of capsules)if(collide(p,c))contacts[i]=1;
    if(i<width*5)for(const c of seat)if(collide(p,c))contacts[i]=1;
    if(j===0)p.x=Math.min(.008,p.x);
    if(j===width-1)p.x=Math.max(-.008,p.x);
    const above=points[i-width];
    p.y=Math.min(p.y,above.y-.006);
    delta.subVectors(p,above);
    if(delta.lengthSq()>limit**2)p.copy(above).addScaledVector(delta,limit/delta.length())
   }
  }
  // Solve paired edges after the knee contacts. They are free to
  // travel together across the fly without inflating the whole front.
  if(rig.study)for(let i=width;i<points.length;i+=width){
   const left=points[i],right=points[i+width-1];
   const gap=.003*ease(i/width,0,2);
   const move=.5*(gap-right.x+left.x);
   if(move>0){
    left.x-=move;right.x+=move;
    contacts[i]=contacts[i+width-1]=1
   }
  }
  for(let i=width;i<points.length;i++){
   const v=velocity[i].subVectors(points[i],previous[i]).multiplyScalar(1/dt);
   if(contacts[i])v.multiplyScalar(.78);
   v.clampLength(0,3.4)
  }
 }
 function reset(){
  for(let i=width;i<points.length;i++){
   points[i].copy(rest[i]);velocity[i].set(0,0,0)
  }
  // Start outside both legs even when seeking straight to a crouch.
  for(let i=0;i<=10;i++)integrate(1/90,i/10);
  for(const v of velocity)v.set(0,0,0)
 }
 function render(){
  for(let i=0;i<points.length;i++){
   const j=i%width,idx=2*i-Math.floor(i/width),p=points[i];
   position.setXYZ(idx,p.x,p.y,p.z);
   if(j<width-1){
    const v=i<width?top[2*j+1]:delta.copy(p).lerp(points[i+1],.5);
    position.setXYZ(idx+1,v.x,v.y,v.z)
   }
  }
  position.needsUpdate=true;g.computeVertexNormals();
  const normal=g.attributes.normal;
  for(let j=0;j<57;j++){
   normal.copyAt(j,bodice.attributes.normal,waist+(14+j)%56)
  }
 }
 const stockWidth=rest.map(p=>p.x),stockDepth=rest.map(p=>p.z),stock=rest.map(p=>p.y),seam=top.map(p=>p.y);
 function refit(rise){
  panel.position.y=-rig.rest.Hips.y;
  top.forEach((p,i)=>p.y=seam[i]+rise);
  rest.forEach((p,i)=>{
   const row=Math.floor(i/width),idx=2*i-row;
   p.y=stock[i]+rise*(1-row/(rows-1));
   // Reshape the front fall below the last button. Keep the back
   // pleat deep enough to clear the calf on the return step.
   p.z=stockDepth[i]-(rise?0.005:0)*ease(stockDepth[i],.03,.17)*ease(row,0,8);
   p.x=stockWidth[i]*(rise?1-.014*ease(row,0,7):1);
   if(rise)p.z-=.009*ease(p.z,.024,.141)*Math.sin(Math.PI*row/(rows-1))**2;
   pattern.setX(idx,p.x);
   if(i%width)pattern.setX(idx-1,(p.x+rest[i-1].x)*.5);
   points[i].copy(p);
   pattern.setZ(idx,p.z);
   if(i%width)pattern.setZ(idx-1,(p.z+rest[i-1].z)*.5);
   pattern.setY(idx,p.y);
   if(i%width<width-1)pattern.setY(idx+1,(p.y+stock[i+1]+rise*(1-row/(rows-1)))/2)
  });
  pattern.needsUpdate=true;
  for(const e of edges)e.length=rest[e.i].distanceTo(rest[e.j])
 }
 return {points,edges,width,integrate,reset,render,panel,velocity,refit}
}
const garment=makeCoat();
// Skinning shortens the inside of a bent tube until consecutive rings
// overtake one another. Resolve the crease on the full-resolution cloth,
// after transferring XPBD offsets. Move along the elbow bisector only,
// preserving the cross section, wrist attachment and outer elbow.
function sleeveCrease(skeleton,bind,pos,columns,rows,scale){
 const side=bind.getX(0)>0?'Left':'Right',b=skeleton.bones;
 const joint=b[side+'LowerArm'],upper=b[side+'UpperArm'],wrist=b[side+'Hand'];
 const along=V(),forearm=V(),normal=V(),p=V();
 const depth=new Float32Array(rows);
 const rest=skeleton.rest[side+'LowerArm'];
 // Solve each meridian as an ordered sequence with minimum spacing.
 // Pool adjacent violations so the compression is shared on both sides.
 const ends=new Int32Array(rows),mean=new Float32Array(rows);
 function order(start,end,axis,spacing,mix,crease=0){
  // With a tightly folded elbow the inner edge of one column can
  // also pass its neighbour. Bring the innermost rings towards a
  // shared plane before ordering each column along the grain.
  if(crease)for(let i=start;i<=end;i++){
   const amount=crease*ease(i,start,start+3)*(1-ease(i,end-3,end));
   if(!amount)continue;
   let centre=0;
   for(let j=0;j<columns;j++)centre+=p.fromBufferAttribute(pos,i*columns+j).dot(axis)/columns;
   for(let j=0;j<columns;j++){
    const v=i*columns+j;
    p.fromBufferAttribute(pos,v);
    p.addScaledVector(axis,amount*(centre-p.dot(axis)));
    pos.setXYZ(v,p.x,p.y,p.z)
   }
  }
  for(let j=0;j<columns;j++){
   let n=0;
   for(let i=start;i<=end;i++){
    const v=i*columns+j;
    depth[i]=p.fromBufferAttribute(pos,v).dot(axis)-spacing*i;
    let x=depth[i],count=1;
    while(n&&mean[n-1]>x){
     const len=ends[n-1]-(n>1?ends[n-2]:start-1);
     x=(x*count+mean[--n]*len)/(count+len);count+=len
    }
    mean[n]=x;ends[n++]=i
   }
   if(n===end-start+1)continue;
   for(let i=start,k=0;i<=end;i++){
    const v=i*columns+j;
    const shift=mean[k]-depth[i];
    if(ends[k]===i)k++;
    p.fromBufferAttribute(pos,v).addScaledVector(axis,mix*shift);
    pos.setXYZ(v,p.x,p.y,p.z)
   }
  }
 }
 return ()=>{
  // Bone positions expressed in the actor's local space, even in the cab.
  along.copy(joint.position).normalize().applyQuaternion(upper.quaternion);
  forearm.copy(wrist.position).normalize().applyQuaternion(joint.quaternion).applyQuaternion(upper.quaternion);
  const bend=1-along.dot(forearm);
  const twist=1-joint.quaternion.w**2;
  if(bend<.12&&twist<.36&&rows!==37)return;
  normal.addVectors(along,forearm).negate().normalize();
  for(let bone=upper.parent;bone&&bone!==b.Root.parent;bone=bone.parent)normal.applyQuaternion(bone.quaternion);
  if(bend>.12||twist>.36){
   let lo=1,hi=rows-2;
   while(lo<hi&&bind.getY(lo*columns)<rest.y-.20*scale)lo++;
   while(hi>lo&&bind.getY(hi*columns)>rest.y+.19*scale)hi--;
   const elbow=Math.max(ease(bend,.88,1.42),ease(twist,.36,.67));
   if(rows===37)order(lo,hi,normal,.003,ease(bend,.22,.52),elbow);
   else{
    order(lo,hi,normal,scale*.009,ease(bend,.12,.21));
    order(0,rows-1,normal,scale*.009,elbow,elbow)
   }
  }
  if(rows!==37&&bend>1.51){
   // Keep the gathered shoulder cap ordered when the elbow folds
   // nearly double and the wrist comes up alongside the chest.
   along.negate();
   for(let bone=upper.parent;bone&&bone!==b.Root.parent;bone=bone.parent)along.applyQuaternion(bone.quaternion);
   order(rows-5,rows-1,along,.004*scale,ease(bend,1.51,1.69))
  }
  if(rows===37){
   // A raised shoulder can also roll the Traveler's inset cap back
   // through the upper sleeve. Finish the cap along the upper arm.
   const lift=ease(1-upper.quaternion.w**2,.10,.48);
   if(lift){
    along.negate();
    for(let bone=upper.parent;bone&&bone!==b.Root.parent;bone=bone.parent)along.applyQuaternion(bone.quaternion);
    order(22,36,along,.005,ease(lift,0,.36),lift)
   }
  }
 }
}

// The sleeve is cut as 37 rings of 36 vertices, followed by the glove.
// Keep the glove skinned. Solve a coarser tube around the animated arm,
// then transfer only its displacement to the original tailored surface.
function makeSleeve(skin){
 const source=skin.geometry,count=37*36,indices=source.index.array;
 const g=new T.BufferGeometry();
 for(const key of ['position','dye','finish']){
  const a=source.attributes[key];
  g.setAttribute(key,new T.Float32BufferAttribute(a.array.slice(0,count*a.itemSize),a.itemSize))
 }
 g.setIndex(Array.from(indices.filter(i=>i<count)));
 source.setIndex(Array.from(indices.filter(i=>i>=count)));
 const material=tailoring();
 material.defines.SIMULATED_WOOL=1;material.defines.TRAVELER=1;
 g.setAttribute('patternPosition',g.attributes.position.clone());
 const sleeve=mesh(root,g,material);
 sleeve.frustumCulled=false;
 sleeve.name=skin.name+' wool';
 const pos=g.attributes.position,bind=source.attributes.position;
 const nodes=[],links=[],n=12;
 for(let r=0;r<=12;r++)for(let j=0;j<n;j++){
  const index=r*108+j*3,rest=V().fromBufferAttribute(bind,index);
  nodes.push({index,rest,target:rest.clone(),p:rest.clone(),v:V(),before:V(),
   weight:1-ease(r,8,11),limit:.006+.008*ease(r,0,4)})
 }
 function link(i,j,compliance){
  const a=nodes[i],b=nodes[j];
  if(a.weight+b.weight)links.push({a,b,length:a.rest.distanceTo(b.rest),compliance,lambda:0})
 }
 for(let i=0;i<nodes.length;i++){
  const next=i%n===n-1?i-n+1:i+1;
  link(i,next,2e-6);
  if(i>=n){
   link(i,i-n,8e-6);
   link(i,next-n,.00013);link(next,i-n,.00013)
  }
  if(i>=2*n)link(i,i-2*n,.00035)
 }
 const d=V(),centre=V(),shift=V();
 function integrate(dt,reset=false){
  const decay=Math.exp(-(rig.study?15:13)*dt);
  for(const a of nodes){
   skin.applyBoneTransform(a.index,a.target.copy(a.rest));
   if(reset||!a.weight){
    a.p.copy(a.target);a.v.set(0,0,0)
   }
   a.before.copy(a.p);
   a.p.addScaledVector(a.v,dt*decay);
   a.p.y-=9.81*dt*dt*a.weight;
   a.p.lerp(a.target,1-a.weight/(1+dt*dt*1250))
  }
  for(const l of links)l.lambda=0;
  for(let pass=0;pass<5;pass++){
   for(const l of links){
    const {a,b,length,compliance}=l,alpha=compliance/(dt*dt);
    const dist=d.subVectors(a.p,b.p).length();
    if(dist<1e-7)continue;
    const dl=(length-dist-alpha*l.lambda)/(a.weight+b.weight+alpha);
    l.lambda+=dl;
    a.p.addScaledVector(d,dl*a.weight/dist);
    b.p.addScaledVector(d,-dl*b.weight/dist)
   }
   // Keep a layer of ease around the forearm. Limit sideways travel at
   // the wrist and allow more fabric to collect in the elbow crease.
   for(let i=0;i<11*n;i+=n){
    centre.set(0,0,0);
    for(let j=i;j<i+n;j++)centre.add(nodes[j].target);
    centre.multiplyScalar(1/n);
    for(let j=i;j<i+n;j++){
     const a=nodes[j];
     d.subVectors(a.target,centre).normalize();
     shift.subVectors(a.p,a.target).clampLength(0,a.limit*a.weight);
     shift.addScaledVector(d,Math.max(0,-.005-shift.dot(d)));
     a.p.copy(a.target).add(shift)
    }
   }
  }
  for(const a of nodes)a.v.subVectors(a.p,a.before).multiplyScalar(reset?0:1/dt).clampLength(0,2.5)
 }
 const finishBend=sleeveCrease(rig,bind,pos,36,37,1);
 const offsets=nodes.map(()=>V());
 function render(){
  for(let i=0;i<nodes.length;i++)offsets[i].subVectors(nodes[i].p,nodes[i].target);
  for(let i=0;i<count;i++){
   const r=Math.floor(i/36),j=i%36,x=j%3/3,y=r%3/3;
   const a=Math.floor(r/3)*n+Math.floor(j/3),b=j>=33?a-n+1:a+1;
   skin.applyBoneTransform(i,d.fromBufferAttribute(bind,i));
   d.addScaledVector(offsets[a],(1-x)*(1-y)).addScaledVector(offsets[b],x*(1-y));
   if(y)d.addScaledVector(offsets[a+n],(1-x)*y).addScaledVector(offsets[b+n],x*y);
   pos.setXYZ(i,d.x,d.y,d.z)
  }
  if(rig.study)finishBend();
  pos.needsUpdate=true;g.computeVertexNormals()
 }
 // A wool cuff rides the forearm. The glove below it can turn
 // independently, including when the wrist rolls palm-down to sit.
 const weights=source.attributes.skinWeight;
 const stock=weights.array.slice(0,count*4);
 const original=g.attributes.patternPosition.array.slice();
 function refit(active){
  const pattern=g.attributes.patternPosition;
  weights.array.set(stock);
  for(let i=0;i<count;i++){
   const [x,y,z]=original.subarray(3*i,3*i+3);
   const lift=active?.009*ease(y,1.16,1.44):0;
   const back=active?.010*ease(y,.92,1.30):0;
   bind.setXYZ(i,x,y+lift,z-back);
   pattern.setXYZ(i,x,y+lift,z-back);
   if(active&&y<1.01)weights.setXYZW(i,0,1,0,0)
  }
  pattern.needsUpdate=true;
  for(const a of nodes)a.rest.fromBufferAttribute(bind,a.index);
  for(const l of links)l.length=l.a.rest.distanceTo(l.b.rest)
 }
 return {integrate,render,nodes,refit}
}
const sleeves=sleeveSkins.map(makeSleeve);
let lastPose=null;
function pose(t,neutral,seated){
 const key=$('take').value,signature=[key,neutral,seated,$('tempo').value].join('/');
 let elapsed=lastPose?.signature===signature?t-lastPose.t:Infinity;
 if(elapsed<0&&key!=='story'&&elapsed+takes[key]<.18)elapsed+=takes[key];
 function sample(at){
  sampleBody(at,neutral,seated);
  if(!neutral&&rig.study){
   clearCuffs(fit('traveler'),key);
   root.updateMatrixWorld(true)
  }
 }
 if(elapsed<0||elapsed>.18){
  sample(t);garment.reset();
  for(const s of sleeves)s.integrate(1/90,true)
 }else if(elapsed>1e-6){
  const steps=Math.ceil(elapsed*90-1e-7),dt=elapsed/steps;
  for(let step=steps-1;step>=0;step--){
   const at=t-dt*step;
   sample(at<0?at+takes[key]:at);
   garment.integrate(dt,1);
   for(const s of sleeves)s.integrate(dt)
  }
 }else sample(t);
 for(const s of sleeves)s.render();
 if(rig.study&&typeof poseDigits==='function')poseDigits(fit('traveler'),key,t/takes[key],neutral);
 garment.render();lastPose={signature,t}
}
