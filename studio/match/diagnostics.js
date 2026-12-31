// All coordinates are in the registered 320 × 512 plate, including zoomed views.
const diagnostics=(()=>{
 const W=320,H=512,N=W*H,red='#ff6057',blue='#489bff';
 const zones={
  'Whole figure':[0,0,W,H],'Head':[0,0,W,72],'Neck & shoulders':[0,72,W,120],
  'Upper arms & chest':[0,120,W,182],'Forearms & waist':[0,182,W,260],
  'Hands & hips':[0,260,W,305],'Hem & knees':[0,305,W,390],
  'Calves':[0,390,W,480],'Feet':[0,480,W,H],'Custom box':[85,80,235,190]
 };
 // Estimated visible pivot centers read from the painting, never copied from the rig.
 const marks=[
  {Neck:[163,82],RightUpperArm:[168,111],RightLowerArm:[165,179],RightHand:[146,256],RightFoot:[167,482]},
  {Neck:[162,80],RightUpperArm:[126,109],LeftUpperArm:[198,109],RightLowerArm:[118,177],LeftLowerArm:[204,177],RightHand:[98,254],LeftHand:[217,255],RightFoot:[155,482],LeftFoot:[175,482]}
 ];
 const joints={Neck:'Neck',Head:'Head'};
 for(const side of ['Right','Left'])for(const [bone,label] of Object.entries({UpperArm:'shoulder',LowerArm:'elbow',Hand:'wrist',UpperLeg:'hip',LowerLeg:'knee',Foot:'ankle'}))joints[side+bone]=side+' '+label;
 const canvas=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c};
 const region=$('region'),joint=$('joint');
 for(const name in zones)region.add(new Option(name,name));
 for(const [key,label] of Object.entries(joints))joint.add(new Option(label,key));
 let current;
 const session=new Map();
 function distances(bits){
  const d=new Float32Array(N).fill(999);
  for(let i=0;i<N;i++){
   if(bits[i]){d[i]=0;continue}
   const x=i%W;
   if(x)d[i]=Math.min(d[i],d[i-1]+1);
   if(i>=W)d[i]=Math.min(d[i],d[i-W]+1,x?d[i-W-1]+1.414:999,x<W-1?d[i-W+1]+1.414:999)
  }
  for(let i=N-1;i>=0;i--){
   const x=i%W;
   if(x<W-1)d[i]=Math.min(d[i],d[i+1]+1);
   if(i<N-W)d[i]=Math.min(d[i],d[i+W]+1,x?d[i+W-1]+1.414:999,x<W-1?d[i+W+1]+1.414:999)
  }
  return d
 }
 function luminance(img,canvasSource=false){
  const g=canvas().getContext('2d');
  if(canvasSource)g.drawImage(img,0,64,640,1024,0,0,W,H);
  else g.drawImage(img,0,0);
  const p=g.getImageData(0,0,W,H).data;
  return Float32Array.from({length:N},(_,i)=>.213*p[i*4]+.715*p[i*4+1]+.072*p[i*4+2])
 }
 function imageLayer(fn){
  const c=canvas(),g=c.getContext('2d'),img=g.createImageData(W,H);
  for(let i=0;i<N;i++)fn(img.data,i,4*i);
  g.putImageData(img,0,0);return c
 }
 function heat(d){
  const md=distances(d.m),rd=distances(d.r);
  d.heat=imageLayer((p,i,k)=>{
   if(!d.m[i]&&!d.r[i])return;
   const f=Math.min(1,(md[i]+rd[i])/9);
   if(d.m[i]===d.r[i])p.set([110,115,116,255],k);
   else if(d.m[i])p.set([195+60*f,68-35*f,62-39*f,255],k);
   else p.set([50-25*f,121+36*f,198+57*f,255],k)
  })
 }
 // Suppress the silhouette and paper grain before detecting internal contrast.
 function edges(y,inside){
  const e=new Uint8Array(N),blur=new Float32Array(N);
  for(let i=W+1;i<N-W-1;i++)blur[i]=(4*y[i]+2*(y[i-1]+y[i+1]+y[i-W]+y[i+W])+y[i-W-1]+y[i-W+1]+y[i+W-1]+y[i+W+1])/16;
  for(let i=0;i<N;i++)if(inside[i]&&Math.hypot(blur[i+1]-blur[i-1],blur[i+W]-blur[i-W])>=6)e[i]=1;
  return e
 }
 function compareLight(d,r){
  const m=d.luma;
  const border=distances(Uint8Array.from(d.m,(v,i)=>!(v&&d.r[i])));
  const inside=d.inside=Uint8Array.from(border,(v,i)=>v>3&&i>=3*W&&i<N-3*W&&i%W>=3&&i%W<W-3);
  const a=edges(m,inside),b=edges(r,inside),da=distances(a),db=distances(b);
  d.lines=imageLayer((p,i,k)=>{
   if(!inside[i])return;
   const near=a[i]&&db[i]<=2||b[i]&&da[i]<=2;
   p.set(near?[244,238,211,255]:a[i]?[255,96,87,255]:b[i]?[72,155,255,255]:[44,49,48,255],k)
  });
  d.tone=imageLayer((p,i,k)=>{
   if(!inside[i])return;
   const t=Math.min(1,Math.abs(m[i]-r[i])/48);
   p.set([96+t*(m[i]>r[i]?159:-40),96+t*28,96+t*(m[i]>r[i]?-36:159),255],k)
  });
  Object.assign(d,{a,b,da,db,rLight:r})
 }
 function readMarks(key){
  if(session.has(key))return session.get(key);
  try{return JSON.parse(localStorage.getItem(key))}catch{return null}
 }
 function start(id,j,v,actor){
  const key='27.match.joints.v1.'+id+'.'+j;
  const defaults=id==='waitress'?marks[j]||{}:{};
  const d=current={key,defaults,targets:readMarks(key)||{...defaults},r:mask(v.ref),m:mask(v.model),bones:{}};
  const theta=v.angle*Math.PI/180,k=H/(v.y1-v.y0);
  for(const [name,b] of Object.entries(actor.rig.bones))if(joints[name]){
   const p=b.getWorldPosition(V());
   d.bones[name]=[160+v.shift+k*(p.x*Math.cos(theta)+p.z*Math.sin(theta)),k*(v.y1-p.y)]
  }
  heat(d);
  const im=new Image();
  im.onload=()=>{if(d===current){d.reference=luminance(im);if(d.luma)compareLight(d,d.reference);draw()}};
  im.onerror=()=>{if(d===current){d.error=true;draw()}};
  im.src='data:image/png;base64,'+paintedLight[id][j]
 }
 function capture(){
  if(!current||current.luma)return;
  current.luma=luminance(shaded,true);
  if(current.reference)compareLight(current,current.reference)
 }
 const fmt=n=>Number.isFinite(n)?n.toFixed(1):'—';
 function report(d){
  const [x,y,u,v]=zones[region.value];
  let common=0,extra=0,missing=0,total=0,hits=0,n=0,abs=0,bias=0;
  for(let row=y;row<v;row++)for(let i=row*W+x;i<row*W+u;i++){
   if(d.m[i]&&d.r[i])common++;
   else if(d.m[i])extra++;
   else if(d.r[i])missing++;
   if(!d.inside?.[i])continue;
   n++;const delta=d.luma[i]-d.rLight[i];
   abs+=Math.abs(delta);bias+=delta;
   total+=d.a[i]+d.b[i];hits+=(d.a[i]&&d.db[i]<=2)+(d.b[i]&&d.da[i]<=2)
  }
  const union=common+extra+missing;
  return (region.selectedIndex?'Region overlap  '+fmt(100*common/union)+'%<br>':'')+'Excess  '+extra+' px · Missing  '+missing+' px<br>'+
   (d.inside?'Edges within 2 px  '+fmt(100*hits/total)+'%<br>Mean tone error  '+fmt(abs/n)+' / 255<br>Brightness bias  '+(bias>0?'+':'')+fmt(bias/n):d.error?'Light data unavailable':'Loading light data…')
 }
 function show(mode,paused,z){
  const d=current;
  $('jointControls').hidden=mode!==11||paused;
  $('analysis').hidden=paused;
  $('legend').innerHTML=mode>=8&&mode<=10?'<i style="color:'+red+'">● '+(mode===10?'Brighter':'Excess')+'</i> · <i style="color:'+blue+'">● '+(mode===10?'Darker':'Missing')+'</i> · '+['Gray overlap','Ivory match','Gray equal'][mode-8]:'<em>● Model</em> &nbsp; <strong>● Painting</strong>';
  if(paused)return;
  $('boxHelp').hidden=region.value!=='Custom box'||mode===5;
  const key=zones[region.value].join()+!!d.inside+!!d.error;
  if(d.last!==key){d.last=key;$('regional').innerHTML=report(d)}
  const [x,y,u,v]=zones[region.value];
  if(mode>=8&&mode<=10){
   const c=[d.heat,d.lines,d.tone][mode-8];
   if(c){ctx.imageSmoothingEnabled=false;ctx.drawImage(c,0,0);ctx.imageSmoothingEnabled=true}
   else {ctx.fillStyle=gold;ctx.fillText(d.error?'Light data unavailable':'Computing…',98,250)}
  }
  if(region.value!=='Whole figure'&&mode!==5){
   ctx.strokeStyle='#eadcb78c';ctx.lineWidth=.7/z;ctx.strokeRect(x,y,u-x,v-y)
  }
  let sum=0,count=0,selected;
  for(const [name,p] of Object.entries(d.bones)){
   const target=d.targets[name],active=name===joint.value;
   if(target){
    const gap=Math.hypot(target[0]-p[0],target[1]-p[1]);
    sum+=gap;count++;if(active)selected=gap
   }
   if(mode!==11||(!target&&!active))continue;
   ctx.save();ctx.globalAlpha=active?1:.65;ctx.lineWidth=(active?1.8:1)/z;
   if(target){
    ctx.strokeStyle=gold;ctx.beginPath();ctx.moveTo(...target);ctx.lineTo(...p);ctx.stroke();
    ctx.beginPath();ctx.arc(...target,4/z,0,Math.PI*2);ctx.stroke()
   }
   ctx.fillStyle=cyan;ctx.beginPath();ctx.arc(...p,(active?3:2)/z,0,Math.PI*2);ctx.fill();ctx.restore()
  }
  $('jointScore').textContent=count?'Mean joint gap  '+fmt(sum/count)+' px · '+count+' marks':'No marks yet · choose Joint landmarks';
  $('jointGap').textContent=selected===undefined?'Unmarked':fmt(selected)+' px'
 }
 function save(){
  session.set(current.key,current.targets);
  try{localStorage.setItem(current.key,JSON.stringify(current.targets));$('storage').textContent='Saved locally'}
  catch{$('storage').textContent='Session only'}
  draw()
 }
 $('clearMark').onclick=()=>{delete current.targets[joint.value];save()};
 $('restoreMarks').onclick=()=>{current.targets={...current.defaults};save()};
 joint.onchange=region.onchange=()=>draw();
 function mark(x,y){
  if(x<0||x>=W||y<0||y>=H)return;
  current.targets[joint.value]=[x,y];save()
 }
 function box(a,b){
  const x=Math.max(0,Math.floor(Math.min(a[0],b[0]))),y=Math.max(0,Math.floor(Math.min(a[1],b[1])));
  const u=Math.min(W,Math.ceil(Math.max(a[0],b[0]))),v=Math.min(H,Math.ceil(Math.max(a[1],b[1])));
  if(u-x<2||v-y<2)return;
  zones['Custom box']=[x,y,u,v];draw()
 }
 return {start,capture,show,mark,box}
})();
