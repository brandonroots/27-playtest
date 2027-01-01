const steel=0x222928,ink=0x131919,pool=g=>box(g,0,0,0,1,1,1,0),duration=()=>1;
const query=new URLSearchParams(location.search),proof=$('proof'),ctx=proof.getContext('2d');
const names=Object.keys(castList),ref=new Image(),person=$('person');
let j=Math.max(0,Math.min(3,parseInt(query.get('view'))||0)),plate,pan=[0,0],drag;
let closeUp=query.get('head')==='1';
const cyan='#63e2ed',gold='#ffc070',mask=(runs)=>{
 const m=new Uint8Array(320*512);
 for(let i=0;i<runs.length;i+=2)m.fill(1,runs[i],runs[i+1]);
 return m
};
function layer(runs,color,outline=false){
 const m=mask(runs),c=document.createElement('canvas');c.width=320;c.height=512;
 const g=c.getContext('2d');g.fillStyle=color;
 for(let i=0;i<m.length;i++)if(m[i]&&(!outline||!m[i-1]||!m[i+1]||!m[i-320]||!m[i+320]))g.fillRect(i%320,i/320|0,1,1);
 return c
}
renderer.setSize(640,1152,false);
lighting.fill.value=1.31;lighting.edge.value=.78;
const room=new T.Scene(),lens=new T.OrthographicCamera();
room.background=new T.Color(0x5a594b);
const selectModel=$('model');
if(query.get('trace')==='1')$('mode').selectedIndex=12;
selectModel.value=query.get('model');
if(!selectModel.value)selectModel.value='original';
selectModel.onchange=()=>load();
function load(){
 const id=person.value,model=atelierPlates[id]?selectModel.value:'original';
 $('modelRow').hidden=!atelierPlates[id];
 const base=model==='original'?plates[id][j]:atelierPlates[id][j];
 const v=plate=model==='body'?{...base,...base.body}:base;
 const original=names.indexOf(id)<9;
 $('layers').replaceChildren();
 for(const [name,{area,outside}] of Object.entries(v.coverage||{})){
  const row=$('layers').insertRow();
  for(const value of [name,area,outside])row.insertCell().textContent=value.toLocaleString('en-US')
 }
 $('place').textContent=castList[id][1];
 $('note').textContent=(original?'Original concept':'New turnaround from ensemble')+' · '+v.angle+'° orthographic. '+(model==='body'?'Body study compared with the clothed painting. Props included.':id==='physicist'?'Hand-traced mask. The raised reel study has a shorter skirt.':'Estimated mask includes visible props. Scores measure shape, including pose differences.');
 $('ensemble').hidden=original;$('ensemble').href='../'+drawings.background;
 $('source').href='../'+drawings[id];$('back').href='../index.html?cast='+id+'&model='+selectModel.value;
 updateLink();
 [...$('views').children].forEach((el,i)=>el.classList.toggle('on',i===j));
 ref.src=$('source').href;
 v.art=layer(v.ref,gold);v.figure=layer(v.model,cyan);
 v.edges=[layer(v.ref,gold,true),layer(v.model,cyan,true),layer(v.before,cyan,true)];
 const a=fittingPose(id,j,model);
 room.add(a.root,lab.props);
 diagnostics.start(id,j,v,a);
 traceEditor.start(id,j,v,a,model);
 $('storage').textContent='';
 reset()
}
// A painted backdrop for the cast studies. The light and the paper
// grain stay in world space when the proof is enlarged or panned.
const grounds=new Map();
function studioLight(scene,id,angle,cam){
 const side=Math.sign(plates[id][0].angle);
 const halo=Math.max(0,side*Math.sin(angle))**4;
 const level=Math.round(halo*12);
 if(!grounds.has(level)){
  const canvas=document.createElement('canvas'),n=canvas.width=canvas.height=768;
  const g=canvas.getContext('2d'),img=g.createImageData(n,n);
  let seed=27;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=(i-n/2)/256,y=2.5-j/256;
   const pool=Math.exp(-((x+.025)**2*6.25+(y-1.5)**2*1.58));
   const shade=30*Math.exp(-y*y*1100-x*x*4);
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const tone=17*Math.exp(-Math.abs(y)*4)-shade+(seed/4294967296-.5)*10;
   const k=4*(j*n+i),a=level/12;
   img.data[k]=88+12*a+(13+120*a)*pool+tone;
   img.data[k+1]=87+6*a+(13+72*a)*pool+tone;
   img.data[k+2]=73+2*a+(13+24*a)*pool+tone;
   img.data[k+3]=255
  }
  g.putImageData(img,0,0);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  grounds.set(level,texture)
 }
 const ground=scene.background=grounds.get(level);
 ground.repeat.set((cam.right-cam.left)/3,(cam.top-cam.bottom)/3);
 ground.offset.set(.5+cam.left/3,(cam.position.y+cam.bottom+.5)/3);
 lighting.fill.value=1.36+.25*halo;lighting.edge.value=.75+.82*halo;
 lighting.keyDir.value.set(.55*Math.cos(angle)+.55*Math.sin(angle),1,.55*Math.sin(angle)-.55*Math.cos(angle))
}
// Match the softness of the painted edges in shaded views. Render this
// once per camera change. The mask and contour layers stay pixel sharp.
const studyCanvas=document.createElement('canvas');
function shadedStudy(source,id,units){

 studyCanvas.width=source.width;studyCanvas.height=source.height;
 const g=studyCanvas.getContext('2d');
 g.drawImage(source,0,0);
 g.filter='blur('+(.55*source.width/units)+'px)';
 g.globalAlpha=.78;
 g.drawImage(source,0,0);
 return studyCanvas
}
let shaded;
function renderAngle(angle){
 lens.userData.angle=angle;
 const v=plate;
 const rad=angle*Math.PI/180,mid=(v.y0+v.y1)/2,unit=(v.y1-v.y0)/512;
 // Render the close-up directly at canvas resolution. Keep enough
 // margin for panning and use the same world-to-plate registration.
 const [x,y,w,h]=lens.userData.crop=closeUp&&+$('zoom').value>220?
  [160-pan[0]/zoomFactor()-100,256-pan[1]/zoomFactor()-144,200,288]:[0,-32,320,576];
 Object.assign(lens,{left:(x-160-v.shift)*unit,right:(x+w-160-v.shift)*unit,
  top:(256-y)*unit,bottom:(256-y-h)*unit});
 lens.position.set(-5*Math.sin(rad),mid,5*Math.cos(rad));lens.lookAt(0,mid,0);
 lens.updateProjectionMatrix();
 lighting.keyDir.value.set(-.7*Math.cos(rad)+Math.sin(rad),1,-Math.cos(rad)-.7*Math.sin(rad));
 studioLight(room,person.value,rad,lens);
 renderer.render(room,lens);
 shaded=shadedStudy(renderer.domElement,person.value,w);
 if(w===320&&angle===plate.angle)diagnostics.capture();
}
function updateLink(){
 history.replaceState(null,'','?cast='+person.value+'&view='+j+(closeUp?'&head=1':'')+($('mode').selectedIndex===12?'&trace=1':'')+(selectModel.value==='original'?'':'&model='+selectModel.value))
}
function frameHead(){
 // Center the union of both silhouettes. Only the viewport changes.
 let lo=320,hi=0;
 for(const runs of [plate.ref,plate.model]){
  for(let i=0;i<runs.length&&runs[i]<320*68;i+=2){
   lo=Math.min(lo,runs[i]%320);hi=Math.max(hi,(runs[i+1]-1)%320)
  }
 }
 const z=Math.min(4.5,284/(hi-lo+1));
 $('zoom').value=Math.round(100*z);
 pan=[(160-(lo+hi)/2)*z,210*z]
}
function reset(){
 for(const [k,n] of Object.entries({size:100,dx:0,dy:0,zoom:100,orbit:0}))$(k).value=n;
 pan=[0,0];
 $('head').classList.toggle('on',closeUp);
 $('head').setAttribute('aria-pressed',String(closeUp));
 if(closeUp){
  renderAngle(plate.angle);
  frameHead()
 }
 renderAngle(plate.angle+($('mode').selectedIndex===7?+$('orbit').value:0));
 $('lock').checked=true;$('offset').hidden=true;draw()
}
function zoomFactor(){return +$('zoom').value/100}
function draw(){
 const v=plate,mode=$('mode').selectedIndex,alpha=+$('fade').value/100;
 const scale=+$('size').value/100,dx=+$('dx').value,dy=+$('dy').value,z=$('zoom').value/100;
 if(closeUp&&lens.userData.crop){
  const [x,y,w,h]=lens.userData.crop;
  const cx=160-pan[0]/z,cy=256-pan[1]/z;
  if(z<=2.2?w!==320:w===320||Math.abs(cx-x-w/2)+160/z>w/2||Math.abs(cy-y-h/2)+288/z>h/2)
   renderAngle(lens.userData.angle)
 }
 lastZoom=z*100;
 $('turn').hidden=mode!==7;
 $('slide').hidden=mode>1&&mode!==3&&mode!==12;
 $('slideTitle').textContent=mode===1?'Wipe':'Artwork';$('value').textContent=$('fade').value+'%';
 const [iou,h,t,l,err]=v.metrics;
 $('score').innerHTML=mode===7?'Free orbit · scores paused':dx||dy||scale!==1?'Custom alignment · reset for scores':
 'Overlap &nbsp; '+v.initial[0]+' → <strong>'+iou+'%</strong><br>Mean edge gap &nbsp; '+err+'% of height<br>Head '+h+'% · Torso '+t+'%<br>Lower body '+l+'%';
 ctx.setTransform(2,0,0,2,0,0);ctx.fillStyle='#171d1b';ctx.fillRect(0,0,320,576);
 if(mode!==5||!closeUp){
  ctx.translate(160+pan[0],288+pan[1]);ctx.scale(z,z);ctx.translate(-160,-256)
 }
 const paint=fn=>{ctx.save();ctx.translate(160+dx,256+dy);ctx.scale(scale,scale);ctx.translate(-160,-256);fn();ctx.restore()};
 const still=()=>{if(ref.complete&&ref.naturalWidth)ctx.drawImage(ref,160-v.cx/v.q,-v.t/v.q,ref.width/v.q,ref.height/v.q)};
 const drawLayer=c=>ctx.drawImage(c,0,0);
 const model=()=>ctx.drawImage(shaded,...lens.userData.crop);
 const paused=mode===7||dx!==0||dy!==0||scale!==1;
 $('coverage').hidden=paused||!v.coverage;
 $('tracing').hidden=mode!==12;
 const subject=artTraces[person.value]?person.value:'guest',link=$('guestLink');
 link.hidden=mode===12&&subject===person.value&&j<2;
 link.href='?cast='+subject+'&model=blender&view='+(j===1?1:0)+'&trace=1';
 link.textContent='Explore '+castList[subject][0]+'’s traces →';
 if(mode===12){
  model();ctx.globalAlpha=alpha;paint(still);ctx.globalAlpha=1;
  $('analysis').hidden=true;
  traceEditor.show(z,paused);
  return
 }else if(mode>=8){
  if(paused||mode===11){model();ctx.globalAlpha=paused?.5:.85;paint(still);ctx.globalAlpha=1}
 }else if(mode===7)model();
 else if(mode===6){
  model();
  ctx.globalCompositeOperation='difference';paint(still);ctx.globalCompositeOperation='source-over'
 }else if(mode<=1){
  model();
  ctx.save();
  if(mode===1){ctx.beginPath();ctx.rect(0,-32,320*alpha,576);ctx.clip()}
  else ctx.globalAlpha=alpha;
  paint(still);ctx.restore();
  if(mode===1){ctx.fillStyle=gold;ctx.fillRect(alpha*320,-32,1/z,576)}
 }else if(mode===2){
  ctx.clearRect(0,0,320,512);drawLayer(v.figure);ctx.globalCompositeOperation='xor';paint(()=>drawLayer(v.art));ctx.globalCompositeOperation='destination-over';
  ctx.fillStyle='#171d1b';ctx.fillRect(0,0,320,512);ctx.globalCompositeOperation='source-over' 
 }else if(mode===3){
  ctx.globalAlpha=1-alpha;drawLayer(v.figure);ctx.globalAlpha=alpha;paint(()=>drawLayer(v.art));ctx.globalAlpha=1
 }else{
  if(mode===5){
   for(const [i,text] of [[2,'BEFORE'],[1,'AFTER']]){
    ctx.save();
    if(closeUp){
     const y=i===2?0:288;
     ctx.beginPath();ctx.rect(0,y,320,288);ctx.clip();
     ctx.fillStyle='#e7dcc6';ctx.font='10px monospace';ctx.fillText(text,8,y+16);
     ctx.translate(160+pan[0]*.64,y+150+pan[1]*.64);
     ctx.scale(z*.64,z*.64);ctx.translate(-160,-256)
    }else{
     ctx.translate(i===2?80:240,256);ctx.scale(.5,.5);ctx.translate(-160,-256);
     ctx.fillStyle='#e7dcc6';ctx.font='13px monospace';ctx.fillText(text,134,548)
    }
    paint(()=>drawLayer(v.edges[0]));drawLayer(v.edges[i]);ctx.restore()
   }
  }else{
   ctx.globalAlpha=.46;paint(still);ctx.globalAlpha=1;
   paint(()=>drawLayer(v.edges[0]));drawLayer(v.edges[1])
  }
 }
 diagnostics.show(mode,paused,z);
 if($('points').checked&&mode!==5&&mode!==7){
  ctx.font='8px monospace';
  v.rows.forEach(([y,l,r,a,b],i)=>{
   ctx.fillStyle='#f1f0d488';ctx.fillRect(15,y,290,.35/z);
   ctx.fillText(['Head','Jaw','Neck','Shoulder','Chest','Elbow','Waist','Hip','Hand','Knee','Hem','Calf','Ankle','Foot'][i],12,y-2);
   const dots=(c,x,u)=>{ctx.fillStyle=c;for(const px of [x,u])if(px>=0)ctx.fillRect(px-1.5,y-1.5,3,3)};
   paint(()=>dots(gold,l,r));dots(cyan,a,b)
  })
 }
}
names.forEach(id=>person.add(new Option(castList[id][0],id)));
person.value=names.includes(query.get('cast'))?query.get('cast'):'waitress';
ref.onload=draw;person.onchange=load;
[...$('views').children].forEach((el,i)=>el.onclick=()=>{j=i;load()});
function cycle(s){person.selectedIndex=(person.selectedIndex+s+names.length)%names.length;load()}
$('prev').onclick=()=>cycle(-1);$('next').onclick=()=>cycle(1);
window.onkeydown=e=>{if(e.key==='['||e.key===']')cycle(e.key==='['?-1:1)};
$('head').onclick=()=>{closeUp=!closeUp;updateLink();reset()};
$('reset').onclick=()=>{closeUp=false;updateLink();reset()};
$('lock').onchange=()=>$('offset').hidden=$('lock').checked;
let lastZoom=100;
function zoom(){
 const ratio=+$('zoom').value/lastZoom;
 pan=pan.map(x=>x*ratio);draw()
}
$('zoom').oninput=zoom;
for(const k of ['fade','dx','dy','size','mode','points'])$(k).oninput=draw;
$('mode').oninput=$('orbit').oninput=()=>{
 updateLink();
 const angle=plate.angle+($('mode').selectedIndex===7?+$('orbit').value:0);
 if(lens.userData.angle!==angle)renderAngle(angle);
 draw()
};
const frame=$('frame');
function platePoint(x,y){
 const r=proof.getBoundingClientRect(),f=320/r.width;
 return [160+((x-r.left)*f-160-pan[0])/zoomFactor(),256+((y-r.top)*f-288-pan[1])/zoomFactor()]
}
frame.onpointerdown=e=>{frame.setPointerCapture(e.pointerId);
 if(!e.shiftKey&&traceEditor.down(e))return;
 drag=[e.clientX,e.clientY,...pan];frame.onpointermove(e)};
frame.onpointercancel=()=>{drag=null;traceEditor.up(true)};
frame.onpointerup=e=>{
 traceEditor.up(false);
 if(drag&&$('mode').selectedIndex===11&&!$('jointControls').hidden&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<4){
  diagnostics.mark(...platePoint(e.clientX,e.clientY))
 }
 drag=null
};
frame.onpointermove=e=>{
 if(traceEditor.move(e)||!drag)return;
 if(!$('analysis').hidden&&!$('boxHelp').hidden&&!e.shiftKey){
  diagnostics.box(platePoint(drag[0],drag[1]),platePoint(e.clientX,e.clientY));return
 }
 if($('mode').selectedIndex===11&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<4)return;
 const r=proof.getBoundingClientRect(),f=320/r.width;
 if($('mode').selectedIndex===1&&!e.shiftKey)$('fade').value=50+((e.clientX-r.left)*f-160-pan[0])/3.2/($('zoom').value/100);
 else pan=[drag[2]+(e.clientX-drag[0])*f,drag[3]+(e.clientY-drag[1])*f];
 draw()
};
frame.onwheel=e=>{e.preventDefault();$('zoom').value=+$('zoom').value-e.deltaY*.24;zoom()};
load()
