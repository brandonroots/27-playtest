// Shared rest rig. Metres, +Y up, +Z forward, anatomical left is +X.
// Bind at the origin. Move the actor by its parent, never by editing bind data.
function createHumanoid(T,parent,height=1.82,landmarks={}){
 const bones={},rest={},list=[],scale=height/1.82;
 function joint(name,ancestor,x,y,z){
  const b=bones[name]=new T.Bone();
  b.name=name;
  rest[name]=new T.Vector3(...(landmarks[name]||[x,y,z])).multiplyScalar(scale);
  b.position.copy(rest[name]);
  if(ancestor)b.position.sub(rest[ancestor]);
  (bones[ancestor]||parent).add(b);list.push(b)
 }
 joint('Root',null,0,0,0);
 joint('Hips','Root',0,.91,0);
 joint('Spine','Hips',0,1.025,0);
 joint('Chest','Spine',0,1.26,0);
 joint('Neck','Chest',0,1.53,.008);
 joint('Head','Neck',0,1.595,.04);
 for(const s of [-1,1]){
  const side=s>0?'Left':'Right';
  const add=(name,from,x,y,z)=>joint(side+name,from, s*x,y,z);
  add('Shoulder','Chest',.048,1.46,0);
  add('UpperArm',side+'Shoulder',.164,1.44,-.017);
  add('LowerArm',side+'UpperArm',.194,1.185,-.02);
  add('Hand',side+'LowerArm',.207,.886,.048);
  add('Grip',side+'Hand',.207,.82,.066);
  add('UpperLeg','Hips',.078,.897,-.016);
  add('LowerLeg',side+'UpperLeg',.072,.488,-.008);
  add('Foot',side+'LowerLeg',.063,.082,-.034);
  add('Toes',side+'Foot',.063,.022,.093)
 }
 parent.updateMatrixWorld(true);
 const skeleton=new T.Skeleton(list);
 const bindPose=list.map(b=>b.position.clone());
 function reset(){
  list.forEach((b,i)=>{b.position.copy(bindPose[i]);b.quaternion.identity()})
 }
 // The callback supplies at most four non-negative influences in bind space.
 function skin(geometry,material,weights){
  const pos=geometry.attributes.position,indices=[],values=[];
  for(let i=0;i<pos.count;i++){
   const row=weights(pos.getX(i),pos.getY(i),pos.getZ(i));
   const entries=Object.entries(row);
   if(!entries.length||entries.length>4)throw Error('Invalid influence count');
   for(let j=0;j<4;j++){
    const [name,w]=entries[j]||['Root',0];
    if(!bones[name]||!Number.isFinite(w)||w<0)throw Error('Invalid weight for '+name);
    indices.push(list.indexOf(bones[name]));values.push(w)
   }
   if(!entries.some(([,w])=>w>0))throw Error('Unweighted vertex')
  }
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(values,4));
  const mesh=new T.SkinnedMesh(geometry,material);
  mesh.normalizeSkinWeights();parent.add(mesh);mesh.bind(skeleton,new T.Matrix4());
  mesh.frustumCulled=false;
  return mesh
 }
 // Analytic two-link IK. Target and preferred bend direction are actor-local.
 function solve(start,mid,end,target,pole,orientation){
  const a=bones[start],b=bones[mid],c=bones[end];
  const base=a.parent;
  base.updateWorldMatrix(true,false);
  const local=new T.Matrix4().copy(base.matrixWorld).invert().multiply(parent.matrixWorld);
  const delta=target.clone().applyMatrix4(local).sub(a.position);
  const u=b.position.length(),v=c.position.length();
  const d=T.MathUtils.clamp(delta.length(),Math.abs(u-v)+1e-5,u+v-1e-5);
  delta.normalize();
  const along=(u*u-v*v+d*d)/(2*d);
  const bend=pole.clone().transformDirection(local);
  bend.addScaledVector(delta,-bend.dot(delta)).normalize();
  const upper=delta.clone().multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,u*u-along*along)));
  const lower=delta.multiplyScalar(d).sub(upper);
  a.quaternion.setFromUnitVectors(b.position.clone().normalize(),upper.normalize());
  b.quaternion.setFromUnitVectors(c.position.clone().normalize(),lower.normalize().applyQuaternion(a.quaternion.clone().invert()));
  if(orientation)c.quaternion.copy(b.quaternion).invert().multiply(a.quaternion.clone().invert())
   .multiply(new T.Quaternion().setFromRotationMatrix(local)).multiply(orientation)
 }
 // Rebuild local offsets and inverse binds in actor space, even when
 // the preview is paused with a translated or rotated root.
 function rebind(){
  list.forEach((b,i)=>{
   const p=rest[b.name];
   bindPose[i].copy(p);
   if(b.parent!==parent)bindPose[i].sub(rest[b.parent.name]);
   skeleton.boneInverses[i].makeTranslation(-p.x,-p.y,-p.z)
  });
  reset()
 }
 return {bones,skeleton,rest,reset,skin,solve,rebind}
}
