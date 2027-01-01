const drawings={
 "traveler": "../generated_images/exec-91e35cfd-7a90-4696-a931-5fa5eadedef1.png",
 "engineer": "../generated_images/exec-890bec04-673e-43ff-9bad-032ac9932bdf.png",
 "waitress": "../generated_images/exec-fce7c9b7-a9c6-4294-917b-7e59fc174856.png",
 "present": "../generated_images/exec-50dac662-ec13-4fc2-9b1d-245b17c1963b.png",
 "mother": "../generated_images/exec-d835673b-afeb-4c8e-aeec-fd873a5e5406.png",
 "child": "../generated_images/exec-205213b4-6a6d-4b56-ae8f-d70c7abef2e8.png",
 "nurse": "../generated_images/exec-d3210e26-34ca-4371-9510-88c1bb49619f.png",
 "background": "../generated_images/exec-bd6c91c5-a765-4ad1-a389-cdd8b9fc1803.png",
 "driver": "../generated_images/09-The-Driver.png",
 "physicist": "../generated_images/exec-ccc39fcd-c8e8-4be8-ae0f-d2c3cad4d31f.png",
 "watchman": "../generated_images/exec-58a6d82e-3981-46ec-8ce5-779cde85099a.png",
 "reader": "../generated_images/exec-8f8c64e9-ba98-4752-ae75-ee017a3348dd.png",
 "patron": "../generated_images/exec-894da588-e219-41fd-9906-ec0bc64b98f5.png",
 "matron": "../generated_images/exec-6dc63229-2491-4bb2-b7b6-e2a8eca25f24.png",
 "guest": "../generated_images/exec-e490e106-9da1-40e8-a009-848870ba703f.png",
 "socialite": "../generated_images/exec-6a56761c-26ba-4c60-b686-f6b881e0ff44.png"
};
const castList={
 traveler:['The Traveler','Union Station',1,'lift carry'],
 engineer:['Two Coffees','Star Diner',1.04,'coffees offer passCup map'],
 waitress:['The Waitress','Star Diner',.97,'pour serve wipe'],
 present:['The Present',"Hale’s",1.09,'parcel adjust'],
 mother:['The Mother','Main Street',1.06,'together attend bag'],
 child:['The Child','Main Street',.77,'together attend point'],
 nurse:['Night Nurse','Memorial',1.02,'watch bag'],
 driver:['The Driver','Cab 27',1.03,'search passCup map'],
 physicist:['The Physicist','Oak House',1.1,'reel tape'],
 watchman:['The Watchman','Freight Yard',1.13,'signal search'],
 reader:['The Reader','Star Diner',1.01,'read'],
 patron:['The Regular','Star Diner',1.2,'sip'],
 matron:['The Matron','Main Street',1.14,'bag watch'],
 guest:['The Guest','Christmas party',1.03,'toast'],
 socialite:['The Hostess','Christmas party',.95,'toast']
};
// Seconds per stride, vertical excursion, toe clearance, arm delay in
// radians, left/right bias and time to gather before the first step.
const rhythms={
 traveler:{cycle:1.12,bob:.012,lift:.046,lag:.41,bias:.035,gather:.46},
 driver:{cycle:1.31,bob:.018,lift:.034,lag:.57,bias:.09,gather:.61},
 waitress:{cycle:1.065,bob:.012,lift:.039,lag:.32,bias:-.06,gather:.43},
 engineer:{cycle:.986,bob:.014,lift:.052,lag:.23,bias:-.04,gather:.28},
 child:{cycle:.847,bob:.020,lift:.066,lag:.49,bias:.18,gather:.23},
 nurse:{cycle:1.225,bob:.010,lift:.032,lag:.51,bias:-.085,gather:.53}
};
const commonClips={
 rest:['Bind pose',2],wait:['Wait & look',8],cold:['Shiver',6],hail:['Hail cab',5],
 walk:['Walk',1.12],brisk:['Brisk walk',.94],turn:['Turn & return',4.6],
 approach:['Start, walk & stop',4.8],reach:['Reach & withdraw',4],sit:['Sit & rise',6.2],
 twist:['Twist',4],swim:['Swim',4.4],potato:['Mashed Potato',3.6]
};
const parts={
 read:['Read the paper',8],sip:['Coffee break',7],toast:['Raise a glass',5],
 passCup:['Hand off coffee',6.8],lift:['Lift & set down',7],carry:['Carry case',1.28],coffees:['Carry two coffees',1.4],
 offer:['Offer the second cup',5.4],map:['Trace the route',5],
 pour:['Pour coffee',6.4],serve:['Carry pot',1.25],wipe:['Wipe the counter',4.6],
 parcel:['Walk with parcel',1.42],adjust:['Shift the weight',5.7],
 together:['Walk hand in hand',2.72],attend:['Check the scarf',5.6],bag:['Carry handbag',1.32],
 point:['Look up & point',4.8],watch:['Check the time',4.6],search:['Sweep flashlight',6],
 reel:['Inspect film reel',5.8],tape:['Start the recorder',5.6],signal:['Wave cab through',5.2]
};
function clipsFor(id){
 const clips={};
 const add=(k,[label,duration],section)=>clips[k]={label,duration,section};
 if(id==='traveler')add('story',['Union Station',34],'Narrative');
 for(const key of castList[id][3].split(' '))add(key,parts[key],'Character studies');
 for(const [k,c] of Object.entries(commonClips)){
  if(k==='walk'&&rhythms[id]){
   const {cycle,gather}=rhythms[id];
   add(k,['Walk',cycle],'Movement');
   add('crossing',['Walk → wait → walk',4*cycle+8+gather],'Movement');
   continue
  }
  if(!clips[k])add(k,[c[0],+(c[1]*castList[id][2]).toFixed(3)],['twist','swim','potato'].includes(k)?'1960s dance studies':'Movement')
 }
 for(const [k,c] of Object.entries(vehicleClips))if(id==='driver'||k==='enter'||k==='exit')add(k,[c.label,c.duration],'Cab 27');
 return clips
}
