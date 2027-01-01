// Editable drawing layer. Changes belong to the source drawing alone. A
// rebuild is required to alter the fitted geometry or its overlap scores.
const traceEditor=(()=>{
 const select=$('feature'),edit=$('editTrace');
 const split=d=>d.replace(/([MLCQ])/g,'$1 ').split(/\s+/);
 let storageKey,original,views,saved;
 function selectDrawing(id){
  storageKey='27.'+id+'.traces.1';
  original=(artTraces[id]||[]).map(view=>Object.fromEntries(Object.entries(view).map(([k,d])=>[k,split(d)])));
  views=structuredClone(original);saved=true;
  try{
   const stored=JSON.parse(localStorage.getItem(storageKey));
   if(stored){
    // Preserve local edits to unchanged paths when a new detail is added.
    const previous=JSON.parse(stored.base);
    for(const [i,view] of views.entries())for(const key in view){
     const edited=stored.views[i][key];
     if(edited&&JSON.stringify(previous[i][key])===JSON.stringify(original[i][key]))view[key]=edited
    }
   }
  }catch{saved=false}
 }
 let current,active;
 function start(id,index,v,a,model){
  if(id!==current?.id)selectDrawing(id);
  const view=views[index],previous=select.value;
  current={plate:v,roots:[a.root,lab.props],id,index,view,model,stats:{},undo:[]};
  select.replaceChildren(new Option('All features',''));
  for(const key of Object.keys(current.view||{}))select.add(new Option(key,key));
  if(current.view?.[previous])select.value=previous;
  active=null;edit.checked=false
 }
 function controls(){
  const tokens=current.view[select.value],points=[];
  for(let i=0;i<tokens.length;){
   const op=tokens[i++],count={M:1,L:1,Q:2,C:3,Z:0}[op];
   for(let p=0;p<count;p++,i+=2)
    points.push({i,x:90+tokens[i]/3,y:tokens[i+1]/3,anchor:p===count-1,start:op==='M'})
  }
  return points
 }
 function show(z,paused){
  const d=current,key=select.value,has=Boolean(d.view),enabled=has&&!paused;
  const fitted=enabled&&['blender','clay'].includes(d.model);
  $('legend').innerHTML=paused?'Registration unlocked':('<em>● Visible model edges</em>'+(has?' &nbsp; <strong>● Drawing</strong>':''));
  $('traceActions').hidden=!enabled;
  $('artEdges').disabled=!enabled;
  $('whiskers').disabled=!fitted||!key;
  $('traceStatus').textContent=paused?'Reset the view to measure and edit.':
   !has?'Choose the front or profile view to trace this character.':
   !fitted?'Choose Blender study or Clay for part measurements.':
   !saved?'Session only. Export to retain your edits.':
   JSON.stringify(views)!==JSON.stringify(original)?'Local edits · model unchanged':'Source drawing · '+castList[d.id][0];
  if(paused)return;
  d.groups??=featureEdges.project(d.roots,d.plate);
  ctx.save();
  // Widths remain constant on screen, including the high-resolution crop.
  const px=320/proof.getBoundingClientRect().width/z;
  ctx.globalAlpha=+$('lineOpacity').value/100;
  if($('meshEdges').checked){
   ctx.strokeStyle=cyan;ctx.lineWidth=1.25*px;ctx.lineCap='round';
   for(const g of d.groups){
    if(key&&fitted&&!featureEdges.matches(key,g.parts))continue;
    if(!g.path){
     g.path=new Path2D();
     for(const [x,y,h] of g.points){
      const dx=h?1/6:0,dy=h?0:1/6;
      g.path.moveTo(x-dx,y-dy);g.path.lineTo(x+dx,y+dy)
     }
    }
    ctx.stroke(g.path)
   }
  }
  if(enabled){
   edit.disabled=!key;$('focusTrace').disabled=!key;$('undoTrace').disabled=!d.undo.length;
   $('restoreTrace').textContent=key?'Restore':'Restore view';
   const path=k=>d.view[k].join(' ');
   if($('artEdges').checked){
    ctx.save();ctx.translate(90,0);ctx.scale(1/3,1/3);
    ctx.lineWidth=3.7*px;ctx.strokeStyle=gold;
    for(const k of key?[key]:Object.keys(d.view))ctx.stroke(new Path2D(path(k)));
    ctx.restore()
   }
   let score=key?'':'Choose a feature to measure or edit.';
   if(fitted&&key){
    if(!(key in d.stats))d.stats[key]=featureEdges.measure(d.groups,key,path(key));
    const s=d.stats[key];
    score=s?'Mean '+s.mean.toFixed(2)+' px · P95 '+s.p95.toFixed(2)+' px':'No corresponding visible boundary';
    if(s&&$('whiskers').checked){
     ctx.strokeStyle='#fff6e4';ctx.lineWidth=.85*px;ctx.beginPath();
     for(let i=0;i<s.gaps.length;i+=Math.max(2,Math.ceil(px*25))){
      const [,x,y,u,v]=s.gaps[i];ctx.moveTo(x,y);ctx.lineTo(u,v)
     }
     ctx.stroke()
    }
   }
   $('traceScore').textContent=score;
   if(edit.checked&&key){
    const points=controls();
    ctx.globalAlpha=1;ctx.lineWidth=px;ctx.strokeStyle='#ffe3b4a8';
    ctx.beginPath();
    for(const p of points)p.start?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y);
    ctx.stroke();ctx.strokeStyle='#29281f';ctx.fillStyle=gold;
    for(const p of points){
     ctx.beginPath();
     if(p.anchor)ctx.rect(p.x-3.7*px,p.y-3.7*px,7.4*px,7.4*px);
     else ctx.arc(p.x,p.y,3.3*px,0,Math.PI*2);
     ctx.fill();ctx.stroke()
    }
   }
  }
  ctx.restore()
 }
 function down(e){
  if($('tracing').hidden||$('traceActions').hidden||!edit.checked||!select.value)return false;
  const [x,y]=platePoint(e.clientX,e.clientY);
  let distance=13*320/proof.getBoundingClientRect().width/zoomFactor(),best;
  for(const p of controls()){
   const r=Math.hypot(p.x-x,p.y-y);
   if(r<distance){distance=r;best=p}
  }
  if(!best)return false;
  active={point:best,old:structuredClone(current.view),key:select.value,x,y,id:e.pointerId};
  return true
 }
 function move(e){
  if(!active||active.id!==e.pointerId)return false;
  const [x,y]=platePoint(e.clientX,e.clientY),p=active.point,path=current.view[active.key];
  const coord=(v,max,min=-30)=>String(Math.round(Math.min(max,Math.max(min,v*3))*100)/100);
  path[p.i]=coord(p.x+x-active.x-90,690,-270);
  path[p.i+1]=coord(p.y+y-active.y,1566);
  delete current.stats[active.key];draw();return true
 }
 function save(){
  try{localStorage.setItem(storageKey,JSON.stringify({base:JSON.stringify(original),views}));saved=true}
  catch{saved=false}
  current.stats={};draw()
 }
 function up(cancel){
  if(!active)return;
  if(cancel)current.view=views[current.index]=active.old;
  else if(JSON.stringify(current.view)!==JSON.stringify(active.old))current.undo.push(active.old);
  active=null;save()
 }
 $('undoTrace').onclick=()=>{current.view=views[current.index]=current.undo.pop();save()};
 $('restoreTrace').onclick=()=>{
  current.undo.push(structuredClone(current.view));
  const old=structuredClone(original[current.index]);
  if(select.value)current.view[select.value]=old[select.value];
  else current.view=views[current.index]=old;
  save()
 };
 $('exportTrace').onclick=()=>{
  const data={version:1,character:current.id,views:views.map(view=>Object.fromEntries(Object.entries(view).map(([k,v])=>[k,v.join(' ')])))};
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  link.download=current.id+'-traces.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000)
 };
 $('focusTrace').onclick=()=>{
  const points=controls(),xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const l=Math.min(...xs),r=Math.max(...xs),a=Math.min(...ys),b=Math.max(...ys);
  const w=320*Math.min(1,$('frame').clientWidth/proof.getBoundingClientRect().width);
  $('zoom').value=Math.floor(100*Math.min(8,w/(r-l+20),496/(b-a+20)));
  const z=zoomFactor();pan=[(160-(l+r)/2)*z,(256-(a+b)/2)*z];
  // The head toggle also controls the high-resolution render crop.
  closeUp=true;$('head').classList.add('on');$('head').setAttribute('aria-pressed','true');
  updateLink();renderAngle(plate.angle);draw()
 };
 for(const id of ['meshEdges','artEdges','whiskers','lineOpacity','editTrace','feature'])$(id).oninput=()=>{
  if(!select.value)edit.checked=false;
  if(id==='editTrace'&&edit.checked)$('artEdges').checked=true;
  draw()
 };
 return {start,show,down,move,up}
})();
