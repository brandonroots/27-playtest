// Cutting patterns are authored on the 1.82 m mannequin, then fitted to the
// actor's bind skeleton. Dimensions in tailor rows are full widths/depths.
const CAST_HEIGHTS={engineer:1.87,waitress:1.68,present:1.74,mother:1.71,child:1.16,driver:1.76,physicist:1.65,watchman:1.81,nurse:1.69,
 reader:1.83,patron:1.74,socialite:1.72,guest:1.85,matron:1.67};

function buildCast(id){
 const height=CAST_HEIGHTS[id],scale=height/1.82;
 // Bind the arm under the shoulder seam. The elbow and wrist follow
 // their own offsets so forearm length and grip contacts survive fitting.
 // Half clavicle span, joint height, elbow span, wrist span, sleeve girth.
 const [span,level,elbow,wrist,girth]={
  engineer:[.17,1.412,.21,.224,1.03],present:[.174,1.407,.23,.25,1.09],
  driver:[.182,1.414,.232,.253,1.17],watchman:[.174,1.42,.211,.222,1.04],
  reader:[.144,1.402,.161,.18,.78],patron:[.193,1.39,.25,.259,1.19],
  guest:[.153,1.422,.17,.191,.81],child:[.148,1.392,.203,.23,1.02],
  waitress:[.124,1.421,.144,.181,.59],mother:[.138,1.407,.165,.194,.78],
  nurse:[.137,1.402,.167,.192,.77],physicist:[.14,1.423,.161,.189,.78],
  matron:[.134,1.401,.168,.194,.755],socialite:[.122,1.429,.142,.162,.56]
 }[id];
 const rise={waitress:.04,mother:.046,physicist:.03,engineer:.069,present:.067,
  child:.012,nurse:.021,driver:.05,watchman:.052,reader:.043,patron:.076,
  matron:.054,guest:.049,socialite:.04}[id]||0;
 const landmarks={};
 for(const sign of [-1,1]){
  const side=sign>0?'Left':'Right';
  landmarks[side+'Shoulder']=[sign*.039,1.473+rise*.45,.012];
  landmarks[side+'UpperArm']=[sign*span,level+rise,-.009];
  landmarks[side+'LowerArm']=[sign*elbow,1.174,-.019];
  landmarks[side+'Hand']=[sign*wrist,.886,.048];
  landmarks[side+'Grip']=[sign*wrist,.82,.066]
 }
 const root=new T.Group(),rig=createHumanoid(T,root,height,landmarks),garments=[];
 root.name=id;
 const child=id==='child',mother=id==='mother',maid=id==='waitress',driver=id==='driver',
       gift=id==='present',engineer=id==='engineer',lab=id==='physicist',guard=id==='watchman';
 const nurse=id==='nurse',reader=id==='reader',patron=id==='patron',guest=id==='guest',
       social=id==='socialite',matron=id==='matron';
 const female=maid||mother||lab||nurse||social||matron,stocky=gift||guard||patron;
 const wool={engineer:0x202324,waitress:0x353433,present:0x31302c,mother:0x292827,
  child:0x262829,driver:0x2d2e2c,physicist:0x37352f,watchman:0x232827,nurse:0x252629,
  reader:0x666053,patron:0x282522,socialite:0x201e20,guest:0x222424,matron:0x35312d}[id];
 const hair=patron?0x423f37:lab?0x28231f:mother?0x231e1c:0x191a19,skin=child?0x403830:0x34332c,
       linen=0x988d72,brass=0x63523b,leather=0x1c1b19,scarf=child?0x998561:0x484237;
 const material=tailoring();
 material.side=T.DoubleSide;
 function apply(g,color,name,bone,finish=.04){
  const count=g.attributes.position.count,dye=new Float32Array(count*3);
  const thread=[color>>16,(color>>8)&255,color&255].map(x=>x/255);
  for(let i=0;i<count;i++)dye.set(thread,i*3);
  g.setAttribute('dye',new T.BufferAttribute(dye,3));
  g.setAttribute('finish',new T.BufferAttribute(new Float32Array(count).fill(finish),1));
  if(typeof bone==='string'&&bone.endsWith('Hand')){
   const sign=bone==='LeftHand'?1:-1;
   g.translate(sign*(wrist-.207),0,0)
  }
  // Fit the shoulder seam, clavicle and sleeve cap as one continuous
  // pattern before skinning, tapering into the neck and forearm.
  const points=g.attributes.position;
  const foot=typeof bone==='string'&&bone.endsWith('Foot');
  const side=foot?(bone==='LeftFoot'?1:-1):bone.side||0;
  for(let i=0;i<count;i++){
   const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
   const shoulder=ease(y,1.19,1.403)*(1-ease(y,1.454,1.552));
   const outside=ease(Math.abs(x),.014,.108);
   const low=1-ease(y,.4,.86);
   const ankle=maid?.005:mother?.024:lab?.009:social||matron?.028:reader||guest?.01:0;
   const xFit=x-side*ankle*low;
   const shoe=ease(.17-y,0,.11);
   const reach=driver||gift||guard||patron?.055:maid||mother||lab?.023:.033;
   const back=guard||gift||driver||child||patron;
   const trouser=name==='Leg'||name==='Shoe'||name==='Heel';
   const shift=patron?.053:guard?.023:gift?-.017:child?.023:.009;
   const sole=z+reach*shoe*ease(z,.003,.15)+(trouser&&back?shift*(1-ease(y,.29,.568)):0);
   const shape=patron?-.041*ease(y,1.12,1.38)*(1-ease(y,1.46,1.62)):
    gift||engineer||reader||guest?-.014*ease(y,1.24,1.6):0;
   points.setXYZ(i,xFit,y+rise*shoulder*(.35+.65*outside),sole+shape)
  }
  // Keep the spectacle bridge, rims and temples rigid as the cheeks taper.
  if(name==='Wire frames'||name==='Spectacle arm'||name==='Glasses bridge'){
   g.translate(-.001,0,.006)
  }
  // Preserve the sculpt before applying the turnaround's fitted offsets.
  // A single outline can include a prop or arm outside the garment.
  const panel=['Sleeve','skirt','coat','cape','scarf'].includes(name);
  const exportStudy=typeof atelierPatternBuild!=='undefined'&&atelierPatternBuild;
  const clean=!maid&&(panel||exportStudy)?points.array.slice():null;
  if(bone==='Head'||name==='Neck'){
   // Limit depth changes on exposed skin to avoid ridges on the jaw.
   const before=points.array.slice();
   shapeHead(id,points);
   for(let i=0;i<count;i++){
    const weight=name==='Neck'?.26:name==='Profile'?.68:.9;
    points.setZ(i,before[i*3+2]+(points.getZ(i)-before[i*3+2])*weight)
   }
  }
  const hand=typeof bone==='string'&&bone.endsWith('Hand');
  gradePattern(id,name,points,side,hand);
  if(clean){
   // Keep dynamic panel coordinates separately so Original can restore
   // the exact same cut after a model switch.
   if(panel){
    g.userData.block=clean.map(v=>v*scale)
   }else if(exportStudy){
    // In a Blender build use broad, shared sections for the portrait
    // and lapels. Keep the original carved features and hat brims.
    const shape=points.array.slice();
    for(let i=0;i<count;i++){
     const j=i*3,x=clean[j],y=clean[j+1],z=clean[j+2];
     if(foot)continue;
     if(name==='Leg'){
      const amount=.74+.16*(1-ease(y,.12,.29));
      const X=x+amount*(shape[j]-x),Z=z+amount*(shape[j+2]-z);
      points.setXYZ(i,side*Math.max(.004,X*side),y,Z)
     }else if(name==='Gauntlet'||hand){
      points.setXYZ(i,x,y,z)
     }else{
      const portrait=bone==='Head'||name==='Neck';
      const delta=sectionOffset(id,y);
      const w=portrait?.085:.15,d=portrait?.098:.12;
      const tx=clamp(.5+.5*x/w),tz=clamp(.5+.5*(z-(portrait?.03:0))/d);
      const X=x+delta[0]*(1-tx)+delta[1]*tx,Z=z+delta[2]*(1-tz)+delta[3]*tz;
      // Even small per-row changes read as hard horizontal bands
      // across an otherwise continuous cheek in raking light.
      const detail=portrait?0:.16;
      points.setXYZ(i,X+detail*(shape[j]-X),y,Z+detail*(shape[j+2]-Z))
     }
    }
    g.userData.fitted=points.array.slice();
    points.array.set(shape)
   }
  }
  g.computeVertexNormals();
  g.scale(scale,scale,scale);
  const m=rig.skin(g,material,typeof bone==='string'?()=>({[bone]:1}):(x,y,z)=>bone(x/scale,y/scale,z/scale));
  m.name=name;
  return m
 }
 const blend=(a,b,t)=>({[a]:1-t,[b]:t});
 const torso=(x,y)=>y<1.055?blend('Hips','Spine',ease(y,.92,1.055)):blend('Spine','Chest',ease(y,1.055,1.26));
 function cut(rows,color,name,bone=torso,finish=.04,power=.9){
  return apply(tailor(rows,true,24,power,0,2),color,name,bone,finish)
 }
 function oval(x,y,z,w,h,d,color,name,bone='Head',finish=.12,tilt=0){
  return apply(new T.SphereGeometry(1,20,12).scale(w,h,d).rotateZ(tilt).translate(x,y,z),color,name,bone,finish)
 }
 function strip(a,b,r,color,name,bone='Chest',finish=.08){
  const start=V(...a),end=V(...b);
  const g=new T.CylinderGeometry(r,r,start.distanceTo(end),10);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),end.clone().sub(start).normalize()));
  apply(g.translate(...start.lerp(end,.5).toArray()),color,name,bone,finish)
 }
 // Separate warp and weft grids retain consistent neighbour order all the
 // way to each selvage. The solver owns their free edges after skinning.
 function panel(kind,columns,rows,closed,point,color,bone){
  const xyz=[],faces=[];
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
   xyz.push(...point(i/(closed?columns:columns-1),j/(rows-1)));
   if(!j||(!closed&&i===columns-1))continue;
   const a=j*columns+i,b=j*columns+(i+1)%columns;
   faces.push(a-columns,a,b,b,b-columns,a-columns)
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(faces);g.computeVertexNormals();
  const mesh=apply(g,color,kind,bone,kind==='apron'||kind==='scarf'?.08:.04);
  garments.push({kind,columns,rows,mesh,closed});
  return mesh
 }
 // Profiles. Alter the jaw, high point of the cheek and chin separately.
 // Skull scale, face breadth, chin projection, bridge and forward carriage.
 const [size,breadth,chin,nose,carry]={
  engineer:[1,.98,.004,1.14,.022],present:[1.045,1.09,.006,.94,.027],
  driver:[1,.97,-.003,1.07,.018],watchman:[.99,1.06,.008,1,.01],
  patron:[1.02,1.08,-.006,1.16,.034],guest:[.98,.95,.005,.98,.021],
  reader:[.97,.92,-.003,1.1,.026],child:[1.26,1.07,-.006,.44,.012],
  waitress:[.897,.95,.001,.71,.011],mother:[.91,.96,.002,.83,.018],
  physicist:[.94,.93,-.003,.78,-.003],nurse:[.95,1.03,.003,.86,.024],
  matron:[.96,1.06,-.003,.93,.026],socialite:[.9,.97,.003,.75,.003]
 }[id];
 function portrait(g,color,name,finish=.13){
  g.translate(0,-1.68,-.035).scale(size*breadth,size,size).translate(0,child?1.652:(female?1.677:1.669),.035+carry);
  return apply(g,color,name,'Head',finish)
 }
 function hat(rows,color,name,tilt=0,power=.94){
  const g=tailor(rows,true,96,power,0,4);
  const pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
   if(child){
    const rib=.0015*Math.cos(30*Math.atan2(x,z-.022));
    pos.setXYZ(i,x*(1+rib*10),y,z+rib*(z-.022)*9)
   }else if(gift||engineer){
    const crown=ease(y,1.754,1.81),brim=1-ease(y,1.737,1.75);
    pos.setXYZ(i,x*(1-.19*crown*ease(z,.044,.12)),
     y+.006*brim*(x/.14)**2-.012*crown*falloff(x/.038)+(gift?.078:-.089)*(z-.03),
     z-.014*crown)
   }else if(guard||driver)pos.setY(i,y+(guard?.17:.027)*(z-.04)*ease(y,1.748,1.79)-.013*(x/.118)**2)
   else if(mother)pos.setY(i,y-.11*(z-.034))
  }
  g.translate(0,-1.755,0).rotateZ(tilt).translate(0,1.755,0);
  portrait(g,color,name)
 }
 const neckWidth=child?.118:maid||social?.078:female?.086:stocky?.122:.105;
 // Flatten the crown underneath fitted hats. Taper the scalp with
 // the hair so neither surface breaks through the tilted hat band.
 const covered=gift||engineer||guard||driver||child;
 const hatFit=y=>covered?1-.23*ease(y,1.699,1.765):1;
 const jaw=child?.093:female?.088:stocky?.108:.102;
 // Model the brow, orbit, nose and chin as relief on a single closed
 // surface. No separate eyebrows floating above a turning profile.
 const face=tailor([[1.575,female?.033:.046,.045,.074],[1.583,jaw*.72,.085,.062],[1.602,jaw,.134,.05],
  [1.617,female?.116:.128,.156,.04],[1.627,female?.13:.137,.17,.034],[1.635,.139,.179,.031],[1.646,.15,.184,.031],[1.663,.158,.187,.03],
  [1.685,.158,.19,.029],[1.7,.158,.193,.029],[1.741,.15,.188,.025],[1.777,.105,.135,.022],
  [1.787,.06,.085,.02],[1.793,.009,.014,.02]],true,112,.976,0,9);
 const v=face.attributes.position,falloff=x=>Math.exp(-x*x);
 // Orbital spacing, canthus pitch, nasal base and mouth width (mm).
 const [orbit,cant,ala,lip]={
  mother:[30,2,12,22],waitress:[31,3,10,23],physicist:[32,1,11,21],
  nurse:[32,0,13,24],matron:[31,-2,13,22],socialite:[31,3,11,24],
  reader:[30,2,12,22],guest:[32,1,12,25],watchman:[32,-1,14,26],
  engineer:[31,-1,13,23],present:[33,-2,14,25],patron:[32,-3,15,24],
  child:[30,1,10,19],driver:[31,0,13,23]
 }[id];
 const shade=[];
 for(let i=0;i<v.count;i++){
  const x=Math.abs(v.getX(i)),y=v.getY(i),z=v.getZ(i),front=ease(z,.059,.108);
  const u=(x*1000-orbit)/15,t=(y-1.675)*1000-cant*u;
  const eye=falloff(u*.75)*falloff(t/12);
  const lid=falloff(u**2)*falloff((t-2+3*u*u)/2.6);
  const pouch=falloff(u)*falloff((t+7)/4);
  const wing=falloff((x*1000-ala)/5)*falloff((y-1.645)/.005);
  const nostril=falloff((x*1000-ala+2)/4)*falloff((y-1.641)/.0025);
  const fold=falloff((x-.021+.36*(y-1.623))/.004)*falloff((y-1.625)/.014);
  const age=patron?1:matron||gift||guard?.56:child?0:.15;
  const bow=x*1000/lip;
  const mouth=falloff((y-1.612-.0014*Math.sin(bow*4)+age*.002*bow)/.0022)*falloff(bow**3);
  const ridge=falloff((y-1.693+x*.075)/.008)*falloff((x-.029)/.03);
  const bridge=falloff(x/(female?.011:.0125))*(.014*falloff((y-1.66)/.026)+.009*falloff((y-1.647)/.007));
  const cheek=falloff((x-.043)/.027)*falloff((y-1.652)/.014);
  v.setZ(i,z+front*(bridge*nose+.0038*wing-.0015*nostril+.0016*lid+.0024*pouch-age*.002*fold+chin*falloff((y-1.591)/.019)-.005*eye+(female?.002:.005)*ridge+
    (female?.004:.002)*cheek-.0017*mouth+falloff(bow)*(.0033*falloff((y-1.617)/.004)+.0027*falloff((y-1.608)/.004))));
  const jawline=1-ease(y,1.605,1.673);
  const temple=falloff((y-1.69)/.017);
  v.setX(i,v.getX(i)*(1+(child?-.083:female?-.088:stocky?.025:-.018)*jawline-.042*temple));
  v.setZ(i,v.getZ(i)-front*(female?.005:.002)*falloff((y-1.707)/.019)
   +.014*(1-front)*jawline*(1-ease(z,-.01,.057)));
  v.setY(i,y+(female?.024:.019)*(1-ease(y,1.575,1.65))*(1-ease(z,.001,.075)));
  const fit=hatFit(y);
  v.setXYZ(i,v.getX(i)*fit,v.getY(i)-.024*(1-fit),.021+(v.getZ(i)-.021)*fit);
  shade.push(.72+.28*ease(y,1.575,1.634)-front*(.23*eye+.14*lid+.19*nostril+.09*age*fold+.25*mouth+.09*ridge+.13*falloff((y-1.637)/.004)*falloff(x/.012)))
 }
 const pigment=portrait(face,skin,'Profile',.081).geometry.attributes.dye;
 for(let i=0;i<v.count;i++)pigment.setXYZ(i,pigment.getX(i)*shade[i],pigment.getY(i)*shade[i],pigment.getZ(i)*shade[i]);
 cut([[1.445,.161,.131,.002],[1.493,neckWidth+.029,neckWidth+.028,.009],
  [1.538,neckWidth,neckWidth+.012,.013],[1.571,neckWidth*.94,neckWidth+.009,.019],
  [1.611,neckWidth+.01,neckWidth+.014,.019+carry],[1.643,neckWidth+.025,.122,.026+carry]],skin,'Neck',
  (x,y)=>y<1.54?blend('Chest','Neck',ease(y,1.48,1.54)):blend('Neck','Head',ease(y,1.54,1.59)),.08);
 for(const s of [-1,1]){
  // Fold the helix back around a shallow concha, narrowing toward the lobe.
  const ear=new T.SphereGeometry(1,32,24),ep=ear.attributes.position;
  for(let i=0;i<ep.count;i++){
   const x=ep.getX(i),y=ep.getY(i),z=ep.getZ(i);
   const hollow=falloff((y-.07)/.56)*falloff((z-.08)/.5)*ease(x*s,0,.65);
   ep.setXYZ(i,s*(.078+.012*x*s-.007*hollow+.002*y),1.659+.024*y,.019+.016*z*(.9+.2*y)+.004*y)
  }
  portrait(ear,skin,'Ear',.08);
 }
 // Scalp and hairline share a longitude. Keep the hair above the
 // forehead, curving down behind the ear, with a rounded occiput.
 const updo=maid||nurse||matron||social;
 if(nurse||matron||social){
  // Waves turn inward at the nape, with a separate raised roll at the part.
  for(let j=-4;j<=4;j++){
   const a=j*.43,r=matron?.079:nurse?.079:.068;
   const curl=matron?.038:nurse?.034:.029;
   portrait(new T.SphereGeometry(1,24,16).scale(curl,matron?.053:.047,curl*1.19)
    .rotateX(.42).rotateZ(.52*Math.sin(a)).translate(r*Math.sin(a),
     (matron?1.669:1.688)+.022*Math.abs(a)+.01*Math.sin(3*a),-.007-r*Math.cos(a)),hair,'Pinned wave')
  }
 }
 // Comb across the part in overlapping, tapered turns. The Reader wears
 // a loose forward curl while the Guest's hair lies flat over the temple.
 if(updo||guest||reader){
  const count=reader?4:guest?2:3;
  for(let i=0;i<count;i++){
   const roll=new T.SphereGeometry(1,48,28),p=roll.attributes.position;
   for(let j=0;j<p.count;j++){
    const x=p.getX(j),y=p.getY(j),z=p.getZ(j),arc=1-x*x;
    p.setXYZ(j,x*(guest?.059:.069),y*(guest?.016:reader?.023:.03)+.019*arc+.002*arc*Math.sin(11*x+3*z),
     z*(guest?.025:.034)+arc*.014)
   }
   const high=social?1.792:matron?1.786:nurse?1.782:reader?1.774:1.769;
   portrait(roll.rotateZ(matron||social?.42:reader?-.29:-.16).rotateY(.29)
    .translate(-.012+i*.004,high-.009*i*i+.011*i,(reader?.088:guest?.08:.066)-i*.026),
    hair,'Swept roll',.17)
  }
 }
 // Meridian rows, from neckline to crown. Width and depth are radii.
 const style=lab?[[1.561,.087,.079,-.017],[1.575,.116,.101,-.016],[1.617,.105,.112,-.003],
   [1.687,.093,.113,.015],[1.753,.09,.114,.019],[1.798,.064,.084,.018],[1.814,.005,.006,.024]]:
  mother?[[1.563,.053,.05,-.023],[1.579,.102,.095,-.022],[1.606,.121,.104,-.021],[1.634,.102,.098,-.007],
   [1.672,.095,.113,.011],[1.723,.097,.114,.021],[1.767,.078,.093,.024],[1.782,.004,.006,.022]]:
  updo?[[1.616,.054,.052,-.024],[1.637,.078,.073,-.021],[1.676,.092,.103,-.003],
   [1.727,.098,.119,.011],[1.769,.09,.114,.018],[1.805,.062,.079,.012],[1.818,.004,.006,.012]]:
  [[1.605,.033,.039,-.014],[1.633,.071,.077,-.005],[1.68,.085,.102,.016],
   [1.734,.088,.112,.02],[1.773,.081,.113,.024],[1.799,.058,.081,.022],[1.81,.004,.005,.018]];
 const cap=tailor(style.map(([y,w,d,z])=>[y,2*w,2*d,z]),true,96,.982,0,7);
 const p=cap.attributes.position,base=style[0][0],top=style.at(-1)[0];
 for(let i=0;i<p.count;i++){
  const a=2*Math.PI*(i%96)/96,front=Math.sin(a),side=Math.cos(a);
  const x=p.getX(i),z=p.getZ(i),y=p.getY(i),u=(y-base)/(top-base);
  const fringe=ease(front,lab?.42:mother?.38:updo?-.09:-.24,lab?.87:.79);
  const part=falloff((x-.042+(z-.08)*.17)/.007)*ease(z,-.008,.082);
  const waves=(nurse?.009:matron?.007:social?.005:.001)*Math.sin(8*a+u*6)*Math.sin(Math.PI*u);
  const roll=(mother?.009:lab?.009:0)*falloff((u-.12)/.12);
  const crest=maid?.008:social?.024:matron?.008:guest?.002:patron?-.015:0;
  const line=(guest?1.724:reader?1.731:1.735)+(lab?.051:mother?.017:.009)*side+(patron?.023:0);
  // Round the hairline over the ear, then turn down to the nape.
  const arch=falloff((front-.08)/.34),nape=1-ease(front,-.41,-.03);
  const lifted=lab?0:mother?.012:updo?.029:patron?.017:.024;
  const lift=(fringe*(line-base)+lifted*arch+.008*nape)*(1-u);
  // Keep the roll continuous from temple to nape under the pillbox.
  const flip=mother?falloff((u-.18)/.16)*(1-ease(front,.25,.75)):0;
  const curl=mother?falloff((u-.29)/.21)*falloff((front-.37)/.35):0;
  const sweep=a+(lab?.24:mother?.62:updo?1.14:-.81)*u;
  const ridge=falloff((u-.53)/.36)*(Math.sin(13*sweep)+.35*Math.sin(25*sweep+2*u));
  const fluting=(lab?.0018:mother?.003:updo?.0028:.0014)*ridge;
  const swept=fringe*ease(u,.15,.6)*(1-ease(u,.63,1));
  const high=ease(u,.46,1);
  // Drop the outer corners of the crown and carry the part into the fringe.
  const round=falloff((u-.8)/.23)*(1-front*.32)*(side*side);
  const offset=(guest?.009:lab?.005:updo?.007:.004)*round;
  let h=y+lift-offset+crest*high+.48*waves-.005*part*high;
  if(patron)h-=.061*high;
  if(covered||mother)h-=(mother?.011:.037)*high;
  // Round the front into the crown and tuck the ends under the jaw.
  const tuck=lab?.016*falloff(u/.077):0;
  const temple=lab?.016*falloff((front-.51)/.23)*(1-high):0;
  const comb=(updo||lab||guest||reader||mother)?ease(front,.48,1)*ease(u,.32,.64):0;
  const hx=x+(flip*.005+curl*.013+fluting+waves+roll*.27-tuck)*side-high*(lab?.006:guest?.016:.007);
  const hz=z+curl*.023+(fluting+roll+waves-tuck)*front+swept*(guest?.008:.004)-(updo?.016:0)*high+temple-comb*(guest?.012:.014);
  const fit=patron?1-.46*ease(front,-.65,.42)*ease(h,1.655,1.772):mother?1-.14*ease(h,1.713,1.753):hatFit(h);
  const ends=mother?ease(Math.abs(x),.041,.105)*falloff((u-.09)/.16):0;
  const corner=ease(front,.29,.78)*falloff((u-.34)/.25);
  const templeCut=(guest||reader||covered||maid)?.018*arch*falloff((u-.29)/.25):0;
  p.setXYZ(i,hx*fit+.011*ends*side,h+.012*flip+.008*ends-(lab||mother?0:.014)*corner,.021+(hz-.021)*fit-templeCut-.017*ends)
 }
 if(patron){
  // The bald crown is continuous skin. Leave a horseshoe of silver hair.
  for(let i=0;i<p.count;i++){
   const t=ease(p.getY(i),1.69,1.74)*ease(p.getZ(i),-.1,.01);
   p.setZ(i,p.getZ(i)-t*.039)
  }
 }
 const strands=portrait(cap,hair,'Combed crown').geometry.attributes.dye;
 for(let i=0;i<p.count;i++){
  const a=2*Math.PI*(i%96)/96,u=Math.floor(i/96)/(p.count/96-1);
  const comb=a+u*(lab?.24:mother?.62:updo?1.14:-.81);
  const dye=1+.034*Math.sin(13*comb)+.019*Math.sin(37*comb+u);
  strands.setXYZ(i,strands.getX(i)*dye,strands.getY(i)*dye,strands.getZ(i)*dye)
 }
 if(maid||nurse||matron||social){
  const bun=tailor([[-.053,.026,.049],[-.037,.086,.091],[0,.117,.112],[.037,.096,.085],[.052,.04,.042]],true,32);
  const h=bun.attributes.position;
  for(let i=0;i<h.count;i++){
   const a=Math.atan2(h.getX(i),h.getZ(i)),r=1+.063*Math.sin(7*a+28*h.getY(i));
   h.setXYZ(i,h.getX(i)*r,h.getY(i),h.getZ(i)*r)
  }
  bun.computeVertexNormals();portrait(bun.scale(1,1,social?.86:1).rotateX(-.42).translate(.006,maid?1.787:social?1.743:matron?1.681:1.71,maid?-.107:social?-.085:-.081),hair,'Chignon')
 }
 if(patron){
  for(const s of [-1,1]){
   // A single tapered sweep follows the receding temple around the ear.
   const wing=new T.SphereGeometry(1,44,32),w=wing.attributes.position;
   for(let i=0;i<w.count;i++){
    const x=w.getX(i),y=w.getY(i),z=w.getZ(i);
    const curl=.001*Math.sin(14*y+4*z)*Math.max(0,x*s);
    w.setXYZ(i,x*.016+s*(.07-.016*y*y-.015*z*z+curl),
     1.709+.042*y+.017*z+curl,-.001+.074*z-.018*y)
   }
   portrait(wing,0x393932,'Silver wisps',.11);
   portrait(new T.TorusGeometry(.031,.0035,6,26).scale(1,.78,1).rotateY(s*.21).translate(.035*s,1.67,.129),0x28241f,'Wire frames',.23);
   strip([.069*s,1.657,.127+carry],[.091*s,1.658,.014+carry],.002,0x28241f,'Spectacle arm','Head')
  }
  strip([-.011,1.661,.139+carry],[.011,1.661,.139+carry],.002,0x28241f,'Glasses bridge','Head')
 }
 if(engineer||gift){
  const tilt=gift?-.026:.194,c=gift?0x302d29:0x191b1c;
  hat([[1.724,.225,.259,.027],[1.728,.269,.296,.03],[1.734,.268,.294,.03],[1.74,.19,.229,.024],
   [1.794,.177,.214,.021],[1.814,.153,.181,.019],[1.819,.139,.17,.019],[1.821,.059,.095,.019]],c,'Felt trilby',tilt);
  hat([[1.741,.2,.24,.024],[1.76,.197,.236,.023]],leather,'Grosgrain',tilt)
 }
 if(mother)hat([[1.742,.207,.236,.015],[1.761,.222,.249,.012],[1.803,.201,.226,.009],[1.814,.154,.167,.007]],0x38332e,'Pillbox',-.12);
 if(guard||driver){
  hat([[1.716,.188,.223,.025],[1.75,.201,.236,.023],[1.774,.239,.264,.034],[1.795,.232,.263,.035],[1.808,.201,.227,.032],[1.814,.145,.17,.032],[1.819,.028,.034,.032]],wool,'Peaked cap');
  hat([[1.716,.192,.226,.026],[1.75,.205,.24,.023]],leather,'Cap band');
  portrait(new T.SphereGeometry(1,28,10).scale(.091,.009,guard?.058:.068).rotateX(guard?.06:.21).translate(0,1.709,.115),leather,'Visor',.34);
  oval(0,1.734,.146+carry,.013,.014,.005,brass,'Cap badge')
 }
 if(child){
  hat([[1.712,.198,.23,.022],[1.736,.193,.236,.023],[1.776,.182,.222,.019],[1.805,.141,.194,.013],[1.837,.068,.079,.005]],wool,'Knit hat');
  hat([[1.704,.206,.24,.023],[1.714,.214,.25,.023],[1.744,.216,.244,.023],[1.749,.212,.241,.023]],0x343536,'Turnback');
  oval(0,1.864,-.056,.045,.047,.046,0x47433d,'Pompon')
 }
 // The bodice and its free panel share the same hip circumference.
 // Chest, waist, hip and sweep are independent measurements. Leave
 // enough room at the coat seat for both thigh collision envelopes.
 const [bust,waist,width,depth,hem,flare]={
  engineer:[.37,.383,.426,.376,.482,.031],
  present:[.419,.45,.479,.42,.702,.061],
  driver:[.389,.398,.45,.439,.462,.079],
  watchman:[.394,.376,.427,.382,.835,.016],
  reader:[.301,.283,.373,.272,.843,.004],
  patron:[.45,.501,.466,.46,.783,.016],
  guest:[.313,.295,.378,.278,.759,.005],
  child:[.372,.405,.439,.386,.632,.038],
  waitress:[.257,.198,.312,.223,.473,.067],
  mother:[.28,.225,.37,.273,.377,.146],
  nurse:[.301,.299,.353,.32,.405,.044],
  physicist:[.285,.244,.347,.254,.375,.05],
  matron:[.319,.246,.37,.295,.428,.041],
  socialite:[.254,.204,.318,.224,.446,-.006]
 }[id];
 const fitted=maid||mother||lab||social,belly=patron||gift||child;
 const shoulders=2*span+.042*girth;
 const slope=fitted?.043:child?.055:stocky?.049:.046;
 const shoulderDrop=(x,y)=>slope*ease(Math.abs(x),neckWidth*.45,span+.029)*ease(y,1.33,1.445);
 const waistDepth=depth*(fitted?.79:belly?1:.925);
 const block=[[reader?.946:.895,width*.998,depth*.998,0],[reader?.957:.91,width,depth,0],
  [.971,width*.994,depth*.98,.001],[1.052,(width+waist)*.5,(depth+waistDepth)*.5,belly?.012:0],
  [1.121,waist,waistDepth,belly?.017:0],[1.195,waist*.67+bust*.33,depth*.91,.007],
  [1.261,bust*.947,depth*.967,fitted?.014:.009],[1.298,bust*.989,depth*(fitted?1.026:.979),fitted?.018:.009],
  [1.341,bust,depth*.984,fitted?.017:.009],[1.404,shoulders,depth*.816,0],
  [1.443,shoulders*.983,depth*.72,-.003],[1.467,shoulders*.893,depth*.64,-.004],
  [1.488,shoulders*.664,depth*.565,-.001],[1.507,neckWidth+.045,neckWidth+.04,.006],
  [1.524,neckWidth+.005,neckWidth+.017,.011]];
 const bodice=tailor(block,true,48,.92,0,4),bp=bodice.attributes.position;
 // Drop the outer shoulder and slope the trapezius up to the neckline.
 for(let i=0;i<bp.count;i++){
  const y=bp.getY(i),x=bp.getX(i);
  const h=y-shoulderDrop(x,y),z=bp.getZ(i);
  const collar=1.446+.017*Math.sin(Math.PI*Math.abs(x)/span);
  const ridge=falloff((h-collar)/.009)-.7*falloff((h-collar-.014)/.011);
  const relief=(social?.005:fitted?.003:.0015)*ridge*ease(z,.018,.06)*ease(Math.abs(x),.008,.058);
  bp.setXYZ(i,x,h,z+relief)
 }
 bodice.computeVertexNormals();apply(bodice,wool,'Bodice',torso);
 panel(female?'skirt':'coat',32,16,female,(u,t)=>{
  const angle=2*Math.PI*u+(female?0:(.5-u)*.084*(1-t)-(.5-u)*.088*t),fall=1-t;
  const pleat=fall*(mother||maid||lab?.006:female?.004:.002)*Math.cos(angle*10+.28*fall);
  return [-Math.sin(angle)*(width*.5+fall*flare+pleat),hem+t*(.91-hem)+.004*fall*Math.sin(3*angle+.6),
   Math.cos(angle)*(depth*.5+fall*flare*(mother?1.21:maid?1.18:female?.85:1)+pleat)-(mother?.031:maid?-.003:0)*fall]
 },reader?0x242522:wool,'Hips');
 if(maid){
  panel('apron',24,15,false,(u,t)=>{
   const a=(u-.5)*1.52,y=.755+t*.355+.04*Math.pow(2*u-1,6)*(1-t);
   const r=y<.91?.133+(.91-y)*.137:.131-.014*ease(y,.98,1.11);
   return [-Math.sin(a)*(r+.041),y,Math.cos(a)*r+.006]
  },linen,torso);
  for(let s of [-1,1])strip([0,1.114,-.09],[s*.047,.975,-.107],.012,linen,'Apron ties',torso)
 }
 if(driver){
  panel('scarf',15,18,false,(u,t)=>{
   const x=(u-.5)*.173-.1*(1-t);
   const z=.309-.097*t-.112*ease(t,.58,1)-.103*u+.009*Math.sin(24*u);
   return [x,.945+.578*t+.036*u,-z]
  },scarf,torso)
 }
 if(guard){
  for(const s of [-1,1]){
   apply(new T.BoxGeometry(.109,.073,.013).translate(.079*s,1.298,.171),wool,'Breast pocket',torso,.07);
   apply(new T.BoxGeometry(.11,.024,.014).translate(.079*s,1.327,.171),wool+0x070707,'Pocket flap',torso,.07);
   oval(.082*s,1.319,.184,.006,.006,.003,brass,'Snap',torso,.4)
  }
  for(let i=0;i<3;i++){
   const x=.133+i*.013;
   strip([.15,1.106,.103],[x,1.007+i*.013,.127],.004,brass,'Key',torso,.4);
   strip([x,1.015+i*.013,.127],[x+.012,1.015+i*.013,.127],.005,brass,'Bit',torso,.4)
  }
 }
 if(maid||mother||lab||guard||matron){
  cut([[1.094,waist+.018,waistDepth+.016],[1.128,waist+.012,waistDepth+.01]],maid?linen:leather,'Waistband',torso,.08);
  if(!maid&&!lab)apply(new T.BoxGeometry(.049,.034,.008).translate(0,1.11,waistDepth*.5+.011),brass,'Buckle',torso,.4)
 }
 if(nurse){
  panel('cape',32,19,false,(u,t)=>{
   const opening=.967-.36*ease(t,.6,1),a=opening+u*(Math.PI*2-2*opening);
   const fold=.008*Math.cos(12*a)*(1-t);
   const r=.355-.107*t-.156*ease(t,.835,1)-.033*falloff((t-.887)/.085)+fold;
   return [-Math.sin(a)*r,.61+.899*t,Math.cos(a)*r*(.87+.18*(1-t))]
  },wool,torso)
 }
 // Turned collar and rever, with the lighter linen showing above.
 function facing(points,c,label){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
  const ix=[];
  for(let i=2;i<points.length;i++)ix.push(0,i-1,i);
  g.setIndex(ix);g.computeVertexNormals();
  apply(g,c,label,torso,.08)
 }
 // Sample the actual front of the fitted block. Cut small panels along
 // the surface so both lapels roll with the chest in profile.
 function chestZ(x,y){
  const row=h=>{
   let i=1;
   while(i<block.length-1&&h>block[i][0])i++;
   const a=block[i-1],b=block[i],u=clamp((h-a[0])/(b[0]-a[0]));
   const at=k=>a[k]+(b[k]-a[k])*u;
   return at(3)+at(2)*.5*Math.pow(Math.max(0,1-Math.abs(2*x/at(1))**(2/.92)),.46)
  };
  return row(y+shoulderDrop(x,y))
 }
 function fold(rows,color,label){
  const xyz=[],index=[];
  for(let j=0;j<rows.length;j++){
   const [y,l,r,raise=.006]=rows[j];
   for(let i=0;i<=8;i++){
    const u=i/8,x=l+(r-l)*u,n=xyz.length/3;
    xyz.push(x,y,chestZ(x,y)+raise+.004*Math.sin(Math.PI*u));
    if(i&&j){
     const f=[n-10,n-9,n,n,n-1,n-10];
     index.push(...(r<l?f.reverse():f))
    }
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(index);g.computeVertexNormals();
  apply(g,color,label,torso,.085)
 }
 if(social){
  // Bateau neckline following the collarbones.
  const dye=bodice.attributes.dye;
  for(let i=0;i<bp.count;i++){
   if(bp.getY(i)/scale>1.404+.025*(bp.getX(i)/(scale*span))**2)
    dye.setXYZ(i,(skin>>16)/255,((skin>>8)&255)/255,(skin&255)/255)
  }
  for(let i=-10;i<=10;i++){
   const a=i*.117,x=.096*Math.sin(a),y=1.496-.064*Math.cos(a);
   oval(x,y,chestZ(x,y)+.007,.005,.005,.005,0x857a62,'Pearl',torso,.42)
  }
 }else if(driver||child){
  const wrap=tailor([[1.436,.18,.19,.018],[1.48,.252,.239,.013],[1.518,.248,.225,.021],
   [1.547,.262,.242,.02],[1.564,.224,.22,.024],[1.589,.216,.216,.023],[1.61,.193,.211,.025]],true,48);
  const w=wrap.attributes.position;
  for(let i=0;i<w.count;i++){
   const x=w.getX(i),y=w.getY(i),z=w.getZ(i),a=Math.atan2(x,z-.02);
   if(driver){
    const front=ease(z,.035,.11),top=ease(y,1.537,1.603);
    w.setXYZ(i,x*1.13,y,z*1.28-.007+.031*front*top)
   }
   w.setY(i,y+(child?-.032:.046)+x*.185*Math.cos(37*(y-1.504))-(driver?.012:.023)*Math.cos(a)+.005*Math.sin(3*a+21*y))
  }
  wrap.computeVertexNormals();apply(wrap,scarf,'Wrapped scarf',torso,.086);
  if(child)panel('scarf',13,17,false,(u,t)=>{
   const x=(.5-u)*.116+.036+.012*Math.sin(t*5),y=1.126+t*.408+.009*(1-t)*Math.cos(u*7);
   const z=chestZ(x,y)+.021;
   return [x,y,z+.004*Math.cos(8*Math.PI*u)]
  },scarf,torso)
 }else{
  const shirt=maid||reader,trim=lab?0x806444:mother?0x887c65:linen;
  cut([[1.466,neckWidth+.046,neckWidth+.04,.002],[1.494,neckWidth+.032,neckWidth+.03,.004],
   [shirt?1.505:1.526,neckWidth+.019,neckWidth+.028,.012]],wool,'Collar');
  // Turned upper leaf follows the neck and spreads onto the shoulder.
  if(mother||lab||nurse||gift||engineer||guest||matron||guard){
   const spread=nurse?.345:gift||engineer?.325:guard?.242:matron?.27:.24;
   const tip=nurse?1.596:gift||engineer?1.583:mother?1.565:guard?1.551:1.561;
   const collar=tailor([[1.454,spread,.202,-.009],[1.489,spread*.92,.189,-.006],
    [1.522,spread*.69,.164,.001],[tip-.009,neckWidth+.045,.147,.003],
    [tip,neckWidth+.036,.139,.005]],true,48,.96,0,5);
   const cp=collar.attributes.position;
   for(let i=0;i<cp.count;i++){
    const x=cp.getX(i),y=cp.getY(i),z=cp.getZ(i),f=ease(y,1.467,tip);
    cp.setY(i,y-.024*ease(Math.abs(x),.077,.151)-f*(.069*ease(z,-.026,.078)+.012*ease(Math.abs(x),.022,.078)));
    const back=guest?.026:mother?.025:nurse?.004:engineer||gift?.026:.016;
    cp.setZ(i,z+back*f*(1-ease(z,-.045,.01)))
   }
   apply(collar,wool+0x040404,'Turned leaf',torso)
  }
  if(patron){
   cut([[1.43,.344,.278,-.024],[1.507,.265,.242,-.028],[1.548,.265,.214,.008],
    [1.586,.231,.181,.006]],wool+0x060606,'Raised collar')
  }
  for(const s of [-1,1]){
   const tip=shirt?.043:.017;
   fold([[1.427,tip*s,(tip+.003)*s],[1.454,.019*s,(shirt?.072:.049)*s],
    [1.474,.006*s,.069*s,.011],[1.495,.028*s,.066*s,.013],[shirt?1.505:1.514,.048*s,.055*s,.012]],trim,'Linen points');
   if(!shirt){
    const bottom=lab?1.138:mother?1.33:1.236;
    const seam=lab&&s>0?-.076:0;
    fold([[bottom,seam,seam+.002*s],[1.287,seam*.54+.007*s,.047*s],
     [1.347,.016*s,.083*s],[1.396,.026*s,.12*s],[1.416,.031*s,.13*s],
     [1.426,.035*s,.084*s],[1.431,.038*s,.111*s],
     [1.458,.047*s,.096*s],[1.479,.057*s,.074*s,.012],
     [1.501,.06*s,.065*s,.012]].filter(([y],i)=>!i||y>bottom),
     wool+0x070706,'Rolled lapel')
   }
  }
  if(lab){
   for(const s of [-1,1])fold([[s>0?.93:.988,.013,.059,.017],[1.046,.009,.054,.018],[1.112,.004,.044,.021]].map(([y,x,r,d])=>[y,s*x,s*r,d]),0x423d35,'Sash');
   oval(0,1.114,.126,.037,.025,.022,0x49443b,'Knot',torso,.08,-.21)
  }
 }
 if(reader){
  for(const s of [-1,1]){
   const strap=[[.103,.92,.137],[.104,1.11,.113],[.097,1.235,.124],[.093,1.343,.139],
    [.094,1.419,.119],[.097,1.47,.085],[.096,1.497,0],[.097,1.473,-.081],
    [.092,1.41,-.111],[.075,1.33,-.133],[.011,1.111,-.128],[.009,.927,-.154]];
   for(let i=1;i<strap.length;i++){
    const [x,y,z]=strap[i-1],[u,v,w]=strap[i];
    const outside=(x,y,z)=>z===0?0:z>0?chestZ(x,y)+.002:-chestZ(x,y)+.002;
    const start=outside(x,y,z),end=outside(u,v,w);
    facing([[s*x-.01,y,start],[s*x+.01,y,start],[s*u+.01,v,end],[s*u-.01,v,end]],leather,'Suspender')
   }
  }
  cut([[.889,.379,.296],[.95,.382,.298]],0x242522,'Waist',torso);
  cut([[.925,.389,.306],[.966,.386,.305]],leather,'Belt',torso,.08)
 }
 if(guest){
  fold([[1.287,.066,.119],[1.299,.066,.119]],linen,'Pocket square')
 }
 if(reader||guest||engineer||patron||guard){
  fold([[1.255,-.002,.002],[1.29,-.022,.022],[1.341,-.017,.017,.012],[1.385,-.013,.013,.012],[1.427,-.009,.009],
    [1.46,-.022,.022,.011]],leather,'Silk tie')
 }
 if(child){
  for(const y of [1.02,1.173,1.325]){
   const z=chestZ(0,y)+.005;
   strip([-.065,y,z-.009],[0,y,z],.006,scarf,'Braid',torso);
   strip([0,y,z],[.065,y,z-.009],.006,scarf,'Braid',torso);
   strip([-.023,y-.021,z],[-.023,y+.021,z],.008,brass,'Toggle',torso)
  }
 }else if(!maid&&!social&&!lab){
  for(const s of driver||nurse?[-1,1]:[0])for(const y of [.97,1.087,1.204,1.321]){
   if(y>1.27&&!driver||reader&&y>1.19)continue;
   oval(.071*s,y,chestZ(.071*s,y)+.003,.009,.009,.005,
    driver||guard||nurse?brass:leather,'Button',torso,.44)
  }
 }
 for(const s of [-1,1]){
  const side=s>0?'Left':'Right';
  const arm=(x,y)=>y>1.35?blend(side+'UpperArm',side+'Shoulder',ease(y,1.36,1.497)*.42):
   blend(side+'LowerArm',side+'UpperArm',ease(y,1.116,1.253));
  const leg=(x,y)=>blend(side+'LowerLeg',side+'UpperLeg',ease(y,.413,.572));
  leg.side=s;
  const forearm=maid||social?skin:wool;
  const bare=maid||social;
  const cuff=mother||lab?.124:child?.113:bare?.078:.097;
  const sleeveRows=[[.872,cuff,cuff+.012,.048,wrist],[.907,cuff+.003,cuff+.013,.042,wrist],
   [1.049,.118,.132,.003,elbow*.65+wrist*.35],[1.149,.103,.115,-.015,elbow],
   [1.184,.109,.121,-.021,elbow],[1.226,.114,.131,-.02,elbow*.74+span*.26],
   [1.317,.122,.144,-.016,span+.007],[level-.029,.126,.149,-.011,span],
   [level+.008,.096,.12,-.008,span-.01],[level+.034,.038,.058,-.007,span-.036]];
  const sleeve=tailor(sleeveRows.map(([y,w,d,z,x])=>[y,w*girth,d*girth,z,x*s]),true,20,.96,0,2);
  const mesh=apply(sleeve,forearm,'Sleeve',arm,maid||social?.08:.04);
  if(!maid&&!social)garments.push({mesh,kind:'sleeve',columns:20,rows:19,closed:true,side});
  else if(maid)cut([[1.272,.091,.108,-.015,.143*s],[1.361,.097,.117,-.012,.132*s],
    [1.414,.085,.102,-.008,.115*s],[1.453,.043,.06,-.006,.087*s]],wool,'Cap sleeve',arm);
  if(driver||guard)cut([[.9,.11,.119,.046,wrist*s],[.986,.115,.129,.024,(wrist+elbow)*.5*s]],wool+0x050404,'Gauntlet',arm);
  const hand=side+'Hand',glove=maid||social||reader||patron||guest?skin:leather;
  const fine=female&&!nurse?.76:child?1.1:1;
  cut([[.796,.037*fine,.063*fine,.068,.204*s],[.814,.049*fine,.089*fine,.063,.207*s],
   [.849,.052*fine,.083*fine,.057,.208*s],[.879,.045*fine,.067*fine,.051,.207*s],
   [.909,.053*fine,.071*fine,.041,.207*s]],glove,'Palm',hand,.09);
  if(child)oval(.199*s,.794,.062,.031,.062,.05,glove,'Mitten',hand);
  else for(let i=0;i<4;i++){
   const tip=[.773,.756,.747,.753][i],z=.064+(i-1.5)*.019*fine;
   const curl=.018-.003*i;
   cut([[tip,.009,.01,z+.009,(.19-curl)*s],[tip+.011,.017,.017,z+.006,(.197-curl)*s],
    [tip+.03,.019,.018,z+.004,(.201-curl*.43)*s],[.807,.021,.021,z,.203*s],
    [.818,.016,.018,z,.207*s]],glove,'Finger',hand,.09)
  }
  oval(.188*s,.835,.092,.014,.032,.015,glove,'Thumb',hand,.09,-.46*s);
  const trousers=gift?.198:patron?.201:guard||driver?.184:child?.156:reader||guest?.117:.147;
  const legDepth=gift||patron?1.68:guard||child||driver?1.2:reader?1.08:1;
  const pattern=female?
   [[.061,.062,.071,-.028],[.141,.057,.069,-.032],[.313,.101,.114,-.026],
   [.414,.103,.109,-.012],[.493,.092,.104,-.006],[.679,.117,.123,-.014],[.926,.122,.124,-.016]]:
   [[.069,trousers*.94,.139,-.033],[.102,trousers,.15,-.029],[.139,trousers*.96,.143,-.027],
   [.348,trousers,.157,-.022],[.463,trousers*.96,.157,-.011],[.496,trousers,.158,-.005],
   [.57,trousers,stocky?.225:.155,-.011],[.745,trousers*1.06,.171,-.014],[.934,trousers*1.08,.175,-.016]];
  cut(pattern.map(([y,w,d,z])=>[y,w,d*(1+(legDepth-1)*(1-ease(y,.4,.66))),z,s*((gift?.09:patron?.088:guard||driver?.08:.063)+.015*y)]),female?0x282625:guard?wool:0x242522,'Leg',leg,.065,.85);
  const foot=side+'Foot';
  if(female&&!lab&&!nurse){
   // Cross sections along the last, from the raised counter to the toe.
   const last=[[-.092,.045,.032,.065],[-.077,.073,.055,.068],[-.038,.081,.061,.068],
    [.012,.071,.042,.049],[.054,.082,.039,.027],[.092,.088,.04,.021],
    [.141,.052,.028,.018],[.155,.013,.018,.018]];
   const shoe=tailor(last.map(([z,w,h,y])=>[z*.87,w,h*1.13,-y-.006]),true,26,.77,0,4);
   apply(shoe.rotateX(Math.PI/2).translate(.064*s,0,0),leather,'Court shoe',foot,.16);
   cut([[.001,.033,.029,-.065,.064*s],[.026,.035,.032,-.068,.064*s],
     [.055,.064,.061,-.061,.064*s]],leather,'Stacked heel',foot,.115)
  }else{
   const slim=female||guest||reader;
   cut([[.006,.117,.269,.018],[.019,.118,.271,.018],[.036,.113,.261,.019],
    [.048,.109,.224,.004],[.067,.103,.161,-.022],[.089,.1,.135,-.031],[lab||child?.163:.102,.096,.121,-.031]]
    .map(([y,w,d,z])=>[y,w*(slim?.85:1),d*(slim?.926:1),z,(gift?.09:patron?.088:guard||driver?.08:.064)*s]),leather,'Shoe',foot,.13,.79);
   cut([[.001,.089,.084,-.06,(gift?.09:patron?.088:guard||driver?.08:.064)*s],[.017,.096,.092,-.06,(gift?.09:patron?.088:guard||driver?.08:.064)*s]],0x141515,'Heel',foot,.08,.68)
  }
 }
 return {id,root,rig,garments,height}
}

// Cross-section corrections in bind space. Each station is in mannequin
// millimetres, with offsets for the two sides, back and front respectively.
// Both projections share one pattern, including the moving cloth rest mesh.
// Cached smooth offsets in metres. Sampling across neighbouring heights
// removes the abrupt profile corrections at the jaw and lower rib cage.
const fittedSections=new Map();
function sectionOffset(id,y){
 if(!fittedSections.has(id)){
  const table=[];
  for(let h=0;h<=2000;h+=5){
   const sum=[0,0,0,0],sigma=52-23*ease(h,1360,1490);
   let weight=0;
   for(const row of castCuts[id]){
    const w=Math.exp(-.5*((h-row[0])/sigma)**2);
    for(let j=0;j<4;j++)sum[j]+=row[j+1]*w;
    weight+=w
   }
   // Blend broad cranial proportions across the face, ears and hair.
   // Never shear individual rings to follow the outline of a nose.
   const head=headSections[id],amount=.64*ease(h,1520,1590);
   let total=0;
   const skull=[0,0,0,0];
   for(let i=0;i<head.length;i++){
    const w=Math.exp(-.5*((1540+20*i-h)/38)**2);
    for(let j=0;j<4;j++)skull[j]+=w*head[i][j];
    total+=w
   }
   const fade=1-.32*ease(h,1440,1580);
   table.push(sum.map((v,j)=>.001*(fade*v/weight+amount*skull[j]/Math.max(1e-9,total))))
  }
  fittedSections.set(id,table)
 }
 const u=clamp(y/2)*400,i=Math.floor(u),table=fittedSections.get(id);
 return table[i].map((v,j)=>v+(u-i)*((table[i+1]||table[i])[j]-v))
}
function gradePattern(id,name,points,side,hand){
 const rows=castCuts[id],leg=name==='Leg',shoe=side&&!leg;
 const hem=name==='skirt'||name==='coat',sleeve=name==='Sleeve'||hand||name==='Gauntlet';
 const hemY=points.getY(0);
 const sweep={socialite:-.018,matron:-.02,mother:-.015,physicist:.015,present:-.023,child:.006}[id]||0;
 const flare={mother:-.014,waitress:-.009,physicist:.017,engineer:-.008,matron:-.024,socialite:-.006}[id]||0;
 for(let i=0;i<points.count;i++){
  let x=points.getX(i),y=points.getY(i),z=points.getZ(i);
  if(rows){
   let k=1;
   // Keep the fingers rigid relative to the wrist and prevent the
   // last from kinking where a trouser cuff meets the ankle.
   const station=hand?875:shoe?38:y*1000;
   while(k<rows.length-1&&rows[k][0]<station)k++;
   const a=rows[k-1],b=rows[k],t=Math.max(0,Math.min(1,(station-a[0])/(b[0]-a[0])));
   const at=j=>a[j]+t*(b[j]-a[j]);
   const head=ease(y,1.5,1.6);
   const w=.138-.087*head,d=.109-.056*head;
   const dx=side?at(side<0?1:2)*ease(x*side,.015,.108):at(1)+(at(2)-at(1))*ease(x,-w,w);
   const dz=at(3)+(at(4)-at(3))*ease(z,-d,d);
   const inner=leg&&id!=='driver'&&id!=='physicist';
   // The hem and the trouser leg occupy the same heights but their
   // cross sections taper in opposite directions near the seam.
   const bottom=hem?1-ease(y,hemY,hemY+.115):0;
   const slip=shoe?.71:sleeve?.72+.28*ease(y,.9,1.08):1;
   const close=inner?ease(.06-x*side,0,.043)*.027:0;
   x+=dx*.001*slip-side*close;
   if(leg&&id==='socialite')x-=side*.014;

   if(name==='skirt'&&id==='waitress')x-=dx*.001*ease(y,.57,.75);
   if(name==='Bodice'&&id==='waitress')x-=dx*.001*(1-ease(y,.92,1.13));
   if(name==='apron')x-=dx*.001;
   if(shoe&&['present','watchman','patron'].includes(id))x-=side*.009;
   if(bottom){
    x+=bottom*Math.tanh(x/.065)*sweep;
    z+=bottom*Math.tanh(z/.065)*flare
   }
   const loose=sleeve?ease(1.26-y,0,.32):0;
   const backShift=id==='patron'&&name==='coat'?.024:0;
   z+=dz*.001*(1-.85*loose)+backShift;

   if(id==='nurse'&&name==='skirt'){
    const high=ease(y,.42,.57);
    z-=high*(.041+dz*.001);x-=high*dx*.001
   }
   if(id==='waitress'&&!sleeve&&y<1.25){
    const waist=ease(y,.65,.86)*(1-ease(y,1.1,1.25));
    z-=waist*(dz*.00038+.004);
    if(name==='Bodice')z+=.029*waist*ease(z,-.07,.04);
    if(name==='skirt')z+=.024*ease(y,.66,.88)*ease(z,-.04,.04);
    if(name==='apron')x*=.9
   }

   if(leg&&['patron','watchman'].includes(id)){
    const taper=ease(y,.48,.71)*(1-ease(y,.76,.91));
    z+=taper*.03*Math.tanh(z/.054)
   }
   if(id==='physicist'&&name==='skirt')x+=.009*ease(y,.42,.58);
   if(id==='mother'&&name==='skirt')z+=.028*ease(z,0,.092)*ease(y,.67,.83);
   if(id==='mother'&&name==='Bodice')x*=1+.11*ease(y,1,1.11)*(1-ease(y,1.2,1.4));
   if(hem&&id==='socialite'){
    x-=dx*.001;
    z-=dz*.001;
    const drop=1-ease(y,.45,.81);
    x*=.855-.077*drop;
    z*=1.027+.21*drop;z-=.003
   }
   if(name==='Bodice'&&id==='patron')z+=.028*ease(z,.06,.16)*(1-ease(y,.89,1.09));
   if(name==='Bodice'&&id==='reader')z-=.016*ease(-z,.01,.09);
   if(leg){
    const thigh=ease(y,.25,.53)*(1-ease(y,.72,.9));
    if(id==='patron'||id==='present'||id==='watchman'){
     z+=thigh*((z+.009)*.26-.012);
     x+=thigh*side*ease(side*x,.055,.158)*.026
    }
   }
  }
  // Local pattern refinements keep the free hem separate from the
  // trouser below, and the instep independent of the stocking.
  const piece=leg?'leg':side?'shoe':hem?'hem':y>1.52?'head':null;
  const cut=piece&&localCuts[id]?.[piece];
  if(cut){
   const step=piece==='head'?9:piece==='shoe'?20:40;
   const h=Math.max(0,Math.min(cut.length-1,(y*1000-(piece==='head'?1520:0))/step));
   const i=Math.floor(h),a=cut[i],b=cut[i+1]||a;
   const at=j=>.001*(a[j]+(h-i)*(b[j]-a[j]))*(piece==='head'?ease(y,1.52,1.54):1);
   x+=side?at(side<0?0:1)*ease(x*side,.021,.077):at(0)+(at(1)-at(0))*ease(x,-.12,.12);
   z+=at(2)+(at(3)-at(2))*ease(z,-.055,.066)
  }
  if(side){
   // Keep the cut inside the same swept volume used by XPBD.
   if(leg){
    const t=ease(y,.08,.49),u=ease(y,.49,.9);
    const cx=side*(.063+.009*t+.006*u-(id==='socialite'?.013:0)),cz=-.034+.026*t-.008*u;
    const reserve=id==='nurse'?.015:['socialite','physicist','mother'].includes(id)?.016:.011;
    const radius=legClearance(id)-reserve;
    const f=Math.min(1,radius/Math.hypot(x-cx,z-cz));
    const weight=(1-f)*ease(y,.112,.247);
    x+=(cx-x)*weight;z+=(cz-z)*weight
   }
   if(!leg&&['waitress','matron','mother','socialite'].includes(id)){
    z+=.011;
    y*=1.22;
    z+=.039*ease(y,.02,.07)*ease(z,-.06,.019)
   }
   if(!leg&&name==='Shoe'){
    const broad=['watchman','present','patron'].includes(id);
    if(broad)x+=side*ease(x*side,.06,.13)*.027;
    y+=ease(z,0,.09)*ease(y,.006,.036)*(id==='driver'?.032:.018);

    if(id==='driver')x+=side*.006;
    if(id==='physicist')x+=side*.007
   }
   if(!leg&&id==='child')x-=side*.003;
   const gap=leg?(id==='driver'?.017:id==='physicist'?.011:.0006):.008;
   const q=side*x-gap;
   x=side*(gap+.5*(q+Math.sqrt(q*q+.000003)))
  }
  points.setXYZ(i,x,y,z)
 }
}
function legClearance(id){
 return {waitress:.078,mother:.09,matron:.095,socialite:.063,physicist:.084,nurse:.087,
  present:.151,patron:.164,driver:.132,watchman:.132,child:.112,engineer:.111}[id]??.105
}
// Local residuals in mm, ordered as in castCuts. The heads start at
// 1520 mm with a 9 mm pitch. Shoe and leg/hem samples start at the floor
// with 20 mm and 40 mm pitch respectively. Missing parts use the base cut.
const localCuts={
 waitress:{
  leg:[
   [0,0,-0.1,0.5],[-2.3,3.1,-0.3,15.4],[-9.3,17.9,-0.8,15.8],[-7.7,23,-1.3,8.3],[-1.5,5.5,-0.2,-2.9],
   [0.1,-3.7,0.2,-4.6],[0.5,-4.9,0.1,-0.1],[0.5,-4.3,0.5,0.5],[0,-0.4,1,-0.3],[-0.2,1.9,-5.9,1.3],
   [-0.2,-1.4,-15,1.1],[0,2.4,-21.7,-1.1],[0,3.6,-16.6,-1.2],[0,1.1,-2.9,-0.3],[0,0.2,-0.3,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]
  ],
  shoe:[
   [-16.2,18,-4.3,18],[-3.9,10.4,-0.1,-4.6],[6.4,-2.8,0.6,-18],[11.9,-8.7,-1.5,-18],[18,-16.5,-0.4,9.9],
   [18,-18,3.2,18],[16.8,-7.3,6,18],[8.1,7.1,4.5,3.7],[2.5,2.6,1.1,0.4],[0,0,0,0]
  ],
  hem:[
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0.1,0,0.4,0],
   [0.9,-0.8,3,-0.8],[3.2,-3.5,11.6,-3.5],[1.6,-2.7,8.7,-0.5],[-1.2,0.5,-0.2,2.7],[-0.6,0.4,-0.9,0.7],
   [1,-1.9,-0.7,-0.2],[1.6,-3.9,-0.3,-0.3],[0.5,-1.1,0.2,-0.6],[0,7.3,1.6,2.1],[0,15.7,1.7,9],
   [0,14.7,1,6.9],[0,1.6,0.2,0.5],[0,0,0,0],[0,0,0,0],[0,0,0,0]
  ],
  head:[
   [5,-5,3.9,3.5],[4.4,-2.5,3.2,2.9],[-2,0.3,2.4,2.1],[-3.5,2.5,1.4,1.3],[1,1,0.6,0.7],
   [1.7,-1.7,0.1,0.4],[-0.1,-1.3,0,0.2],[-0.4,-0.1,0.3,0.9],[-0.3,0.2,1.9,0.1],[-0.1,0.4,1.7,-0.4],
   [1.2,0.1,0,-0.2],[0.7,-0.7,-0.4,0.1],[-2.4,1.5,0.5,0.2],[-0.1,0.5,0.8,0.1],[1.5,-1.2,0.4,0],
   [-0.2,0,0,0],[-1.5,0,-0.1,0],[-0.3,0.9,-0.2,-0.1],[0.5,0.1,-0.2,-0.2],[1,-1,0.1,-0.1],
   [-0.4,0.3,0.5,0.1],[-1,0.9,0.3,0.2],[0.4,-0.2,-0.3,0.1],[0.4,-0.7,-0.4,0],[-0.4,0.3,-0.1,0],
   [0,0.6,0,-0.1],[-0.6,0.2,0,-0.2],[0.3,0.1,0.1,0.1],[0.9,-0.8,0,0.9],[-0.9,-1.1,-0.3,0.9],
   [0.6,1.3,-0.3,-0.8],[1.3,0.7,0,-3],[-0.1,-2.8,0.4,-4.1],[-0.7,0.6,0.6,-3.6],[-1.4,2.7,0.4,-2.2],
   [-0.3,0.5,0.2,-0.9],[0,0,0,-0.3],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0]
  ]
 },
 mother:{
  leg:[
   [0,0,-0.5,0],[-2,2.4,-2.2,6],[-8.2,14.4,-1.4,18.9],[-10,21.3,0.6,15.5],[-8.8,6.4,-0.8,-0.8],
   [-4.5,-0.8,-0.7,-4.7],[7.7,-4,2.7,-2.7],[7.1,-5.5,2.6,-1.5],[-3.7,0.7,-1.7,1.5],[-5.7,8.8,-5,1.9],
   [-2.5,7,-2.5,0.7],[-0.4,1.3,-0.5,0],[0,0.2,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]
  ],
  shoe:[
   [-18,18,-1.7,18],[-4.4,7.6,2,2.4],[3.8,-3.2,1,-18],[6.5,-6.7,-1.5,-16.9],[13.9,-15.7,-1.3,15.4],
   [15.8,-17.5,-0.3,18],[7.9,-6.2,0,18],[1.1,4.2,0,4.4],[0.3,1.6,0,0.6],[0,0,0,0]
  ],
  hem:[
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0.5,-0.5,0.7,0],[3.1,-3.7,4.7,-0.5],[4.9,-11.6,11.4,-2.7],
   [-3.7,-0.4,1.1,1],[-2.5,5.5,-3,4.3],[2.3,1.8,0.4,-1.5],[1,-3.4,-1,1.2],[-0.5,2.9,-0.3,0.4],
   [-0.6,17,-0.8,-0.4],[-2.2,17,-0.2,-0.8],[-3.8,13.4,0.3,-0.4],[1.7,6.8,0.9,-1.8],[12.3,10.1,2,-5],
   [9.3,8.2,0,-1.8],[1.5,3.1,-1.3,2.9],[0.1,0.7,-0.4,1],[0,0,0,0],[0,0,0,0]
  ],
  head:[
   [2.8,-3.5,-3,2.3],[-5,4.2,-2.4,1.6],[-5,5,-1.7,1.1],[-1.8,5,-1.2,0.7],[-2.7,5,-0.7,0.4],
   [-2,5,-0.5,0.3],[2.9,5,-0.4,0.3],[-3,5,-1,0.3],[-3,2.8,0.2,0.2],[2.6,-3.3,0.6,0],
   [0.6,-1.2,0.1,-0.1],[0.5,-0.6,-0.1,0.1],[0.7,-0.1,0.2,0.3],[-0.9,1.2,0.4,0],[-0.2,-0.4,0,-0.3],
   [1,-3.2,-0.2,0],[1,-2.4,-0.1,0.3],[-0.7,1.2,0,0.2],[-1,1.7,0,-0.2],[-0.3,-0.1,0.1,-0.4],
   [-0.2,-1.7,0.4,-0.1],[0.2,-1.4,0.6,0.3],[1.1,1.3,0.2,0.2],[-1,0.8,-0.4,-0.2],[-1.4,-0.6,-0.5,-0.4],
   [1.2,0.2,-0.3,-0.3],[0.8,0.1,-0.4,0],[0.4,0,-0.3,0.4],[-0.2,0.4,0.9,0.2],[-1.6,0.3,2.9,-0.6],
   [-1.3,-1.3,4.3,-1.1],[0.5,-3,4.8,0],[0.2,4.9,4.6,2],[-0.2,5,3.6,2.8],[0,1.2,2.1,2],
   [0,0.1,0.8,0.8],[0,0,0.2,0.2],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0]
  ]
 },
 physicist:{
  leg:[
   [0,0,-0.7,2.4],[-0.2,0,-4.8,23],[-1.8,0.3,-2.2,23],[-8.3,1.8,1,23],[-10.3,6.1,-3.5,-1],
   [-6.7,6.1,-3.1,-6.6],[3.8,-0.2,3.1,-0.2],[4.4,-5.4,3.3,0.7],[-0.9,-1.6,-1.5,-0.2],[-1.9,4.1,-3.8,-0.3],
   [-0.7,3.5,-2.3,-0.1],[0,0.7,-0.4,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]
  ],
  shoe:[
   [-0.7,0.6,4.1,12.2],[2,-2,2.8,3.3],[4.2,-4.3,0.1,-12.9],[5.7,-6,-1.9,-1.9],[8,-8.4,-3.4,18],
   [11.8,-12.9,-1.5,18],[18,-16.1,-0.3,5.7],[18,-18,0,0.8],[18,-18,0,0],[1.3,-15.9,0,0]
  ],
  hem:[
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0.3,-0.1,0.4,0],[1.5,-0.5,1.7,0.3],[3,-0.6,2.9,1.1],
   [1.9,-0.3,0.7,1.3],[0.4,0.2,-1.3,0.9],[0.4,0.3,-0.5,0.7],[-0.2,0,0,0.3],[0,0,0.2,-0.2],
   [-0.3,0,0.7,0],[-1.2,0,0.4,-0.2],[-1.9,0.2,0.7,-0.3],[-0.6,1.2,0.3,0.2],[5.8,-0.4,-0.4,0.3],
   [6.3,-2.2,0,-1.7],[0.7,-1.5,-0.1,-0.2],[0,-0.8,0,0.3],[0,0,0,0],[0,0,0,0]
  ],
  head:[
   [-3.4,-0.5,-1.7,1.6],[-3.3,-0.7,-1.1,1.2],[2.5,-0.2,-0.5,0.9],[4.9,-0.7,0,0.6],[-5,3.6,0.4,0.3],
   [-0.5,5,0.6,0.1],[5,-5,0.6,0],[-1.8,0.6,0.4,0],[-4.5,2.2,-0.5,0.2],[0.7,-1,-0.4,0],
   [0.9,-0.6,0.1,-0.2],[-0.2,0.4,0.2,0.1],[-0.4,-0.1,0,0.4],[0.2,0.2,-0.1,0.3],[0.1,0,0,-0.2],
   [0,-0.2,0.1,-0.2],[0,0.3,0,0],[-0.5,0,0,0.1],[-0.1,0,0,0],[0.4,0.2,0,0],
   [0.4,-0.2,0.1,0],[-0.7,0.2,0.1,0],[-0.5,0.1,0,0],[-0.2,0,0,-0.2],[-0.8,-0.1,-0.1,-0.2],
   [-0.2,-0.5,0.1,0.2],[1.5,-0.3,0,0.5],[5,1.1,-0.1,-0.4],[5,0,0,-2.4],[5,-1.6,0.4,-4],
   [5,-3.1,0.5,-4.5],[5,-3.5,0.2,-4],[3.1,-0.9,-0.1,-2.7],[0.5,-0.1,-0.1,-1.3],[0,0,0,-0.4],
   [0,0,0,-0.1],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0]
  ]
 },
 present:{
  leg:[
   [0,0.8,2.6,1.3],[-1.9,-0.4,15.5,3.7],[-4.3,-3,9.4,-7.8],[-1.2,0.1,1,-8.7],[0.3,0.5,-2.3,-5.2],
   [0.2,1.7,-6.8,-3.8],[-1.7,0.8,-17.5,1],[-2.3,-5.8,-23,2.4],[-3.5,-5.4,-23,1.5],[-6.6,2.5,-23,-0.5],
   [-7,15.2,-23,0.2],[-5.5,23,-23,2],[-0.4,23,-23,3.5],[1.5,23,-16.4,0.5],[-4.6,23,9.5,-1.5],
   [-9.2,23,18.2,14.3],[-10.7,23,8.3,17],[-14.9,23,-22.1,4.6],[-17.6,5.6,-22.9,0.5],[-11.6,0.7,-6.9,0],
   [-2.1,0,-1.1,0],[-0.2,0,-0.1,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]
  ],
  shoe:[
   [4.4,18,7.1,-14.9],[-2.7,18,0.6,-7.7],[-4.4,18,-2.9,2.7],[1.2,18,-7.7,16.8],[8.1,5.5,-10.8,18],
   [3.3,-3,-8.4,6.6],[-0.2,-0.4,-2.3,0.8],[0.1,0,-0.3,0],[0,0,0,0],[0,0,0,0]
  ],
  hem:[
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0.1,0,0.2,-0.1],
   [1.3,-0.7,2.4,-1.4],[7.5,-4.2,14.1,-7.9],[10.1,-4.5,17,-17],[-0.1,3.2,17,-17],[-3.4,2.8,12,7.2],
   [-2.9,-2.4,1.7,6.8],[-2.2,1.2,0.3,-1.1],[-0.5,0.6,0,-0.1],[0,0,0,0],[0,0,0,0]
  ],
  head:[
   [5,-5,-0.6,-1],[5,-5,-1.2,-0.1],[-3.2,1.1,-1.6,0.6],[-5,5,-1.7,1],[-5,1.6,-1.4,0.9],
   [-5,0.7,-0.9,0.6],[-4.7,0.4,-0.3,0.2],[1.2,0,1.1,-1],[2,-1.2,0.3,-0.5],[1.4,-1,-0.3,0.2],
   [-0.4,0.5,-0.2,0.5],[-1.6,1.5,0.3,0.2],[1.3,-1.2,0.4,-0.4],[0.1,-0.1,0.1,-0.4],[-0.3,0.1,0.1,0.2],
   [-0.6,0.3,0.2,0.4],[-0.4,0.8,-0.2,0.1],[1.1,0.1,-0.8,0],[2,-3.1,-1.2,-0.2],[0.9,-3,-1,-0.4],
   [-1.5,3.7,0.1,-0.3],[-5,5,0.9,0.5],[0.9,-3.2,0.3,1],[5,-5,-0.5,-0.3],[5,-1.2,-0.5,-2.3],
   [-0.3,0.3,-0.3,-3.4],[-1.9,-0.1,-0.3,-3.3],[-0.9,0.4,-0.4,-2.3],[-0.6,0.3,-0.5,-1.1],[0.1,0.6,-0.1,-0.3],
   [-0.6,0.5,1.3,0],[-1,-3.7,3.2,0.1],[4,-5,4.2,0.1],[4.6,-2.6,4,0],[0.8,-0.4,2.8,0],
   [0.1,0,1.4,0],[0,0,0.5,0],[0,0,0.1,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0]
  ]
 },
 child:{
  leg:[
   [0,0,0,0.6],[-0.2,0,1.1,8.3],[-1.6,0,0.6,3.8],[-7,0.9,0.3,-0.9],[-9.2,4.7,0.7,-1.3],
   [-7.7,6.1,0.7,-1.2],[0,3.6,0,0.1],[2.2,-8.8,-0.8,0.5],[1.4,-9.6,-3.8,0],[-0.4,0.4,-9.4,-0.7],
   [-0.4,3.4,-7.6,0.4],[-0.1,-3,-4.2,0.9],[0.1,-0.4,-2,-1.7],[0.4,-0.1,-5.6,-1.7],[-2.9,-0.3,-12.2,6.7],
   [-16.4,10,-23,18.6],[-15.7,18.1,-21,15.8],[-3.9,12.1,-4.6,3.2],[-0.6,2.7,-0.6,0.4],[0,0.3,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]
  ],
  shoe:[
   [12.6,-12.7,7.1,-18],[-7.5,6.4,-5.8,-3.7],[-4.1,6.5,-3.6,1.4],[5.8,1.4,-4.6,17.2],[12.3,-4.6,-4.3,18],
   [15.7,-11,-1.1,8.4],[18,-13.9,-0.2,1.1],[18,-15.4,0,0.1],[15.7,-14.1,0,0],[1.5,-8.1,0,0]
  ],
  hem:[
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0.6,-0.7,0.7,-0.3],[4.5,-5.2,5.4,-2.3],
   [16.7,-17,17,-8.6],[13.3,-17,12.9,-0.3],[12,-16.8,3.1,12.7],[6.5,-9,3.2,9],[-13.9,13.7,6.8,-1.9],
   [-10.9,13.3,6.3,-5.3],[-0.6,0.8,1.6,-1.7],[0,0,0.1,-0.1],[0,0,0,0],[0,0,0,0]
  ],
  head:[
   [1.6,5,0.6,-2.4],[5,5,1.3,-2.6],[5,-5,1.7,-2.5],[5,-5,1.8,-2.2],[5,-5,1.6,-1.7],
   [5,-2,1.1,-1],[5,1.3,0.6,-0.4],[5,0.4,-0.5,0.6],[5,-5,-0.4,0.1],[5,-5,-0.2,-0.2],
   [4.4,-5,-0.1,-0.3],[1.6,-2.6,-0.1,-0.2],[-0.3,0.4,-0.1,-0.2],[-0.7,0.7,0,-0.3],[-0.3,0.1,0.3,-0.3],
   [-0.1,-0.1,0.3,0],[-0.8,1.1,-0.1,0.5],[-2.2,1.7,-0.5,0.7],[0.3,-0.7,-0.3,-0.1],[1.6,-1.6,0.2,-1.1],
   [0.9,-0.1,0.2,-1.1],[0,0.4,0,-0.4],[-0.9,0.8,0.1,0],[-0.4,-0.7,0.1,0.1],[2.1,-1.1,-0.2,-0.2],
   [-0.5,1.1,-0.5,-0.7],[-2,2.1,-0.4,-0.6],[-0.3,0.2,0,0.4],[0.1,-0.2,0.3,1],[0.6,-0.5,0.3,0.6],
   [0.1,-0.4,0.2,-0.4],[-0.5,-0.1,0.3,-1.8],[0,-0.7,0.3,-3.2],[0.6,-0.9,-0.2,-3.5],[-0.2,1,-1,-2.6],
   [-3.2,3.1,-1,-1.2],[0.7,-0.4,0,-0.4],[2.4,-1.4,1.7,-0.1],[3.7,-1.4,3.1,0],[4.6,-1.4,3.1,0],
   [-1,-0.7,1.9,0],[-0.4,1.1,0.7,0],[-2.8,5,0.2,0],[-5,5,0,0],[-5,3.5,0,0],
   [0,0,0,0]
  ]
 },
 nurse:{
  shoe:[
   [5.3,-4.7,-5.2,-5.9],[-1.8,2.9,-0.8,-5.1],[-3.1,2.8,0.1,-11.7],[2.3,-6.3,-2.4,-7.9],[7.4,-14.6,-2.4,11.7],
   [8.3,-15.5,-3,14.1],[4.8,-9.4,-2.2,2.4],[0.9,-2,-0.5,0.2],[0.1,-0.2,0,0],[0,0,0,0]
  ],
  head:[
   [-5,-0.9,1.5,-1.7],[0,-1.5,1.2,-1.5],[0.2,-1.5,0.9,-1.2],[-0.1,-0.9,0.5,-1],[0.3,0.2,0.3,-0.7],
   [-0.2,0.8,0,-0.5],[-0.6,1.3,-0.3,-0.3],[-1.1,2,0.4,0.2],[0.4,0.6,-0.5,-0.9],[2.3,-3.8,-2.5,-1],
   [1.2,-3.4,-3.7,-0.4],[0.2,-0.6,-3.2,0.3],[-1.5,1.5,-1.7,0.5],[-0.2,0.8,-0.6,0.1],[2.1,-2.7,0.1,-0.2],
   [1,0,0.4,-0.3],[-0.8,2,0.3,-0.2],[-1.4,-1.1,-0.1,-0.2],[0,-1.1,-0.3,-0.2],[0.4,0.4,-0.1,-0.1],
   [-0.5,0.9,0,0.1],[0,0.4,-0.1,0.1],[1.1,-0.9,-0.1,-0.1],[0.6,-1.4,0.3,-0.1],[0.2,-1.4,0.5,0.2],
   [-0.6,0.4,0.2,0.1],[-1.8,2.9,-0.5,-0.5],[-0.6,2,-0.8,-0.8],[1.5,-0.8,-0.5,-0.4],[2.3,-3.2,0.5,0.2],
   [-0.1,-0.3,1.6,0.5],[-3.3,2.1,1.5,-0.2],[-1.1,0.3,0.5,-1.2],[2,-0.2,0.5,-1.4],[1.5,-0.6,1.2,-0.9],
   [0.3,-0.1,1.2,-0.3],[0,0,0.6,-0.1],[0,0,0.2,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0]
  ]
 },
 driver:{
  leg:[
   [0,-0.3,0.8,0],[0,-7,5.6,-0.4],[-0.3,-6.4,2.7,-0.3],[-1.9,-0.6,1.2,-1.6],[-2.7,1.4,-3.8,-0.5],
   [-2.4,2.6,-4.7,0.1],[-0.9,1.8,0.1,-0.1],[-0.2,-2.9,1.3,-0.1],[1.1,-3.4,1.1,0],[2.2,-0.7,0.2,-0.8],
   [-3,2.8,-0.2,2.6],[-9.9,9.6,-0.3,7.2],[-6.6,9.7,-0.3,5.3],[-1.4,2.9,-0.2,1.1],[-0.2,0.4,0,0.1],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]
  ],
  shoe:[
   [1.9,0,17.5,-15.6],[-2.5,5.6,7.6,-1.5],[0.4,9.1,-3.7,4],[13,4.7,-7.6,7.1],[18,-5.9,-5.9,18],
   [16.8,-7.5,-1.6,18],[5.4,-4.2,-0.3,5.4],[1.2,-1.1,0,0.7],[0.2,-0.2,0,0],[0,0,0,0]
  ],
  hem:[
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0.3,-0.9,0.5,-0.3],
   [3,-5.5,3.9,-2.5],[9.6,-14,11.6,-7.8],[0.2,-8.8,3.2,-0.8],[-6.3,0.1,-3,2.2],[-6.1,0.6,0.5,-6.3],
   [2,-0.1,0.1,-7.7],[8.5,0.8,-0.8,-1.7],[-4,2.4,0.4,0.9],[-9.4,-3,0.1,-0.4],[9.8,-9.6,-0.7,1.2],
   [3.7,-5.1,-0.8,0.3],[0.1,-0.4,-0.1,-1.5],[0,0,0,-0.3],[0,0,0,0],[0,0,0,0]
  ],
  head:[
   [-2.2,5,1.1,-1.9],[2.7,5,1.3,-1.3],[5,-2,1.3,-0.9],[2.9,-2,0.9,-0.6],[0.6,-0.7,0.2,-0.8],
   [-2.2,0.7,-0.4,-1.2],[-3.4,1.5,-0.7,-1.7],[1.6,-0.8,-1.6,-3.2],[3.6,-2.7,0.4,-2.2],[2.4,0.3,1,-1.7],
   [0.4,2,-0.3,-2.5],[-0.9,-0.9,-0.9,-3.7],[-1.6,0.6,-0.4,-3.7],[-1.2,1.2,-0.3,-1.6],[0.3,-0.3,-0.8,1.6],
   [1.8,-1.2,-0.4,3.8],[1.8,-0.3,-0.1,3.9],[-0.6,3.1,-1,2],[-3.4,2.1,-1.7,-0.5],[-1.2,-3.3,-0.9,-1.2],
   [1.3,-2.8,0.2,0.1],[-0.4,0.2,0.6,1.1],[-0.4,0.5,0.1,0.3],[0.4,-0.7,-0.4,-0.9],[1.5,-0.4,-0.7,-1],
   [1.9,-1.4,-0.9,-0.4],[0.8,-0.7,-1.1,0.3],[-0.6,0.4,-0.7,1.2],[-2,1.7,0.4,1.7],[-3.5,3.9,1.5,0.3],
   [-0.8,0.9,1.5,-2.3],[3.7,-4.3,0.8,-3.8],[4,-3.5,0.3,-3.5],[0.8,-0.7,0,-2.1],[0.1,0,0,-0.8],
   [0,0,0,-0.2],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0]
  ]
 },
 watchman:{
  leg:[
   [0,0,1.1,1.5],[-2.2,2.7,6.1,16.2],[-5.4,8.9,3.5,8],[-2.2,3.8,0.1,0.2],[2.3,-2.5,-2.2,-3],
   [2.8,-2.1,-2.8,-3.7],[-0.4,-1.2,-1.9,-0.3],[-1.2,2.3,-1.4,0.6],[-0.7,2.5,-0.1,0.6],[0.4,0,1.9,0.1],
   [0,-0.7,-0.7,0.1],[-0.4,0.9,-5.3,-0.1],[0.2,0.5,-10.7,0.4],[0.7,3,-6.6,-2.5],[-1.1,10.3,-1.9,-7.6],
   [-2.5,23,-0.7,4.6],[-8.4,23,-0.2,19.6],[-16.2,23,0.4,23],[-18.3,23,-6.3,23],[-23,23,-23,23],
   [-23,23,-23,23],[-23,23,-22,10],[-8.2,10.2,-4,1.5],[-1.1,1.5,-0.5,0.1],[0,0,0,0]
  ],
  shoe:[
   [-10.6,2.7,-5.2,-18],[-5.2,7.1,3.9,-18],[0.9,1.2,2.4,-15.8],[11.8,-14.4,-6.9,-11.6],[12.8,-18,-13.4,-6.6],
   [5.7,-12.8,-5.9,-0.9],[1.1,-5.9,-1.1,0.3],[0.5,-2,-0.1,0],[0,-0.3,0,0],[0,0,0,0]
  ],
  hem:[
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0.1,0],[0,0,1,0],[0,0,7,-0.8],
   [0,0,17,-2.9],[0,0,5.8,-1.4],[0,0,0.1,-0.3],[0,0,0,0],[0,0,0,0]
  ],
  head:[
   [0.9,-3.1,-4.2,-0.7],[-3.8,1.1,-3.8,-0.7],[-5,0.5,-3.3,-0.6],[-4,3.1,-2.6,-0.4],[2.5,0.5,-1.8,-0.1],
   [3,-4,-1,0],[-1.6,-1.1,-0.4,-0.1],[-1.9,2.2,0.8,-1],[1,1.6,0.7,-0.6],[1.4,-1.7,0.3,0],
   [-0.4,0,0,0.3],[-2.1,2.9,0,0.2],[1.3,-1.4,0,0],[0.9,-0.9,-0.1,0],[-0.2,-0.1,-0.2,0],
   [-0.5,0.8,-0.2,-0.2],[-0.7,0.8,-0.2,-0.3],[1.3,-1.1,0,-0.2],[1.2,-1.3,0.4,-0.4],[-1.7,1.7,0.4,-0.6],
   [-0.2,-0.2,-0.3,0],[-0.3,-0.4,-0.9,0.3],[0.7,-0.2,-0.6,-0.7],[-0.1,0.4,-0.1,-1.3],[-0.7,1.5,0.3,-0.5],
   [0.5,-0.4,1.1,0.2],[-0.4,-0.1,2.4,0],[-0.5,0.4,3.9,-0.6],[0,-0.4,4.7,-0.5],[0.3,-2.3,4.9,0],
   [3.5,-5,5,0],[5,-5,5,-0.6],[5,-5,4.9,-1.3],[0.9,-1,4.6,-1.3],[0.1,-0.1,3.6,-0.7],
   [0,0,2.1,-0.3],[0,0,0.8,-0.1],[0,0,0.2,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0]
  ]
 },
 reader:{
  leg:[
   [0,0,0,1.9],[-4.7,2.4,2,14.5],[-9,7.8,1.6,5.2],[-3.8,3.1,-0.4,-0.2],[1.4,-2.1,0.6,2.1],
   [2.1,-1.3,0.9,2.1],[0.3,-1,-0.3,-0.2],[-0.2,0.5,-0.6,-0.8],[-0.3,0.8,0,-0.6],[-0.1,0,0.7,0.2],
   [0,0.1,0.1,0.9],[-0.1,0.9,-0.3,0.1],[-0.5,0.1,-0.1,-0.7],[0.7,-0.7,0.6,8.8],[0.4,0,-1.2,23],
   [-1.9,3,-4.5,23],[-1.8,2.9,-0.8,23],[-0.7,-2.2,5,23],[0.5,-5.2,4.6,23],[4.4,-8.3,5,23],
   [4.7,-15.5,0,23],[1.9,-13.8,-23,13.1],[0.4,-4.1,-23,2.1],[0,-0.6,-23,0.2],[0,0,-0.6,0]
  ],
  shoe:[
   [-15.6,18,-9.9,11.9],[-6.2,7.3,1.6,5.2],[4.1,-6,0.9,-9],[10.4,-10.4,-1.4,-18],[14.8,-10.7,0.1,-18],
   [11.9,-4,1.5,-7.1],[3.5,2.5,0.4,-1.2],[0.6,0.4,0,-0.1],[0,0,0,0],[0,0,0,0]
  ],
  hem:[
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0.6,0.3],[0,0,4.6,2.5],
   [0,0,17,11.5],[0,0,6.7,6.3],[0,0,1,1],[0,0,0,0],[0,0,0,0]
  ],
  head:[
   [-5,5,-2.6,1.2],[-5,5,-2.5,0.7],[-4.1,5,-2.2,0.3],[-1.3,1,-1.7,0.1],[0,-0.3,-1.1,-0.1],
   [0.3,-0.7,-0.5,-0.2],[0.2,-0.6,0,-0.3],[0.3,-0.4,1.1,-0.8],[1.5,-0.3,0.1,-0.6],[1.2,-0.2,-0.7,-0.2],
   [-2,0.4,-0.6,0.1],[-1.8,1.7,0,0.4],[1.8,-0.8,0.4,0.3],[0.3,-1.1,0.3,0],[-0.6,0,-0.2,-0.1],
   [0.3,0.1,-0.3,-0.1],[-0.2,0,-0.1,-0.2],[-0.8,1.3,0,-0.2],[0.4,0,0,0],[0.9,-1.3,-0.1,0.3],
   [-0.1,-0.4,-0.1,0.2],[-0.4,0.5,0.1,0.1],[0,0.3,0.3,0],[0,-0.1,0.2,-0.2],[-0.3,-0.6,-0.1,-0.3],
   [-0.1,0.4,-0.4,0.1],[1,1.4,-0.5,0.6],[0.3,-0.6,-0.5,0.5],[-1.3,-1.1,-0.7,0],[-1.6,-0.1,-0.3,-0.4],
   [0.6,1.2,1,-0.6],[3.2,-0.8,2.2,-0.4],[0.8,-0.5,1.9,-0.2],[0.1,0,1,-0.1],[0,0,0.3,0],
   [0,0,0.1,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0]
  ]
 },
 patron:{
  leg:[
   [0,0,0.9,-0.2],[1.5,-3.3,5.9,-18.2],[2.3,-5.5,3.4,-23],[0.8,-2.7,0.4,-23],[-2.2,1.1,-2.9,-12.6],
   [-2.3,2,-3.5,-7.2],[0.1,1.6,-0.2,-2.4],[0.6,-1.6,0.6,0],[0.4,-2,0.5,0.4],[-0.5,0,-0.3,0],
   [0,0.6,0.2,0.1],[0.3,-0.6,0.6,0.1],[-0.3,0,-1,-1.7],[1.1,-0.1,6.7,1.5],[0.9,-0.4,23,21.1],
   [-8.5,-2.3,23,23],[-19.9,-0.9,23,23],[-23,11,14.8,23],[-23,17.2,7.6,23],[-13.3,20.9,-12,6.3],
   [-2,23,-14.5,0.8],[-0.2,23,-7.3,0],[0,7.6,-1.1,0],[0,1,-0.1,0],[0,0,0,0]
  ],
  shoe:[
   [-18,18,-18,-18],[-6.1,6.4,-1.9,-18],[6.6,-5.8,1.2,-18],[6.5,-11.6,-2.7,-13.6],[5.7,-14.3,-6.7,6.4],
   [3.8,-12.9,-3.4,3.8],[1.2,-7.4,-0.7,0.3],[0.3,-2.1,0,0],[0,-0.3,0,0],[0,0,0,0]
  ],
  hem:[
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0.1,0],[0,0,1.3,-0.8],[0,0.1,8,-4.9],[0,0.7,16.7,-8.8],
   [0,0.6,5,-1.5],[0,0.1,0.5,1.3],[0,0,-0.3,0],[0,0,0,0],[0,0,0,0]
  ],
  head:[
   [5,-5,2.1,4.7],[5,-5,1.2,4.5],[5,-4.3,0.4,4.3],[-2.9,5,-0.4,4.1],[-4.5,5,-0.9,3.6],
   [-0.1,-0.2,-1.4,3],[2.8,-3.1,-1.9,2.2],[2.8,0.6,-2.3,0.9],[0.1,1.2,-4,-0.3],[-4.5,1.3,-4.6,-0.7],
   [-5,5,-4.1,-0.4],[-1.9,5,-2.4,0.1],[2.6,-2.2,-0.2,0.1],[0.9,-3.6,0.8,0],[0.2,1.1,0.4,0.1],
   [0.3,-0.3,-0.3,0.1],[-0.2,-0.4,-0.6,-0.3],[-2.1,1.3,-0.6,-0.4],[-0.6,1.3,-0.9,-0.1],[0.7,-0.2,-0.8,0.3],
   [1.7,-1.2,0.1,0.4],[0.6,-0.7,0.9,0.3],[-1,0.3,1,0.4],[0.2,0.3,1.6,0.7],[0.5,0,2.7,0.7],
   [0,-0.5,2.8,-0.5],[0,-0.1,1.7,-2.6],[0,0,0.6,-4.2],[0,0,0.1,-4.3],[0,0,0,-3.3],
   [0,0,0,-1.8],[0,0,0,-0.6],[0,0,0,-0.1],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0]
  ]
 },
 matron:{
  leg:[
   [0,0,-0.6,0],[-3.6,2.8,-3.2,7.6],[-15.6,16.3,-5.5,23],[-11.4,22.4,-5.1,20],[-0.7,5.4,5.8,-0.7],
   [0.8,-3.3,6.2,-5.5],[-1.4,-3.2,-2.5,-2.4],[-0.7,-1.7,-3.3,-2],[2.5,-1.1,2.2,-1.2],[-1.4,2.2,-1.4,1.5],
   [-5.6,8.7,-8.3,3.8],[-3.5,8.3,-7,2.3],[-0.8,2.3,-1.6,0.4],[0,0.3,-0.3,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]
  ],
  shoe:[
   [-14.6,17.4,-18,-12.2],[-7.8,7,-11.1,-18],[4.1,-0.5,5.5,-18],[5.1,-0.7,8.3,-18],[11.8,-18,5,-7.6],
   [14,-18,1.2,18],[7.8,1.5,0.2,18],[0.6,12.3,0,4.6],[0.2,2.7,0,0.6],[0,0,0,0]
  ],
  hem:[
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0.6,-0.6,0.4,-0.3],[4.7,-5.1,1.3,-1.5],
   [17,-17,2.7,-0.3],[17,-17,2,8.9],[14.2,-7.2,-6,10.4],[3.8,1.3,-9.1,10.7],[4.7,-0.3,-3.9,3],
   [4.8,1.9,-3.3,3.8],[3.9,1.6,-2.8,3],[2.3,0.4,-1.7,2.1],[0.9,0.1,-1.4,1.6],[1.7,-0.1,-1,1.1],
   [3,-1.5,0,0.5],[0.8,-0.5,0,0.1],[0,0,0,0],[0,0,0,0],[0,0,0,0]
  ],
  head:[
   [5,-5,-2.9,1.9],[4.3,-5,-2.4,1.4],[-5,5,-1.8,0.9],[-5,5,-1.2,0.6],[-5,2.5,-0.5,0.4],
   [-5,1.7,0,0.1],[-1.3,0.7,0.4,-0.1],[0.9,-0.6,1.5,-1.6],[5,-1.8,-0.2,-0.6],[5,-4.6,-0.8,0.5],
   [-2.8,-1.5,0.2,0.5],[-5,5,1.1,0.2],[-5,4.8,0.8,0.2],[0.8,0.3,-0.1,-0.1],[1.4,-5,-0.6,-0.4],
   [-1.2,-5,-0.4,-0.1],[0.5,-5,0.1,0.3],[0.5,-1.4,0.3,0.2],[-0.3,-0.1,0.1,-0.3],[-0.4,0.4,0,-0.3],
   [-0.2,0.2,0.1,0],[0.2,0.2,0,0.3],[1.6,0.5,-0.5,0.2],[0.2,0.1,-0.5,0],[-1,-0.6,0.1,0],
   [-0.3,1.4,0.3,-0.1],[-1.1,2.5,-0.2,-0.3],[0.1,-2.3,-0.5,-0.2],[2,-3.1,0.7,0.1],[0.6,-1.7,2.8,0.3],
   [0.2,-0.6,4.3,0.2],[0,1.3,4.9,-0.3],[-2.4,2.3,4.9,-0.6],[0.6,-0.6,4.6,-0.5],[2.4,-2.1,3.5,-0.2],
   [0.4,-0.4,2,0],[0,0,0.8,0],[0,0,0.2,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0]
  ]
 },
 guest:{
  leg:[
   [0,0,0.1,0.6],[-1.8,2.8,1.4,8.9],[-4.4,9.3,0.6,4.2],[-1.3,3,-0.2,0.3],[0.8,-2.4,-0.5,-0.7],
   [0.9,-0.1,-0.3,-0.9],[-0.3,0.2,0.1,0],[-0.6,-0.9,0.3,0.1],[0,-0.9,0.1,0],[0.7,0,0,-0.2],
   [-0.3,0.2,0.1,0.2],[-0.9,0,0.1,0.3],[0.6,0,0.1,-0.3],[-1.2,-0.2,-1.6,-0.5],[-0.3,1.8,-0.5,-0.9],
   [8.8,-6.6,5.6,1.1],[5.6,-7,5.6,13.1],[-3,7,3.5,23],[-7.5,14.2,-3.7,23],[-23,18,-23,23],
   [-23,23,-23,23],[-9.8,23,-17.4,16.3],[-1.5,6.5,-3.2,2.6],[-0.1,0.8,-0.3,0.2],[0,0,0,0]
  ],
  shoe:[
   [-8.5,10.8,-13.1,9.2],[-4.3,8.3,0.6,5.6],[4.9,-3.1,1.8,-5.8],[12.7,-12.6,-1,-12.2],[10.4,-12.6,-0.4,5.2],
   [2.9,-6.8,0,9.6],[-0.1,-2.7,0,1.8],[0.2,-0.9,0,0.2],[0,-0.1,0,0],[0,0,0,0]
  ],
  hem:[
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0.2,0,0.8,-0.4],[2.2,0.3,5.8,-3.3],[12.5,2.1,17,-13.2],[16.7,10.5,17,-12.7],
   [7.5,10.4,17,-0.4],[0.1,3.2,5.1,-0.1],[0,0.2,0.5,-0.6],[0,0,0,0],[0,0,0,0]
  ],
  head:[
   [0.7,-5,-2.6,-1.9],[-5,4.5,-2.2,-1.4],[-1.6,4.4,-1.9,-1],[-0.5,0.9,-1.5,-0.5],[0.5,-3.4,-1.1,0],
   [2.2,0.7,-0.7,0.2],[-0.5,0.7,-0.4,0.2],[-0.8,-0.2,0.9,-0.3],[0.4,-0.3,-0.1,-0.4],[0.4,-0.4,-0.9,-0.2],
   [-0.7,1,-0.8,0],[-1.8,2.5,-0.1,0.2],[1.9,-1.9,0.2,0.3],[0.5,-1.2,0.2,0.1],[-0.4,0.9,0,-0.1],
   [-0.1,-0.3,-0.1,-0.1],[0.2,-0.2,-0.1,-0.1],[-0.7,0.9,-0.1,-0.1],[-0.1,0.1,-0.1,0],[0.5,-0.2,-0.1,0],
   [0,0,0,0],[0.4,-0.4,0.1,-0.1],[-0.6,-0.2,0,0],[-0.1,0,-0.3,0],[1.1,1,-0.4,-0.1],
   [-0.2,0.7,0.3,0],[-1.4,-1.4,2,0.2],[-0.1,0.6,3.8,0.2],[-0.6,2.4,4.7,-0.4],[-0.6,-0.7,4.9,-1.3],
   [1.7,-5,4.6,-1.5],[2.1,-5,3.6,-1],[0.4,-1.4,2.1,-0.4],[0,-0.2,0.8,-0.1],[0,0,0.2,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0]
  ]
 },
 socialite:{
  leg:[
   [0,0,0.7,0],[-5.1,2.8,2.7,8.7],[-23,17.1,-1.9,23],[-23,23,-8.4,23],[-23,23,1.4,7.9],
   [-23,23,2.1,-1.2],[-22.1,23,-16.6,2.7],[-21.1,20,-23,7.6],[-19.2,19.6,-23,15],[-19.8,20.9,-23,15.6],
   [-22.4,23,-23,11.6],[-23,23,-23,6.7],[-23,21.6,-23,4.1],[-5.8,4.5,-5.9,0.6],[-0.7,0.6,-0.7,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]
  ],
  shoe:[
   [-18,18,-4.9,-12.4],[-4.2,5.8,-1.6,-18],[3.6,-5,3,-18],[2.6,-2,4.9,-18],[8.7,-6.7,3.5,0],
   [8.8,-10.9,0.9,18],[-3.4,-1.3,0.1,18],[-15.2,10.5,0,4.6],[-6,4.9,0,0.6],[0,0,0,0]
  ],
  hem:[
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0.2,-0.2,-0.4,0],[1.5,-2.1,-3.4,-0.5],
   [6.4,-13.4,-17,-4.1],[6.6,-17,-17,-1.7],[-2.9,-17,-17,12.4],[-6.7,-17,-17,14.5],[-3.7,-17,-17,6.2],
   [-2.9,-17,-11.5,4.7],[-5.2,-16.4,-4.8,5.5],[-10.8,-10.4,1.3,4.5],[-17,-2.9,6.4,5],[-17,2.4,10,5.3],
   [-6.6,2.4,8.3,2.6],[-0.4,0.2,2.8,1.4],[0,0,0.4,0.2],[0,0,0,0],[0,0,0,0]
  ],
  head:[
   [-4.7,5,-2.6,0.8],[-5,5,-2,0.7],[-1.7,5,-1.4,0.6],[-0.2,-0.9,-1,0.4],[0.4,-1.7,-0.7,0.3],
   [0.5,-0.4,-0.5,0.3],[0.6,0,-0.3,0.4],[0.6,0.3,-0.1,1.6],[0.1,0,1.1,0.5],[0,-1.1,0.8,-0.4],
   [0.3,-0.6,-0.9,-0.5],[0,1.6,-1.8,-0.1],[-1.6,1.6,-1.2,0.4],[-0.5,-0.5,-0.5,0.4],[1.5,-1.3,-0.2,-0.1],
   [-0.1,0,0.1,-0.4],[-1.1,1.2,0.3,-0.2],[0.1,0.4,0.1,0],[0.1,-0.5,-0.2,0.1],[-0.4,-0.8,-0.3,0.2],
   [0.3,0,-0.2,0.2],[0.9,0.5,-0.3,-0.1],[0,0.6,-0.5,-0.4],[-0.8,0,0.1,-0.2],[0.1,-1.1,1.6,0.4],
   [0,-0.3,2.4,0.7],[-0.1,0.4,2.1,0.3],[0.5,0.8,1.1,-0.4],[-0.4,1.1,0,-0.4],[-1.2,-1.3,-0.7,0.2],
   [1.3,-1,-0.3,-0.4],[0.8,0.6,1.2,-2.1],[-2.1,1.4,2.9,-3],[-2,0.6,3.3,-2.3],[2.5,-0.8,2.4,-1.1],
   [0.7,-0.4,1.1,-0.3],[0.1,0,0.4,-0.1],[0,0,0.1,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
   [0,0,0,0]
  ]
 }
};
// [height, negative X, positive X, negative Z, positive Z], in mm.
const castCuts={
 waitress:[
   [0,-42,42,9.7,42],[20,-35,42,4.4,-19.6],[40,26.9,20,-7,-42],[60,42,-36.2,-25.7,-42],[80,42,-42,-32,20.5],
   [100,42,-42,-16.9,42],[120,41,-41,2.4,59],[160,34.6,6.7,9.7,21.5],[200,31.3,19.4,15.1,2.2],[240,35.1,2.3,18.4,2.7],
   [280,34.1,-18.5,15.8,3.2],[320,29.2,-7.8,7.3,6.3],[360,24.1,4.9,-21.9,13.9],[400,19.4,5.1,-50.4,21.7],[440,15.4,12.8,-57,24.9],
   [480,15.5,-3.8,6.3,10],[520,4.4,1.3,7.6,24.1],[560,3.6,4.4,8,22],[600,5.2,6,7,21],[640,-14.9,18.4,6.1,26],
   [680,-36.8,39.5,3.8,35.1],[720,-40.7,41,3.7,47.1],[760,-41,41,-0.7,35.6],[800,-41,41,-4.6,-18.3],[840,-41,41,-5.4,-29],
   [880,-41,19.7,-9.2,-39.1],[920,-38.2,7.3,-5.8,-59],[960,-27.9,5.5,10.2,-59],[1000,-19.7,5.8,42,-59],[1040,-20.7,9.2,59,-59],
   [1080,-24.9,15.1,59,-59],[1120,-28,20.8,59,-42.3],[1160,-17.5,11.7,59,-29.9],[1200,-7.7,1.9,59,-3.4],[1240,-18.1,8.6,52.5,-1.1],
   [1280,-4.4,7.3,33.8,-2.6],[1320,-0.1,-8.7,18.2,5.3],[1360,-10.4,2.8,6,8.1],[1400,-7.1,4,4.9,3.2],[1440,-15.6,11.5,11.6,-1.1],
   [1480,-23.9,23.8,24.4,-32.8],[1520,-7.4,5.9,26.3,-22.3],[1535,-4.8,2.8,21.8,-15.5],[1550,-11,10.3,13.9,-8.3],[1565,0.8,-2.3,5.9,-1.5],
   [1580,0.3,-3.8,-0.6,9.3],[1595,1.8,-1.2,1.7,4],[1610,1.4,1.8,-7.8,-0.5],[1625,-4.6,3.4,-4.8,-0.1],[1640,3.9,-1.9,0.3,0.6],
   [1655,0,-1.3,0.7,0.6],[1670,-3.9,1.7,-0.1,-0.9],[1685,2.1,-0.7,0.6,-1.3],[1700,-0.2,1.6,0.6,0.1],[1715,-0.7,0.7,-4.8,0.3],
   [1730,-0.3,-0.6,-2.3,-1.3],[1745,-0.2,2.6,0.5,-1.7],[1760,0.6,0,1,-0.2],[1775,3.4,-4.3,1.1,-1.8],[1790,3.3,2.5,3.9,-14],
   [1805,-6.6,-4.2,10.6,-19.5],[1820,-15.7,11.3,13.4,-18.8],[1835,-13.3,11.1,10.3,-14.8],[1850,-8.1,6.8,6,-9.6],[1865,-4.1,3.3,2.9,-5.2],
   [1880,-1.4,1,1.1,-2.2],[1895,0,0,0.3,-0.6]
  ],
 mother:[
   [0,-42,42,-12.4,42],[20,-42,42,0.5,13.6],[40,10.3,6.8,-8.7,-42],[60,42,-40.8,-33.7,-42],[80,42,-42,-41.3,35.2],
   [100,42,-42,-24.5,42],[120,41,-41,-9.6,59],[160,1.7,-1.1,-5.3,29.9],[200,-5,14.8,2,13.3],[240,21.2,7.4,10.9,10.8],
   [280,14.6,-3.7,6.5,16.9],[320,-18.7,14.1,-14.4,32],[360,19.1,2.7,-4.9,12.5],[400,14.5,-35.9,11.1,-21],[440,-19.6,-7.9,-16.5,22.7],
   [480,-11,-11.2,-15,9.2],[520,-10.7,-19.1,-22.2,15],[560,-16.5,26.7,-25.9,16.5],[600,-17.9,41,-34.9,18.7],[640,-21.8,41,-39.4,21.9],
   [680,-21.3,41,-42.3,23.5],[720,-20.3,41,-42,20],[760,-37.8,41,-43.1,29.3],[800,-41,41,-53.6,35.6],[840,-41,41,-59,1.8],
   [880,16.7,-9,-59,-46.9],[920,16.4,-23.6,-59,-35.1],[960,7.3,5.5,-54.1,-5.1],[1000,-2,12.7,-46.7,31.7],[1040,-6.8,15.8,-38.5,49.3],
   [1080,-11.8,14,-25.2,38.3],[1120,-18.8,19.7,-24.7,35.9],[1160,-17.9,16.6,-18.3,9.3],[1200,-16,10.1,-7.4,-22.7],[1240,-11.6,10,-2.4,-25.5],
   [1280,-7.8,10.1,4.4,-25.8],[1320,-5.3,7.8,9.3,-20],[1360,-3.4,6,7.6,-12],[1400,2.8,1.2,7,2.6],[1440,-1.2,1.6,10.9,1.9],
   [1480,-5,1.2,39,-8],[1520,0.6,1.3,21.8,8.6],[1535,-13.9,25.7,14.7,8.8],[1550,-19.8,20,7.4,7],[1565,-15.2,20,0.5,4.3],
   [1580,-11.6,20,-9.9,0.1],[1595,-9.1,17.7,-2.7,-0.4],[1610,5.8,1,-0.2,-0.3],[1625,10.4,-1.2,0,1.1],[1640,5.1,3.3,0.6,-0.3],
   [1655,8,-4.8,-0.9,0.2],[1670,2.3,4,-0.5,0.5],[1685,-0.7,7.8,1.6,-0.9],[1700,1,3.5,3.2,0.8],[1715,5.9,7.5,0.2,2],
   [1730,-0.6,6.2,-5.8,-1.1],[1745,5.6,4.5,-2.5,-1.3],[1760,5.6,2.6,3.9,0.6],[1775,-0.7,2.4,14.1,-1.9],[1790,0.7,-0.8,19.2,-0.4],
   [1805,12.4,17,19.9,13.2],[1820,11.9,20,18.4,17.9],[1835,7.6,13.4,13.5,13.6],[1850,4,8,8.3,8.4],[1865,1.6,4,4.3,4.4],
   [1880,0.5,1.4,1.7,1.8],[1895,0,0,0.4,0.5]
  ],
 physicist:[
   [0,-42,42,42,33.6],[20,-25.3,29.5,35.5,-0.3],[40,4.7,0.5,5.3,-41.1],[60,32.1,-28.7,-26.7,3.1],[80,42,-42,-42,42],
   [100,42,-42,-32.3,42],[120,41,-41,-26.5,59],[160,27.1,-41,-31.4,22.1],[200,1.9,-2.7,-20.5,-0.8],[240,24.4,-8.7,5.5,-6],
   [280,25.5,-25.9,10.2,-11.8],[320,10.7,-17.9,-4.8,-17.2],[360,14.4,-8.6,11.8,-12.5],[400,14,-7.5,22.3,-0.4],[440,3.6,0.4,8.2,7],
   [480,-4.3,3.4,1.9,12.1],[520,-11.1,1.6,-2.4,15.3],[560,-13.5,-0.9,-5.2,14.9],[600,-16,-1.9,-6.2,15.5],[640,-18.8,-1,-9.9,15.5],
   [680,-17.8,-0.1,-10.8,14.9],[720,-15.6,-0.3,-11.9,13.2],[760,-32.9,-2.9,-12.9,10.5],[800,-41,8.5,-11.7,3.9],[840,-41,-7.3,-13.5,21.3],
   [880,-31.3,-1.1,-13.5,52],[920,-19.3,14.5,-12,45.3],[960,-17.4,2.3,-12.5,-4.3],[1000,-20.1,13.2,-16.3,-10.3],[1040,-21.2,6.3,7.8,29.7],
   [1080,-23.8,1.6,46.3,31.3],[1120,-27,6.2,59,5.7],[1160,-22.2,-31,59,-8.9],[1200,-17.7,-41,59,4.9],[1240,-17.5,-33,44.6,20.5],
   [1280,-13.1,-21.1,24.1,-8.2],[1320,-9.7,-16.5,10.9,-32.2],[1360,-6.9,-9.4,-1.6,-21.1],[1400,0.4,-4.3,-9.8,-9.8],[1440,-6.2,9.1,-7.1,-4.5],
   [1480,-41,37.3,8.8,-5.4],[1520,-18.7,15.6,4.6,1.8],[1535,-3.3,7.6,5.3,1.6],[1550,4.3,8.3,6.2,0.3],[1565,4.5,8,5.8,-1],
   [1580,13,-2.7,4.9,-2.9],[1595,-7.2,6.4,-2.4,0.8],[1610,1,-0.2,-0.8,0.4],[1625,-0.6,0,0.8,0.6],[1640,1.1,1,0.1,-0.6],
   [1655,-0.1,0.1,-0.3,-1.4],[1670,-0.9,0.2,-0.6,-0.4],[1685,1.1,0,-0.4,0.5],[1700,0.5,-0.7,0,0.7],[1715,-3.8,-0.1,0,-0.1],
   [1730,0.5,-1.5,0.1,-0.4],[1745,10.7,-1.8,0.5,2.1],[1760,20,3.3,0,-0.9],[1775,20,-2,0.6,-14.2],[1790,20,-15.1,2,-19.6],
   [1805,20,-19.6,-0.3,-18.8],[1820,14.4,-12.6,-0.7,-14.9],[1835,8.9,-7.1,-0.1,-9.8],[1850,4.7,-3.4,0,-5.5],[1865,1.9,-1.1,0,-2.5],
   [1880,0.4,-0.1,0,-0.8],[1895,0,0,0,-0.2]
  ],
 engineer:[
   [0,-32.4,42,-42,-42],[20,-39.4,42,-27.4,-41.6],[40,-18.9,42,-16.3,-30.7],[60,17.6,9.8,-25.1,-20.6],[80,13.6,-12.4,-24.9,17.3],
   [100,2.4,0.1,-25.9,11.2],[120,1.2,10.3,-26,8.4],[160,-0.7,11.6,-38.7,1.5],[200,-5.1,16.3,-49.7,2.1],[240,-12.4,19.6,-59,12.3],
   [280,-16.7,22.8,-59,18.2],[320,-18.2,24.3,-59,19.2],[360,-19.7,25.4,-59,17.7],[400,-32.5,41,-59,26.3],[440,-41,41,-59,23.9],
   [480,2.6,-8.2,-8.9,-4.7],[520,8.3,-16.3,0.5,15.5],[560,-0.1,-8.9,-1.6,19.7],[600,-1.4,-7.3,0,6.9],[640,-1.3,-2.6,-3.3,5.2],
   [680,-2.6,-0.1,-3.4,15.2],[720,-4.9,4.6,-5.4,23.7],[760,-10.4,2.9,-5.7,23.3],[800,-18.9,-10,-7.2,-9.5],[840,-24.6,-0.7,-7.7,-38.4],
   [880,-20.3,0.6,-8.3,-19.1],[920,-18.2,-10.2,-6.6,11.6],[960,-17.1,-6.7,-7.8,7],[1000,-17.6,0.6,-7.1,7.9],[1040,-19.5,3.4,-4.8,7.4],
   [1080,-39.2,1.7,-5.2,10.8],[1120,-14.1,13.6,-1.4,59],[1160,41,12.5,-1.7,59],[1200,41,10.6,4.8,10.3],[1240,41,17.5,1.2,-24.6],
   [1280,38.4,20.3,8.9,-38.6],[1320,19.8,21.3,13.7,-38],[1360,14.6,19.2,16.3,-49.4],[1400,13.3,13.7,22.4,-45.3],[1440,11.3,5.3,28.6,-41],
   [1480,-2.3,5.6,44.2,-34.7],[1520,-9.1,5.9,31.7,-6.3],[1535,-11.6,14.5,19.3,3.2],[1550,-20,20,7,9.1],[1565,-19.8,20,-0.9,9.2],
   [1580,-14.7,20,-4.8,2.2],[1595,3.5,4,-3.7,-1.2],[1610,1.5,-3.8,0.5,0.7],[1625,2.6,-1.3,3.8,-0.1],[1640,-0.8,-2.9,3.1,-0.7],
   [1655,-0.5,0.4,-3.5,-1],[1670,2.8,1.2,-7,0],[1685,-18.3,-1.1,-1.3,5],[1700,7.5,-2.3,1.1,2.3],[1715,-4.6,1.9,2.4,-2.9],
   [1730,4.5,3.8,7.5,-5.4],[1745,-0.9,-9.9,2.9,-2.4],[1760,-1.3,14.5,0.2,-0.6],[1775,1,-1.1,10.4,-0.6],[1790,6.4,-18,18.2,0],
   [1805,-20,-19.8,19.8,0.9],[1820,-20,-5.2,18.6,1.2],[1835,-20,-2.7,14.1,0.6],[1850,-12.7,-1,8.4,0.1],[1865,-6.7,-0.2,4.2,0],
   [1880,-2.7,0,1.6,0],[1895,0,0,0.4,0]
  ],
 present:[
   [0,-30.6,42,42,-42],[20,-42,42,-0.7,-42],[40,-42,42,-41.5,-41.6],[60,-3.8,42,-36.4,-3.2],[80,37.8,10.7,-7.2,-34],
   [100,18,-9,2.5,-42],[120,1.6,0.6,0.5,-59],[160,-5.4,4,-15,-59],[200,-8.6,11.7,-41,-59],[240,-7.8,8.4,-59,-41.8],
   [280,-7.8,-5,-59,-31.2],[320,-6.4,0.5,-59,-28.9],[360,-4,26.2,-59,-31.5],[400,-4.5,41,-59,-30.5],[440,-2.1,41,-59,-28.3],
   [480,6.1,41,-59,-25.1],[520,1.1,41,-59,-21.3],[560,-22.6,41,10.5,0.9],[600,-34.6,41,43.9,59],[640,-16.7,41,34.4,37.6],
   [680,33.5,6.6,11.8,-59],[720,10.5,13.4,59,-59],[760,0.7,27.2,59,35.1],[800,8.9,35.7,54.4,36.7],[840,-4.2,41,41.1,9],
   [880,-0.1,38.4,26.7,33.7],[920,-6.1,40.3,13.5,59],[960,-5.3,24.7,6.3,45.3],[1000,-8.4,38.2,-0.7,59],[1040,-11.5,18,6,59],
   [1080,-22,3.2,8,56.6],[1120,-32.9,-5.7,11,32.4],[1160,-12.7,-17.7,1.9,14.4],[1200,-7.9,-10.9,-4.4,5.2],[1240,-14.4,-1.6,-0.9,1.7],
   [1280,-18.7,-5.8,3.5,-0.3],[1320,-21.5,-3.7,5.1,-3.1],[1360,-18.1,15,15.8,-7.3],[1400,-12.7,38,23.4,-15.6],[1440,-9.8,41,20.9,-28.7],
   [1480,-13.3,41,35.6,-40.2],[1520,-10,-3,27.9,-8.6],[1535,-24.9,-3.4,13.4,0.7],[1550,-20,20,-0.6,5.6],[1565,-20,18.3,-8.7,5.1],
   [1580,-16.4,8,-9.8,-1.6],[1595,2.8,-2.5,-10.6,-2],[1610,2.5,-1,-5.9,0.3],[1625,4.9,-4.7,2.8,-2.2],[1640,1.4,-3.6,5.3,-2.3],
   [1655,-0.5,-1.7,4.4,-0.1],[1670,5.3,-3.1,-5.8,-0.9],[1685,7.2,-9.3,-8.4,-2.6],[1700,-12.6,17.7,2.8,1.6],[1715,-9.5,-6.4,11,8.1],
   [1730,20,-20,3,-4.7],[1745,18.2,-16.4,-1.9,-16.9],[1760,0.6,-13.9,-1.7,-19.5],[1775,-1.9,-13.7,2.7,-17.5],[1790,2.2,-16.4,11.7,-12.4],
   [1805,17.5,-20,18.2,-7.1],[1820,20,-20,19.3,-3.6],[1835,13.3,-15.5,17,-1.7],[1850,8,-9.7,12.1,-0.6],[1865,4,-5.2,7,-0.1],
   [1880,1.3,-2,3.1,0],[1895,0,0,0.9,0]
  ],
 child:[
   [0,42,-42,-2.9,-42],[20,-42,35.8,-42,-42],[40,-42,42,-42,-15.1],[60,11.6,24.5,-42,42],[80,42,-28.1,-35.5,42],
   [100,42,-42,-30.6,24.1],[120,41,-41,-27.9,-4.5],[160,13.7,-41,-28.8,-18.5],[200,-26.4,12.4,-34.5,-25.1],[240,-8.1,23.2,-44.7,-24.6],
   [280,-2.1,-16.7,-52.6,-23.4],[320,-5.3,-23,-59,-21.2],[360,-13.1,8.4,-59,-19.2],[400,-16.3,20.2,-59,-13.6],[440,-17.3,7.7,-59,-10],
   [480,-16.2,14.2,-59,-9.8],[520,-16.7,16,-59,12],[560,-22.5,16.4,-59,52.3],[600,-34,22.7,-59,59],[640,41,-31.4,12.1,13.8],
   [680,41,-41,0.9,59],[720,10.6,-17.4,0.5,59],[760,-28.9,20.8,7.4,52.9],[800,-14.4,0.3,10.9,23.1],[840,-4.7,1.5,6.9,12],
   [880,-1.6,-3.6,3.4,24.3],[920,7.5,-19.4,-1.8,37.7],[960,7.1,-15,-1.2,47.4],[1000,-0.4,-6.9,-0.8,31.6],[1040,-4.1,-0.3,-0.4,7.1],
   [1080,-8.9,3.6,3.3,10.9],[1120,-14.5,6.6,6.2,-23.3],[1160,-8.7,3.1,7.9,-38.3],[1200,-4.3,-0.1,10,-35.9],[1240,-13.9,7.9,18.4,-47.7],
   [1280,-23.9,17.4,27.2,-59],[1320,-28.4,22.3,36.9,-59],[1360,-21.3,16.7,51.4,-59],[1400,-21.3,16.5,20.7,-43.1],[1440,-41,40,18.7,-33.6],
   [1480,-29,27,3.8,-22.5],[1520,30.9,-4.5,9.1,-29.3],[1535,41,-35.1,13,-24.8],[1550,20,-20,13.8,-16],[1565,20,-20,10.5,-6],
   [1580,20,-8.7,3.5,6],[1595,20,-20,-1.8,2.7],[1610,20,-20,-2.8,-1.2],[1625,10.3,-14.6,-1.9,-0.9],[1640,-2.5,1.4,0.8,1.7],
   [1655,-7.7,10.3,0.3,7.8],[1670,-10,14.1,-2.4,10.4],[1685,10.5,-2.2,0.8,-2],[1700,17.5,-1.9,3.4,-14.3],[1715,13,1.5,3.1,-14.6],
   [1730,14.4,-3.7,1.9,-12.8],[1745,3.6,4.2,0.2,-9.5],[1760,-4.4,4.2,3.2,-0.9],[1775,-2.5,-2.4,6.4,2.5],[1790,-1.1,-7.5,4.2,-7.2],
   [1805,-0.1,-7.6,-1.4,-17.1],[1820,-0.4,0.6,-9.2,-19],[1835,-12.4,18.5,-10.3,-16],[1850,5.2,5.7,1.2,-10.9],[1865,20,2,13.7,-6.1],
   [1880,4.3,8.5,12.1,-2.6],[1895,-14.1,20,4.6,-0.7]
  ],
 nurse:[
   [0,23.7,-9.1,-17.3,-42],[20,-2.6,21.1,-26.5,-42],[40,-6.3,20,-35.4,-35.4],[60,17.7,-18.8,-42,15.9],[80,34.7,-42,-42,42],
   [100,11.7,-42,-42,42],[120,-11.1,17,-59,59],[160,-3.9,11.5,-59,59],[200,-2,-2.5,-59,52.9],[240,-4.8,2.1,-59,33.9],
   [280,-15.7,14.4,-59,30.7],[320,-34.8,24,-59,34],[360,-24.8,26.2,-59,20.3],[400,-2,1.7,-33.1,-2.7],[440,0.2,-11.8,-16.9,-8.4],
   [480,-9.8,-7,-8.7,11.5],[520,-23.8,8.4,4.5,34.4],[560,-19.3,26.6,19.1,44.1],[600,41,2.3,43.5,35.5],[640,41,-16.7,44.7,16.7],
   [680,-2.2,12.2,25.5,58],[720,-9.6,11.9,19.4,59],[760,-7.8,6.9,23.4,57.9],[800,-6.7,7.8,30.6,58.5],[840,-6.2,10.2,36.6,59],
   [880,-5.6,10.2,39.9,59],[920,-6.2,10.6,43,59],[960,-5.1,11.4,44.1,59],[1000,-6.2,12.8,44.8,59],[1040,-9.2,14,47.3,59],
   [1080,-12.3,13.8,49.8,59],[1120,-14.3,12.6,50.4,57.5],[1160,-14.4,18.9,48.8,53.1],[1200,-13.2,20.9,53.3,45.3],[1240,-12.5,19,59,23.7],
   [1280,-14.9,16.3,59,14.9],[1320,-23.8,10.8,59,18.6],[1360,-36.2,7.9,44.3,0.5],[1400,-41,10.6,-0.7,5.6],[1440,-41,8.4,-30.7,8.7],
   [1480,-41,13,-30.3,0.2],[1520,-41,19.7,-16.1,-0.4],[1535,-37.7,20.7,-12.2,-3.6],[1550,-20,18.1,-11.6,-4.5],[1565,-17.7,20,-11.8,-5.2],
   [1580,-13.6,17.5,-11.4,-4.7],[1595,-4.4,1.3,-14.4,-11],[1610,-0.9,-8.3,-18.2,-11.7],[1625,-3.9,-2.4,-17.5,-9.3],[1640,0,-3.7,-12.9,-10.7],
   [1655,-1.1,-2.5,-9.1,-12.3],[1670,-8.9,-1.5,-9.3,-12.8],[1685,-6.8,-4.4,-10.7,-12],[1700,-4.1,-3.7,-10.4,-10.6],[1715,-0.1,-8.4,-9.7,-10.1],
   [1730,-1.4,-8.6,-8.1,-10.3],[1745,-6.6,1.7,-8.6,-12],[1760,-6.7,7.4,-9.3,-14.9],[1775,1.1,-6.1,-4,-13.1],[1790,-4.2,-6.6,2.9,-10.9],
   [1805,-8.7,-0.6,1.2,-14.7],[1820,1.2,0.2,-0.5,-16.7],[1835,3.8,0,2.3,-11.3],[1850,1.9,0,1.7,-5.3],[1865,0.6,0,0.4,-2.2],
   [1880,0,0,0,-0.7],[1895,0,0,0,-0.2]
  ],
 driver:[
   [0,-42,42,42,-42],[20,-42,42,28,-35.1],[40,-42,42,-12.4,-0.5],[60,-12.3,42,-22.9,32.6],[80,40,-5.9,-4.4,42],
   [100,42,-25.4,1.9,39.2],[120,20.7,-19,3.9,16.6],[160,-2.6,-3.3,-13.8,10.8],[200,-9.1,8.5,-16.6,7.4],[240,-0.2,8.7,-1.3,4.6],
   [280,2.9,-2.4,7.5,5],[320,-0.6,-3,8.2,9.5],[360,-7.2,6.4,5.1,17.5],[400,-14.1,13.1,4.1,28.5],[440,0.3,10.1,11.8,23.4],
   [480,15.7,-13.1,4.7,6.7],[520,6.2,-8.7,-18.2,14.6],[560,14.1,-7,-17.8,15],[600,29.3,-7.1,-17.7,20.8],[640,18.7,-6.2,-17.2,24.5],
   [680,-27.9,-5.4,-10.5,8.5],[720,-40.4,-5.4,-2.4,-7.1],[760,-41,19.8,5.1,0.8],[800,-41,41,10.7,2.5],[840,-41,41,13.5,-12.2],
   [880,-32.2,34.8,12.8,-5.4],[920,-21.7,28.6,11.3,16.2],[960,-27.7,30.1,14.8,15.5],[1000,-37.7,26.3,-22,17.9],[1040,-21.8,20.2,-46.3,19.6],
   [1080,-11.4,13.8,-37,10.9],[1120,-17.1,17.4,-31.9,11.3],[1160,-13.7,14.7,-27.2,-6.7],[1200,-6.4,6.6,-22.6,-16.2],[1240,-6.1,4.6,-18.5,-15.1],
   [1280,-12.9,6.6,-11.7,-23.3],[1320,-12.9,7,3,-40.2],[1360,1.5,-2.6,14.5,-59],[1400,16.4,-15,13,-59],[1440,21.2,-22,3,-27.9],
   [1480,-3.6,-6.2,-8.6,3.6],[1520,-24.2,25.5,-9.2,4.5],[1535,-19.7,28,-9.3,1.9],[1550,-7.5,13.8,-10.7,-2.9],[1565,-7.9,10.4,-11.9,-9.4],
   [1580,6.1,1.6,-14.1,-18.3],[1595,16.6,-2.3,-2.6,-19.9],[1610,8.9,8.4,-2.2,-19.7],[1625,-1,12,-2,-14.7],[1640,0.6,14.2,2.1,1.3],
   [1655,5.4,12.1,7.8,15.4],[1670,-4.5,15.8,8.7,14.6],[1685,-8.3,7.6,3.4,3.6],[1700,0.9,-7,1.4,2],[1715,4.4,-7.1,-1.3,1.5],
   [1730,9.7,-8.7,-4.5,-2],[1745,9,-6.1,-3.4,1],[1760,-3.3,4.9,4.1,3.9],[1775,-12.5,13.5,15,-1.3],[1790,-2,2.1,17.6,-14.6],
   [1805,18.2,-19.1,12.4,-19.6],[1820,16.5,-15.6,6.5,-18.1],[1835,8.8,-8.6,2.7,-12.4],[1850,4.2,-4.1,0.9,-6.6],[1865,1.9,-1.9,0.2,-2.9],
   [1880,0.6,-0.6,0,-1],[1895,0,0,0,-0.3]
  ],
 watchman:[
   [0,-42,42,-26.2,-42],[20,-42,42,21.7,-42],[40,-2.5,30.3,24,-42],[60,42,-42,6.9,-42],[80,42,-42,18.3,-37.8],
   [100,42,-42,21,-37.4],[120,21.7,-7.7,14.5,-47],[160,25.4,-14.8,3.6,-55.1],[200,22.5,-15.4,-3.3,-55.8],[240,12.9,-11.7,-3.1,-49.7],
   [280,9.1,-0.7,-5.2,-44.3],[320,11.3,1.8,-6.2,-39.4],[360,16.8,-5.5,-8.8,-34.8],[400,19.3,-9,-5.9,-30.8],[440,20.9,-7.4,-10.3,-26.6],
   [480,24.1,-12.5,-16.8,-21.6],[520,24.7,-11.5,-14.6,-21.4],[560,20.9,2.9,-7,-25.2],[600,24.8,31.5,-3.1,15.1],[640,13,41,-0.6,48.9],
   [680,-6,41,-1.4,59],[720,-29.5,41,-16.9,59],[760,-41,41,-59,59],[800,-41,41,-59,59],[840,-41,41,45.2,-2.1],
   [880,2.4,-7.3,22.9,-19.3],[920,-10.8,5.3,18.2,-3.1],[960,-13.8,9.1,8.6,-1.2],[1000,-8,5,6.8,2.2],[1040,-9.8,5.2,16,12.2],
   [1080,-16,11.3,28.3,18.8],[1120,-23.6,13.9,22.9,14.4],[1160,-21,14.1,8.6,27.7],[1200,-16.3,10.8,3.7,18.7],[1240,-19.1,13,2.7,6.8],
   [1280,-19.6,13.6,4.7,-10.4],[1320,-16.6,15.2,7.4,-17.1],[1360,-10.9,8.9,9.6,-36.4],[1400,-0.3,-1.6,3.9,-27.5],[1440,5.7,-12,-1.7,-25],
   [1480,27.2,-17.4,1.7,-29],[1520,13.5,-15.5,-17.6,-9.1],[1535,-7.7,-1.6,-19.9,-1],[1550,-13.3,13.7,-18.4,5],[1565,4.5,-10.1,-13.9,6.2],
   [1580,-1.6,0.6,-6.3,0.2],[1595,3.8,0.7,-1.8,-2.7],[1610,-3.4,2.3,-0.5,0],[1625,-2.2,-0.1,1.2,-0.1],[1640,-0.3,-2.7,-0.3,-0.5],
   [1655,-2.5,1.9,-1.7,-1.1],[1670,2.2,-2.2,-0.1,-1.9],[1685,1.7,-0.1,0.8,-0.4],[1700,-1,-0.8,-6.3,5.1],[1715,0.1,1.1,-7.2,5],
   [1730,-3.4,5.1,1,-4.8],[1745,0.3,-3,10.5,-9.1],[1760,0.2,-9.6,17.7,-15.8],[1775,9.2,-20,19.9,-18.1],[1790,20,-20,20,-17],
   [1805,20,-20,20,-18.8],[1820,17,-17.1,19.6,-18.2],[1835,10.9,-11,17.5,-13.2],[1850,6,-6.1,12.5,-7.7],[1865,2.6,-2.7,7.2,-3.8],
   [1880,0.7,-0.7,3.2,-1.4],[1895,0,0,0.9,-0.4]
  ],
 reader:[
   [0,-42,42,-42,4.7],[20,-41.2,42,-20.8,-4],[40,3.8,3,-12.9,-17.2],[60,42,-41.3,-9.6,-16.5],[80,42,-42,0.2,-2.9],
   [100,30.1,-27.4,-0.2,-11.4],[120,6.4,-0.5,-6.5,-4.3],[160,5.3,0.1,-4.1,3.8],[200,3,1.2,-2.2,6.3],[240,-1,2.7,-1.8,3.3],
   [280,-4.5,4.7,-0.3,2.6],[320,-7.9,7,2.7,4.9],[360,-11.1,10.7,5.7,8.2],[400,-13.1,14.5,4.5,6.7],[440,-14.7,17.5,2.5,5.9],
   [480,-15.3,15.8,1.6,9.6],[520,-12.5,12.8,1.6,34.3],[560,-12.5,13.4,0.7,59],[600,-15,16.7,2.7,59],[640,-13,17.8,13.4,59],
   [680,-9.3,9.3,22.2,59],[720,-12.9,13.5,10.4,59],[760,-24.4,38.5,-15.8,10.2],[800,-30.7,31.2,-6.4,-20],[840,-22.2,17.1,27.4,-21.7],
   [880,-5.5,-7.3,18.5,-18],[920,-3,-11.6,40,-25.5],[960,-11.5,-2.5,40.9,-20.4],[1000,-24.2,11.3,40,-9.5],[1040,-27.3,18.3,46.1,-7.4],
   [1080,-28.9,18.1,48,-11.4],[1120,-31.7,23.9,40.3,-5.5],[1160,-29.2,22.2,31.6,7.2],[1200,-25,16.9,25.1,1.4],[1240,-23.9,15.2,20.7,-12.5],
   [1280,-21.9,12.3,19.2,-29.1],[1320,-18.5,9.1,16.4,-36.6],[1360,-14.2,5.3,14.3,-39.4],[1400,-12.3,3.7,12.1,-28.7],[1440,-14,9.9,14.7,-20.4],
   [1480,-2.2,-3.2,19.4,-13.2],[1520,-0.6,-9.7,12.4,-2.6],[1535,-5.5,-2.2,7.8,1],[1550,-7,4.3,3.6,3.8],[1565,-1.8,0.5,1.1,4.2],
   [1580,1.7,-1.6,1.3,1.4],[1595,2.1,-1.5,-2,-1.6],[1610,-1.4,0.4,-2.4,0.2],[1625,1.2,0.1,0.5,1.3],[1640,1.1,-1.6,0.4,-0.1],
   [1655,-0.6,0.8,-1,-1.4],[1670,-1.7,2.4,-1,-1.6],[1685,0.7,-1.4,-1,0.1],[1700,0.2,-2.2,-0.8,0.8],[1715,-1.2,-0.3,0.2,-0.3],
   [1730,-1.2,0.2,-0.2,-1],[1745,-0.2,1.9,-1,0.5],[1760,-0.2,0.3,1.8,1.1],[1775,-2.5,-1.8,8.7,-3.1],[1790,5.8,2.2,16.9,-6.8],
   [1805,14,1,18.3,-6.4],[1820,8,0.7,13.5,-4],[1835,3.7,0.2,7.4,-1.9],[1850,1.7,0,3.2,-0.7],[1865,0.5,0,1.2,-0.1],
   [1880,0,0,0.3,0],[1895,0,0,0,0]
  ],
 patron:[
   [0,-42,42,-42,-42],[20,-42,42,-36.4,-42],[40,14.8,-5.2,-17.2,-42],[60,42,-42,-3.5,-42],[80,42,-42,17.8,-42],
   [100,42,-42,19,-42],[120,36.6,-41,11.2,-59],[160,16.3,-29.5,-8.8,-59],[200,8.9,-15.1,-16.9,-59],[240,13.3,-9.2,-10.5,-59],
   [280,14.8,-12.6,-7.6,-59],[320,14.1,-12.4,-6.2,-58],[360,11.4,-8.7,-6.3,-49.9],[400,12.2,-9,-0.3,-43],[440,13.5,-12.8,1.3,-33.4],
   [480,14.7,-12.6,-0.4,-19.2],[520,15.8,-13.5,6.6,15.3],[560,-1.3,-8,16,59],[600,-34.2,6.7,10.6,59],[640,-41,17.2,-8.8,59],
   [680,-41,41,-29.7,59],[720,-41,40.6,-38.1,59],[760,41,-0.8,-57.3,45.2],[800,41,35.5,-49.9,48.9],[840,15.4,41,-49.8,59],
   [880,4.6,3.4,-36,54.8],[920,-1.4,-0.9,10,59],[960,-3.3,4.5,10.2,59],[1000,-3.9,-0.1,10.3,59],[1040,-5.5,0.2,4.7,59],
   [1080,-8.8,6.4,-2.4,57.7],[1120,-13,10.5,-7.1,47.7],[1160,-12.1,9,-11.7,56.2],[1200,-7.1,4.2,-9.5,56.8],[1240,-12.3,12.2,3.4,37.8],
   [1280,-16.2,15.9,17.7,13.9],[1320,-17.2,16.8,28.5,-15.6],[1360,-14.6,15.3,38.2,-29.9],[1400,-8.6,10.3,43.6,-17.5],[1440,3.4,2.3,38.5,-16.8],
   [1480,-24.2,25.9,41.8,-8.7],[1520,-36.5,39.3,35.9,21.1],[1535,-27.3,31.4,23.7,23.6],[1550,-20,20,9.5,22.1],[1565,-1.2,12.1,-2.8,18],
   [1580,14.9,-0.7,-14.1,13],[1595,-0.3,9.3,-18.8,5.2],[1610,-20,20,-13.6,4.2],[1625,-5,18.1,1.9,7.6],[1640,0.5,-6.4,7.6,6],
   [1655,-3.1,-1.7,3.4,4.4],[1670,-8.7,2.1,1.9,3.5],[1685,4.2,-2.5,4.8,6.4],[1700,15.7,-17,11.5,9.4],[1715,8.6,-18.1,15.2,9],
   [1730,10.2,-16.2,18.6,6],[1745,7.4,-15.5,19,-3.1],[1760,4,-9.9,15.8,-15.4],[1775,1.8,-5.5,10.7,-19.2],[1790,0.5,-2.4,6,-17.1],
   [1805,0,-0.7,2.8,-12.3],[1820,0,0,0.9,-7.4],[1835,0,0,0.1,-3.7],[1850,0,0,0,-1.3],[1865,0,0,0,-0.3],
   [1880,0,0,0,0],[1895,0,0,0,0]
  ],
 matron:[
   [0,-42,42,-42,-42],[20,-42,42,-42,-42],[40,11.7,15.5,-16.1,-42],[60,42,-37.3,-23.7,-42],[80,42,-42,-42,0.2],
   [100,42,-42,-42,42],[120,41,-26.8,-58.4,59],[160,30.7,5.3,-5.8,19.9],[200,25.6,4.7,13.9,-10.2],[240,22.9,-4.9,2.9,-26.9],
   [280,19.2,-11.9,-2,-29.5],[320,16.3,-2.4,-2.6,-18.9],[360,-6,13,-19.2,-2.6],[400,5.4,22.7,-37.3,-2.4],[440,41,-41,17.3,-17.5],
   [480,41,-13.1,-7.2,-1.2],[520,-14.6,19.8,-36.9,47.5],[560,-14.6,6.7,-21.9,24.6],[600,-7.7,4.4,-16.6,20.4],[640,-7.1,7.4,-15.9,19.6],
   [680,-8,9.3,-14.5,18.7],[720,-5.4,10.2,-14.3,17],[760,-4.2,8.4,-11.9,15.3],[800,-6.7,9.3,-8.5,14.6],[840,-31.1,21.1,-8.5,16],
   [880,-1.5,-16.8,-9.2,14.8],[920,-11.5,-16.3,-7.8,14.6],[960,-21.1,5.8,-8.1,8.4],[1000,-19.2,5.3,-4.9,7.2],[1040,-23,7.8,-1.7,7.7],
   [1080,-29.4,14.3,10.8,-0.9],[1120,-35.7,17.6,27.6,-10.4],[1160,-32.2,16.2,42.2,-5.3],[1200,-27.3,13,41.1,-7.8],[1240,-28.9,16.6,39.5,-16.8],
   [1280,-30.5,19.5,31.9,-11.1],[1320,-31.3,21,28.6,14],[1360,-31.1,19.5,27.3,10.1],[1400,-23,15.2,23.2,1.7],[1440,-27.1,21.2,22.7,5.6],
   [1480,-41,41,30.4,-2.4],[1520,-12.1,14.5,15.8,-0.9],[1535,-26.3,15.7,9.3,0.1],[1550,-20,20,3.5,0.4],[1565,-20,20,-0.9,-0.6],
   [1580,-1.7,4.2,-1.9,-7.4],[1595,7.7,-11.6,-10.5,-1.5],[1610,-20,-5.6,-5,2.8],[1625,-20,11.5,3.6,1.1],[1640,-7.3,-20,0.9,-2.5],
   [1655,-12.8,-20,-0.5,-1.1],[1670,-6.2,-20,1.5,-0.2],[1685,-6.6,-11.4,0.5,-1.4],[1700,-3.1,-3.2,-1.1,0.4],[1715,4.3,1.2,-3.3,1.3],
   [1730,-2.7,0.8,-2.1,0.3],[1745,-6.3,1.9,3.2,-1.3],[1760,-2.8,-13.6,6.2,-2.7],[1775,8.5,-20,14.4,-0.9],[1790,3.4,-12.1,19.2,-2.1],
   [1805,-2.3,0.3,19.9,-7.4],[1820,8.4,-9.9,19.6,-7.6],[1835,8.7,-10.5,17.3,-4.9],[1850,5.3,-6.2,12.3,-2.5],[1865,2.5,-2.9,7.1,-1],
   [1880,0.9,-0.9,3.2,-0.3],[1895,0,0,0.9,0]
  ],
 guest:[
   [0,-42,42,-42,42],[20,-41.9,42,-23.2,35.8],[40,13.4,17.1,-5.7,-30.3],[60,42,-42,-4.1,-42],[80,42,-42,-1.1,-22.1],
   [100,37.1,-42,-3.2,-16],[120,22.4,-4.7,-5.9,-17.3],[160,19.3,-11.8,-6.1,-21.4],[200,16.2,-4,-3.9,-22.7],[240,13.4,-2,0.4,-20.3],
   [280,11.4,-2.8,3.1,-18.5],[320,9.7,-1.1,4.1,-16.8],[360,7.5,2.8,3.8,-15.3],[400,1.9,6,3.7,-13.6],[440,-0.7,7.4,2.1,-13.6],
   [480,3,7.8,-0.7,-15.7],[520,0.4,7,-2.5,-11.1],[560,1,12.1,7.5,0.8],[600,23.6,-8.2,30.9,24.3],[640,-0.2,-2.4,20.2,57.9],
   [680,-39.4,41,-1.7,59],[720,-9.5,40.2,14.1,59],[760,41,-38.8,41.2,-7.8],[800,29.5,1.7,59,-9.4],[840,5.7,13.2,59,-2.2],
   [880,20.8,-28.2,59,-27.4],[920,11.4,-23.7,33.4,3],[960,3.1,-0.4,23.3,5.7],[1000,1.3,-1.6,22.9,10.8],[1040,-5.2,2,26.2,11.9],
   [1080,-12.2,11.1,27.5,8.7],[1120,-18.2,18.9,27.5,11.6],[1160,-19.6,18.1,18.7,7.3],[1200,-13.6,11.7,9.5,3.3],[1240,-15.8,9.7,10.6,-3.1],
   [1280,-15.6,8,9,-17.9],[1320,-13.4,2.4,5.2,-25.3],[1360,-13.7,-0.5,1.8,-36.6],[1400,-7.8,-3.6,0,-30.4],[1440,-6.9,-3.8,3.2,-21.7],
   [1480,6.1,-0.3,26.5,-17.6],[1520,-0.9,0.3,15.5,-10.2],[1535,-7.2,-0.9,9.6,-5],[1550,-7.1,-11.4,5.4,0.5],[1565,4.9,-5.8,3.8,3.5],
   [1580,0.5,-1.6,7.4,3],[1595,-0.2,1.4,-1.1,-1],[1610,-2.6,5.4,-5.3,0.8],[1625,2.4,0.7,-1.1,1.7],[1640,0,-1.8,-0.1,-1.2],
   [1655,-1.6,-1.7,-1.2,-2.5],[1670,-1.2,2,-1.5,-1.9],[1685,1.1,-0.7,-1.5,-0.8],[1700,1.7,-2.2,-1.1,-0.6],[1715,0.4,-2.3,-1,-0.5],
   [1730,1.4,1.4,-0.5,-0.6],[1745,-1.2,0.6,5.4,-0.7],[1760,-2.3,-2.4,15.9,-2.1],[1775,3,-2.1,19.8,-10],[1790,14.6,-20,19.9,-16.2],
   [1805,15.9,-20,18.7,-13.6],[1820,10.2,-13.1,14.6,-8.5],[1835,5.8,-7.5,9.5,-4.6],[1850,2.6,-3.6,5.4,-1.9],[1865,0.7,-1.1,2.5,-0.5],
   [1880,0,0,0.9,-0.1],[1895,0,0,0.2,0]
  ],
 socialite:[
   [0,-42,42,-42,-42],[20,-42,42,-32.5,-42],[40,7.7,-9,-8.2,-42],[60,37,-36.6,-12.5,-42],[80,42,-42,-35.2,9.1],
   [100,42,-42,-42,42],[120,34.8,-41,-59,59],[160,14.5,-18.7,-3.4,56.7],[200,9.9,-13.3,11.5,25.5],[240,13.1,-17.4,-11.6,-8.4],
   [280,12.9,-21.8,-53.4,-26.8],[320,12.2,-16,-59,-9.8],[360,-5.1,-4.7,-59,-8.4],[400,-17.4,6.6,-59,-12.9],[440,29.6,-30.4,-59,-11.3],
   [480,41,-41,-59,59],[520,41,-41,-59,59],[560,41,-41,-59,59],[600,41,-41,-59,59],[640,41,-41,-59,59],
   [680,41,-41,-46.3,59],[720,28.6,-41,-24.9,45.4],[760,41,-40.4,-3.1,0.5],[800,41,-4.6,18.6,-34.8],[840,-11,41,46.7,-39.5],
   [880,-41,41,59,-18.1],[920,-37.6,29.5,1.2,-3.7],[960,-33,30.5,-12.8,-1.6],[1000,-28.1,34.3,-14.7,1.8],[1040,-28.8,36.1,-12.6,7.5],
   [1080,-32.4,38.3,-7.4,15.7],[1120,-36.6,41,4.9,19.1],[1160,-34.2,37.9,34.7,3.1],[1200,-24.3,26.7,36.7,-11.3],[1240,-20.8,22.8,31.4,-11.9],
   [1280,-19.4,23.6,30.9,-13.2],[1320,-20.7,25.3,27.8,-3.4],[1360,-24.8,28.5,18.4,5.5],[1400,-24.9,30.1,13.7,1.2],[1440,-25.3,28.4,13.9,-16.8],
   [1480,-21.7,12,20.4,-38.4],[1520,-18.3,5.9,6.2,-20.1],[1535,-18,16.9,3.4,-14.1],[1550,-9.2,8,1.6,-7.9],[1565,-1.5,1.2,0.8,-1.5],
   [1580,2.6,0.2,1,9.3],[1595,1.1,-2.2,2.6,4],[1610,-1.9,-0.5,-4.3,-0.3],[1625,-5,5.3,-3.5,1.5],[1640,2.2,-4.8,-1.4,1.6],
   [1655,-0.3,-0.5,0.3,-2.4],[1670,-2.5,3.4,-0.3,-2.7],[1685,-1.6,-2.1,-3.4,-0.3],[1700,1.4,-0.3,-3.4,-0.1],[1715,1.4,2.9,-0.2,-2],
   [1730,-1.5,-1,9.2,-0.3],[1745,-0.6,-0.3,17.4,0.4],[1760,-0.2,2.3,16.7,-5.4],[1775,-3,-1,9.5,-10],[1790,4.8,-4.7,9.4,-12],
   [1805,0.4,1.3,16.8,-17.1],[1820,6.6,-1.2,19.3,-17.2],[1835,14.2,-3,17.2,-12.5],[1850,8.7,-1.4,12.3,-7.5],[1865,4.5,-0.3,7.2,-3.8],
   [1880,1.6,0,3.2,-1.4],[1895,0,0,0.9,-0.3]
  ]
};
