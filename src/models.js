import {T,scene,renderer,uniforms} from './render.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'

export const models={}
export async function loadModels(){
 const manager=new T.LoadingManager().setURLModifier(path=>resources[path]||path)
 const ktx=new KTX2Loader(manager).detectSupport(renderer).setWorkerLimit(3)
 const draco=new DRACOLoader(manager).setWorkerLimit(2)
 const loader=new GLTFLoader(manager).setKTX2Loader(ktx).setMeshoptDecoder(MeshoptDecoder).setDRACOLoader(draco)
 const files=Object.keys(resources).filter(file=>file.endsWith('.glb'))
 let done=0
 try{
  await Promise.all(files.map(async file=>{
   const src=resources[file],data=Uint8Array.fromBase64?Uint8Array.fromBase64(src.slice(src.indexOf(',')+1)).buffer:await (await fetch(src)).arrayBuffer()
   const asset=await loader.parseAsync(data,'')
   models[file.slice(0,-4)]=asset
   delete resources[file]
   document.getElementById('loading').textContent='Loading Costa Dorada  ·  '+Math.round(++done/files.length*100)+'%'
  }))
 }finally{ktx.dispose();draco.dispose()}
}

// The city assets have baked ambient occlusion and their own UVs. Preserve
// those maps, including alpha-cut foliage, while sharing the game's sun shadow.
const materials=new Map()
export function cityMaterial(src){
 if(materials.has(src))return materials.get(src)
 const mat=new T.MeshStandardMaterial({
  color:src.color,map:src.map,aoMap:src.aoMap,aoMapIntensity:.83,
  alphaTest:src.alphaTest,side:src.side,vertexColors:src.vertexColors,
  emissive:src.emissive,emissiveMap:src.emissiveMap,emissiveIntensity:.42,
  roughness:.77,metalness:.03,flatShading:false
 })
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{cityDepth:uniforms.depth,cityMatrix:uniforms.light,day:uniforms.lightLevel})
  shader.vertexShader='varying vec3 cityPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   vec4 wp=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    wp=instanceMatrix*wp;
   #endif
   cityPos=(modelMatrix*wp).xyz;`)
  shader.fragmentShader='varying vec3 cityPos;uniform sampler2D cityDepth;uniform mat4 cityMatrix;uniform float day;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 shadowUV=(cityMatrix*vec4(cityPos+vec3(0.,.08,0.),1.)).xyz*.5+.5;
   float mask=0.;
   for(int i=0;i<4;i++){
    vec2 off=(vec2(float(i%2),float(i/2))-.5)*.00062;
    mask+=step(shadowUV.z-.0009,texture2D(cityDepth,shadowUV.xy+off).r)*.25;
   }
   float weight=1.-smoothstep(.4,.495,max(abs(shadowUV.x-.5),abs(shadowUV.y-.5)));
   outgoingLight*=1.-.32*(1.-mask)*weight*day;
   outgoingLight+=totalEmissiveRadiance*(1.-day)*2.35;
   #include <opaque_fragment>`)
 }
 materials.set(src,mat)
 return mat
}

const placements=new Map(),groups=[]
const dummy=new T.Object3D()
export function prop(name,x,y,z,angle=0,scale=1,range=115){
 if(!placements.has(name))placements.set(name,[])
 dummy.position.set(x,y,z);dummy.rotation.set(0,angle,0)
 if(Array.isArray(scale))dummy.scale.set(...scale)
 else dummy.scale.setScalar(scale)
 dummy.updateMatrix()
 placements.get(name).push({x,z,range,matrix:dummy.matrix.clone()})
}
export function batchProps(){
 for(const [name,items] of placements){
  const model=models[name].scene
  model.updateMatrixWorld(true)
  model.traverse(node=>{
   if(!node.isMesh||node.name.includes('furled'))return
   const obj=new T.InstancedMesh(node.geometry,cityMaterial(node.material),items.length)
   obj.name=name;obj.frustumCulled=false;obj.layers.enable(2)
   if(!node.material.alphaTest&&!name.includes('grate'))obj.layers.enable(1)
   const entries=items.map(p=>({...p,transform:p.matrix.clone().multiply(node.matrixWorld)}))
   groups.push({obj,entries})
   scene.add(obj)
  })
 }
 placements.clear()
}
let lastX=Infinity,lastZ=Infinity
export function cullProps(x,z){
 if((x-lastX)**2+(z-lastZ)**2<9)return
 lastX=x;lastZ=z
 for(const {obj,entries} of groups){
  let count=0
  for(const p of entries){
   if((p.x-x)**2+(p.z-z)**2<p.range*p.range)obj.setMatrixAt(count++,p.transform)
  }
  obj.count=count;obj.visible=count>0
  obj.instanceMatrix.needsUpdate=true
 }
}
