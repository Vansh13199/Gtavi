import {models,cityMaterial} from './models.js'
import {T,scene,Batch,glow,cos,sin,pi,clamp,mix} from './render.js'
import {street,dist} from './hud.js'
const heli=new T.Group()
scene.add(heli)
const b=new Batch()
let rotor,tail
export function initPursuit(){
 const airframe=models['light-helicopter'].scene
 airframe.rotation.y=pi
 airframe.position.y=-1.24
 airframe.traverse(node=>{
  if(node.isMesh)node.material=cityMaterial(node.material)
 })
 rotor=airframe.getObjectByName('main_rotor')
 tail=airframe.getObjectByName('tail_rotor')
 heli.add(airframe)
}
const flash=glow(heli,0,2.13,7.18,3,3,0xff2c29)
const beam=new T.Mesh(new T.ConeGeometry(4.2,22,24,1,true),new T.MeshBasicMaterial({color:0xfffac3,transparent:true,opacity:.085,depthWrite:false}))
beam.position.y=-11;heli.add(beam)
const line=new T.Group();scene.add(line)
for(let x of [-3,0,3]){
 b.box(x,.49,0,2.92,.96,.67,0xbd3920)
 for(let i=-2;i<=2;i++){
  const a=x+i*.55
  b.quad([a-.22,.14,.35],[a+.04,.14,.35],[a+.37,.85,.35],[a+.1,.85,.35],0xffedc5,4)
  b.quad([a-.22,.14,-.35],[a+.04,.14,-.35],[a+.37,.85,-.35],[a+.1,.85,-.35],0xffedc5,4)
 }
 b.box(x,1,0,.25,.19,.23,0xff640d,4)
 glow(line,x,1.14,0,1.8,1.8,0xff6411)
}
b.mesh(line,false)
let next=0
line.visible=heli.visible=false
export function pursuit(s,dt,hit,notify){
 const p=s.p
 if(s.heat>=3){
  const a=s.time*.68
  if(!heli.visible)heli.position.set(p.x,24,p.z-31)
  heli.visible=true
  heli.position.x=mix(heli.position.x,p.x+11*sin(a),dt*2.1)
  heli.position.z=mix(heli.position.z,p.z+13*cos(a),dt*2.1)
  heli.position.y=22+sin(1.48*a)
  heli.rotation.y=-a;rotor.rotation.y=s.time*41;tail.rotation.x=s.time*69;flash.visible=sin(s.time*13)>.42
 }else heli.visible=false
 if(s.heat<2){line.visible=false;return}
 if(!line.visible&&next<s.time&&Math.abs(p.speed)>11){
  const horizontal=Math.abs(sin(p.a))>.707
  const dest=street({x:p.x+sin(p.a)*102,z:p.z-cos(p.a)*102})
  if(dist(p,dest)>62){
   line.position.set(dest.x+(horizontal?0:Math.sign(cos(p.a))*4.65),0,dest.z+(horizontal?Math.sign(sin(p.a))*4.65:0))
   line.rotation.y=horizontal?pi/2:0
   line.visible=true;next=s.time+9
   notify('Roadblock ahead • Change lanes',1.8)
  }
 }
 if(!line.visible)return
 const ax=Math.abs(p.x-line.position.x),az=Math.abs(p.z-line.position.z)
 if(s.time>next||ax+az>180)line.visible=false
 if(s.car&&(line.rotation.y?ax<2&&az<5.1:ax<5.1&&az<2)){
  line.visible=false;hit()
 }
}
