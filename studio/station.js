// The station is a small independent soundstage. +Z leads toward the cab.
const platform=group(scene),cab=group(scene),paper=group(scene);
const ink=0x131919,steel=0x222928,stone=0x333a39;
function texture(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 paint(c.getContext('2d'),w,h);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map
}
// Share a linear coverage mask between lamp sprites and ground pools.
// Avoid decoding low-alpha canvas RGB on mobile. Only material.color
// supplies the tint. Three reads alphaMap coverage from green.
const bloom=(()=>{
 const n=128,bytes=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const r=Math.hypot(x+.5-n/2,y+.5-n/2)*2/n;
  const a=r<.17?1-.3*r/.17:r<.47?.7-.41*(r-.17)/.30:.29*clamp((1-r)/.53);
  bytes.fill(Math.round(255*a),4*(y*n+x),4*(y*n+x+1))
 }
 const mask=new T.DataTexture(bytes,n,n);
 mask.minFilter=T.LinearMipmapLinearFilter;mask.magFilter=T.LinearFilter;
 mask.generateMipmaps=true;mask.needsUpdate=true;
 return mask
})();
function glow(parent,x,y,z,w,h,opacity,color=0xffcf86){
 const m=new T.SpriteMaterial({alphaMap:bloom,color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false});
 const o=new T.Sprite(m);parent.add(o);o.position.set(x,y,z);o.scale.set(w,h,1);return o
}
function plane(parent,x,y,z,w,h,map){
 return mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),x,y,z)
}
function pool(parent,x,z,w,h,opacity,color=0x000000){
 const o=plane(parent,x,.004,z,w,h,null);
 o.rotation.x=-Math.PI/2;o.material.alphaMap=bloom;
 o.material.color.setHex(color);o.material.opacity=opacity;return o
}
const shade=pool(scene,0,0,1.6,.8,.76);
const contacts=['LeftFoot','RightFoot'].map(name=>({bone:B[name],shadow:pool(scene,0,0,.32,.56,.8)}));
const floorMarks=Array.from({length:11},()=>box(platform,0,.002,0,6,.002,.009,0x343c3b));
box(platform,0,-.12,0,90,.24,36,0x424b4a);
pool(platform,0,0,9,5,.55,0xe1b77d);
for(let i=-10;i<=10;i++){
 const x=i*4;
 box(platform,x,3.94,-2,4,.23,7,steel);
 box(platform,x,3.56,-1,4,.27,.26,ink);
 box(platform,x+2,1.9,-1.78,.23,3.8,.24,ink);
 box(platform,x+2,.41,-1.78,.44,.82,.41,steel);
 for(const j of [-1,1])box(platform,x+2+j*.5,3.14,-1.78,.119,1.5,.14,ink).rotation.z=-j*.82;
 box(platform,x,3.49,-.28,.016,.66,.016,ink);
 mesh(platform,new T.CylinderGeometry(.07,.27,.14,24),new T.MeshBasicMaterial({color:ink}),x,3.13,-.28);
 box(platform,x,3.054,-.28,.32,.025,.26,0xffe2aa);
 glow(platform,x,3,-.28,2.3,2,.53);
 glow(platform,x,1.95,-.65,3.6,5,.29);
 box(platform,x,.041,-4.7,4,.08,.18,0x99927a);
 box(platform,x,2.2,-13,4,6,2,steel);
 for(let k=0;k<3;k++)box(platform,x+k*1.15,2.3,-11.96,.73,2,.06,0x947452)
}
const bench=group(platform,-2.1,0,-.8);
for(let j=0;j<4;j++)box(bench,0,.59+j*.11,-.2,2.12,.094,.06,steel);
box(bench,0,.46,0,2.22,.1,.52,ink);
for(const i of [-1,1])box(bench,i*.87,.49,-.14,.08,.98,.09,ink);
const clockFace=texture(256,256,c=>{
 c.fillStyle='#171c1d';c.beginPath();c.arc(128,128,128,0,7);c.fill();
 c.fillStyle='#d4bc90';c.beginPath();c.arc(128,128,112,0,7);c.fill();
 c.translate(128,128);c.fillStyle='#2b302b';
 for(let j=0;j<12;j++){c.fillRect(-3,-99,6,17);c.rotate(Math.PI/6)}
 c.fillRect(-3,-86,6,87);c.fillRect(-5,0,10,55)
});
plane(platform,-2,2.59,-1.57,.67,.67,clockFace);
const train=group(platform);
box(train,-27,1.55,0,54,3.1,2.3,0x1f2727);
for(let i=0;i<45;i++){
 box(train,-.8-i*1.2,1.85,1.16,.87,.89,.04,i%7===2?steel:0xc0a16c);
 if(i%4===0)box(train,-.8-i*1.2,1.84,1.2,.24,.46,.05,0x584f3c)
}
for(const y of [.56,2.6])box(train,-27,y,1.17,54,.045,.04,0x717265);
glow(train,-.12,1.31,1.25,1.4,1.4,1,0xff3920);
const flakes=new Float32Array(2500*3);
for(let i=0;i<flakes.length;i++)flakes[i]=Math.random();
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(flakes,3));
const snow=mesh(platform,geo,new T.ShaderMaterial({uniforms:{time:{value:0}},transparent:true,depthWrite:false,
 vertexShader:`uniform float time;varying float a;void main(){
 vec3 p=vec3(22.*fract(position.x-time*.026)-11.,6.*fract(position.y-time*(.12+.06*position.x)),position.z*14.-8.);
 vec4 v=modelViewMatrix*vec4(p,1.);a=.46*smoothstep(.45,2.,-v.z);
 gl_Position=projectionMatrix*v;gl_PointSize=clamp(6./-v.z,1.,4.);}`,
 fragmentShader:`varying float a;void main(){gl_FragColor=vec4(.96,.89,.76,a*(1.-smoothstep(.02,.5,length(gl_PointCoord-.5))));}`}));
platform.remove(snow);
const dust=new T.Points(geo,snow.material);dust.frustumCulled=false;platform.add(dust);
const breath=Array.from({length:6},()=>glow(root,0,0,0,.2,.2,.15,0xdddccf));
// The passenger seen across the front seat. Keep the eyes in shadow.
box(cab,0,1.21,-.44,2,.76,.25,0x111516);
box(cab,0,2.12,0,2.8,.37,2,0x101415);
box(cab,-.48,1.65,-.23,.09,.92,.14,ink);
box(cab,.58,1.65,-.23,.09,.92,.14,ink);
box(cab,-.31,1.14,.47,1.4,.31,.23,0x0c1011);
const streets=group(cab);
for(let i=-9;i<10;i++){
 const x=i*1.2;
 box(streets,x,1.58,-2,.64,.44,.09,i%3?0x413f35:0x998456);
 glow(streets,x,1.59,-1.9,1.8,1.8,.35);
}
const photo=texture(480,360,(c,w,h)=>{
 c.fillStyle='#bbaa87';c.fillRect(0,0,w,h);c.fillStyle='#606661';c.fillRect(16,16,448,313);
 // The same clock, bench and passenger, already waiting for this cab.
 c.save();c.beginPath();c.rect(16,16,448,313);c.clip();
 c.fillStyle='#898776';c.fillRect(16,206,448,128);
 c.fillStyle='#444840';c.fillRect(16,16,448,28);
 for(let x of [135,384]){
  c.fillRect(x-6,32,12,196);
  for(let side of [-1,1]){
   c.save();c.translate(x,99);c.rotate(side*.81);c.fillRect(-4,-98,8,99);c.restore()
  }
 }
 c.drawImage(clockFace.image,110,66,50,50);
 c.fillStyle='#292d29';
 for(let j=0;j<4;j++)c.fillRect(55,173+j*10,162,8);
 for(let x of [66,192])c.fillRect(x,210,7,21);
 c.fillRect(314,34,3,26);c.fillRect(302,59,27,6);
 const light=c.createRadialGradient(316,114,5,316,114,112);
 light.addColorStop(0,'#e9ce98ba');light.addColorStop(1,'#efd6a000');c.fillStyle=light;c.fillRect(200,16,240,224);
 c.fillStyle='#252722';c.beginPath();c.ellipse(310,119,10,13,0,0,7);c.fill();
 c.beginPath();c.moveTo(294,135);c.lineTo(310,127);c.lineTo(327,135);c.lineTo(331,208);c.lineTo(290,208);c.fill();
 for(let x of [298,313])c.fillRect(x,207,9,27);
 c.fillRect(338,201,22,34);c.strokeStyle='#252722';c.lineWidth=3;c.strokeRect(344,196,10,7);
 c.fillStyle='#333831';c.fillRect(16,266,448,63);
 c.beginPath();c.moveTo(30,270);c.lineTo(78,227);c.lineTo(213,227);c.lineTo(252,270);c.fill();
 c.fillStyle='#151a19';c.fillRect(16,268,315,60);c.fillRect(88,234,114,25);
 c.fillStyle='#d5bf8f';c.fillRect(122,216,39,12);c.fillRect(308,276,23,9);
 c.font='bold 29px Georgia';c.fillText('27',181,301);c.restore()
});
plane(paper,0,0,0,1.42,1.065,photo);
for(let i=0;i<3;i++)mesh(paper,new T.SphereGeometry(1,24,16),new T.MeshBasicMaterial({color:0x141816}),-.7-i*.079,-.49+i*.091,.05).scale.set(.22,.094,.08);
const fog=new T.FogExp2(0x53605e,.071);
// A flat study backdrop keeps the outline legible when orbiting.
const profileBackdrop=texture(1024,1024,(c,w,h)=>{
 const glow=c.createRadialGradient(w*.488,h*.225,0,w*.488,h*.225,w*.385);
 glow.addColorStop(0,'#e0ac69');glow.addColorStop(.47,'#967852');glow.addColorStop(1,'#545548');
 c.fillStyle=glow;c.fillRect(0,0,w,h);
 // Layer broad washes and paper tooth once, outside the playback loop.
 const paper=document.createElement('canvas'),ctx=paper.getContext('2d');
 let seed=27;
 for(const [size,amount] of [[18,.045],[71,.03],[312,.035],[768,.038]]){
  paper.width=paper.height=size;
  const data=ctx.createImageData(size,size);
  for(let i=0;i<data.data.length;i+=4){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const v=seed>>>24;
   data.data.set([v,v,v,255],i)
  }
  ctx.putImageData(data,0,0);
  c.globalAlpha=amount;c.globalCompositeOperation='soft-light';
  c.drawImage(paper,0,0,w,h)
 }
});
const castBackdrop=texture(2048,1024,(ctx,w,h)=>{
 ctx.fillStyle='#575749';ctx.fillRect(0,0,w,h);
 ctx.drawImage(profileBackdrop.image,0,0,w*.25,h);
 const floor=ctx.createLinearGradient(0,h*.887,0,h);
 floor.addColorStop(0,'rgba(32,29,21,0)');
 floor.addColorStop(.48,'rgba(32,29,21,.19)');
 floor.addColorStop(1,'rgba(32,29,21,.03)');
 ctx.fillStyle=floor;ctx.fillRect(0,0,w,h)
});
const elevation=new T.OrthographicCamera(-1,1,1,-1,.02,140);
// Work in the displayed palette, after the station and the custom cloth
// shaders have been composited. Saved frames get the same soft edges.
const finishScene=new T.Scene(),finishCamera=new T.OrthographicCamera(-1,1,1,-1,0,2);
const frameSize=new T.Vector2();
const finishPass=new T.ShaderMaterial({
 depthTest:false,depthWrite:false,
 uniforms:{frame:{value:null},size:{value:frameSize}},
 vertexShader:`
 varying vec2 coord;
 void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
 `,
 fragmentShader:`
 uniform sampler2D frame;
 uniform vec2 size;
 varying vec2 coord;
 vec3 corners(vec2 d){
  return .25*(texture2D(frame,coord+d).rgb+texture2D(frame,coord-d).rgb+
              texture2D(frame,coord+vec2(d.x,-d.y)).rgb+texture2D(frame,coord+vec2(-d.x,d.y)).rgb);
 }
 void main(){
  vec2 pixel=1./size;
  vec2 radius=pixel*clamp(size.y/960.,.78,1.7);
  vec3 sharp=texture2D(frame,coord).rgb;
  vec3 soft=.46*sharp+.42*corners(radius*.83)+.12*corners(radius*2.15);
  gl_FragColor=vec4(soft,1.);
 }`
});
mesh(finishScene,new T.PlaneGeometry(2,2),finishPass).frustumCulled=false;
// On touch GPUs present the multisampled scene directly. Reading a
// resolved default framebuffer back into a second pass is unnecessary
// at phone pixel densities and can pick up tile artifacts.
const directDisplay=window.matchMedia('(pointer: coarse)').matches;
function renderStudy(view,angles){
 if(angles){
  const size=renderer.getSize(new T.Vector2());
  renderer.setScissorTest(true);
  angles.forEach((a,i)=>{
   const x=Math.round(size.x*i/4),w=Math.round(size.x*(i+1)/4)-x;
   renderer.setViewport(x,0,w,size.y);renderer.setScissor(x,0,w,size.y);
   if(scene.background===castBackdrop){
    castBackdrop.repeat.set(.25,1);castBackdrop.offset.set(i*.25,0);
   }
   if(lab.id==='traveler')stageTravelerCase(i);
   view.position.set(8*Math.sin(a),view.position.y,8*Math.cos(a));
   view.lookAt(0,view.position.y,0);
   renderer.render(scene,view)
  });
  renderer.setScissorTest(false);renderer.setViewport(0,0,size.x,size.y)
 }else renderer.render(scene,view);
 if(directDisplay)return;
 renderer.getDrawingBufferSize(frameSize);
 const source=finishPass.uniforms.frame;
 if(!source.value||source.value.image.width!==frameSize.x||source.value.image.height!==frameSize.y){
  source.value?.dispose();
  source.value=new T.FramebufferTexture(frameSize.x,frameSize.y);
  source.value.minFilter=source.value.magFilter=T.LinearFilter
 }
 renderer.copyFramebufferToTexture(source.value);
 renderer.render(finishScene,finishCamera)
}
function shot(t,cam,orbit){
 const study=$('take').value!=='story';
 const close=cam===0&&t>=18.7,insert=close&&t>=23.8&&t<27.4;
 const still=cam>0;
 const fitting=cam===2&&$('take').value==='rest';
 scene.background=new T.Color(close?0x323d3e:0x53605e);
 scene.fog=fog;
 platform.visible=!close&&!fitting;cab.visible=close&&!insert;paper.visible=insert;
 if(fitting){
  scene.fog=null;scene.background=profileBackdrop
 }
 root.visible=true;
 pose(t,false,close);
 root.visible=!insert;shade.visible=!close;shade.position.z=root.position.z;
 for(const {bone,shadow} of contacts){
  shadow.visible=!close;
  if(shadow.visible){
   const foot=bone.getWorldPosition(V());
   shadow.position.set(foot.x,.007,foot.z+.04);
   shadow.material.opacity=.86*(1-ease(foot.y,.084,.235))
  }
 }
 const stride={walk:1.15,carry:1.01,brisk:1.27}[$('take').value];
 floorMarks.forEach((mark,i)=>{
  mark.visible=!!stride;
  if(stride)mark.position.z=(i-5-t/takes[$('take').value])*stride
 });
 train.visible=!study;dust.visible=!study;
 train.position.set(15-t*4,0,-7);streets.position.x=-((t-19)*1.12)%3.6;
 snow.material.uniforms.time.value=t;
 for(const [i,o] of breath.entries()){
  const u=(t*.41+1-i*.043)%1;
  o.visible=!study&&!close&&u<.56&&t<10.5;
  o.position.set(-u*.41,1.634+u*.18,.158+u*.38);
  o.scale.setScalar(.055+u*.54);o.material.opacity=.105*Math.sin(u/.56*Math.PI)
 }
 const l=$('light').selectedIndex;
 lighting.keyDir.value.set(...[[.66,1,-.87],[-.4,1,.4],[.52,-.14,1],[0,1,-1]][l]);
 lighting.fill.value=[.96,1.29,1,.54][l];
 lighting.edge.value=+$('rim').value/50*[1,.72,1.15,.15][l];
 lighting.warm.value.set(...(l===1||l===3?[.61,.79,1]:[1,.76,.47]));
 if(close){
  lighting.edge.value*=1.1+.32*Math.cos(t*1.94);
  lighting.fill.value*=.76;
 }
 let at=[0,1,0],eye=[0,1.15,4.05],lens=31;
 if(still){
  const wide=cam===3||study&&cam===2;
  const profile=wide&&cam===2;
  const y=wide?.94:1.591,r=profile?6.6:wide?4.46:1.39,a=orbit+(cam===2?Math.PI/2:.34);
  if(profile)lens=18.5;
  at=[0,y,root.position.z];eye=[r*Math.sin(a),y+(fitting?0:.025),root.position.z+r*Math.cos(a)];
 }else if(t<5.2){at=[-.79,1.45,0];eye=[-2.5+t*.11,1.18,6.5];lens=32}
 else if(t<10.45){at=[.16,1.31,0];eye=[2.4-t*.037,1.39,2.68];lens=29}
 else if(t<14.15){at=[.22,.63,0];eye=[1.94,.46,1.68];lens=35}
 else if(!close){at=[0,.99,root.position.z];eye=[-3.71,1.12,3.55+.33*(t-14)];lens=32}
 else if(insert){eye=[0,0,2.37];at=[0,0,0];paper.rotation.z=.13+.017*Math.sin(t*3);paper.position.y=-.15+.16*ease(t,23.8,24.45)}
 else{at=[-.071,1.633,0];eye=[-.49,1.59,1.22-(t-19)*.012];lens=t<27?28:23}
 B.Chest.updateWorldMatrix(true,false);
 lighting.chestSpace.value.copy(B.Chest.matrixWorld).invert();
 // A parallel projection lets the soles, case and profile be compared
 // against the drawing at the same scale, regardless of camera orbit.
 if(fitting){
  const h=Math.max(1.025,.64/camera.aspect),w=h*camera.aspect;
  const zoom=h/1.025;
  profileBackdrop.repeat.set(w/1.025,zoom);
  profileBackdrop.offset.set((1-w/1.025)/2,(1-zoom)/2);
  Object.assign(elevation,{left:-w,right:w,top:h,bottom:-h});
  elevation.position.set(...eye);elevation.lookAt(...at);
  elevation.translateX(.049*Math.cos(orbit)-.045*Math.sin(2*orbit));
  frameCamera(elevation);elevation.updateProjectionMatrix();renderStudy(elevation);return
 }
 camera.position.set(...eye);camera.lookAt(...at);camera.fov=lens;frameCamera(camera);camera.updateProjectionMatrix();
 renderStudy(camera)
}
