import {models,cityMaterial} from './models.js'
import {T,scene,cam,Batch,clamp,canvasTex,decal,pi} from './render.js'
import {places} from './city.js'
import {car,driveModel,walk} from './vehicles.js'
import {onFoot} from './physics.js'
import {dist,$} from './hud.js'
import {cue} from './audio.js'

const rooms=new Map(),floor=310
const palette=[0xffffff,0xff8572,0x88eeff,0xe194ff,0xe3c585]
export function personalize(player,index){
 player.materials.forEach(m=>m.userData.fabric.value.setHex(palette[index%palette.length]))
}
const offers={
 Home:['Rest until morning',0],
 Garage:['Repair & refill',250],
 Dealer:['Buy 458 Gold',8800],
 Shop:['Change outfit',125],
 Police:['Pay fines',500]
}
function room(site){
 if(rooms.has(site))return rooms.get(site)
 const group=new T.Group(),b=new Batch(),ac=site.color,light=0xffe7bc,ink=0x1a1b2b
 group.position.y=floor;scene.add(group)
 b.box(0,-.12,0,18,.24,18,0x84766e,6)
 b.box(0,3,-6.6,16,7,.3,0x45475c)
 b.box(0,6,0,18,.4,18,0x34313a)
 for(let sign of [-1,1]){
  b.box(sign*7,3,0,.3,7,18,0x39313f)
  for(let i=-5;i<=6;i+=2){
   b.box(sign*6.78,3,i,.19,6,.11,ac,4)
   b.box(sign*4,5.74,i,4,.14,.13,light,4)
  }
 }
 for(let i=-6;i<=6;i+=.38)b.box(i,2.8,-6.35,.07,6,.09,0x222131)
 b.box(0,3.85,-6.21,9.4,1.91,.15,ink)
 b.box(0,2.9,-6.07,9.4,.05,.12,ac,4)
 const name=canvasTex(1024,256,c=>{
  c.textAlign='center';c.font='135px yellowtail';c.fillStyle='#fff8ea'
  c.shadowColor='#'+ac.toString(16).padStart(6,'0');c.shadowBlur=22
  c.fillText(site.name,512,163,946)
 })
 decal(group,name,0,3.93,-6.08,8.6,1.94)
 if(site.type==='Garage'||site.type==='Dealer'){
  b.box(0,.09,-3.5,6.5,.19,4.2,0x211f2a)
  b.box(0,.175,-1.4,6.48,.043,.046,ac,4)
  const sample=car(site.type==='Dealer'?0xffb314:0x20b4be,'sport')
  sample.a=1.19;sample.z=-3.57
  driveModel(sample,0,0)
  group.add(sample.root);sample.root.position.y=.2
  for(let x of [-4.3,4.3]){
   b.box(x,1.44,-4,.6,2.88,.61,0x484d60)
   b.box(x,1.42,-3.68,.23,2.7,.06,ac,4)
  }
 }else if(site.type==='Home'){
  const suite=models['apartment-room'].scene.clone()
  suite.traverse(m=>{if(m.isMesh)m.material=cityMaterial(m.material)})
  suite.position.set(0,.01,-3.65);suite.scale.set(1.94,1.72,1.49)
  group.add(suite)
 }else{
  b.box(0,.56,-3.4,7.6,1.11,1.4,0x493132)
  b.box(0,1.18,-3.4,7.9,.15,1.51,light)
  b.box(0,.81,-2.68,7.6,.06,.054,ac,4)
  for(let x of [-5,5])for(let j=0;j<5;j++){
   b.box(x,.28+j*.53,-4.54,2.06,.086,1.06,ink)
   for(let k=-1;k<=1;k++)b.box(x+k*.61,.48+j*.53,-4.54,.53,.33,.82,site.type==='Shop'?palette[(j+k+1)%5]:0x6193c9)
  }
  b.box(-1,1.7,-3.52,1.45,.84,.18,ink);b.box(-1,1.7,-3.41,1.33,.7,.07,ac,4)
 }
 b.mesh(group,false)
 rooms.set(site,group)
 return group
}
export function nearestSite(s){
 return places.find(p=>Math.abs(s.p.z-p.z)<7.6&&Math.abs(s.p.x-p.x)<21)
}
export function venue(s,actor,message){
 if(s.inside){
  s.inside.room.visible=false;actor.root.visible=!s.car
  Object.assign(actor,s.inside.origin)
  s.inside=null;cue('door');return
 }
 const site=nearestSite(s)
 if(!site)return message('Stop at a letter on the coastal map')
 if(s.heat&&site.type!=='Police')return message('Lose the patrol before entering')
 if(Math.abs(s.p.speed)>2.2||actor.air)return message('Stop to enter')
 const interior=room(site)
 s.inside={site,room:interior,origin:{x:actor.x,z:actor.z,a:actor.a,speed:0}}
 interior.visible=true;actor.root.visible=true
 Object.assign(actor,{x:0,z:2.14,a:0,speed:0})
 cue('door')
}
export function transact(s,actor,message,saveProgress){
 if(!s.inside)return
 const type=s.inside.site.type
 let cost=offers[type][1]
 if(type==='Dealer'&&s.owned)cost=0
 if(type==='Police'&&!s.heat)return message('No outstanding fines')
 if(type==='Garage'&&!s.car)return message('Return with your vehicle')
 if(s.cash<cost)return message('Insufficient funds')
 if(type==='Dealer'){
  if(!s.car)return message('Return with a trade-in')
  if(s.car.gold)return message('Already driving the 458 Gold')
  const v=car(0xffb314,'sport')
  const prev=s.car
  prev.root.visible=false;scene.remove(prev.root)
  Object.assign(v,{x:prev.x,z:prev.z,a:prev.a,speed:0,gold:true})
  s.car=s.p=v;s.owned=true
 }
 if(type==='Garage'){s.car.damage=0;s.fuel=100}
 if(type==='Shop'){s.outfit=((s.outfit||0)+1)%palette.length;personalize(actor,s.outfit)}
 if(type==='Home')s.hour=9
 if(type==='Police'){s.heat=0;s.busted=0}
 s.cash-=cost;saveProgress();message(({Home:'Rested until 9 AM',Police:'Fines cleared',Garage:'Ready to drive',Shop:'Outfit changed',Dealer:'458 Gold delivered'})[type])
}
export function indoorFrame(s,p,dt,gas,reverse,steer){
 onFoot(p,dt,0,+gas-+reverse,steer,false,false,true)
 p.x=clamp(p.x+Math.sin(p.a)*p.speed*dt,-3.45,3.45)
 p.z=clamp(p.z-Math.cos(p.a)*p.speed*dt,-.92,3.1)
 walk(p,p.speed,dt);p.root.position.y=floor
 cam.position.set(p.x*.78,floor+2.59,p.z+4.77)
 cam.rotation.set(-.126,0,0,'YXZ')
}
export function venueHUD(s){
 const site=s.inside?.site??nearestSite(s)
 const button=$('visit')
 button.hidden=!s.inside&&(!site||Math.abs(s.p.speed)>4)
 if(site)button.textContent=s.inside?'E   Exit '+site.name:'E   Enter '+site.name
 $('buy').hidden=!s.inside
 if(s.inside){
  const [name,cost]=offers[site.type]
  $('buy').textContent='Q   '+(site.type==='Dealer'&&s.owned?'Collect 458 Gold':name+(cost?'  $'+cost:''))
 }
}
