// Standalone adapter for the game's principalFigure. The studio owns its lights,
// close-up details and pose tracks. No city initialization or gameplay clock.
const T=THREE,$=id=>document.getElementById(id);
const V=(...args)=>new T.Vector3(...args);
const clamp=x=>Math.min(1,Math.max(0,x)),ease=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
const scene=new T.Scene(), camera=new T.PerspectiveCamera(32,1,.02,140);
const renderer=$('screen')?new T.WebGLRenderer({canvas:$('screen'),antialias:true,preserveDrawingBuffer:true}):null;
const palette={hair:0x171918,cloth:0x232624,skin:0x30302a,linen:0x968b70};
const lighting={chestSpace:{value:new T.Matrix4()},keyDir:{value:V()},fill:{value:1},edge:{value:1},warm:{value:V(1,.74,.42)}};
// Ring interpolation matches heights/study.js, without the vehicle mesh path.
function coachwork(sections,N=20,power=.44){
 const verts=[],faces=[];
 for(const [height,length,width,shift] of sections){
  const base=verts.length/3;
  for(let i=0;i<N;i++){
   const a=i*2*Math.PI/N;
   const round=v=>Math.abs(v)<1e-8?0:Math.sign(v)*Math.pow(Math.abs(v),power);
   verts.push(shift+.5*length*round(Math.cos(a)),height,.5*width*round(Math.sin(a)));
   const j=base+i,k=base+(i+1)%N;
   if(base)faces.push(j-N,j,k,k,k-N,j-N);
   if(i>0&&i<N-1){
    if(!base)faces.push(base,j,k);
    else if(base===(sections.length-1)*N)faces.push(base,k,j)
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(faces);g.computeVertexNormals();return g
}
function tailor(rows,close,sides=24,power=.9,fold=0,subdivisions=3){
 // Continue the Traveler trouser pattern through the knee in a single
 // surface. The studio opening reveals the thighs during wide steps.
 if(rows[0][0]===25&&rows.at(-1)[0]===144&&rows[0][1]===29){
  const s=Math.sign(rows[0][4]);
  // Center the knee on the rig and taper the trouser seat into the hips.
  rows=rows.map(([y,w,d,z,x])=>[y,w,d*.93,z+ease(y,46,144)*(7+s-2.35),x]);
  rows=[...rows,[159,40,51,-6,22*s],[195,41,50,-5,22*s],
   [236,43,48,-4,22*s],[267,43,44,-4,22*s]]
 }
 const rings=[],steps=close?subdivisions:1,N=close?sides:10;
 const knots=rows.map(([h,w,d,z=0,x=0])=>[h,w,d,z,x]);
 const tangent=(i,k)=>{
  const a=knots[i-1],b=knots[i],c=knots[i+1];
  if(!a||!c)return 0;
  const l=(b[k]-a[k])/(b[0]-a[0]),r=(c[k]-b[k])/(c[0]-b[0]);
  return l*r>0?2*l*r/(l+r):0
 };
 for(let i=0;i<knots.length-1;i++){
  const a=knots[i],b=knots[i+1],span=b[0]-a[0];
  rings.push(a);
  for(let j=1;j<steps;j++){
   const t=j/steps,s=1-t;
   rings.push(a.map((v,k)=>k===0?v+t*span:
    v+(b[k]-v)*t*t*(3-2*t)+span*s*t*(s*tangent(i,k)-t*tangent(i+1,k))))
  }
 }
 rings.push(knots[knots.length-1]);
 const g=coachwork(rings.map(([h,w,d,z,x])=>[h,w,d,x]),N,power);
 const p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  const [h,,,z]=rings[Math.floor(i/N)],a=2*Math.PI*(i%N)/N;
  const drape=fold*(1-T.MathUtils.smoothstep(h,.1,1.15))*(.65*Math.cos(6*a)+.35*Math.sin(9*a));
  p.setXYZ(i,p.getX(i)*(1+drape),h,z+p.getZ(i)*(1+drape))
 }
 g.computeVertexNormals();
 return g
}
function tailoring(){
 return new T.ShaderMaterial({uniforms:lighting,vertexShader:`
 attribute vec3 dye;attribute float finish;
 uniform mat4 chestSpace;
 varying vec3 shape;
 #ifdef SIMULATED_WOOL
 attribute vec3 patternPosition;
 #endif
 varying vec3 c,n,p,local;varying float gloss;
 #include <skinning_pars_vertex>
 void main(){
  vec3 transformed=position,objectNormal=normal;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 w=modelMatrix*vec4(transformed,1.);
  p=w.xyz;
  shape=(chestSpace*w).xyz;
  #ifdef SIMULATED_WOOL
   local=patternPosition;
  #else
   local=position;
  #endif
  c=dye;gloss=finish;n=mat3(modelMatrix)*objectNormal;
  gl_Position=projectionMatrix*viewMatrix*w;
 }`,fragmentShader:`
 uniform vec3 keyDir,warm;uniform float fill,edge;
 uniform mat4 chestSpace;
 varying vec3 shape;
 varying vec3 c,n,p,local;varying float gloss;
 // Soft pigment variation in the original pattern, fixed to the fabric.
 float fleck(vec2 q){
  vec3 a=fract(q.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
 }
 float wash(vec2 q){
  vec2 i=floor(q),f=fract(q);
  f=f*f*(3.-2.*f);
  return mix(mix(fleck(i),fleck(i+vec2(1,0)),f.x),
             mix(fleck(i+vec2(0,1)),fleck(i+1.),f.x),f.y)-.5;
 }
 void main(){
  vec3 N=normalize(n),L=normalize(keyDir);
  vec3 E=isOrthographic?vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):normalize(cameraPosition-p);
  float wool=1.-smoothstep(.06,.075,gloss);
  // Merge the close sleeve and chest into a single rounded light volume.
  // In a reach, the free arm gradually recovers its own folds and rim.
  vec3 q=shape;
  vec3 envelope=vec3(q.x,.82*max(q.y-.04,0.),q.z*1.24);
  float loose=smoothstep(.225,.385,length(envelope));
  float joined=wool*(1.-loose)*smoothstep(-.48,-.28,q.y)*(1.-smoothstep(.15,.29,q.y));
  vec3 broad=normalize(envelope+vec3(0,.018,0));
  broad=broad*mat3(chestSpace);
  vec3 normal=normalize(mix(N,broad,.78*joined));
  float shoulder=smoothstep(.055,.19,q.y)*(1.-smoothstep(.19,.30,q.y));
  float grazing=pow(1.-clamp(dot(E,normal),0.,1.),2.6);
  float light=smoothstep(-.24,1.,dot(normal,L));
  float spec=pow(max(0.,dot(normal,normalize(L+E))),13.);
  float nap=wash(vec2(local.x+local.z*.77,local.y)*vec2(44.,26.));
  vec3 pigment=mix(c,vec3(.134,.14,.132),joined*.48);
  vec3 base=pigment*(.77+.12*normal.y+.075*nap)*fill;
  base+=vec3(.018,.022,.025)*max(0.,-normal.y)*fill;
  float rim=mix(.32,.21,wool)*(1.-.66*joined);
  base+=warm*edge*(pigment*light*.43+(rim*grazing+.24*gloss*spec)*light);
  float contour=pow(1.-clamp(dot(E,N),0.,1.),1.8);
  base+=warm*edge*joined*shoulder*.23*contour*smoothstep(.05,.85,dot(N,L));
  float hair=smoothstep(.11,.13,gloss)*(1.-smoothstep(.24,.28,gloss));
  base+=warm*edge*hair*.22*contour*smoothstep(.06,.85,dot(N,L));
  #ifdef TRAVELER
   // Shared low-contrast underpainting across the separate meshes.
   // Preserve the grazing light, soften small changes of surface normal.
   vec3 umber=vec3(.18,.172,.147);
   float grain=wash(vec2(local.x+local.z*.62,local.y)*178.);
   float litEdge=contour*smoothstep(.25,.98,dot(N,L));
   // Keep skin soft where the cheek turns under the brow.
   float skin=smoothstep(.065,.074,gloss)*(1.-smoothstep(.081,.10,gloss));
   base=mix(base,pigment*.96*fill,skin*.8);
   float linen=smoothstep(.29,.39,c.r)*(1.-smoothstep(.055,.08,gloss));
   base=mix(umber*fill*.82,base,.37+.15*skin+.14*linen);
   // Keep the two interlocking locks in one mass under a rim light.
   base=mix(base,mix(umber*.83,pigment,.55)*fill+warm*.012*edge*light,hair*.95);
   base+=warm*edge*.08*pow(grazing,.55)*smoothstep(.45,.9,dot(N,L))*(1.-skin)*(1.-hair);
   base+=warm*edge*.018*skin;
   base+=warm*edge*(litEdge*.045+.075*pow(grazing,.65)*smoothstep(-.05,.7,dot(normal,L)));
   base+=vec3(.029*grain+.012*nap);
  #endif
  #ifdef PATENT_LEATHER
   // A long, diffuse window and a smaller lamp in the varnish. Reflections
   // move with the viewpoint and stop at the matte edge of the welt.
   vec3 R=reflect(-E,N);
   float varnish=smoothstep(.37,.71,gloss);
   float patent=smoothstep(.64,.94,gloss);
   float arc=R.y-.39-.135*R.x;
   float band=exp(-mix(70.,315.,patent)*arc*arc)*(.28+.72*abs(R.x));
   float window=pow(max(0.,dot(R,normalize(vec3(-.38,.78,-.49)))),18.);
   float lamp=pow(max(0.,dot(R,normalize(vec3(.52,.62,.58)))),mix(30.,84.,patent));
   float soft=pow(max(0.,dot(R,normalize(vec3(-.44,.82,.37)))),9.);
   vec3 black=pigment*(.76+.17*light)*fill+vec3(.008*grain);
   float reflection=.56+.44*patent;
   black+=edge*reflection*(warm*(.226*band+.54*lamp+.095*soft+.09*litEdge)
         +vec3(.76,.83,.89)*(.20*window+.045*max(R.y,0.))*(.65+.7*contour));
   // Neutral leather under every lighting preset, including matte soles and laces.
   base=vec3(dot(mix(base,black,varnish),vec3(.2126,.7152,.0722)));
  #endif
  #ifdef DOUBLE_SIDED
   if(!gl_FrontFacing)base*=.49;
  #endif
  gl_FragColor=vec4(base,1.);
 }`})
}
const actor=principalFigure(T,scene,tailoring,{density:{value:1},res:{value:1e5},lights:{value:0},cutaway:{value:0}},tailor,palette,'Traveler',0,0,0,1.82,0,V(1,3,-1));
camera.position.z=5;actor.prepare(null,camera);
const root=actor.root,part=name=>root.getObjectByName(name);
const head=part('Head'),coat=part('Greatcoat'),body=coat.parent,bag=part('Case'),arm=part('Hailing sleeve'),legs=part('Trousers and oxfords');

function mesh(parent,geometry,material,x=0,y=0,z=0){
 const obj=new T.Mesh(geometry,material);obj.position.set(x,y,z);parent.add(obj);return obj
}
function box(parent,x,y,z,w,h,d,color){
 return mesh(parent,new T.BoxGeometry(w,h,d),color.isMaterial?color:new T.MeshBasicMaterial({color}),x,y,z)
}
function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
function detail(parent,x,y,z,w,h,d,tone){
 const g=new T.SphereGeometry(1,16,10);
 g.scale(w,h,d);
 const size=g.attributes.position.count;
 const dye=new T.BufferAttribute(new Float32Array(3*size),3);
 for(let i=0;i<size;i++)dye.setXYZ(i,tone,tone*.95,tone*.82);
 g.setAttribute('dye',dye);g.setAttribute('finish',new T.BufferAttribute(new Float32Array(size).fill(.7),1));
 return mesh(parent,g,coat.material,x,y,z)
}
// Use the same prop blocking on the studio turnaround and the proof.
function stageTravelerCase(view){
 bag.position.set(view===3?-.352:view===2?.25:.355,0,view===2?-.26:-.361);
 bag.rotation.y=view===2?-.81:view===0?1.57:1.40
}
bag.scale.x=.966;
for(let side of [-1,1]){
 detail(bag,side*.123,.436,.051,.022,.008,.009,.34);
 detail(bag,side*.123,.427,.109,.017,.017,.005,.29);
 detail(coat,side*.148,.128,.127,.043,.009,.014,.125).rotation.z=side*.33;
}
for(const [y,z] of [[.383,.164],[.266,.179],[.15,.19],[.034,.199]])
 detail(coat,-.019,y,z,.01,.01,.005,.094);
// Alter the studio's high-detail pattern before cloning the reference poses.
// Keep the collar, wrists and grip sockets at their original landmarks.
function fitWool(){
 // Fit front and back independently. The broad hem falls almost
 // straight from the shoulder blades, with more sweep over the chest.
 const depth=(y,z)=>{
  const flare=1-ease(y,.39,1.52);
  const back=1-ease(z,-.09,.06);
  const shoulder=ease(y,1.30,1.49);
  return z*(1+.015*flare+.07*back)-.01*back*ease(y,.42,1.23)
   +.014*back*ease(y,1.04,1.31)*(1-shoulder)
   +.018*back*Math.exp(-(((y-1.378)/.067)**2))
   -.009*(1-back)*Math.exp(-(((y-1.30)/.08)**2))
 };
 const scaleX=y=>.84-.044*ease(y,1.15,1.395)+.144*ease(y,1.395,1.56);
 const p=coat.geometry.attributes.position;
 for(let i=0;i<p.count;i++){
  const y=p.getY(i)+body.position.y,x=p.getX(i),z=p.getZ(i);
  const seam=.003*Math.sin(39*x+2*y)*(1-ease(y,.57,1.12));
  // Blend the shoulder into the base of the collar without a ledge.
  const rise=.023*ease(y,1.37,1.49)*(1-ease(y,1.50,1.59))*(1-ease(Math.abs(x),.06,.185))*(1-ease(z,.02,.09));
  p.setXYZ(i,x*scaleX(y),p.getY(i)+rise-.024*ease(y,1.32,1.46)*ease(Math.abs(x),.078,.186),
   depth(y,z)+seam+.003*Math.exp(-(((y-1.455)/.012)**2))*ease(z,.034,.09))
 }
 coat.geometry.computeVertexNormals();
 for(const trim of coat.children){
  const y=trim.position.y+body.position.y;
  trim.position.x*=scaleX(y);trim.position.z=depth(y,trim.position.z)-.005;
  trim.scale.x*=scaleX(y)
 }
 // Use each wool ring's own centre. The gloves share the mesh but
 // have a separate cut and must retain their original dimensions.
 for(const sleeve of [arm,part('Resting sleeve')]){
  const g=sleeve.geometry,v=g.attributes.position;
  for(let row=0;row<37;row++){
   const start=row*36;
   const centre=V().fromBufferAttribute(v,start).lerp(V().fromBufferAttribute(v,start+18),.5);
   // Soften the sleeve head into the shoulder and give the elbow
   // a slight rearward curve, leaving cuff and hand sockets in place.
   const cap=ease(row,28,36);
   const size=.745+.033*ease(row,0,17)-.094*cap;
   for(let i=start;i<start+36;i++){
    const x=v.getX(i)-centre.x,z=v.getZ(i)-centre.z;
    const fold=.035*Math.sin(112*centre.y+20*z)*Math.exp(-((centre.y+.253)**2)/.006);
    v.setXYZ(i,centre.x+x*(size+fold)-Math.sign(sleeve.position.x)*.016*ease(row,13,31),
     v.getY(i)-.022*cap*ease(Math.abs(sleeve.position.x+centre.x+x),.096,.19),
     centre.z+z*(size+fold)-.049*ease(row,0,17)+.021*ease(row,22,36))
   }
  }
  g.computeVertexNormals()
 }
}
const fitCollar=fitPortrait(T,head,coat,tailor);
fitWool();
const rig=createHumanoid(T,root),B=rig.bones;
const blend=(a,b,w)=>({[a]:1-w,[b]:w});
function torsoWeights(x,y,z){
 if(y>1.42)return blend('Chest','Neck',.33*ease(y,1.42,1.59));
 if(y>1.03)return blend('Spine','Chest',ease(y,1.03,1.34));
 if(y>.8)return blend('Hips','Spine',ease(y,.895,1.03));
 return {Hips:1}
}
function trousers(x,y){
 const side=x>0?'Left':'Right';
 if(y>.68)return blend(side+'UpperLeg','Hips',ease(y,.64,.86));
 if(y<.19)return blend(side+'Foot',side+'LowerLeg',ease(y,.079,.163));
 return blend(side+'LowerLeg',side+'UpperLeg',ease(y,.414,.565))
}
function dress(obj,weights){
 obj.updateWorldMatrix(true,false);
 const g=obj.geometry.clone().applyMatrix4(obj.matrixWorld);
 const pos=g.attributes.position;
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
  const shoulder=ease(y,1.08,1.398)*(1-ease(y,1.436,1.548));
  pos.setXYZ(i,x*(1+.081*shoulder+.043*ease(y,.54,.82)*(1-ease(y,1.23,1.38))),
   y+.023*shoulder*ease(Math.abs(x),.025,.138),z*(1-.042*shoulder))
 }
 if(obj===head)shapeHead("traveler",pos);
 cutTraveler(obj,pos);
 g.computeVertexNormals();
 const fitted=rig.skin(g,obj.material,weights);
 fitted.name=obj.name;obj.removeFromParent();return fitted
}
for(const trim of [...coat.children])dress(trim,torsoWeights);
const overcoat=dress(coat,torsoWeights);
dress(head,(x,y)=>blend('Neck','Head',ease(y,1.55,1.603)));
// Complete the trousers behind the opening.
dress(legs,trousers);
const sleeveSkins=[];
for(const side of ['Right','Left']){
 const s=side==='Left'?1:-1;
 const skin=dress(s>0?arm:part('Resting sleeve'),(x,y)=>{
  if(y>1.35)return blend(side+'UpperArm',side+'Shoulder',ease(y,1.37,1.495)*.91);
  if(y>1.01)return blend(side+'LowerArm',side+'UpperArm',ease(y,1.11,1.26));
  return blend(side+'Hand',side+'LowerArm',ease(y,.85,.915))
 });
 sleeveSkins.push(skin)
}
body.removeFromParent();
root.traverse(o=>{if(o.material?.isShaderMaterial)o.material.defines.TRAVELER=1});
const helper=new T.SkeletonHelper(B.Root);
helper.material.depthTest=false;helper.material.transparent=true;helper.renderOrder=100;
scene.add(helper);

