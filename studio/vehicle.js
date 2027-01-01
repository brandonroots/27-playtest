// Independent, seekable cab blocking on the same metre scale as the city.
// +Z is the bonnet. The driver's side is +X.
const vehicleClips={
 enter:{label:'Board cab',duration:6.4},exit:{label:'Leave cab',duration:6.4},
 steer:{label:'Steer · check mirror',duration:6},ignition:{label:'Failed ignition',duration:5.4},
 glovebox:{label:'Glove box · flashlight',duration:6},
 hood:{label:'Release and raise hood',duration:4.6},
 battery:{label:'Lift battery',duration:4.8},batteryInstall:{label:'Fit battery',duration:4.8}
};
function makeVehicle(stage,actor,key){
 const {rig,root,id,height}=actor,B=rig.bones,k=height/1.82;
 const boarding=key==='enter'||key==='exit',driver=id==='driver',rear=boarding&&!driver;
 const service=['hood','battery','batteryInstall'].includes(key);
 const lining=0x232626,black=0x121619,steel=0x797970,rubber=0x1c1d1c,trim=0xaca691,body=0x283030,seat=0x473f33;
 const mats=new Map();
 function mesh(parent,geo,color,x=0,y=0,z=0){
  if(typeof color==='number'){
   if(!mats.has(color))mats.set(color,new T.MeshLambertMaterial({color}));
   color=mats.get(color)
  }
  const obj=new T.Mesh(geo,color);obj.position.set(x,y,z);parent.add(obj);return obj
 }
 function box(p,x,y,z,w,h,d,c){return mesh(p,new T.BoxGeometry(w,h,d),c,x,y,z)}
 function rod(p,a,b,r,c,n=12){
  const u=V(...a),v=V(...b),m=u.clone().lerp(v,.5);
  const o=mesh(p,new T.CylinderGeometry(r,r,u.distanceTo(v),n),c,m.x,m.y,m.z);
  o.quaternion.setFromUnitVectors(V(0,1,0),v.sub(u).normalize());return o
 }
 const light=new T.DirectionalLight(0xffdc9f,1.85);light.position.set(-2,4,-3);
 stage.add(new T.HemisphereLight(0xe0e2db,0x87795d,1.65),light);
 const shell=group(stage),roof=group(stage),near=group(stage),far=group(stage);
 const glass=new T.MeshLambertMaterial({color:0x151d20,transparent:true,opacity:.72,depthWrite:false});
 // Use the station's pools for the common ground plane and tyre contacts.
 if(typeof pool==='function'){
  pool(stage,0,0,4.28,8.15,.937);
  pool(stage,0,0,3.27,6.16,.875);
  for(const s of [-1,1])for(const z of [-1.43,1.48])pool(stage,s*.906,z,.64,1.175,.965)
 }
 function pane(parent,corners){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(corners.flat(),3));geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();
  mesh(parent,geo,glass)
 }
 glass.side=T.DoubleSide;
 const warm=new T.MeshBasicMaterial({color:0xf3cd88});
 const shape=(p,z,rows,c)=>mesh(p,coachwork(rows,40,.235),c,0,0,z);
 // Wheelbase, waist line and hood hinges match bellhavenCab and blackout.js.
 box(shell,0,.206,0,1.78,.072,4.42,black);
 shape(shell,-1.78,[[.29,1.81,1.01,0],[.82,1.925,1.075,0],[.91,1.85,1.07,0]],body);
 shape(shell,1.095,[[.29,1.82,.17,0],[.91,1.91,.17,0]],body);
 box(shell,0,.59,2.257,1.88,.6,.103,body);
 for(const s of [-1,1]){
  const side=s>0?near:far;
  box(side,s*.859,.602,1.684,.181,.608,1.095,body);
  box(side,s*.902,.275,-.088,.104,.17,2.31,body);
  for(const z of [-1.43,1.48]){
   const axle=(a,b,r,c)=>rod(side,[s*a,.331,z],[s*b,.331,z],r,c,36);
   axle(.803,.988,.331,black);axle(.986,.996,.247,rubber);
   axle(.996,1,.215,trim);axle(1,1.019,.204,0x494b48);axle(1.019,1.023,.12,steel)
  }
  for(const [z,d] of [[-1.79,1.04],[1.65,1.28]])box(side,s*.96,.814,z,.019,.018,d,steel);
  box(shell,s*.72,.688,-2.326,.262,.084,.016,0x78342a);
  for(const x of [.588,.795]){
   rod(shell,[s*x,.704,2.306],[s*x,.704,2.331],.102,steel,24);
   rod(shell,[s*x,.704,2.331],[s*x,.704,2.34],.084,trim,24)
  }
  box(shell,0,.357,s*2.315,1.943,.092,.087,steel);
  for(const [z,d] of [[-1.36,-.98],[1.01,.45],[-.205,-.225]])rod(roof,[s*.923,.883,z],[s*.708,1.414,d],.046,body);
  if(s>0)for(const [z,d] of [[-1.36,-.98],[1.01,.45]]){
   pane(roof,[[-.917,.895,z],[.917,.895,z],[.713,1.398,d],[-.713,1.398,d]])
  }
 }
 for(let j=-5;j<=5;j++)box(shell,0,.69+j*.027,2.318,.91,.012,.036,steel);
 shape(roof,-.288,[[1.394,1.48,1.52,0],[1.43,1.44,1.49,0],[1.474,1.19,1.274,0]],body);
 box(roof,0,1.478,.08,.332,.021,.159,black);
 shape(roof,.08,[[1.49,.292,.14,0],[1.59,.23,.11,0]],warm);
 // Small raised fleet numerals, no loaded font or bitmap.
 for(const s of [-1,1]){
  const badge=group(shell,.965*s,.686,-1.485);badge.rotation.y=s*Math.PI/2;
  for(const y of [-.069,0,.069])box(badge,-.059,y,0,.083,.018,.006,trim);
  for(const sign of [-1,1])box(badge,-.059+.033*sign,.034*sign,0,.017,.076,.006,trim);
  box(badge,.053,.069,0,.093,.018,.006,trim);
  box(badge,.066,-.005,0,.019,.143,.006,trim).rotation.z=-.388
 }
 if(typeof glow==='function')glow(roof,0,1.555,.08,.74,.423,.32);
 const door=group(stage);
 for(const s of [-1,1])for(const back of [false,true]){
  const moving=s===1&&back===rear,hinge=back?-.21:1,length=back?1.055:1.205;
  const p=moving?door:group(s>0?near:far);
  p.position.set(.907*s,0,hinge);
  const mid=-length/2;
  box(p,0,.632,mid,.104,.538,length-.006,body);
  box(p,.058*s,.814,mid,.013,.018,length-.006,steel);
  box(p,-.063*s,.632,mid,.034,.473,length-.036,seat);
  box(p,-.11*s,.637,mid,.081,.048,.37,lining);
  box(p,-.104*s,.715,-.37,.064,.027,.13,steel);
  for(const y of [.657,.784])rod(p,[-.093*s,y,-.488],[-.203*s,y,-.488],.018,steel);
  rod(p,[-.203*s,.657,-.488],[-.203*s,.784,-.488],.029,lining);
  box(p,.071*s,.749,.15-length,.037,.028,.149,trim);
  pane(p,[[0,.895,-length],[0,.895,0],[-s*.18,1.395,back?0:-.515],[-s*.18,1.395,back?-.77:-length]]);
  for(const edge of [-length+.018,-.018]){
   const top=back?Math.max(edge,-.77):Math.min(edge,-.515);
   rod(p,[0,.895,edge],[-s*.18,1.395,top],.018,body)
  }
  box(p,-s*.18,1.39,back?-.4:-.848,.036,.024,back?.78:.694,body)
 }
 let bench;
 for(const z of [-.78,.048]){
  const pad=shape(shell,z,[[.33,1.62,.446,0],[.402,1.657,.499,0],[.438,1.629,.467,0]],seat);
  if(rear===(z<0))bench=pad;
  const back=group(shell,0,.401,z-.215);back.rotation.x=-.143;
  box(back,0,.268,0,1.609,.553,.112,seat);
  for(let j=-9;j<=9;j++)box(back,j*.081,.286,.057,.004,.451,.005,lining)
 }
 const dash=group(stage);
 // Recess the cubby so the lens can sit behind the closed flap.
 box(dash,.444,.838,.787,.825,.197,.328,lining);
 box(dash,-.691,.838,.787,.331,.197,.328,lining);
 box(dash,-.247,.92,.787,.556,.034,.328,lining);
 box(dash,-.247,.812,.873,.556,.149,.035,black);
 box(dash,-.247,.736,.745,.556,.013,.243,seat);
 box(dash,.424,.804,.614,.808,.013,.026,steel);
 for(let j=-2;j<=2;j++)box(dash,.441+.065*j,.869,.621,.023,.008,.021,warm);
 const wheel=group(dash,.439,.934,.391);
 wheel.rotation.x=.55;
 rod(dash,[.439,.934,.391],[.439,.751,.709],.042,black);
 mesh(wheel,new T.TorusGeometry(.184,.014,10,48),rubber);
 for(const x of [-1,1])rod(wheel,[0,0,0],[x*.18,.032,0],.012,steel);
 rod(wheel,[0,0,-.015],[0,0,.024],.052,body);
 const ignition=group(dash,.175,.768,.581);
 rod(ignition,[0,0,0],[0,0,.047],.011,trim);
 box(ignition,0,0,-.008,.042,.022,.023,rubber);
 const flap=group(dash,-.246,.736,.608);
 box(flap,0,.094,0,.564,.195,.019,body);box(flap,.119,.154,-.019,.094,.018,.026,steel);
 const torch=group(stage);
 rod(torch,[-.127,0,0],[.079,0,0],.031,black);
 rod(torch,[.079,0,0],[.146,0,0],.052,steel);
 rod(torch,[.146,0,0],[.15,0,0],.041,warm);
 torch.visible=key==='glovebox';
 const bonnet=new T.Group(),cell=new T.Group(),lid=new T.Group();
 cell.name='Service battery';
 stage.add(bonnet,cell);bonnet.add(lid);
 lid.name="Hinged hood";
 box(lid,0,.003,.54,1.56,.034,1.066,0x191f20);
 const cast=0x343939,alloy=0x636661,painted=0x3f4b4c;
 // Pressed inner reinforcement, weather seals, latch and hinge returns.
 for(const s of [-1,1]){
  rod(lid,[s*.68,-.021,.1],[s*.68,-.021,.98],.023,cast);
  rod(lid,[s*.68,-.021,.1],[s*.09,-.021,.93],.021,cast);
  box(bonnet,s*.746,-.228,.54,.036,.46,1.047,lining);
  box(bonnet,s*.722,-.033,.54,.057,.052,1.038,cast);
  box(bonnet,s*.615,-.29,.343,.24,.264,.57,rubber);
  box(bonnet,s*.632,-.087,.094,.039,.156,.071,steel)
 }
 box(lid,0,-.045,1,.12,.052,.045,steel);
 box(bonnet,0,-.449,.54,1.52,.043,1.05,black);
 for(const z of [.034,1.045])box(bonnet,0,-.242,z,1.5,.411,.034,rubber);
 // Longitudinal V8, stamped covers and round carburetor air cleaner.
 box(bonnet,0,-.299,.472,.53,.283,.64,cast);
 for(const s of [-1,1]){
  const cover=box(bonnet,s*.236,-.168,.46,.168,.115,.579,painted);
  cover.rotation.z=-s*.38;
  for(let j=-1;j<=1;j++)rod(bonnet,[s*(.22+j*.031),-.1-j*.012,.204],[s*(.22+j*.031),-.1-j*.012,.72],.007,steel);
  for(let j=0;j<4;j++){
   const z=.236+j*.134;
   rod(bonnet,[s*.303,-.204,z],[s*.388,-.327,z+.044],.032,0x443a32);
   rod(bonnet,[s*.323,-.18,z],[s*.141,-.108,.16+j*.023],.008,black)
  }
 }
 for(const [lo,hi,r,color] of [[-.22,-.116,.114,steel],[-.116,-.043,.212,rubber],[-.043,-.03,.217,alloy],[-.03,-.022,.196,cast],[-.022,-.011,.024,alloy]])
  rod(bonnet,[0,lo,.426],[0,hi,.426],r,color);
 box(bonnet,0,-.239,.963,.864,.354,.072,black);
 for(let i=-12;i<=12;i++)box(bonnet,i*.032,-.24,.923,.009,.289,.012,cast);
 box(bonnet,0,-.07,.963,.89,.055,.078,steel);
 rod(bonnet,[.236,-.05,.963],[.236,-.022,.963],.031,alloy);
 for(const [x,y,r] of [[0,-.284,.095],[.304,-.226,.067],[-.227,-.197,.061]]){
  rod(bonnet,[x,y,.744],[x,y,.854],r,steel);
  rod(bonnet,[x,y,.854],[x,y,.873],r*.89,rubber)
 }
 function hose(points,r,color){
  mesh(bonnet,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v))),16,r,8),color,0,0,0)
 }
 hose([[-.31,-.068,.95],[-.255,-.061,.838],[0,-.078,.743],[0,-.143,.637]],.032,rubber);
 hose([[.4,-.218,.066],[.461,-.077,.311],[.42,-.151,.592],[.342,-.249,.728]],.016,black);
 box(bonnet,.542,-.2,.831,.328,.288,.234,0x393e3c);
 rod(bonnet,[.541,-.06,.83],[.541,-.034,.83],.045,rubber);
 box(bonnet,-.535,-.305,.8,.36,.035,.227,steel);
 for(const s of [-1,1]){
  rod(cell,[s*.122,-.114,0],[s*.122,-.088,0],.015,s<0?0x783427:alloy);
  hose([[s*.122-.535,-.041,.8],[s*.126-.535,-.054,.696],[-.457,-.187,.56]],.009,s<0?0x562929:black)
 }
 box(cell,0,-.219,0,.32,.204,.185,0x252526);
 box(cell,0,-.116,0,.336,.03,.196,0x484337);
 box(cell,0,-.213,.094,.183,.074,.006,0xb08b55);
 box(cell,0,0,0,.223,.024,.028,trim);
 for(const sign of [-1,1]){
  box(cell,.106*sign,-.054,0,.016,.11,.022,trim);
  box(cell,.141*sign,-.087,0,.034,.031,.039,sign>0?0xa94026:0x948d79)
 }
 bonnet.position.set(0,.91,1.19);
 // The case travels with the passenger's free hand, then rests across the lap.
 const luggage=group(stage);
 const caseCarry=['traveler','present','nurse','mother','physicist'].includes(id)&&boarding;
 const gift=id==='present',leather=gift?0x6d3730:0x392d25;
 luggage.visible=caseCarry;
 if(caseCarry){
  box(luggage,0,-.207,0,.138,.294,.364,leather);
  for(const s of [-1,1]){
   box(luggage,0,-.207,s*.113,.141,.298,.016,gift?trim:lining);
   box(luggage,0,-.032,s*.053,.016,.066,.014,leather)
  }
  box(luggage,0,0,0,.019,.017,.119,leather);
  box(luggage,0,-.074,0,.141,.014,.369,trim)
 }
 const Q=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z));
 const targets={};
 function hand(s,goal,weight,pitch=-1.12,twist=0){
  const side=s>0?'Left':'Right',q=Q(pitch,0,twist);
  const shoulder=root.worldToLocal(B[side+'UpperArm'].getWorldPosition(V()));
  const pos=shoulder.add(V(s*.083,-.546,.09).multiplyScalar(k)).lerp(root.worldToLocal(goal.clone()),weight);
  if(rig.study&&boarding&&weight<1){
   // Lead with the elbow on the way to the latch. The grip socket
   // follows an arc outside the coat until the fingers meet the door.
   const [width,,pad]=handRoom[id];
   const reach=Math.sin(Math.PI*weight);
   const edge=(width+pad+40)*.001*k;
   pos.x+=s*(Math.max(0,edge-s*pos.x)*(1-ease(weight,.55,1))+.055*k*reach);
   pos.y+=.14*k*reach;
   pos.z+=.065*k*reach
  }
  if(boarding&&rig.study&&s>0){
   // On a broad coat the latch hand can cross the midline. Let
   // the knuckles lead along the front of the coat, not through it.
   const [width,depth,pad,centre]=handRoom[id];
   const near=1-ease(pos.y-rig.rest.Hips.y,.19*k,.34*k);
   const across=1-ease(Math.abs(pos.x)/k,width*.00076,(width+pad)*.001);
   const front=(depth+pad+centre+55)*.001*k;
   pos.z+=near*across*Math.max(0,front-pos.z)
  }
  const rotation=Q(-.16).slerp(q,weight);
  pos.sub(V(0,-.066*k,.018*k).applyQuaternion(rotation));
  rig.solve(side+'UpperArm',side+'LowerArm',side+'Hand',pos,V(s*.63,-.91,-.48),rotation);
  targets[side]=goal
 }
 function foot(s,goal,yaw=0,knee=null){
  const side=s>0?'Left':'Right';
  rig.solve(side+'UpperLeg',side+'LowerLeg',side+'Foot',root.worldToLocal(goal.clone()),knee||V((rig.study?.025:.12)*s,.04,1),Q(0,yaw,0))
 }
 function place(x,y,z,yaw,lean,look,nod){
  root.position.set(x,y-rig.rest.Hips.y,z);
  root.rotation.set(0,yaw,0);root.updateMatrixWorld(true);
  B.Spine.rotation.x=lean*.72;B.Chest.rotation.x=lean*.28;
  B.Neck.rotation.y=.42*look;B.Head.rotation.y=.58*look;B.Head.rotation.x=nod
 }
 const coffees=boarding&&id==='engineer'?[mug(stage,0,0,0,true),mug(stage,0,0,0,true)]:null;
 const seatedZ=rear?-.775:.026;
 // Actor space moves with the pelvis during boarding. Enable the seat
 // plane only after the passenger is above the cushion.
 const cushion=new T.Box3(),colliders=[];
 cushion.cushion=true;
 function sample(time){
  const t=key==='exit'||key==='batteryInstall'?vehicleClips[key].duration-time:time;
  const e=(a,b)=>ease(t,a,b),pulse=(a,b,c,d)=>e(a,b)-e(c,d);
  const breath=.004*Math.sin(t*3.4);
  // Stow the cell below the pressed hood until the service take.
  cell.position.set(-.535,.883,1.99);
  if(service){
   const open=key==='hood',lift=e(1.17,2.67),bend=open?pulse(.16,1.07,1.4,2.62):pulse(.18,1.4,1.84,3.03);
   const back=e(2.54,4.25);
   lid.rotation.x=-1.16*(open?lift:1);
   cell.position.y+=.062*lift;
   const x=open?.023:-.429,z=2.635+.39*back-.067*bend;
   place(x,.88*k-.103*bend+breath,z,Math.PI,.909*bend,open?0:.16,.36-.19*bend);
   for(const s of [-1,1]){
    const step= s>0?e(2.51,3.34):e(3.23,4.24);
    foot(s,V(x-s*.123,.082*k+.06*Math.sin(step*Math.PI),2.62+s*.09+step*.39))
   }
   if(open){
    for(const s of [-1,1])hand(s,lid.localToWorld(V(-s*.178,-.024,1.062)),pulse(.18,1.09,1.903,2.453),-.6)
   }else{
    const up=e(1.69,2.65),out=e(2.51,3.41),lower=e(3.25,4.48);
    cell.position.set(-.535-.182*lower,.945+.392*up-.466*lower,1.99+.365*out+.427*back+.018*Math.sin(9*t)*lower);
    cell.rotation.x=.088*lower*Math.sin(7.7*t);
    hand(1,cell.position,e(.27,1.39),-.27);
    // Brace against the near lip of the engine bay. Pull back only
    // after straightening so the free wrist never passes under the
    // shoulder and flips the elbow through the back of the coat.
    const brace=rig.study?V(x+.31,.972+.04*up,1.93+.108*up):V(x+.337,1.017+.168*up,2.349+.24*up);
    hand(-1,brace,pulse(.3,1.32,2.25,3.32),-.45)
   }
   return
  }
  // Plant one foot at a time. Back the pelvis onto the cushion before the
  // trailing foot clears the sill. Keep the door open through that arc.
  const swing=boarding?pulse(.77,1.94,5.04,6.11):0;
  door.rotation.y=-1.225*swing;
  const sit=boarding?e(2.77,4.06):1,turn=boarding?e(3.57,4.97):1;
  const duck=boarding?pulse(2.51,3.62,4.44,5.28):0;
  const step=boarding?e(1.89,3.09):1;
  const yaw=boarding?(-1.38+2.95*step)*(1-turn):0;
  const latch=boarding?pulse(.08,.704,1.205,1.71):0;
  const hx=1.296+.29*swing*(1-step)-.141*step-.72*sit-.083*latch;
  const outsideZ=door.position.z-(rear?1.055:1.205)+.157;
  const hz=(outsideZ-.433*e(.734,1.47)+.423*e(1.42,1.986))*(1-step)+step*seatedZ;
  const reach=key==='glovebox'?pulse(.31,1.27,3.33,4.47):0;
  const crank=key==='ignition'?pulse(.39,1.11,1.67,2.06)+pulse(2.21,2.63,3.52,4.39):0;
  const glance=key==='steer'?pulse(1.31,1.93,2.42,3.49):0;
  const pull=boarding?pulse(4.65,5.09,5.47,5.97):0;
  const heightY=(rig.rest.Hips.y-(.023+.124*latch*ease(k,.71,1))*k)*(1-sit)+(.438+.108*k)*sit-.039*duck+breath;
  const lean=.082+.57*duck+.296*reach+.114*crank+(rear?.184:.443)*pull+.365*latch;
  const leanIn=key==='glovebox'?.225*pulse(1.48,1.96,2.48,3.11):0;
  const scoot=id==='child'?.26:rear?.069:.136;
  place(hx-.047*reach+scoot*pull,heightY,hz,yaw,lean+leanIn,
   .55*pull-.77*reach+.68*glance-.45*duck,.184*duck+.253*crank+.29*reach);
  B.Chest.rotation.y=-.401*reach+.27*pull;B.Spine.rotation.z=.581*reach-.552*pull;
  for(const s of [-1,1]){
   const start=outsideZ+.113*s;
   const u=s>0?e(.81,1.54):e(1.39,1.93);
   const v=s>0?e(2.23,3.09):e(1.88,2.57);
   const w=s>0?e(3.73,4.86):e(2.98,4.08);
   const ground=V(1.286+.299*u,.082*k,start-.412*u+.4*e(1.47,1.985)).lerp(V(1.16,.082*k,seatedZ-.125*s),v);
   const target=V(.435+s*.122,.244+.082*k+(1-k)*.35,seatedZ+(rig.study?.502:rear?.342:.609)*k);
   const fitted=boarding&&rig.study&&(id==='patron'||id==='matron'||id==='reader');
   if(fitted)target.z+=.136*k;
   if(boarding){
    ground.lerp(target,w);
    ground.y+=.065*Math.sin(Math.PI*u)+.082*Math.sin(Math.PI*v)+(rig.study?.125:.241)*Math.sin(Math.PI*w)
   }
   let pole=null;
   if(fitted){
    // Take the trailing foot around the seat, keeping the knee over
    // its own side of the lap as the hips turn through the doorway.
    const arc=Math.sin(Math.PI*w);
    const reach=(s>0?.131:.042)*arc;
    ground.x+=Math.sin(yaw)*reach;
    ground.z+=Math.cos(yaw)*reach;
    ground.y-=.064*arc;
    const ankle=root.worldToLocal(ground.clone());
    const dx=ankle.x-rig.rest[(s>0?'Left':'Right')+'UpperLeg'].x;
    const align=e(3.8,4.2);
    pole=V(.025*s+align*(.050*s+.65*dx),.04,1)
   }
   if(fitted&&id==='reader'){
    // His long shins crossed on the first pivot. Let each foot
    // follow its hip around the sill before it slides under the seat.
    const local=root.worldToLocal(ground.clone()),spread=ease(sit,0,.85);
    local.x=s*Math.max(.084+.032*spread,s*local.x);
    local.z+=.04*spread+.06*duck;
    pole=V(s*.15,.04,1);
    root.localToWorld(ground.copy(local))
   }
   foot(s,boarding?ground:target,0,pole)
  }
  colliders.length=0;
  // Compress the upholstered bench as weight transfers. A horizontal
  // actor-space proxy only fits once both knees have cleared the sill.
  const load=rig.study?ease(turn,.64,1):0;
  const compression=Math.max(0,.54-seatHeight(actor)-.108)*k*load;
  bench.scale.y=1-compression/.438;
  if(load>.98){
   const y=.438-compression-root.position.y;
   cushion.min.set(-.45,y-.11,-.24);
   cushion.max.set(.45,y,.24);
   colliders.push(cushion)
  }
  const steering=.49*Math.sin(Math.PI*t/3)-.18*Math.sin(2*Math.PI*t/3);
  wheel.rotation.z=key==='steer'?steering:0;
  if(boarding){
   const outer=door.localToWorld(V(.071,.749,.15-(rear?1.055:1.205)));
   const inner=door.localToWorld(V(-.203,.765,-.488));
   const grab=pulse(.09,.681,1.23,1.7);
   const lap=s=>{
    if(!rig.study)return root.localToWorld(V(.154*s,1.045*k,.27*k));
    // The footwell raises the knees. Follow them during the turn,
    // then slide both palms over the wool as the sitter settles.
    const lift=({child:.099,patron:.141,matron:.069,driver:.142,watchman:.052,reader:.042,guest:0,traveler:.096,present:.138,socialite:.095}[id]??.046);
    const carried=s<0&&caseCarry;
    const y=carried?.281+.061*duck:.291+lift+.083*duck;
    const z=carried?.387+.139*duck:.369+.103*duck+(id==='patron'?.071:0);
    return root.localToWorld(V(.148*s,rig.rest.Hips.y/k+y,z).multiplyScalar(k))
   };
   hand(1,lap(1).lerp(outer,grab).lerp(inner,pull),Math.max(grab,pull,sit),rig.study?(id==='driver'?-1.99+.76*Math.max(grab,pull):-1.67+.94*Math.max(grab,pull)):-.56);
   const carry=caseCarry?e(2.15,3.69):sit;
   hand(-1,lap(-1).add(V(0,caseCarry?(rig.study?.139-.145*duck:.25):0,.03)),carry,rig.study?(caseCarry?-.30:id==='driver'?-1.92:-1.65):-1.09);
   if(coffees){
    // The free hand takes both cups while the other works the latch.
    const occupied=Math.max(pulse(0,.22,1.7,2.09),pulse(4.34,4.65,5.97,6.4));
    const near=root.localToWorld(rig.study?V(-.147*k,(1.425+.088*duck)*k,(.398+.12*duck)*k):V(-.104*k,1.167*k,.325*k));
    hand(-1,near,1);
    const far=root.localToWorld(rig.study?V(.149*k,(1.425+.088*duck)*k,(.398+.12*duck)*k):V(.135*k,1.167*k,.338*k));
    const shared=near.clone().addScaledVector(V(1,0,0).applyQuaternion(root.quaternion),.101);
    hand(1,far.lerp(shared,occupied).lerp(outer,grab).lerp(inner,pull),1,-.88);
    const base=B.RightGrip.getWorldPosition(V());
    const across=V(1,0,0).applyQuaternion(root.quaternion);
    coffees[0].position.copy(base).addScaledVector(across,-.044);
    coffees[1].position.copy(B.LeftGrip.getWorldPosition(V())).addScaledVector(across,-.044)
     .lerp(base.addScaledVector(across,.056),ease(occupied,.76,1))
   }
   if(caseCarry){
    B.RightGrip.getWorldPosition(luggage.position);
    luggage.rotation.y=rig.study?yaw:yaw+Math.PI/2*turn;
    if(rig.study)luggage.position.add(V(.043,-.009,0).multiplyScalar(k).applyQuaternion(root.quaternion))
   }
  }else{
   flap.rotation.x=key==='glovebox'?-1.43*e(.94,1.63):0;
   torch.position.set(-.139+.238*e(2.55,3.66),.779+.34*e(3.04,4.65),.665-.379*e(2.38,3.2));
   torch.rotation.y=-.83*e(3.21,4.83);
   ignition.rotation.z=-.784*crank+.06*crank*Math.sin(56*t);
   for(const s of [-1,1]){
    let goal=wheel.localToWorld(V(.163*s,.081,0));
    if(s<0&&key==='glovebox')goal.lerp(flap.localToWorld(V(.119,.154,-.022)).lerp(torch.position,e(1.46,2.05)),e(.25,.97));
    if(s<0&&key==='ignition')goal.lerp(ignition.position,pulse(.11,.62,3.83,4.9));
    hand(s,goal,1,-1.19,s<0?ignition.rotation.z:0)
   }
  }
 }
 function cutaway(on){
  roof.visible=near.visible=door.visible=!on;far.visible=!(on&&key==='glovebox')
 }
 return {sample,cutaway,targets,colliders,caseCarry,
  eye:service?[-3.66,2.654,4.989]:boarding?[4.99,2.16,-1.438+seatedZ]:key==='glovebox'?[-1.475,1.635,-.11]:[2.99,1.398,-.134],
  at:service?[-.35,.967,2.426]:boarding?[.867,.893,seatedZ]:[.18,.952,.247]}
}
