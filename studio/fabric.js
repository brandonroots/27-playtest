// The cast patterns are ordinary skinned grids (hem first, anchors last).
// Keep the original skin as the tailor's moving reference. Only the active
// actor needs time steps. All distances and prop boxes are in actor metres.
const jacketEase={guest:.91,reader:.78,watchman:.67,patron:.56,present:.55,child:.58};
// Bend compliance multiplier, air damping per second, fraction of
// velocity lost on contact at the 90 Hz reference step.
const clothResponse={
 wool:{bend:.88,drag:9.4,loss:.27},
 suiting:{bend:.76,drag:10,loss:.23},
 skirt:{bend:1.14,drag:8.1,loss:.19},
 linen:{bend:1.32,drag:9.6,loss:.25},
 scarf:{bend:1.48,drag:8,loss:.20},
 cape:{bend:1.08,drag:10,loss:.24},
 sleeve:{bend:.92,drag:14,loss:.24}
};
function fitFabric(actor){
 const {root,rig,height,garments}=actor,scale=height/1.82;

 const inverse=new T.Matrix4(),hipFrame=new T.Matrix4();
 let cushion;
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
 let reachOpen=0;
 if(garments.some(g=>g.kind==='cape')){
  for(const side of ['Left','Right']){
   const chain=['UpperArm','LowerArm','Hand'].map(part=>rig.bones[side+part]);
   for(let j=0;j<2;j++)arms.push({start:chain[j],end:chain[j+1],a:V(),axis:V(),radius:(j?.079:.09)*scale})
   arms.push({start:chain[2],end:rig.bones[side+'Grip'],a:V(),axis:V(),radius:.082*scale,glove:true})
  }
 }
 let seated=0,walking=false,apronTurn=0,kneeFold=0;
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
 function avoidBox(p,box,padding=.005*scale){
  const a=box.min,b=box.max;
  const x=Math.min(p.x-a.x,b.x-p.x),y=Math.min(p.y-a.y,b.y-p.y),z=Math.min(p.z-a.z,b.z-p.z);
  const depth=Math.min(x,y,z)+padding;
  if(depth<=0)return false;
  const k=x<=y&&x<=z?'x':y<=z?'y':'z';
  p[k]+=2*p[k]<a[k]+b[k]?-depth:depth;
  return true
 }
 function cut({mesh:skin,kind,columns,rows,closed}){
  const sleeve=kind==='sleeve',scarf=kind==='scarf',apron=kind==='apron',cape=kind==='cape';
  const lower=!sleeve&&!scarf;
  const trailing=scarf&&actor.id==='driver';
  const shortCoat=kind==='coat'&&!!jacketEase[actor.id];
  const fabric=clothResponse[apron?'linen':shortCoat?'suiting':kind]||clothResponse.wool;
  const apronSkirt=kind==='skirt'&&actor.id==='waitress';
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
    normal:V(),hold:.68,memory:sleeve?1250:scarf?360:cape?160:55+76*u,hit:false,lap:V(),amount:0})
  }
  for(let r=count-1;r>=0;r--)for(let j=0;j<width;j++){
   const i=r*width+j,a=nodes[i],next=r*width+(j+1)%width;
   const across=closed||j+1<width;
   if(across)link(a,nodes[next],1e-6);
   if(closed||j+2<width)link(a,nodes[r*width+(j+2)%width],.00014*fabric.bend);
   if(r+1===count)continue;
   a.above=nodes[i+width];
   link(a,a.above,5e-7);
   if(across){
    link(a,nodes[next+width],4e-5);
    link(nodes[next],a.above,4e-5)
   }
   if(r+2<count)link(a,nodes[i+2*width],.000105*fabric.bend)
  }
  // A turned hem resists scalloping across the grain. Let vertical
  // pleats close more easily along a skirt than on a short wool jacket.
  // Cache the moving compliance separately to preserve the still fitting.
  if(lapPanel||apron){
   for(const l of links){
    const row=Math.floor(l.a.index/columns);
    const sameRow=row===Math.floor(l.b.index/columns);
    if(l.compliance<.00005)continue; // preserve warp, weft and shear
    const hem=1-ease(row,0,3);
    const stiffness=shortCoat?.83:apron?1.18:slim?1.11:.94;
    l.moving=l.compliance*(sameRow?stiffness*(1-.46*hem):shortCoat?.79:.89)
   }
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
    // A single continuous lap across both legs. At the centre seam,
    // average their directions rather than jumping to the other knee.
    const seam=ease(Math.abs(across),0,.37);
    const sideShift=(axis.dot(lateral)*seam+lap.dot(lateral)*(1-seam))*along*frontWeight;
    const dz=(top.z/scale+along*depth)*frontWeight+(1-frontWeight)*top.z/scale;
    const pad=slim?.106:jacket?.123:.128;
    const dy=frontWeight*(along*slope+pad*depth)-(1-frontWeight)*Math.min(.145,fall);
    const gather=ease(fall,.025,.16)*(1-ease(fall,.32,.55));
    const pleat=gather*Math.sin(37*fall+4*face);
    const sideFold=pleat*(1-Math.abs(face));
    const spread=across*(extension*(.012+.01*slack)+.009*sideFold);
    a.lap.set(x+sideShift+spread,dy-hang*frontWeight*(1-slack)+.005*pleat,
      dz).multiplyScalar(scale).applyMatrix4(hipFrame);
    if(shortCoat&&cushion?.chair){
     // Let the short jacket turn down onto the thighs beyond the waist
     // seam. The extra clearance at the pinned row tapers to the trouser
     // contact surface instead of holding the whole panel above the lap.
     const drape=ease(face,.14,.83)*ease(fall,0,.146);
     a.lap.addScaledVector(up,(actor.id==='guest'?-.065:-.038)*scale*drape);
     a.lap.addScaledVector(outward,(actor.id==='guest'?-.028:-.013)*scale*drape);
    }
    a.hold=.68;
    if(cushion&&face<.22){
     // Ease the back panel over the seat bone and under the thigh.
     // A compressed vertical stack here makes the rear folds intersect.
     const roll=ease(-face,-.22,.50);
     const shelf=cushion.max.y+scale*(.008+.003*pleat);
     const depthAtSeat=Math.min(top.z,-(capsules[0].radius+.041*scale)*ease(-face,0,.74));
     const bendStart=guide.set(top.x,0,depthAtSeat).applyMatrix4(hipFrame);
     const h=Math.max(.05,(bendStart.y-shelf)/scale);
     const radius=Math.min(.064,h*.65);
     const turn=Math.max(0,fall-h+radius);
     const angle=Math.min(Math.PI/2,turn/radius);
     const forward=radius*(1-Math.cos(angle))+Math.max(0,turn-radius*Math.PI/2);
     const down=Math.min(fall,h-radius)+radius*Math.sin(angle);
     bendStart.addScaledVector(outward,scale*forward*.87);
     bendStart.addScaledVector(lateral,scale*across*extension*.062);
     bendStart.y-=scale*down;
     a.lap.lerp(bendStart,roll);
     a.hold+=.25*roll
    }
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
     let lift=Math.sqrt(y*y+gap)-y;
     if(waist&&rig.study){
      // On the cab sill a steeply raised thigh moves the nearest point
      // along its axis as a pin lifts. Solve for the exit from the
      // tilted cylinder instead of the sphere at the old contact.
      const slope=c.axis.dot(up);
      const side=1-slope*slope*c.inv;
      if(slope>0&&side>.12&&offset.dot(c.axis)>-1e-8){
       lift=Math.min(.265,(Math.sqrt(y*y+side*gap)-y)/side)
      }
     }
     a.target.addScaledVector(up,(1-seat)*lift);
     a.hit=true
    }
   }
  }
  // Carry the trailing panel on the same four bones as the back of
  // the Blender coat (build.py spine). Keep Original's weights intact.
  const stock=trailing&&skin.geometry.attributes;
  const indices=trailing&&stock.skinIndex.clone(),weights=trailing&&stock.skinWeight.clone();
  const yarn=trailing&&geometry.attributes.dye.array.slice();
  const fringe=trailing&&new T.BufferAttribute(geometry.index.array.filter((_,i)=>
    i>=6*(width-1)||Math.floor(i/6)%2===0),1);
  function fitScarf(active){
   if(!trailing)return;
   const {skinIndex,skinWeight}=stock;
   // Split the last row into seven short fringes. They remain
   // part of the same simulated panel, including in the baked walk.
   const dye=geometry.attributes.dye;
   dye.array.set(yarn);
   if(active){
    geometry.setIndex(fringe);
    for(let i=0;i<dye.count;i++){
     const shade=.70+.115*Math.cos(12*Math.PI*(i%width)/(width-1));
     for(let j=0;j<3;j++)dye.array[i*3+j]*=shade
    }
   }else geometry.setIndex(skin.geometry.index);
   dye.needsUpdate=true;
   const bones=['Hips','Spine','Chest','Neck'].map(k=>rig.skeleton.bones.indexOf(rig.bones[k]));
   if(!active){skinIndex.copy(indices);skinWeight.copy(weights);return}
   for(const a of nodes){
    const y=a.rest.y/scale,j=y>1.41?2:y>1.095?1:0;
    const t=j===2?ease(y,1.41,1.54):j===1?ease(y,1.095,1.33):ease(y,.995,1.095);
    skinIndex.setXYZW(a.index,bones[j],bones[j+1],0,0);
    skinWeight.setXYZW(a.index,1-t,t,0,0)
   }
  }
  function targets(reset){
   let j=0;
   for(const a of nodes){
    skin.applyBoneTransform(a.index,a.target.copy(a.rest));
    if(trailing&&rig.study){
     // Rotate the one-sided cloth stop with each row, including when
     // the neck turns independently of the hips.
     a.normal.copy(a.rest);a.normal.z-=.1;
     skin.applyBoneTransform(a.index,a.normal).sub(a.target).normalize()
    }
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
     const hem=ease(1.42-a.rest.y/scale,.20,.64);
     const corner=ease(a.rest.z/scale,.07,.20);
     const gather=Math.max(seated,ease((rig.rest.Hips.y-rig.bones.Hips.position.y)/scale,.065,.27));
     const turn=ease(Math.abs(rig.bones.Spine.rotation.x)+Math.abs(rig.bones.Hips.rotation.y),.025,.12);
     a.target.addScaledVector(lateral,scale*fall*side*(.026*turn+.109*gather));
     a.target.addScaledVector(outward,-scale*fall*(.017+.067*turn+.136*gather));
     // Swing the open facing around the reaching shoulder before the
     // glove comes forward. A two-sided capsule alone can trap the
     // hand between adjacent triangles as it returns below the elbow.
     if(reachOpen&&side>0){
      const arc=.85*reachOpen*ease(1.52-a.rest.y/scale,.035,.54)*ease(a.rest.z/scale,-.14,.13);
      const x=a.target.dot(lateral),z=a.target.dot(outward);
      a.target.addScaledVector(lateral,scale*.075*Math.sin(arc*3.4)+x*(Math.cos(arc)-1)+z*Math.sin(arc));
      a.target.addScaledVector(outward,z*(Math.cos(arc)-1)-x*Math.sin(arc))
     }
     // Unfold the front corners before the knees sweep through.
     // They stay outside the skirt as it turns onto the seat.
     const open=ease(gather,.008,.35)*hem*corner;
     a.target.addScaledVector(lateral,Math.sign(side)*.19*scale*open);
     a.target.addScaledVector(up,scale*fall*.15*gather)
    }
    if(reset||!a.w){a.p.copy(a.target);a.v.set(0,0,0);if(a.w&&a.amount)a.p.lerp(a.lap,a.amount)}
   }
   if(rig.study&&kind==='coat'){
    // The two placket pins can swap sides when the hips rotate.
    // Restore their shared seam before solving the next free row.
    const left=nodes[nodes.length-width],right=nodes[nodes.length-1];
    const shift=(.003*scale-d.subVectors(right.p,left.p).dot(lateral))*.5;
    if(shift>0){
     left.p.addScaledVector(lateral,-shift);
     right.p.addScaledVector(lateral,shift);
     left.target.copy(left.p);
     right.target.copy(right.p)
    }
   }
   if(rig.study&&shortCoat&&cushion&&seated&&seated<1){
    // Carry the short jacket with its seam through the turn. Otherwise
    // the first few rows double back over the pins as the hips rise.
    const end=nodes.length-width;
    for(let j=0;j<width;j++){
     const anchor=nodes[end+j];
     const delta=d.subVectors(anchor.p,anchor.lap);
     for(let k=end-width+j;k>=0;k-=width){
      nodes[k].lap.add(delta)
     }
    }
   }
   if(sleeve)for(let i=0;i<nodes.length;i+=width){
    center.set(0,0,0);
    for(let j=i;j<i+width;j++)center.add(nodes[j].target);
    center.multiplyScalar(1/width);
    for(let j=i;j<i+width;j++)nodes[j].normal.subVectors(nodes[j].target,center).normalize()
   }
   if(scarf&&!(trailing&&rig.study))for(const a of nodes)a.normal.set(0,0,Math.sign(a.rest.z)).transformDirection(hipFrame)
  }
  function seatContact(a,finish=false){
   if(!cushion)return;
   if(!seated){
    // During approach the hem can brush the front corner from below.
    // Preserve which side it approached instead of lifting it onto the seat.
    if(finish&&cushion.containsPoint(a.p)){
     // Resolve only the residual after the normal cloth iterations.
     // Leave a millimetre here so a light touch does not ripple up the skirt.
     avoidBox(a.p,cushion,.001*scale);
     a.hit=true;
     // Take up a corner contact in the adjoining fabric as well.
     let lower=a;
     while(lower.above.w){
      const upper=lower.above;
      const span=d.subVectors(lower.p,upper.p).length();
      if(span<=1.03*lower.length)break;
      upper.p.addScaledVector(d,1-1.03*lower.length/span);
      upper.hit=true;
      lower=upper
     }
    }
    return
   }
   const {min,max}=cushion,p=a.p;
   if(p.y>=max.y+.004*scale||p.z<min.z||p.z>max.z||p.x<min.x||p.x>max.x)return;
   // Contact from above. A nearest-face test can send a compressed
   // fold through the underside when the actor sits down quickly.
   p.y=max.y+.004*scale;
   a.hit=true
  }
  // Soften compressed folds, preserving waist pins and the coat opening.
  function easeFolds(){
   for(let i=0;i<nodes.length-width;i++){
    const a=nodes[i],j=i%width;
    if(j===0||j===width-1)continue;
    const t=ease(a.hold,.68,.83)*(shortCoat?.60:.76);
    // The full skirt brushes the cushion early. Let adjoining rows
    // share the corner contact before the weight comes down.
    if(actor.id==='mother'&&seated<.08&&a.p.y<cushion.max.y+.05*scale&&i>=width){
     d.addVectors(a.above.p,nodes[i-width].p).multiplyScalar(.5);
     a.p.lerp(d,.7*(1-ease(seated,.02,.08)))
    }
    if(!t)continue;
    const mid=d.addVectors(nodes[i-1].p,nodes[i+1].p).multiplyScalar(.5);
    if(i>=width){
     mid.lerp(offset.addVectors(a.above.p,nodes[i-width].p).multiplyScalar(.5),.40)
    }
    a.p.lerp(mid,t);
   }
  }
  // Fold contact along the grain. For a folded skirt, strands two
  // or more rows apart can meet under the seat. Neighbouring samples
  // are already connected by the structural constraints.
  function separateFolds(){
   for(let i=nodes.length-1;i>=2*width;i--){
    const a=nodes[i];
    for(let j=i-2*width;j>=0;j-=width){
     // Closely sampled hems have less fabric between neighbours.
     const b=nodes[j],r=Math.min(.010*scale,b.length*1.55);
     const span=d.subVectors(a.p,b.p).lengthSq();
     if(span>=r*r)continue;
     const length=Math.sqrt(span);
     if(length<1e-8)d.copy(up);
     else d.multiplyScalar(1/length);
     const push=(r-length)/(a.w+b.w);
     // Limit stretch across the rows that border this new fold.
     for(let sign=1;sign>=-1;sign-=2){
      const node=sign>0?a:b;
      if(!node.w)continue;
      offset.copy(node.p).addScaledVector(d,push*sign);
      const below=nodes[(sign>0?i:j)-width];
      if(offset.distanceToSquared(node.above.p)<(1.032*node.length)**2&&
        (!below||offset.distanceToSquared(below.p)<(1.032*below.length)**2))node.p.copy(offset)
     }
     a.hit=b.hit=true
    }
   }
  }
  function separateFront(){
   // Contact measured between facing edges, so both flaps can move
   // together off centre. The top ring stays sewn to the bodice.
   for(let i=nodes.length-2*width;i>=0;i-=width){
    const a=nodes[i],b=nodes[i+width-1];
    const span=d.subVectors(b.p,a.p).dot(lateral);
    if(span<.004*scale){
     const shift=(.004*scale-span)*.5;
     a.p.addScaledVector(lateral,-shift);
     b.p.addScaledVector(lateral,shift);
     a.hit=b.hit=true
    }
    // Share the same shortening fraction on each edge. This preserves
    // their order even when the top of a short coat twists at the waist.
    const stretch=Math.max(a.p.distanceTo(a.above.p)/a.length,b.p.distanceTo(b.above.p)/b.length);
    if(stretch>1.034){
     a.p.lerp(a.above.p,1-1.034/stretch);
     b.p.lerp(b.above.p,1-1.034/stretch)
    }
   }
  }
  // When the thigh turns into a lap, the skirt rises above the
  // standing sash. Carry the apron ties over that same fold, otherwise
  // the first strip of linen goes straight through the skirt.
  function liftTies(){
   const top=skirt.nodes.length-skirt.width;
   if(!apronTurn)return;
   for(let i=nodes.length-width;i<nodes.length;i++){
    const a=nodes[i],{col,x}=a.layer;
    const edge=guide.copy(skirt.nodes[top+col].p).lerp(skirt.nodes[top+(col+1)%skirt.width].p,x);
    edge.addScaledVector(up,.025*scale).addScaledVector(outward,.013*scale);
    a.p.copy(a.target).lerp(edge,apronTurn)
   }
  }
  // The cape needs the moving volume of the skirt as well as the two
  // leg capsules. Rebuild a small convex envelope after the skirt solve.
  // Sloping planes let the free edges slide over the lap as she sits.
  const wrap=[];
  if(cape)for(const pitch of [-.64,0,.64,1.24]){
   for(let i=0;i<16;i++){
    const t=i*Math.PI/8;
    wrap.push({n:V(Math.sin(t)*Math.cos(pitch),Math.sin(pitch),Math.cos(t)*Math.cos(pitch)),extent:0})
   }
  }
  function drapeOverSkirt(a){
   let normal,gap=-Infinity;
   const slack=.012*scale;
   for(const plane of wrap){
    const d=a.p.dot(plane.n)-plane.extent;
    if(d>=slack)return;
    if(d>gap){gap=d;normal=plane.n}
   }
   a.p.addScaledVector(normal,slack-gap);
   a.hit=true
  }
  function integrate(dt,boxes,finish){
   if(cape&&rig.study)for(const plane of wrap){
    let extent=-Infinity;
    for(const node of skirt.nodes)extent=Math.max(extent,node.p.dot(plane.n));
    plane.extent=extent
   }
   if(rig.study&&apron)liftTies();
   // The toggles come forward on the outside of a turn as the rib cage
   // rotates under the free scarf. Keep its attachment row pinned.
   const scarfGap=scarf&&rig.study&&actor.id==='child'
    ?(.003+.009*ease(Math.abs(rig.bones.Chest.rotation.y),.14,.25))*scale:0;
   // A seated lap needs the softer bend at the cushion edge.
   const tailored=rig.study&&walking&&!seated;
   const damping=Math.exp(-dt*fabric.drag),contact=Math.pow(1-fabric.loss,90*dt),dt2=dt*dt,inv=1/dt2;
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
     const alpha=(tailored&&l.moving||l.compliance)*inv;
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
     for(const box of boxes)if((box!==cushion||!seated||!lapPanel)&&avoidBox(p,box))a.hit=true;
     if(lower){
      if(a.amount)p.lerp(a.lap,a.hold*a.amount);
      // Ease the greatcoat back towards its standing cut as the actor
      // gets up. Its widely spaced rows retain excess motion at the hips.
      if(lapPanel&&cushion?.chair&&actor.id==='traveler'&&a.amount<.25){
       p.lerp(a.target,.12*(1-ease(a.amount,0,.25)))
      }
      for(const c of capsules)if(collide(p,c))a.hit=true;
      if(cape){
       // The open front parts behind a reaching elbow.
       for(const c of arms)if(!c.glove&&collide(p,c))a.hit=true;
       d.subVectors(p,a.target).clampLength(0,a.limit);
       p.copy(a.target).add(d);
       if(rig.study){
        for(const c of arms)if(c.glove&&collide(p,c))a.hit=true;
        drapeOverSkirt(a)
       }
      }
      if(kind==='coat'&&(i%width===0||i%width===width-1)){
       const side=i%width?1:-1;
       const span=side*d.subVectors(p,center).dot(lateral);
       // Keep both cut edges on their side of the fly. Constraining
       // the full length also covers edges at different row heights.
       const gap=rig.study?.0025*scale*ease((count-1-Math.floor(i/width)),0,2):-.006*scale;
       if(span<gap){p.addScaledVector(lateral,side*(gap-span));a.hit=true}
      }
      if(a.layer){
       // Rewrap over the rising waistline instead of driving the white
       // apron into the skirt as the top of the thigh rolls forward.
       const {col,x,rows,anchor,drop}=a.layer;
       const top=skirt.nodes.length/skirt.width-1;
       const seamIndex=skirt.width*top;
       const edge=guide.copy(skirt.nodes[seamIndex+col].p).lerp(skirt.nodes[seamIndex+(col+1)%skirt.width].p,x);
       const lift=offset.subVectors(edge,center).dot(up)-(rig.study?skirt.nodes[seamIndex+col].rest.y-rig.rest.Hips.y:0);
       const roll=rig.study?apronTurn:Math.max(ease(lift/scale,0,.043),ease(lap.y,-.76,-.54));
       edge.addScaledVector(up,(rig.study?.019:.052)*scale*roll).addScaledVector(outward,(rig.study?.012:.042)*scale);
       const rise=Math.max(.001,anchor.p.distanceTo(edge));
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
        normal.lerp(outward,.22*(1-roll)).lerp(up,roll*.72).normalize();
        // Give the apron another 4 mm as it wraps over a raised lap.
        d.addScaledVector(normal,(rig.study?.012+.013*roll:.032+.019*roll)*scale);
        if(rig.study&&kneeFold){
         const free=ease(drop,.02,.22);
         d.addScaledVector(up,.032*kneeFold*free);
         d.addScaledVector(outward,-.04*kneeFold*free)
        }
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
      if(rig.study&&lapPanel&&cushion&&(shortCoat||apronSkirt)&&seated&&seated<.24){
       const fall=a.length*(shortCoat?.51:.16)*(1-ease(seated,0,.24));
       p.y=Math.min(p.y,above.y-fall)
      }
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
      if(lapPanel)seatContact(a);
      const length=d.subVectors(p,above).length(),max=a.length*1.023;
      if(length>max)p.copy(above).addScaledVector(d,max/length)
     }else{
      // Reserve a thin air gap around the arm. Scarves can float off
      // the chest or back, but shouldn't fold into the torso.
      d.subVectors(p,a.target).clampLength(0,a.w*a.limit);
      const gap=trailing&&rig.study?0:scarfGap?scarfGap*a.w:-.004*scale;
      d.addScaledVector(a.normal,Math.max(0,gap-d.dot(a.normal)));
      p.copy(a.target).add(d)
     }
    }
    if(rig.study&&lapPanel&&seated&&pass>=5){
     separateFolds();
     if(cushion){
      easeFolds();
      for(let i=nodes.length-width-1;i>=0;i--){
       const a=nodes[i],span=a.p.distanceTo(a.above.p);
       if(span>a.length*1.028)a.p.lerp(a.above.p,1-a.length*1.028/span)
      }
     }
    }
   }
   const overSill=seated&&((waist&&!cushion)||(actor.id==='guest'&&!cushion?.chair));
   if(rig.study&&lapPanel&&(actor.id==='waitress'||actor.id==='traveler'||actor.id==='socialite'||overSill)){
    // The final projection around a bent thigh can stretch a single
    // warp. Share its excess with the free neighbours, then recheck
    // contact. Never displace the waist pins to solve a fold.
    for(const a of nodes)for(const c of capsules)collide(a.p,c);
    if(seated)for(let pass=0;pass<5;pass++){
     let relaxed=false;
     for(const {a,b,length} of warp){
      const span=d.subVectors(a.p,b.p).length();
      if(span<=1.033*length)continue;
      const t=(1-1.03*length/span)/(a.w+b.w);
      a.p.addScaledVector(d,-t*a.w);
      b.p.addScaledVector(d,t*b.w);
      relaxed=true
     }
     if(!relaxed)break;
     for(const a of nodes)if(a.w){
      for(const c of capsules)collide(a.p,c);
      seatContact(a)
     }
    }
   }
   if(rig.study&&kind==='coat')separateFront();
   for(const a of nodes)if(a.w){
    if(lapPanel)seatContact(a,finish);
    a.v.subVectors(a.p,a.prev).multiplyScalar((a.hit?contact:1)/dt).clampLength(0,3.4*scale)
   }
  }
  const finishBend=sleeve&&sleeveCrease(rig,bind,pos,columns,rows,scale);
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
   if(rig.study&&sleeve)finishBend();
   pos.needsUpdate=true;geometry.computeVertexNormals()
  }
  return {mesh,nodes,links,warp,width,kind,lower,targets,integrate,render,fitScarf,block:skin.geometry.userData.block}
 }
 const originals=garments.map(cut).sort((a,b)=>Number(a.kind==='apron')-Number(b.kind==='apron'));
 // The Reader's study has tailored trousers. Only his original outfit
 // uses a loose waist panel. Keep that panel out of the solver and bake.
 const uniform=actor.id==='reader'?originals.filter(p=>p.kind!=='coat'):originals;
 let panels=originals;
 // Cut the lower half of the dinner jacket from the same moving edge
 // as its tails. The pinned row still moves with thigh contact and the
 // seat. Continue it into the spine and chest instead of stacking a
 // rigid cylinder over the exposed top edge of the cloth.
 function jacketWaist(coat){
  const regular=actor.id==='patron',belt=actor.id==='matron';
  const color=regular?[40,37,34]:belt?[53,49,45]:[34,35,34];
  const {nodes,width,mesh:tails}=coat,steps=12,first=nodes.length-width;
  const g=new T.BufferGeometry(),indices=[],count=(steps+1)*width;
  const attr=(key,n=3)=>g.setAttribute(key,new T.BufferAttribute(new Float32Array(count*n),n)).attributes[key];
  const pos=attr('position'),bind=attr('patternPosition'),dye=attr('dye'),finish=attr('finish',1);
  pos.setUsage(T.DynamicDrawUsage);
  const upper=[],lower=nodes.slice(first);
  for(let j=0;j<width;j++){
   const t=j*2*Math.PI/(belt?width:width-1);
   // Hide the top allowance just under the breast or the belt.
   // Use the same winding and open / closed seam as the moving panel.
   if(regular)upper.push(V(-.006-.231*Math.sin(t)+.002*(t/Math.PI-1),1.229+.016*Math.cos(t),.020+.232*Math.cos(t)).multiplyScalar(scale));
   else if(belt)upper.push(V(-.002-.120*Math.sin(t),1.218,.012+.092*Math.cos(t)).multiplyScalar(scale));
   else upper.push(V(.005-.140*Math.sin(t)+.001*(2*j/(width-1)-1),1.223,.013+.120*Math.cos(t)));
   for(let row=0;row<=steps;row++){
    const i=row*width+j;
    dye.setXYZ(i,color[0]/255,color[1]/255,color[2]/255);finish.setX(i,.04);
    if(row&&belt&&!j)indices.push(i-1,i+width-1,i,i,i-width,i-1);
    if(row&&j)indices.push(i-width-1,i-1,i,i,i-width,i-width-1)
   }
  }
  g.setIndex(indices);
  const mesh=new T.Mesh(g,tails.material);
  mesh.name=regular?'Regular coat waist':belt?'Matron coat waist':'Guest coat waist';mesh.visible=false;mesh.frustumCulled=false;root.add(mesh);
  const top=V(),v=V(),vertical=V(0,1,0),forward=V(0,0,1),spine=new T.Matrix4(),chest=new T.Matrix4();
  function sew(pattern){
   if(!mesh.visible)return;
   const out=pattern?bind:pos;
   // In a deep crouch, the front pins can rise above the nominal
   // waist. Slide the hidden allowance up inside the upper jacket.
   let lift=0;
   if(!pattern){
    spine.multiplyMatrices(inverse,rig.bones.Spine.matrixWorld);
    chest.multiplyMatrices(inverse,rig.bones.Chest.matrixWorld);
    for(const n of lower){
     lift=Math.max(lift,d.subVectors(n.p,center).dot(up))
    }
    lift=.165*ease(lift,.091,.169)
   }
   for(let j=0;j<width;j++){
    const pin=pattern?lower[j].rest:lower[j].p;
    top.copy(upper[j]);
    if(lift){
     top.y+=lift;
     top.z-=lift*.34;
     top.x*=1+.27*lift
    }
    if(!pattern){
     v.subVectors(top,rig.rest.Chest).applyMatrix4(chest);
     top.sub(rig.rest.Spine).applyMatrix4(spine).lerp(v,.44)
    }
    const axis=pattern?vertical:up,depth=pattern?forward:outward;
    if(regular&&lift){
     const drift=d.subVectors(top,pin).dot(lateral);
     top.addScaledVector(lateral,-.86*drift*ease(lift,.04,.14))
    }
    let span=d.subVectors(top,pin).dot(axis);
    if(regular&&!pattern&&span<.103*scale){
     // Keep room under the facing even if one thigh has carried
     // the pin nearly to the chest. Ease the seam into the lining.
     top.addScaledVector(axis,.103*scale-span);
     span=.103*scale
    }
    const dart=.004*ease(-lower[j].rest.z,.015,.113);
    for(let r=0;r<=steps;r++){
     const f=r/steps,i=r*width+j;
     // Ease out of the free panel and turn under the chest facing.
     const u=f*f*(3-2*f);
     const cut=regular?f**2.4:belt?f**1.65:u;
     v.copy(pin).lerp(top,cut).addScaledVector(axis,(f-cut)*span)
      .addScaledVector(depth,(dart+(belt?.009*ease(-lower[j].rest.z,.01,.10):0))*16*f*f*(1-f)*(1-f));
     if(!pattern&&(lift||regular)&&r)for(const c of capsules){
      collide(v,c)
     }
     out.setXYZ(i,v.x,v.y,v.z)
    }
   }
   out.needsUpdate=true;
   if(pattern){pos.copyArray(bind.array);return}
   g.computeVertexNormals();
   const a=g.attributes.normal,b=tails.geometry.attributes.normal;
   for(let j=0;j<width;j++){
    v.fromBufferAttribute(a,j).add(d.fromBufferAttribute(b,first+j)).normalize();
    a.setXYZ(j,v.x,v.y,v.z);b.setXYZ(first+j,v.x,v.y,v.z)
   }
   a.needsUpdate=b.needsUpdate=true
  }
  return {mesh,sew}
 }
 const waist=['guest','matron','patron'].includes(actor.id)?jacketWaist(panels.find(p=>p.kind==='coat'||p.kind==='skirt')):null;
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
 function step(dt,reset=false,colliders=[],gait=false,reach=0){
  reachOpen=reach;
  reset=initial||reset;initial=false;
  if(!(dt>0))dt=1/90;
  cushion=rig.study&&colliders.find(b=>b.cushion);
  inverse.copy(root.matrixWorld).invert();
  hipFrame.multiplyMatrices(inverse,rig.bones.Hips.matrixWorld);
  lateral.set(1,0,0).transformDirection(hipFrame);
  outward.set(0,0,1).transformDirection(hipFrame);
  for(const j of legs){
   j.target.setFromMatrixPosition(j.bone.matrixWorld).applyMatrix4(inverse);
   // The Present carries the outer pleat over his left knee.
   if(rig.study&&actor.id==='present'&&j===legs[1]){
    j.target.set(.027*scale,0,0).applyMatrix4(j.bone.matrixWorld).applyMatrix4(inverse)
   }
   if(rig.study&&actor.id==='nurse'&&(j===legs[1]||j===legs[4])){
    j.target.set(0,0,-.027*scale).applyMatrix4(j.bone.matrixWorld).applyMatrix4(inverse)
   }
   // The narrow pencil skirt has an inset stocking seam. Follow that
   // offset in bone space, including when the legs turn out.
   if(actor.id==='socialite'){
    // The fuller calf meets the knee further out and slightly behind
    // the inseam. Follow that offset in the lower leg's own frame.
    const knee=rig.study&&(j===legs[1]||j===legs[4]);
    j.target.set(Math.sign(j.rest.x)*(knee?-.00081:-.013),0,knee?-.0053:0)
      .multiplyScalar(scale).applyMatrix4(j.bone.matrixWorld).applyMatrix4(inverse)
   }
  }
  up.set(0,1,0).transformDirection(hipFrame);
  lap.subVectors(legs[1].target,legs[0].target).add(legs[4].target).sub(legs[3].target).normalize();
  apronTurn=ease(lap.dot(up),-.81,-.44)*ease(lap.dot(outward),.30,.69);
  // Reserve ease while one knee rises ahead of the other on the sill.
  kneeFold=ease(lap.dot(up),.08,.31)*ease(Math.abs(axis.subVectors(legs[1].target,legs[4].target).dot(up)),.045,.156);
  // The Child's wider coat reaches the chair a little earlier. Fold
  // the panel over the lap before the rear corners catch on the seat.
  const earlyCoat=actor.id==='child'&&rig.study&&cushion?.chair;
  seated=ease(lap.dot(up),earlyCoat?-.62:-.57,-.11)*ease(lap.dot(outward),.35,.77);
  // Turn the fitted dinner jacket over the lap before its shorter
  // side seams can double back against the cushion during weight transfer.
  if(rig.study&&(actor.id==='guest'||actor.id==='patron')&&cushion?.chair){
   seated=ease(lap.dot(up),actor.id==='patron'?-.72:-.79,-.23)*ease(lap.dot(outward),.35,.77)
  }
  // The longer hems meet the chair before the knees are horizontal.
  // Keep the apron tied to its own fold timing. The cab bench engages
  // later, after the turn through the door.
  if(cushion?.chair&&!jacketEase[actor.id]&&actor.id!=='waitress'){
   const foldStart=actor.id==='traveler'?-.84:rig.study&&actor.id==='mother'?-.85:-.82;
   seated=ease(lap.dot(up),foldStart,-.17)*ease(lap.dot(outward),.25,.66)
  }
  for(const c of arms){
   c.a.setFromMatrixPosition(c.start.matrixWorld).applyMatrix4(inverse);
   c.axis.setFromMatrixPosition(c.end.matrixWorld).applyMatrix4(inverse).sub(c.a);
   if(c.glove)c.axis.multiplyScalar(2.27);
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
  if(rig.study&&actor.id==='nurse'){
   for(const [i,c] of capsules.entries())c.radius=(i%2?.098:.096)*scale
  }
  if(actor.id==='driver'){
   // Leave room for the boot and trouser crease inside the long coat
   // when the shins swing out past the side seams.
   for(const i of [1,3])capsules[i].radius=scale*(clearance+(rig.study?.005:0))
  }
  if(actor.id==='socialite'){
   // Each leg has a thigh capsule followed by a shin capsule.
   for(const [i,c] of capsules.entries())c.radius=(rig.study?(i%2?.076:.071):clearance)*scale
  }
  if(waist){
   // The leading thigh lifts under the jacket as the passenger steps
   // over the door sill. Leave room for the chords between samples.
   for(const i of [0,2]){
    const j=i===0?0:3;
    const tilt=axis.subVectors(legs[j+1].target,legs[j].target).normalize().dot(up);
    capsules[i].radius=scale*(clearance+(rig.study?(actor.id==='matron'?.022:.018)*ease(tilt,.10,.41):0))
   }
  }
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
   for(const panel of panels)if(panel.lower||k===warm)panel.integrate(reset?1/90:dt,colliders,k===warm)
  }
  if(reset)for(const panel of panels)for(const a of panel.nodes)a.v.set(0,0,0)
 }
 function debug(group){
  const links=originals.flatMap(p=>p.warp);
  const geometry=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(new Float32Array(links.length*6),3);
  geometry.setAttribute('position',pos);
  const lines=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xe7bb6d,transparent:true,opacity:.36,depthTest:false,depthWrite:false}));
  lines.renderOrder=8;lines.frustumCulled=false;group.add(lines);
  wire=()=>{
   if(!group.visible)return;
   let i=0;
   for(const {a,b} of (panels===originals?links:panels.flatMap(p=>p.warp))){a.p.toArray(pos.array,i);b.p.toArray(pos.array,i+3);i+=6}
   geometry.setDrawRange(0,i/3);pos.needsUpdate=true
  }
 }
 function render(){for(const p of panels)p.render();if(waist)waist.sew(false);if(wire)wire()}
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
  panels=active?uniform:originals;
  if(uniform!==originals)for(const p of originals)p.mesh.visible=panels.includes(p);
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
     // Re-grade the sleeve with the fitted forearm, preserving the
     // sewn cap and the cuff's overlap on the wrist.
     const shorten=rig.rest.LeftHand.y-rig.stock.LeftHand.y;
     bind.setY(i,bind.getY(i)+shorten*(1-ease(y,.855,1.422)));
     const side=bind.getX(i)>0?'Left':'Right';
     const elbow=rig.rest[side+'LowerArm'],wrist=rig.rest[side+'Hand'];
     const t=ease(y,.87,1.17);
     const cx=wrist.x+(elbow.x-wrist.x)*t;
     const dz=(wrist.z-elbow.z)*.1*Math.sin(Math.PI*t);
     const trim=actor.id==='watchman'||actor.id==='driver';
     const fit=1-(trim?.22:.09)*(1-ease(y,.872,trim?1.07:.96));
     if(trim){
      const cuff=1-ease(y,.875,1.06);
      bind.setZ(i,wrist.z+(bind.getZ(i)-wrist.z)*(1-.16*cuff));
      bind.setY(i,bind.getY(i)+.015*scale*cuff)
     }
     // Keep the wrist centre, easing the outer sleeve into the coat.
     const j=3*i;
     // The serving arm and parcel hand in the painted views extend
     // beyond the waist. Keep that offset out of the resting sleeves.
     const natural=actor.id==='engineer'||actor.id==='present';
     const room=natural?0:.62*ease(y,.88,1.16);
     const easeOut={matron:.012,reader:.011,watchman:.008,physicist:.007,guest:.006,present:.009,child:.006}[actor.id]||0;
     bind.setX(i,bind.getX(i)+room*(p.stock[j]-p.block[j])+Math.sign(cx)*easeOut*ease(y,.871,1.04)*(1-ease(y,1.35,1.49)));
     const billow=actor.id==='guest'?.004*ease(y,.89,1.05)*(1-ease(y,1.14,1.23)):0;
     bind.setXYZ(i,cx+(bind.getX(i)-cx)*fit+Math.sign(cx)*billow,bind.getY(i),bind.getZ(i)+dz)
     if(natural){
      const cap=ease(y,1.39,1.515);
      bind.setY(i,bind.getY(i)-.009*scale*cap);
      bind.setX(i,bind.getX(i)-.009*scale*cap*Math.sign(cx))
     }
     if(actor.id==='reader'){
      const cuff=1-ease(y,.87,1.11);
      const shoulder=ease(y,1.15,1.33)*(1-ease(y,1.42,1.52));
      const trim=shoulder*ease(Math.abs(bind.getX(i))/scale,.13,.21);
      // Gather the poplin just above the buttoned cuff. Cut the
      // shoulder seam further back around the deltoid.
      const row=Math.floor(i/20),gather=Math.exp(-(((y-1.01)/.074)**2));
      const flute=Math.sin(i%20*Math.PI*.6+row*.47)*gather;
      const x=bind.getX(i)-cx,z=bind.getZ(i),dz=z-(.048-.065*t)*scale;
      bind.setXYZ(i,bind.getX(i)+Math.sign(cx)*scale*(-.008*trim-.002*cuff-.008*gather)+x*(.10*gather+.052*flute-.12*cuff),
       bind.getY(i)+scale*(.003*cuff-.001*shoulder),
       z+dz*(.064*flute+.12*gather-.16*cuff)-scale*(.021*cuff+.022*shoulder))
     }
     if(actor.id==='patron'){
      const sign=Math.sign(cx),elbow=ease(y,.87,1.18);
      const inner=1-ease(Math.abs(bind.getX(i))/scale,.19,.27);
      bind.setXYZ(i,bind.getX(i)+scale*sign*(.008-.027*inner-.005*(1-elbow)),
       bind.getY(i)-scale*.012*ease(y,1.404,1.505),bind.getZ(i))
     }
     if(actor.id==='matron'){
      // A bracelet cuff above the glove and a little negative space at the belt.
      const cuff=1-ease(y,.87,1.12),sign=Math.sign(cx);
      const inner=1-ease(Math.abs(bind.getX(i))/scale,.128,.226);
      const elbow=ease(y,1.034,1.149)*(1-ease(y,1.23,1.417));
      bind.setXYZ(i,bind.getX(i)+scale*sign*(-.020*inner*elbow-.003+.010*cuff-.001*elbow+.005*ease(y,1.299,1.447))-(.005+.004*cuff)*scale,
       bind.getY(i)+scale*.050*cuff,bind.getZ(i)+scale*(.025*elbow-.003*cuff))
     }
     if(actor.id==='guest'){
      // Recut at the wrist. Remove ease on the inner elbow, where the
      // drawing shows a narrow strip of light between sleeve and waist.
      const sign=Math.sign(cx),x=bind.getX(i),inner=1-ease(Math.abs(x)/scale,.135,.202);
      const narrow=ease(y,.889,1.06)*(1-ease(y,1.17,1.24));
      const cuff=1-ease(y,.87,1.04);
      const inset=ease(y,1.45,1.509);
      // Slope the sleeve head toward the outside. Keep the high
      // side of the last rings under the shoulder as the arm swings.
      const cap=ease(y,1.344,1.457);
      const pitch=(Math.abs(x)/scale-.136)*cap;
      const tuck=(1-ease(y,1.024,1.168))*ease(y,.895,.97);
      bind.setXYZ(i,x+sign*scale*((.005*narrow+.008*cuff)*inner+.004*cuff-.017*inset+.001*cap-.002*tuck)+scale*(.0018-.0045*Math.max(0,sign))*ease(y,1.17,1.28),
       bind.getY(i)+scale*(.048*cuff-.096*pitch+.004*cap-.009*inset+.003*ease(y,1.21,1.34)*(1-ease(y,1.39,1.49))),
       bind.getZ(i)-scale*(.022*cuff+.014*ease(y,1.23,1.44)))
     }
    }
   }
   if(active&&actor.id==='nurse'&&p.kind==='cape'){
    // Roll the two front edges over the skirt. The shorter outside
    // corners expose the straight hem of the uniform beneath the cape.
    for(let i=0;i<bind.count;i++){
     const x=bind.getX(i)/scale,y=bind.getY(i)/scale,z=bind.getZ(i)/scale;
     const c=i%p.width,edge=1-ease(Math.min(c,p.width-1-c),0,4);
     const drop=1-ease(y,.63,1.36),outer=ease(Math.abs(x),.15,.32);
     const shoulder=Math.exp(-(((y-1.30)/.118)**2));
     const turn=(.004+.010*shoulder)*outer+.118*edge*(1-ease(y,1.05,1.40));
     const back=ease(-z,.05,.19);
     // Shape the shoulder roll and the return at the corner separately.
     // The near and far edges have different falls in the front drawing.
     const ridge=.032*Math.exp(-(((y-1.48)/.062)**2));
     const shoulderBack=.04*Math.exp(-(((y-1.327)/.050)**2));
     const sweep=.006*Math.exp(-(((y-.81)/.108)**2))+.021*back*Math.exp(-(((y-1.385)/.04)**2))
      +(.016+.026*drop**4)*drop*(1-back)
      +(.004+.023*drop**4-.038*ease(y,1.23,1.40)+shoulderBack+.04*(1-ease(y,.61,.686)))*back;
     const fall=-.094+.131*outer**9+.084*back**4+.113*edge**4
      -.024*Math.exp(-(((edge-.85)/.13)**2))-.033*edge*(1-edge)*4-.018*ease(x,.1,.34)+.013*outer**3;
     bind.setXYZ(i,scale*(x-Math.sign(x)*turn-.001*drop+Math.sign(x)*ridge),
      scale*(y+fall*(1-ease(y,.61,1.14))),
      scale*(z+sweep*(1-ease(y,1.42,1.514))))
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
       if(d===2&&actor.id==='guest'){
        bind.array[j+d]-=.011*scale*ease(-bind.array[j+d]/scale,.015,.096)
       }
      }
      if(actor.id==='guest'){
       // The dinner jacket ends just below the seat. Shorten the paper
       // pattern from the hem, preserving the waist and free front edges.
       const drop=1-u,c=i%p.width,edge=Math.min(c,p.width-1-c);
       const roll=1-ease(edge,0,3),front=1-ease(edge,0,6);
       // Grade from one shared top ring. Interpolate the fall explicitly
       // so shortening the hem never reverses the order of the last rows.
       const yTop=p.stock[top+1]+lift;
       const fall=.145+.006*front-.020*roll*drop**3;
       const x=bind.getX(i)*(.906+.009*drop);
       const opening=(.011+.006*drop+.021*drop**5)*roll;
       const dx=(c<p.width/2?-1:1)*scale*opening;
       const z=bind.getZ(i),back=ease(-z,.012,.1);
       bind.setXYZ(i,x+dx+scale*(.001+.008*front),yTop-scale*drop*fall,
        z*(.980-.066*drop-(.105-.002*drop)*back)+scale*(.014*drop+.010)*ease(z,.04,.1))
      }else if(actor.id==='patron'){
       // Cut a symmetric front. Reversed placket endpoints on the old
       // coat sent one corner out past the abdomen as soon as it settled.
       const drop=1-u,t=2*Math.PI*(i%p.width)/(p.width-1);
       const c=Math.cos(t),r=.243+.010*drop;
       const x=-.005-Math.sin(t)*r+.002*(t/Math.PI-1);
       const z=.041-.007*drop+(.265+.005*drop)*c;
       bind.setXYZ(i,x*scale,scale*(.975-drop*(.193+.011*c)),z*scale)
      }else if(actor.id==='present'){
       // Carry the coat forward over the thighs and cut the back straighter.
       const drop=1-u;
       const theta=2*Math.PI*(i%p.width)/(p.width-1);
       const front=Math.cos(theta);
       const lapel=(i%p.width===0?-1:i%p.width===p.width-1?1:0);
       const hip=1-ease(drop,0,.39);
       const depth=front>0?.242-.005*hip+.041*drop-.012*Math.sin(Math.PI*ease(drop,0,.48)):.198-.024*drop;
       const width=.264+.017*drop;
       const x=.017-Math.sin(theta)*width+.003*lapel;
       const z=.007+front*depth;
       bind.setXYZ(i,x*scale,scale*(.993-.286*drop+.026*drop*ease(front,.76,1)-.031*drop*ease(-front,.4,1)),z*scale);
      }
     }else if(actor.id==='socialite'){
      // Preserve the pinned rim. Give the seat room, then taper the
      // side seams and add depth at the knee for the forward stride.
      const waist=ease(u,.81,1),hip=ease(u,.4,.72)*(1-waist);
      const taper=1-ease(u,0,.64);
      const knee=ease(u,.12,.41)*(1-ease(u,.52,.68));
      const width=.96+.04*u-.083*taper+.086*hip-.035*knee;
      const depth=1-.055*waist-.031*taper+.142*(1-ease(u,0,.3))
        +.05*ease(u,.08,.21)*(1-ease(u,.39,.53));
      const sweep=.003*waist-.004*hip-.003*(1-ease(u,.12,.23))
        +.002*ease(u,.2,.31)*(1-ease(u,.5,.62))
        -.006*ease(u,.75,.84)*(1-waist)+.010*ease(u,.59,.68)*(1-ease(u,.75,.83));
      const z=bind.getZ(i);
      bind.setZ(i,z*(1+.143*(1-u))+.009-.010*ease(-z,.01,.109)*ease(u,0,.24));
      bind.setX(i,bind.getX(i)*width);
      bind.setZ(i,bind.getZ(i)*depth+sweep);
      bind.setX(i,bind.getX(i)-.010*(1-ease(u,.51,.74)));
      const fall=ease(u,.36,.52)*(1-ease(u,.6,.68));
      bind.setZ(i,bind.getZ(i)+.004*fall*ease(bind.getZ(i),.03,.1));
      const hem=.012+.015*ease(bind.getZ(i),.035,.11)+.008*ease(-bind.getZ(i),.035,.12);
      bind.setY(i,bind.getY(i)+hem*(1-ease(u,0,.21)))
     }else if(actor.id==='matron'){
      // The coat turns under to reveal the darker dress. Keep one
      // continuous contact surface over the knee, including the return.
      const t=2*Math.PI*(i%p.width)/p.width;
      const hem=row<=2,drop=1-Math.max(0,row-3)/(rows-4);
      const h=hem?[.433,.456,.487][row]:1.006-.513*drop;
      const width=hem?.148:.18+.052*drop-.009*drop**8;
      const depth=hem?.155:.151+.051*drop+.013*ease(drop,.57,.96);
      const fold=.0035*Math.cos(10*t)*drop*drop;
      bind.setXYZ(i,scale*(.002-.004*drop-(hem?.001:0)-(width+fold)*Math.sin(t)),scale*h,
       scale*(.003+(hem?.002:0)+(depth+fold)*Math.cos(t)))
     }else if(actor.id==='nurse'){
      const flare=1-ease(u,.25,.65);
      bind.setXYZ(i,bind.getX(i)*(1-.018*flare)+.004*scale*flare,
       bind.getY(i)-.009*scale*flare,
       bind.getZ(i)+.012*scale*ease(bind.getZ(i)/scale,.03,.13)*Math.sin(Math.PI*u))
     }else if(actor.id==='mother'){
      // Ease out the excess fabric behind the small of the back.
      bind.setZ(i,bind.getZ(i)+.012*Math.sin(Math.PI*u)*ease(-bind.getZ(i),.025,.14))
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
     const w=.101+.023*(1-u)-.022*corner;
     const h=.731*(1-u)+u*1.069+.018*corner+.010*v*v*(1-u)**2;
     bind.setXYZ(i,-v*w-.003,h,.097+.056*(1-u)-.055*v*v);
     continue
    }
    const theta=2*Math.PI*(i%p.width)/p.width;
    const waist=ease(u,.80,1),pleat=.002*Math.cos(10*theta)*(1-u);
    const width=.204*(1-u)+.171*u+.004*Math.exp(-(((u-.52)/.115)**2))-.057*waist-.014*Math.sin(Math.PI*u)+pleat;
    const depth=.176*(1-u)+.08375*u-.02775*waist-.0155*ease(u,.42,.83)*(1-waist)+pleat;
    bind.setXYZ(i,-Math.sin(theta)*width,
      .428*(1-u)+1.056*u+(.016*Math.cos(theta)**4+.008*Math.sin(theta)**4-.009)*(1-u)**4,
      Math.cos(theta)*(depth+.010*Math.exp(-(((u-.60)/.13)**2))-.005*(1-ease(u,0,.06))+.019*Math.exp(-(((u-.39)/.115)**2))*ease(Math.cos(theta),0,.93))
       +.0125+.010*ease(u,.037,.14)*(1-ease(u,.28,.4))*ease(Math.cos(theta),.2,.9)-.0135*u+.005*waist-.0035*ease(u,.09,.38)*(1-ease(u,.61,.85)))
   }
   // Local tailoring from the paired tracings. Keep the pin ring common
   // to the bodice and the live panel. Rest lengths are rebuilt below.
   if(active&&lift)for(let i=0;i<bind.count;i++){
    const y=bind.getY(i)/scale,x=bind.getX(i)/scale,z=bind.getZ(i)/scale;
    const side=Math.sign(x),u=Math.floor(i/p.width)/(bind.count/p.width-1);
    const out=ease(Math.abs(x),.03,.17),front=ease(z,-.05,.12);
    const bell=(v,r)=>Math.exp(-(((y-v)/r)**2));
    let dx=0,dy=0,dz=0;
    if(panel){
     if(actor.id==='mother'){
      // The side and front drawings curve down in opposite planes.
      const hem=(1-u)**4;
      dx=side*(.012*(1-u)-.004*bell(.91,.18)-.009*bell(.67,.163));
      // Keep a shallow sweep so the hem hangs cleanly in three-quarter view.
      const c=Math.cos(2*Math.PI*(i%p.width)/p.width);
      dy=(.018*c*c-.002-.005*c)*hem;
      dz=-.005*(1-u)-.006*bell(.66,.18)
     }else if(actor.id==='watchman'){
      const back=ease(-z,.006,.13);
      dx=side*.002*(1-u);
      dz=(back*.059-(1-back)*.034)*(1-u);
      dy=-.083*(1-u)
     }else if(actor.id==='child'){
      dz=.016*front-.018*(1-front)*(1-u);
      dx=-side*.010*(1-u);
      dy=-.022*(1-u)+.019*(1-u)**3*(z/.235)**6
     }else if(actor.id==='engineer'){
      dz=-.011*front*bell(.81,.20)-.0032*front*bell(.87,.119);
      dx=-.003*(1-u)-.002*bell(.96,.117);dy=-.005*(1-u)
     }else if(actor.id==='driver'){
      dz=(.014-.030*front)*bell(.82,.20);
      dy=(.017*out**4-.014)*(1-u)**3;
      dz-=.005*front*bell(.85,.15)+.006*(1-front)*(1-u)**2
     }else if(actor.id==='physicist'){
      dx=side*.004*(1-u);dy=-.003*(1-u)
     }
    }else if(p.kind==='sleeve'){
     if(actor.id==='driver'){
      dx=side*(.003*bell(.98,.14)-.01*bell(1.46,.054));
      dy=.014*(1-u)**3
     }else if(actor.id==='mother'){
      dx=side*(.005*bell(1.24,.14)-.008*bell(.985,.095));
      dz=-.004*front*bell(.965,.12)+.004*front*bell(1.14,.07);
      dy=.042*(1-u)**3
     }else if(actor.id==='physicist'){
      dx=side*.012*bell(1.47,.045);
      dz=.021*bell(1.17,.18)
     }else if(actor.id==='child'){
      dx=side*(-.003*bell(1.37,.076)-.002*bell(1.23,.13)+.004*bell(.88,.06));
      dy=-.018*(1-u)**3
     }else if(actor.id==='engineer'){
      dx=side*(.006*bell(1.22,.136)+.004*bell(.98,.09));
      dy=.005*(1-u)**3
     }else if(actor.id==='watchman'){
      dy=.016*(1-u)**3;dx=-side*.006*bell(1.02,.17)
     }
    }else if(p.kind==='scarf'){
     if(actor.id==='child'){
      // Keep the moving ribbed scarf in front of the coat toggles.
      dz=.002*bell(1.30,.12)+.010*(1-u)+.009*(1-ease(u,0,.11))+.005*ease(x,.06,.106);
      dx=(.04-x)*.14;dy=.009*(1-u)
     }else if(actor.id==='driver'){
      // Tuck under the wrap and follow the rounded shoulders, then
      // let the ribbed end fall diagonally clear of the coat.
      const edge=i%p.width/(p.width-1)-.5,fall=1-u;
      const turn=ease(fall,.27,1);
      const across=-.052+.111*fall+(.14+.082*fall-.059*turn)*edge;
      const shoulder=1-ease(fall,.16,.42);
      const depth=.133+.094*(1-Math.exp(-fall*4.8))+.035*fall+.009*turn
       +(.036+.143*edge)*turn+.004*ease(fall,.12,.36)*(1-ease(fall,.46,.64))-.013*shoulder*ease(edge,-.48,0);
      const curve=1.16+1.52*Math.exp(-fall*10);
      dx=across-x;
      dy=1.55-.583*fall+.072*edge*fall-y;
      dz=-depth+curve*across*across+.003*Math.cos(12*Math.PI*edge)-z
     }
    }
    bind.setXYZ(i,scale*(x+dx),scale*(y+dy),scale*(z+dz))
   }
   if(actor.id==='reader'&&p.kind==='sleeve'){
    const dye=p.mesh.geometry.attributes.dye;
    if(!p.stockDye)p.stockDye=dye.array.slice();
    dye.array.set(p.stockDye);
    p.mesh.userData.cuffEnd=active?60:0;
    if(active)for(let i=0;i<dye.count;i++){
     const tone=i<40?.95:i<60?.66:1;
     dye.setXYZ(i,.352*tone,.329*tone,.279*tone)
    }
    dye.needsUpdate=true
   }
   if(actor.id==='matron'&&p.kind==='skirt'){
    p.mesh.userData.skirtStart=active?3*p.width:0;
    const dye=p.mesh.geometry.attributes.dye;
    if(!p.stockDye)p.stockDye=dye.array.slice();
    dye.array.set(p.stockDye);
    if(active)for(let i=0;i<3*p.width;i++)dye.setXYZ(i,.123,.12,.11);
    dye.needsUpdate=true
   }
   bind.needsUpdate=true;
   for(const n of p.nodes)n.rest.fromBufferAttribute(bind,n.index);
   p.fitScarf(active);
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
  if(waist){waist.mesh.visible=active;waist.sew(true)}
  initial=true
 }
 return {step,render,debug,metrics,get panels(){return panels},refit,waist:waist?.mesh}
}
