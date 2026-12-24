import {animate} from 'motion'
import {T,cam,pi,tau,cos,sin,clamp} from './render.js'
import {buildings,parks,places,WEST,NORTH,SOUTH} from './city.js'
export const $=s=>document.getElementById(s)
const stars=[...Array(5)].map(()=>'<svg viewBox="0 0 24 24"><path d="m12 2 3.05 6.42 6.95 1-5.05 4.97L18.2 21 12 17.74 5.8 21l1.25-6.61L2 9.42l6.95-1Z"/></svg>').join('')
$('stars').innerHTML=stars
const controls=[['W S','Gas / reverse'],['A D','Steer'],['Space','Brake / jump'],['Shift','Nitro / sprint'],['F','Exit / enter car'],['C','Cycle camera'],['M','Map / GPS'],['R','Reset car'],['V','Sound'],['Esc','Pause'],['Mouse','Drag to look'],['B','Look back'],['E','Enter / exit venue'],['T / Y','Time / weather'],['H','Show / hide HUD'],['J','Switch character'],['Q','Use venue service']]
$('controls').innerHTML=controls.map(([k,v])=>'<div><kbd>'+k+'</kbd>'+v+'</div>').join('')
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const grid=x=>Math.round(x/100)*100
export function street(p){
 let x=clamp(p.x,WEST,0),z=clamp(p.z,NORTH,SOUTH)
 if(Math.abs(x-grid(x))<=Math.abs(z-grid(z)))x=grid(x)
 else z=grid(z)
 return {x,z}
}
function junctions(p){
 if(p.x===grid(p.x))return [Math.floor(p.z/100)*100,Math.ceil(p.z/100)*100].map(z=>({x:p.x,z}))
 return [Math.floor(p.x/100)*100,Math.ceil(p.x/100)*100].map(x=>({x,z:p.z}))
}
// All streets form a rectangular grid. Enumerate the possible first and last junctions.
export function route(from,to){
 if(!to)return []
 const a=street(from),b=street(to)
 if(a.x===b.x&&a.x===grid(a.x)||a.z===b.z&&a.z===grid(a.z))return [a,b,to]
 let best=[],len=Infinity
 for(let s of junctions(a))for(let e of junctions(b)){
  for(let m of [{x:s.x,z:e.z},{x:e.x,z:s.z}]){
   const pts=[a,s,m,e,b,to]
   const d=pts.slice(1).reduce((l,p,i)=>l+dist(p,pts[i]),0)
   if(d<len){best=pts;len=d}
  }
 }
 return best
}
function map(c,state,large){
 const {p,goal,cops,heat,car,traffic}=state
 const w=c.canvas.width,h=c.canvas.height,r=w/2
 const zoom=large?w/1360:1.42
 const center=large?{x:-587,z:0}:p
 c.clearRect(0,0,w,h);c.save()
 c.translate(w/2,h/2)
 if(!large){c.beginPath();c.arc(0,0,r-5,0,tau);c.clip();c.rotate(-state.heading)}
 c.scale(zoom,zoom);c.translate(-center.x,-center.z)
 function rect(x,z,w,h,col){c.fillStyle=col;c.fillRect(x,z,w,h)}
 function line(pts,col,d){
  c.beginPath();pts.forEach(t=>c.lineTo(t.x,t.z));c.lineWidth=d;c.strokeStyle=col;c.lineCap='round';c.lineJoin='round';c.stroke()
 }
 rect(-1600,-1200,2100,2400,'#1c5364')
 rect(-1221,-921,1262,1842,'#ab8881')
 rect(-1219,-915,1239,1830,'#252733')
 rect(12,-913,9,1826,'#38625f')
 rect(-1222,408,1241,84,'#216080')
 rect(15,70,98,18,'#a59791')
 rect(-1190,518,381,370,'#676576')
 rect(-864,514,28,373,'#d0c9d2')
 for(let [x,z] of parks)rect(x-40,z-40,80,80,'#38625f')
 for(let b of buildings)if(large||dist(b,p)<240)rect(b.x-b.w,b.z-b.d,2*b.w,2*b.d,'#383c48')
 for(let x=WEST;x<=0;x+=100)rect(x-7,-907,14,1814,x===-500?'#ecd1a7':'#b4b9c4')
 for(let z=NORTH;z<=SOUTH;z+=100)rect(-1207,z-7,1217,14,'#b4b9c4')
 for(let x=WEST;x<=0;x+=100)rect(x-.7,-900,1.4,1800,'#77708d')
 for(let z=NORTH;z<=SOUTH;z+=100)rect(-1200,z-.7,1210,1.4,'#77708d')
 if(large){
  c.textAlign='center';c.font='800 26px barlow';c.fillStyle='#fffbe6';c.shadowBlur=5;c.shadowColor='#211532'
  for(let [x,z,label] of [[-350,-250,'CIVIC CENTER'],[-150,152,'LITTLE SOL'],[-350,250,'VENTURA'],[-150,-150,'MIDTOWN'],[-161,345,'OCEAN DRIVE'],[-1000,705,'AIRFIELD'],[-948,-650,'WILD PINES'],[-935,42,'RED HILLS'],[-420,-695,'NORTH BAY'],[-331,742,'SOUTH KEYS']])c.fillText(label,x,z)
  c.shadowBlur=0
 }
 if(goal){
  const path=[p,...state.route]
  line(path,'#762547',large?8:9);line(path,'#ff578c',large?5:6)
 }
 function dot(o,col,r){
  c.beginPath();c.arc(o.x,o.z,r,0,tau);c.fillStyle=col;c.fill();c.lineWidth=1.6;c.strokeStyle='#2c203c';c.stroke()
 }
 for(const site of places){
  c.save();c.translate(site.x,site.z);if(!large)c.rotate(state.heading)
  if(large)c.scale(1.95,1.95)
  c.beginPath();c.arc(0,0,10,0,tau);c.fillStyle='#'+site.color.toString(16).padStart(6,'0');c.fill()
  c.textAlign='center';c.fillStyle='#151728';c.font='800 14px barlow'
  c.fillText(site.type.charAt(0),0,5)
  c.restore()
 }
 if(heat)for(let cop of cops)if(cop.root.visible)dot(cop,sin(state.time*14)>0?'#4187ff':'#ff3754',6)
 if(!car)for(let t of traffic)if(!t.speed)dot(t,'#fff',4)
 if(goal){
  let gx=goal.x-p.x,gz=goal.z-p.z,s=large?1:Math.min(1,94/dist(p,goal))
  c.save();c.translate(p.x+gx*s,p.z+gz*s);c.rotate(pi/4);if(large)c.scale(1.75,1.75)
  rect(-10,-10,20,20,'#2a1a35');rect(-8,-8,16,16,'#ffdb50');rect(-3,-3,6,6,'#35223b')
  c.restore()
 }
 c.translate(p.x,p.z);c.rotate(p.a);if(large)c.scale(2,2)
 c.beginPath();c.moveTo(0,-17);c.lineTo(11,11);c.lineTo(0,6);c.lineTo(-11,11);c.closePath()
 c.strokeStyle='#171021';c.lineWidth=5;c.stroke();c.fillStyle='#fff';c.fill()
 c.scale(.63,.63);c.fillStyle='#49fff3';c.fill()
 c.restore()
 if(large)return
 for(let [radius,d,color] of [[213,14,'#19152a'],[205,3,'#ffffffaa']]){
  c.beginPath();c.arc(r,r,radius,0,tau);c.lineWidth=d;c.strokeStyle=color;c.stroke()
 }
 c.translate(r,r)
 let x=-sin(state.heading)*184,y=-cos(state.heading)*184
 c.beginPath();c.arc(x,y,20,0,tau);c.fillStyle='#171124';c.fill()
 c.font='800 26px barlow';c.textAlign='center';c.fillStyle='#fff';c.fillText('N',x,y+9)
 c.resetTransform()
}
export function showMap(state){
 map($('map').getContext('2d'),state,true)
 $('brief').textContent=state.job.name
 $('details').textContent=state.job.desc
 $('free').textContent=state.free?'Play jobs':'Free roam'
 $('menu').hidden=false
}
function gauge(mph){
 const c=$('gauge').getContext('2d')
 c.clearRect(0,0,540,386)
 c.save();c.translate(270,248)
 const start=pi*.955
 for(let i=0;i<42;i++){
  let a=start+i*pi*1.09/42
  c.beginPath();c.arc(0,0,211,a,a+.061)
  c.strokeStyle=i>=34?'#ff437b':i<=mph*.245?'#66fff1':'#ffffff82';c.lineWidth=16;c.stroke()
  if(i%3===0){
   c.beginPath();c.moveTo(190*cos(a),190*sin(a));c.lineTo(181*cos(a),181*sin(a));c.strokeStyle='#ffffffcc';c.lineWidth=3;c.stroke()
  }
 }
 c.restore()
}
let prev='',prevK='',last=-1,lastAlert=''
const motionOK=!matchMedia('(prefers-reduced-motion: reduce)').matches
export function drawUI(state){
 const {p,car,heat,job,goal,route,time}=state
 const walking=!car
 $('hud').classList.toggle('moving',Math.abs(p.speed)>(walking?1:3))
 $('hud').classList.toggle('first',state.view===3)
 $('stars').hidden=!heat
 $('hud').classList.toggle('inside',!!state.inside)
 $('condition').textContent=car?.damage?'Damage '+car.damage+'%   •   G  Garage':''
 if(walking!==prev){
  prev=walking
  $('tips').innerHTML=(walking?[['WASD','Move'],['SHIFT','Sprint'],['SPACE','Jump'],['F','Enter car'],['J','Character'],['M','Map']]:[['WASD','Drive'],['SPACE','Handbrake'],['SHIFT','Nitro'],['F','Exit'],['C','Camera'],['M','Map']]).map(([k,v])=>'<span><kbd>'+k+'</kbd>'+v+'</span>').join('')
  $('dial').hidden=walking
  $('switch').hidden=!walking
 }
 if(car){
  let mph=Math.round(Math.abs(p.speed)*2.237)
  if(last!==mph){
   gauge(mph);last=mph
   $('speed').innerHTML='<i>'+(mph<10?'00':mph<100?'0':'')+'</i>'+mph
   $('gear').textContent=!mph?'N':p.speed<0?'R':Math.min(6,1+Math.floor(mph/24))
  }
  $('tank').style.width=state.fuel+'%'
 }
 $('area').textContent=p.x< -800&&p.z>500?'Dorada Airfield':p.z>408&&p.z<492?'Canal Crossing':p.x< -750?p.z< -420?'Wild Pines':'Red Hills':p.z>490?'South Keys':p.z< -430?'North Bay':p.x>-33?'Ocean Drive':p.z<-90?p.x<-250?'Civic Center':'Midtown':p.x<-260?'Ventura':'Little Sol'
 const k=[heat,job.name,job.text,state.cash].join()
 if(k!==prevK){
  if(prevK&&motionOK)animate('#job',{opacity:[.3,1],x:[-9,0]},{type:'spring',stiffness:260,damping:22})
  prevK=k
  $('cash').textContent=state.cash.toLocaleString('en-US')
  $('mission').textContent=job.name;$('objective').textContent=job.text
  Array.from($('stars').children).forEach((el,i)=>el.classList.toggle('lit',i<heat))
 }
 map($('radar').getContext('2d'),state,false)
 $('timer').textContent=state.busted>0?'Busting '+Math.floor(state.busted/3*100)+'%':state.limit>0?Math.ceil(state.limit)+' s':heat?'Evade • '+Math.ceil(state.cooldown)+' s':''
 const alert=time<state.until?state.msg:''
 if(lastAlert!==alert){
  lastAlert=alert
  $('alert').textContent=alert
  if(alert&&motionOK)animate('#alert',{opacity:[0,1],scale:[.94,1]},{duration:.21})
 }
 $('waypoint').hidden=!goal
 if(goal){
  let target=route.find(t=>dist(p,t)>21&&dist(goal,t)>13)||goal
  cam.updateMatrixWorld()
  let pos=new T.Vector3(target.x,3,target.z).project(cam)
  let behind=pos.z>1||pos.z< -1
  let x=clamp(behind?(pos.x>0?-.9:.9):pos.x,-.9,.9)
  let y=clamp(behind?.15:pos.y+.095,.10,.4)
  $('waypoint').style.left=50+x*50+'%';$('waypoint').style.top=50-y*50+'%'
  $('waypoint').querySelector('svg').style.transform='rotate('+(Math.abs(x)>.89?-90*Math.sign(x):0)+'deg)'
  $('distance').textContent=Math.round(dist(p,goal))+' m'
 }
}
