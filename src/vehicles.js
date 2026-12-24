import {T,scene,uniforms,canvasTex,decal,blob,glow,pi,sin} from './render.js'
import {models} from './models.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export {person,walk} from './people.js'

const fleet={
 sport:['sport',.768,.876,2.056,2.28],
 sedan:['family-sedan',.71,.95,2.38,2.46],
 suv:['suv',.75,1.12,2.29,2.34],
 classic:['classic-coupe',.67,.72,2.19,2.33],
 hatch:['hatchback',.69,.92,2.01,2.07],
 police:['police-car',.68,.85,2.43,2.61]
}
const cache=new Map()
const vertexShader=`
attribute vec4 finish;
uniform float dent;
varying vec4 surf;
varying vec3 wp,N,local;
void main(){
 surf=finish;local=position;
 vec3 p=position;
 float d=dent*pow(max(0.,-1.53-p.z),2.);
 p.z+=d*(1.15+cos(7.*p.x));
 p.y+=d*sin(p.x*10.+p.z*6.);
 wp=(modelMatrix*vec4(p,1.)).xyz;
 N=mat3(modelMatrix)*normal;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`
const fragmentShader=`
uniform samplerCube environment;
uniform sampler2D depth,rearView;
uniform mat4 light;
uniform vec3 paint,sun;
uniform float lightLevel,wet,bolt,braking,cockpit,clock,noon;
varying vec4 surf;
varying vec3 wp,N,local;
vec3 clearCoat(vec3 base,vec3 ref,float edge){
 float coat=.105+edge*.59+wet*.07;
 return mix(base,ref,coat)+ref*ref*.225;
}
void main(){
 vec3 n=normalize(N),v=normalize(cameraPosition-wp);
 if(dot(n,v)<0.)n=-n;
 vec3 r=reflect(-v,n);
 vec3 dir=normalize(vec3(.49,.39+noon*.5,-1.));
 float fresnel=pow(1.-max(0.,dot(n,v)),4.);
 vec3 sc=(light*vec4(wp+.06*n,1.)).xyz*.5+.5;
 float sh=step(sc.z-.0004,texture2D(depth,sc.xy).r);
 sh=mix(sh,1.,smoothstep(.39,.49,max(abs(sc.x-.5),abs(sc.y-.5))));
 float direct=max(0.,dot(dir,n))*sh;
 float spec=pow(max(0.,dot(r,sun)),340.)*sh;
 vec3 env=textureLod(environment,r,.55).rgb;
 float kind=floor(surf.a+.5);
 vec3 base=surf.rgb;
 vec3 lightColor=vec3(1.,.79,.56);
 vec3 fill=vec3(.49,.54,.66)+.24*n.y;
 vec3 tint=mix(vec3(.29,.39,.6),vec3(1.),lightLevel);
 vec3 rgb=base*(fill+lightColor*direct*.59)*tint;
 if(kind==1.){ // metallic base and glossy dielectric clear coat
  float flake=pow(max(0.,dot(normalize(dir+v),n)),18.);
  vec3 lacquer=paint*(.44+.27*n.y+direct*.46+flake*.32);
  lacquer*=1.-.34*pow(1.-abs(dot(n,v)),2.);
  lacquer*=smoothstep(-.37,.61,local.y)*.49+.51;
  rgb=clearCoat(lacquer*tint,env,fresnel)+paint*.148*(1.-lightLevel);
  rgb+=spec*lightColor*1.5+flake*vec3(.09,.063,.04)*sh*lightLevel;
 }else if(kind==2.){
  if(cockpit>.5)discard;
  rgb=mix(vec3(.034,.053,.082),env,.46+.5*fresnel)+spec*lightColor;
 }else if(kind==3.){
  rgb=env*vec3(.87,.9,.95)+base*.16+spec;
  if(cockpit>.5&&local.y>1.05&&abs(local.x)<.134&&local.z<-.24){
   vec2 uv=vec2(.47-local.x*4.04,(local.y-1.063)*17.);
   rgb=sqrt(texture2D(rearView,clamp(uv,.001,.999)).rgb)*vec3(.84,.9,.92);
  }
 }else if(kind==4.){
  rgb=vec3(.56,.008,.018)+vec3(.63,.093,.042)*braking+env*.102;
  rgb*=.89+.11*cos(local.y*480.);
 }else if(kind==5.){
  rgb=vec3(1.,.979,.907)*(1.4-.48*lightLevel);
 }else if(kind==6.){
  rgb+=textureLod(environment,r,2.1).rgb*(.09+fresnel*.32);
 }else if(kind==7.){
  rgb=local.x<0.?vec3(.99,.05,.06):vec3(.06,.29,1.);
  rgb*=sin(clock*19.)*sign(local.x)>.0?2.:.55;
 }else if(kind==8.){
  rgb=mix(rgb,vec3(.75,.87,.95),.1);
 }
 float fog=1.-exp(-max(0.,length(cameraPosition-wp)-12.)*(.00265+wet*.003));
 rgb=mix(rgb,vec3(.76,.73,.71)*tint,fog);
 gl_FragColor=vec4(pow(max(vec3(0.),rgb+bolt),vec3(2.2)),kind==2.?.76:1.);
}`

function finish(m){
 const name=m.material.name
 let c=m.material.color.clone().convertLinearToSRGB(),k=0
 if(/^paint(_body)?$|Body_Color/.test(name))k=1
 else if(/^glass$|Glass_Gray/.test(name))k=2
 else if(/chrome|rim_machined|mirror_glass/.test(name)||m.name.startsWith('rim_'))k=3
 else if(name==='metal_gray'){k=6;c.setRGB(.26,.25,.26)}
 else if(/light_rear|lamp_red|lens_red/.test(name)||m.name==='lights_red')k=4
 else if(/light_front|projector|Projector_Glass|Turn_Signal_LED/.test(name))k=5
 else if(/bar_blue|bar_lens|bar_white/.test(name))k=7
 else if(/tire|Tires|rubber/.test(name))c.setRGB(.084,.081,.092)
 else if(/rim_paint|trim_gloss|brake_disc|reflector/.test(name))k=6
 else if(/Carbon_Fiber|Carpet|Interior_dark|Leather$|plastic_gray/.test(name))c.setRGB(.135,.128,.145)
 else if(name==='Interior_light')c.setRGB(.29,.25,.214)
 else if(/caliper|Taillight_Glass/.test(name))c.setRGB(.72,.03,.03)
 else if(/screen/.test(name))k=8
 return [c.r,c.g,c.b,k]
}

// Bake glTF node transforms once. Keep the wheels, steering and moving
// glass independent while sharing the indexed geometry between traffic cars.
function template(kind){
 if(cache.has(kind))return cache.get(kind)
 const model=models[fleet[kind][0]].scene
 model.rotation.y=kind==='sport'?0:pi
 model.updateMatrixWorld(true)
 const names=['FL','RL','FR','RR']
 const wheels=names.map(id=>model.getObjectByName('wheel_'+(kind==='sport'?id.toLowerCase():id)))
 const steering=model.getObjectByName('steering_wheel')
 const parts=[...wheels,steering]
 const centers=parts.map(o=>o.getWorldPosition(new T.Vector3()))
 const meshes=Array.from({length:7},()=>[])
 const vec=new T.Vector3()
 model.traverse(node=>{
  if(!node.isMesh)return
  const f=finish(node)
  let i=-1
  for(let a=node;a&&i<0;a=a.parent)i=parts.indexOf(a)
  if(i<0)i=f[3]===2?6:5
  const pivot=centers[i]
  const {position,normal}=node.geometry.attributes
  const matrix=new T.Matrix3().getNormalMatrix(node.matrixWorld)
  const g=new T.BufferGeometry(),p=new Float32Array(position.count*3),n=new Float32Array(p.length),colors=new Float32Array(position.count*4)
  for(let j=0;j<position.count;j++){
   vec.fromBufferAttribute(position,j).applyMatrix4(node.matrixWorld)
   if(pivot)vec.sub(pivot)
   vec.toArray(p,j*3)
   vec.fromBufferAttribute(normal,j).applyMatrix3(matrix).normalize().toArray(n,j*3)
   colors.set(f,j*4)
  }
  g.setAttribute('position',new T.BufferAttribute(p,3))
  g.setAttribute('normal',new T.BufferAttribute(n,3))
  g.setAttribute('finish',new T.BufferAttribute(colors,4))
  g.setIndex(node.geometry.index||Array.from({length:position.count},(_,idx)=>idx))
  meshes[i].push(g)
 })
 const geometry=meshes.map(list=>mergeGeometries(list))
 const result={geometry,centers}
 cache.set(kind,result)
 return result
}
let plate
function licensePlate(){
 return plate??=canvasTex(512,242,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h)
  g.addColorStop(0,'#93cadb');g.addColorStop(.6,'#fffce7');g.addColorStop(1,'#f9c991')
  c.fillStyle=g;c.fillRect(0,0,w,h)
  c.lineWidth=9;c.strokeStyle='#202229';c.strokeRect(4,4,w-8,h-8)
  c.textAlign='center';c.fillStyle='#142940';c.font='700 159px barlow-condensed';c.fillText('SUN·458',256,187,458)
  c.fillStyle='#ad3637';c.font='800 33px barlow';c.fillText('COSTA DORADA',256,43)
  c.fillStyle='#246257';c.font='800 22px barlow';c.fillText('SUNSHINE COAST',256,224)
 })
}
export function car(color=0xe21826,kind='sport'){
 const {geometry,centers}=template(kind)
 const root=new T.Group(),body=new T.Group()
 root.add(body);scene.add(root)
 const [,x,y,z,len]=fleet[kind],sport=kind==='sport'
 const u={...uniforms,paint:{value:new T.Color(kind==='police'?0xe4e5e9:color).convertLinearToSRGB()},
  braking:{value:0},dent:{value:0},cockpit:{value:0}}
 const params={vertexShader,fragmentShader,uniforms:u,side:T.DoubleSide}
 const solid=new T.ShaderMaterial(params),glass=new T.ShaderMaterial({...params,transparent:true,depthWrite:false,side:T.FrontSide})
 const pieces=geometry.map((g,i)=>{
  const obj=new T.Mesh(g,i===6?glass:solid)
  if(centers[i])obj.position.copy(centers[i])
  if(i<4){obj.rotation.order='YXZ';obj.userData.radius=centers[i].y}
  if(i===5)obj.layers.enable(3)
  const group=i<4?root:body
  group.add(obj)
  return obj
 })
 const wheels=pieces.slice(0,4),wheelbase=centers[1].z-centers[0].z
 const lights=[],flash=[],headlights=[]
 if(sport)decal(body,licensePlate(),0,.572,2.261,.367,.15)
 for(let sign of [-1,1]){
  if(sport){
   const ring=new T.Mesh(new T.TorusGeometry(.072,.008,8,40),new T.MeshBasicMaterial({color:0xff2b11}))
   ring.position.set(.768*sign,.876,2.052);ring.rotation.y=sign*.04;body.add(ring)
  }
  lights.push(glow(body,x*sign,y,z+.06,.98,.64,0xff1524,.34))
  headlights.push(glow(body,sign*.68,sport?.615:.73,-len,1.6,.76,0xffeccf,.06))
  if(kind==='police')flash.push(glow(body,.36*sign,1.57,0,4,3,sign<0?0xff1128:0x198bff))
 }
 const contact=blob(root,3.44,len*2.98);contact.material.opacity=.94
 const boost=glow(body,0,.31,len+.14,2.16,.72,0x48c6ff);boost.visible=false
 return {root,body,wheels,wheelbase,lights,headlights,boost,flash,kind,x:0,z:0,a:0,speed:0,steeringWheel:pieces[4],u,contact,len}
}
export function driveModel(obj,dt,t,steer=0,brake=false,boost=false){
 const {root,body,wheels,lights,flash,u}=obj
 root.position.set(obj.x,0,obj.z);root.rotation.y=-obj.a
 for(let w of wheels){
  w.rotation.x-=obj.speed*dt/w.userData.radius
  if(w.position.z<0)w.rotation.y=-steer*.58
 }
 obj.steeringWheel.rotation.z=-steer*3.8
 body.rotation.z=steer*.035
 body.rotation.x=brake?-.019:boost?.016:0
 if(u.cockpit.value)instruments(obj)
 else if(obj.instruments)obj.instruments.visible=false
 const night=1-uniforms.lightLevel.value
 u.braking.value=+brake
 u.dent.value=(obj.damage||0)*.00185
 lights.forEach(l=>l.material.opacity=brake?.96:.24+.28*night)
 obj.headlights.forEach(l=>l.material.opacity=.06+.83*night)
 obj.boost.visible=boost;obj.boost.material.opacity=.68+sin(82*t)*.27
 flash.forEach((f,i)=>f.visible=(sin(t*19)>0)==!!i)
}
export const carName=kind=>({sport:'458 Italia',suv:'Sierra 4x4',sedan:'Regal LX',classic:'Marino GT',hatch:'Riva Sport'})[kind]

// One small canvas is reused for each dashboard. The gauge and needle
// are placed behind the steering column so that looking around feels natural.
function instruments(car){
 const sport=car.kind==='sport',wheel=car.steeringWheel.position
 if(!car.instruments){
  const map=canvasTex(256,256,()=>{})
  const face=new T.Mesh(new T.CircleGeometry(.058,48),new T.MeshBasicMaterial({map}))
  face.position.copy(wheel)
  face.position.z-=sport?.299:.039
  face.position.y+=sport?.016:.052
  face.rotation.x=-.27
  car.body.add(face)
  car.instruments=face
 }
 car.instruments.visible=true
 const mph=Math.round(Math.abs(car.speed)*2.237)
 if(car.dashSpeed===mph)return
 car.dashSpeed=mph
 const map=car.instruments.material.map,c=map.image.getContext('2d')
 c.save();c.translate(128,128)
 c.fillStyle='#181a20';c.fillRect(-128,-128,256,256)
 for(let i=0;i<=40;i++){
  c.save();c.rotate(-2.31+i*.116)
  c.fillStyle=i<34?'#ffefe0':'#ff4331';c.fillRect(-2,-117,4,i%5===0?23:10)
  c.restore()
 }
 const gear=Math.min(5,Math.floor(mph/24))
 const rpm=Math.min(1,.115+.81*(mph-gear*24)/26)
 c.save();c.rotate(-2.31+4.64*rpm);c.fillStyle='#ff4928';c.fillRect(-4,-112,8,114);c.restore()
 c.textAlign='center';c.font='800 66px barlow-condensed';c.fillStyle='#fff4bf';c.fillText(String(mph),0,66)
 c.font='700 22px barlow-condensed';c.fillText('MPH',0,92)
 c.restore();map.needsUpdate=true
}
