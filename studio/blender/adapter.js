// Blender's evaluated vertices use the actor's existing rest skeleton.
// The static script format keeps the studio usable from a file URL.
function bindAtelier(a,[name,layer,color,finish,count,paint,data]){
 const raw=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
 const g=new T.BufferGeometry(),v=new DataView(raw.buffer);
 const gloss=new Float32Array(count).fill(finish);
 const pos=new Float32Array(count*3),dye=pos.slice(),weights=new Float32Array(count*4),indices=new Uint16Array(count*4);
 for(let i=0;i<count;i++){
  const j=i*14;
  for(let k=0;k<3;k++)pos[i*3+k]=v.getInt16(j+k*2,true)/10000;
  for(let k=0;k<4;k++){
   indices[i*4+k]=raw[j+6+k];weights[i*4+k]=raw[j+10+k]/255
  }
  if(paint){
   const at=count*14+i*4;
   for(let k=0;k<3;k++)dye[3*i+k]=raw[at+k]/255;
   gloss[i]=raw[at+3]/255
  }else dye.set(color,i*3)
 }
 g.setAttribute('position',new T.BufferAttribute(pos,3));
 g.setAttribute('dye',new T.BufferAttribute(dye,3));
 g.setAttribute('finish',new T.BufferAttribute(gloss,1));
 g.setAttribute('skinIndex',new T.BufferAttribute(indices,4));
 g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
 g.setIndex(new T.BufferAttribute(new Uint16Array(raw.buffer,count*(paint?18:14)),1));
 g.computeVertexNormals();
 const m=tailoring();
 m.uniforms={...lighting,chestSpace:{value:a.space}};
 m.defines.TRAVELER=1;
 if(studyCuts[a.id]||name==='Greatcoat'||name.includes('Linen'))m.side=T.DoubleSide;
 const mesh=new T.SkinnedMesh(g,m);
 mesh.name=name.replace(/\.\d+$/,'');mesh.userData.layer=layer;mesh.frustumCulled=false;
 a.root.add(mesh);mesh.bind(a.rig.skeleton,new T.Matrix4());
 return mesh
}
function dressAtelier(a,mode,seated=false){
 if(a.id!=='traveler'&&rig.study)fitStudyRig(fit('traveler'),false);
 if(!atelierMeshes[a.id])return;
 fitStudyRig(a,mode!=='original');
 if(!a.wardrobe){
  const original=a.root.children.filter(o=>o.isSkinnedMesh&&o.visible);
  const cloth=a.id==='traveler'?[garment.panel,...a.root.children.filter(o=>o.name.endsWith('sleeve wool')),a.seated.panels[0].mesh]:a.fabric.panels.map(p=>p.mesh);
  a.wardrobe={original,cloth}
 }
 const w=a.wardrobe;
 if(mode!=='original'&&!w.pieces){
  w.pieces=atelierMeshes[a.id].map(part=>bindAtelier(a,part));
  w.clay=tailoring();w.clay.side=T.DoubleSide;w.clay.uniforms={...lighting,chestSpace:{value:a.space}};
  w.clay.vertexShader=w.clay.vertexShader.replace('c=dye;gloss=finish','c=vec3(.42,.397,.344);gloss=.09');
  for(const o of [...w.pieces,...w.cloth])o.userData.fabricMaterial=o.material;
  for(const o of w.cloth){
   const wool=tailoring();
   wool.uniforms={...lighting,chestSpace:{value:a.space}};
   wool.defines.TRAVELER=1;wool.defines.SIMULATED_WOOL=1;wool.side=T.DoubleSide;
   if(a.id==='waitress'){
    wool.vertexShader=wool.vertexShader.replace('c=dye;',o.name.includes('apron')?'c=vec3(.323,.307,.263);':'c=vec3(.19,.18,.16);')
   }
   o.userData.study=wool
  }
 }
 const body=mode==='body';
 for(const o of w.original)o.visible=mode==='original';
 for(const o of w.pieces||[]){
  const layer=o.userData.layer;
  // Evening shoes carry a second, posed stocking surface. Only the
  // foundation leg belongs in the body study for these cast members.
  const covered=layer==='Dress'||layer==='Hair'||(studyCuts[a.id]&&layer==='Stocking');
  o.visible=mode!=='original'&&(body?!covered:layer!=='Form');
  o.material=body||mode==='clay'?w.clay:o.userData.fabricMaterial
 }
 for(const o of w.cloth){
  o.visible=!body&&(a.id!=='traveler'||(o===garment.panel?!seated:o===a.seated.panels[0].mesh?seated:true));
  if(w.clay)o.material=mode==='clay'?w.clay:mode==='original'?o.userData.fabricMaterial:o.userData.study
 }
}
