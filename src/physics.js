import RAPIER from '@dimforge/rapier3d-compat'
import {init,NavMeshQuery} from 'recast-navigation'
import {generateSoloNavMesh} from 'recast-navigation/generators'
import {clamp,mix,cos,sin,pi} from './render.js'
import {obstacles} from './city.js'

let world,controller,capsule,nav
// Share one Recast tile around each repeated pedestrian block.
export async function initPhysics(){
 await Promise.all([RAPIER.init(),init()])
 world=new RAPIER.World({x:0,y:-9.81,z:0})
 for(const o of obstacles){
  const cube=RAPIER.ColliderDesc.cuboid(o.w,o.h*.5,o.d).setTranslation(o.x,o.h*.5,o.z)
  world.createCollider(cube)
 }
 capsule=world.createCollider(RAPIER.ColliderDesc.capsule(.59,.29))
 controller=world.createCharacterController(.015)
 controller.enableAutostep(.38,.14,true)
 controller.setSlideEnabled(true)
 world.step()
 const verts=[],tris=[]
 function strip(x,z,w,d){
  const i=verts.length/3
  verts.push(x,0,z,x,0,z+d,x+w,0,z+d,x+w,0,z)
  tris.push(i,i+1,i+2,i,i+2,i+3)
 }
 strip(-39,-39,78,3.4);strip(-39,35.6,78,3.4)
 strip(-39,-35.6,3.4,71.2);strip(35.6,-35.6,3.4,71.2)
 const result=generateSoloNavMesh(verts,tris,{cs:.24,ch:.15,walkableHeight:10,walkableRadius:2,walkableClimb:2,minRegionArea:2})
 if(!result.success)throw new Error(result.error)
 nav=new NavMeshQuery(result.navMesh)
}
export function sidewalk(x,z,reverse){
 const corners=[[-37.6,-37.6],[-37.6,37.6],[37.6,37.6],[37.6,-37.6]]
 if(reverse)corners.reverse()
 let path=[]
 for(let i=0;i<4;i++){
  const from=corners[i],to=corners[(i+1)%4]
  const result=nav.computePath({x:from[0],y:0,z:from[1]},{x:to[0],y:0,z:to[1]})
  if(result.success)path.push(...result.path.slice(0,-1).map(p=>({x:x+p.x,z:z+p.z})))
 }
 return path
}
export function slide(player,dx,dz){
 capsule.setTranslation({x:player.x,y:player.air+.9,z:player.z})
 controller.computeColliderMovement(capsule,{x:dx,y:0,z:dz})
 const d=controller.computedMovement()
 return [d.x,d.z]
}
// Kinematic bicycle at parking speeds. Limit lateral acceleration by available
// grip and relax the velocity direction toward the chassis as grip returns.
export function drivetrain(p,dt,input){
 const {throttle,reverse,hand,steer,boost,wet}=input
 const sport=p.kind==='sport',truck=p.kind==='suv'
 const v=p.speed,abs=Math.abs(v)
 const grip=(sport?12.4:truck?8.75:10.4)*(1-.32*wet)
 const wheelbase=p.wheelbase
 const ratio=1-Math.exp(-dt*(steer?6.8:10))
 const angle=mix(p.steer||0,steer*(.58/(1+.0023*v*v)),ratio)
 let yaw=v*Math.tan(angle)/wheelbase
 const max=grip/Math.max(6,abs)
 yaw=clamp(yaw,-max,max)
 const slide=hand?clamp(abs/12,0,1):0
 p.yaw=mix(p.yaw||0,yaw*(1+slide*1.35),1-Math.exp(-dt*(truck?6:9)))
 p.a+=p.yaw*dt
 p.steer=angle
 const side=clamp(p.yaw*abs/grip,-1,1)
 p.slip=mix(p.slip||0,angle*.4-side*(.065+slide*.61+wet*.045),1-Math.exp(-dt*(hand?4:8)))
 const braking=(reverse&&v>.35)||(throttle&&v<-.35)
 const torque=(sport?8.2:truck?4.6:6.1)*(1-(p.damage||0)*.004)
 const accel=boost?torque+8:torque/(1+.00033*v*v)
 let next=v
 if(!braking&&!hand)next+=dt*(throttle?accel:reverse?-5.1:0)
 const retard=(braking?grip*1.19:hand?grip:!throttle&&!reverse?.92:.32)+.00152*v*v+Math.abs(p.slip)*2
 next=Math.sign(next)*Math.max(0,Math.abs(next)-retard*dt)
 p.speed=clamp(next,-12.5,boost?74:Math.max(58,abs))
 const pitch=clamp((p.speed-v)/Math.max(.001,dt)*.0022,-.038,.027)
 // Damped suspension at each wheel. The contact height includes raised
 // sidewalks and a small road profile sampled in world coordinates.
 p.springs??=Array.from({length:4},()=>({h:0,u:0}))
 let bounce=0,roll=0,nod=0
 for(let i=0;i<4;i++){
  const lateral=i<2?-1:1,longitudinal=i%2?1:-1
  const wheel=p.wheels[i]
  const x=p.x+wheel.position.x*cos(p.a)-wheel.position.z*sin(p.a)
  const z=p.z+wheel.position.x*sin(p.a)+wheel.position.z*cos(p.a)
  const curb=x>9.5||Math.min(Math.abs(x-Math.round(x/100)*100),Math.abs(z-Math.round(z/100)*100))>9.5
  const road=(curb?.155:0)+.007*sin(x*1.42+z*2.01)+.004*cos(z*2.52-x)
  const h=road+side*(truck?.066:.034)*lateral-1.43*pitch*longitudinal
  const spring=p.springs[i]
  spring.u+=((h-spring.h)*(truck?151:225)-spring.u*19)*dt
  spring.h+=spring.u*dt
  bounce+=spring.h*.25;roll+=lateral*spring.h*.25;nod-=longitudinal*spring.h*.175
  wheel.position.y=wheel.userData.radius+road
 }
 p.pitch=nod;p.roll=roll;p.body.position.y=bounce
 p.braking=braking||hand
}
export function onFoot(p,dt,heading,forward,right,sprint,jump,indoors){
 const speed=indoors?2.1:sprint?5.95:2.02
 const target=Math.min(1,Math.hypot(forward,right))*speed
 const direction=heading+Math.atan2(right,forward)
 if(target){
  const delta=Math.atan2(sin(direction-p.a),cos(direction-p.a))
  p.a+=clamp(delta,-dt*9.6,dt*9.6)
 }
 const change=(p.air>0?3:target?10:14)*dt
 p.speed+=clamp(target-p.speed,-change,change)
 if(jump&&p.air===0&&!indoors){p.vy=4.85;p.speed=Math.max(p.speed,target*.52)}
 p.vy-=dt*12.3;p.air=Math.max(0,p.air+p.vy*dt)
 if(!p.air)p.vy=0
}
