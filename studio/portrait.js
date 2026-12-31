// Traveler close-up pattern. All sections use the original 535-unit figure.
// Keep the bodice's vertex order intact for the simulation's waist seam.
function fitPortrait(T,head,coat,tailor){
 const unit=1.82/535,step=T.MathUtils.smoothstep;
 const bell=(d,w)=>Math.exp(-((d/w)**2));
 const skin=[.197,.192,.165],hair=[.103,.104,.095],wool=[.139,.151,.145],linen=[.50,.45,.35];
 function pattern(parent,pivot,keep=0){
  const g=parent.geometry,{position,dye,finish}=g.attributes;
  const xyz=Array.from(position.array.slice(0,keep*3)),ink=Array.from(dye.array.slice(0,keep*3));
  const gloss=Array.from(finish.array.slice(0,keep)),faces=Array.from(g.index.array.filter(i=>i<keep));
  // Lower the stock neckline beneath the folded collar.
  for(let i=0;i<keep;i++){
   const h=xyz[3*i+1]/unit+pivot[0];
   const front=step(xyz[3*i+2]/unit,0,13);
   xyz[3*i+1]-=unit*(6+5*front)*step(h,442,465);
  }
  function vertex(x,y,z,color,shade=1,sheen=.09){
   xyz.push(x*unit,(y-pivot[0])*unit,(z-pivot[1])*unit);
   ink.push(...color.map(c=>c*shade));gloss.push(sheen)
  }
  function solid(rows,color,power,shape,n=64){
   const form=tailor(rows,true,n,power,0,n===112?7:4);
   const p=form.attributes.position,base=gloss.length;
   for(let i=0;i<p.count;i++){
    const v=new T.Vector3().fromBufferAttribute(p,i);
    const [shade,sheen]=shape(v,2*Math.PI*(i%n)/n);
    vertex(v.x,v.y,v.z,color,shade,sheen)
   }
   for(const i of form.index.array)faces.push(i+base);
   form.dispose()
  }
  // Two-sided folded panels, independent normals at the cut edge.
  function strip(length,width,point){
   for(const reverse of [false,true]){
    const base=gloss.length;
    for(let j=0;j<=length;j++)for(let k=0;k<=width;k++){
     vertex(...point(j/length,k/width));
     if(!j||!k)continue;
     const b=base+j*(width+1)+k,a=b-width-1;
     if(reverse)faces.push(a-1,a,b,b,b-1,a-1);
     else faces.push(a-1,b-1,b,b,a,a-1)
    }
   }
  }
  function finishMesh(){
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   g.setAttribute('dye',new T.Float32BufferAttribute(ink,3));
   g.setAttribute('finish',new T.Float32BufferAttribute(gloss,1));
   g.deleteAttribute('normal');g.setIndex(faces);g.computeVertexNormals();
   g.computeBoundingBox();g.computeBoundingSphere()
  }
  return {solid,strip,finishMesh,count:()=>gloss.length}
 }
 const face=pattern(head,[469,12]);
 // The throat runs up behind a separate mandibular plane.
 face.solid([[448,27,27,2],[462,29,33,3],[476,30,37,5],[488,34,37,5],[494,31,32,6]],
  skin,.94,v=>[.75+.12*step(v.y,452,481)-.10*step(v.z,7,18),.075]);
 face.solid([[468,15,24,20],[470,24,29,17],[474,31,34,14],[480,35,40,11],
  [484,36,42,11],[489,39,45,10],[496,42,48,9],[501,43,50,8],[506,44,52,8],
  [512,44,51,8],[519,41,46,8],[525,33,34,8],[529,19,19,7]],skin,.89,v=>{
   const h=v.y,x=Math.abs(v.x),f=step(v.z,14,29);
   const socket=bell(h-502,3.8)*bell(x-9,6.1);
   const cheek=bell(h-496,4)*bell(x-12,5);
   const hollow=bell(h-487,5)*bell(x-13,5);
   const brow=bell(h-506+.025*(x-8)**2,2.2)*bell(x-9,8);
   const bridge=bell(x,3.45)*(4.2*bell(h-496,6.7)+1.7*bell(h-491,3.1));
   const mouth=bell(h-482-.3*Math.sin(x*.6),.86)*bell(x,7);
   const lid=bell(h-502.6+.07*(x-9)**2,1)*bell(x-9,4);
   const nostril=bell(h-489.5,1.1)*bell(x-3,1.7);
   // Keep the skull inside the swept hair above and behind the ear.
   const scalp=step(h,493,505)*(1-step(v.z,-1,10));
   v.x*=1-.17*scalp;
   v.z+=6*scalp;
   v.x*=(1-.074*(1-step(h,477,493))) * (1-.08*step(h,498,507)*(1-step(v.z,9,23)));
   v.z+=f*(bridge+.48*lid-.55*nostril-1.6*socket+1.95*brow+1.1*cheek-.8*hollow
    +.7*bell(h-485,1.75)-.42*mouth+.55*bell(h-474,2.7));
   v.y+=(1-step(h,471,489))*(1-step(v.z,0,21))*4;
   v.y+=bell(h-468,2.1)*step(v.z,21,32)*.21;
   v.z-=.9*bell(h-479,1.8)*f;
   // Feather the value transition at the temples into the skin.
   const line=519+.09*v.x-.012*x*x-4*step(x,15,19);
   const temple=step(h,line-1.4,line+1.2)*step(v.z,2,18);
   const plane=.84+.12*step(h,471,484)+f*(.035*cheek-.055*hollow+.03*brow
    -.21*socket-.17*lid-.15*nostril-.22*mouth-.13*bell(h-488,1.4)*bell(x,4));
   return [plane*(1-.4*temple),.075]
  },112);
 // Close-cut sides. The forward edge retreats above the temple.
 face.solid([[483,21,12,-5],[487,30,20,-5],[495,40,30,-4],[503,45,39,-1],
  [510,46,49,3],[517,46,52,6],[522,44,48,6],[527,36,38,6],[530,22,22,6]],hair,.93,v=>{
   const side=step(Math.abs(v.x),13,22);
   v.z+=side*step(v.y,492,506)*(1-step(v.y,510,519))*12;
   // Follow the hairline forward from the ear without a second fringe.
   const temple=step(v.z,10,26);
   v.z-=temple*step(v.y,500,511)*(1-step(v.y,518,526))*5;
   v.y+=temple*(1-step(v.y,514,527))*5;
   // Blend the temple into the sweep of the forelock.
   v.x*=1+.065*bell(v.y-516,6);
   v.z-=2*step(v.z,8,22)*bell(v.y-509,5);
   // The temple recedes around the sideburn and over the helix.
   v.z+=side*4*bell(v.y-510,6);
   return [.83+.17*step(v.y,485,517),.13]
  });
 // Rolled forelock, swept off centre with a shallow part on the left.
 face.solid([[515,28,25,17],[518,38,35,14],[521,45,44,12],[525,45,46,10],
  [529,41,41,10,-1],[532,30,34,11,-3],[533,15,22,12,-5],[533.4,5,9,12,-6]],hair,.9,v=>{
   const part=bell(v.x-13+.19*(v.z-20),2.1)*step(v.z,-6,21);
   const roll=step(v.z,1,33);
   v.y+=.22*roll*Math.sin(.76*v.x+.25*v.z)*bell(v.y-528,5);
   v.y+=roll*(-1.15-.055*v.x)+.55*(1-roll)-part*.78;
   v.y+=roll*bell(v.y-518,4)*(2.3-.015*v.x*v.x);
   v.z+=roll*bell(v.y-525,4)*.85;
   const sweep=bell(v.y-524-.21*v.x,2.2)*roll;
   return [.95+.15*sweep-.24*part,.14]
  });
 for(const s of [-1,1]){
  face.solid([[491,3,4,9,21*s],[494,6,7,9,21*s],[501,7,10,7,21*s],
   [505,5,8,7,21*s],[506,2,4,7,21*s]],skin,.96,v=>{
    const hollow=bell(v.y-500,3.4)*bell(v.z-8,3.1);
    v.x-=s*hollow*1.8;
    v.y-=.35;v.z-=2.8;
    v.x-=s*1.85*(1-step(v.y,491,496));
    return [.98-.24*hollow,.08]
   },24)
 }
 face.finishMesh();
 // Slightly narrower cheek and temple silhouette in three-quarter views.
 head.geometry.scale(.95,1,1.05);
 // Carry the face slightly forward of the throat, keeping the nape seated.
 const profile=head.geometry.attributes.position;
 for(let i=0;i<profile.count;i++){
  const y=profile.getY(i)/unit+469,z=profile.getZ(i)/unit+12;
  profile.setZ(i,profile.getZ(i)+.011*step(y,465,480)+.011*step(z,17,30)*(1-step(y,478,496)))
 }
 head.geometry.computeVertexNormals();head.geometry.computeBoundingBox();head.geometry.computeBoundingSphere();
 const jacket=pattern(coat,[256,0],43*56);
 const collar=[];
 for(const s of [-1,1]){
  // Neckline, folded linen and outer wool edge, in the same crown
  // stations as cutTraveler. Preserve a common edge around the neck.
  const band=[
   [0,79,19, 0,91,26, 0,102,24],
   [5,76,17, 4,86,24, 6,101,24],
   [11,71,15, 10,79,19, 15,94,22],
   [15,69,11, 16,74,15, 23,89,20],
   [17,66,5, 19,70,9, 30,82,16],
   [17,64,-1, 21,66,1, 31,80,6],
   [14,62,-7, 19,65,-7, 25,78,-6],
   [8,62,-12, 10,64,-15, 13,75,-16],
   [0,62,-15, 0,62,-17.5, 0,75,-18.6]
  ];
  const curves=[0,3,6].map(i=>new T.CatmullRomCurve3(band.map(row=>new T.Vector3(...row.slice(i,i+3)))));

  for(const layer of [0,1])jacket.strip(64,10,(u,t)=>{
   const a=curves[layer].getPoint(u),b=curves[layer+1].getPoint(u);
   const v=a.lerp(b,t),roll=Math.sin(Math.PI*t);
   v.z+=roll*(layer?1:.35)*Math.cos(u*Math.PI);
   v.x+=roll*(layer?1:.3)*Math.sin(u*Math.PI);
   // Triangular fold shadow along the inner edge of each shirt point.
   const fold=bell(u-.095*(1-t),.014);
   const shade=layer?.92-.15*t+.12*bell(t-.08,.09):1-.09*t-.26*fold-.15*bell(u,.018);
   const x=s*v.x/282,y=(511.5-v.y)/282,z=v.z/282;
   collar.push([jacket.count(),x,y,z]);
   return [x/unit,y/unit,z/unit,layer?wool:linen,shade,.045]
  });

  // Roll the lapel onto the fitted bodice, burying its lower tip.
  const edge=[[2,383,34,2,383,34],[3,404,34,15,404,32.4],[5,420,32,26,420,28.5],
   [6,432,30,32,436,24],[8,440,29,25,439,26],[11,447,27.4,29,445,23],
   [15,456,19,20,455,17]];
  jacket.strip(48,12,(u,t)=>{
   const i=Math.min(5,Math.floor(u*6)),f=u*6-i;
   const [x,y,z,X,Y,Z]=edge[i].map((a,k)=>a+f*(edge[i+1][k]-a));
   return [s*(x+t*(X-x)),y+t*(Y-y),z+t*(Z-z)+1.45*Math.sin(Math.PI*t)*step(u,0,.45),
    wool,.86+.09*t+.06*bell(t-.92,.09),.06]
  })
 }
 jacket.finishMesh();
 // This collar is already fitted in actor space. Restore it after the
 // stock bodice has been shaped, before computing the skin weights.
 return points=>{
  for(const [i,x,y,z] of collar)points.setXYZ(i,x,y,z)
 }
}

// Bind-space contour offsets in mm, sampled every 20 mm from 1.54 m.
// Left, right, occiput and face share a smooth cage with the hair and
// headwear. Keep the center of the face intact and fade into the collar.
function shapeHead(id,points){
 const rows=headSections[id],smooth=THREE.MathUtils.smoothstep;
 for(let i=0;i<points.count;i++){
  const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
  if(y<=1.51)continue;
  const u=Math.max(0,Math.min((y-1.54)*50,rows.length-1)),n=Math.floor(u),t=u-n;
  const a=rows[Math.max(0,n-1)],b=rows[n],c=rows[n+1]||b,d=rows[n+2]||c;
  const section=k=>b[k]+.5*t*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(3*(b[k]-c[k])+d[k]-a[k])));
  const f=.001*smooth(y,1.51,1.59);
  points.setX(i,x+f*THREE.MathUtils.lerp(section(0),section(1),smooth(x,-.061,.061)));
  points.setZ(i,z+f*THREE.MathUtils.lerp(section(2),section(3),smooth(z,-.035,.103)))
 }
}
const headSections={
 waitress:[[-12,8,12,-10],[-9,5,4,-3],[-7,4,-3,7],[-7,9,-14,6],[-8,11,-22,4],[-6,6,-17,2],[-4,4,-13,-2],[-5,3,-12,-6],[-5,2,-15,-7],[-3,-1,-15,-7],[4,-5,-3,-10],[10,-11,11,-14],[6,-12,20,-22],[-9,-4,23,-30],[-18,3,11,-26],[-7,1,2,-7],[-1,0,0,-1]],
 mother:[[-18,19,-9,20],[-15,16,-11,17],[-10,13,-13,16],[-12,12,5,10],[-12,13,12,7],[-5,4,12,6],[1,-4,9,8],[-4,2,12,6],[-9,10,15,5],[-12,11,-2,0],[-9,-6,-3,-9],[-1,-21,28,-8],[10,-18,30,-5],[22,2,30,15],[22,16,30,30],[5,3,7,8],[1,1,1,1]],
 physicist:[[-3,7,1,0],[9,-4,12,-6],[13,-3,21,-12],[-5,15,7,-10],[-8,17,1,-12],[-8,16,-3,-18],[-6,15,-7,-17],[-4,12,-7,-7],[-1,10,0,0],[10,7,8,2],[22,7,16,5],[22,3,23,-11],[22,-10,28,-30],[22,-13,26,-30],[5,-2,6,-7],[1,0,1,-1],[0,0,0,0]],
 traveler:[[-11,6,25,-21],[-8,4,24,-10],[-15,9,30,13],[-15,9,26,4],[-9,6,17,-8],[-11,9,-8,-3],[-14,12,-15,-1],[-10,7,-13,-14],[-8,3,-13,-14],[-7,2,-12,-13],[-7,3,-7,-14],[-7,3,7,-16],[-2,-7,23,-17],[9,-16,25,-23],[15,-10,19,-20],[4,-3,4,-4],[1,0,1,-1]],
 engineer:[[-19,16,-13,20],[-18,19,-11,16],[-22,22,-13,13],[-7,15,-2,6],[10,1,18,3],[7,-5,19,0],[-3,2,-5,-1],[-11,5,-9,-1],[-8,5,7,-5],[-3,5,26,-17],[5,-8,30,-24],[8,-12,27,-18],[6,-22,30,-13],[-10,-22,30,-5],[-22,-22,30,2],[-14,-15,11,0],[-5,-5,5,0]],
 present:[[-18,12,-13,16],[-17,14,-17,9],[-22,16,-28,-5],[-6,-4,-26,-11],[6,-15,-6,-14],[7,-17,6,-16],[2,-13,-11,-17],[-12,-5,-23,-23],[-20,-5,-8,-15],[5,-22,8,-16],[22,-22,3,-30],[22,-22,5,-30],[22,-22,24,-30],[22,-22,30,-30],[22,-22,30,-16],[8,-2,20,-6],[4,0,11,-2]],
 child:[[15,-12,15,-4],[9,-4,20,7],[2,6,23,15],[9,-2,14,13],[12,-3,1,10],[13,-5,-7,10],[11,-7,-12,5],[10,-9,-12,-11],[11,-14,-8,-25],[16,-17,-6,-30],[17,-16,-5,-30],[18,-12,-6,-29],[17,-1,-12,-28],[7,11,-23,-24],[-5,17,-30,-11],[2,1,-18,-2],[3,-3,1,0],[4,-4,4,0],[4,-4,1,0],[4,-4,0,0]],
 nurse:[[-19,19,-14,12],[-16,19,-12,9],[-15,21,-12,10],[-9,18,-22,5],[-6,16,-28,4],[-8,15,-20,2],[-13,12,-7,0],[-7,7,0,1],[1,4,2,6],[2,9,6,8],[3,10,12,1],[8,-2,16,-9],[7,-3,17,-11],[7,5,1,-10],[5,5,-22,-12],[1,1,-19,-5],[0,0,-6,-1]],
 driver:[[-10,16,-19,15],[-5,14,-20,11],[10,8,-18,-6],[5,15,-17,-8],[-2,22,-15,0],[2,22,-1,15],[2,22,9,29],[2,10,3,12],[5,10,-6,4],[2,15,-18,2],[0,13,-17,5],[3,6,2,6],[9,-2,19,-18],[10,-8,3,-30],[3,-2,1,-30],[1,-1,0,-8],[0,0,0,-4]],
 watchman:[[-15,9,-15,9],[-10,3,-19,8],[-7,0,-29,2],[-9,0,-15,-5],[-10,-4,3,-4],[-4,-9,9,-4],[-2,-11,8,-6],[-7,-10,6,-13],[-12,-5,-10,-9],[-11,-4,-13,-11],[3,-17,7,-30],[22,-22,20,-30],[22,-22,17,-30],[22,-22,10,-30],[14,-15,7,-20],[5,-6,-7,-7],[2,-3,-5,-3]],
 reader:[[-14,-1,10,12],[-9,-4,5,12],[-4,-9,1,9],[-1,-11,-1,1],[0,-13,9,-2],[-2,-12,12,-8],[-8,-5,3,-13],[-5,-9,-4,-8],[-4,-12,-4,-5],[-6,-5,-3,-7],[-4,-1,2,-2],[1,-7,16,-3],[12,-12,24,-14],[19,-5,19,-13],[7,-1,3,-3],[1,0,-1,0],[0,0,0,0]],
 patron:[[-6,-1,-14,22],[-6,-3,-15,22],[-4,-4,-24,26],[4,-7,-24,25],[5,-8,-11,21],[5,-7,3,10],[2,-2,10,5],[-2,2,18,5],[-3,3,24,5],[-3,3,15,-1],[-3,3,9,-6],[-3,3,4,-11],[0,0,2,-16],[0,0,0,-10],[0,0,0,-4],[0,0,0,-1],[0,0,0,0]],
 matron:[[-19,19,-10,-7],[-18,15,-15,-10],[-22,5,-23,-14],[-21,2,-20,-13],[-18,-1,-4,-12],[-12,-7,9,-14],[-6,-13,12,-15],[-2,-17,11,-15],[1,-21,7,-14],[2,-22,8,-15],[1,-22,18,-20],[7,-22,27,-24],[15,-22,30,-24],[15,-22,30,-20],[8,-22,30,-13],[5,-8,21,-4],[0,-2,6,-1]],
 guest:[[-14,2,2,-13],[-9,-2,-2,-11],[-4,-5,3,-11],[-1,-8,12,-11],[7,-18,21,-9],[3,-20,30,-10],[-4,-16,25,-14],[-6,-17,19,-12],[-4,-19,17,-8],[-4,-16,19,-9],[0,-17,27,-8],[16,-22,30,-11],[22,-20,30,-13],[10,-9,30,-5],[2,-2,13,-1],[0,0,2,0],[0,0,0,0]],
 socialite:[[-14,14,-5,-17],[-10,12,-6,-10],[-6,6,-5,5],[-3,5,-9,10],[0,6,-14,11],[4,-3,-8,12],[-7,-4,-5,5],[-15,-6,-3,5],[-11,-6,5,10],[-10,-5,22,11],[-12,-3,30,11],[-11,-4,30,-10],[-4,-15,30,-30],[3,-17,30,-30],[-3,-10,30,-12],[-2,-5,11,-2],[-1,-1,2,0]]
};

// Section offsets in millimetres, in actor space before binding. Keep
// all the sewn pieces on the same curve so the facings follow the chest.
function cutTraveler(obj,p){
 const mix=THREE.MathUtils.lerp,step=THREE.MathUtils.smoothstep;
 const section=(r,a)=>{
  let i=0;
  while(i<a.length-2 && r>a[i+1][0])i++;
  const b=a[i],c=a[i+1],t=Math.max(0,Math.min(1,(r-b[0])/(c[0]-b[0])));
  return b.slice(1).map((v,k)=>mix(v,c[k+1],t))
 };
 // Height is counted down from the crown in 512 divisions of the
 // standing figure. Sample at section centres. One metre spans 282.
 // Station, back depth, chest depth, half-width.
 const chest=[
  [50,21,-6,0],[66,21,-5,2],[74,16,-21,3],[82,41,-15,6],[90,28,0,12],
  [108,4,0,4],[126,-10,3,3],[144,0,10,0],[162,14,4,0],[180,18,-7,0],
  [198,25,-7,2],[220,28,-7,3],[260,29,-7,2],[280,27,-7,-9]
 ];
 const trouserCut=[
  [340,0,0,0],[396,-28,0,6],[418,-17,-4,8],[448,-11,4,9],
  [476,-12,4,5],[486,-6,7,0],[492,0,10,0],[502,0,0,0],[512,0,0,0]
 ];
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const r=511.5-y*282,s=Math.sign(x);
  if(obj===legs){
   const ankle=step(r,474,487);
   const [rear,front,gap]=section(r,trouserCut);
   z+=mix(rear,front,step(z,-.068,.042))*.001;
   // Keep each shoe on its own side of the rig. Taper around the
   // ankle centre rather than pressing the inner soles against x=0.
   const inset=gap*.001*(1-step(Math.abs(x),.015,.08));
   // Limit the inset smoothly so the calf never folds across the seam.
   const width=Math.abs(x)-Math.min(inset,.84*Math.abs(x));
   x=s*mix(width,.063+.92*(Math.abs(x)-.063),ankle);
   y+=.012*step(z,.033,.095)*step(y,.023,.05);
  }else if(obj===head){
   // Set the throat behind the two leaves, retaining the point of the chin.
   z-=.014*step(r,65,71)*(1-step(r,74,82))*step(z,.015,.060);
   z=mix(.035+(z-.035)*.52,z,step(r,-2,6));
   y-=.014*step(r,53,63)*step(z,-.018,.093);
   z-=.008*step(r,52,59)*step(z,.051,.095)+.016*step(r,45,57)*(1-step(z,-.02,.04));
  }else{
   const [back,front,w]=section(r,chest);
   y-=.026*(1-step(r,55,78))*(1-step(z,-.025,.045));
   z+=.001*mix(back,front,step(z,-.017,.077));
   x+=s*w*.001*step(Math.abs(x),0,.095);
   if(obj===coat||obj.parent===coat)x+=step(r,178,259)*(.106*x+.0035);
  }
  const h=511.5-y*282;
  if(h<94){
   const [left,right,nape,brow]=section(h,travelerContours);
   const ear=step(Math.abs(x),.044,.075);
   x+=.001*mix(left,right,step(x,-.046,.046))*ear;
   const nose=1-step(Math.abs(x),.004,.024);
   const detail=step(h,27,36)*(1-step(h,48,54));
   z+=.001*mix(nape,brow*mix(1,nose,detail),step(z,-.014,.079))
  }
  if(obj===coat&&h<110){
   // Roll the lapel tips into the chest and clear the centre of the shirt.
   z-=.011*step(z,.052,.088)*(1-step(h,91,97))*(1-step(Math.abs(x),.018,.063));
  }
  if(obj===head){
   z-=.003*step(h,63,66)*step(z,.096,.12);
  }
  p.setXYZ(i,x,y,z)
 }
 if(obj===coat)fitCollar(p);
}
// Residual sculpt after the shared head fit. Each station gives offsets
// in mm on the left, right, rear and forward surfaces of a single mesh.
const travelerContours=[
 [0,-1.1,-0.5,0,-1],[2,1.7,3.5,2,-8],[4,0.6,-0.8,0.1,-1.8],
 [6,0,-8,-6.7,6],[8,-0.4,-5.6,-2.8,2.2],[10,-2.3,0.5,6.3,0.2],
 [12,-2.5,1.2,5.8,1.6],[14,2.7,-1.5,-1.3,1.7],[16,4.8,-4.2,-3,1.7],
 [18,4.1,-4.1,-2.2,-1.4],[20,2.4,-2.4,-0.8,-1.8],[22,0.8,-0.8,0,0],
 [24,0,1.2,0,-0.2],[26,0,0.2,0,-2.6],[28,0.8,-2.2,0,1.7],
 [30,0.8,0.4,-0.8,4.2],[32,-0.4,2.2,-1.4,-1.9],[34,0,1.6,-0.2,-2.7],
 [36,0.8,-0.6,0,0.1],[38,2.3,-1.3,0,0.1],[40,1.7,-2.6,1.2,1.6],
 [42,-1.7,1.2,2.4,3.6],[44,-2.2,0.8,0.4,7.2],[46,-0.5,-0.4,-3.4,4.8],
 [48,4,-1.8,1,0.4],[50,4,-1.2,1.8,-1.6],[52,0.8,0.2,-0.4,0.8],
 [54,0.6,0.9,-1.7,1.4],[56,1.4,-0.2,0.4,1.9],[58,4.3,-1.6,3.2,0.3],
 [60,0.5,3.4,9,-0.2],[62,-6,15.5,-1.7,1.4],[64,-13.8,19.2,-5.5,-2.7],
 [66,-13.9,12.3,-2,-10.9],[68,-7.8,4.9,-0.2,-4],[70,-3.1,2.7,0,-12.6],
 [72,-2.3,2.3,-5.3,-7.7],[74,-1.6,1.6,-12.6,-6],[76,-2.3,1.3,-1.9,-5.2],
 [78,-2.4,-0.8,7,-5.6],[80,-3,-0.8,7.1,-2.3],[82,-3.4,2.5,4.4,1.4],
 [84,-1.2,2.2,2.3,2.4],[86,0,1.7,0,0.5],[88,-2.5,1.3,-0.9,-1.2],
 [90,-8.8,5,-0.7,-2.5],[92,0,0,0,0],[94,0,0,0,0]
];
