import {T,scene,clamp,cos,sin,uniforms} from './render.js'

// Fixed-size trails keep a long drive from continually allocating geometry.
const slots=520
const marks=new T.BufferGeometry()
const points=new T.BufferAttribute(new Float32Array(slots*18),3).setUsage(T.DynamicDrawUsage)
const times=new T.BufferAttribute(new Float32Array(slots*6).fill(-30),1).setUsage(T.DynamicDrawUsage)
marks.setAttribute('position',points);marks.setAttribute('created',times)
const ribbon=new T.Mesh(marks,new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.DoubleSide,
 uniforms,vertexShader:`
 attribute float created;
 varying float fade;
 uniform float clock;
 void main(){
  fade=1.-smoothstep(5.,17.,clock-created);
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`
 uniform float wet;
 varying float fade;
 void main(){gl_FragColor=vec4(.004,.003,.006,fade*.62*(1.-.8*wet));}`
}))
ribbon.frustumCulled=false;scene.add(ribbon)
let next=0
const last=[null,null]
function streak(i,x,y,z,t){
 const from=last[i]
 if(from){
  const distance=Math.hypot(x-from.x,z-from.z)
  if(distance<.27)return
  if(distance<2.5&&Math.abs(from.y-y)<.12){
   const dx=(z-from.z)/distance*.098,dz=(from.x-x)/distance*.098
   let k=6*next
   for(const [pos,side] of [[from,-1],[from,1],[{x,y,z},-1],[{x,y,z},-1],[from,1],[{x,y,z},1]]){
    points.setXYZ(k,pos.x+side*dx,pos.y,pos.z+side*dz)
    times.setX(k++,t)
   }
   next=(next+1)%slots
   times.needsUpdate=points.needsUpdate=true
  }
 }
 last[i]={x,y,z}
}
const capacity=100
const particles=new T.BufferGeometry()
const pos=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
const life=new T.BufferAttribute(new Float32Array(capacity),1).setUsage(T.DynamicDrawUsage)
particles.setAttribute('position',pos);particles.setAttribute('life',life)
const mist=new T.Points(particles,new T.ShaderMaterial({
 transparent:true,depthWrite:false,uniforms,
 vertexShader:`
 attribute float life;
 varying float alpha;
 void main(){
  vec4 eye=viewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp((1.24-life)*680./max(.5,-eye.z),1.,212.);
  alpha=life;
 }`,
 fragmentShader:`
 varying float alpha;
 uniform float lightLevel,wet;
 void main(){
  vec2 center=gl_PointCoord*2.-1.;
  float cloud=1.-smoothstep(.04,.98,dot(center,center));
  gl_FragColor=vec4(vec3(.69,.75,.83)*(.17+lightLevel*.52),cloud*alpha*.19);
 }`
}))
mist.frustumCulled=false;scene.add(mist)
const velocities=new Float32Array(capacity*3)
let slot=0,accumulator=0
export function trails(s,dt){
 let active=0
 for(let i=0;i<capacity;i++){
  if(life.getX(i)<=0)continue
  life.setX(i,Math.max(0,life.getX(i)-dt*(1.15+s.wet)))
  for(let a=0;a<3;a++)pos.array[3*i+a]+=velocities[3*i+a]*dt
  active++
 }
 const p=s.car
 const skid=p&&Math.abs(p.speed)>6&&(Math.abs(p.slip)>.13||p.braking&&Math.abs(p.speed)>14)
 const spray=p&&s.wet>.18&&Math.abs(p.speed)>7
 if(!skid)last.fill(null)
 if(!s.inside&&(skid||spray)){
  const dx=cos(p.a),dz=sin(p.a)
  accumulator+=dt*clamp(Math.abs(p.speed)*1.65,25,54)
  const count=Math.floor(accumulator)
  accumulator-=count
  for(let i=0;i<2;i++){
   const w=p.wheels[2*i+1],q=w.position
   const x=p.x+dx*q.x-dz*q.z,z=p.z+dz*q.x+dx*q.z
   if(skid)streak(i,x,.043+q.y-w.userData.radius,z,s.time)
   for(let n=0;n<count;n++){
    const vx=Math.random()-.5,vz=Math.random()-.5
    pos.setXYZ(slot,x+vx*.19,.18,z+vz*.19)
    life.setX(slot,spray?.75:1)
    velocities[slot*3]=vx*1.4+dz*p.speed*.11
    velocities[slot*3+1]=.4+Math.random()*.92
    velocities[slot*3+2]=vz*1.4-dx*p.speed*.11
    slot=(slot+1)%capacity;active++
   }
  }
 }
 mist.visible=active>0
 if(active)pos.needsUpdate=life.needsUpdate=true
}
