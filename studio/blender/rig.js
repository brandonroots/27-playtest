// Use the same bind landmarks for the Blender export and live studio.
// Coordinates below are in the 1.82 m pattern, before individual scaling.
// Pelvis and knee lift (mm), relative torso width and depth, arm girth.
// Raise the wrist and its prop socket together. Split the change across
// both arm segments, retaining the hand's local grip and forearm twist.
const wristRise={waitress:24,socialite:28,nurse:19,physicist:21,mother:23,
 matron:29,reader:20,watchman:9,driver:11,engineer:8,patron:7,guest:8,present:9};
const studyCuts={
 engineer:[102,32,1.09,1.02,1.03], present:[83,22,1.29,1.32,1.13],
 mother:[123,40,.99,1.04,.91], child:[29,9,1.01,1.03,.99],
 nurse:[117,36,.98,1,.92], driver:[94,28,1.17,1.13,1.12],
 physicist:[112,35,.96,.96,.89], watchman:[89,26,1.16,1.1,1.06],
 reader:[105,34,.95,.94,.9], patron:[65,18,1.36,1.43,1.16],
 matron:[96,28,1.05,1.1,.96], guest:[115,37,1,.98,.94],
 socialite:[144,44,.91,.93,.84]
};
function fitStudyRig(a,active){
 const {rig:r,id}=a, k=a.height/1.82;
 if(!!r.study===active)return;
 const cut=studyCuts[id],female=id==='waitress',rise=cut?cut[0]/1000:female?.164:.105;
 if(!r.stock)r.stock=Object.fromEntries(Object.entries(r.rest).map(([n,p])=>[n,p.clone()]));
 for(const [name,p] of Object.entries(r.rest))p.copy(r.stock[name]);
 if(active){
  const p=r.rest;
  p.Hips.y+=rise*k;
  p.Spine.y+=(cut?rise*.66:female?.12:.07)*k;
  p.Chest.y+=(cut?rise*.22:female?.037:.021)*k;
  for(const side of ['Left','Right']){
   const shorten=(wristRise[id]||0)*.001*k;
   p[side+'LowerArm'].y+=.4*shorten;
   p[side+'Hand'].y+=shorten;
   p[side+'Grip'].y+=shorten;
   p[side+'UpperLeg'].y+=rise*k;
   p[side+'LowerLeg'].y+=(cut?cut[1]/1000:female?.046:.026)*k;
   if(!cut&&!female){
    p[side+'Shoulder'].add(V(0,.036,-.027));
    p[side+'UpperArm'].add(V(0,.032,-.040));
    p[side+'LowerArm'].add(V(0,0,-.030))
   }
  }
 }
 r.study=active;
 r.rebind();
 if(!cut&&!female){
  garment.refit(active?rise:0);
  a.seated.refit(active);
  for(const sleeve of sleeves)sleeve.refit(active);
  lastPose=null
 }else a.fabric.refit(active,cut?rise*k:0);
 if(lab?.actors.includes(a))lab.last=undefined
}
