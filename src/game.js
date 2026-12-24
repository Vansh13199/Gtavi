import {trails} from './trails.js'
import {seatDriver,characters,styles} from './people.js'
import {pursuit} from './pursuit.js'
import {venue,transact,personalize,indoorFrame} from './venues.js'
import {drivetrain,slide,sidewalk,onFoot} from './physics.js'
import {T,scene,rnd,pick,pi,tau,sin,cos,clamp,mix,cam,canvasTex} from './render.js'
import {obstacles,buildings,phase,WEST,NORTH,SOUTH,places} from './city.js'
import {car,driveModel,person,walk,carName} from './vehicles.js'
import {dist,route,street} from './hud.js'
import {cue,effects} from './audio.js'

const jobs=[
 {name:'Pier Pressure',desc:'A package is waiting by the Ferris wheel. Pick it up and take it to the north end of Ocean Drive.',reward:850,stops:[[6,79,'Reach the pier'],[6,-183,'Deliver the package']]},
 {name:'Golden Hour',desc:'Beat the clock through Midtown. The timer starts at the first gate.',reward:1600,seconds:68,stops:[[-2,-297,'Reach the starting gate'],[-204,-300,'Cross Midtown'],[-205,-106,'Turn south at the towers'],[-394,-103,'Race to Civic Center']]},
 {name:'Hot Cargo',desc:'Pick up the case, shake the patrol and drop it at the Ventura lockup. Stay ahead of the cruisers to clear your stars.',reward:2300,wanted:2,stops:[[-403,32,'Collect the case'],[-303,251,'Reach the lockup']]},
 {name:'The Switch',desc:'Meet the driver in Little Sol. Stop near a different car and press F to get out, then F again beside your new ride. Deliver it to Ocean Drive.',reward:1750,swap:true,stops:[[-200,304,'Meet the driver'],[4,310,'Deliver the new car']]},
 {name:'Runway Express',desc:'Move a flight case from the canal to the terminal before departure. Use the long bridge on the west side.',reward:3300,seconds:110,stops:[[-500,378,'Collect the flight case'],[-796,390,'Take the west bridge'],[-800,682,'Cross the airfield'],[-1000,698,'Reach the terminal']]},
 {name:'Pine Ridge',desc:'Head north on the highway and deliver the spare parts in Wild Pines.',reward:4200,stops:[[-900,293,'Reach the highway'],[-900,-351,'Head to Red Hills'],[-1100,-645,'Find the ranger station']]},
 {name:'Last Light',desc:'Hit the three gates on the waterfront run, evade the patrol and take the payout at the pier.',reward:4000,wanted:3,stops:[[6,204,'Reach the starting gate'],[-98,101,'Pass Little Sol'],[-102,-99,'Pass Midtown'],[6,79,'Finish at the pier']]}
]
function readSave(){
 try{
  const v=JSON.parse(localStorage.getItem('sunset-heat-1'))
  if(v&&Number.isInteger(v.index)&&v.index>=0&&v.index<jobs.length&&Number.isSafeInteger(v.cash))return v
 }catch{}
 return {index:0,cash:12450}
}
const save=readSave()
export const keys=new Set()
export const state={hour:15.95,wet:0,storm:false,time:0,paused:false,p:null,car:null,traffic:[],cops:[],heat:0,busted:0,cooldown:0,cash:save.cash,owned:!!save.owned,outfit:save.outfit||0,character:characters[save.character]?Number(save.character):0,fuel:100,index:save.index,stage:0,limit:0,free:false,custom:null,heading:0,view:0,orbit:0,tilt:0,drag:false,active:false}
const s=state
const walkers=[],players=[]
let avatar,driverRig,carToSwap,velocity=0,steering=0,drift=0,hitTime=-2,lastHeat=-9,shake=0,look=0,orbitDelay=0
const colors=[0x29afb2,0xf1b543,0x485389,0x302a3d,0xd4d9db,0x6ba9d7,0xb6345c]
const angle=a=>Math.atan2(sin(a),cos(a))
const held=(a,b)=>keys.has(a)||keys.has(b)
const near=(x)=>Math.round(x/100)*100
const marker=new T.Group()
scene.add(marker)
const ring=new T.Mesh(new T.RingGeometry(4.6,5.11,64),new T.MeshBasicMaterial({color:0xffda4d,side:T.DoubleSide,transparent:true,opacity:.9}))
ring.rotation.x=-pi/2;marker.add(ring)
const gradient=canvasTex(4,128,c=>{
 let g=c.createLinearGradient(0,0,0,128);g.addColorStop(0,'#ffdc4800');g.addColorStop(1,'#ffb517aa');c.fillStyle=g;c.fillRect(0,0,4,128)
})
const wall=new T.Mesh(new T.CylinderGeometry(5.05,5.05,2.6,48,1,true),new T.MeshBasicMaterial({map:gradient,side:T.DoubleSide,transparent:true,depthWrite:false}))
wall.position.y=1.3;marker.add(wall)
export function message(str,seconds=2.45){s.msg=str;s.until=s.time+seconds}
function saveProgress(){
 try{localStorage.setItem('sunset-heat-1',JSON.stringify({index:s.index,cash:s.cash,owned:s.owned,outfit:s.outfit,character:s.character}))}catch{}
}
function objective(){
 const current=jobs[s.index],stop=current.stops[s.stage]
 const swapping=current.swap&&s.stage&&(!s.car||carToSwap===s.car)
 const waiting=s.heat&&current.wanted&&s.stage===current.stops.length-1
 s.job=s.free?{name:s.custom?'City GPS':'Free roam',text:s.custom?'Reach the waypoint':'Open the map to set GPS',desc:'Explore Costa Dorada. Click a street on the map to mark a destination, or play jobs to earn cash.'}
 :{...current,text:swapping?'Switch cars with F':waiting?'Lose the police':stop[2]}
 s.goal=s.free?s.custom:swapping||waiting?null:{x:stop[0],z:stop[1]}
 s.route=route(s.p,s.goal)
 marker.visible=!!s.goal
 if(s.goal)marker.position.set(s.goal.x,.1,s.goal.z)
}
function resetJob(){s.stage=0;s.limit=0;carToSwap=null;objective()}
export function roam(free,custom=null){
 s.free=free;s.custom=custom;resetJob()
}
function raiseHeat(level){
 s.heat=clamp(level,1,5);s.cooldown=9+s.heat*2;lastHeat=s.time
 if(!s.free&&s.stage&&jobs[s.index].wanted)message('Police alerted • Keep moving')
 else message('Wanted • Outrun the patrol')
}
function progress(dt){
 if(s.limit){
  s.limit-=dt
  if(s.limit<=0){message('Time up • Return to the start');cue('bad');resetJob();return}
 }
 objective()
 if(!s.goal||dist(s.p,s.goal)>8)return
 if(s.free){s.custom=null;message('Destination reached');cue('good');objective();return}
 if(!s.car){message('Find a car to continue',.4);return}
 const job=jobs[s.index]
 s.stage++
 if(s.stage===job.stops.length){
  s.cash+=job.reward;save.index=(s.index+1)%jobs.length;s.index=save.index
  message(job.name+' complete  +$'+job.reward.toLocaleString('en-US'),3)
  if(!s.index){s.free=true;message('All jobs complete • +$4,000',4)}
  saveProgress();resetJob()
 }else{
  if(s.stage===1){
   if(job.seconds)s.limit=job.seconds
   if(job.wanted)raiseHeat(job.wanted)
   else if(job.swap){carToSwap=s.car;message('Switch to another car')}
   else message(job.seconds?'Go!':'Package collected')
  }
  objective()
 }
 cue('good')
}
function position(obj,x,z,a=0,speed=0){Object.assign(obj,{x,z,a,speed});return obj}
export function setup(){
 s.car=s.p=position(car(s.owned?0xffb314:0xdf1020),6.48,256);s.car.gold=s.owned
 avatar=players[s.character]=person(true,s.character);avatar.root.visible=false;personalize(avatar,s.outfit)
 function npc(x,z,a,speed,kind='sedan',color=pick(colors)){
  const v=position(car(color,kind),x,z,a,speed)
  v.cruise=speed;v.origin={x,z};v.horizontal=!!Math.round(sin(a));s.traffic.push(v)
 }
 npc(2.18,209,0,10,'sedan',0x29a8b0);npc(-6.35,199,pi,10,'suv',0xfcaa36)
 npc(-2.17,158,pi,11);npc(2.18,76,0,9)
 npc(-7.4,239,pi,0,'classic',0x22585e);npc(-7.4,131,pi,0,'suv')
 npc(-207,318,pi,0,'sport',0xffac17)
 npc(-2.23,220,pi,9,'sedan',0x283853)
 npc(-6.61,173,pi,8,'hatch',0x961537)
 npc(-7.29,273,pi,0,'suv',0xe9e4d8)
 for(let z=-850;z<=850;z+=100){
  if(z<100||z>350)npc(-7.42,z,pi,0,pick(['sedan','hatch','classic','suv']))
  if(z!==450)npc(-100*(1+Math.floor(rnd()*10))+7.32,z,0,0,pick(['sedan','hatch','classic','suv']))
 }
 for(let i=0;i<12;i++){
  for(let j=0;j<4;j++){
   const d=j%2?-1:1
   npc(-100*(i+1)+d*2.28,j*421-740+rnd()*85,d===1?0:pi,9+i*.64,['suv','classic','sedan','hatch'][(j+i)%4])
  }
 }
 for(let i=-9;i<=9;i++)for(let d of [-1,1])npc(-579-d*(74+352*rnd()),i*100+2.3*d,d*pi/2,8+rnd()*4)
 for(let i=0;i<5;i++){
  let cop=car(0x202033,'police');cop.root.visible=false;s.cops.push(cop)
 }
 for(let i=0;i<139;i++){
  let x=i<64?(i%2?13.07:-11.9):-100*(1+i%11)+11.7,z=i<8?248-i*9:rnd()*1740-870
  const walker=position(person(),x,z,rnd()>.5?0:pi,1+rnd()*.43)
  if(i<8&&i%3===0)walker.speed=0
  if(i>=64){
   let cx=100*Math.round((x-50)/100)+50,cz=100*Math.round((z-50)/100)+50
   const path=sidewalk(cx,cz,i%2)
   if(path.length&&cz!==450){
    walker.route=path;walker.next=i%path.length
    Object.assign(walker,path[(walker.next+1)%path.length])
   }
  }
  walkers.push(walker)
 }
 s.orbit=-.185;orbitDelay=3.8;objective();update(0)
}
function overlap(p,r,o){
 return Math.abs(p.x-o.x)<o.w+r&&Math.abs(p.z-o.z)<o.d+r
}
function blocked(p,r){
 return p.x< -1209+r||p.x>19.35-r||Math.abs(p.z)>909-r||obstacles.some(o=>overlap(p,r,o))
}
function stopMotion(){
 velocity=steering=drift=0;s.p.steer=s.p.slip=s.p.pitch=s.p.yaw=s.p.roll=s.p.speed=0;s.heading=s.p.a;s.orbit=0;s.tilt=0;look=0
}
export function reset(){
 if(!s.car){
  s.car=s.traffic.reduce((a,b)=>dist(s.p,a)<dist(s.p,b)?a:b)
  s.traffic.splice(s.traffic.indexOf(s.car),1);avatar.root.visible=false;s.p=s.car
 }
 const p=s.p,at=street(p)
 p.springs=null;p.body.position.y=0;p.root.visible=true
 if(at.x===near(at.x)){
  p.a=at.z<0?pi:0;p.x=at.x+cos(p.a)*6.35;p.z=at.z
 }else{
  p.a=at.x<-600?pi/2:-pi/2;p.x=at.x;p.z=at.z+sin(p.a)*6.35
 }
 stopMotion();s.fuel=100;message('Back on the road',1.6)
}
export function changeCharacter(){
 if(s.car)return message('Exit the car to switch characters',1.4)
 if(avatar.air||s.inside)return
 const previous=avatar
 previous.root.visible=false
 s.character=(s.character+1)%characters.length
 avatar=players[s.character]??=person(true,s.character)
 position(avatar,previous.x,previous.z,previous.a,previous.speed)
 avatar.root.visible=true
 personalize(avatar,s.outfit)
 s.p=avatar
 message(styles[s.character],1.3)
 saveProgress()
}
export function visit(){venue(s,avatar,message)}
export function purchase(){transact(s,avatar,message,saveProgress)}
export function interact(){
 let p=s.p
 if(s.car){
  if(Math.abs(p.speed)>3){message('Slow down to exit',1.4);return}
  let exit
  for(let d of [-1.92,1.92,-2.55,2.55]){
   let pt={x:p.x+cos(p.a)*d,z:p.z+sin(p.a)*d}
   if(!blocked(pt,.3)&&s.traffic.every(o=>dist(pt,o)>2)){exit=pt;break}
  }
  if(!exit){message('No room to exit');return}
  if(driverRig)driverRig.visible=false
  p.u.cockpit.value=0;stopMotion();p.cruise=0;s.traffic.push(p)
  s.car=null;s.p=position(avatar,exit.x,exit.z,p.a)
  avatar.root.visible=true;avatar.air=avatar.vy=0;cue("door")
 }else{
  if(p.air)return
  let v=s.traffic.reduce((a,b)=>dist(p,a)<dist(p,b)?a:b)
  if(dist(v,p)>4.9){message('Move closer to a car');return}
  s.traffic.splice(s.traffic.indexOf(v),1);avatar.root.visible=false
  s.p=s.car=v;v.root.visible=true;stopMotion();cue("door")
  if(v.cruise)raiseHeat(s.heat+1)
  message(carName(v.kind),1.45)
 }
 objective()
}
function traffic(dt){
 for(let v of s.traffic){
  if(v.cruise){
   const axis=v.horizontal?'x':'z',cross=v.horizontal?'z':'x'
   const d=Math.round(v.horizontal?sin(v.a):-cos(v.a))
   const atJunction=Math.abs(v[axis]-near(v[axis]))
   const gap=(near(v[axis])-v[axis])*d
   let target=v.cruise
   if(phase(s.time)!==+v.horizontal&&gap>=12.5&&atJunction<33)target=Math.min(target,Math.sqrt(10*Math.max(0,gap-13)))
   const avoid=o=>{
    if(v===o||Math.abs(v[cross]-o[cross])>=2.15)return
    const space=(o[axis]-v[axis])*d
    if(space>0&&space<24)target=Math.min(target,Math.sqrt(12*Math.max(0,space-5.5)))
   }
   avoid(s.p)
   if(v.root.visible)for(let other of s.traffic)avoid(other)
   v.braking=target<v.speed-.4
   v.speed+=clamp(target-v.speed,-dt*7,dt*3.5)
   v[axis]+=v.speed*d*dt
   if(v[axis]>(v.horizontal?1:901)||v[axis]<(v.horizontal?-1201:-901)){
    v[axis]=clamp(v[axis],v.horizontal?WEST:NORTH,v.horizontal?0:SOUTH)
    v.a=angle(v.a+pi);v[cross]=near(v[cross])+(v.horizontal?-d:d)*2.28
   }
  }
  v.root.visible=dist(v,s.p)<139
  if(v.root.visible)driveModel(v,dt,s.time,0,v.braking)
 }
 for(let v of walkers){
  if(v.route){
   const target=v.route[v.next]
   if(dist(v,target)<.45)v.next=(v.next+1)%v.route.length
   else{
    v.a=Math.atan2(target.x-v.x,v.z-target.z)
    v.x+=sin(v.a)*v.speed*dt
   }
  }
  v.z-=cos(v.a)*v.speed*dt
  if(Math.abs(v.z)>898){v.z=clamp(v.z,-898,898);v.a=pi-v.a}
  v.root.visible=dist(v,s.p)<91
  if(v.root.visible){
   v.pending=(v.pending||0)+dt
   if(v.pending>=(dist(v,s.p)<30?.016:.072)){walk(v,v.speed,v.pending);v.pending=0}
  }
 }
}
function patrol(dt){
 let min=Infinity
 for(let i=0;i<s.cops.length;i++){
  const cop=s.cops[i]
  if(i>=s.heat){cop.root.visible=false;continue}
  if(!cop.root.visible){
   const p=s.p
   const start=street({x:p.x-sin(p.a)*(39+i*14),z:p.z+cos(p.a)*(39+i*14)})
   if(dist(start,p)<18){start.z=clamp(start.z+(p.z>0?-42:42),NORTH,SOUTH);Object.assign(start,street(start))}
   position(cop,start.x+i*1.1,start.z,p.a,10)
   cop.root.visible=true
  }
  let d=dist(cop,s.p)
  const target=d<23?s.p:route(cop,s.p).find(o=>dist(o,cop)>9)||s.p
  let turn=angle(Math.atan2(target.x-cop.x,cop.z-target.z)-cop.a)
  cop.a+=clamp(turn,-dt*3.5,dt*3.5)
  cop.speed=mix(cop.speed,Math.min(19+i+s.heat*1.7,d*2)*clamp(1-Math.abs(turn)*.48,.15,1),Math.min(1,dt*3))
  if(d>4.35){
   cop.x+=sin(cop.a)*cop.speed*dt;cop.z-=cos(cop.a)*cop.speed*dt
  }
  for(let o of buildings)if(overlap(cop,1,o))push(cop,o,1)
  driveModel(cop,dt,s.time);min=Math.min(min,d)
 }
 if(s.heat){
  s.cooldown-=dt*(min<21?.36:1)
  s.busted=clamp(s.busted+dt*(min<6&&Math.abs(s.p.speed)<4?1:-2),0,3)
  if(s.busted>=3){
   s.cash=Math.max(0,s.cash-350);saveProgress();reset();resetJob()
   s.busted=0;s.heat=0;message('Busted • $350 fine');cue('bad')
  }else if(s.cooldown<=0){
   s.heat=0;s.busted=0;message('Patrol lost');cue('good')
  }
 }
 return min
}
function push(p,o,r){
 const x=p.x-o.x,z=p.z-o.z,dx=o.w+r-Math.abs(x),dz=o.d+r-Math.abs(z)
 if(dx<dz)p.x+=dx*(x<0?-1:1)
 else p.z+=dz*(z<0?-1:1)
}
function crash(speed,vehicle=false){
 if(s.time-hitTime<.43)return
 if(s.car){
  s.car.damage=clamp((s.car.damage||0)+Math.round(speed*.67),0,100)
 }
 hitTime=s.time;shake=Math.min(.24,speed*.008);cue('hit')
 if(speed>12&&vehicle&&s.time-lastHeat>2.8)raiseHeat(s.heat+1)
}
function move(p,dt,r){
 let dx=sin(p.a+drift)*velocity*dt,dz=-cos(p.a+drift)*velocity*dt
 if(!s.car)[dx,dz]=slide(p,dx,dz)
 p.x+=dx;p.z+=dz
 let hit=false
 const rad=s.car?1.18:r
 const eastLimit=s.car?19.3:40
 if(p.x<-1209+rad||p.x>eastLimit-rad||Math.abs(p.z)>909-rad){
  p.x=clamp(p.x,-1209+rad,eastLimit-rad);p.z=clamp(p.z,-909+rad,909-rad);hit=true
 }
 if(s.car)for(let o of obstacles){
  if(!overlap(p,rad+1.12,o))continue
  for(let f of s.car?[-1.16,1.16]:[0]){
   let at={x:p.x+sin(p.a)*f,z:p.z-cos(p.a)*f}
   if(!overlap(at,r,o))continue
   let old={...at};push(at,o,r)
   p.x+=at.x-old.x;p.z+=at.z-old.z;hit=true
  }
 }
 for(let v of s.traffic){
  if(dist(v,p)>5)continue
  for(let f of s.car?[1.16,-1.16]:[0])for(let g of [1.16,-1.16]){
   let x=p.x-v.x+sin(p.a)*f-sin(v.a)*g,z=p.z-v.z-cos(p.a)*f+cos(v.a)*g,d=Math.hypot(x,z)
   if(d<r+1){
    let depth=(r+1-d)/Math.max(.001,d)
    p.x+=x*depth;p.z+=z*depth
    if(s.car&&Math.abs(velocity-v.speed)>4)crash(Math.abs(velocity-v.speed),true)
    hit=true
   }
  }
 }
 if(hit&&s.car){
  if(Math.abs(velocity)>6)crash(Math.abs(velocity))
  velocity*=-.18;drift=0
 }
}
export function orbit(delta,dy=0){if(s.car)s.orbit+=delta;else s.heading+=delta;s.tilt=clamp(s.tilt+dy,-.39,.74);orbitDelay=2.35}
const head=new T.Vector3()
let boom=0,boomSpeed=0,ground=0
function camera(dt){
 const p=s.p,walking=!s.car,first=s.view===3,back=keys.has('KeyB')
 const fast=Math.abs(p.speed)
 orbitDelay-=dt
 if(fast>.45&&!s.drag&&s.time<3.8&&Math.abs(s.orbit+.185)<.001)orbitDelay=0
 if(!s.drag&&orbitDelay<=0&&!walking&&s.active){
  s.orbit=angle(s.orbit)*Math.exp(-dt*4.6)
  s.tilt*=Math.exp(-dt*4.6)
 }
 look=mix(look,back?pi:0,1-Math.exp(-dt*16))
 if(!walking)s.heading+=angle(p.a+drift*.58-s.heading)*(1-Math.exp(-dt*8.2))
 const a=s.heading+look+s.orbit
 const j=shake*sin(103*s.time)
 const bob=walking?sin(s.time*(fast>3?17:10))*.016*Math.min(fast,2):0
 const baseFov=cam.aspect<1?67:50
 const targetFov=first?(walking?78:79):baseFov+Math.min(12,fast*.19)
 if(Math.abs(targetFov-cam.fov)>.03){
  cam.fov=mix(cam.fov,targetFov,1-Math.exp(-dt*7));cam.updateProjectionMatrix()
 }
 if(walking){
  avatar.model.visible=!first
  ground=mix(ground,avatar.root.position.y,1-Math.exp(-dt*19))
 }else{
  ground=mix(ground,p.body.position.y,1-Math.exp(-dt*12))
  p.u.cockpit.value=+first
  driverRig=seatDriver(p,avatar,first)
 }
 if(first){
  if(walking){
   cam.position.set(p.x,1.65+ground+p.air+bob,p.z)
   cam.rotation.set(-.048-s.tilt,-a,j*.07,'YXZ')
  }else{
   const wheel=p.steeringWheel.position
   head.copy(wheel)
   head.z+=.371;head.y+=p.kind==='sedan'?.223:.269
   head.applyEuler(p.body.rotation).add(p.body.position).applyEuler(p.root.rotation)
   cam.position.copy(p.root.position).add(head)
   cam.rotation.set(-.115-s.tilt+p.pitch*.62+j*.08,-p.a-s.orbit-look,p.roll*.55+j*.12,'YXZ')
  }
 }else{
  const distance=walking?[3.18,4.77,2.15][s.view]:[6.69,10.5,4.63][s.view]
  const target=walking?distance:distance+fast*.014
  if(!boom||!dt||Math.abs(target-boom)>5){boom=target;boomSpeed=0}
  boomSpeed+=((target-boom)*99-19*boomSpeed)*dt
  boom+=boomSpeed*dt
  let d=boom*cos(s.tilt)
  const shoulder=walking?.52:0
  const ox=p.x+shoulder*cos(a),oz=p.z+shoulder*sin(a)
  let h=walking?[1.72,2.43,1.63][s.view]+.59*p.air+bob*.53:[1.97,5.25,1.47][s.view]+(p.kind==='suv'?.38:p.kind==='sport'?0:.18)
  h+=ground+boom*sin(s.tilt)
  const targetHeight=walking?1.29+ground:1.03+ground
  for(let i=.5;i<d;i+=.45){
   const q={x:ox-sin(a)*i,z:oz+cos(a)*i}
   if(buildings.some(o=>overlap(q,.32,o))){d=Math.max(.36,i-.42);h+=.45;break}
  }
  h=Math.max(ground+.35,h)
  const pitch=walking?[.074,.16,.068][s.view]:[.068,.29,.055][s.view]
  const angleDown=d<boom*cos(s.tilt)-.1?Math.atan2(h-targetHeight,d):Math.max(-.19,pitch+s.tilt)
  cam.position.set(ox-sin(a)*d+j,h+j*.57,oz+cos(a)*d)
  cam.rotation.set(-angleDown,-a,j*.073-steering*.016,'YXZ')
 }
 shake*=Math.exp(-dt*7)
}
export function update(dt){
 s.time+=dt
 s.hour=(s.hour+dt/34)%24;s.wet=mix(s.wet,+s.storm,1-Math.exp(-dt*1.3))
 const p=s.p,gas=held('KeyW','ArrowUp'),reverse=held('KeyS','ArrowDown'),shift=held('ShiftLeft','ShiftRight')
 const steer=+held('KeyD','ArrowRight')-+held('KeyA','ArrowLeft')
 if(s.inside){
  avatar.model.visible=true
  indoorFrame(s,avatar,dt,gas,reverse,steer)
  effects({paused:true},false,false,Infinity)
  return
 }
 let slip=false
 if(s.car){
  const brake=keys.has('Space'),boost=gas&&shift&&s.fuel>.1&&!brake
  drivetrain(p,dt,{throttle:gas,reverse,hand:brake,steer,boost,wet:s.wet||0})
  velocity=p.speed;drift=p.slip;steering=p.steer/.58
  const fast=Math.abs(velocity)
  s.fuel=clamp(s.fuel+dt*(boost?-24:shift?0:8),0,100)
  slip=brake&&fast>7
  move(p,dt,1.03)
  p.speed=velocity
  driveModel(p,dt,s.time,steering,p.braking,boost)
  p.body.rotation.x=p.pitch
  p.body.rotation.z=p.roll
 }else{
  const jump=keys.delete('Space')
  if(jump&&Math.abs(p.x-19.45)<1.53&&!p.air){
   p.vy=5.93;p.air=.015;p.vault=p.x<19.45?1:-1
  }
  onFoot(p,dt,s.heading,+gas-+reverse,steer,shift,jump,false)
  if(p.vault){
   if(p.air>.03)p.x+=p.vault*dt*3.3
   else p.vault=0
  }
  velocity=p.speed
  move(p,dt,.29)
  p.speed=velocity;walk(p,Math.abs(velocity),dt);p.root.position.y=p.x>19.45?(Math.abs(p.z-79)<11&&p.x>=20?.93:-.12):Math.abs(p.x-near(p.x))>9.45&&Math.abs(p.z-near(p.z))>9.45||p.x>9.46?.19:0
 }
 trails(s,dt)
 traffic(dt)
 const min=patrol(dt)
 pursuit(s,dt,()=>{crash(Math.abs(velocity));velocity*=.29;p.speed=velocity},message)
 progress(dt);camera(dt)
 effects(s,gas,slip,min)
}
