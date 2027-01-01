// Orthographic ID pass at 3 samples per plate pixel. Only visible boundaries
// between parts count. This uses live skinned and simulated geometry, with
// no reliance on the art, lighting, silhouettes or the drawing controls.
const featureEdges=(()=>{
 const S=3,W=320*S,H=512*S;
 function project(roots,plate){
  const ids=new Uint16Array(W*H),depth=new Float32Array(W*H).fill(-Infinity);
  const angle=plate.angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  const k=S*512/(plate.y1-plate.y0),names=[''];
  for(const root of roots){
   root.updateMatrixWorld(true);
   root.traverseVisible(o=>{
    if(!o.isMesh||o.material.visible===false)return;
    const id=names.push(o.name||'Mesh')-1,v=o.position.clone();
    const {index,attributes}=o.geometry,n=attributes.position.count;
    // The Matron's skirt and coat share one continuous contact mesh.
    // Tag the return separately so the inner hem is also a visible edge.
    const inner=o.userData.skirtStart;
    const skirt=inner?names.push('Inset skirt')-1:0;
    const cuff=o.userData.cuffEnd,band=cuff?names.push('Shirt cuff')-1:0;
    const p=new Float32Array(3*n);
    for(let i=0;i<n;i++){
     o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);
     p[i*3]=S*(160+plate.shift)+k*(v.x*c+v.z*s)-.5;
     p[i*3+1]=k*(plate.y1-v.y)-.5;
     p[i*3+2]=k*(v.z*c-v.x*s)
    }
    for(let i=0;i<(index?index.count:n);i+=3){
     const a=index?3*index.getX(i):3*i,b=index?3*index.getX(i+1):a+3,d=index?3*index.getX(i+2):a+6;
     const last=Math.max(a,b,d);
     const part=inner&&last<3*inner?skirt:cuff&&last<3*cuff?band:id;
     const x=p[a],y=p[a+1],u=p[b]-x,v=p[b+1]-y,r=p[d]-x,t=p[d+1]-y,det=u*t-v*r;
     if(Math.abs(det)<1e-8)continue;
     const x0=Math.max(0,Math.ceil(x+Math.min(0,u,r))),x1=Math.min(W-1,x+Math.max(0,u,r));
     const y0=Math.max(0,Math.ceil(y+Math.min(0,v,t))),y1=Math.min(H-1,y+Math.max(0,v,t));
     for(let j=y0;j<=y1;j++)for(let l=x0;l<=x1;l++){
      const m=((l-x)*t-(j-y)*r)/det,f=((j-y)*u-(l-x)*v)/det;
      if(m<0||f<0||m+f>1)continue;
      const z=p[a+2]*(1-m-f)+p[b+2]*m+p[d+2]*f,h=j*W+l;
      if(z>depth[h]){ids[h]=part;depth[h]=z}
     }
    }
   })
  }
  const groups=new Map();
  function edge(a,b,x,y,h){
   const key=Math.min(a,b)*names.length+Math.max(a,b);
   if(!groups.has(key))groups.set(key,{parts:[names[a],names[b]].sort(),points:[]});
   groups.get(key).points.push([x/S,y/S,h])
  }
  for(let y=0;y<H;y++)for(let x=0,i=y*W;x<W;x++,i++){
   if(x&&ids[i]!==ids[i-1])edge(ids[i],ids[i-1],x,y+.5,false);
   if(y&&ids[i]!==ids[i-W])edge(ids[i],ids[i-W],x+.5,y,true);
   // The registered floor is exactly at the bottom of the plate.
   // Include the contact edge even with no empty scanline below it.
   if(y===H-1&&ids[i])edge(ids[i],0,x+.5,H,true)
  }
  return [...groups.values()]
 }
 function matches(feature,[a,b]){
  const has=re=>re.test(a)||re.test(b),hair=/Combed crown|Swept roll|Side part|Chignon|Pinned wave|Silver wisps|Swept crown|Forelock/;
  switch(feature){
   case 'Outline':return !a;
   case 'Hat':return has(/Pillbox|Felt trilby|Grosgrain|Peaked cap|Visor|Cap band|Knit hat|Turnback|Pompon/);
   case 'Scarf':return has(/Wrapped scarf|scarf · cloth/);
   case 'Keys':return has(/^Key$|^Bit$|Key ring/);
   case 'Pearls':return has(/^Pearl$/);
   case 'Parcel':return has(/^Wrapping$|^Gift bow$/);
   case 'Lamp':case 'Coffee':case 'Reel':return has(new RegExp('^'+feature+'$'));
   case 'Hair':return !a&&hair.test(b);
   case 'Wave':return a==='Combed crown'&&b==='Swept roll';
   case 'Hairline':return (has(hair)&&has(/Profile|Ear|Face •|Pinna/))||(a==='Combed crown'&&b==='Side part');
   case 'Face':return has(/^Profile$|^Face •/)&&(!a||has(/Neck|Sternomastoid|Visor|Wrapped scarf|Cap band|Combed crown|scarf · cloth|Pinna|Ear/));
   case 'Ear':return has(/^Ear$/);
   case 'Neck':return has(/^Neck$/)&&!a;
   case 'Collar':return has(/Collar|Shirt|Greatcoat|Linen|Turned linen|Silk tie|Turned leaf|Rolled lapel/);
   case 'Lapel':return has(/Rolled lapel/);
   case 'Shoulder':return has(/Sleeve|Bodice|Turned leaf|Rolled lapel|Diner dress|Turned cuff|cape · cloth/)&&(!a||has(/Sleeve/));
   case 'Waist':return (!a&&/ • arm|Bodice|Diner dress|Sleeve|coat|skirt|waist|Rolled lapel/.test(b))||has(/Waistband/);
   case 'Cape':return !a&&b==='cape · cloth';
   case 'Carafe':return has(/^Carafe$/);
   case 'Bag':return has(/^Bag$/);
   case 'Arms':return has(/ • arm$/);
   case 'Apron':return has(/apron · cloth/);
   case 'Suspenders':return has(/^Suspender$/);
   case 'Tie':return has(/^Silk tie$/);
   case 'Hem':return has(/Open coat|coat · cloth|skirt · cloth|cape · cloth|Undercoat/)&&(!a||has(/Leg| • leg|Trousers and oxfords|Glove|Bodice|Inset skirt|skirt · cloth/));
   case 'Cuffs':return has(/[Cc]uff/)||has(/Sleeve/)&&(!a||has(/Hand|Palm|Bodice|skirt|coat/));
   case 'Spectacles':return has(/Wire frames|Spectacle arm|Glasses bridge/);
   case 'Belt':return has(/Waistband|Buckle|Apron ties|Knot|Sash/);
   case 'Skirt':return has(/skirt/)&&(!a||has(/^Leg$| • leg$/));
   case 'Calves':case 'Trousers':return !a&&/^(Leg|Trousers|Left • leg|Right • leg)$/.test(b);
   case 'Shoes':return !a&&/^(Shoe|Heel|Court shoe|Stacked heel|Trousers and oxfords)$/.test(b);
   case 'Trouser break':return has(/^(Leg|Trousers)$/)&&(!a||has(/^(Shoe|Heel)$/));
   case 'Pocket':return has(/Pocket square/);
   default:return false
  }
 }
 // One-way distance to the nearest compatible visible boundary. Skip
 // unavailable features explicitly. Coordinates for reporting are plate px.
 function measure(groups,feature,d){
  const candidates=groups.filter(g=>matches(feature,g.parts)).flatMap(g=>g.points);
  if(!candidates.length)return null;
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');
  path.setAttribute('d',d);
  const length=path.getTotalLength(),n=Math.max(1,Math.ceil(length));
  const gaps=[];
  for(let i=0;i<=n;i++){
   const p=path.getPointAtLength(length*i/n),x=90+p.x/S,y=p.y/S;
   let best=Infinity,hit;
   for(let j=0;j<candidates.length;j++){
    const q=candidates[j],v=(q[0]-x)**2+(q[1]-y)**2;
    if(v<best){best=v;hit=q}
   }
   gaps.push([Math.sqrt(best),x,y,hit[0],hit[1]])
  }
  const sorted=gaps.map(g=>g[0]).sort((a,b)=>a-b);
  return {gaps,mean:sorted.reduce((a,b)=>a+b,0)/sorted.length,p95:sorted[Math.floor(n*.95)]}
 }
 return {project,matches,measure}
})();
