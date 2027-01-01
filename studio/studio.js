const beats=[[0,'Platform'],[5.2,'Hail'],[10.45,'Suitcase'],[14.15,'Approach'],[18.7,'Cab'],[23.8,'Photograph'],[27.4,'Recognition']];
const cues=[
 [19.2,22.75,'They told me the last one left at six.','Me dijeron que el último salió a las seis.','On m’a dit que le dernier était parti à six heures.'],
 [23.8,26.55,'I was standing right there.','Yo estaba ahí mismo.','J’étais juste là.'],
 [29.3,32.1,'You’ve been here before.','Ya ha estado aquí.','Vous êtes déjà venu ici.']
];
const notes=['Follow his gaze, the clock and the photograph.','Three lines in silence. Choose a reading language below.','Three lines from the back seat, with optional subtitles.','A single line breaks the silence on the final look.'];
const voiceTrack=new Audio('traveler.mp3');
voiceTrack.preload='auto';
let mode=3,playing=false,t=0,orbit=0,last=0;
const stage=$('stage'),study=()=>$('take').value!=='story',duration=()=>menu[$('take').value].duration;
const seq=()=>$('cam').selectedIndex|| (study()?3:0);
const film=texture(220,180,(ctx,w,h)=>{
 const pixels=ctx.createImageData(w,h);
 for(let i=0;i<pixels.data.length;i+=4){
  const v=190*Math.random();pixels.data.set([v,v,v,255],i)
 }
 ctx.putImageData(pixels,0,0)
});
$('grain').style.backgroundImage='url('+film.image.toDataURL()+')';
let audioCtx,hiss,rumble,tone;
function atmosphere(){
 if(audioCtx)return;
 const a=audioCtx=new AudioContext();
 const buf=a.createBuffer(1,a.sampleRate*6,a.sampleRate);
 const ch=buf.getChannelData(0);for(let i=0;i<ch.length;i++)ch[i]=Math.random()*2-1;
 const src=a.createBufferSource();src.buffer=buf;src.loop=true;
 function wind(freq){
  const filter=a.createBiquadFilter(),gain=a.createGain();gain.gain.value=0;
  filter.type='lowpass';filter.frequency.value=freq;
  src.connect(filter).connect(gain).connect(a.destination);return gain.gain
 }
 hiss=wind(930);rumble=wind(156);src.start();
 const motor=a.createOscillator(),gain=a.createGain();tone=gain.gain;tone.value=0;motor.frequency.value=52;
 motor.connect(gain).connect(a.destination);motor.start()
}
function sound(){
 const volume=+$('volume').value/100;
 if(audioCtx){
  const at=audioCtx.currentTime,level=playing&&!study()&&seq()<4?volume:0;
  hiss.setTargetAtTime(level*(t<18.7?.081:.016),at,.045);
  rumble.setTargetAtTime(level*(.12+.64*(1-ease(t,1,7))),at,.08);
  tone.setTargetAtTime(level*(t<18.7?.004:.027),at,.04)
 }
 const soft=$('voice').selectedIndex;
 const ending=t>=29;
 const offset=t-(ending?(soft?19.8:18.9):(soft?19.17:18.24));
 const speech=(mode===2&&t>=19.1&&t<27.1)||(mode>=2&&ending&&t<(soft?32.6:30.85));
 if(study()||!playing||!speech||seq()>=4){voiceTrack.pause();return}
 voiceTrack.volume=volume;voiceTrack.playbackRate=+$('speed').value;
 if(Math.abs(voiceTrack.currentTime-offset)>.15)voiceTrack.currentTime=Math.max(0,offset);
 if(voiceTrack.paused)voiceTrack.play().catch(e=>{if(e.name!=='AbortError')$('hint').textContent='Audio unavailable. Press play to retry.'})
}
function draw(){
 const cam=seq(),i=beats.findLastIndex(b=>b[0]<=t);
 $('save').disabled=cam===5;
 $('time').value=t;
 $('tc').textContent='00:'+t.toFixed(1).padStart(4,'0')+' / '+duration();
 $('shot').textContent=study()&&cam!==4?$('take').selectedOptions[0].text:cam?$('cam').value:beats[i][1];
 $('shot').hidden=cam===5||(!cam&&playing);
 $('art').hidden=cam!==5&&!+$('overlay').value;
 $('art').style.opacity=cam===5?1:+$('overlay').value/100;
 const cue=cues.find(([a,b],j)=>t>=a&&t<b&&(mode===3?j===2:mode>0));
 $('sub').textContent=!study()&&cam<4&&cue&&$('lang').selectedIndex<3?cue[2+$('lang').selectedIndex]:'';
 [...$('beats').children].forEach((b,j)=>b.classList.toggle('on',i===j&&cam===0));
 $('align').hidden=cam===5||!+$('overlay').value;
 $('art').style.transform=cam===5?'none':'translate('+$('ax').value+'%,'+$('ay').value+'%) scale('+(+$('scale').value/100)+')';
 if(cam!==5)studyShot(t,cam,orbit,$('model').value);
 $('stats').hidden=!$('cloth').checked||cam===5||!lab?.actors[0].fabric;
 if(!$('stats').hidden){
  const m=lab.actors[0].fabric.metrics();
  $('stats').textContent=m.particles+' nodes · '+m.contacts+' contacts · warp '+m.maxStretch.toFixed(3)+'×'
 }
 sound()
}
function resize(){
 const w=stage.clientWidth,h=stage.clientHeight;
 camera.aspect=w/h;renderer.setPixelRatio(Math.min(2,devicePixelRatio,2200/w));renderer.setSize(w,h,false);draw()
}
function tick(now){
 if(!playing)return;
 t+=Math.max(0,now-last)*.001*+$('speed').value;last=now;
 if(study()){
  if(t>=duration()&&$('once').checked){t=duration();return play(false)}
  t%=duration()
 }
 else t=Math.min(34,t);
 if(!study()&&t===34)return play(false);
 draw();frame=requestAnimationFrame(tick)
}
let frame;
function play(on){
 cancelAnimationFrame(frame);
 if(on){
  if(!study()){atmosphere();audioCtx.resume()}
  if(t>=duration())t=0;
  if([4,5].includes(seq()))$('cam').selectedIndex=study()?9:0;
  last=performance.now();frame=requestAnimationFrame(tick)
 }
 playing=on;$('play').textContent=on?'Ⅱ':'▶';draw()
}
let menu;
function updateMatchLink(id){
 $('matchLink').href='match/index.html?cast='+id+'&model='+$('model').value
}
function castChange(id,preferred){
 $('modelRow').hidden=!atelierMeshes[id];
 updateMatchLink(id);
 const before=$('take').value,phase=menu?.[before]?t/duration():0;
 const view=$('cam').selectedIndex,running=playing;
 $('person').value=id;
 const [name,where]=castList[id];
 $('location').textContent=String(Object.keys(castList).indexOf(id)+1).padStart(2,'0')+'  /  '+where;
 $('art').src=drawings[id]||drawings.background;$('art').alt=name+' reference';
 $('scale').value=100;$('ax').value=$('ay').value=0;
 menu=clipsFor(id);$('take').replaceChildren();
 const groups={};
 for(const [key,{label,section}] of Object.entries(menu)){
  if(!groups[section]){
   groups[section]=document.createElement('optgroup');groups[section].label=section;
   $('take').append(groups[section])
  }
  groups[section].append(new Option(label,key))
 }
 const match=preferred||before;
 $('take').value=Object.hasOwn(menu,match)?match:'walk';
 selectTake(Object.hasOwn(menu,match)?{phase,view,running}:null)
}
function selectTake(keep){
 const key=$('take').value,vehicle=key in vehicleClips;
 const standard=menu[key].section==='Movement'||menu[key].section.startsWith('1960');
 $('cutLabel').hidden=!vehicle;
 $('cut').checked=['steer','ignition','glovebox'].includes(key);
 $('once').parentElement.hidden=!study();
 $('timing').hidden=study()&&key!=='hail';
 $('cloth').disabled=$('person').value==='traveler';
 t=0;if(!keep){orbit=panX=panY=0;$('zoom').value=100}
 $('time').max=duration();
 $('cam').options[0].disabled=study();
 for(const option of [...$('cam').options].slice(6))option.disabled=!study();
 if(!study())$('cam').selectedIndex=0;
 else if(seq()!==10)$('cam').selectedIndex=standard&&key!=='approach'&&key!=='sit'?3:9;
 if(keep){t=duration()*keep.phase;if(!$('cam').options[keep.view].disabled)$('cam').selectedIndex=keep.view}
 $('beats').style.display=study()?'none':'flex';
 $('modes').hidden=study();
 $('hint').textContent=study()?'Drag to orbit. Shift-drag to pan. Step with ← →.':notes[mode];
 for(const id of ['lang','voice','volume'])$(id).parentElement.hidden=study();
 play(!!keep?.running)
}
for(const [id,[name]] of Object.entries(castList))$('person').append(new Option(name,id));
$('person').onchange=()=>castChange($('person').value);
function cycle(id,n){
 const e=$(id);e.selectedIndex=(e.selectedIndex+n+e.length)%e.length;e.onchange()
}
$('prev').onclick=()=>cycle('person',-1);$('next').onclick=()=>cycle('person',1);
$('take').onchange=()=>selectTake();
$('cloth').onchange=$('cut').onchange=draw;
$('bones').onchange=draw;
function choose(i){
 if($('person').value!=='traveler')castChange('traveler','story');
 if(study()||seq()>=4){$('take').value='story';selectTake()}
 mode=i;[...$('modes').children].forEach((button,j)=>{button.classList.toggle('on',j===i);button.setAttribute('aria-pressed',j===i)});
 $('lang').disabled=!mode;$('lang').options[3].disabled=i===1;
 if(i===1&&$('lang').selectedIndex===3)$('lang').selectedIndex=0;
 $('voice').disabled=i<2;$('hint').textContent=notes[i];draw()
}
for(const [i,b] of [...$('modes').children].entries())b.onclick=()=>choose(i);
for(const [at,title] of beats){
 const b=document.createElement('button');b.textContent=title;
 b.onclick=()=>{$('cam').selectedIndex=0;t=at;draw()};
 $('beats').append(b)
}
$('play').onclick=()=>play(!playing);
$('restart').onclick=()=>{t=0;play(true)};
$('time').oninput=()=>{t=+$('time').value;play(false)};
for(const k of ['volume','tempo','light','rim','overlay','lang','speed','zoom','scale','ax','ay'])$(k).oninput=draw;
$('voice').onchange=()=>{voiceTrack.src=$('voice').selectedIndex?'whisper.mp3':'traveler.mp3';draw()};
$('cam').onchange=()=>{orbit=panX=panY=0;$('zoom').value=100;if([4,5].includes(seq()))play(false);else draw()};
$('reset').onclick=()=>{orbit=panX=panY=0;$('zoom').value=100;$('rim').value=57;$('tempo').value=50;$('light').selectedIndex=0;$('overlay').value=$('ax').value=$('ay').value=0;$('scale').value=100;draw()};
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():stage.requestFullscreen();
$('save').onclick=()=>{
 const a=document.createElement('a');a.download='27-'+$('person').value+'-'+$('take').value+'-'+$('cam').value+'-'+t.toFixed(2)+'.png';
 a.href=$('screen').toDataURL();a.click()
};
let drag;
$('screen').onpointerdown=e=>{if(seq()>0&&![4,5].includes(seq())){drag=e;e.target.setPointerCapture(e.pointerId)}};
$('screen').onpointermove=e=>{
 if(!drag)return;
 const k=(seq()===10?elevation.top:1)*200/($('zoom').value*stage.clientHeight);
 if(e.shiftKey){panX+=(drag.clientX-e.clientX)*k;panY+=(e.clientY-drag.clientY)*k}
 else orbit+=(drag.clientX-e.clientX)*.009;
 drag=e;draw()
};
$('screen').onwheel=e=>{
 if(!seq()||[4,5].includes(seq()))return;
 e.preventDefault();$('zoom').value=+$('zoom').value-e.deltaY*.15;draw()
};
$('screen').onlostpointercapture=()=>drag=null;
addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.target.tagName==='SELECT'&&e.key.startsWith('Arrow'))return;
 if(e.key===' '&&e.target.type!=='checkbox'){e.preventDefault();if(!e.repeat)play(!playing)}
 if('[]'.includes(e.key))cycle('person',e.key==='['?-1:1);
 if(',.'.includes(e.key))cycle('take',e.key===','?-1:1);
 if(e.key==='b')$('bones').click();
 if(e.key==='f')$('full').click();
 if(/^[1-4]$/.test(e.key))choose(+e.key-1);
 if(['ArrowLeft','ArrowRight'].includes(e.key)&&e.target.tagName!=='INPUT'){
  t=Math.max(0,Math.min(duration(),t+(e.key==='ArrowLeft'?-1:1)/24));play(false)
 }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)play(false)});
new ResizeObserver(resize).observe(stage);
const params=new URLSearchParams(location.search);
const requested=params.get('cast');
$('model').value=params.get('model');
if(!$('model').value)$('model').value='blender';
$('model').onchange=()=>{
 updateMatchLink($('person').value);
 draw()
};
castChange(Object.hasOwn(castList,requested)?requested:'traveler',params.get('take')||'walk');
if(params.has('at'))t=clamp(+params.get('at')||0)*duration();
if(params.has('view')&&$('cam').options[params.get('view')]?.disabled===false)$('cam').selectedIndex=+params.get('view');
resize()
