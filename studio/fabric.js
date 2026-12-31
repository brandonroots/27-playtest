// The cast patterns are ordinary skinned grids (hem first, anchors last).
// Keep the original skin as the tailor's moving reference. Only the active
// actor needs time steps. All distances and prop boxes are in actor metres.
const jacketEase={guest:.91,reader:.78,watchman:.67,patron:.56,present:.55,child:.58};
function fitFabric(actor){
 const {root,rig,height,garments}=actor,scale=height/1.82;

 const inverse=new T.Matrix4(),hipFrame=new T.Matrix4();
 const d=V(),offset=V(),center=V(),lateral=V(),outward=V();
 const rate={present:14,watchman:15,reader:15,patron:14,guest:15,child:13,driver:9,engineer:9,mother:8,matron:8,socialite:12}[actor.id]||10;
 const drapeScale=actor.id==='waitress'?1:scale;
 const slim=garments.some(g=>g.kind==='skirt');
 // Include the outside seam of wide trousers and the inward
 // offset of the narrower stance in the collision envelope.
 const clearance=legClearance(actor.id);
 const legs=[],capsules=[];
 const lap=V(),guide=V(),up=V(),axis=V();
 const arms=[];
 if(garments.some(g=>g.kind==='cape')){
  for(const side of ['Left','Right']){
   const chain=['UpperArm','LowerArm','Hand'].map(part=>rig.bones[side+part]);
   for(let j=0;j<2;j++)arms.push({start:chain[j],end:chain[j+1],a:V(),axis:V(),radius:(j?.079:.09)*scale})
  }
 }
 let seated=0,walking=false;
 // Filter hip travel and twist separately for the two fabrics. The sash
 // stays pinned while the free edges carry momentum through a reversal.
 const wool={x:0,v:0,yaw:0,spin:0},cotton={...wool};
 function follow(state,x,yaw,frequency,dt,reset){
  if(reset){
   state.x=x;state.yaw=yaw;state.v=state.spin=0;
   return
  }
  const drag=1+1.32*frequency*dt,accel=frequency*frequency*dt;
  state.v=(state.v+(x-state.x)*accel)/drag;
  state.spin=(state.spin+(yaw-state.yaw)*accel)/drag;
  state.x+=state.v*dt;
  state.yaw+=state.spin*dt
 }
 for(const side of ['Left','Right']){
  const chain=['UpperLeg','LowerLeg','Foot'].map(part=>{
   const key=side+part;
   return {bone:rig.bones[key],rest:rig.rest[key],p:V(),target:V()}
  });
  legs.push(...chain);
  for(let i=0;i<2;i++)capsules.push({a:chain[i].p,b:chain[i+1].p,axis:V(),radius:clearance*scale});
 }
 function collide(p,c){
  offset.subVectors(p,c.a);
  const t=Math.min(1,Math.max(0,offset.dot(c.axis)*c.inv));
  offset.addScaledVector(c.axis,-t);
  const r2=offset.lengthSq();
  if(r2>=c.radius*c.radius||r2<1e-12)return false;
  p.addScaledVector(offset,c.radius/Math.sqrt(r2)-1);
  return true
 }
 // Finite clearance on the nearest face of a prop, including the seat.
 function avoidBox(p,box){
  const a=box.min,b=box.max;
  const x=Math.min(p.x-a.x,b.x-p.x),y=Math.min(p.y-a.y,b.y-p.y),z=Math.min(p.z-a.z,b.z-p.z);
  const depth=Math.min(x,y,z)+.005*scale;
  if(depth<=0)return false;
  const k=x<=y&&x<=z?'x':y<=z?'y':'z';
  p[k]+=2*p[k]<a[k]+b[k]?-depth:depth;
  return true
 }
 function cut({mesh:skin,kind,columns,rows,closed}){
  const sleeve=kind==='sleeve',scarf=kind==='scarf',apron=kind==='apron',cape=kind==='cape';
  const lower=!sleeve&&!scarf;
  const shortCoat=kind==='coat'&&!!jacketEase[actor.id];
  const lapPanel=kind==='skirt'||kind==='coat';
  const bind=skin.geometry.attributes.position;
  if(bind.count!==columns*rows)throw Error('Unexpected grid for '+skin.name);
  const geometry=skin.geometry.clone();
  geometry.deleteAttribute('skinIndex');geometry.deleteAttribute('skinWeight');
  geometry.setAttribute('patternPosition',bind);
  const pos=geometry.attributes.position;
  pos.setUsage(T.DynamicDrawUsage);
  const material=tailoring();
  material.uniforms=skin.material.uniforms;
  material.defines.SIMULATED_WOOL=1;material.side=T.DoubleSide;
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.name=skin.name+' · cloth';
  skin.visible=false;root.add(mesh);

  // Transfer displacement, not positions, from a coarser sleeve cage.
  // The shaped cuffs and the elbow's bind-pose detail survive a deep bend.
  const stride=(n,min)=>[4,3,2,1].find(s=>n%s===0&&n/s>=min)||1;
  const sx=sleeve?stride(columns,10):1,sy=sleeve?stride(rows-1,10):1;
  const width=columns/sx,count=1+(rows-1)/sy;
  const nodes=[],links=[],warp=[];
  // Filter displacement relative to the cut, never the cut itself. This
  // keeps pleats and the coat opening intact when a single vertex catches.
  function fairRows(amount){
   for(const a of nodes)a.delta.subVectors(a.p,a.target);
   for(let i=0;i<nodes.length;i++){
    const a=nodes[i],j=i%width;
    if(!a.w||(!closed&&(j===0||j===width-1)))continue;
    const left=nodes[j?i-1:i+width-1],right=nodes[j===width-1?i-width+1:i+1];
    d.addVectors(left.delta,right.delta).multiplyScalar(.5).sub(a.delta);
    const gain=amount*ease(d.length()/scale,.002,.019);
    a.p.addScaledVector(d.clampLength(0,.016*scale),gain*a.w)
   }
  }
  function link(a,b,compliance){
   if(!a.w&&!b.w)return;
   const length=a.rest.distanceTo(b.rest);
   links.push({a,b,length,compliance,lambda:0});
   if(b===a.above){a.length=length;warp.push(links.at(-1))}
  }
  for(let r=0;r<count;r++)for(let j=0;j<width;j++){
   const index=r*sy*columns+j*sx,rest=V().fromBufferAttribute(bind,index);
   const u=r/(count-1);
   const w=sleeve?1-ease(u,.67,.92):u===1?0:1;
   const limit=scale*(cape?.038+.063*(1-u):sleeve?.006+.008*ease(u,0,.38):.034*(1-u));
   nodes.push({index,rest,w,limit,target:rest.clone(),p:rest.clone(),v:V(),prev:V(),delta:V(),
    normal:V(),memory:sleeve?1250:scarf?360:cape?160:55+76*u,hit:false,lap:V(),amount:0})
  }
  for(let r=count-1;r>=0;r--)for(let j=0;j<width;j++){
   const i=r*width+j,a=nodes[i],next=r*width+(j+1)%width;
   const across=closed||j+1<width;
   if(across)link(a,nodes[next],1e-6);
   if(closed||j+2<width)link(a,nodes[r*width+(j+2)%width],.00014);
   if(r+1===count)continue;
   a.above=nodes[i+width];
   link(a,a.above,5e-7);
   if(across){
    link(a,nodes[next+width],4e-5);
    link(nodes[next],a.above,4e-5)
   }
   if(r+2<count)link(a,nodes[i+2*width],.000105)
  }
  // A seated thigh lifts the waist seam and turns a vertical pattern
  // through a right angle. Guide the cloth around that bend before the
  // moving knee can swap sides with the front of a closed skirt.
  function guideLap(a,j){
   const top=nodes[nodes.length-width+j].rest;
   const across=top.x/Math.hypot(top.x,top.z);
   const face=top.z/Math.hypot(top.x,top.z);
   const front=ease(face,-.24,.78),back=1-ease(face,-.8,.22);
   const fall=(top.y-a.rest.y)/scale;
   const thigh=rig.rest.LeftUpperLeg.y-rig.rest.LeftLowerLeg.y;
   const length=.455-.133*face-.194*back+(thigh/scale-.409)*front;
   const run=Math.min(length,fall),fold=fall-run;
   const f=ease(fall,0,.26);
   const sink=back*Math.min(.104,.999*fall);
   const rise=(slim?.085:.11)*front;
   const z=top.z/scale+Math.sqrt(Math.max(0,run*run-sink*sink));
   const y=rise-sink-fold+f*(face*.017-.014);
   const x=top.x/scale+across*f*(slim?.04:.049);
   a.lap.set(x,y,z).multiplyScalar(scale).applyMatrix4(hipFrame);
   // Vary the slope of the lap continuously with the thigh pitch.
   a.lap.addScaledVector(up,lap.y*(run+top.z/scale)*front);
   if(rig.study){
    // Follow the outside of each bent thigh individually. The front
    // travels over the knees while the side seams drop beside the seat.
    const leg=across>0?0:3;
    const axis=guide.subVectors(legs[leg+1].target,legs[leg].target).normalize();
    // Ease the last stretch over the kneecap and then let it hang.
    // Count the depth already used by the jacket front. Otherwise
    // broad coats extend horizontally past the knees like a shelf.
    const jacket=!slim&&actor.id!=='traveler';
    const offsetZ=jacket?Math.max(0,top.z/scale-.04)*ease(face,.12,.9):0;
    const knee=thigh/scale-.105-offsetZ;
    const curl=Math.max(0,fall-knee);
    const bend=jacket?.084:.103;
    const theta=Math.min(Math.PI/2,curl/bend);
    // Leave slack when the knees separate during boarding.
    const slack=ease(legs[2].target.distanceTo(legs[5].target)/scale,.27,.41);
    const runToKnee=Math.min(fall,knee)+bend*Math.sin(theta);
    const along=runToKnee+slack*(Math.min(fall,.5)-runToKnee);
    const hang=bend*(1-Math.cos(theta))+Math.max(0,curl-bend*Math.PI/2);
    const depth=Math.max(0,axis.dot(outward));
    const slope=axis.dot(up);
    const frontWeight=ease(face,-.58,.6);
    const extension=ease(fall,0,.32);
    const sideShift=axis.dot(lateral)*along*frontWeight;
    const dz=(top.z/scale+along*depth)*frontWeight+(1-frontWeight)*top.z/scale;
    const pad=slim?.106:jacket?.123:.128;
    const dy=frontWeight*(along*slope+pad*depth)-(1-frontWeight)*Math.min(.145,fall);
    a.lap.set(x+sideShift+across*extension*(.025+.01*slack),dy-hang*frontWeight*(1-slack),dz).multiplyScalar(scale).applyMatrix4(hipFrame);
   }
   a.amount=seated;
   if(!a.w){
    a.target.lerp(a.lap,seated);
    // Lift the cut edge over the rotated trouser cap on a high step.
    a.hit=false;
    for(const c of capsules){
     offset.subVectors(a.target,c.a);
     offset.addScaledVector(c.axis,-clamp(offset.dot(c.axis)*c.inv));
     const gap=c.radius*c.radius-offset.lengthSq();
     if(gap<=0)continue;
     const y=offset.dot(up);
     // A narrow jacket can graze the spherical cap of the thigh.
     // Lifting a single pin can pull the entire seam up by 6 cm.
     // Ease outward at the seat instead, blending back to a lifted
     // pattern when seated or when the knee is high.
     const seat=shortCoat&&rig.study?1-ease(lap.dot(up),-.82,-.52):0;
     if(seat){
      const push=Math.sqrt(offset.lengthSq()+gap)-offset.length();
      a.target.addScaledVector(offset.normalize(),seat*push)
     }
     a.target.addScaledVector(up,(1-seat)*(Math.sqrt(y*y+gap)-y));
     a.hit=true
    }
   }
  }
  function targets(reset){
   let j=0;
   for(const a of nodes){
    skin.applyBoneTransform(a.index,a.target.copy(a.rest));
    if(lapPanel)guideLap(a,j++%width);
    if(walking&&lapPanel){
     const drop=1-Math.floor(a.index/columns)/(rows-1);
     const free=actor.id==='waitress'?ease(1.056-a.rest.y,.08,.62):.76*ease(drop,.17,1);
     const twist=wool.yaw-rig.bones.Hips.rotation.y;
     a.target.x+=free*(a.rest.x+wool.x+wool.yaw*a.rest.z-a.target.x);
     a.target.z-=free*twist*a.rest.x
    }
    if(cape&&rig.study){
     // The nurse's cape swings behind the chair as her hips fold.
     // Open both front edges clear of the skirt and leave slack at the neck.
     const fall=ease(1.51-a.rest.y/scale,.12,.85);
     const side=a.rest.x/Math.hypot(a.rest.x,a.rest.z);
     const gather=Math.max(seated,ease((rig.rest.Hips.y-rig.bones.Hips.position.y)/scale,.065,.27));
     const turn=ease(Math.abs(rig.bones.Spine.rotation.x)+Math.abs(rig.bones.Hips.rotation.y),.025,.12);
     a.target.addScaledVector(lateral,scale*fall*side*(.026*turn+.109*gather));
     a.target.addScaledVector(outward,-scale*fall*(.017+.067*turn+.136*gather));
     a.target.addScaledVector(up,scale*fall*.15*gather)
    }
    if(reset||!a.w){a.p.copy(a.target);a.v.set(0,0,0);if(a.w&&a.amount)a.p.lerp(a.lap,a.amount)}
   }
   if(sleeve)for(let i=0;i<nodes.length;i+=width){
    center.set(0,0,0);
    for(let j=i;j<i+width;j++)center.add(nodes[j].target);
    center.multiplyScalar(1/width);
    for(let j=i;j<i+width;j++)nodes[j].normal.subVectors(nodes[j].target,center).normalize()
   }
   if(scarf)for(const a of nodes)a.normal.set(0,0,Math.sign(a.rest.z)).transformDirection(hipFrame)
  }
  function integrate(dt,boxes){
   const damping=Math.exp(-dt*(sleeve?14:walking&&apron?10:rig.study?(cape?10:8.5):7)),dt2=dt*dt,inv=1/dt2;
   for(const a of nodes){
    if(!a.w)continue;
    a.hit=false;a.prev.copy(a.p);
    a.p.addScaledVector(a.v,dt*damping);
    a.p.y-=9.81*dt2*a.w;
    const memory=walking&&lapPanel?a.memory+95*ease(.94-a.rest.y/drapeScale,0,.54):a.memory;
    a.p.lerp(a.target,1-a.w/(1+dt2*memory));
    if(walking&&lapPanel){
     // Resist lateral shear near the free hem. Keep depth unconstrained
     // so the knees can lift the front and draw folds behind the stride.
     const free=ease(.90-a.rest.y/drapeScale,0,.44);
     a.p.x+=(a.target.x-a.p.x)*free*dt2*380
    }
   }
   // XPBD with unit particle masses. Accumulate the Lagrange multipliers
   // over the iterations of one substep, alternating traversal direction.
   for(const l of links)l.lambda=0;
   for(let pass=0;pass<(lower?7:4);pass++){
    for(let k=0;k<links.length;k++){
     const l=links[pass%2?links.length-1-k:k],{a,b}=l;
     const length=d.subVectors(a.p,b.p).length();
     if(length<1e-7)continue;
     const alpha=l.compliance*inv;
     const dl=(l.length-length-alpha*l.lambda)/(a.w+b.w+alpha);
     l.lambda+=dl;
     a.p.addScaledVector(d,dl*a.w/length);
     b.p.addScaledVector(d,-dl*b.w/length)
    }
    if(rig.study&&(pass===1||pass===3)){
     fairRows(sleeve?.31:apron?.23:.38)
    }
    // Work downwards from each pin. Let the cloth ride up a knee, but
    // don't feed more yardage into a warp strand when the stance widens.
    for(let i=nodes.length-1;i>=0;i--){
     const a=nodes[i],p=a.p;
     if(!a.w)continue;
     for(const box of boxes)if(avoidBox(p,box))a.hit=true;
     if(lower){
      if(a.amount)p.lerp(a.lap,.68*a.amount);
      for(const c of capsules)if(collide(p,c))a.hit=true;
      if(cape){
       // The open front parts behind a reaching elbow.
       for(const c of arms)if(collide(p,c))a.hit=true;
       d.subVectors(p,a.target).clampLength(0,a.limit);
       p.copy(a.target).add(d)
      }
      if(kind==='coat'&&(i%width===0||i%width===width-1)){
       const side=i%width?1:-1;
       const span=side*d.subVectors(p,center).dot(lateral);
       if(span<-.006*scale)p.addScaledVector(lateral,-side*(span+.006*scale))
      }
      if(a.layer){
       // Rewrap over the rising waistline instead of driving the white
       // apron into the skirt as the top of the thigh rolls forward.
       const {col,x,rows,anchor,drop}=a.layer;
       const top=skirt.nodes.length/skirt.width-1;
       const seamIndex=skirt.width*top;
       const edge=guide.copy(skirt.nodes[seamIndex+col].p).lerp(skirt.nodes[seamIndex+(col+1)%skirt.width].p,x);
       const lift=offset.subVectors(edge,center).dot(up)-(rig.study?skirt.nodes[seamIndex+col].rest.y-rig.rest.Hips.y:0);
       const roll=rig.study?seated:Math.max(ease(lift/scale,0,.043),ease(lap.y,-.76,-.54));
       edge.addScaledVector(up,.052*scale*roll).addScaledVector(outward,(rig.study?.012:.042)*scale);
       const rise=anchor.p.distanceTo(edge);
       if(drop>rise){
        const h=top-(drop-rise)*rows*(rig.study?1:.88);
        const row=Math.max(0,Math.min(Math.floor(h),top-1));
        const i=row*skirt.width+col,j=row*skirt.width+(col+1)%skirt.width;
        d.copy(skirt.nodes[i].p).lerp(skirt.nodes[j].p,x);
        offset.copy(skirt.nodes[i+skirt.width].p).lerp(skirt.nodes[j+skirt.width].p,x);
        d.lerp(offset,h-row);
        axis.subVectors(skirt.nodes[j].p,skirt.nodes[i].p);
        const normal=guide.subVectors(offset,skirt.nodes[i].p).cross(axis).normalize();
        if(normal.dot(outward)<-.5)normal.copy(outward);
        normal.lerp(outward,.22*(1-roll)).lerp(up,roll*.55).normalize();
        d.addScaledVector(normal,(rig.study?.012+.035*roll:.032+.019*roll)*scale);
        // The fitted bodice extends past the skirt under the sash.
        if(rig.study)d.addScaledVector(outward,.010*(1-ease(drop,.025,.10))*(1-roll));
        if(walking){
         // Allow the apron to slide over the dress and lift away from it.
         // Constrain penetration along the skirt normal, leaving the
         // lateral motion and folds to the apron’s own XPBD links.
         const free=ease(drop,.06,.32);
         const slip=cotton.x-rig.bones.Hips.position.x+
          (cotton.yaw-rig.bones.Hips.rotation.y)*a.rest.z;
         // A small, soft gather from the two apron ties.
         const v=(a.index%width)/(width-1);
         const ripple=Math.sin(5*Math.PI*v+cotton.spin*.35)*.004;
         d.addScaledVector(lateral,free*slip*.28);
         d.addScaledVector(normal,free*(.012+ripple+.016*Math.abs(cotton.v)));
         const pull=.82*(1-free)**3;
         p.lerp(d,pull+(1-pull)*(1-Math.exp(-75*dt2)));
         const gap=offset.subVectors(p,d).dot(normal);
         if(gap<-.002)p.addScaledVector(normal,-.002-gap)
        }else p.lerp(d,.82);
       }else{
        d.copy(anchor.p).lerp(edge,drop/rise);
        d.addScaledVector(outward,Math.sin(Math.PI*drop/rise)*.011*scale);
        p.lerp(d,.73)
       }
      }
      const above=a.above.p;
      if(lapPanel&&a.amount<.01)p.y=Math.min(p.y,above.y-.002*scale);
      if(lapPanel){
       // If a knee is crowding the vertex, turn the strand tangent to
       // the collision surface before enforcing the warp length. A radial
       // push alone would be undone by the following stretch limit.
       for(const c of capsules){
        offset.subVectors(p,c.a);
        offset.addScaledVector(c.axis,-clamp(offset.dot(c.axis)*c.inv));
        if(offset.lengthSq()>c.radius*c.radius*1.02)continue;
        offset.normalize();
        const gap=d.subVectors(above,c.a).dot(offset)-Math.max(0,c.axis.dot(offset))-c.radius;
        if(gap>0)continue;
        axis.subVectors(p,above);
        axis.addScaledVector(offset,-axis.dot(offset));
        const lift=Math.min(-gap,a.length);
        axis.setLength(Math.sqrt(Math.max(0,a.length*a.length-lift*lift)));
        p.copy(above).add(axis).addScaledVector(offset,lift)
       }
      }
      const length=d.subVectors(p,above).length(),max=a.length*1.023;
      if(length>max)p.copy(above).addScaledVector(d,max/length)
     }else{
      // Reserve a thin air gap around the arm. Scarves can float off
      // the chest or back, but shouldn't fold into the torso.
      d.subVectors(p,a.target).clampLength(0,a.w*a.limit);
      d.addScaledVector(a.normal,Math.max(0,-.004*scale-d.dot(a.normal)));
      p.copy(a.target).add(d)
     }
    }
   }
   if(rig.study&&lapPanel&&(actor.id==='waitress'||actor.id==='traveler'||actor.id==='socialite'))for(const a of nodes)for(const c of capsules)collide(a.p,c);
   for(const a of nodes)if(a.w){
    a.v.subVectors(a.p,a.prev).multiplyScalar((a.hit?.78:1)/dt).clampLength(0,3.4*scale)
   }
  }
  function render(){
   if(sx===1&&sy===1){
    for(const a of nodes)pos.setXYZ(a.index,a.p.x,a.p.y,a.p.z)
   }else{
    for(const a of nodes)a.delta.subVectors(a.p,a.target);
    for(let i=0;i<bind.count;i++){
     const r=Math.floor(i/columns),j=i%columns,x=j%sx/sx,y=r%sy/sy;
     const a=Math.floor(r/sy)*width+Math.floor(j/sx),b=j>=columns-sx?a-width+1:a+1;
     skin.applyBoneTransform(i,d.fromBufferAttribute(bind,i));
     d.addScaledVector(nodes[a].delta,(1-x)*(1-y)).addScaledVector(nodes[b].delta,x*(1-y));
     if(y)d.addScaledVector(nodes[a+width].delta,(1-x)*y).addScaledVector(nodes[b+width].delta,x*y);
     pos.setXYZ(i,d.x,d.y,d.z)
    }
   }
   pos.needsUpdate=true;geometry.computeVertexNormals()
  }
  return {mesh,nodes,links,warp,width,kind,lower,targets,integrate,render,block:skin.geometry.userData.block}
 }
 const panels=garments.map(cut).sort((a,b)=>Number(a.kind==='apron')-Number(b.kind==='apron'));
 // A waist apron lies outside the skirt. Follow the nearest column of
 // the underskirt instead of simulating a second layer through the first.
 const skirt=panels.find(p=>p.kind==='skirt');
 if(skirt)for(const apron of panels.filter(p=>p.kind==='apron')){
  const {width,nodes}=skirt;
  let j=0;
  for(const a of apron.nodes){
   const u=(Math.atan2(-a.rest.x*.705,a.rest.z)/(2*Math.PI)+1)%1*width;
   const anchor=apron.nodes.at(-apron.width+(j++%apron.width));
   const col=Math.floor(u);
   a.layer={col,x:u-col,anchor,drop:anchor.rest.y-a.rest.y,rows:(nodes.length/width-1)/(nodes.at(-1).rest.y-nodes[0].rest.y)}
  }
 }
 let initial=true,wire;
 function step(dt,reset=false,colliders=[],gait=false){
  reset=initial||reset;initial=false;
  if(!(dt>0))dt=1/90;
  inverse.copy(root.matrixWorld).invert();
  hipFrame.multiplyMatrices(inverse,rig.bones.Hips.matrixWorld);
  lateral.set(1,0,0).transformDirection(hipFrame);
  outward.set(0,0,1).transformDirection(hipFrame);
  for(const j of legs){
   j.target.setFromMatrixPosition(j.bone.matrixWorld).applyMatrix4(inverse);
   // The narrow pencil skirt has an inset stocking seam. Follow that
   // offset in bone space, including when the legs turn out.
   if(actor.id==='socialite'){
    axis.set(-Math.sign(j.rest.x)*.013*scale,0,0);
    guide.copy(axis).applyMatrix4(j.bone.matrixWorld).applyMatrix4(inverse);
    j.target.copy(guide)
   }
  }
  up.set(0,1,0).transformDirection(hipFrame);
  lap.subVectors(legs[1].target,legs[0].target).add(legs[4].target).sub(legs[3].target).normalize();
  seated=ease(lap.dot(up),-.57,-.11)*ease(lap.dot(outward),.35,.77);
  for(const c of arms){
   c.a.setFromMatrixPosition(c.start.matrixWorld).applyMatrix4(inverse);
   c.axis.setFromMatrixPosition(c.end.matrixWorld).applyMatrix4(inverse).sub(c.a);
   c.inv=1/Math.max(1e-9,c.axis.lengthSq())
  }
  if(actor.id==='waitress'){
   // Let the skirt hang close at rest. Give the thigh extra clearance
   // as it swings away from vertical, including opposing strides.
   let tilt=0;
   for(const i of [0,3])tilt=Math.max(tilt,1+axis.subVectors(legs[i+1].target,legs[i].target).normalize().dot(up));
   const radius=.060+.012*ease(tilt,.001,.009);
   for(const c of capsules)c.radius=rig.study?radius:clearance*scale
  }
  if(actor.id==="socialite")for(const c of capsules)c.radius=(rig.study?.071:clearance)*scale;
  if(actor.id==="traveler")for(const c of capsules)c.radius=rig.study?.133:clearance;
  for(const j of legs)j.p.copy(j.target);
  for(const c of capsules)c.inv=1/Math.max(1e-9,c.axis.subVectors(c.b,c.a).lengthSq());
  const moving=gait&&rig.study&&actor.id!=='traveler';
  if(moving){
   const x=rig.bones.Hips.position.x,yaw=rig.bones.Hips.rotation.y;
   // A hip-length jacket follows the waist more closely than a long coat.
   follow(wool,x,yaw,rate,dt,reset||!walking);
   follow(cotton,x,yaw,7.5,dt,reset||!walking)
  }
  walking=moving;
  for(const panel of panels)panel.targets(reset);
  center.setFromMatrixPosition(hipFrame);
  // On a seek, sweep the leg capsules from bind to the new pose so the
  // cloth starts on the correct side of the knees even in a deep squat.
  const warm=reset?10:0;
  for(let k=0;k<=warm;k++){
   if(warm&&seated<=.8){
    for(const j of legs)j.p.subVectors(j.rest,rig.rest.Hips).applyMatrix4(hipFrame).lerp(j.target,k/warm);
    for(const c of capsules)c.inv=1/Math.max(1e-9,c.axis.subVectors(c.b,c.a).lengthSq())
   }
   for(const panel of panels)if(panel.lower||k===warm)panel.integrate(reset?1/90:dt,colliders)
  }
  if(reset)for(const panel of panels)for(const a of panel.nodes)a.v.set(0,0,0)
 }
 function debug(group){
  const links=panels.flatMap(p=>p.warp);
  const geometry=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(new Float32Array(links.length*6),3);
  geometry.setAttribute('position',pos);
  const lines=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xe7bb6d,transparent:true,opacity:.36,depthTest:false,depthWrite:false}));
  lines.renderOrder=8;lines.frustumCulled=false;group.add(lines);
  wire=()=>{
   if(!group.visible)return;
   let i=0;
   for(const {a,b} of links){a.p.toArray(pos.array,i);b.p.toArray(pos.array,i+3);i+=6}
   pos.needsUpdate=true
  }
 }
 function render(){for(const p of panels)p.render();if(wire)wire()}
 function metrics(){
  let maxStretch=0,maxSpeed=0,hemGap=0,contacts=0,particles=0;
  for(const {nodes,warp,width,kind,lower} of panels){
   particles+=nodes.length;
   if(lower)for(const l of warp)maxStretch=Math.max(maxStretch,l.a.p.distanceTo(l.b.p)/l.length);
   for(const a of nodes){maxSpeed=Math.max(maxSpeed,a.v.length());if(a.hit)contacts++}
   if(kind==='coat')hemGap=nodes[0].p.distanceTo(nodes[width-1].p)
  }
  return {maxStretch,maxSpeed,hemGap,contacts,particles}
 }
 // Raise the skirt attachment to the new pelvis. Keep the hem and
 // apron ties registered with the dress, and recut the XPBD rest lengths.
 function refit(active,lift=0){
  for(const p of panels){
   const panel=p.kind==='skirt'||p.kind==='coat'||p.kind==='apron';
   if(!panel&&!p.block)continue;
   const bind=p.mesh.geometry.attributes.patternPosition;
   if(!p.stock)p.stock=bind.array.slice();
   bind.array.set(p.stock);
   if(active&&lift&&p.block&&!panel){
    // Keep the cuff centred on the wrist throughout pronation. Sleeve
    // caps follow the clavicle, even for raised-arm poses.
    // Preserve the stance-specific sweep of the cape and trailing
    // scarves. Smooth along the grain while retaining folds across it.
    if(p.kind==='sleeve')bind.array.set(p.block);
    else for(let i=0;i<bind.count;i++){
     const row=Math.floor(i/p.width),rows=bind.count/p.width;
     for(const d of [0,2]){
      let sum=0,total=0;
      for(let r=Math.max(0,row-3);r<=Math.min(rows-1,row+3);r++){
       const w=4-Math.abs(row-r),j=3*(r*p.width+i%p.width)+d;
       sum+=w*(p.stock[j]-p.block[j]);total+=w
      }
      const j=3*i+d;
      bind.array[j]=p.block[j]+sum/total
     }
    }
    if(p.kind==='sleeve')for(let i=0;i<bind.count;i++){
     const y=bind.getY(i)/scale;
     const side=bind.getX(i)>0?'Left':'Right';
     const elbow=rig.rest[side+'LowerArm'],wrist=rig.rest[side+'Hand'];
     const t=ease(y,.87,1.17);
     const cx=wrist.x+(elbow.x-wrist.x)*t;
     const dz=(wrist.z-elbow.z)*.1*Math.sin(Math.PI*t);
     const fit=1-.09*(1-ease(y,.872,.96));
     // Keep the wrist centre, easing the outer sleeve into the coat.
     const j=3*i;
     const room=.62*ease(y,.88,1.16);
     const easeOut={matron:.012,reader:.011,watchman:.008,physicist:.007,guest:.006,child:.006}[actor.id]||0;
     bind.setX(i,bind.getX(i)+room*(p.stock[j]-p.block[j])+Math.sign(cx)*easeOut*ease(y,.871,1.04)*(1-ease(y,1.35,1.49)));
     bind.setXYZ(i,cx+(bind.getX(i)-cx)*fit,bind.getY(i),bind.getZ(i)+dz)
    }
   }
   if(active&&panel)for(let i=0;i<bind.count;i++){
    const y=bind.getY(i);
    if(lift){
     // Fair the cut along each vertical seam. Local contour corrections
     // from a single painted view can create deep shelves in profile.
     const rows=bind.count/p.width,row=Math.floor(i/p.width);
     const radius=actor.id==='mother'||actor.id==='matron'?5:3;
     let x=0,z=0,sum=0;
     for(let r=Math.max(0,row-radius);r<=Math.min(rows-1,row+radius);r++){
      const j=3*(r*p.width+i%p.width),w=1+radius-Math.abs(row-r);
      x+=w*p.stock[j];z+=w*p.stock[j+2];sum+=w
     }
     const blend=actor.id==='nurse'?.38:actor.id==='socialite'?.55:.92;
     if(row<rows-1){
      bind.setX(i,bind.getX(i)*(1-blend)+blend*x/sum);
      bind.setZ(i,bind.getZ(i)*(1-blend)+blend*z/sum)
     }
     // Blend each meridian back toward its ungraded pattern, especially
     // near the pin row and on the small amount of fabric below a belt.
     const u=row/(rows-1);
     const mix=(actor.id==='socialite'?.04:.12)+.46*ease(u,.61,1);
     const j=3*i;
     bind.setX(i,bind.getX(i)*(1-mix)+mix*p.block[j]);
     bind.setZ(i,bind.getZ(i)*(1-mix)+mix*p.block[j+2]);
     bind.setY(i,y+lift*u*u);
     if(p.kind==='coat'&&!!jacketEase[actor.id]){
      // Short jackets have little spare length to absorb abrupt changes
      // of diameter. Cut a continuous sweep down from the pinned seat.
      const gain=jacketEase[actor.id];
      const top=3*((rows-1)*p.width+i%p.width);
      const drape=1+(1-u)*(actor.id==='present'?.105:.055);
      for(const d of [0,2]){
       const edge=.42*p.stock[top+d]+.58*p.block[top+d];
       bind.array[j+d]+=gain*(edge*drape-bind.array[j+d])
       if(d===2&&(actor.id==='guest'||actor.id==='reader')){
        bind.array[j+d]-=.011*scale*ease(-bind.array[j+d]/scale,.015,.096)
       }
      }
     }else if(actor.id==='socialite'){
      bind.setZ(i,bind.getZ(i)*(1+.18*(1-u))+.009*(1-u));
      bind.setX(i,bind.getX(i)*(.96+.04*u))
     }else if(actor.id==='mother'){
      // Ease out the excess fabric behind the small of the back.
      bind.setZ(i,bind.getZ(i)+.036*Math.sin(Math.PI*u)*ease(-bind.getZ(i),.025,.14))
     }
     continue
    }
    if(p.kind==='coat'){
     bind.setY(i,y+(rig.rest.Hips.y-.91)*Math.floor(i/p.width)/(bind.count/p.width-1));
     continue
    }
    // Fit an A-line around both thigh capsules, easing into the waist.
    const u=Math.floor(i/p.width)/(bind.count/p.width-1);
    if(p.kind==='apron'){
     const v=2*(i%p.width)/(p.width-1)-1;
     const corner=ease(Math.abs(v),.56,1)*(1-ease(u,0,.23));
     const w=.104+.015*(1-u)-.019*corner;
     const h=.725*(1-u)+u*1.063+.025*corner;
     bind.setXYZ(i,-v*w,h,.097+.041*(1-u)-.052*v*v);
     continue
    }
    const theta=2*Math.PI*(i%p.width)/p.width;
    const waist=ease(u,.80,1),pleat=.002*Math.cos(10*theta)*(1-u);
    const width=.196*(1-u)+.1695*u-.051*waist+pleat;
    const depth=.18*(1-u)+.08375*u-.02775*waist-.0175*ease(u,.42,.83)*(1-waist)+pleat;
    bind.setXYZ(i,-Math.sin(theta)*width,
      .42875*(1-u)+1.056*u+(.0095*Math.cos(theta)+.0005*Math.sin(theta)**2)*(1-u),
      Math.cos(theta)*depth+.0125-.0135*u+.005*waist-.0035*ease(u,.09,.38)*(1-ease(u,.61,.85)))
   }
   bind.needsUpdate=true;
   for(const n of p.nodes)n.rest.fromBufferAttribute(bind,n.index);
   for(const l of p.links)l.length=l.a.rest.distanceTo(l.b.rest);
   for(const l of p.warp)l.a.length=l.length;
   if(p.kind==='apron')for(const n of p.nodes){
    // Keep apron columns on the same skirt meridian from sash to hem.
    const v=2*(n.index%p.width)/(p.width-1)-1;
    const angle=active?v*(.86+.15*ease(n.rest.y,.91,1.063)-.12*ease(Math.abs(v),.60,1)*(1-ease(n.rest.y,.75,.82))):Math.atan2(-n.rest.x*.705,n.rest.z);
    const u=(angle/(2*Math.PI)+1)%1*skirt.width;
    const col=Math.floor(u);
    Object.assign(n.layer,{col,x:u-col,drop:n.layer.anchor.rest.y-n.rest.y,
     rows:(skirt.nodes.length/skirt.width-1)/(skirt.nodes.at(-1).rest.y-skirt.nodes[0].rest.y)})
   }
  }
  initial=true
 }
 return {step,render,debug,metrics,panels,refit}
}
