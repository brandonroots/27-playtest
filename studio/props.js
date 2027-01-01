function mug(a,x,y,z,paper=false){
 const o=group(a,x,y,z);
 function ring(y,r,h,color,bottom=r){
  mesh(o,new T.CylinderGeometry(r,bottom,h,28),new T.MeshStandardMaterial({color,roughness:.65}),0,y,0)
 }
 ring(0,.045,.11,0xb2a384,paper?.031:.042);
 ring(.055,.047,.006,0xe5cc9d);
 ring(.032,.046,.008,0x6f4232);
 ring(.059,.043,.002,0x201612);
 return o
}
// A shallow parcel with the ribbon tied flat for the tailored coat.
function setParcelCut(parcel,study){
 parcel.scale.z=study?.565:1;
 for(const loop of parcel.children)if(loop.name==='Gift bow'){
  loop.rotation.x=study?1.38:0;
  loop.position.y=study?.222:.239
 }
}
// Small practical sets and hard props, built once per take in mannequin space.
function makeProps(g,key,seat=.461,tailoredBag=false,inCity=false){
 const p={},steel=0x222928,dark=0x292928,cream=0xb2a384,gold=0x846c48,brass=0x786747;
 const lamp=new T.DirectionalLight(0xffe1b0,2);
 lamp.position.set(-2,4,1);
 if(!inCity)g.add(lamp,new T.HemisphereLight(0xf1ede1,0x716449,1.35));
 const mat=color=>new T.MeshStandardMaterial({color,roughness:.65});
 function block(a,x,y,z,w,h,d,c){return box(a,x,y,z,w,h,d,mat(c))}
 function tin(a,x,y,z,r,h,c,r2=r){
  return mesh(a,new T.CylinderGeometry(r,r2,h,28),mat(c),x,y,z)
 }
 function reel(a,r){
  const o=group(a);
  tin(o,0,0,0,r,.023,0x766e60);
  tin(o,0,0,0,.016,.036,dark);
  for(let i=0;i<6;i++){
   const petal=group(o);petal.rotation.y=i*tau/6;
   tin(petal,r*.62,0,0,r*.224,.025,dark)
  }
  return o
 }
 const seated=['read','sip'].includes(key),diner=seated||['pour','wipe'].includes(key);
 if(!inCity&&(diner||['map','tape'].includes(key))){
  block(g,0,-.06,0,14,.12,12,0x393b34);
  block(g,0,1.5,-1.65,14,4,.14,diner?0x43423b:0x353932);
  for(let i=-5;i<=5;i++){
   const x=i*1.05;
   if(diner){
    box(g,x,1.64,-1.558,1,1.5,.02,0x566362);
    box(g,x,2.08,-1.534,1,.036,.03,steel);
    block(g,x,.71,-1.36,1.04,.41,.18,0x4e2e22)
   }else{
    block(g,x,1.61,-1.495,.99,1.06,.21,0x282e29);
    for(let j=0;j<4;j++)block(g,x,1.31+.18*j,-1.37,.86,.145,.05,0x393b32)
   }
   if(i%2)continue;
   tin(g,x,2.75,-.6,.005,1.1,ink);
   tin(g,x,2.19,-.6,.085,.128,dark,.218);
   box(g,x,2.12,-.6,.29,.011,.24,0xffdda5);
   glow(g,x,2.1,-.6,2.66,3,.54)
  }
  const y=seated?.704:.938,z=seated?.335:.58;
  block(g,0,y-.042,z,3.64,.084,.6,diner?0x574439:0x483d30);
  block(g,0,y-.036,z+.303,3.65,.052,.012,0x84765f);
  block(g,0,(y-.09)/2,z+.096,3.54,y-.09,.34,0x302d29);
  if(diner)for(let j=0;j<2;j++){
   tin(g,-.59+j*.077,y+.06,z,.032,.12,cream);
   tin(g,-.59+j*.077,y+.127,z,.03,.023,steel,.032)
  }
  if(diner)mug(g,.65,y+.056,z);
  const spill=pool(g,0,z,2.73,.61,.22,0xffb458);spill.position.y=y+.001;
  for(const s of [-1,1]){
   glow(g,1.43*s,1.59,-1.21,2.9,2.5,.23,0xf5b66a);
   if(diner){
    for(let j=0;j<5;j++)glow(g,s*(.55+j*.29),1.53+.07*Math.sin(j*2),-1.435,.088,.09,.49,0xffb35e);
    block(g,s*.931,y+.129,z,.173,.25,.12,0x453e32);
    block(g,s*.931,y+.15,z+.063,.131,.134,.009,cream)
   }
  }
 }
 if(!inCity&&(seated||key==='sit')){
  block(g,0,seat-.037,-.354,.49,.073,.401,0x48362c);
  for(const s of [-1,1]){
   block(g,s*.19,.467,-.532,.037,.934,.04,steel);
   block(g,s*.19,(seat-.032)/2,-.189,.037,seat-.032,.04,steel)
  }
  block(g,0,.816,-.544,.451,.235,.041,0x473427)
 }
 if(key==='bag'){
  const o=p.bag=group(g);
  if(tailoredBag){
   // A tapered frame bag. The bail is centred at the grip socket.
   const shell=new T.CylinderGeometry(1,1,1,32);
   const v=shell.attributes.position;
   for(let i=0;i<v.count;i++){
    const taper=1-.23*(v.getY(i)+.5);
    const square=x=>Math.sign(x)*Math.pow(Math.abs(x),.38);
    v.setXYZ(i,.074*taper*square(v.getX(i)),.153*v.getY(i)-.157,.127*taper*square(v.getZ(i)))
   }
   shell.computeVertexNormals();mesh(o,shell,mat(0x3e352b));
   block(o,0,-.081,0,.119,.007,.195,gold);
   const bail=new T.CatmullRomCurve3([V(0,-.082,-.074),V(0,-.016,-.057),
    V(0,0,-.039),V(0,0,.039),V(0,-.016,.057),V(0,-.082,.074)]);
   mesh(o,new T.TubeGeometry(bail,36,.007,8,false),mat(0x665940));
   block(o,0,-.077,0,.022,.012,.034,gold)
  }else{
  block(o,0,-.176,0,.117,.19,.26,0x32281f);
  block(o,0,-.086,0,.119,.012,.254,gold);
  block(o,0,0,0,.013,.015,.118,dark);
  for(const s of [-1,1])block(o,0,-.04,.055*s,.013,.085,.014,dark)
  }
 }
 if(['coffees','offer','passCup'].includes(key)){
  p.cups={};
  for(const s of [-1,1])p.cups[s]=mug(g,0,0,0,true)
 }
 if(['parcel','adjust'].includes(key)){
  const o=p.parcel=group(g);
  o.name='Parcel';
  block(o,0,0,0,.568,.435,.28,0x403933).name='Wrapping';
  block(o,0,0,0,.023,.44,.285,cream);
  block(o,0,.036,0,.574,.021,.286,cream);
  for(const s of [-1,1]){
   const loop=mesh(o,new T.TorusGeometry(.042,.006,6,24),mat(gold),s*.039,.239,0);
   loop.scale.y=.36;loop.rotation.z=.38*s;
   loop.name='Gift bow'
  }
 }
 if(['serve','pour'].includes(key)){
  const pot=p.pot=group(g);
  tin(pot,0,0,0,.085,.161,steel,.103);
  tin(pot,0,-.08,0,.105,.014,brass);
  tin(pot,0,.088,0,.047,.024,brass,.094);
  tin(pot,0,.112,0,.022,.029,dark);
  tin(pot,.103,.061,0,.019,.126,brass,.032).rotation.z=-.74;
  for(const s of [-1,1])block(pot,-.12,.01+s*.061,0,.084,.016,.022,dark);
  block(pot,-.156,.01,0,.02,.14,.024,dark);
  if(key==='pour'){
   const cup=inCity?null:mug(g,.044,.994,.4);
   if(!inCity)tin(g,.044,.94,.4,.076,.005,0x726452);
   if(cup)cup.children.at(-1).visible=false;
   p.liquid=inCity?new T.Group():tin(g,.044,1.022,.4,.044,.004,0x351e11);
   p.steam=inCity?[]:Array.from({length:6},()=>glow(g,0,0,0,.06,.06,.04,0xe2e4db));
   p.stream=tin(g,0,0,0,.004,1,0x371b0f);p.stream.geometry.translate(0,-.5,0)
  }
 }
 if(key==='wipe')p.rag=block(g,0,0,0,.16,.026,.134,0x877e66);
 if(key==='map'||key==='read'){
  p.item=group(g);
  for(const s of [-1,1]){
   const page=group(p.item);page.rotation.y=s*.18;
   block(page,s*.12,0,0,.24,.336,.004,cream);
   for(let j=0;j<15;j++){
    block(page,s*.12,.127-j*.018,.003,.196,j===0?.012:.002,.002,0x675c49)
   }
   block(page,s*.158,.063,.006,.112,.077,.003,0x514f46)
  }
  if(key==='map'){
   p.item.rotation.x=-Math.PI/2;p.item.position.set(0,.94,.47);
   p.item.children.forEach(o=>o.rotation.y=0);
   for(let i=-2;i<=2;i++)block(p.item,i*.085,0,.01,.005,.306,.002,steel).rotation.z=.26;
   mesh(p.item,new T.TorusGeometry(.042,.004,5,35),mat(0x762f19),.06,.052,.016)
  }
 }
 if(key==='reel'){p.item=reel(g,.176);p.item.rotation.order='YXZ';p.item.children.forEach(o=>o.applyMatrix4(new T.Matrix4().makeRotationX(Math.PI/2)))}
 if(key==='tape'){
  block(g,0,.982,.484,.48,.087,.37,dark);
  p.reels=[-1,1].map(s=>{const o=reel(g,.099);o.position.set(s*.114,1.041,.54);return o});
  for(let i=-3;i<=3;i++)block(g,i*.045,1.036,.345,.032,.018,.045,i===3?0x903928:cream)
 }
 if(key==='watch')p.watch=tin(g,0,0,0,.032,.033,brass);
 if(key==='toast'){
  const o=p.glass=group(g);
  tin(o,0,0,0,.005,.099,cream);
  tin(o,0,-.05,0,.037,.006,cream);
  tin(o,0,.067,0,.047,.064,0x845532,.016)
 }
 if(key==='sip')p.glass=mug(g,0,0,0);
 if(key==='search'){
  const o=p.torch=group(g);
  tin(o,0,0,0,.027,.217,steel).rotation.x=Math.PI/2;
  tin(o,0,0,.126,.053,.076,brass,.026).rotation.x=Math.PI/2;
  tin(o,0,0,.166,.051,.006,0xffe4ad).rotation.x=Math.PI/2;
  glow(o,0,0,.18,.4,.4,.61);
  for(let i=1;i<=18;i++)glow(o,0,0,.17+i*.083,.155+i*.049,.155+i*.049,.13*(1-i/19))
 }
 return p
}
