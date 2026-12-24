import {T,scene,blob,rnd,pick,pi,mix,clamp} from './render.js'
import {models,cityMaterial} from './models.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
const fill=new T.HemisphereLight(0xffedf1,0xb6a6aa,1.7)
const key=new T.DirectionalLight(0xffdeae,2.8)
key.position.set(4,4,-6)
scene.add(key,fill)
export function setLight(amount){
 fill.intensity=.45+1.34*amount
 key.intensity=.38+2.6*amount
}
const citizens=['crowd','dog-walker','hiker','cyclist','crowd','road-worker']
export const characters=['walker','hiker','dog-walker','cyclist','road-worker']
export const styles=['Streetwear','Trail gear','Weekend','Cycling kit','Workwear']
let nextPerson=0
export function person(player=false,index=0){
 const name=player?characters[index]:citizens[nextPerson++%citizens.length]
 const source=models[name]
 const model=clone(source.scene)
 const root=new T.Group()
 const color=player?0xffffff:pick([0xffe9e2,0xe3ecff,0xfff3dc,0xf7edff,0xedfffb,0xffffff])
 model.rotation.y=pi
 model.scale.setScalar(player?1:.92+rnd()*.13)
 const materials=[]
 model.traverse(m=>{
  if(m.isSkinnedMesh){
   m.frustumCulled=false
   const material=cityMaterial(m.material)
   m.material=material.clone()
   if(player){
    // Tint the fabric on the torso, leaving skin and footwear unchanged.
    const tint={value:new T.Color()}
    m.material.userData.fabric=tint
    m.material.onBeforeCompile=shader=>{
     material.onBeforeCompile(shader)
     shader.uniforms.fabric=tint
     shader.vertexShader='varying float heightOnRig;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      heightOnRig=position.y;`)
     shader.fragmentShader='uniform vec3 fabric;varying float heightOnRig;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float cloth=smoothstep(-.12,.04,heightOnRig)*(1.-smoothstep(.59,.77,heightOnRig));
      diffuseColor.rgb*=mix(vec3(1.),fabric,cloth);`)
    }
   }else m.material.onBeforeCompile=material.onBeforeCompile
   m.layers.enable(3)
   m.material.color.setHex(color)
   materials.push(m.material)
  }
 })
 root.add(model);scene.add(root)
 const mixer=new T.AnimationMixer(model)
 const action=name=>mixer.clipAction(source.animations.find(a=>a.name===name)).play()
 const idle=action(player?'idle':pick(['idle','look_around','wave'])),stride=action('walk')
 stride.time=rnd()*stride.getClip().duration
 stride.weight=0
 const shadow=blob(root,1.37,.94)
 const joints=['thigh_L','thigh_R','calf_L','calf_R','forearm_L','forearm_R','chest'].map(n=>model.getObjectByName(n))
 return {name,root,model,materials,shadow,mixer,idle,stride,joints,x:0,z:0,a:0,air:0,vy:0,blend:0,player}
}
export function walk(o,speed,dt){
 const f=Math.min(speed/1.45,1)
 o.blend=mix(o.blend,f,1-Math.exp(-dt*14))
 o.root.position.set(o.x,o.player?0:.174,o.z)
 o.root.rotation.y=-o.a
 o.model.position.y=o.air
 o.shadow.material.opacity=clamp(.86-o.air*.7,.1,.86)
 o.stride.weight=o.blend
 o.idle.weight=1-o.blend
 o.stride.timeScale=clamp(speed/1.55,.72,1.87)
 const run=clamp((speed-2)/3,0,1)
 const flight=clamp(o.air*3,0,1)
 const [l,r,cl,cr,al,ar,chest]=o.joints
 for(const j of o.joints)if(j?.userData.basePose)j.quaternion.copy(j.userData.basePose)
 o.mixer.update(dt)
 if(!o.player)return
 for(const j of o.joints)if(j){
  if(!j.userData.basePose)j.userData.basePose=new T.Quaternion()
  j.userData.basePose.copy(j.quaternion)
 }
 const stride=Math.sin(o.stride.time/o.stride.getClip().duration*Math.PI*2)
 l?.rotateX(.33*stride*run+.87*flight)
 r?.rotateX(-.33*stride*run+.14*flight)
 cl?.rotateX(-.56*flight-.48*run*Math.max(0,-stride))
 cr?.rotateX(-.39*flight-.48*run*Math.max(0,stride))
 al?.rotateX(.58*run);ar?.rotateX(.58*run)
 chest?.rotateX(.19*run+.13*flight)
 chest?.rotateY(.07*stride*run)
}

// Pose a second instance of the player's skeleton in the driver's seat.
// Joint targets are in the rig's local frame, facing +Z.
const Y=new T.Vector3(0,1,0)
function driver(name){
 const rig=clone(models[name].scene)
 const joint=name=>rig.getObjectByName(name)
 const hips=joint('hips')
 hips.position.set(0,0,0)
 rig.updateMatrixWorld(true)
 const aim=(bone,direction)=>{
  const inverse=bone.parent.getWorldQuaternion(new T.Quaternion()).invert()
  const current=Y.clone().applyQuaternion(bone.quaternion)
  const target=direction.normalize().applyQuaternion(inverse)
  bone.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(current,target))
  bone.updateMatrixWorld(true)
 }
 for(let sign of [1,-1]){
  const suffix=sign===1?'_L':'_R'
  aim(joint('thigh'+suffix),new T.Vector3(sign*.075,.12,.39))
  aim(joint('calf'+suffix),new T.Vector3(-sign*.065,-.25,.35))
  aim(joint('foot'+suffix),new T.Vector3(0,-.14,.19))
  aim(joint('upperarm'+suffix),new T.Vector3(.061*sign,-.152,.241))
  aim(joint('forearm'+suffix),new T.Vector3(-.036*sign,.1,.232))
 }
 rig.rotation.y=pi;rig.scale.setScalar(.94)
 return rig
}
// Two-link arms keep both wrists on the rim as the steering column turns.
const seated=new WeakMap()
const axis=new T.Vector3(),inverse=new T.Quaternion(),rotation=new T.Quaternion()
const elbow=new T.Vector3(),reach=new T.Vector3(),target=new T.Vector3()
function pointArm(bone,delta){
 bone.parent.getWorldQuaternion(inverse).invert()
 axis.copy(Y).applyQuaternion(bone.quaternion)
 target.copy(delta).normalize().applyQuaternion(inverse)
 bone.quaternion.premultiply(rotation.setFromUnitVectors(axis,target))
 bone.updateWorldMatrix(false,false)
}
function grip(rig,turn){
 if(Math.abs((rig.userData.turn??99)-turn)<.004)return
 rig.userData.turn=turn
 const c=Math.cos(turn),s=Math.sin(turn)
 rig.updateWorldMatrix(true,true)
 for(let sign of [1,-1]){
  const suffix=sign===1?'_L':'_R'
  const arm=rig.getObjectByName('upperarm'+suffix),forearm=rig.getObjectByName('forearm'+suffix)
  reach.set(sign*(.192*c-.173)+.015*s,-.068-.17*s*sign,.455).applyQuaternion(rig.getWorldQuaternion(rotation))
  const upper=forearm.position.length()*.94,lower=rig.getObjectByName('hand'+suffix).position.length()*.94
  const distance=Math.min(upper+lower-.002,reach.length())
  reach.setLength(distance)
  const along=(upper*upper-lower*lower+distance*distance)/(2*distance)
  elbow.set(sign*.41,-1,0).applyQuaternion(rotation)
  elbow.addScaledVector(reach,-elbow.dot(reach)/(distance*distance))
  elbow.setLength(Math.sqrt(Math.max(0,upper*upper-along*along))).addScaledVector(reach,along/distance)
  pointArm(arm,elbow)
  pointArm(forearm,reach.sub(elbow))
 }
}
export function seatDriver(car,avatar,interior){
 let rig=seated.get(avatar)
 if(!rig){rig=driver(avatar.name);seated.set(avatar,rig)}
 if(rig.parent!==car.body){
  car.body.add(rig)
  const wheel=car.steeringWheel.position
  rig.position.set(wheel.x,wheel.y-.415,wheel.z+.515)
  rig.traverse(m=>{if(m.isSkinnedMesh)m.material=avatar.materials[0]})
 }
 rig.visible=true
 rig.getObjectByName('head').scale.setScalar(interior?.001:1)
 rig.rotation.z=-(car.roll||0)*.74
 rig.rotation.y=pi
 grip(rig,clamp((car.steer||0)*2.25,-.97,.97))
 return rig
}
