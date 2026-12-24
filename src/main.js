import {initPursuit} from './pursuit.js'
import {venueHUD} from './venues.js'
import {initPhysics} from './physics.js'
import {setLight} from './people.js'
import {batchProps,cullProps,loadModels} from './models.js'
import {animate,stagger} from 'motion'
import {render,resize,clamp,loadMaterials,cinematic,weather} from './render.js'
import {makeCity,visibleBlocks,signalLights,waterfront} from './city.js'
import {drawUI,showMap,street,$} from './hud.js'
import {audioStart,toggle,muted,effects} from './audio.js'
import {state as s,keys,setup,changeCharacter,roam,update,interact,orbit,reset,message,visit,purchase} from './game.js'

function pause(flag){
 s.paused=flag;keys.clear();s.drag=false
 if(flag){
  showMap(s)
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   animate('#menu section > *,#mapPanel',{opacity:[0,1],y:[10,0]},{delay:stagger(.032),duration:.23})
  }
  effects(s,false,false,Infinity)
 }else{
  $('menu').hidden=true;audioStart()
 }
}
function sound(){
 toggle()
 $('waves').setAttribute('d',muted?'M16 9l5 6m0-6-5 6':'M15 8q4 4 0 8m3-11q7 7 0 14')
 $('sound').setAttribute('aria-pressed',String(muted))
}
function press(code){
 if(s.inside&&!s.paused&&code==='Escape'){visit();return}
 if(code==='Escape'||code==='KeyM'||code==='KeyP'){pause(!s.paused);return}
 if(code==='KeyV'){sound();return}
 if(s.paused){if(code==='Enter')pause(false);return}
 audioStart();s.active=true;keys.add(code)
 if(code==='KeyH'){$('hud').hidden=!$('hud').hidden;return}
 if(code==='KeyE'){visit();return}
 if(s.inside){if(code==='KeyQ')purchase();return}
 if(code==='KeyF')interact()
 if(code==='KeyJ')changeCharacter()
 if(code==='KeyC'){s.view=(s.view+1)%4;s.orbit=0;s.tilt=0;message((s.car?['Chase camera','High camera','Close camera','Driver seat']:['Shoulder camera','Wide camera','Close camera','First person'])[s.view],1.16)}
 if(code==='KeyR')reset()
 if(code==='KeyT'){
  s.hour=s.hour<6||s.hour>=19?11:s.hour<15?16:22
  message(s.hour===11?'Morning':s.hour===16?'Golden hour':'Night')
 }
 if(code==='KeyY'){s.storm=!s.storm;message(s.storm?'Storm approaching':'Clearing skies')}
}
function events(){
 $('visit').onclick=()=>press('KeyE')
 $('buy').onclick=()=>press('KeyQ')
 $('pause').onclick=$('minimap').onclick=()=>pause(true)
 $('sound').onclick=sound
 $('resume').onclick=()=>pause(false)
 $('reset').onclick=()=>{if(s.inside)visit();reset();pause(false)}
 $('free').onclick=()=>{roam(!s.free);pause(false)}
 $('map').onclick=e=>{
  const rect=e.currentTarget.getBoundingClientRect()
  const point=street({x:(e.clientX-rect.left)/rect.width*1360-1267,z:(e.clientY-rect.top)/rect.height*2040-1020})
  roam(true,point);pause(false);message('GPS set • Free roam')
 }
 addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return
  if(['Space','ArrowUp','ArrowLeft','ArrowRight','ArrowDown'].includes(e.code))e.preventDefault()
  if(!e.repeat)press(e.code)
 })
 addEventListener('keyup',e=>keys.delete(e.code))
 addEventListener('blur',()=>{keys.clear();s.drag=false;if(s.active&&!s.paused)pause(true)})
 addEventListener('resize',()=>resize(scale))
 const view=$('view')
 view.onpointerdown=e=>{audioStart();s.drag=true;view.setPointerCapture(e.pointerId)}
 view.onpointermove=e=>{if(s.drag)orbit(e.movementX*.006,e.movementY*.004)}
 view.onlostpointercapture=()=>s.drag=false
 for(let b of document.querySelectorAll('[data-key]')){
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press(b.dataset.key)}
  b.onlostpointercapture=()=>keys.delete(b.dataset.key)
 }
}
let last=0,scale=1,slow=0,fast=0
function frame(now){
 let elapsed=clamp((now-last)*.001,0,.125)
 last=now
 if(!s.paused){
  if(elapsed>.041)slow++
  else slow=Math.max(0,slow-1)
  fast=elapsed<.021?fast+1:0
  if(slow>30&&scale>.74){scale=Math.max(.73,scale-.135);resize(scale);slow=0}
  if(fast>180&&scale<1){scale=Math.min(1,scale+.135);resize(scale);fast=0}
  const n=Math.max(1,Math.ceil(elapsed*90))
  for(let i=0;i<n;i++)update(elapsed/n)
  const daylight=weather(s)
  setLight(s.inside?1:daylight)
  visibleBlocks(s.p.x,s.p.z);cullProps(s.p.x,s.p.z);signalLights(s.time);waterfront(s.time)
  render(s.p.x,s.p.z,s.time,s.car&&!s.inside?s.p.a:null,!s.inside&&s.view===3&&s.car?.kind==='sport')
  drawUI(s);venueHUD(s)
  if(!document.body.dataset.ready){
   document.body.dataset.ready='true'
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)animate('#left,#right,#dial,#minimap',{opacity:[0,1]},{duration:.4})
  }
 }
 requestAnimationFrame(frame)
}
async function main(){
 await Promise.all(['700 80px barlow-condensed','76px yellowtail','800 16px barlow','italic 800 78px barlow-condensed'].map(x=>document.fonts.load(x)))
 await Promise.all([loadMaterials(textures),loadModels()])
 makeCity();batchProps();initPursuit();await initPhysics();setup();events();cinematic()
 last=performance.now();requestAnimationFrame(frame)
}
main().catch(error=>{console.error(error);$('loading').textContent='Unable to load city assets. Reload to retry.'})

