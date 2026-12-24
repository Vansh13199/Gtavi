import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1152,height:702}})
 const errors=[]
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text());console.log(m.text().slice(0,250))})
 await p.goto(new URL('checks/test.html',import.meta.url).href)
 await p.waitForSelector('body[data-ready]',{state:'attached',timeout:30000})
 const snap=async name=>{
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  await p.screenshot({path:'checks/'+name+'.jpg',quality:89})
 }
 await snap('city')
 const carKinds=await p.evaluate(()=>[...new Set([check.s.car,...check.s.traffic,...check.s.cops].map(c=>c.kind))])
 assert.equal(carKinds.length,6)
 for(let view=1;view<=3;view++)await p.keyboard.press('c')
 await snap('cockpit')
 assert.ok(await p.evaluate(()=>check.s.car.u.cockpit.value===1&&check.s.car.instruments.visible&&!!check.s.car.u.rearView.value))
 await p.keyboard.press('h')
 assert.ok(await p.locator('#hud').isHidden())
 await p.keyboard.press('h')
 await p.keyboard.press('f')
 await snap('first-person')
 assert.ok(await p.evaluate(()=>!check.s.car&&!check.s.p.model.visible))
 await p.keyboard.press('c')
 const characters=new Set()
 for(let i=0;i<5;i++){
  await p.keyboard.press('j')
  characters.add(await p.evaluate(()=>check.s.p.name))
  if(i===0)await snap('character')
 }
 assert.equal(characters.size,5)
 assert.ok(await p.evaluate(()=>check.s.p.name==='walker'))
 await p.keyboard.press('f')
 assert.ok(await p.evaluate(()=>check.s.car.kind==='sport'))
 console.log('Cockpit, mirror, hidden HUD, first person, five playable rigs and vehicle fleet passed')
 const handling=await p.evaluate(()=>{
  const {keys,s,update}=check
  function drive(wet,hand,speed){
   const v=s.p
   Object.assign(v,{x:-600,z:35,speed,slip:0,steer:0,a:0,yaw:0})
   s.wet=wet;s.storm=!!wet
   keys.clear();keys.add('KeyD')
   if(hand)keys.add('Space')
   for(let i=0;i<30;i++)update(.01)
   return {angle:v.a,speed:v.speed,roll:v.roll,slip:v.slip}
  }
  const dry=drive(0,false,25),wet=drive(1,false,25),slide=drive(0,true,25),slow=drive(0,false,10)
  keys.clear();check.reset()
  return {dry,wet,slide,slow}
 })
 console.log('Handling:',handling)
 assert.ok(handling.dry.angle>handling.wet.angle&&handling.slow.angle>handling.dry.angle)
 assert.ok(handling.slide.speed<handling.dry.speed&&Math.abs(handling.slide.slip)>Math.abs(handling.dry.slip))
 assert.ok(handling.dry.roll>0)
 const move=async(x,z)=>p.evaluate(([x,z])=>{let {s,keys}=check;keys.clear();Object.assign(s.p,{x,z,a:0,speed:0,yaw:0,slip:0});s.heading=0},[x,z])
 await move(6,264)
 await p.keyboard.press('e')
 await snap('room')
 assert.ok(await p.evaluate(()=>check.s.inside?.site.type==='Home'))
 await p.keyboard.press('q')
 await p.keyboard.press('e')
 for(const [z,type] of [[161,'Garage'],[-42,'Shop'],[-142,'Police']]){
  await move(6,z)
  await p.keyboard.press('e')
  assert.equal(await p.evaluate(()=>check.s.inside?.site.type),type)
  await p.keyboard.press('q');await p.keyboard.press('e')
 }
 await move(6,53)
 await p.keyboard.press('e')
 await snap('showroom')
 await p.keyboard.press('q')
 assert.ok(await p.evaluate(()=>check.s.owned))
 await p.keyboard.press('e')
 await move(6,470);await snap('bridge')
 await move(-800,813);await snap('field')
 await move(6,240)
 await p.evaluate(()=>{check.s.hour=22;check.s.storm=true;check.s.wet=1})
 await snap('night')
 assert.ok(await p.evaluate(()=>check.s.car.u.roadReflection.value?.isTexture))
 await p.evaluate(()=>{check.s.hour=16;check.s.storm=false;check.s.wet=0;check.interact()})
 const foot=await p.evaluate(()=>{
  const {s,keys,update}=check
  const z=s.p.z
  keys.add('KeyW');keys.add('ShiftLeft');keys.add('Space')
  for(let i=0;i<30;i++)update(.01)
  const height=s.p.air
  for(let i=0;i<90;i++)update(.01)
  keys.clear()
  return [height,z-s.p.z,s.p.air]
 })
 console.log('Jump and sprint',foot)
 assert.ok(foot[0]>.5&&foot[1]>3&&foot[2]===0)
 await p.evaluate(()=>{check.reset();check.s.p.speed=0})
 const result=await p.evaluate(()=>{
  const {s,keys,update}=check
  let log=[]
  function step(){
   const goal=s.goal
   if(!goal)throw Error('no goal '+s.job.name)
   Object.assign(s.p,{...goal,speed:0});update(.01)
  }
  for(let i=0;i<7;i++){
   const index=s.index
   log.push(s.job.name)
   for(let j=0;j<6&&s.index===index;j++){
    if(s.heat){s.cooldown=.002;update(.01);update(.01)}
    if(!s.goal&&s.job.swap){
     check.interact()
     Object.assign(s.p,{x:-207,z:317})
     check.interact();update(.01)
    }
    step()
   }
   if(s.index===index)throw Error('job stalled '+s.job.name)
  }
  return [log,s.free,s.cash]
 })
 console.log('Job triggers:',result)
 assert.ok(result[1])
 await p.evaluate(()=>{check.s.heat=3;check.s.cooldown=12})
 await snap('wanted')
 assert.deepEqual(errors,[])
 console.log('Complete')
}finally{await browser.close()}
