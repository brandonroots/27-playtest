// Survey the two curb rays bordering each block. A circle tangent to both
// offsets joins their straight runs. Measure joints along the arc itself.
function curbSurvey(node){
 const tau=Math.PI*2;
 const arms=node.links.map(({dx,dz,road:r})=>{
  const urban=!r.bridge&&!r.wharf&&!r.alley&&Math.min(r.a.z,r.b.z)>=-170&&(dx===0||dz===0);
  return {dx,dz,width:r.alley?4.78:urban?9.5:7,angle:Math.atan2(dz,dx)}
 }).sort((a,b)=>a.angle-b.angle);
 const sectors=arms.map((a,i)=>{
  const b=arms[(i+1)%arms.length],angle=(b.angle-a.angle+tau)%tau;
  const radius=Math.min(4.5,2.65+angle);
  const sin=Math.sin(angle),cos=Math.cos(angle);
  // A shallow turn can put the tangent behind the wider street.
  // Match widths at that bend and taper back along each straight.
  const taper=angle<Math.PI&&Math.min(a.width,b.width)+radius+cos*(Math.max(a.width,b.width)+radius)<0;
  const wa=taper?(a.width+b.width)*.5:a.width,wb=taper?wa:b.width;
  const start=(wb+radius+cos*(wa+radius))/sin;
  const finish=(wa+radius+cos*(wb+radius))/sin;
  const cx=start*a.dx-(wa+radius)*a.dz,cz=start*a.dz+(wa+radius)*a.dx;
  const length=radius*(Math.PI-angle);
  return {a,b,angle,radius,start,finish,cx,cz,length,wa,wb}
 });
 const sample=(x,z,out)=>{
  const theta=Math.atan2(z,x);
  let i=arms.length-1;
  while(i>0&&theta<arms[i].angle)i--;
  if(theta<arms[0].angle)i=arms.length-1;
  const {a,b,angle,radius,start,finish,cx,cz,length,wa,wb}=sectors[i];
  const u=x*a.dx+z*a.dz,v=x*b.dx+z*b.dz;
  const left=z*a.dx-x*a.dz,right=x*b.dz-z*b.dx;
  let edge,chain;
  if(angle<Math.PI-.06&&start>0&&finish>0){
   if(u<start&&v<finish){
    const dx=x-cx,dz=z-cz;
    edge=radius-Math.sqrt(dx*dx+dz*dz);
    chain=radius*Math.atan2(start-u,wa+radius-left)
   }else{
    const first=u-start>v-finish,t=first?u-start:v-finish,k=Math.min(1,t/16);
    const w=first?wa:wb;
    edge=(first?left:right)-w-((first?a:b).width-w)*k*k*(3-2*k);
    chain=first?-t:length+t
   }
  }else{
   // Outside bend or through street. Wrap the exposed end around
   // the node, tapering mismatched road widths onto the same tangent.
   const w=(a.width+b.width)*.5;
   if(u<=0&&v<=0){
    edge=Math.sqrt(x*x+z*z)-w;
    chain=w*((theta-a.angle+tau)%tau-Math.PI/2)
   }else{
    const first=u>v,t=first?u:v,k=Math.min(1,t/14);
    edge=(first?left:right)-w-((first?a:b).width-w)*k*k*(3-2*k);
    chain=first?-u:v+w*(angle-Math.PI)
   }
  }
  out[0]=edge;out[1]=chain
 }
 // Acute forks share more pavement before the lanes separate.
 sample.radius=Math.min(26,Math.max(16,...sectors.map(s=>s.angle<Math.PI?
  (Math.max(s.wa,s.wb)+2.2)/Math.sin(s.angle/2):0)));
 return sample
}

// One coordinate system, in metres. Large silhouettes stay resident. Street
// furniture, masonry, vehicles and window lights share the Heights batches.
function buildDistricts({glaze,room,streetLamp,pendant,T,U,scene,person,principal,company,shader,ground,shape,branch,emit,lit,lamps,dots,stacks,beacons,rand}){
 const {roads,places}=town,iron=0x111719,brick=0x252324,snow=0x465052;
 const pi=Math.PI;
 function beam(a,b,w,color=iron){
  const v=new T.Vector3(...b).sub(new T.Vector3(...a)),h=v.length();
  shape(...a.map((n,i)=>(n+b[i])/2),w,h,w,color,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()))
 }
 function clear(x,z,r){
  return roads.every(({a,b,len})=>{
   const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len,s=Math.max(0,Math.min(len,(x-a.x)*dx+(z-a.z)*dz));
   return Math.hypot(x-a.x-s*dx,z-a.z-s*dz)>r
  })
 }
 // Both clipped road owners read the same corner, even at a skew crossing.
 // RG stores signed curb distance and the phase of the slab joints.
 const junctions=Object.values(town.nodes).filter(n=>!n.bend&&n.links.length>=2);
 const surveys=junctions.map(curbSurvey),size=192,columns=8;
 const pixels=new Uint8Array(size*size*columns*Math.ceil(junctions.length/columns)*2);
 const result=[0,0];
 for(const [j,survey] of surveys.entries()){
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
   survey((x+.5-size/2)/3,(z+.5-size/2)/3,result);
   const k=2*((Math.floor(j/columns)*size+z)*columns*size+(j%columns)*size+x);
   pixels[k]=Math.max(0,Math.min(255,Math.round(128+result[0]*28)));
   pixels[k+1]=Math.round(255*Math.abs(Math.sin(result[1]*Math.PI/1.85)))
  }
 }
 const atlas=new T.DataTexture(pixels,size*columns,pixels.length/(size*columns*2),T.RGFormat);
 atlas.magFilter=atlas.minFilter=T.LinearFilter;atlas.needsUpdate=true;
 U.curbAtlas={value:atlas};
 U.junctions={value:junctions.map((n,i)=>new T.Vector4(n.x,n.z,i,surveys[i].radius))};
 const joinIds=[];
 let endsAt=[-1,-1];
 const wharfNodes=junctions.filter(n=>n.links.some(l=>l.road.wharf));
 const metres=[],verts=[],coords=[],curbs=[],faces=[];
 function row(x,y,z,u,v,edge=7,chain=0){joinIds.push(...endsAt);metres.push(chain);curbs.push(edge);verts.push(x,y,z);coords.push(u,v)}
 function join(){
  const i=verts.length/3-4;faces.push(i,i+1,i+2,i+1,i+3,i+2)
 }
 for(let z=-1800;;z=z< -520?-520:z< -168?z+1:200){
  for(const x of [-1800,1800])row(x,ground(z)-.06,z,60,0);
  if(z>-1800)join();
  if(z===200)break
 }
 const [north,south]=riverfront.banks;
 for(let band=0;band<3;band++)for(let i=0;i<north.length;i++){
  const [x,n]=north[i],s=south[i][1],water=band===1;
  for(const z of [[200,n],[n,s],[s,1800]][band])row(x,water?-2.6:-.06,z,water?90:60,0);
  if(i)join()
 }
 for(const bank of riverfront.banks)for(let i=1;i<bank.length;i++){
  const [x,z]=bank[i],[u,v]=bank[i-1];
  shape((x+u)/2,-1.48,(z+v)/2,Math.hypot(x-u,z-v)+.13,2.93,.62,0x242729,-Math.atan2(z-v,x-u))
 }
 // Each road owns its footprint once. Cut later strips around it in plan
 // before triangulation, including the angled approaches and wharf bends.
 const pavement=[];
 function bounds(poly){
  const xs=poly.map(i=>verts[3*i]),zs=poly.map(i=>verts[3*i+2]);
  return {left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...zs),bottom:Math.max(...zs)}
 }
 const eps=1e-7;
 function overlaps(a,b){
  return a.left<b.right-eps&&a.right>b.left+eps&&a.top<b.bottom-eps&&a.bottom>b.top+eps
 }
 function cutVertex(a,b,t){
  const mix=(data,stride=1,k=0)=>data[a*stride+k]*(1-t)+data[b*stride+k]*t;
  const id=metres.length;
  row(mix(verts,3),mix(verts,3,1),mix(verts,3,2),mix(coords,2),mix(coords,2,1),
   mix(curbs),mix(metres));
  return id
 }
 function subtract(poly,footprint){
  const original=poly,outside=[];
  for(const distance of footprint.edges){
   const d=poly.map(distance);
   if(d.every(v=>v<=eps))return [original];
   if(d.every(v=>v>=-eps))continue;
   const keep=[],inside=[];
   for(let i=0;i<poly.length;i++){
    const j=(i+1)%poly.length;
    if(d[i]<=eps)keep.push(poly[i]);
    if(d[i]>=-eps)inside.push(poly[i]);
    if((d[i]<-eps&&d[j]>eps)||(d[i]>eps&&d[j]<-eps)){
     const id=cutVertex(poly[i],poly[j],d[i]/(d[i]-d[j]));
     keep.push(id);inside.push(id)
    }
   }
   outside.push(keep);poly=inside
  }
  return outside
 }
 function pave(start,steps){
  const last=start+2*steps;
  const corners=[start,last,last+1,start+1],box=bounds(corners);
  const neighbors=pavement.filter(other=>overlaps(box,other));
  for(let i=start;i<last;i+=2){
   const quad=[i+1,i+3,i+2,i];
   let pieces=[quad];
   if(neighbors.length){
    const extent=bounds(quad);
    for(const other of neighbors)if(overlaps(extent,other))
     pieces=pieces.flatMap(poly=>subtract(poly,other))
   }
   for(const poly of pieces)for(let k=2;k<poly.length;k++)faces.push(poly[0],poly[k-1],poly[k])
  }
  // Use the inward half-planes of the four footprint edges.
  const edges=corners.map((a,i)=>{
   const b=corners[(i+1)%4],x=verts[3*a],z=verts[3*a+2];
   const dx=verts[3*b]-x,dz=verts[3*b+2]-z,len=Math.hypot(dx,dz);
   return id=>(dx*(verts[3*id+2]-z)-dz*(verts[3*id]-x))/len
  });
  pavement.push({...box,edges})
 }
 const pavementStart=faces.length,parking=[];
 for(const r of roads){
  if(r.name==='Oak Ter')continue;
  const {a,b,len,bridge,wharf,alley}=r,dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
  endsAt=(wharf?wharfNodes:[a,b]).map(n=>junctions.indexOf(n));
  const urban=!bridge&&!wharf&&!alley&&Math.min(a.z,b.z)>=-170&&(dx===0||dz===0);
  const half=alley?6.65:bridge?riverfront.deck.half:urban?11.65:9.95;
  const n=Math.ceil((r.total||len)/(alley?48:38)),span=(r.total||len)/n;
  const steps=wharf?1:Math.ceil(len/(bridge||Math.min(a.z,b.z)<-169?1:5));
  const first=wharf&&a.bend?0:-6.5,last=len+(wharf&&b.bend?0:6.5);
  const start=metres.length;
  for(let i=0;i<=steps;i++){
   const s=first+i/steps*(last-first),distance=(r.along||0)+s;
   const [nx,nz]=wharf?(i?r.endNormal:r.startNormal):[-dz,dx];
   for(const side of [-1,1]){
    const offset=side*half,z=a.z+s*dz+nz*offset;
    row(a.x+s*dx+nx*offset,ground(z)+(bridge?riverfront.lift(a.x,z):0)+.044,
     z,offset,distance/span,urban?9.5:alley?4.78:7,distance)
   }
  }
  pave(start,steps);
  // Bridge lighting is mounted with the steelwork in buildRail.
  if(bridge)continue;
  for(let i=0;i<n;i++){
   const s=(i+.5)*span-(r.along||0);
   if(s<0||s>=len)continue;
   // Service wings replace the curb lamps inside these two blocks.
   if(town.runway&&alley&&town.runway.roads.some(r=>r.alley&&r.b===a.z&&a.x+s*dx>r.a&&a.x+s*dx<r.x))continue;
   const reach=urban?9.82:alley?5.84:7.56,h=alley?5.6:8.92;
   const exit=urban&&town.runway?.exitLamp(a.x+s*dx,a.z+s*dz,dx,dz);
   const along=s+(exit?.along||0),side=exit?.side??(i%2?1:-1);
   const x=a.x+along*dx-side*dz*reach,z=a.z+along*dz+side*dx*reach,y=ground(z)+riverfront.lift(x,z);
   const u=x+side*dz*2,v=z-side*dx*2;
   // Hale's has a dedicated curb lamp. Keep the whole showcase clear.
   const hale=places['Hale’s'];
   if(Math.abs(x-hale.x)<16&&Math.abs(z-(hale.z-hale.side*7))<3.4)continue;
   if(!(x>224&&x<357&&Math.abs(z-220)<12)&&!(z>129&&z<131&&x>46&&x<90)&&!(z>228&&z<231&&x>260&&x<375)){
    streetLamp(x,y,z,u,y+h-.36,v,78);
    dots.push(u,y+h-.37,v,-.12)
   }
  }
  // The parking strip is asphalt from 6.9 to 9.5 m. The two metre
  // sidewalk is always outside the strip, including around shop entrances.
  if(urban){
   for(const side of [-1,1])for(let t=20;t<len-16;t+=9.5){
    const x=a.x+t*dx-side*dz*8.16,z=a.z+t*dz+side*dx*8.16;
    if((x> -40&&x< -8&&z<0&&z> -10)||(x>39&&x<100&&Math.abs(z-120)<11)||(x>275&&x<350&&Math.abs(z-220)<11))continue;
    if((z>104&&z<117&&x>15&&x<63)||z< -168||Math.sin(t*28.6+side*12+a.x*11+a.z*6)<.31)continue;
    if(Object.values(places).some(p=>Math.hypot(p.x-x,p.z-z)<23))continue;
    if(roads.some(other=>{
     if(other===r)return false;
     const u=(other.b.x-other.a.x)/other.len,v=(other.b.z-other.a.z)/other.len;
     const d=Math.min(other.len,Math.max(0,(x-other.a.x)*u+(z-other.a.z)*v));
     return Math.hypot(x-other.a.x-d*u,z-other.a.z-d*v)<15
    }))continue;
    parking.push({x,z,angle:-Math.atan2(dz,dx),r})
   }
  }
 }
 // Fill only the uncovered slivers outside the original pavement.
 // The same corner mask trims these aprons to the curved sidewalk.
 for(const [j,node] of junctions.entries()){
  endsAt=[j,j];
  const start=metres.length;
  for(let dz=-19;dz<=19;dz++)for(const dx of [-19,19]){
   const z=node.z+dz;
   row(node.x+dx,ground(z)+.044,z,9.5,0,9.5,0)
  }
  pave(start,38)
 }
 // The rank meets Market's sidewalk at grade. Taper the far edges
 // into the snowfield, keeping the contact surface shared with tires.
 endsAt=[-1,-1];
 for(const [x,u] of [[-76,-.06],[-73,.044],[-46,.044],[-42,-.06]]){
  for(const [z,v] of [[131.65,.044],[141,.044],[145,-.06]])
   row(x,Math.min(u,v),z,60,0,60,z);
  if(x> -76){
   const a=verts.length/3-6;
   for(const i of [a,a+1])faces.push(i,i+1,i+3,i+1,i+4,i+3)
  }
 }
 // Index only the clipped road triangles. Ground contact and wheel marks
 // interpolate the exact same deck elevation and surface inputs as the GPU.
 const tiles=new Map();
 const tile=(x,z)=>x*65536+z;
 for(let i=pavementStart;i<faces.length;i+=3){
  const [a,b,c]=faces.slice(i,i+3);
  const x=verts[3*a],z=verts[3*a+2];
  const ux=verts[3*b]-x,uz=verts[3*b+2]-z,vx=verts[3*c]-x,vz=verts[3*c+2]-z;
  const det=ux*vz-uz*vx;
  if(Math.abs(det)<1e-9)continue;
  const tri={a,b,c,x,z,ux,uz,vx,vz,det},box=bounds([a,b,c]);
  for(let j=Math.floor(box.left/16);j<=Math.floor(box.right/16);j++)
   for(let k=Math.floor(box.top/16);k<=Math.floor(box.bottom/16);k++){
    const id=tile(j,k);
    if(!tiles.has(id))tiles.set(id,[]);
    tiles.get(id).push(tri)
   }
 }
 town.pavement=(x,z,out)=>{
  const nearby=tiles.get(tile(Math.floor(x/16),Math.floor(z/16)));
  if(!nearby)return -Infinity;
  for(const t of nearby){
   const {a,b,c,ux,uz,vx,vz,det}=t,dx=x-t.x,dz=z-t.z;
   const u=(dx*vz-dz*vx)/det,v=(dz*ux-dx*uz)/det,w=1-u-v;
   if(Math.min(u,v,w)<-1e-6)continue;
   const lane=coords[a*2]*w+coords[b*2]*u+coords[c*2]*v;
   let edge=curbs[a],approach=1;
   for(const j of [joinIds[2*a],joinIds[2*a+1]]){
    if(j<0)continue;
    const dx=x-junctions[j].x,dz=z-junctions[j].z,r=Math.hypot(dx,dz);
    if(r>=31.5)continue;
    surveys[j](dx,dz,result);
    const radius=surveys[j].radius;
    const t=Math.max(0,Math.min(1,(r-radius)/Math.min(7,31.5-radius)));
    approach=t*t*(3-2*t);

    const k=Math.max(0,(r-28)/3.5);
    const distance=Math.min(127/28,Math.max(-128/28,result[0]));
    edge+=(Math.abs(lane)-distance-edge)*(1-k*k*(3-2*k));
    break
   }
   if(Math.abs(lane)-edge>2.15001)return -Infinity;
   if(out)out.set(lane,metres[a]*w+metres[b]*u+metres[c]*v,edge,approach);
   return verts[a*3+1]*w+verts[b*3+1]*u+verts[c*3+1]*v
  }
  return -Infinity
 };
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 geo.setAttribute('junction',new T.Float32BufferAttribute(joinIds,2));
 geo.setAttribute('chain',new T.Float32BufferAttribute(metres,1));
 geo.setAttribute('edge',new T.Float32BufferAttribute(curbs,1));
 geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));geo.setIndex(faces);
 scene.add(new T.Mesh(geo,shader(`
 varying vec3 riverClip;
 attribute vec2 junction; varying vec2 nodes;
 attribute float edge,chain;varying float border,alongRoad;varying vec3 p;varying vec2 st;
 void main(){nodes=junction;alongRoad=chain;border=edge;p=position;st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);riverClip=gl_Position.xyw;}`,roadSnow+`
 varying vec3 riverClip;
 uniform sampler2D curbAtlas;
 uniform vec4 junctions[${junctions.length}];
 ${town.runway?alleyCobbles:''}
 varying vec2 nodes;
 uniform sampler2D riverImage;
 uniform float riverWeight;
 uniform mat4 riverCab;
 uniform float riverEntry;
 uniform vec4 street[24];
 uniform int streetCount;
 // Reflected rays in the pitching cab's local frame. A pair of volumes
 // gives a broken silhouette without rendering another full city view.
 float reflectedBox(vec3 origin,vec3 ray,vec3 center,vec3 halfSize){
  vec3 inv=inversesqrt(ray*ray+.000001)*sign(ray);
  vec3 d=(center-origin)*inv,r=abs(inv)*halfSize;
  vec3 lo=d-r,hi=d+r;
  return step(max(0.,max(lo.x,max(lo.y,lo.z))),min(hi.x,min(hi.y,hi.z)));
 }
 uniform float tiltedMasts,streetPower[24];uniform vec2 mastSlope[24];
 uniform vec2 darkLamp[8];uniform int darkCount;
 uniform vec3 wake;uniform vec4 passing[4];uniform float pack;varying float border,alongRoad;varying vec3 p; varying vec2 st;
 void main(){
  vec2 q=p.xz-taxi.xz;
  vec2 road=vec2(st.x,alongRoad);
  // Soft, wind-stretched changes in density with just a trace of crystals.
  vec2 wind=mat2(.8,.6,-.6,.8)*p.xz;
  float crystal=texture2D(asphalt,p.xz*.23).r;
  vec2 powder=texture2D(asphalt,wind*vec2(.004,.011)).rg-.5;
  float grit=.5+dot(powder,vec2(.26,.13))+.085*(crystal-.5);
  vec2 ripple=texture2D(asphalt,road*vec2(.022,.12)).gb-.5;
  vec2 frost=texture2D(asphalt,road*vec2(.0038,.0014)).rg-.5;
  float footprint=max(.001,fwidth(st.x));
  float stretch=fwidth(alongRoad);
  float lane=abs(st.x);
  float edgeDistance=lane-border;
  float joint=abs(sin(alongRoad*3.14159/1.85));
  float approach=1.;
  if(nodes.x>=0.){
   vec4 a=junctions[int(nodes.x+.5)],b=junctions[int(nodes.y+.5)];
   vec4 node=distance(p.xz,a.xy)<distance(p.xz,b.xy)?a:b;
   vec2 delta=p.xz-node.xy;
   float r=length(delta);
   if(r<31.5){
    vec2 tile=vec2(mod(node.z,${columns}.),floor(node.z/${columns}.));
    vec2 address=(tile+.5+delta/64.)*${size}./vec2(textureSize(curbAtlas,0));
    vec2 mask=texture2D(curbAtlas,address).rg;
    float blend=1.-smoothstep(28.,31.5,r);
    approach=smoothstep(node.w,min(31.5,node.w+7.),r);
    edgeDistance=mix(edgeDistance,(mask.r*255.-128.)/28.,blend);
    joint=mix(joint,mask.g,blend);
   }
  }
  if(p.z>555.&&p.z<562.&&abs(p.x)<9.){
   float cut=abs(p.x+1.35)-4.25-max(0.,560.-p.z)*.64;
   edgeDistance=min(edgeDistance,max(cut,555.-p.z));
  }
  if(edgeDistance>2.1501&&nodes.x>=0.)discard;
  // Strip UVs change direction at the clipping boundary. In the shared
  // intersection use one world-space surface for frost and wet highlights.
  ripple=mix(texture2D(asphalt,p.xz*vec2(.022,.12)).gb-.5,ripple,approach);
  frost=mix(texture2D(asphalt,p.xz*vec2(.0038,.0014)).rg-.5,frost,approach);
  float rut,drift;
  float snow=snowCover(lane,lane-edgeDistance,frost,ripple,pack,approach,rut,drift);
  float wet=(1.-snow)*(.83+.32*ripple.x+.15*frost.y);
  float f=dot(q,dir),s=dot(q,vec2(dir.y,-dir.x));
  float lamp=exp(-sq((abs(s)-.7)/(1.4+.26*max(f,0.))))*exp(-.077*max(f-2.,0.))*smoothstep(1.5,2.7,f);

  float bank=smoothstep(-3.6,-.65,edgeDistance);
  float curb=smoothstep(-.065,.065,edgeDistance+(grit-.5)*.035);
  vec3 col=mix(vec3(.103,.123,.129),vec3(.188,.21,.206),curb);
  if(st.x>50.){
   col=vec3(.155,.174,.175)+vec3(.15,.17,.18)*sqrt(pack);
   ${town.runway?`
   if(p.z> -350.&&p.z< -181.){
    float trail=abs(p.x+75.)+.41*powder.y;
    col*=.68+.32*smoothstep(2.6,3.62,trail);
    col*=1.-.18*exp(-sq((trail-1.02)/.22));
   }`:''}
  }
  else{
   col+=vec3(.17,.188,.20)*snow+vec3(.085,.091,.093)*bank*drift*sqrt(pack);
   // Snow fills the joints. Keep reflected light continuous across them.
   float seam=mix(.055,.008,clamp(.62*pack+.38*snow,0.,1.));
   col*=1.-seam*curb*(1.-smoothstep(.08,.32,joint));
   col*=1.-.13*rut;
   // Faded paint has a physical width. Filter both axes at grazing angles.
   if(border>6.9){
    float dash=abs(mod(alongRoad+1.55,9.)-1.55);
    float line=(1.-smoothstep(.054,.09+footprint,lane))*(1.-smoothstep(1.45,1.58+stretch,dash));
    float edge=1.-smoothstep(.026,.057+footprint,abs(lane-(border>9.?6.87:6.14)));
    float paint=approach*smoothstep(.28,.79,-edgeDistance)*(1.-smoothstep(.07,.36,footprint))*(1.-smoothstep(1.,4.,stretch));
    col+=vec3(.24,.22,.169)*(line+.34*edge)*paint*(1.-snow)*(.77+.42*frost.x+.24*ripple.y);
   }
   #ifndef NEON_ALLEY
   float across=st.x+(border-1.55)*cos(3.14159*floor(st.y));
   float along=(fract(st.y)-.5)*36.;
   // Mill Bridge has overhead pendants instead of alternating curb lights.
   if(abs(p.x+400.)<7.5&&p.z>232.&&p.z<398.){
    across=st.x;
    along=p.z-clamp(round((p.z-238.)/14.),0.,11.)*14.-238.;
   }
   // Recover the lamp centre from the strip coordinates. The entire
   // pool and reflection share its voltage, even out at the edges.
   vec2 sx=dFdx(st),sy=dFdy(st),px=dFdx(p.xz),py=dFdy(p.xz);
   float det=sx.x*sy.y-sx.y*sy.x;
   float power=1.;
   if((outage>0.||tiltedMasts>0.)&&abs(det)>1e-12){
    vec2 local=vec2(across,fract(st.y)-.5);
    vec2 centre=p.xz-(px*dot(local,vec2(sy.y,-sy.x))+
                        py*dot(local,vec2(-sx.y,sx.x)))/det;
    if(abs(p.x+400.)<7.5&&p.z>232.&&p.z<398.)centre=vec2(-400.,p.z-along);
    float nearest=100.;vec2 shift=vec2(0.);
    power=outage>0.?0.:1.;
    for(int i=0;i<24;i++){
     if(i>=streetCount)break;
     vec3 l=street[i].xyz;
     if(l.y-p.y<4.||l.y-p.y>11.)continue;
     vec2 foot=l.xz-mastSlope[i]*(l.y-p.y);
     float d=dot(foot-centre,foot-centre);
     if(d<nearest){nearest=d;power=streetPower[i];shift=dot(mastSlope[i],mastSlope[i])>0.?foot-centre:vec2(0.);}
    }
    if(dot(shift,shift)>.0001&&dot(shift,shift)<9.){
     vec2 uv=vec2(shift.x*py.y-shift.y*py.x,shift.y*px.x-shift.x*px.y);
     float area=px.x*py.y-px.y*py.x;
     if(abs(area)>1e-12){
      vec2 correction=(sx*uv.x+sy*uv.y)/area;
      across-=correction.x;along-=36.*correction.y;
     }
    }
   }
   for(int i=0;i<8;i++){
    if(i>=darkCount)break;
    power*=smoothstep(8.,15.,length(p.xz-darkLamp[i]));
   }
   float pool=exp(-sq(across/5.)-sq(along/6.));
   col+=approach*power*lights*vec3(.103,.083,.055)*(pool+.56*exp(-sq(across/.95)-sq(along/11.))*(.5+grit));
   #endif
   if(p.x> -219.&&p.x<219.&&p.z> -17.&&p.z<137.)for(int i=0;i<4;i++){
    vec2 delta=p.xz-passing[i].xy;
    if(dot(delta,delta)>400.)continue;
    vec2 u=passing[i].zw;
    float along=dot(delta,u),crossing=abs(dot(delta,vec2(-u.y,u.x)));
    col*=1.-.74*exp(-sq(along/2.22)-sq(crossing/1.08));
    float mark=exp(-sq((crossing-.68)/(.31+.13*grit)));
    vec2 reflectedLamp=delta+(p.xz-cameraPosition.xz)*(.63/max(.37,cameraPosition.y-p.y));
    float lateral=abs(dot(reflectedLamp,vec2(-u.y,u.x)))+.18*ripple.x;
    float axial=dot(reflectedLamp,u);
    float streak=exp(-sq((lateral-.68)/(.24+.14*grit)))*wet;
    col+=carPower[i]*vec3(.64,.48,.29)*streak*exp(-sq((axial-2.4)/5.3))*smoothstep(2.,3.6,along);
    col+=carPower[i]*vec3(.31,.217,.126)*smoothstep(1.6,3.1,along)*exp(-sq(along/10.)-sq(crossing/2.6))*(.6+mark*grit);
    col+=carPower[i]*vec3(.63,.032,.013)*streak*smoothstep(1.8,2.7,-along)*exp(-sq((axial+2.4)/4.2));
   }
   #ifndef NEON_ALLEY
   float streak=exp(-sq((across+.15*ripple.y)/.54)-sq(along/12.));
   col+=approach*vec3(.18,.135,.074)*streak*wet*lights*power;
   if(approach<1.)for(int i=0;i<8;i++){
    if(i>=streetCount)break;
    vec3 offset=street[i].xyz-p;offset.xz-=mastSlope[i]*offset.y;
    if(offset.y<4.||offset.y>10.)continue;
    col+=street[i].w*(1.-approach)*lights*vec3(.12,.095,.063)*exp(-dot(offset.xz,offset.xz)/28.);
   }
   #endif
   col+=.088*vec3(1.)*exp(-sq((edgeDistance-.08)/.19));
   // The dedicated Hale's lamp is at the curb between grid fixtures.
   vec2 poolDelta=p.xz-vec2(-40.45,-8.);
   col+=vec3(.11,.085,.048)*specialPower.y*lights*exp(-dot(poolDelta,poolDelta)*.135);
   // Mirror the nearest lit bays across the wet road. Rough slush
   // breaks the vertical reflection into short horizontal streaks.
   vec2 eye=cameraPosition.xz;
   float height=max(cameraPosition.y,.4);
   vec2 reflected=p.xz+(p.xz-eye)*(2.7/height);
   vec3 strip=abs(p.z-120.)<12.?vec3(56.,132.,13.):
              abs(p.z)<12.?vec3(-42.,-12.,15.):vec3(310.,208.,22.);
   // Keep work bounds outside the furthest possible highlight. Each
   // window loses energy along its own reflected path through the slush.
   if(abs(p.z-strip.y)<24.&&abs(p.x-strip.x)<strip.z+66.){
    float u=(strip.y-eye.y)/(p.z-eye.y+.0001);
    float bay=eye.x+(p.x-eye.x)*u-strip.x;
    float pitch=strip.x>200.?8.:4.;
    float broken=wet*(.8+.23*ripple.y);
    float shine=exp(-sq((fract(bay/pitch+.08*ripple.x)-.5)*3.1))*exp(-abs(reflected.y-strip.y)*.09);
    float mask=smoothstep(1.,1.35,u)*(1.-smoothstep(strip.z,strip.z+2.,abs(bay)));
    vec2 path=p.xz-(strip.xy+vec2(bay,0.));
    float roughness=clamp(.5+frost.x+.65*ripple.y,0.,1.);
    float fade=1.-smoothstep(19.,mix(64.,50.,roughness),length(path));
    fade*=1.-smoothstep(17.,24.,abs(path.y));
    col+=(strip.x>200.?sitePower.z:strip.x<0.?sitePower.y:sitePower.x)*vec3(.32,.202,.094)*(.16+.84*shine)*broken*mask*fade;
   }
  }
  // The single shelter lamp reflects in a broken line along the wet curb.
  if(abs(p.x-72.55)<16.&&abs(p.z-130.33)<22.){
   vec2 toLamp=p.xz-vec2(72.55,130.33);
   float stripe=exp(-sq((toLamp.x+.15*ripple.y)/.35)-sq(toLamp.y/8.));
   col+=specialPower.x*vec3(.36,.231,.112)*(.65*exp(-dot(toLamp,toLamp)*.41)+stripe*wet*(.38+grit*.48));
  }
  // Wet paving under the station canopy. Each reflected lamp follows
  // the sightline between the eye and the fixture as the cab pulls away.
  if(abs(p.x-305.)<46.&&abs(p.z-220.)<12.){
   vec2 toEye=cameraPosition.xz-p.xz;
   vec2 alongEye=toEye/max(.01,length(toEye));
   float seal=smoothstep(208.,211.,p.z)*(1.-smoothstep(226.,231.,p.z));
   seal*=1.-smoothstep(34.,46.,abs(p.x-305.));
   float stretch=0.;
   for(int i=0;i<4;i++){
    float lampX=i==0?280.:i==1?294.5:i==2?310.:319.;
    vec2 delta=p.xz-vec2(lampX,211.);
    float lateral=dot(delta,vec2(-alongEye.y,alongEye.x))+.36*ripple.y;
    float reach=dot(delta,alongEye);
    float streak=exp(-sq(lateral/(.24+.018*abs(reach)))-sq((reach-8.)/11.));
    float pool=exp(-sq((delta.x+1.65)/2.5)-sq((delta.y-1.93)/1.63));
    stretch+=(i==2?1.:.56)*(.44*pool+streak*(.18+.6*grit)*wet);
   }
   col+=sitePower.z*lights*seal*stretch*vec3(.46,.277,.117);
   vec2 shadow=p.xz-vec2(310.,212.57);
   col*=1.-.68*exp(-sq((shadow.x+.74*shadow.y)/.26)-sq(shadow.y/1.2));
  }
  if(abs(p.x+61.)<16.&&abs(p.z-136.)<7.){
   vec2 bay=p.xz-vec2(-54.,137.4);
   float apron=smoothstep(130.,132.,p.z)*(1.-smoothstep(10.,15.,abs(p.x+61.)));
   vec3 lotColor=vec3(.143,.155,.155)+vec3(.125,.143,.151)*pack;
   // Paint the stripes into the lot material so snow and lamplight cover them.
   for(int j=0;j<5;j++){
    float line=j==0?-71.:j==1?-67.:j==2?-63.:j==3?-58.5:-53.5;
    vec2 delta=p.xz-vec2(line,135.);
    float width=abs(dot(delta,vec2(.6,.8)));
    float stripe=(1.-smoothstep(.014,.055+fwidth(width),width))*(1.-smoothstep(2.85,2.95,length(delta)));
    lotColor+=vec3(.092,.091,.078)*stripe*(1.-smoothstep(.02,.56,pack));
   }
   col=mix(col,lotColor*(1.+.15*(grit-.5)+.055*frost.x),apron);
   col+=sitePower.w*apron*vec3(.38,.245,.117)*exp(-dot(bay,bay)*.069);
   for(int j=0;j<3;j++){
    vec2 dv=p.xz-vec2(-69.+float(j)*4.,135.);
    col*=1.-.82*exp(-sq(dot(dv,vec2(.8,-.6))/2.5)-sq(dot(dv,vec2(.6,.8))/1.1));
   }
  }
  ${town.runway?`
  // The chase moves or removes grid poles. Project the same live lamps
  // as the fog pass onto the ground, including the snow beyond the curb.
  // A wet glint runs toward the camera, disappearing on dry snow.
  if(st.x<80.){
   vec2 eye=cameraPosition.xz-p.xz;
   vec2 sight=eye/max(.01,length(eye));
   float shine=st.x>50.?0.:wet*(1.-curb);
   for(int i=0;i<24;i++){
    if(i>=streetCount)break;
    vec4 src=street[i];
    float h=src.y-p.y;
    if(src.w<=0.||h<3.3||h>11.||(redLamps&(1u<<uint(i)))!=0u)continue;
    vec2 offset=src.xz-p.xz-h*mastSlope[i];
    float d2=dot(offset,offset);
    if(d2>196.)continue;
    float radius=.18+.4*h;
    float beam=exp(-1.3*d2/sq(radius));
    float reach=-dot(offset,sight);
    float across=dot(offset,vec2(-sight.y,sight.x))+.28*ripple.y;
    float glint=smoothstep(-.8,1.,reach)*exp(-sq(across/(.38+.027*abs(reach)))-sq((reach-3.)/5.));
    col+=vec3(.108,.089,.064)*lights*src.w*(1.-smoothstep(10.,11.,h))*(beam+glint*shine*(.38+.65*grit));
   }
  }
  // Break the reflected tube into narrow streaks across wet tire ruts.
  if(neon[0].w>0.)for(int i=0;i<3;i++){
   vec2 dp=p.xz-neon[i].xz;
   vec2 axis=normalize(cameraPosition.xz-neon[i].xz+vec2(.001));
   float crossLight=dot(dp,vec2(-axis.y,axis.x))+.41*ripple.y+.16*frost.y;
   float pool=exp(-dot(dp,dp)*.053);
   float sheen=exp(-sq(crossLight/(.48+.42*grit))-sq((dot(dp,axis)-5.)/8.));
   col+=vec3(.56,.038,.019)*neon[i].w*(pool*(.16+.25*grit)+sheen*(.08+.72*wet));

  }`:''}
  col+=vec3(.43,.32,.19)*ignition*(1.-.50*driverEye)*lamp*(.67+curb*.58+grit*.09+.14*snow);
  col+=vec3(.14,.027,.008)*ignition*exp(-sq((abs(s)-.69)/.28)-sq((f+3.)/2.))*smoothstep(1.9,2.5,-f);
  if(st.x>80.){
   grit=crystal;
   vec3 eye=normalize(cameraPosition-p);
   vec2 swell=texture2D(asphalt,p.xz*vec2(.014,.053)+clock*vec2(.002,-.006)).rg-.5;
   vec2 chop=texture2D(asphalt,p.xz*vec2(.046,.21)-clock*vec2(.004,.019)).gb-.5;
   float wave=sin(p.z*4.+p.x*.54+clock*1.3+swell.x*4.);
   vec2 tilt=swell*.105+chop*.084+vec2(.008,.021)*wave;
   float foam=0.;
   if(wake.z>0.){
    vec2 offset=p.xz-wake.xy;
    float r=length(offset)+.064*wave;
    float crest=r-.68-2.55*wake.z;
    float decay=exp(-.83*wake.z);
    float rings=sin(crest*8.)*exp(-sq((crest+.7)/1.22));
    tilt+=offset/max(.1,length(offset))*rings*.23*decay;
    foam=decay*(.38+grit)*(exp(-sq(crest/.22))+.6*exp(-sq((crest+1.12)/.31))
        +.48*exp(-sq((r-1.25)/1.28))*(.25+.9*abs(chop.y)));
   }
   vec3 n=normalize(vec3(tilt.x,1.,tilt.y));
   vec3 ray=reflect(-eye,n);
   float fresnel=pow(1.-clamp(dot(eye,n),0.,1.),3.);
   vec3 sky=mix(vec3(.31,.365,.37),vec3(.117,.163,.19),smoothstep(.02,.76,ray.y));
   col=mix(vec3(.048,.077,.087),sky,.43+.51*fresnel);
   float reflectedWeight=riverWeight*(1.-smoothstep(90.,170.,length(cameraPosition-p)));
   float openWater=1.;
   if(reflectedWeight>0.){
    vec2 uv=.5+vec2(.5,-.5)*riverClip.xy/riverClip.z;
    // Alpha measures how far the reflected object rises above the river.
    // Keep masonry joined at the base and elongate lights farther out.
    vec4 anchor=texture2D(riverImage,uv);
    vec2 bend=vec2(dot(tilt,vec2(eye.z,-eye.x)),dot(tilt,eye.xz));
    bend*=vec2(.098,.27)*(.07+.93*anchor.a);
    vec3 reflection=texture2D(riverImage,uv+bend).rgb;
    reflection=mix(reflection,texture2D(riverImage,uv+.53*bend).rgb,.32);
    openWater=mix(1.,smoothstep(.045,.22,reflection.g),reflectedWeight);
    float skyLight=smoothstep(.12,.245,reflection.g);
    vec3 wet=reflection*vec3(.91,.98,1.)*(.44+.25*fresnel+.46*skyLight)+vec3(.009,.016,.019);
    col=mix(col,wet,.94*reflectedWeight);
   }
   col+=vec3(.079,.095,.097)*smoothstep(.016,.09,tilt.y)*(.4+grit)*(.22+.78*openWater);
   for(int i=0;i<24;i++){
    if(i>=streetCount)break;
    vec3 delta=normalize(street[i].xyz-p)-ray;
    float gleam=exp(-dot(delta.xz,delta.xz)*460.-sq(delta.y*6.));
    col+=vec3(.68,.42,.195)*street[i].w*gleam*lights*(.44+grit)*(.14+.86*openWater);
   }
   if(riverEntry!=0.){
    vec3 origin=(riverCab*vec4(p,1.)).xyz;
    vec3 bounce=mat3(riverCab)*ray;
    float body=reflectedBox(origin,bounce,vec3(0.,.58,0.),vec3(.96,.32,2.31));
    float roof=reflectedBox(origin,bounce,vec3(0.,1.15,-.3),vec3(.76,.28,1.01));
    col=mix(col,vec3(.042,.058,.06),.84*max(body,roof));
    for(int i=0;i<2;i++){
     float endSign=i==0?1.:-1.;
     vec3 toBulb=vec3(.7,.61,2.34*endSign)-vec3(abs(origin.x),origin.yz);
     vec3 reflected=vec3(bounce.x*sign(origin.x),bounce.yz);
     float glint=exp(-240.*sq(length(normalize(toBulb)-reflected)));
     col+=(i==0?vec3(1.,.61,.24):vec3(.69,.064,.02))*ignition*glint*step(2.3,origin.z*endSign);
    }
   }
   col+=vec3(.4,.48,.49)*foam;
   float silver=exp(-sq((p.x-194.+wave*3.)/42.));
   float far=smoothstep(165.,470.,length(p-cameraPosition));
   gl_FragColor=vec4(mist(p,col,0.)+vec3(.14,.142,.125)*far*silver*(.58+.42*grit),1.);return;
  }
  #ifdef NEON_ALLEY
  float frontage=serviceLane(p);
  if(frontage>0.){
   vec2 screen=.5+vec2(.5,-.5)*riverClip.xy/riverClip.z;
   col=mix(col,wetLane(p,screen,col,lamp,f,s),frontage);
  }
  #endif
  gl_FragColor=vec4(mist(p,col*(.935+.1*grit)*tireShadow(f,s)*driverShade(p),0.),1.);
 }`)));
 function breakaway(b,w,d,h,side,wall){
  const {x,y,z}=b,front=z+side*d/2;
  Object.assign(b,{front,w,h,side});
  shape(x,y+h/2-2,z-side*2.5,w,h+4,d-5,wall);
  for(const k of [-1,1])shape(x+k*(w*.5-1),y+h/2-2,front-side*2.5,2,h+4,5,wall);
  for(let j=3.6;j<h;j+=3.6)shape(x,y+j,front-side*2.7,w-4,.22,4.8,iron);
  for(let i=-2;i<=2;i++){
   const span=(w-4)/5,u=x+i*span;
   const rows=Math.ceil(h/4),rise=(h+1)/rows;
   for(let j=0;j<rows;j++)shape(u,y-1+rise*(j+.5),front-side*.21,span,rise,.42,wall,0,'cladding');
   shape(u,y+h*.5,front-side*.84,.26,h,.32,iron);
   shape(u,y-.12,front+side*.32,span*1.82,1,4.8,snow,0,'blownSnow')
  }
 }
 // Snow-capped blocks with recessed dark shop bays. Leave Grant's sightline
 // open to the river and place taller setbacks near the business district.
 function block(x,z,w,d,h,industrial=false,draw=shape){
  // Keep consuming the same seeded window draws in the reserved forecourt.
  const reserved=z===526&&x>261&&x<339;
  const place=reserved?()=>{}:draw;
  // Reserve both the ballast bed and the space swept by coaches.
  if(riverfront.lines.some(line=>line.path.some(([u,v])=>Math.abs(x-u)<w/2+4&&Math.abs(z-v)<d/2+3.4)))return;
  if(x< -400&&!clear(x,z,Math.hypot(w,d)/2+11))return;
  const y=ground(z),wall=[0x1a2021,0x202426,0x262323,0x191e20][Math.floor(rand()*4)];
  if(!reserved){
   town.solids.add('wall',x,z,w,d);
   town.solids.feed=town.events.feed(x,z);
   town.solids.owner=town.events.target(x,z,y)
   town.solids.feed.block=town.solids.owner
  }
  if(!reserved&&Math.hypot(x-302,z-520)<435){
   // Leave a real recess behind the breakaway street wall.
   breakaway(town.solids.owner,w,d,h,z>550?-1:1,wall)
  }else place(x,y+h/2-2,z,w,h+4,d,wall);
  place(x,y+h,z,w+.6,.36,d+.6,iron);
  place(x,y+h+.22,z,w+.44,.1,d+.44,snow);
  if(h>20)place(x-2,y+h+1.5,z,w*.57,3,d*.6,wall);
  for(const side of [-1,1]){
   const front=z+side*(d/2+.06);
   place(x,y+3.6,front,w+.4,.25,1.3,iron);
   for(let k=-w/2+2;k<w/2;k+=3.8){
    // Preserve the random sequence even if the last bay is too narrow.
    const pane=rand()<(industrial?.08:.22)?lit(10+rand()*17):0x101719;
    if(k<w/2-.8)place(x+Math.min(k,w/2-1.59),y+1.76,front,3,2.7,.12,pane,0,'window');
    for(let j=5;j<h-1;j+=3.6)if(rand()<.27){
     place(x+Math.min(k,w/2-.65),y+j,front,1.12,1.74,.11,lit(4+rand()*13),0,'window');
     const sparkle=rand();
     if(!reserved){
      (town.solids.pointFeeds??=new Map()).set(dots.length/4,town.solids.feed);
      dots.push(x+Math.min(k,w/2-.65),y+j,front+side*.15,sparkle)
     }
    }
   }
   for(let k=-d/2+2;k<d/2;k+=4)for(let j=2;j<h-1;j+=3.6)if(rand()<.27)
    place(x+side*(w/2+.05),y+j,z+Math.min(k,d/2-.75),.14,1.52,1.32,lit(5+rand()*12),0,'window')
  }
  town.solids.owner=town.solids.feed=null
 }
 for(const [top,bottom] of [[120,220],[410,550]]){
  for(let left=-400;left<400;left+=200)for(let i=0;i<6;i++)for(const side of [-1,1]){
   const x=left+29+i*28.4,z=side===1?top+24:bottom-24;
   if(Object.values(places).some(p=>Math.abs(x-p.x)<36&&Math.abs(z-p.z)<30))continue;
   if(top===120&&side<0&&x>0)continue;
   if(top===410&&side===1&&Math.abs(x-70)<53)continue;
   const h=6+rand()*7+(Math.abs(x)<178&&Math.abs(z)<95?rand()*19:0);
   block(x,z,22+rand()*6,20+rand()*5,h,top===410)
  }
 }
 downtown({glaze,room,shape,beam,lit,emit,dots,lamps,T,iron,snow,rand});
 wharfWorks({shape,beam,lit,lamps,T,iron,snow,dots});
 // Beyond the last cross streets, keep the residential edge and foundries
 // physically in the world rather than painting a skyline on the camera.
 for(let x=-930;x<980;x+=46){
  for(const z of [608,698,814])block(x,z+rand()*19,30+rand()*13,34,12+rand()*27,true);
  if(clear(x,-226,34))block(x,-226,22,17,7+rand()*8)
 }
 for(const x of [-518,-462,461,524,595])for(let z=-152;z<580;z+=46){
  if(x< -400&&z>25&&z<400||z>135&&z<400||z>445&&z<514||!clear(x,z,35))continue;
  block(x,z,32,30,8+rand()*19)
 }
 for(let i=0;i<690;i++){
  const x=rand()*1680-840,z=-182-rand()*560;
  if(!clear(x,z,34)||Math.abs(x-210)<47||Object.values(places).some(p=>Math.hypot(x-p.x,z-p.z)<32))continue;
  const h=4+rand()*9;
  // Keep a clear strip across the snowy playing field below Crest.
  if(Math.abs(x+75)<11&&z> -345&&z< -170){
   if(i%5===0)rand();
   continue
  }
  if(i%5===0)branch(x,ground(z)-.45,z,h*.46,.34,rand()*.34-.17,4);
  else if(town.runway&&Math.abs(x+75)<42&&z> -375&&z< -170)parkSpruce(T,shape,x,ground(z),z,h,48);
  else shape(x,ground(z)+h*.45,z,h*.45,h,h*.45,0x11191a,0,'fir')
 }
 for(const x of [-315,-248,121,238,305,545]){
  const z=x<0?478:520;
  const center=x===305?510.5:z,depth=x===305?21:40;
  town.solids.add('wall',x,center,55,depth);
  if(x===305){
   town.solids.owner=town.events.glazing=town.events.target(x,center,0,true);
   breakaway(town.solids.owner,55,depth,21,1,brick);
   town.solids.owner=null
  }else shape(x,10,center,55,22,depth,brick);
  for(let i=0;i<3;i++){
   const u=x-16+i*13,h=44+rand()*26;
   shape(u,h/2,z,4.2,h,4.2,iron,0,'stack');
   shape(u,h-2,z,3.76,.57,3.76,brick,0,'tank');
   for(const j of [.55,.78,.91]){
    const ring=4.2*(1-.19*j)+.16;
    shape(u,h*j,z,ring,.49,ring,0x35312b,0,'tank')
   }
   stacks.push([u,h,z,4.2,x]);
   if(x===305)town.events.towers.push([u,h+1,z]);
   if(i===1&&x!==-248&&x!==238){
    shape(u,h+.38,z,.18,.76,.18,iron,0,'tank');
    beacons.push(u,h+.94,z)
   }
  }
 }
 for(const x of [-154,25,155,365]){
  for(const side of [-1,1])for(const f of [-1,1])shape(x+side*4,16,507+f*4,.6,32,.6,iron);
  shape(x,34,507,11,10,11,iron,0,'tank');
  shape(x,40,507,15,4,15,iron,0,'fir')
 }
 // South bank gantries, furnace sheds and chimney caps share the city datum.
 for(const x of [93,162,272,336]){
  for(const k of [-1,1]){
   shape(x+k*9,5.45,388,.72,17.1,.74,iron);
   beam([x+k*9,7,388],[x+k*4,14,388],.37)
  }
  shape(x,14,388,21,1.21,1.36,iron);
  shape(x-5,15.7,388,5,2.41,2.22,brick);
  shape(x-5,15.86,386.85,3.6,.71,.11,lit(19));
  for(let j=-9;j<=9;j+=3)dots.push(x+j,13.4,387,-.18)
 }
 for(const x of [121,238,305]){
  town.solids.feed=town.events.feed(x,520);
  for(let i=-23;i<=23;i+=4){
   for(const y of [4,9,14,19])if(Math.cos(x+y*i)>.05){
    shape(x+i,y,499.91,2.46,1.36,.12,lit(10+(i+23)*.26),0,'window');
    (town.solids.pointFeeds??=new Map()).set(dots.length/4,town.solids.feed);
    dots.push(x+i,y,499.74,.27)
   }
   shape(x+i,21.97,x===305?511:521,3.81,2.3,x===305?19:37,0x22292a)
  }

 }
 town.solids.feed=town.events.feed(305,520);
 buildAnnex({shape,beam,lit,person,pendant,T,scene});
 town.solids.feed=null;
 // Parallel parking with snow caps and tire contact on the carriageway.
 function parked(x,z,angle=0){
  const len=rand()>.32?4.95:5.26;
  const variant=Math.abs(Math.round(x*23+z*17))%6;
  const paint=rand()>.6?0x182022:[0x20191a,0x141e1d,0x171a21,0x272321,0x222928,0x15181b][variant];
  // Reserve the rest of the station approach after drawing the random
  // paint and length, keeping parked traffic elsewhere reproducible.
  if(x>225&&x<355&&Math.abs(z-220)<11)return;
  if(x>292&&x<313&&Math.abs(z-542)<2)return;
  town.solids.owner=town.solids.add('car',x,z,len,1.99,angle);
  const facing=angle+(Math.cos(x+z)<0?pi:0);
  streetCoach(shape,x,z,facing,len,variant,paint);
  // The parked cars look into the approaching cab. Keep the two beams on
  // their actual headlamp centres, out of the lane and behind the bumper.
  const run=town.runway,t=run?.locate(x,z);
  if(t!=null){
   const r=run.roads.find(r=>t>=r.start&&t<=r.end);
   const u=Math.cos(facing),v=-Math.sin(facing);
   if(r&&!r.alley&&r.dx*u+r.dz*v<-.95&&t>r.start+12&&t<r.end-12){
    for(const side of [-1,1]){
     const p=[x+u*len*.513-v*side*.632,.586,z+v*len*.513+u*side*.632];
     run.fixtures.push({p,size:1.68,phase:side*.71})
    }
   }
  }
  town.solids.owner=null
 }
 for(const {x,z,angle} of parking)parked(x,z,angle);
 // Steel conveyor carried above River Road and over the mill gate.
 for(let z=387;z<=506;z+=17){
  shape(-334,11,z,4.7,1.85,17,iron);
  if(Math.abs(z-410)<12)continue;
  for(const side of [-1,1]){
   const u=-334+side*1.92;
   shape(u,5,z,.41,10.4,.41,iron);
   beam([u,1,z],[-334-side*1.92,10,z],.2)
  }
 }
 // Follow the surveyed bank on dry land. Terminate complete bays on
 // either side of each bridge so no crossbar cuts across a ramp.
 let previous=null;
 for(const [x,edge] of south){
  if(Math.abs(x)>400||riverfront.spans.some(([u])=>Math.abs(x-u)<12)){
   previous=null;continue
  }
  const z=edge+1.6;
  shape(x,.62,z,.13,1.54,.13,iron);
  if(previous)for(const h of [.61,1.26])beam([previous.x,h,previous.z],[x,h,z],.088);
  previous={x,z}
 }
 // Split-level houses along the ridge, including dark homes between
 // holiday parties. Ground each foundation on the same grade as the street.
 for(const r of roads){
  if(r.name==='Oak Ter'||Math.min(r.a.z,r.b.z)>-270)continue;
  const dx=(r.b.x-r.a.x)/r.len,dz=(r.b.z-r.a.z)/r.len,angle=-Math.atan2(dz,dx);
  let opposite;
  for(let t=25;t<r.len-24;t+=34)for(const side of [-1,1]){
   const x=r.a.x+dx*t-dz*side*23,z=r.a.z+dz*t+dx*side*23;
   if(!clear(x,z,20)||Math.abs(x-210)<50||Object.values(places).some(p=>Math.hypot(x-p.x,z-p.z)<36))continue;
   const y=ground(z),h=3.7+rand()*1.4;
   town.solids.feed=town.events.feed(x,z);
   town.solids.add('wall',x,z,17,10,angle);
   shape(x,y+h/2-2,z,17,h+4,10,brick,angle);
   shape(x,y+h,z,19,.39,12,iron,angle);
   shape(x,y+h+.23,z,18.96,.11,11.91,snow,angle);
   const u=x+dz*side*5.12,v=z-dx*side*5.12,on=rand()<.61;
   // Split the clerestory ribbon with a stone pier and deep eaves.
   for(let j=-3;j<=3;j++)shape(u+dx*j*1.73,y+h-1.54,v+dz*j*1.73,1.63,2.12,.13,on?lit(j===-3?6:15):iron,angle,'window');
   const bay=(along,out,t,w,b,d,col)=>shape(u+dx*along+dz*side*out,y+t,v+dz*along-dx*side*out,w,b,d,col,angle);
   bay(-4.28,.24,h*.45,1.04,h+1.6,.57,0x312c28);
   for(let j=0;j<7;j++)bay(-4.28,.535,h-.4*j,1.08,.039,.054,0x514b41);
   bay(1.21,.32,h-2.67,9.41,.136,.72,iron);
   bay(6.99,.22,h-1.89,1.12,2.94,.3,0x452c21);
   bay(6.99,.93,h-.29,3.84,.18,2.97,iron);
   if(town.runway){
    const run=town.runway,style=Math.abs(Math.round(x*7+z*3))%7;
    const hook=(along,out=6.17,drop=0)=>[x+dx*along+dz*side*out,y+h-drop,z+dz*along-dx*side*out];
    // One neighbour has strung a line to the opposite roof. Both ends
    // follow the grade of the actual houses, even across the steep bank.
    if(side<0)opposite={t,corner:hook(9.37)};
    else if(opposite?.t===t&&x>0&&x<30&&z> -380&&z< -310){
     const wire=run.hang(opposite.corner,hook(9.37),.94,1.04);
     if(wire)wire.ember=true
    }
    if(style<5){
     const center=style%2?1.1:-2.5;
     run.hang(hook(-9.37),hook(center),.34+.09*style,.58+.06*style,style===1);
     if(style!==2)run.hang(hook(center),hook(9.37),.67-.071*style,.69,style===1);
     if(style===3||style===0)run.hang(hook(-9.5),hook(-9.5,-5.92),.72,.78,true)
    }
    if(style>=4)run.hang(hook(5.1,7.59,.31),hook(8.86,7.59,.31),.24,.37,style===6)
   }
   if(on)bay(6.43,.48,h-1.24,.18,.36,.16,lit(48));
   if(on)emit(u,y+h-1.54,v,dz*side,-dx*side,12,2.12,7);
   town.solids.feed=null;
   shape(x-5*dx,y+h,z-5*dz,1.46,3.21,1.44,0x352828,angle)
  }
 }
 buildInterstate({T,U,scene,shape,shader,beam,iron,snow,lit});
 const express=buildRail({pendant,streetLamp,T,shape,beam,iron,lit,lamps,dots,clear});
 // The parcels hall steps down to the west. Its platform roof and the
 // receding line of lamps share the datum of the station entrance.
 for(const [x,w,h] of [[263,24,9.8],[240,22,7.9],[220,18,6.3]]){
  town.solids.add('wall',x,200,w,16);
  shape(x,h/2,200,w,h,16,brick);
  shape(x,h,200,w,.21,16.2,iron);
  shape(x,4.35,209.85,w,.63,3.7,iron);
  if(town.runway&&x!==240){
   for(let i=0;i<3;i++){
    const u=x-w/2+i*w/3;
    town.runway.hang([u,4.4,211.79],[u+w/3,4.4,211.79],.57,.62,x===220)
   }
  }
 }
 // Twin flues and a small water tower rise clear of the west wing.
 shape(221,6.72,195,23,13.44,10,brick);
 town.solids.add('wall',221,195,23,10);
 for(const [u,h] of [[212,19.56],[217,21.38]]){
  shape(u,h/2,198,.91,h,.91,iron,0,'stack');
  shape(u,h,198,.83,.15,.83,iron,0,'tank')
 }
 stacks.push([217,21.38,198,.91]);
 for(const k of [-1,1])for(const j of [-1,1]){
  beam([222+k*1.54,13.44,196+j],[222+k*.96,15.48,196+j],.113);
  beam([222-k*1.54,13.44,196+j],[222+k*.96,15.48,196+j],.061)
 }
 shape(222,16.47,196,2.41,2.15,2.41,iron,0,'tank');
 shape(222,17.99,196,2.9,.92,2.9,iron,0,'fir');
 // Boiler houses, stacks and a rooftop tank break the far edges of the
 // station, diner and viaduct views. All sit between the rail reservations.
 for(const [x,z,w,h] of [[-135,190,44,16],[-276,190,57,22]]){
  shape(x,h/2,z,w,h,12,0x212426);
  town.solids.add('wall',x,z,w,12);
  shape(x,h,z,w+.56,.52,12.57,iron);
  const chimneys=[12,16,10];
  for(const [i,rise] of chimneys.entries()){
   const u=x-w*.36+i*4.4,top=h+rise;
   shape(u,h+rise/2,z,1.82,rise,1.82,0x282524,0,'stack');
   shape(u,top-.49,z,1.65,.32,1.65,iron,0,'tank');
   if(i===1)stacks.push([u,top,z,1.82])
  }
  const tx=x+w*.29;
  for(const a of [-2,2])for(const b of [-2,2])
   shape(tx+a,h+2,z+b,.25,4,.25,iron);
  shape(tx,h+6.34,z,5.65,4.86,5.65,iron,0,'tank');
  shape(tx,h+9.57,z,7.2,1.76,7.2,iron,0,'fir')
 }
 // Stepped boiler house beyond the curve. Keep the tank silhouetted against
 // open sky and leave the east end of the viaduct visible below the stacks.
 for(const [x,w,h] of [[16,17,28],[29,9,25.7],[36,5,24]]){
  town.solids.add('wall',x,205,w,5);
  shape(x,h/2,205,w,h,5,brick);
  shape(x,h,205,w+.13,.31,5.28,iron);
  for(let i=-1;i<=1;i++)shape(x+i*w*.31,h/2,202.41,.34,h,.38,0x202323)
 }
 for(const [x,h] of [[10,5.4],[13.4,8.3],[17.6,7.5]]){
  shape(x,28+h/2,205,1.2,h,1.2,iron,0,'stack');
  shape(x,28+h,205,1.065,.16,1.065,iron,0,'tank');
  if(x===13.4)stacks.push([x,28+h,205,1.2])
 }
 for(const k of [-1,1])for(const j of [-1,1]){
  beam([23+k*1.64,25.7,205+j*1.18],[23+k*.99,29.45,205+j],.15);
  beam([23-k*1.42,25.7,205+j*1.18],[23+k*.95,29.25,205+j],.067)
 }
 shape(23,30.69,205,2.64,2.65,2.64,iron,0,'tank');
 shape(23,32.42,205,3.41,.84,3.41,iron,0,'fir');
 if(town.runway)buildRunwaySet({T,shape,beam,lamps,ground,lit,branch},town.runway);
 if(typeof winterSpans==='function')town.spans=winterSpans({beam,shape,lit,dots});
 // Christmas spans along Main. Drooping wires, pin lights and a star at centre.
 const spans=[];
 for(let x=-355;x<400;x+=50){
  if(Math.abs(x-Math.round(x/200)*200)<12)continue;
  spans.push(x);
  for(let j=-10;j<=10;j++){
   const z=j*1.05,y=6.3+.016*z*z;
   if(j<10)beam([x,y,z],[x,6.3+.016*(z+1.05)**2,z+1.05],.035);
   shape(x,y-.13,z,.115,.115,.115,lit(74),0,'head');dots.push(x,y-.18,z,-.25)
  }
  shape(x,6.6,0,.1,1.58,.085,lit(76));shape(x,6.6,0,.1,.088,1.12,lit(76))
 }
 // Eight-point wire stars and a pair of bundled-up shoppers.
 for(const x of spans)for(const k of [-1,1])
  beam([x,6.21,-k*.39],[x,6.99,k*.39],.055,lit(72));
 // Hanging signal on Main and a short string of bulbs over Market.
 for(const x of [-53,47]){
  beam([x,7.5,-11],[x,6.65,-3],.041);beam([x,6.65,-3],[x,7.5,11],.041);
  shape(x,5.98,-3,.42,1.39,.57,iron);
  for(const s of [-1,1])for(let j=0;j<3;j++)
   shape(x+s*.241,6.4-j*.42,-3,.104,.37,.37,j?0x252221:0xff3924,0,'head')
 }
 // Sagging wire and a separate short loop of holiday bulbs.
 const wire=t=>[51+36*t,6.02+7.1*(t-.5)**2,130];
 for(let i=0;i<36;i++)beam(wire(i/36),wire((i+1)/36),.024);
 shape(51,5.97,130,.062,3.69,.062,iron);
 const loop=t=>[68.2+t*2.95,5.56+.42*t*t,130];
 for(let i=0;i<8;i++){
  const t=i/3.5-1;
  if(i)beam(loop(t-1/3.5),loop(t),.014);
  shape(...loop(t),.105,.11,.105,lit(52),0,'redBulb');
  if(!i||i===7)beam(loop(t),wire((loop(t)[0]-51)/36),.016)
 }
 // Recess dispatch from Market, leaving room for a diagonal rank.
 streetLamp(-51.4,0,137.4,-54,6.18,137.4,89);
 dots.push(-54,6.17,137.4,-.13);
 // Street clocks share one material and the dashboard's shift time.
 const dial=shader(`
    varying vec2 face;varying vec3 p;
    void main(){
     face=uv*2.-1.;p=(modelMatrix*vec4(position,1.)).xyz;
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    uniform float worldMinutes;
    varying vec2 face;varying vec3 p;
    void main(){
     float r=length(face);
     if(r>1.||1./gl_FragCoord.w<cutaway)discard;
     float a=atan(face.x,face.y);
     float tick=abs(sin(6.*a));
     float mark=step(.68,r)*step(r,.88)*(1.-smoothstep(.105,.19,tick));
     vec2 angle=worldMinutes*6.28318530718/vec2(60.,720.);
     vec2 m=vec2(sin(angle.x),cos(angle.x)),hour=vec2(sin(angle.y),cos(angle.y));
     float minute=length(face-m*clamp(dot(face,m),0.,.80));
     float hand=min(minute,length(face-hour*clamp(dot(face,hour),0.,.68)));
     float ink=max(mark,1.-smoothstep(.049,.071,hand));
     ink=max(ink,1.-smoothstep(.10,.12,r));
     float glow=(1.-ink)*(1.-smoothstep(.90,.93,r))*(1.-.58*r*r);
     gl_FragColor=vec4(mist(p,vec3(.13,.114,.083),.58*glow),1.);
    }`,{side:T.FrontSide});
 const clockPlane=new T.PlaneGeometry(2,2);
 // All addresses in the guide have a unique facade. Local positive v
 // points from the front window back into the property.
 for(const p of Object.values(places)){
  const {x,z,name,side}=p,y=ground(z),facade=z-side*7+(name==='Cab Stand'?10:0);
  const circuit=town.solids.feed=town.events.address(name,x,facade);
  const diner=name==='Star Diner',station=name==='Union Station',palace=name==='Palace Theatre';
  const gate=name==='Bellhaven Mill'||name==='Freight Yard';
  const w=diner?25:name==='Cab Stand'?16:29;
  const h=name==='Hale’s'?16:diner?4:palace?13:name==='Belmont Hotel'?32:name==='Memorial Hospital'?23:name==='Laurel House'?4:9;
  const box=(u,v,t,width,height,depth,color,type)=>shape(x+u,y+t,facade+side*v,width,height,depth,color,0,type);
  const shop=name==='Hale’s',dispatch=name==='Cab Stand';
  function wallClock(u,t,r,v=0){
   const depth=.18*r;
   box(u,v-depth/2,t,2.32*r,2.32*r,depth,iron,'tire');
   const face=new T.Mesh(clockPlane,dial);
   face.name=name+' clock';
   face.scale.set(r,r,1);
   face.position.set(x+u,y+t,facade+side*(v-depth-.024));
   face.rotation.y=side>0?pi:0;
   scene.add(face)
  }
  if(dispatch)wallClock(0,6.43,.72);
  if(gate){
   // Span the projecting piers so the dial reads along River Road.
   box(-2,8.48,8.24,4.38,.42,1.04,iron);
   wallClock(-2,8.24,.84,7.96)
  }
  if(station){
   // Stepped stone headhouse, clock and three recessed waiting-room arches.
   const stone=0x181c1c;
   for(const [u,width,top] of [[-28.5,13,12.2],[-18,8,13.7],[4,36,14.6]]){
    box(u,8,top/2-.12,width,top+.24,16,stone);
    box(u,8,top,width+.08,.2,16.2,0x272b2b);
    town.solids.add('wall',x+u,facade-8,width,16)
   }
   // Backlit glass fades up into the vault. Vertical bars terminate
   // at the semicircular head, with one low horizontal transom.
   const glass=shader(`
    varying vec2 st;varying vec3 p;
    void main(){
     st=uv;p=(modelMatrix*vec4(position,1.)).xyz;
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    varying vec2 st;varying vec3 p;
    void main(){
     if(1./gl_FragCoord.w<cutaway)discard;
     vec2 q=vec2(st.x*2.-1.,st.y);
     float r=length(vec2(q.x,max(0.,q.y-.52)/.48));
     if(r>1.)discard;
     float d=abs(fract(st.x*5.+.5)-.5);
     float bar=1.-smoothstep(.039,.039+fwidth(st.x)*5.,d);
     bar=max(bar,1.-smoothstep(.01,.01+fwidth(st.y),abs(st.y-.29)));
     float pool=exp(-1.55*q.x*q.x-6.1*sq(q.y-.12));
     float edge=1.-smoothstep(.88,1.,r);
     float heat=(.06+.56*pool)*(.74+.26*edge)*(1.-.92*bar);
     vec3 col=vec3(.098,.102,.098)+sitePower.z*interior*vec3(.85,.48,.18)*heat;
     gl_FragColor=vec4(fogged(p,col,0.),1.);
    }`);
   const pane=new T.PlaneGeometry(1,1);
   for(const [u,width,top] of [[-10.1,5.86,9.91],[-1.4,5.42,9.04],[6.3,4.87,9.88]]){
    const mesh=new T.Mesh(pane,glass);
    mesh.scale.set(width,top-4,1);mesh.position.set(x+u,y+2+top/2,facade+.08);scene.add(mesh);
    const spring=4+.52*(top-4);
    const arch=t=>[x+u+(width/2+.15)*Math.cos(t),y+spring+(.48*(top-4)+.15)*Math.sin(t),facade+.12];
    for(let j=0;j<28;j++)beam(arch(j*pi/28),arch((j+1)*pi/28),.32,iron);
    for(const k of [-1,1])box(u+k*(width/2+.15),-.12,(spring+4)/2,.32,spring-4,.34,iron)
   }
   // Center the clock above the middle arch, parallel to the stonework.
   wallClock(-1.4,10.52,.92);
   // Continuous marquee and steel soffit over the portico.
   box(-6.5,-1.85,4.35,57,.63,3.7,iron);
   box(-6.5,-3.7,4.02,57,.055,.072,0x393533);
   if(town.runway){
    // Short runs of red glass on the portico above the pickup bay.
    const hook=u=>[x+u,y+4.39,facade-side*3.84];
    for(const [a,b] of [[-13,-6],[-6,1],[1,8]]){
     const feed=town.runway.hang(hook(a),hook(b),.55,.47,false,true);
     if(feed)feed.portico=true
    }
   }
   for(let u=-34;u<22;u+=2)box(u,-1.78,3.98,.105,.12,3.53,iron);
   for(const u of [-31,-21,-13,-6,1,8,15,21]){
    box(u,-.86,1.99,.77,4,1.18,stone);
    box(u,-.86,3.78,1.04,.38,1.39,iron);
    town.solids.add('post',x+u,facade+.86,.77,1.18)
   }
   for(const u of [-26,-17,-9.5,-2.5,4.5,11.5,18]){
    box(u,-.16,1.67,4.66,3.36,.24,iron);
    for(let j=-2;j<=2;j++){
     box(u+j*.886,-.31,1.6,.805,3.13,.083,lit(6+(j+2)%3*2),'window');
     box(u+j*.886,-.39,2.58,.89,.07,.1,iron)
    }
   }
   for(const u of [-30,-15.5,0,9]){
    box(u,-3,3.89,.77,.15,.77,iron,'tank');
    box(u,-3,3.79,.625,.055,.625,lit(96),'tank');
    lamps.push(Object.assign(new T.Vector3(x+u,y+3.76,facade+3),{feed:circuit}))
   }
   // Windrows between the ploughed curb and the columns. Leave a gap
   // at the boarding point and keep these out of the driving lanes.
   for(let j=-82;j<51;j++){
    const u=j*.42;
    if(u>-.95&&u<1.26)continue;
    const lump=.13+.04*Math.sin(j*3.2)+.032*Math.sin(j*.71);
    box(u,-4.39+.13*Math.sin(j*.87),.049,.91,lump*1.65,.49,snow,'head')
   }
   person(x-20.5,y,facade+4.04,1.5,112,false,-.36);
   person(x-21.28,y,facade+4.01,1.57,113,false,.48);
   principal('Traveler',x,y,facade+4.57,1.82,-.61,[x,y+3.76,facade+3])
  }else if(gate){
   town.solids.add('wall',x,facade+side*17,w+9,16);
   box(0,17,7,w+9,14,16,brick);
   for(let j=-16;j<=16;j+=4){
    box(j,8.46,6.92,.49,14.34,.91,0x312e2b);
    box(j,8.11,13.92,.81,.35,1.14,iron)
   }
   for(const j of [-11,-3,5]){
    box(j,8.78,2.57,5.1,5.2,.21,iron);
    for(let n=0;n<8;n++)box(j,8.61,.28+n*.61,5.04,.054,.12,0x353330);
    box(j,7.9,5.47,6.24,.26,2.37,iron)
   }
   for(const j of [-12,-4,4]){
    box(j,16,21,2.75,22,2.75,0x242324,'stack');
    box(j,16,31.1,2.46,.38,2.46,iron,'tank');
    stacks.push([x+j,y+32,facade+16*side,2.75,x])
   }
   box(0,8.47,14.12,w+9,.42,.85,0x454946);
   for(let j=-17;j<=17;j+=2)box(j,8.8,10,1.34,2,.14,rand()<.25?lit(12):iron,'window');
   for(let i=-58;i<31;i++)box(i*.28,0,1.68,.084,3.4,.1,iron);
   for(const j of [.38,3.2])box(-4,0,j,25,.12,.14,iron);
   for(const j of [-16,-8,0,8])box(j,0,1.92,.5,3.86,.5,brick);
   town.solids.add('wall',x+11,facade+side,6,5);
   // Recess the watchman into the booth, behind the sill and mullions.
   box(11,1.6,1.85,6,3.78,3.8,brick);
   for(const u of [8.3,13.7])box(u,-.9,1.85,.6,3.78,1.2,brick);
   box(11,-.9,.57,4.8,1.22,1.2,brick);
   box(11,-.9,3.32,4.8,.84,1.2,brick);
   box(11,-1.53,1.17,4.9,.09,.34,iron);
   box(11,1,3.83,7,.25,6,iron);
   box(11,-.37,2.06,4.78,1.72,.11,lit(32),'window');
   for(const j of [10,12])box(j,-1.67,2,.09,2,.13,iron);
   if(company&&name==='Freight Yard')company.place('watchman','signal',x+11.36,y+.25,facade-side*.94,2.87,1.91);
   else person(x+11.36,y+.25,facade-side*.94,1.91,112,true,2.87);
   emit(x+11,y+2.06,facade-1.7,0,-1,4.78,1.72,3);
   for(let i=-8;i<=8;i++)box(i*.76,-.14,4.09,.08,.09,.12,lit(60))
  }else{
  // Recess the shop floor so figures pass behind the mullions as the cab moves.
  if(diner){
   // The kitchen is set back behind the curved ends of the dining room.
   town.solids.add('wall',x,facade+8,18.5,16);
   box(0,9.25,1.87,18.5,4.21,13.5,brick);
   box(0,9.25,4,18.77,.36,13.64,iron)
  }else{
   town.solids.add('wall',x,facade+side*8,w,16);
   box(0,9.25,h/2-2.2,w,h+4,13.5,brick);
   box(0,1.25,1.64+h/2,w,h-3.28,2.5,brick);
   box(0,1.1,.07,w,.58,2.82,brick);
   for(const k of [-1,1])box(k*(w/2-.1),1.2,1.85,.2,3.1,2.6,brick)
   box(0,8,h,w+1,.44,17,iron);box(0,8,h+.26,w+.86,.1,16.93,snow);
   if(dispatch)dispatchInterior({T,scene,shader,shape,room,lit,person,x,y,facade});
   const center=facade+side;
   glaze(x,y+1.82,facade-side*.21,w-.36,2.92,side>0?pi:0,
    [x,y+1.82,center,w/2,1.49,1.28,x+(dispatch||shop?5:0),y+(dispatch?1.66:2.9),center,shop?.80:.74],dispatch?0:shop?2.09:3.33);
  }
  const projection=shop?1.65:3.8,offset=shop?-.77:-1.2;
  if(!diner){
   box(0,offset,3.65,w+1,shop?.29:.37,projection,iron,'ledge');
   box(0,offset,shop?3.814:3.85,w+.95,shop?.036:.065,projection-.04,0x2e3638,'ledge');
   for(const t of [3.57,3.71])box(0,offset,t,w+1.05,.037,projection+.05,0x514e46,'moulding')
  }
  for(let i=-w/2+2;i<=w/2-1.9;i+=4){
   const backdrop=lit(diner?10+rand()*4:(shop?15:13)+rand()*7);
   if(!dispatch&&!diner)box(i,2.38,1.85,Math.min(3.86,w-2*Math.abs(i)-.45),2.83,.14,room(backdrop));
   if(shop){
    box(i,1.28,3.23,.38,.036,.38,room(lit(41)),'tank');
    box(i,.26,.43,3.92,.19,.72,0x211e1b)
   }
   if(!diner&&(shop||i%3)){
    const v=shop?-1.09:-2.33,t=shop?3.50:3.46;
    box(i,v,t,.46,.032,.46,0x423832,'tank');
    box(i,v,t-.019,.376,.017,.376,lit(57),'tank')
   }
   if(rand()<.6){
    const stature=1.53+rand()*.25;
    if(!shop&&!diner&&!dispatch&&Math.abs(i-4.48)>1.5){
     // Waiting-room chair and side table, visible behind the transom.
     const seat=.36+.41*stature/1.78;
     box(i,1.22,seat,.78,.16,.74,room(0x51362c));
     box(i+.32,1.22,seat+.32,.16,.76,.74,room(0x493128));
     for(const leg of [-.28,.28])for(const v of [.96,1.48])
      box(i+leg,v,(seat+.28)/2,.055,seat-.44,.055,room(iron));
     box(i-1,1.22,.88,.66,.08,.58,room(0x472f22));
     box(i-1,1.22,.61,.12,.5,.12,room(iron));
     box(i-1,1.22,1.19,.036,.55,.036,room(iron));
     box(i-1,1.22,1.48,.42,.24,.42,room(lit(42)),'tank');
     if(i===-4.5)person(x+i,y+.36,facade+side*1.22,stature,Math.round(i+w),true,-1.46,false,'read')
    }
   }
   for(let j=shop?8:6;j<h-1;j+=3.7)box(i,-.1,j,1.64,2,.12,rand()<.5?lit(18):iron,'window')
  }
  emit(x,y+1.86,facade-side*.3,0,-side,w,2.85,Math.round(w/4));
  if(!diner)for(let i=-w/2;i<=w/2;i+=shop?w/8:4)box(i,shop?-.25:-.33,1.81,shop?.062:.096,3.62,shop?.086:.15,iron);
  if(shop){
   box(0,-.25,.437,w,.06,.13,iron);
   box(0,-.25,3.25,w,.082,.13,iron)
  }
  if(diner){
   // The roof, window belt and skirt share the same two centres.
   const a=9.25,r=3.26,cz=2.95;
   box(0,cz,3.85,1,1.04,1,iron,'dinerRoof');
   box(0,cz,4.38,1,.042,1,0x3b4140,'dinerRoof');
   for(const t of [3.56,3.71])box(0,cz,t,1,.069,1,0x514e46,'roofRail');
   box(0,cz,.526,1,1.052,1,iron,'dinerSill');
   for(const t of [1.03,1.16])box(0,cz,t,1,.068,1,0x534c43,'sillRail');
   const roomBox=[x,y+2.22,facade+cz,a+r,1.17,r,x,y+2.9,facade+.66,.41];
   glaze(x,y+2.22,facade+cz-r,2*a,2.24,pi,roomBox,-r);
   for(const u of [-6,-2,2,6])box(u,cz-r,2.22,.095,2.24,.116,iron);
   const step=pi/24,chord=2*r*Math.sin(step/2);
   for(const k of [-1,1]){
    const arc=(angle,radius)=>[x+k*(a+radius*Math.sin(angle)),facade+cz-radius*Math.cos(angle)];
    for(let i=0;i<24;i++){
     const t=(i+.5)*step,angle=pi-k*t;
     const [px,pz]=arc(t,r*Math.cos(step/2));
     if(i<14)glaze(px,y+2.22,pz,chord,2.24,angle,roomBox,-r);
     else shape(px,y+2.22,pz,chord+.021,2.24,.14,iron,angle);
     if(i<=14&&i%5===0){
      const [u,v]=arc(i*step,r);
      shape(u,y+2.22,v,.064,2.24,.115,iron,pi-k*i*step)
     }
     if(i%4===0){
      const [u,v]=arc((i+2)*step,r-.1);
      town.solids.add('wall',u,v,1.76,.43,angle-k*1.5*step)
     }
    }
    box(k*(a+1.5),cz+.99,2.22,3.0,2.24,.17,room(lit(10)));
    box(k*(a+1.45),cz+1.01,.65,2.91,1.28,.54,iron)
   }
   // Continuous amber plaster behind the counter. Each shade grazes the
   // upper wall, leaving a softer band of bounced light behind the patrons.
   const plaster=new T.Mesh(new T.PlaneGeometry(18.62,2.34),shader(`
    varying vec3 p;varying vec2 loc;
    void main(){
     p=(modelMatrix*vec4(position,1.)).xyz;
     loc=position.xy;
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    varying vec3 p;varying vec2 loc;
    void main(){
     if(1./gl_FragCoord.w<cutaway)discard;
     float side=mod(loc.x+2.,4.)-2.;
     float pool=exp(-sq(side/1.24)-sq((loc.y-.58)/.82));
     float bounce=exp(-sq((loc.y+.51)/.56));
     float wear=texture2D(asphalt,loc*vec2(.043,.016)).r;
     vec3 paint=vec3(.108,.085,.066)+sitePower.x*interior*(vec3(.25,.125,.05)
       +vec3(.79,.297,.081)*bounce+vec3(.52,.272,.107)*pool);
     paint*=.95+.1*wear;
     gl_FragColor=vec4(fogged(p,paint,0.),1.);
    }`));
   plaster.position.set(x,y+2.2,facade+2.46);scene.add(plaster);
   // Keep the two profiles clear of the uprights in the broadside study.
   for(const [u,h,angle,style] of [[8.12,2.01,-1.95,2],[4.16,2.01,2.06,3]]){
    if(company){
     // Work back from the cushion surface to the seated rig's floor.
     const id=style===2?'reader':'patron',offset=.30*h/1.82;
     const floor=y+1.285-seatHeight({id})*h/1.82;
     company.place(id,style===2?'read':'sip',x+u+offset*Math.sin(angle),floor,
      facade+1.18+offset*Math.cos(angle),angle,h)
    }else person(x+u,y+.405,facade+1.18,h,style,true,angle,false,'counter');
    box(u,1.18,.92,.09,.82,.09,iron,'tank');
    box(u,1.18,1.23,.52,.11,.52,0x482920,'tank')
   }
   principal('Waitress',x+2.85,y+.69,facade+1.9,1.98,2.12,[x+4,y+3.02,facade+.66]);
   box(0,.4,1.03,21.8,1.04,.48,room(0x34261e));
   box(0,.46,1.562,21.8,.084,.8,room(0x533921));
   box(0,.048,1.575,21.8,.026,.026,room(0x936a43));
   for(const u of [7.29,5.05,1.08,-1.26,-4.9,-8.23]){
    box(u,.37,1.702,.12,.194,.12,room(0x492e21),'tank');
    box(u+.19,.38,1.696,.093,.182,.093,room(0x60412a),'tank')
   }
   // House cups, chrome urn and a mechanical till on the service side.
   for(const u of [3.42,7.36]){
    box(u,1.54,1.535,.38,.11,.32,room(0x473027));
    box(u,1.54,1.655,.138,.14,.138,room(0x998366),'tank');
    box(u,1.54,1.724,.145,.013,.145,room(0x503426),'tank')
   }
   box(.44,1.32,1.46,.62,.32,.49,room(0x352921));
   box(.44,1.32,1.93,.44,.64,.44,room(0x554837),'tank');
   for(const h of [1.646,2.25])box(.44,1.32,h,.48,.042,.48,room(0x2e2520),'tank');
   box(.44,1.32,2.29,.095,.07,.095,iron,'tank');
   box(.69,1.32,1.89,.18,.056,.054,iron);
   box(.76,1.32,1.85,.05,.09,.05,iron);
   box(-1.05,1.32,1.64,.59,.13,.54,room(0x342922));
   box(-1.05,1.24,1.835,.51,.29,.31,room(0x473529));
   box(-1.05,1.24,2.014,.47,.098,.17,room(0x2c211a));
   for(let i=-2;i<=2;i++)box(-1.05+i*.076,1.484,1.744,.046,.054,.046,room(0x8a704e),'tank');
   for(const j of [-8,-4,0,4,8]){
    box(j,.66,3.25,.044,.36,.044,iron);
    box(j,.66,3.064,.98,.106,.98,room(0x68452d),'tank');
    box(j,.66,2.998,.86,.05,.86,room(lit(151)),'tank')
   }
  }
  if(diner){
   // Enamel sign on slender standoffs, with a taller four-point beacon.
   for(const u of [3.1,4.55,6.1,7.6])box(u,-1.36,4.56,.039,.48,.10,iron);
   box(5.33,-1.42,4.91,4.62,.49,.115,0x272922);
   box(2.83,-1.38,4.97,.04,1.29,.15,iron);
   box(2.83,-1.51,5.52,.78,.97,.054,lit(89),'beacon');
   // Freestanding shelter, thin glazing and a pool of downlight over the bench.
   const stop=16.55;
   // Frame the glass in three bays. Keep the street side open to board.
   for(const k of [-1,1]){
    const u=stop+k*1.67;
    for(const v of [-2.39,-1.59,-.8]){
     box(u,v,1.56,.068,3.12,.068,iron);
     box(u,v,.078,.112,.156,.112,iron)
    }
    for(const t of [.16,2.87,3.06])box(u,-1.595,t,.058,.062,1.59,iron);
    // Inset jambs keep the rear frame visible past the front columns.
    box(stop+k*1.44,-.8,1.55,.052,3.1,.056,iron);
    box(stop+k*.57,-.8,1.55,.046,3.1,.056,iron);
    box(stop+k*.57,-1.595,3.058,.06,.092,1.59,iron)
   }
   for(const t of [.16,2.87,3.06])box(stop,-.8,t,3.34,.064,.058,iron);
   box(stop,-2.39,3.056,3.34,.11,.063,iron);
   box(stop,-1.6,3.24,3.86,.25,2.03,iron,'ledge');
   box(stop,-1.6,3.374,3.84,.036,2.02,0x464949,'nickel');
   box(stop,-1.15,.62,2.06,.16,.6,0x34302b);
   box(stop,-.89,.79,2.06,.37,.064,0x302c25);
   for(const u of [stop-.76,stop+.76])box(u,-1.15,.31,.058,.62,.44,iron);
   glaze(x+stop,y+1.6,facade-.81,3.27,2.96,pi,[x+stop,y+1.6,facade-.73,1.66,1.49,.1,x+stop,y+2.91,facade-1.64,0]);
   box(stop,-1.67,2.999,.88,.113,.88,iron,'tank');
   town.solids.feed=town.events.feed(72.55,130.33);
   box(stop,-1.67,2.93,.747,.043,.747,lit(89),'tank');
   lamps.push(Object.assign(new T.Vector3(x+stop,y+2.91,facade-1.67),{feed:town.solids.feed}));
   town.solids.feed=circuit;
   principal('Two Coffees',x+19.65,y+.05,facade-3.71,2.05,1.46,[x+stop,y+2.91,facade-1.67]);
   // A fluted vent breaks the roofline beyond the sign.
   box(-.55,1.1,4.56,1.64,.84,1.35,iron);
   for(let j=0;j<4;j++)box(-.55,.397,4.34+.125*j,1.48,.043,.08,0x333837)
  }
  if(palace){
   box(0,-2.2,3.77,18,1.05,4,0x442626);
   box(0,-4.25,3.76,17.94,.51,.12,lit(26));
   for(let j=-20;j<=20;j++)for(const t of [3.32,4.21])box(j*.44,-4.32,t,.105,.105,.12,lit(73));
   for(const j of [-8,8]){
    box(j,-.52,8,1.18,8,.85,iron);
    for(const k of [-.32,0,.32])box(j+k,-1,8,.08,7.4-Math.abs(k)*3,.08,lit(47));
   }
  }
  if(name==='Hale’s'){
   // Winter coats on stands under the recessed display lights.
   for(const u of [-9,-6,1.0,8.05,11.72]){
    box(u,.79,.93,.044,.91,.044,iron);
    box(u,.79,.91,.558,1.124,.367,0x332921,'coat');
    box(u,.79,2.075,.132,.19,.132,0x3b3027,'tank')
   }
   for(const u of [-12,-6,0,6,12])box(u,-.27,10,.38,12,.49,0x251f21);
   for(const u of [1.86,2.61,9.4,10.15]){
    box(u,.55,.679,.72,.348,.5,0x43352b,'ledge');
    box(u,.55,.896,.51,.096,.45,0x332b24,'ledge')
   }
   const display=[x-4,y+3.3,facade+.45];
   principal('Mother',x-6,y,facade-side*2.23,1.81,Math.PI/2,display);
   principal('Child',x-6.96,y,facade-side*2.36,1.16,Math.PI/2,display);
   principal('Present',x+4,y,facade-side*1.41,1.74,Math.PI/2,[x+5,y+3.3,facade+.45])
  }
  if(company){
   if(name==='Memorial Hospital')company.place('nurse','watch',x+2,y+.05,facade-side*2.5,.62,1.69);
   if(name==='Belmont Hotel')company.place('matron','wait',x-3,y+.05,facade-side*2.4,-.58,1.67);
   if(name==='Laurel House'){
    company.place('guest','toast',x+1.16,y+.36,facade+side*.73,1.24,1.85);
    company.place('socialite','toast',x+2.54,y+.36,facade+side*.83,-1.27,1.72)
   }
  }
  if(name==='Hale’s'||name==='Laurel House'){
   for(let k=0;k<4;k++)box(4.48,.96,1.15+.49*k,2.38-.421*k,1.52-.12*k,1.42-.22*k,iron,'fir');
   // Follow the tapered branches, keeping each bulb on the visible surface.
   for(let i=0;i<24;i++){
    const k=Math.floor(i/6),t=.13+.36*rand(),a=((i%6)-2.5)*.47;
    const r=(1-t)*.5;
    box(4.48+Math.sin(a)*r*(2.38-.421*k),.96-Math.cos(a)*r*(1.42-.22*k)-.035,
     1.15+.49*k+(t-.5)*(1.52-.12*k),.046,.046,.046,lit(125),'head')
   }
  }
  }
  // Alpha-cut lettering writes real depth for the volumetric pass.
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';ctx.font=diner?'italic bold 95px sans-serif':shop?'76px sans-serif':'bold 85px sans-serif';ctx.textAlign='center';
  ctx.fillText(name.toUpperCase().split('').join(' '),512,96,980);
  const material=shader(`varying vec2 st; varying vec3 p;
   void main(){st=uv;p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
   `uniform sampler2D letters;uniform float signGlow;varying vec2 st;varying vec3 p;
   void main(){if(texture2D(letters,st).a<.38)discard;gl_FragColor=vec4(mist(p,vec3(.22,.12,.058),signGlow),1.);}`,
   {uniforms:{...U,signGlow:{value:station?.112:diner?.59:.37},letters:{value:new T.CanvasTexture(canvas)}},side:T.FrontSide});
  const glow=material.uniforms.signGlow,initial=glow.value;
  town.events.connect(circuit,v=>glow.value=initial*v);
  town.solids.feed=null;
  const width=Math.min(w-.2,name.length*(station?.76:diner?.434:1.21));
  const sign=new T.Mesh(new T.PlaneGeometry(width,station?.62:width/8),material);
  if(palace||name==='Belmont Hotel'){
   const word=palace?'PALACE':'HOTEL',u=palace?-10.8:10.8;
   const blade=document.createElement('canvas');blade.width=144;blade.height=768;
   const g=blade.getContext('2d');g.fillStyle='white';g.textAlign='center';
   g.font='bold 110px sans-serif';
   for(let j=0;j<word.length;j++)g.fillText(word[j],72,(j+.5)*768/word.length+39);
   const face=material.clone();face.uniforms={...material.uniforms,letters:{value:new T.CanvasTexture(blade)}};
   box(u,-1.51,9,.44,8.67,2.84,0x3a2020);
   box(u,-2.95,9,.27,8.48,.081,lit(31));
   for(const direction of [-1,1]){
    const letters=new T.Mesh(new T.PlaneGeometry(2.26,8.18),face);
    letters.rotation.y=direction*pi/2;
    letters.position.set(x+u+direction*.24,y+9,facade-side*1.51);scene.add(letters)
   }
  }
  sign.rotation.y=side>0?pi:0;sign.position.set(x+(station?-.41:diner?5.33:name==='Hale’s'?5:0),y+(station?4.34:diner?4.91:palace?5.55:gate?5.1:shop?4.79:4.62),facade-side*(diner?1.491:station?3.76:.54));scene.add(sign)
 }
 return express
}

// Sheet-space cross sections run from soles to crown. All principals use
// the same projected-size LODs, lamp shadow and taxi illumination.
function principalFigure(T,scene,shader,U,tailor,ink,role,x,y,z,height,yaw,lamp){
 const station=role==='Traveler';
 const units=station?535:{Waitress:232,'Two Coffees':232,Present:225,Mother:230,Child:207}[role];
 const scale=height/units;
 const root=new T.Scene();
 root.name=station?'Union Station passenger':role;
 root.position.set(x,y,z);root.rotation.y=yaw;
 scene.add(root);
 // A small isolated depth pass leaves the city and its shadow settings alone.
 const key=new T.PerspectiveCamera(station?48:74,1,station?1.5:.25,station?5:18);
 key.position.copy(lamp);key.lookAt(x+.1,y+1.02,z);key.updateMatrixWorld();
 const depth=new T.WebGLRenderTarget(512,512,{depthTexture:new T.DepthTexture(512,512)});
 const caster=new T.MeshDepthMaterial({side:T.DoubleSide});
 const shadow={value:0},shoulderLight={value:new T.Vector4(0,0,0,0)};
 const surface=shader(`
  attribute vec3 dye;
  attribute float finish;
  varying vec3 point,axis,pigment;
  varying float gloss;
  void main(){
   point=(modelMatrix*vec4(position,1.)).xyz;
   axis=mat3(modelMatrix)*normal;
   pigment=dye;gloss=finish;
   gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
  }`,`
  uniform vec3 boardingLamp;
  uniform vec4 shoulderLight;
  uniform mat4 lightView;
  uniform sampler2D coatDepth;
  uniform float castShadow;
  varying vec3 point,axis,pigment;
  varying float gloss;
  float visible(vec3 n){
   if(castShadow<.5)return 1.;
   vec4 q=lightView*vec4(point+.006*n,1.);
   vec3 uv=.5+.5*q.xyz/q.w;
   if(any(lessThan(uv,vec3(0.)))||any(greaterThan(uv,vec3(1.))))return 1.;
   float open=0.;
   for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    float d=texture2D(coatDepth,uv.xy+vec2(float(i),float(j))/512.).r;
    open+=smoothstep(-.001,.001,d-uv.z+.001);
   }
   return .24+.76*open/9.;
  }
  vec3 bounce(vec3 n,vec3 eye,vec3 l,float strength){
   float cosine=max(0.,dot(n,l));
   float grazing=pow(1.-max(0.,dot(n,eye)),3.);
   float shine=pow(max(0.,dot(n,normalize(l+eye))),mix(8.,42.,gloss));
   return strength*cosine*(pigment*.51+vec3(.105*grazing+gloss*.16*shine));
  }
  void main(){
   if(1./gl_FragCoord.w<cutaway)discard;
   vec3 n=normalize(axis),eye=normalize(cameraPosition-point);
   vec3 light=normalize(boardingLamp-point);
   vec3 c=pigment*(.84+.105*n.y);
   vec3 gold=vec3(1.,.746,.476)*clamp(.5*lights,0.,1.);
   c+=gold*bounce(n,eye,light,visible(n));
   // Sample both headlamps in cab space; the actor may be viewed from either side.
   vec3 delta=point-taxi;
   float f=dot(delta.xz,dir);
   if(f>2.16&&f<26.){
    float side=abs(dot(delta.xz,vec2(-dir.y,dir.x)));
    float r=length(vec2((side-.72-.047*(f-2.16))/1.48,delta.y-.66-.019*(f-2.16)))/(.16+.185*(f-2.16));
    float beam=(1.-smoothstep(.23,1.24,r))*smoothstep(2.16,3.,f)*(1.-smoothstep(11.,26.,f));
    c+=ignition*gold*bounce(n,eye,normalize(vec3(dir.x*2.34,.66,dir.y*2.34)-delta),beam*.83);
   }
   // Use one diffuse wool response across the armhole. The seam otherwise
   // catches a second grazing highlight from the two intersecting panels.
   if(shoulderLight.w>0.){
    vec3 offset=point-shoulderLight.xyz;
    float seam=shoulderLight.w*(1.-smoothstep(.125,.265,length(offset)));
    vec3 wool=vec3(.1255,.1373,.1412)*(.87+.09*smoothstep(-.14,.13,offset.y));
    c=mix(c,wool,seam);
   }
   gl_FragColor=vec4(mist(point,c,0.),1.);
  }`,{side:T.FrontSide,uniforms:{...U,boardingLamp:{value:lamp},shoulderLight,castShadow:shadow,
    coatDepth:{value:depth.depthTexture},lightView:{value:new T.Matrix4().multiplyMatrices(key.projectionMatrix,key.matrixWorldInverse)}}});

 const {cloth:wool,hair:dark,skin,linen}=ink;
 const leather=0x1c1f20,lapel=0x222526;
 const levels=[],pieces=[];
 // Each cross section describes elevation, width, depth, forward and lateral offsets.
 function form(color,rows,power=.9,options={}){
  pieces.push({color,rows,power,...options})
 }
 function build(detail,pivot,hailing){
  const xyz=[],index=[],colors=[],finish=[],raised=[];
  let shoeStart;
  for(const {color,rows,power,sides=32,shape,thumb,shoeMesh,minimum=0,maximum=3} of pieces){
   if(detail<minimum||detail>maximum)continue;
   const n=station?[8,12,Math.ceil(sides*.58/2)*2,sides][detail]:
    [6,Math.min(10,sides),Math.ceil(sides*.55/2)*2,sides][detail];
   const source=detail===0&&rows.length>5?rows.filter((_,i)=>i%2===0||i===rows.length-1):rows;
   const g=tailor(source,true,n,power,0,[1,1,2,3][detail]);
   const p=g.attributes.position,base=xyz.length/3;
   if(shoeMesh)shoeStart=xyz.length;
   const tint=new T.Color(color).convertLinearToSRGB();
   for(let i=0;i<p.count;i++){
    const v=new T.Vector3().fromBufferAttribute(p,i);
    const a=(i%n)*Math.PI*2/n;
    // Cavity darkening is baked into the vertex tones, independent of the key.
    const occlusion=shape?.(v,a)??1;
    if(hailing)raised.push(...hailing(v,thumb).multiplyScalar(scale).toArray());
    v.multiplyScalar(scale).sub(pivot);
    xyz.push(v.x,v.y,v.z);
    colors.push(tint.r*occlusion,tint.g*occlusion,tint.b*occlusion);
    finish.push(color===leather?.78:color===dark?.32:color===skin?.17:.04)
   }
   for(const j of g.index.array)index.push(base+j)
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('dye',new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('finish',new T.Float32BufferAttribute(finish,1));
  if(shoeStart!==undefined)geometry.userData.shoeStart=shoeStart;
  if(raised.length)geometry.userData.raised=new Float32Array(raised);
  geometry.setIndex(index);geometry.computeVertexNormals();
  return geometry
 }
 function bind(parent,name,u=0,h=0,b=0,hailing=false){
  const pivot=new T.Vector3(u,h,b).multiplyScalar(scale);
  const lod=[0,1,2,3].map(d=>build(d,pivot,hailing));
  const mesh=new T.Mesh(lod[1],surface);mesh.name=name;
  mesh.position.copy(pivot);
  if(parent!==root)mesh.position.sub(parent.userData.pivot);
  mesh.userData.pivot=pivot;
  parent.add(mesh);levels.push({mesh,lod});pieces.length=0;
  return mesh
 }
 const actor=station?travelerRig():streetRig(T,role,root,form,bind,ink,x,y,z,yaw,scale);
 function travelerRig(){
  // A half-step of daylight between the legs. The heel and sole stay planted.
  for(const s of [-1,1]){
   const u=18.5*s,b=-10-s;
   form(wool,[[25,29,47,b-1,u],[28,30,48,b-1,u],[35,29,48,b-1,u],[46,30,48,b-1,u],
    [74,35,52,b,20*s],[119,39,56,b+2,21*s],[144,41,56,b+3,22*s]],.74,{shape(v,a){
     v.z+=.7*Math.cos(4*a);v.y+=Math.sin(a)*1.2;
     return 1-.5*T.MathUtils.smoothstep(v.y,91,139)
    }});
   form(dark,[[0,28,27,b-13,u],[4,29,28,b-13,u],[8,30,29,b-13,u]],.46,{minimum:1});
   form(dark,[[1,32,49,b+34,u],[4,35,53,b+34,u],[6,35,53,b+34,u]],.64,{minimum:1});
   form(leather,[[4,34,87,b+16,u],[7,35,88,b+16,u],[10,34,85,b+15,u],
    [13,32,78,b+12,u],[18,27,58,b+3,u],[25,25,42,b,u],[33,25,37,b,u]],.76)
  }
  bind(root,'Trousers and oxfords');
  // Narrow upright case. Piping and the recessed handle disappear first.
  form(leather,[[0,100,60],[2,105,64],[7,106,65],[121,106,65],[127,102,62],[128,95,56]],.16);
  for(const s of [-1,1]){
   form(dark,[[2,103,2,s*29],[6,106,3,s*29],[122,106,3,s*29],[127,102,2,s*29]],.22,{minimum:2,sides:16});
   form(dark,[[126,7,7,0,s*17],[141,6,6,0,s*17],[146,6,6,0,s*14]],.56,{sides:16})
  }
  form(leather,[[142,29,6],[145,33,6],[148,28,5]],.55,{sides:16});
  const luggage=bind(root,'Case');
  luggage.rotation.y=Math.PI*.45;luggage.position.set(105*scale,0,-122*scale);
  const torso=new T.Group();torso.position.y=256*scale;torso.userData.pivot=torso.position;root.add(torso);
  const smooth=T.MathUtils.smoothstep;
  const bell=(x,w)=>Math.exp(-((x/w)**2));
  // Both edges flare gently below the elbows in profile. The sideways
  // taper only becomes visible below the hands.
  form(wool,[[122,130,132,1],[125,130,132,1],[173,126,126,1],[224,123,119,1.5],
   [280,118,110,1],[320,114,101,2],[360,111,95,1.5],[380,112,92,.5],
   [400,114,87,-2],[420,116,74,-3],[433,112,61,-2],[442,107,56,-1],
   [450,86,45,1],[458,62,35,0],[465,42,33,0]],.86,{sides:56,shape(v,a){
    const hem=1-smooth(v.y,125,348);
    v.y+=hem*(1.4*Math.cos(3*a)-.8*Math.sin(a));
    v.z+=hem*(1.3*Math.cos(6*a)+.7*Math.sin(9*a));
    if(v.z>20)v.z+=1.2*Math.tanh((v.x+6)*.5);
    return 1-.31*bell(Math.abs(v.x)-61,11)*bell(v.y-348,93)-.12*bell(v.x+6,2)
   }});
  // V of shirt and two folded lapels lying over the chest.
  form(linen,[[442,2,6,28],[453,25,11,19],[463,37,27,7],[470,38,34,3],[473,35,32,2]],.82);
  form(dark,[[450,3,6,25],[458,23,14,16],[466,32,26,8],[474,34,33,3]],.78,{minimum:1});
  for(const s of [-1,1]){
   form(lapel,[[382,2,4,46,s*2],[404,16,6,38,s*11],[425,24,9,28,s*20],
    [438,23,10,23,s*24],[441,13,11,22,s*23],[454,15,12,13,s*18],
    [465,8,14,5,s*18]],.65,{minimum:1,shape(v){
     v.z-=.28*(Math.abs(v.x)-19)*smooth(v.y,394,429);
     v.y-=s*1.2;
     return .79+.21*smooth(v.y,403,456)
    }})
  }
  form(wool,[[441,71,42,-2],[457,56,36,-1],[469,42,34,-2]],.84,{shape(v,a){v.y-=3*Math.sin(a)}});
  bind(torso,'Greatcoat',0,256);
  const arms=[];
  for(const s of [-1,1]){
   // Continuous shoulder-to-cuff surface, including the bending elbow.
   form(wool,[[258,32,41,14,61*s],[261,33,42,14,61*s],[276,33,43,12,61*s],
    [295,34,44,8,60*s],[325,36,45,0,59*s],[341,37,46,-4,58*s],
    [349,38,47,-6,57*s],[360,38,48,-7,56*s],[380,38,49,-8,54*s],
    [402,37,49,-7,51*s],[423,35,45,-5,48*s],[436,29,38,-3,46*s],[445,12,21,-2,42*s]],.91,
    {sides:36,shape(v,a){
     v.y+=1.3*bell(v.y-345,17)*Math.cos(3*a);
     return .81+.19*s*Math.cos(a)
    }});
   form(dark,[[236,17,24,19,61*s],[245,21,28,19,61*s],[255,20,24,17,61*s],
    [267,17,20,16,61*s]],.72,{sides:20});
   for(let j=0;j<4;j++){
    const b=9+j*6.3,h=227+[6,2,0,3][j];
    form(dark,[[h,4,4,b,59*s],[h+3,7,6,b,60*s],[237,8,6.8,b,63*s],
     [241,8,7,b,64*s],[247,6,6,b,63*s]],.86,{sides:12,minimum:2})
   }
   form(dark,[[229,7,6,32,55*s],[232,9,9,33,55*s],[244,10,11,32,56*s],
    [253,8,10,26,58*s]],.89,{sides:16,thumb:true});
   // At street distance the fingers read as a single silhouette.
   form(dark,[[227,13,20,18,60*s],[230,19,26,18,61*s],[242,19,27,18,61*s]],.75,{maximum:1});
   arms.push(bind(torso,s>0?'Hailing sleeve':'Resting sleeve',48*s,423,-5,s>0?hailShape:null))
  }
  // Build the profile as a single carved surface: the bridge of the nose
  // grows out of the brow, with a shallow socket on either side.
  form(skin,[[454,30,29,2],[466,32,30,3],[469,31,30,4],[470,27,39,14],
   [473,28,42,15],[478,30,42,14],[482,32,44,14],[485,35,45,14],
   [489,39,46,12],[493,41,48,10],[498,42,49,9],[503,43,51,9],
   [507,44,53,10],[514,44,52,9],[522,41,46,8],[530,31,34,8]],.93,
   {sides:64,shape(v){
    const h=v.y,u=Math.abs(v.x),front=smooth(v.z,17,31);
    const nose=(5.2*bell(h-490,2.4)+5*bell(h-495,6.5))*bell(u,4);
    const socket=bell(h-502,4)*bell(u-9,5.3);
    v.z+=front*(nose-2.1*socket+1.1*bell(h-507,2)*bell(u-9,7)+.85*bell(h-483,1.6)*bell(u,8));
    v.y+=smooth(h,469,471)*(1-smooth(h,471,495))*(1-front)*5;
    return (.68+.32*smooth(h,470,481))*(1-.23*socket-.13*front*bell(h-487,1.2)*bell(u,6))
   }});
  // Taper the nape into the collar and sweep the crown back from the part.
  form(dark,[[473,25,16,-1],[480,32,23,0],[492,41,32,-1],[503,45,39,-2],
   [511,45,44,-1.5],[517,46,50,3],[522,47,53,8],[526,46,48,10],
   [530,40,43,12,-1],[534,27,33,14,-3],[535,12,18,18,-4]],.94,{sides:44,shape(v,a){
    v.y+=smooth(v.z,5,34)*(1-smooth(v.y,518,534))*(3+v.x*.14);
    v.z+=smooth(v.y,518,526)*1.25*Math.sin(3*a);
    return .85+.15*smooth(v.y,498,535)
   }});
  for(const s of [-1,1]){
   form(skin,[[493,4,5,8,21*s],[496,7,8,8,21*s],[502,7,10,7,21*s],[505,4,7,7,21*s]],.88,
    {sides:16,minimum:1,shape(v){return 1-.26*bell(v.y-500,3)*bell(v.z-8,3)}});
  }
  const head=bind(torso,'Head',0,469,12);
  const sleeve=arms[1];
  // Shape the raised sleeve in shoulder space, before rotating the whole arm.
  // The coat rides up as the elbow bends, revealing the wrist and open hand.
  function hailShape(v,thumb){
   const h=v.y,forearm=1-smooth(h,332,365);
   const wrist=1-smooth(h,254,263);
   const x=v.x-48,z=v.z+5;
   const upper=(z+2)*(.72+.19*smooth(h,360,430))-2;
   const cuff=(348-h)/90;
   const across=(z+1-20*cuff)*.64;
   const along=(348-h)*.73;
   const angle=.49;
   let y=-75-along*Math.cos(angle)+across*Math.sin(angle);
   let depth=-1+along*Math.sin(angle)+across*Math.cos(angle);
   if(wrist){
    // Turn the palm outward. The thumb opens on the leading side in profile.
    const length=(258-h)*(thumb?1.22:1.66);
    const side=thumb?-4-(253-h)*.37+(32-v.z)*.56:(v.z-18)*.61;
    const tilt=angle+.35;
    const handY=-75-65.7*Math.cos(angle)-length*Math.cos(tilt)+side*Math.sin(tilt);
    const handZ=-1+65.7*Math.sin(angle)+length*Math.sin(tilt)+side*Math.cos(tilt);
    y+=(handY-y)*wrist;depth+=(handZ-depth)*wrist
   }
   // Reach through the upper arm while keeping the shoulder seated in the coat.
   const reach=11*(1-smooth(h,348,423));
   const width=1-.19*forearm-.08*wrist;
   return new T.Vector3(9+(x-9)*width,T.MathUtils.lerp(h-423,y,forearm)-reach,
    T.MathUtils.lerp(upper,depth,forearm)-reach*.32)
  }
  // Blend from immutable rest coordinates at each detail level.
  function bend(amount){
   const g=sleeve.geometry,p=g.attributes.position;
   const {raised}=g.userData;
   const rest=g.userData.rest??=p.array.slice();
   for(let i=0;i<p.array.length;i++)p.array[i]=rest[i]+amount*(raised[i]-rest[i]);
   p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
  }
  let lift=0,previous=-1,lastGeometry;
  function pose(time,active,weight){
   const hail=active===3?weight:0;
   const breath=Math.sin(time*1.1);
   torso.rotation.x=.005*breath;torso.rotation.z=.009*Math.sin(time*.56);
   head.rotation.y=.045*Math.sin(time*.69)+hail*.28;
   head.rotation.x=.012+.013*breath-.065*hail;
   arms[0].rotation.x=.01*breath;
   sleeve.position.y=sleeve.userData.pivot.y-torso.position.y+13*scale*hail;
   sleeve.position.z=(-5+11*hail)*scale;
   sleeve.rotation.x=-.009*breath-hail*(2.015+.027*Math.sin(time*3.6));
   sleeve.rotation.z=hail*.14;
   lift=hail
  }
  function deform(){
   if(previous!==lift||lastGeometry!==sleeve.geometry){
    bend(lift);previous=lift;lastGeometry=sleeve.geometry
   }
  }
  return {pose,deform}
  }
 let detail=1;
 const center=new T.Vector3();
 const frustum=new T.Frustum(),projection=new T.Matrix4(),bounds=new T.Sphere(center,height*.72);
 function prepare(renderer,view){
  center.copy(root.position);center.y+=height*.5;
  const distance=Math.max(.2,center.distanceTo(view.position));
  root.visible=distance<Math.max(140,160/Math.max(.01,U.density.value))+U.cutaway.value;
  if(!root.visible)return;
  const pixels=.5*height*U.res.value*view.projectionMatrix.elements[5]/distance;
  const gates=[60,150,400];
  while(detail<3&&pixels>gates[detail]*1.06)detail++;
  while(detail>0&&pixels<gates[detail-1]*.94)detail--;
  for(const {mesh,lod} of levels)mesh.geometry=lod[detail];
  actor.deform?.(shoulderLight.value);
  shadow.value=0;
  if(!detail||U.lights.value<.01)return;
  view.updateMatrixWorld();
  frustum.setFromProjectionMatrix(projection.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
  if(!frustum.intersectsSphere(bounds))return;
  if(!station){
   key.lookAt(center);key.updateMatrixWorld();
   surface.uniforms.lightView.value.multiplyMatrices(key.projectionMatrix,key.matrixWorldInverse)
  }
  root.overrideMaterial=caster;
  renderer.setRenderTarget(depth);
  try{renderer.render(root,key);shadow.value=1}
  finally{root.overrideMaterial=null;renderer.setRenderTarget(null)}
 }
 return {role,root,pose:actor.pose,prepare(renderer,view){if(this.absent)root.visible=false;else if(!this.performer?.live)prepare(renderer,view)}}
}

// Plates 02–06. Rows are [height, width, depth, forward, lateral] in the
// 650-wide studies. +Z is the direction of travel, +X the left hand.
function streetRig(T,role,root,form,bind,ink,x,y,z,yaw,scale){
 const server=role==='Waitress',coffee=role==='Two Coffees',gift=role==='Present';
 const mother=role==='Mother',child=role==='Child',skirt=server||mother;
 const {hair,cloth,skin,linen}=ink,trim=0x303131,shoe=0x191a1b,fold=0x262828;
 const tie=0x797263,cream=0xb8aa89,steel=0x58544a;
 const smooth=T.MathUtils.smoothstep;
 function oval(color,u,h,b,w,d,r,min=0){
  form(color,[-1,-.83,-.51,0,.51,.83,1].map(t=>{
   const k=Math.sqrt(1-.98*t*t);
   return [h+t*r/2,w*k,d*k,b,u]
  }),.97,{sides:24,minimum:min})
 }
 // Circular sections perpendicular to the joint axis, including horizontal grips.
 function stem(color,start,end,widths,min=0,sides=20){
  const p=new T.Vector3(...start),axis=new T.Vector3(...end).sub(p);
  const length=axis.length(),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
  form(color,widths.map((w,i)=>[length*i/(widths.length-1),w,w]),.94,
   {minimum:min,sides,shape(v){v.applyQuaternion(q).add(p)}})
 }
 function band(c,u,h,b,w,d,r,min=1){
  form(c,[[h,w,d,b,u],[h+r,w,d,b,u]],.21,{minimum:min,sides:16})
 }
 function loop(u,h,b,w,r){
  const points=[[-1,0],[-.8,.8],[-.48,1],[.48,1],[.8,.8],[1,0]].map(([a,t])=>[u+a*w/2,h+t*r,b]);
  for(let i=1;i<points.length;i++)stem(hair,points[i-1],points[i],[1.6,1.6],1,10)
 }
 const legs=[],arms=[];
 const hip=child?86:skirt?86:94;
 for(const s of [-1,1]){
  const u=s*(skirt?5.6:child?8:gift?15:11),b=gift?-6*s:skirt?-2*s:-s;
  if(skirt){
   form(skin,[[8,6,7,-3+b,u],[13,6.4,8,-3+b,u],[26,9,11,-2+b,u*1.3],
    [42,12,14,-2+b,u*1.43],[57,12,15,b,u*1.49],[88,15,17,1,u*1.52]],.91);
   form(shoe,[[0,9,14,8+b,u],[2,11,19,6+b,u],[4,10,21,5+b,u],[8,8,13,b-2,u],
    [13,7,8,b-3,u]],.79);
   stem(shoe,[u,.1,b-6],[u,8,b-5],[2,2.6,4],1)
  }else{
   const width=child?14:gift?19:16;
   form(cloth,[[12,width,19,b,u],[15,width+.6,20,b,u],[19,width,19,b,u],
    [47,width+2,23,b+1,u],[77,width+7,26,b+2,u*.91],[97,width+6,29,1,u*.88]],.72,
    {shape(v){return 1-.4*smooth(v.y,41,82)}});
   form(shoe,[[0,width,33,5+b,u],[2,width+1,35,5+b,u],[5,width+.3,33,4+b,u],
    [9,width-1,23,b,u],[child?19:15,width-2,17,b,u]],.71,{shoeMesh:coffee})
  }
  legs.push(bind(root,'Leg '+s,u,hip,b))
 }
 const waist=child?109:server?148:mother?153:142;
 const torso=new T.Group();torso.userData.pivot=new T.Vector3(0,waist*scale,0);
 torso.position.copy(torso.userData.pivot);root.add(torso);
 function drape(rows,power=.86){
  const hem=rows[0][0];
  form(cloth,rows,power,{sides:56,shape(v,a){
   const k=1-smooth(v.y,hem,waist);
   const pleat=Math.cos(8*a+.5)+.54*Math.cos(13*a);
   v.y+=k*(skirt?3.2*Math.cos(a)**2:1)+.47*k*pleat;
   v.z+=k*pleat*(skirt?.87:.34);
   return 1+.059*k*pleat-.14*Math.exp(-Math.abs(v.y-waist)*.23)
  }})
 }
 if(server){
  drape([[56,55,48,0],[60,55,47,0],[101,46,39,0],[122,41,34,1],[141,34,26,2],[150,25,20,2]]);
  form(cloth,[[145,26,21,2],[151,27,22,2],[158,30,23,3],[168,34,27,3],
   [176,35,25,2],[185,40,21,0],[191,21,15,1],[195,13,13,1]],.87,{sides:44});
  // A shallow apron follows the front of the skirt, curving around both hips.
  form(0x77766a,[[101,16,1,21.2],[103,30,2,21.2],[108,35,2,21],[124,33,2,19.7],[139,28,2,16.8],[147,25,2,14.4]],.5,
   {sides:40,shape(v){v.z-=(.018+.008*smooth(v.y,109,146))*v.x*v.x;return .94+.055*Math.sin(v.x*.52)}});
  form(0x787563,[[146,28,23,2],[150,28,23,2]],.91);
  for(const s of [-1,1]){
   stem(tie,[0,148,-10],[s*8,146,-15],[2,4,2],1);
   stem(tie,[s*2,148,-12],[s*5,129,-19],[3,3,2.7],1)
  }
 }else if(mother){
  drape([[43,80,75,-1],[49,78,73,-1],[88,63,60,0],[125,45,44,1],[148,30,28,2],
   [155,26,24,2],[164,29,26,3],[173,35,29,3],[184,39,24,1],[191,23,18,1],[197,15,16,1]]);
  form(shoe,[[151,30,28,2],[156,29,27,2]],.87);
  band(steel,0,151,16,6,2,5);band(cloth,0,152,17,4,1,3)
 }else if(child){
  drape([[64,49,50,1],[69,49,49,1],[107,45,42,0],[137,46,41,0],[152,45,35,0],[161,28,26,1]]);
  form(fold,[[149,33,33,-5],[154,42,39,-5],[164,32,31,-4],[169,26,24,-2]],.87);
  stem(hair,[0,67,25],[0,140,20],[1.4,1.3,1.3],1,10);
  for(const h of [105,124,143]){
   stem(trim,[-7,h,22],[7,h,22],[2,3,2],1);
   stem(tie,[1,h-2.6,24],[1,h+2.6,24],[1.7,2,1.7],2)
  }
  form(0x66604e,[[154,21,25,4],[159,28,28,3],[166,25,25,2],[171,19,19,2]],.83);
  form(0x716853,[[124,12,3,24,5],[137,11,4,23,4],[156,8,7,18,2],[163,6,5,13,2]],.72);
  for(let j=0;j<6;j++)stem(tie,[j*2,125,24],[j*2+.5,120+j%2,24],[.88,.71],2,8)
 }else{
  drape(gift?[[84,69,61,3],[92,68,60,2],[131,58,51,1],[155,63,53,0],[177,62,46,1],
   [185,54,40,1],[191,26,27,1],[197,17,20,2]]:
   [[57,60,56,1],[62,60,55,1],[108,54,49,1],[146,52,46,2],[174,53,43,1],
   [186,53,35,0],[194,25,22,1],[201,19,19,1]],.82);

 }
 const neck=child?157:gift?190:server?190:195;
 if(!child){
  const front=server?8:mother?10:12;
  for(const s of [-1,1]){
   form(skirt?0x837f70:tie,[[neck-4,1,3,front+1,5*s],[neck,7,5,front,5*s],
    [neck+5,5,10,4,6*s]],.6,{sides:18});
   if(!server)form(fold,[[neck-38,2,2,skirt?16:24,2*s],[neck-18,12,5,skirt?13:19,10*s],
    [neck-12,9,5,skirt?11:16,11*s],[neck+2,5,8,5,8*s]],.65,{minimum:1})
  }
  if(!skirt)stem(hair,[0,neck-14,15],[0,neck+1,9],[4,3,5],1)
 }
 const coat=bind(torso,'Tailoring',0,waist);
 // Facial planes and a continuous bridge, kept in the same charcoal range.
 const chin=child?165:gift?193:server?200:199;
 const fw=child?24:gift?22:coffee?20:17;
 form(skin,[[neck-7,fw*.59,12,1],[chin,fw*.64,12,2],[chin+.7,fw*.56,14,6],
  [chin+4,fw*.73,17,5],[chin+8,fw*.91,18,4],[chin+13,fw,21,3],[chin+18,fw,20,2],
  [chin+22,fw*.84,17,1],[chin+24,fw*.54,12,1]],.9,{sides:52,shape(v){
   const h=v.y-chin,front=smooth(v.z,6,12);
   v.z+=front*(3.15*Math.exp(-((v.x/1.68)**2)-((h-8)/2.3)**2)-.85*Math.exp(-((Math.abs(v.x)-4)**2)-((h-11)/2)**2));
   return .73+.27*smooth(h,-2,5)
  }});
 for(const s of [-1,1])oval(skin,s*fw*.48,chin+10,2,3.7,4,6,2);
 if(server){
  oval(hair,0,216,-2,22,25,22);oval(hair,0,223,-11,14,14,14);
  oval(hair,0,221,7,19,12,10);oval(hair,-4,222,3,11,13,8,1)
 }else if(mother){
  form(hair,[[198,18,14,-5],[200,28,19,-6],[206,30,18,-6],[213,25,19,-4],[220,21,19,-1],[224,15,16,1]],.86,
   {shape(v){v.y+=3*Math.abs(v.x/14)**3}});
  oval(hair,0,218,4,22,16,8);
  form(fold,[[218,24,23,1],[225,23,22,1],[229,14,16,2]],.74,{shape(v){v.y+=.24*v.x+.16*v.z}})
 }else if(child){
  oval(hair,0,185,0,28,28,28);
  form(fold,[[181,28,29,0],[184,29,30,0],[188,27,29,0]],.95);
  oval(trim,0,201,-3,11,12,12)
 }else{
  oval(hair,0,chin+14,-4,fw+1,17,21);
  const brim=gift?211:218;
  const tilt=v=>{v.y+=v.z*(gift?.29:-.14)-v.x*.14};
  form(hair,[[brim,28,31,1],[brim+1,32,36,1],[brim+2.5,29,32,1]],.94,{sides:44,shape:tilt});
  form(cloth,[[brim+1,22,24,0],[brim+9,21,22,0],[brim+12,17,19,0],[brim+13,12,14,0]],.72,{shape:tilt});
  form(shoe,[[brim+2,23,25,0],[brim+5,22.6,24.6,0]],.83,{minimum:1,shape:tilt})
 }
 const head=bind(torso,'Head',0,chin,0);
 let carafe,stream;
 const shoulder=child?147:gift?173:181;
 for(const s of [-1,1]){
  const carry=coffee&&s<0,bag=mother&&s>0,pot=server&&s>0;
  const u=child?20:skirt?19:gift?28:26;
  const elbow=pot?[13,151,15]:gift?[39*s,145,12]:carry?[-31,149,9]:
   child?[25*s,122,0]:skirt?[s*23,147,0]:[31*s,146,0];
  const wrist=gift?[31*s,135+4*s,44]:carry?[-17,146,29]:
   child?[26*s,95,4]:server?(pot?[3,155,45]:[-23,113,12]):
   mother?[s*(bag?35:36),119,bag?-4:28]:[31*s,110,5];
  const start=[s*u,shoulder,1];
  if(coffee&&s>0){
   // Continuous wool from the turned cuff to the sleeve head. Keep extra
   // sections in the crook so the shadow pass follows the compressed folds.
   form(cloth,[[111,12.8,13,1,31],[111.7,13.6,13.8,1,31],[113,13.4,13.6,1,31],
    [114,13,13.2,1,31],[121,13.4,14,1,31],[130,14.4,15,1,31],
    [136,14.8,15.5,1,31],[139,15,15.7,1,31],[142,15,15.6,1,31],
    [145,15.3,15.6,1,31],[148,15.5,15.9,1,30.9],[151,15.6,16,1,30.6],
    [155,15.8,16.4,1,30],[163,16.6,17.6,1,28.8],[173,17.2,18.4,1,26.5],
    [180,17.7,18.8,1,24],[184,16,17,1,23],[187,12,13,1,22],[189,4,5,1,21]],.94,
    {shape(v,a){
     const seam=Math.cos(3*a+.08*v.y)+.55*Math.sin(5*a-.1*v.y);
     v.z+=.24*seam;v.y+=.45*Math.sin(a);
     return .97+.026*seam-.16*Math.exp(-Math.abs(v.y-113.7)*2)
    }});
   // Glove with a narrow wrist, a splayed thumb and staggered fingertips.
   form(hair,[[99,4,8,1,31],[102,5.4,11,1,31],[107,6,10,1,31],
    [110,6,7.6,1,31],[114,7,8,1,31]],.87);
   for(let j=0;j<4;j++){
    const t=j-1.5,b=1+2.58*t,h=[94,92,91,92][j];
    stem(hair,[31,103,b],[30.3,h,b+.54*t],[2.8,2.65,2.35,1.4],0,12);
    oval(hair,30.3,h+.3,b+.54*t,2,2,2,1)
   }
   stem(hair,[30,107,4],[28,99,9],[3.7,3.6,2.8,1.7],0,14);
   arms.push(bind(torso,'Hailing sleeve',...start));
   continue
  }
  if(server){
   stem(skin,start,elbow,[7,8,7,6.5]);
   oval(cloth,s*17,182,0,12,12,13);
   stem(cloth,[s*16,187,0],[s*21,165,1],[6,11,12,12]);
  }else{
   const w=child?15:mother?14:gift?21:18;
   oval(cloth,s*(u-3),shoulder,1,w*.98,w,w*.94);
   stem(cloth,[s*(u-3),shoulder+3,1],elbow,[w*.75,w,w*1.05,w]);
  }
  const width=server?6.6:mother?14:child?14:gift?18:16;
  oval(server?skin:cloth,...elbow,width,width,width);
  stem(server?skin:cloth,elbow,wrist,[width,width*1.06,width*.95,width*(server?.66:.91)]);
  if(gift){
   oval(hair,30*s,134+4*s,49,12,13,13);
   for(let j=0;j<3;j++)stem(hair,[s*32,132+4*s+2*j,51],[s*23,131+4*s+2*j,55],[2.7,2.5,2],2,10)
  }else if(carry){
   oval(hair,-14,150,30,15,12,10);
   band(shoe,-11,153,32,24,21,3,0);
   for(const [a,b] of [[-16,37],[-6,27]]){
    form(cream,[[156,6,6,b,a],[163,7.6,7.6,b,a]],.96,{sides:20});
    form(linen,[[162,8.4,8.4,b,a],[164,8,8,b,a]],.93,{sides:20,minimum:1})
   }
  }else{
   const [a,h,b]=wrist;
   const size=child?10:skirt?6.5:9;
   const palm=[a,h-5,b+1];
   oval(hair,...palm,size,size*1.32,child?19:14);
   stem(hair,[a-s*2,h-2,b+2],[a-s*3,h-8,b+size*.8],[3,3.6,2],1,12);
   if(!child)for(let j=0;j<4;j++){
    const t=b+(j-1.5)*size*.24;
    stem(hair,[a,h-6,t],[a-s*1.4,h-13+(j-1.5)**2,t+1],[2,2,1.4],2,10)
   }
   if(bag){
    loop(a,91,b,12,18);
    form(shoe,[[71,26,18,b,a],[73,26,18,b,a],[91,19,14,b,a],[93,17,10,b,a]],.23);
    band(trim,a,91,b,20,11,1)
   }
   if(pot){
    const arm=bind(torso,'Serving arm',...start);
    arms.push(arm);
    for(const side of [-1,1]){
     stem(shoe,[a,142,b+side*7],[a,152,b+side*5],[1.7,1.5,1.5],0,10)
    }
    stem(shoe,[a,152,b-5],[a,152,b+5],[1.6,1.6],0,10);
    form(shoe,[[127,13,13,b,a],[129,19,19,b,a],[136,20,20,b,a],[143,15,15,b,a]],.94);
    form(steel,[[136,20.4,20.4,b,a],[138,20,20,b,a]],.92);
    stem(shoe,[a,138,b+6],[a,142,b+13],[6,5,3]);
    carafe=bind(arm,'Coffee pot',a,151,b);
    form(0x321c12,[[0,.96,.96],[1,.77,.77]],1,{sides:8});
    stream=bind(root,'Coffee stream');
    continue
   }
  }
  arms.push(bind(torso,'Sleeve '+s,...start))
 }
 if(gift){
  const paper=0x353432;
  band(paper,0,133,32,68,43,50,0);
  band(tie,5,132.5,32,3.3,44,51,0);
  band(tie,0,161,32,69,44,3.4,0);
  const box=bind(torso,'Parcel',0,158,32);
  box.rotation.set(-.14,0,.14)
 }
 // A continuous shift behind the counter. The hands settle before each
 // pour and the gaze changes direction a beat ahead of the feet.
 const spout=new T.Vector3(),cup=new T.Vector3(),vertical=new T.Vector3(0,1,0),inverse=new T.Quaternion();
 function serve(time){
  const {t,walk,step,pour,talk,fill,ring,nod,forward,reach,back,going,dx,dz,turn}=counterBlocking(time);
  root.position.set(x+dx,y+.014*walk*Math.sin(step)**2,z+dz);
  root.rotation.y=yaw+turn;
  torso.rotation.x=.035+.092*pour+.044*nod+.06*ring;
  torso.rotation.z=.019*walk*Math.sin(step);
  head.rotation.x=.082+.18*pour+.11*nod+.23*ring+.019*Math.sin(t*2*Math.PI/4);
  head.rotation.y=-.36*talk+.15*back-.12*going;
  const stride=.28*walk*Math.sin(step);
  legs[0].rotation.x=stride;legs[1].rotation.x=-stride;
  arms[0].rotation.x=-.54*nod-.94*ring+.11*ring*Math.sin(t*10)-1.19*fill-stride*.5;
  arms[1].rotation.x=-.33*pour+.29*walk-.24*ring+.18*fill;
  carafe.rotation.x=.96*pour-torso.rotation.x-arms[1].rotation.x;
  stream.visible=pour>.78;
  if(stream.visible){
   spout.set(0,-9*scale,13*scale);
   carafe.localToWorld(spout);root.worldToLocal(spout);
   cup.set(.57-reach,1.028,-.36-forward);
   cup.applyQuaternion(inverse.copy(root.quaternion).invert()).sub(spout);
   stream.position.copy(spout);
   stream.scale.y=cup.length()/scale;
   stream.quaternion.setFromUnitVectors(vertical,cup.normalize())
  }
 }
 // Bend in pattern coordinates, always from the unposed mesh for this LOD.
 // The elbow leads the gesture. The glove catches up as the arm straightens.
 let lift=0,flex=0,wristTurn=0,lastArm,lastCoat,pace=0;
 // Alternate planted shoes. The free foot passes the support foot and
 // settles before the next step. Clamp the first and last strides together.
 const feet=[{ahead:0,up:0},{ahead:0,up:0}];
 let drop=0;
 function approach(cue){
  const start=cue.from||{x,z};
  const dx=cue.x-start.x,dz=cue.z-start.z,length=Math.hypot(dx,dz);
  const t=cue.elapsed,takeoff=smooth(t,.1,.62),arrive=smooth(t,5.18,5.92);
  // A tentative first step, then a slightly uneven cadence on packed snow.
  const steps=11,beat=steps*T.MathUtils.clamp((t-.52)/5.08,0,1);
  const phase=beat+.064*Math.sin(beat*2*Math.PI/steps)+.027*Math.sin(beat*6*Math.PI/steps);
  const step=length/((steps-1)*scale);
  const center=phase<1?.5*phase**2:phase>steps-1?steps-1-.5*(steps-phase)**2:phase-.5;
  const travel=center/(steps-1),drive=smooth(phase,0,1.25)*(1-smooth(phase,steps-1.25,steps));
  const cycle=Math.PI*phase,weight=Math.sin(cycle+.12)*drive;
  const side=.021*weight;
  root.position.set(start.x+dx*travel+side*dz/length,y,start.z+dz*travel-side*dx/length);
  const heading=Math.atan2(dx,dz);
  if(cue.from)root.rotation.y=heading*takeoff+.45*arrive-heading*arrive;
  else root.rotation.y+=takeoff*(heading+1.88)-arrive*1.09;
  if(cue.west)root.rotation.y+=(2.1+1.88-2*Math.PI)*(1-smooth(t,-1.15,.55));
  // He checks the second coffee, gives a little nod of recognition, then
  // tucks his hat under the roofline on the far side of the taxi.
  const glance=cue.from?0:smooth(t,-1.52,-.86)-smooth(t,-.66,-.1);
  const nod=smooth(t,-.25,.13)-smooth(t,.13,.51);
  const duck=cue.from?1-smooth(t,-1,-.12):cue.board?smooth(t,5.66,6.57):0;
  head.rotation.y-=.28*glance;
  head.rotation.x+=.235*glance+.103*nod+.23*duck;
  torso.rotation.x+=.054*glance+.46*duck;
  root.position.y-=.55*duck;
  root.position.z-=.17*duck;
  arms[0].rotation.x-=.145*glance+.38*duck;
  // Keep the pelvis low through double support. A rounded vertical arc
  // avoids snapping onto the length limit of each successive planted leg.
  const settle=smooth(phase,0,.91)*(1-smooth(phase,steps-.91,steps));
  drop=(5.55+1.14*Math.cos(2*cycle-.34))*settle;
  for(let i=0;i<2;i++){
   const start=2*Math.floor((phase-i)/2)+i;
   const a=Math.max(0,start-1),b=Math.min(steps-1,start+1);
   const pass=T.MathUtils.clamp((phase-start-.055)/.89,0,1);
   const foot=feet[i],air=pass===1?0:Math.sin(Math.PI*pass);
   foot.ahead=(a+(b-a)*smooth(pass,0,1)-center)*step;
   foot.up=air*air*(5.9+2.25*Math.cos(Math.PI*pass));
   foot.pitch=.26*Math.sin(2*Math.PI*pass)*air;
   foot.side=-side/scale;
  }
  root.position.y-=scale*drop;
  // Counter-rotate shoulders against the advancing leg. The coffee arm stays quiet.
  pace=(feet[1].ahead-feet[0].ahead)/step;
  const swing=-Math.cos(cycle-.34)*drive;
  torso.rotation.x+=.034*(takeoff-arrive)+.007*drive*Math.sin(2*cycle-.73);
  torso.rotation.z+=.014*weight-.026*(smooth(t,.04,.32)-smooth(t,.32,.71));
  torso.rotation.y+=.048*swing;
  head.rotation.y-=.042*swing+.32*(smooth(t,4.86,5.35)-arrive);
  head.rotation.x+=.105*(smooth(t,.03,.38)-smooth(t,.48,1.03))+.11*arrive;
  arms[1].rotation.x+=.156*swing-.048*drive;
  arms[0].rotation.x-=.024*swing+.032*(takeoff-arrive);
  flex+=drive*(.075+.047*Math.sin(cycle-.72));
  wristTurn-=.05*swing
 }
 function bendLegs(){
  for(let j=0;j<2;j++){
   const g=legs[j].geometry,p=g.attributes.position,rest=g.userData.rest??=p.array.slice();
   const {ahead,up,pitch,side}=feet[j],rise=drop+up;
   g.userData.stepping=!!(ahead||rise);
   // Solve the knee in the sagittal plane, keeping the sole level and
   // letting the trouser fabric follow the shin below the knee.
   const length=hip-9,span=Math.hypot(length-rise,ahead);
   // Ease through full extension rather than locking the knee at contact.
   const slack=length*length-span*span;
   const bend=Math.sqrt((slack+Math.hypot(slack,220*smooth(rise,0,3)))*.125);
   const kneeZ=.5*ahead+bend*(length-rise)/span,kneeY=.5*rise+bend*ahead/span;
   const thigh=Math.atan2(kneeZ,length*.5-kneeY);
   const shin=Math.atan2(ahead-kneeZ,length*.5-rise+kneeY);
   feet[j].knee=kneeZ;
   const sp=Math.sin(pitch),cp=Math.cos(pitch),stretch=Math.hypot(span,2*bend)/length;
   for(let i=0;i<rest.length;i+=3){
    const v=rest[i+1]/scale,b=rest[i+2]/scale,t=-v/length;
    const k=smooth(t,.36,.62),shoe=i>=g.userData.shoeStart;
    const angle=thigh+(shin-thigh)*k;
    const sn=Math.sin(angle),cs=Math.cos(angle);
    // Both rigid segments meet at the solved knee. Blend only around
    // the joint and ankle, keeping the shoe's shape through toe-off.
    const h=v+length*.5;
    const dy=kneeY+(stretch*cs-1)*h+sn*b,dz=kneeZ-stretch*sn*h+(cs-1)*b;
    const heel=v+length;
    p.array[i]=rest[i]+scale*side*smooth(t,0,.9);
    p.array[i+1]=rest[i+1]+scale*(shoe?rise+(cp-1)*heel-sp*b:dy);
    p.array[i+2]=rest[i+2]+scale*(shoe?ahead+sp*heel+(cp-1)*b:dz)
   }
   p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
  }
 }
 const joint=new T.Vector3();
 function deform(light){
  arms[1].getWorldPosition(joint);
  light.set(joint.x,joint.y,joint.z,smooth(lift,0,.55));
  const arm=arms[1].geometry;
  const walking=drop>0||feet.some(f=>f.ahead!==0||f.up!==0);
  if(walking||legs.some(l=>l.geometry.userData.stepping))bendLegs();
  if(!lift&&!walking&&lastArm===arm&&lastCoat===coat.geometry)return;
  const c=Math.cos(flex),s=Math.sin(flex),cw=Math.cos(wristTurn),sw=Math.sin(wristTurn);
  const turn=.97*lift,ct=Math.cos(turn),st=Math.sin(turn);
  for(const g of [arm,coat.geometry]){
   const p=g.attributes.position,rest=g.userData.rest??=p.array.slice();
   for(let i=0;i<rest.length;i+=3){
    let u=rest[i]/scale,v=rest[i+1]/scale,b=rest[i+2]/scale;
    if(g===arm){
     // Sink the sleeve head under the yoke as it pivots upward.
     const cap=lift*smooth(v,-19,1);
     u-=5*cap;
     b+=2.5*cap;
     const bend=1-smooth(v,-46,-24),hand=1-smooth(v,-75,-69);
     // Turn the palm toward the cab, distributing twist back into the cuff.
     const twist=1-smooth(v,-69,-51),lateral=u-5;
     u+=twist*((ct-1)*lateral+st*b);
     b+=twist*((ct-1)*b-st*lateral);
     const crease=flex*Math.exp(-(((v+35)/9)**2))*Math.sin(1.18*v+.31*u);
     u+=.54*crease;
     b+=crease*(.22+.95*smooth(b,-2,7));
     const z=b;
     b+=hand*((cw-1)*b-sw*(v+71));
     v+=hand*((cw-1)*(v+71)+sw*z);
     const dz=b;
     b+=bend*((c-1)*b-s*(v+35));
     v+=bend*((c-1)*(v+35)+s*dz);
    }else{
     const pull=lift*smooth(u,-3,24)*smooth(v,-22,36);
     // Draw the shoulder line out along the upper arm, from collar to deltoid.
     const yoke=pull*smooth(v,23,45);
     v+=3*pull+3*yoke;
     if(walking){
      const left=smooth(u,-15,15);
      const knee=feet[0].knee*(1-left)+feet[1].knee*left;
      const hem=smooth(-v,24,84),front=smooth(b,-9,15);
      b+=hem*(front*Math.max(0,knee-9)*.91+u*.12*pace);
      v+=hem*front*Math.max(0,knee-12)*.25
     }
     b+=pull*(2+.82*Math.sin(.51*v-.34*u));
     u+=3*pull+3*yoke
    }
    p.setXYZ(i/3,u*scale,v*scale,b*scale)
   }
   p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
  }
  lastArm=lift||walking?null:arm;lastCoat=coat.geometry
 }
 function pose(time,active,weight,study,pickup){
  if(server)return serve(time);
  const walk=gift||mother||child;
  // Hold the walkers on their marks only in the two Visit portraits.
  const portrait=study==='parcel'||study==='family';
  const phase=portrait?(gift?0:1.6):gift?time*.14+.29:time*.195+1.6;
  const travel=walk?(gift?8:4.3)*Math.sin(phase):0;
  const stride=Math.sin(travel*(child?7.35:4.8))*Math.min(1,Math.abs(Math.cos(phase))*4);
  const hail=coffee&&active===0?weight:0;
  const swing=stride*(skirt?.23:.34);
  const rise=scale*((skirt?13:19)*Math.abs(Math.sin(swing))-hip*(1-Math.cos(swing)));
  root.position.set(x+travel,y+(walk?rise:.004*Math.sin(time*2)),z);
  root.rotation.y=walk?yaw+Math.PI*(.5-.5*T.MathUtils.clamp(Math.cos(phase)*5,-1,1)):
   coffee&&study==='hail'?-1.88:yaw;
  torso.rotation.x=gift?-.035:server?.035:.009*Math.sin(time);
  head.rotation.x=child?-.27:mother?.085:server?.15+.036*Math.sin(time*.82):0;
  head.rotation.y=.085*Math.sin(time*.77)+(child?.24:mother?-.17:0);
  for(let i=0;i<2;i++){
   const sign=i*2-1;
   legs[i].rotation.x=sign*swing;
   if(coffee&&i){
    lift=hail;
    const reach=4*hail*(1-hail),hold=hail*Math.sin(time*3.3);
    flex=.14+.35*hail+.58*reach+.022*hold;
    wristTurn=.1*hail-.27*reach+.045*hold;
    arms[i].position.y=(shoulder-waist+3.5*hail)*scale;
    arms[i].position.z=(1+3*hail)*scale;
    arms[i].rotation.set(-2.13*hail+.14*reach-.016*hold,0,.18*hail);
    head.rotation.y+=.16*hail;head.rotation.x-=.055*hail;
    const sway=Math.sin(time*1.17)+.4*Math.sin(time*2.07);
    torso.rotation.z=.036*hail+.017*sway;
    torso.rotation.y=.028*Math.sin(time*.94)-.052*hail;
    torso.rotation.x+=.011*Math.sin(time*1.84)+.025*hail;
    head.rotation.z=-.016*sway;
    head.rotation.x+=.019*Math.sin(time*1.66);
    pace=drop=0;
    if(pickup){
     approach(pickup);
     const flick=smooth(pickup.elapsed,-3.96,-3.6)-smooth(pickup.elapsed,-3.6,-3.12);
     wristTurn+=.21*flick;
     arms[1].rotation.z+=.046*flick;
     head.rotation.z-=.042*flick
    }
    else for(const foot of feet)foot.ahead=foot.up=foot.pitch=foot.side=0;
   }else arms[i].rotation.x=gift||coffee?0:-sign*stride*(child?.26:.11)
  }
 }
 pose(0,-1,0);
 return {pose,deform:coffee?deform:null}
}

// Closed to city traffic. The maintenance truck has its own two carriageways.
function buildInterstate({T,U,scene,shape,shader,beam,iron,snow,lit}){
 const {z,deck}=riverfront.interstate;
 U.plowPower={value:1};
 U.plowPose={value:new T.Vector3()};
 for(let x=-1750;x<1800;x+=100){
  town.solids.add('wall',x,z,100,26);
  shape(x,deck-1.52,z,100,3,22,0x292f30);
  for(const side of [-1,1]){
   if(side<0&&Math.abs(x)<700)continue;
   const slope=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),side*.42);
   shape(x,.25,z+side*12.4,100,1.08,4,snow,slope);
  }
  for(const dz of [-10.6,0,10.6]){
   // Gaps in the median for the two maintenance turnarounds.
   if(!dz&&Math.abs(x)===850)continue;
   if(dz<0&&x===-50)continue;
   const w=dz<0&&x===50?94:100,u=x+(100-w)/2;
   shape(u,deck+.62,z+dz,w,.27,.14,0x303639);
   shape(u,deck+.77,z+dz,w,.05,.19,snow);
   for(let j=52-w;j<50;j+=4)shape(x+j,deck+.34,z+dz,.12,.68,.13,iron)
  }
 }
 const road=new T.Mesh(new T.PlaneGeometry(3600,22).rotateX(-Math.PI/2),shader(`
  varying vec3 p;
  void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
 `,`
  varying vec3 p; uniform vec3 plowPose;uniform float plowPower;uniform float pack;
  void main(){
   float across=abs(${z.toFixed(1)}-p.z);
   float stripe=step(abs(across-5.5),.08)*step(mod(p.x,12.),4.)+step(abs(across-9.8),.08);
   float drift=texture2D(asphalt,p.xz*vec2(.009,.057)).r;
   vec2 v=(p.xz-plowPose.xy)*plowPose.z;
   float swath=exp(-sq(v.y/1.65))*smoothstep(-95.,-9.,v.x)*(1.-smoothstep(3.,4.,v.x));
   float cover=clamp(.35+.55*pack+.7*(drift-.45)+.35*smoothstep(3.,5.,abs(across-5.5))-.7*swath,0.,1.);
   vec3 base=mix(vec3(.075,.086,.092)+.17*stripe,vec3(.31,.35,.37),cover);
   float beam=exp(-sq((v.x-7.)/6.)-sq(v.y/1.95))*smoothstep(2.,5.,v.x);
   gl_FragColor=vec4(mist(p,base,.31*beam*plowPower),1.);
  }`));
 road.position.set(0,deck,z);scene.add(road);
 // A single continuous snow surface rolls up the shoulder and across the
 // abandoned lanes. Leave a blade's width on both sides of the median.
 const {sin,cos,exp,PI}=Math;
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
 const bell=t=>exp(-t*t);
 const snowMat=shader(`
  varying vec3 p,n;
  void main(){p=position;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
 `,`
  varying vec3 p,n;uniform float pack;uniform vec3 plowPose;uniform float plowPower;
  void main(){
   vec3 N=normalize(n);
   float grain=texture2D(asphalt,p.xz*vec2(.017,.053)).r-.5;
   float light=.77+.29*dot(N,normalize(vec3(.4,.74,-.56)))+.09*grain;
   vec3 base=vec3(.267,.30,.315)*light*(.93+.13*pack);
   vec2 q=p.xz-taxi.xz;
   float f=dot(q,dir),s=dot(q,vec2(dir.y,-dir.x));
   float cab=smoothstep(1.,3.,f)*exp(-sq(s/(1.8+.24*max(f,0.)))-.085*max(0.,f-3.));
   vec2 v=(p.xz-plowPose.xy)*plowPose.z;
   float plow=smoothstep(2.,4.,v.x)*exp(-sq((v.x-5.)/6.)-sq(v.y/3.));
   gl_FragColor=vec4(mist(p,base,.32*plow*plowPower+.27*cab*ignition),1.);
  }`);
 function terrain(left,right,near,far,nx,nz,height){
  const geo=new T.PlaneGeometry(right-left,far-near,nx,nz).rotateX(-PI/2);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i)+(right+left)/2,v=pos.getZ(i)+(near+far)/2;
   pos.setXYZ(i,x,height(x,v),v)
  }
  geo.computeVertexNormals();scene.add(new T.Mesh(geo,snowMat))
 }
 function shoulder(x,v){
  const edge=v-561+.22*sin(x*.43);
  const bank=smooth(edge/5.4);
  const swell=.48+.31*sin(x*.137)+.15*sin(x*.35+v*.43);
  const apron=1-smooth((Math.abs(x)-4)/3);
  const lip=1.47*bell((x-5.6)/3.1)+1.17*bell((x+6.2)/4.4)+.65*bell((x+.25)/3.5);
  const crest=lip*bell((v-562.7-.65*sin(x*.6))/2.25);
  const fill=smooth((v-557)/6)*bell((x+3)/7);
  const rise=-.19+(deck+.16)*bank+crest+.47*fill+swell*bell((edge-4.9)/2.15)*(1-apron);
  // A swept hollow follows the curved ramp, with a drift across its mouth.
  const lane=x< -11?v-567-3.8*smooth((-11-x)/72):Math.hypot(x+11,v-556)-11;
  const swept=smooth((v-561)/3.6)*(1-smooth((Math.abs(lane)-1.6)/2))*smooth((x+90)/12);
  const surface=rise-.83*swept;
  // Cover the concrete fascia even where the plow cuts into the bank.
  return Math.max(surface,-.19+(deck+.25)*smooth((v-560.5)/5.45)-.26*smooth((v-566)/1.5))
 }
 terrain(-24,24,557,569,160,44,shoulder);
 for(const [l,r] of [[-760,-24],[24,760]])terrain(l,r,557,569,490,18,shoulder);
 // Streaks from crosswinds build into long asymmetric cornices.
 for(let x=-750;x<750;x+=150){
  terrain(x,x+150,z-11,z+11,96,36,(u,v)=>{
   const t=v-z;
   const wind=.48*sin(.18*u+.39*t)+.18*cos(.53*u-.22*t);
   const crest=(a,w)=>bell((t-a+wind)/w);
   const roll=1.47+1.05*sin(u*.073)+.56*cos(u*.153+.15*t);
   const ridge=crest(9.65,2.45)*roll+crest(-9.8,1.83)*(.75+.46*cos(.098*u))
     +crest(.4,2.38)*(1.55+1.06*cos(u*.128)+.43*wind);
   const merge=smooth((-u-3)/10)*(1-smooth((-u-78)/17))*(1-smooth((t+10)/2));
   return deck-.16+ridge*(1-merge)*smooth((Math.abs(Math.abs(t)-5.5)-1.5)/1.35)*smooth((11-Math.abs(t))/1.1)
  })
 }
 // Quarter turn off Union, followed by a long taper into the westbound lane.
 const path=riverfront.interstate.ramp,verts=[],uv=[],faces=[];
 for(let i=0;i<path.length;i++){
  const [x,v]=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
  const yaw=Math.atan2(a[0]-b[0],b[1]-a[1]);
  const y=.005+(deck+.024)*smooth((v-557.5-x*.39)/10);
  const half=3.32-.9*smooth((-x-28)/52);
  for(const side of [-1,1]){
   const u=x+side*cos(yaw)*half,w=v+side*sin(yaw)*half;
   verts.push(u,y,w);uv.push(side,i);
   if((side===-1&&i>13&&i<path.length-6)||(side===1&&i>6&&i<21)){
    const j=verts.length-9;
    const prev=verts.slice(j,j+3);
    for(const [h,width,c] of [[.63,.17,iron],[.74,.055,snow]])
     beam([prev[0],prev[1]+h,prev[2]],[u,y+h,w],width,c);
    if(i%2===0)shape(u,y+.32,w,.1,.64,.1,iron)
   }
  }
  const j=2*i;
  if(i)faces.push(j-2,j-1,j,j,j-1,j+1)
 }
 // Fill the exposed flanks of the embankment below the rising pavement.
 for(let i=0;i<path.length;i++){
  for(let side=0;side<2;side++){
   const k=i*2+side,j=k+path.length*2;
   verts.push(verts[3*k],-.17,verts[3*k+2]);uv.push(side*2-1,i);
   if(i)faces.push(k-2,k,j,j,j-2,k-2)
  }
 }
 const ramp=new T.BufferGeometry();
 ramp.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 ramp.setAttribute('uv',new T.Float32BufferAttribute(uv,2));ramp.setIndex(faces);
 scene.add(new T.Mesh(ramp,shader(`
  varying vec2 st;varying vec3 p;
  void main(){p=position;st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
 `,`varying vec2 st;varying vec3 p;uniform float pack;
  void main(){
   float edge=abs(st.x),dust=texture2D(asphalt,p.xz*.045).r;
   float cover=clamp(.34+pack*.55+dust*.24+.37*edge-.24*exp(-sq((edge-.29)/.13)),0.,1.);
   cover=mix(.26+.65*pack,cover,smoothstep(556.,561.,p.z));
   cover=mix(cover,.89,smoothstep(.79,1.,edge));
   vec3 c=mix(vec3(.096,.108,.11),vec3(.31,.34,.36),cover);
   c+=.12*(1.-smoothstep(.012,.04,abs(edge-.84)))*(1.-cover);
   gl_FragColor=vec4(mist(p,c,0.),1.);
  }`)));
 highwaySigns({T,U,scene,shape,shader,beam,iron,snow,lit})
}

function buildPlow({T,scene,shape,bake,shader,U,lit}){
 const truck=new T.Group(),paint=0x895323,black=0x101416,steel=0x343939;
 scene.add(truck);
 shape(0,.85,0,6.5,.42,2,black);
 shape(1.04,1.36,0,1.94,.88,2.36,paint);
 shape(1.04,2.22,0,1.83,.89,2.26,black);
 shape(1.04,2.72,0,2.01,.15,2.42,paint);
 shape(1.04,2.82,0,1.94,.08,2.31,0x525756);
 shape(1.04,2.99,0,.26,.29,.26,lit(64),0,'tank');
 shape(2.63,1.34,0,1.3,.71,1.74,paint);
 shape(3.29,1.28,0,.04,.58,1.39,black);
 shape(-1.66,1.67,0,3.35,1.33,2.34,0x513e2a);
 shape(-1.66,2.33,0,3.25,.42,2.25,0x495155,0,'head');
 for(const side of [-1,1]){
  for(const x of [-2.65,-1.45,2.38]){
   shape(x,.56,1.07*side,1.12,1.12,.39,black,0,'tire');
   shape(x,.56,1.27*side,.57,.57,.05,steel,0,'tire')
  }
  for(const x of [.19,1.88])shape(x,2.2,1.1*side,.13,1,.12,paint);
  for(let i=0;i<6;i++)shape(-3.22+i*.61,1.68,side*1.19,.09,1.35,.08,steel);
  shape(2.5,1.24,side*1.04,1.48,.21,.47,paint);
  shape(3.28,1.52,side*1.02,.12,.28,.32,lit(108));
  shape(3.47,.61,.63*side,1.45,.15,.15,steel)
 }
 shape(.05,1.86,1.28,.14,2.76,.14,steel,0,'tank');
 shape(4.13,.54,0,.19,1.04,3.71,paint,.35);
 shape(4.24,.11,0,.23,.18,3.79,steel,.35);
 const feed=town.events.feed(240,riverfront.interstate.z);
 town.events.connect(feed,value=>U.plowPower.value=value);
 bake(truck,{feed});
 const beacon=new T.BufferGeometry();
 beacon.setAttribute('position',new T.Float32BufferAttribute([1.04,3.13,0],3));
 truck.add(new T.Points(beacon,shader(`
  uniform float res,plowPower; varying float glow;
  void main(){
   vec4 v=modelViewMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*v;
   gl_PointSize=clamp(1.8*res/max(1.,-v.z),3.,72.);
   glow=plowPower*lights*exp(-.018*length(v.xyz)*density)*(.1+.9*pow(.5+.5*cos(clock*6.),5.));
  }`,`varying float glow;void main(){
   vec2 q=gl_PointCoord-.5;
   gl_FragColor=vec4(1.,.47,.08,glow*(exp(-dot(q,q)*240.)+.4*exp(-dot(q,q)*18.)));
  }`,{transparent:true,depthWrite:false,blending:T.AdditiveBlending})));
 // Low curls of powder shedding off the shoulder end of the blade.
 const cloud=new T.BufferGeometry();
 cloud.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:96},(_,i)=>[i/96,Math.sin(i*48),Math.cos(i*37)]).flat(),3));
 const spray=new T.Points(cloud,shader(`
  varying float a;uniform float res;
  void main(){
   float t=fract(position.x+clock*.83);
   vec3 q=vec3(3.76-6.*t,.23+sin(t*3.14)*(1.+.78*position.y),1.59+t*(2.1+position.z));
   vec4 v=modelViewMatrix*vec4(q,1.);
   gl_Position=projectionMatrix*v;gl_PointSize=clamp(res*(.36+t)/max(1.,-v.z),1.,64.);
   a=.23*(1.-t)*exp(-.028*length(v.xyz)*density);
  }
 `,`varying float a;void main(){vec2 q=gl_PointCoord-.5;gl_FragColor=vec4(.78,.78,.73,a*exp(-dot(q,q)*19.));}`,
 {transparent:true,depthWrite:false}));
 cloud.boundingSphere=new T.Sphere(new T.Vector3(),7);truck.add(spray);
 const {z,deck}=riverfront.interstate;
 const radius=5.5,end=850,turn=Math.PI*radius,half=2*end+turn;
 let start=0,last=0;
 return (time,cue)=>{
  if(cue)start=time-(240-22)/5;
  else if(feed.stalled)start+=time-last;
  last=time;spray.visible=!feed.stalled;
  const distance=(end-240+(time-start)*5)%(2*half);
  const direction=distance<half?-1:1;
  const s=distance%half,angle=Math.max(0,s-2*end)/radius;
  const x=direction*(Math.min(s,2*end)-end+radius*Math.sin(angle));
  truck.position.set(x,deck,z+direction*radius*Math.cos(angle));
  truck.rotation.y=(direction<0?Math.PI:0)+angle;
  feed.x=x;feed.z=truck.position.z;
  U.plowPose.value.set(x,truck.position.z,direction)
 }
}

// Local coordinates face the reader on Steel Avenue. Artwork is painted
// once at startup, including the enamel borders and faded screen print.
function highwaySigns({T,U,scene,shape,shader,beam,iron,snow,lit}){
 const ironCSS='#222824',cream='#eee6ca',green='#205343',red='#a23b2a',navy='#193450';
 const prior=town.solids.owner;
 function frame(x,z,angle){
  const support=town.solids.owner=town.events.target(x,z,0);
  support.plates=[];
  const c=Math.cos(angle),s=Math.sin(angle);
  const at=(u,y,d=0)=>[x-c*u-s*d,y,z+s*u-c*d];
  const box=(u,y,d,w,h,l,color)=>shape(...at(u,y,d),w,h,l,color,angle);
  const rod=(a,b,w,color=iron)=>beam(at(...a),at(...b),w,color);
  function plate(y,w,h,paint,brightness=.61,offset=0){
   const canvas=document.createElement('canvas');
   canvas.width=w>=6?1024:512;canvas.height=Math.round(canvas.width*h/w);
   const g=canvas.getContext('2d'),W=1000,H=W*h/w;
   g.scale(canvas.width/W,canvas.height/H);
   const text=(str,u,v,size,color=cream,font='bold Arial',width=920)=>{
    g.fillStyle=color;g.font=font.replace(/([^ ]+)$/,size+'px $1');g.textAlign='center';
    g.textBaseline='middle';g.fillText(str,u,v,width)
   };
   paint(g,H,text);
   const tex=new T.CanvasTexture(canvas);tex.anisotropy=4;
   const mesh=new T.Mesh(new T.PlaneGeometry(w,h),shader(`
    varying vec3 p;varying vec2 st;
    void main(){st=uv;p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
   `,`
    varying vec3 p;varying vec2 st;uniform sampler2D enamel;uniform float gain,poster;
    void main(){
     vec4 paint=texture2D(enamel,st);if(paint.a<.45)discard;
     vec2 q=p.xz-taxi.xz;
     float head=ignition*exp(-.047*length(q))*smoothstep(.74,.99,dot(normalize(q),dir));
     float wash=.83+.17*st.y+.08*(texture2D(asphalt,st*vec2(.17,.55)).r-.5);
     vec3 c=paint.rgb*(gain*wash+.39*head);
     // Three pools from the gooseneck lamps under the travel poster.
     float spill=0.;
     if(poster>.5){
      float dx=fract((st.x-.5)*2.71+.5)-.5;
      spill=exp(-sq(dx/(.22+.32*st.y))-.98*st.y)*lights;
      c+=vec3(1.,.82,.53)*paint.rgb*.31*spill;
     }
     gl_FragColor=vec4(mist(p,c,.02*spill),1.);
    }`,{uniforms:{...U,poster:{value:w>12?1:0},enamel:{value:tex},gain:{value:brightness}}}));
   mesh.position.set(...at(0,y,offset));mesh.rotation.y=Math.PI+angle;scene.add(mesh);
   mesh.updateMatrix();mesh.matrixAutoUpdate=false;
   support.plates.push({mesh,rest:mesh.matrix.clone()})
  }
  return {at,box,rod,plate}
 }
 function stripes(g,h){
  g.fillStyle=cream;g.fillRect(0,0,1000,h);
  g.fillStyle='#be5126';
  for(let i=-100;i<1050;i+=115){
   g.beginPath();g.moveTo(i,0);g.lineTo(i+57,0);g.lineTo(i+57-h*.75,h);g.lineTo(i-h*.75,h);g.fill()
  }
  for(const x of [80,920])for(const y of [12,h-12]){
   g.fillStyle='#493e30';g.beginPath();g.arc(x,y,4,0,Math.PI*2);g.fill()
  }
 }
 // Stagger the horses in depth. Their feet, boards and collision boxes
 // all share the same heading, including the one pushed into the drift.
 for(const [x,z,yaw,w,h] of [[-3.47,560.74,-.19,3.46,1.42],[-.12,561.46,.12,3.83,1.51],[3.36,560.31,.31,3.22,1.32]]){
  const {at,rod,box,plate}=frame(x,z,yaw);
  town.solids.owner.horse={yaw,w};
  town.solids.add('wall',x,z,w,1,yaw);
  for(const side of [-1,1]){
   const u=side*w*.42;
   for(const foot of [-.54,.54])rod([u,-.06,foot],[u,h,0],.094,0x43382b);
   box(u,.34,0,.09,.08,.8,iron);
   box(u,h,0,.18,.15,.24,iron);
   if(side===(x>1?1:-1)||w>3.8){
    box(u,h+.14,0,.21,.19,.14,0x713815);
    shape(...at(u,h+.21,.065),.197,.197,.13,lit(72),yaw,'head')
   }
  }
  for(const [y,d] of [[h-.16,.12],[h-.64,.29]]){
   box(0,y,d,w,.255,.085,0x655742);
   box(0,y+.144,d,w,.034,.103,snow);
   plate(y,w,.25,stripes,.68,d+.046)
  }
  if(w>3.8)plate(h-.38,1.65,.5,(g,H,text)=>{
   g.fillStyle=cream;g.fillRect(0,0,1000,H);
   g.strokeStyle=ironCSS;g.lineWidth=9;g.strokeRect(16,16,968,H-32);
   text('ROAD CLOSED',500,H*.53,146,ironCSS)
  },.71,.37)
 }
 const shield=frame(-6.67,560.82,-.11);
 town.solids.add('post',-6.67,560.82,.15,.15);
 shield.box(0,1.98,-.075,.095,4.05,.09,0x484e4b);
 shield.plate(2.94,1.3,1.34,(g,H,text)=>{
  g.beginPath();g.moveTo(35,95);g.lineTo(282,37);g.quadraticCurveTo(500,120,718,37);
  g.lineTo(965,95);g.bezierCurveTo(1030,592,888,844,500,991);g.bezierCurveTo(112,844,-30,592,35,95);g.closePath();g.clip();
  g.fillStyle=navy;g.fillRect(0,0,1000,H);g.fillStyle=red;g.fillRect(0,0,1000,315);
  g.lineWidth=48;g.strokeStyle=cream;g.stroke();g.fillStyle=cream;g.fillRect(0,309,1000,12);
  text('INTERSTATE',500,207,117);text('80',500,597,537)
 });
 shield.plate(3.87,1.17,.37,(g,H,text)=>{
  g.fillStyle=navy;g.fillRect(0,0,1000,H);text('WEST  ➜',500,H*.54,221)
 });
 // Cantilevered guide signs, on the right shoulder of each carriageway.
 for(const [x,z,yaw,route,top,bottom] of [
  [-96,571,-1.12,'WEST','Clearfield','DuBois'],
  [-170,583,1.12,'EAST','Lock Haven','Williamsport'],
  [292,571,-1.12,'EXIT  27','U.S. Naval','Research Annex']
 ]){
  const {box,rod,plate}=frame(x,z,yaw);
  Object.assign(town.solids.owner,{baseX:x-6*Math.cos(yaw)+.5*Math.sin(yaw),baseZ:z+6*Math.sin(yaw)+.5*Math.cos(yaw),y:1.3});
  const exit=route.startsWith('EXIT');
  box(6,5.54,-.5,.34,8.53,.34,0x343939);
  box(6,2,-.5,.82,1.6,.86,0x464847);
  for(const h of [8.56,9.55])box(1,h,-.5,10.7,.15,.24,0x383c3c);
  for(let j=0;j<10;j++)rod([6-j,8.56+j%2,-.5],[5-j,9.56-j%2,-.5],.093);
  rod([6,6.3,-.5],[3,8.56,-.5],.18);
  box(0,9,-.14,8.6,3.71,.25,0x343d39);
  box(0,10.91,-.1,8.67,.13,.38,snow);
  plate(9,8.6,3.7,(g,H,text)=>{
   g.fillStyle=green;g.fillRect(0,0,1000,H);
   g.lineWidth=7;g.strokeStyle=cream;g.beginPath();g.roundRect(10,10,980,H-20,22);g.stroke();
   text(exit?route:'I–80    '+route,420,76,68);
   text(top,420,194,111,cream,'bold Arial',737);
   text(bottom,420,329,112,cream,'bold Arial',737);
   g.translate(889,238);g.rotate(exit?Math.PI*.25:Math.PI);
   g.fillStyle=cream;g.fillRect(-14,-49,28,142);
   g.beginPath();g.moveTo(0,-100);g.lineTo(-63,-17);g.lineTo(63,-17);g.fill()
  },.81)
 }
 // A weathered two-colour travel poster facing the city across the median.
 const {box,rod,plate}=frame(-52,588.9,-.49);
 town.solids.owner.poster=true;
 for(const u of [-6,0,6]){
  box(u,5,-.45,.36,10,.36,iron);
  rod([u,.12,-2.16],[u,8.3,-.45],.21);
  box(u,5.08,1.06,.13,.13,2.4,iron);
  box(u,5.26,2.13,.76,.22,.46,iron);
  box(u,5.41,2.13,.6,.08,.36,lit(36))
 }
 box(0,8.8,-.21,16.64,6.64,.4,0x3f352c);
 box(0,12.19,-.21,16.74,.16,.54,snow);
 box(0,5.06,.38,16.69,.14,1.31,0x302b26);
 plate(8.8,16.24,6.24,(g,H,text)=>{
  g.fillStyle='#e3c38a';g.fillRect(0,0,1000,H);
  g.fillStyle='#c35e38';g.beginPath();g.arc(815,156,108,0,Math.PI*2);g.fill();
  for(let i=0;i<3;i++){
   g.fillStyle=['#9c9b72','#59776d','#264344'][i];g.beginPath();g.moveTo(0,H);
   for(let x=0;x<=1000;x+=4)g.lineTo(x,174+i*51+38*Math.sin(x*.009+i*1.7)+19*Math.cos(x*.014));
   g.lineTo(1000,H);g.fill()
  }
  for(let i=0;i<11;i++){
   const x=23+92*i;g.fillRect(x,222,9,97);
   g.beginPath();g.arc(x+50,272,44,Math.PI,Math.PI*2);g.lineTo(x+94,216);g.lineTo(x+6,216);g.fill()
  }
  text('Welcome to',254,60,58,'#803b30','italic Georgia');
  g.shadowColor='#162627';g.shadowOffsetX=3;g.shadowOffsetY=5;g.shadowBlur=5;
  text('B E L L H A V E N',494,152,111,'#fff5d5','bold Georgia',914);
  g.shadowBlur=g.shadowOffsetX=g.shadowOffsetY=0;
  text('P E N N S Y L V A N I A',500,344,35,cream)
  const shade=g.createLinearGradient(0,0,0,H);
  shade.addColorStop(0,'#181b2044');shade.addColorStop(1,'#ffdb9222');
  g.fillStyle=shade;g.fillRect(0,0,1000,H)
 },.79);
 town.solids.owner=prior
}

// Both the offline bake and the street rig follow these counter marks.
function counterBlocking(time){
 const t=time%32;
 const ramp=(a,b)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)};
 const beat=(a,b,c,d)=>ramp(a,b)-ramp(c,d);
 const next=beat(5,9.2,13,18.8),urn=beat(13,18.8,22,23.9);
 const till=beat(22,23.9,27.1,31.6);
 const offset=3.94*next-1.96*urn-3.93*till;
 const going=beat(4.65,5.52,8.67,9.4)+beat(26.9,27.7,31,31.76);
 const back=beat(12.7,13.5,18.2,19.04)+beat(21.82,22.53,23.49,24.09);
 const walk=going+back,step=offset*5.62;
 const pour=beat(.64,1.39,2.65,3.31)+beat(9.45,10.08,11.3,11.96);
 const talk=beat(3.15,3.62,4.55,4.96);
 const fill=beat(18.88,19.57,21,21.64),ring=beat(24.07,24.57,26.46,26.98);
 const nod=talk*(.5-.5*Math.cos(7.4*(t-3.15)));
 const forward=.14*walk-.096*pour-.225*fill;
 const reach=.186*pour+.15*fill;
 const towardUrn=beat(18.2,19.04,21.82,22.53);
 const towardTill=beat(23.49,24.09,26.9,27.7);
 const turn=-.52*going+2.52*back+1.74*towardUrn+1.02*towardTill;
 return {t,walk,step,pour,talk,fill,ring,nod,forward,reach,back,going,dx:offset+reach,dz:forward,turn}
}
