import {EffectComposer,RenderPass,EffectPass,BloomEffect,BlendFunction} from 'postprocessing'
import * as T from 'three'
export {T}
export const scene=new T.Scene(), cam=new T.PerspectiveCamera(55,1,.09,1400)
export const renderer=new T.WebGLRenderer({antialias:true,canvas:document.querySelector('#view'),powerPreference:'high-performance'})
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t
export const pi=Math.PI, tau=pi*2, sin=Math.sin,cos=Math.cos
let seed=7239
export function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
export const pick=a=>a[Math.floor(rnd()*a.length)]
let composer
export function resize(scale=1){
 cam.aspect=innerWidth/innerHeight; cam.fov=cam.aspect<1?68:55;cam.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,Math.sqrt(2750000/innerWidth/innerHeight))*scale)
 renderer.setSize(innerWidth,innerHeight,false)
 composer?.setSize(innerWidth,innerHeight,false)
}
resize()
const raw=new Uint8Array(512*512)
for(let i=0;i<raw.length;i++)raw[i]=rnd()*256
const grain=new T.DataTexture(raw,512,512,T.RedFormat)
grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipMapLinearFilter; grain.generateMipmaps=true;grain.needsUpdate=true
const light=new T.OrthographicCamera(-91,91,91,-91,1,450)
const shadow=new T.WebGLRenderTarget(2048,2048,{depthTexture:new T.DepthTexture(2048,2048)})
const sun=new T.Vector3(.493,.094,-1).normalize()
export const uniforms={grain:{value:grain},sun:{value:sun},clock:{value:0},depth:{value:shadow.depthTexture},light:{value:new T.Matrix4()}}
// A low resolution, static-only probe gives the car local reflections without
// drawing the whole city six times every frame.
const probeTarget=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
const rearCam=new T.PerspectiveCamera(31,4, .16,600)
const rearView=new T.WebGLRenderTarget(512,128)
uniforms.rearView={value:null}
const wetCam=new T.PerspectiveCamera()
const wetView=new T.WebGLRenderTarget(640,360,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
Object.assign(uniforms,{roadReflection:{value:null},mirrorPass:{value:false},viewport:{value:new T.Vector2()},driving:{value:1}})
const probe=new T.CubeCamera(.24,1350,probeTarget)
probe.layers.set(2)
Object.assign(uniforms,{lightLevel:{value:1},wet:{value:0},noon:{value:0},bolt:{value:0},environment:{value:null},capture:{value:false},driver:{value:new T.Vector3()}})
export async function loadMaterials(sources){
 const loader=new T.TextureLoader()
 await Promise.all(Object.entries(sources).map(async ([key,src])=>{
  const tex=await loader.loadAsync(src)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  uniforms[key==='normal'?'roadNormal':key]={value:tex}
 }))
}
const common=`
uniform bool capture;
vec3 outputColor(vec3 srgb){
 return capture?srgb:pow(max(srgb,vec3(0.)),vec3(2.2));
}
uniform sampler2D sunset;
uniform float lightLevel,wet,noon,bolt;
vec3 grade(vec3 color){
 vec3 night=color*vec3(.185,.244,.385)+vec3(.032,.039,.064);
 vec3 day=mix(color,color*vec3(.95,1.07,1.19),noon);
 vec3 c=mix(night,day,lightLevel);
 return mix(c,vec3(dot(c,vec3(.25,.58,.17)))*vec3(.69,.78,.91),wet*.68)+bolt;
}
uniform sampler2D grain;
uniform vec3 sun;
uniform float clock;
float rand(vec2 uv){return texture2D(grain,uv).r;}
float noise(vec2 p){
 vec2 i=floor(p), f=fract(p);
 f=f*f*(3.-2.*f);
 return rand((i+f+.5)/512.);
}
vec3 horizon(vec3 d){
 float s=length(d-sun);
 return mix(vec3(.68,.703,.78), vec3(1.,.743,.466),exp(-s*2.35));
}
vec3 sky(vec3 d){
 float h=max(0.,d.y);
 float s=length(d-sun);
 vec2 uv=vec2(atan(d.x,-d.z)*.15915494+.527,.5+asin(clamp(h,-1.,1.))*.31831-.007);
 vec3 c=texture2D(sunset,uv).rgb;
 c=(c-.5)*1.28+.46;
 float sunsetLight=exp(-s*1.65);
 c*=mix(vec3(.55,.78,.99),vec3(1.32,1.,.84),sunsetLight);
 c+=vec3(.45,.14,.01)*exp(-h*4.)*(.3+sunsetLight);
 c=mix(horizon(d),c,smoothstep(-.01,.065,h));
 c+=vec3(.39,.194,.055)*exp(-s*5.3)+vec3(.64,.43,.157)*exp(-s*18.);
 return c;
}
`
const skybox=new T.Mesh(new T.SphereGeometry(1100,32,20),new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,
vertexShader:`varying vec3 dir;
void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);}`,
fragmentShader:common+`
varying vec3 dir;
void main(){
 vec3 d=normalize(dir);
 float s=length(d-sun);
 vec3 c=sky(d);
 c=mix(c,vec3(1.,1.,.94),1.-smoothstep(.019,.021,s));
 c=mix(c,vec3(.23,.56,.89)+vec3(.6,.36,.16)*(1.-smoothstep(0.,.65,d.y))+.54*(c-.6),noon);
 c=grade(c);
 c=mix(c,vec3(.076,.121,.198),1.-smoothstep(.0,.35,lightLevel));
 float stars=step(.996,rand((floor(d.xy*960.)+.5)/512.))*smoothstep(.2,.6,d.y);
 c+=stars*(1.-lightLevel)*(1.-wet)*.7;
 c*=1.-.34*wet;
 gl_FragColor=vec4(outputColor(c+(rand(gl_FragCoord.xy/512.)-.5)*.014),1.);
}`}))
skybox.layers.enable(2);skybox.frustumCulled=false;skybox.renderOrder=2;scene.add(skybox)
const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms,vertexShader:`
 uniform float clock,wet;
 attribute vec4 tint;
 varying vec4 colorV; varying vec3 pos,n;
 void main(){
 pos=(modelMatrix*vec4(position,1.)).xyz;
 n=normalize(mat3(modelMatrix)*normal);
 colorV=tint;
 if(tint.a==10.){
   float gust=sin(clock*1.54+pos.x*.71+pos.y*.63+pos.z*.24);
   pos.x+=gust*(.049+wet*.18);
   pos.y+=cos(clock*1.31+pos.z*.96+pos.x)*(.046+wet*.1);
 }
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 }`,fragmentShader:common+`
 varying vec4 colorV; varying vec3 pos,n;
 uniform sampler2D depth,asphalt,roadNormal,palm_tree_bark,concrete_pavement,grass_ground,coast_sand_01,white_plaster_02;
 uniform sampler2D movingDepth,roadReflection;
 uniform bool mirrorPass;
 uniform vec2 viewport;
 uniform float driving;
 uniform mat4 movingLight;
 uniform samplerCube environment;
 uniform vec3 driver;
 vec3 env(vec3 ray,float lod){
  vec3 reflection=textureLod(environment,ray,lod).rgb;
  if(capture)reflection=sky(ray);
  return reflection;
 }
 uniform mat4 light;
 float shade(){
   vec3 uv=(light*vec4(pos+n*.055,1.)).xyz*.5+.5;
   if(max(abs(uv.x-.5),abs(uv.y-.5))>.498)return 1.;
   float lit=0.;
   for(int i=0;i<4;i++){
    vec2 off=vec2(float(i%2)-.5,float(i/2)-.5);
    lit+=step(uv.z-.00032,textureLod(depth,uv.xy+off*.00058,0.).x);
   }
   return mix(lit*.25,1.,smoothstep(.4,.498,max(abs(uv.x-.5),abs(uv.y-.5))));
 }
 void main(){
 vec3 v=pos-cameraPosition;
 float dist=length(v); v/=dist;
 vec3 N=normalize(n);
 if(dot(N,v)>0.) N=-N;
 vec3 refl=reflect(v,N);
 vec3 base=colorV.rgb;
 float k=floor(colorV.w+.5);
 if(mirrorPass&&pos.y<.17)discard;
 float lit=shade();
 if(pos.y<1.6&&dist<52.){
   vec3 uv=(movingLight*vec4(pos+N*.034,1.)).xyz*.5+.5;
   float fade=smoothstep(.38,.495,max(abs(uv.x-.5),abs(uv.y-.5)));
   if(fade<1.){
    float penumbra=0.;
    for(int j=0;j<4;j++){
     vec2 offset=vec2(float(j%2)-.5,float(j/2)-.5)*.00105;
     penumbra+=step(uv.z-.00039,texture2D(movingDepth,uv.xy+offset).r);
    }
    lit*=mix(.25*penumbra,1.,fade);
   }
 }

 float sunlit=max(0.,dot(N,normalize(vec3(.5,.39,-1.))))*lit;
 float edge=pow(1.-abs(dot(N,v)),3.);
 float gloss=max(dot(reflect(v,N),sun),0.);
 vec3 col=base*(vec3(.42,.458,.53)+N.y*.20+vec3(.93,.665,.396)*sunlit)+vec3(.017,.024,.038);
 if(k==1.){ // road
   vec2 p=pos.xz;
   vec2 uv=p*.278;
   vec3 grit=texture2D(asphalt,uv).rgb;
   vec2 slope=texture2D(roadNormal,uv).xy*2.-1.;
   float stains=noise(p*.39)*.56+noise(p*1.38)*.22+noise(p*.129)*.22;
   vec2 road=abs(mod(p+50.,100.)-50.);
   float across=min(road.x,road.y);
   float along=max(road.x,road.y);
   float tracks=abs(mod(across,4.5)-2.25);
   float tires=1.-smoothstep(.09,.41,abs(tracks-.88));
   float puddle=smoothstep(.51,.69,stains+.08*grit.x-.044*tires);
   puddle=mix(puddle,.85+.15*noise(p*2.+clock*.61),wet);
   vec3 roughN=normalize(vec3(slope.x,2.+puddle*3.,slope.y));
   vec3 ray=reflect(v,roughN);
   vec3 sceneColor=env(ray,3.4-puddle*2.);
   float luminous=pow(max(0.,dot(ray,sun)),74.);
   float cracks=(grit.r-.283)*1.92;
   col=(vec3(.16,.168,.182)+cracks+stains*.076)*(vec3(.48,.59,.77)+lit*vec3(.72,.49,.227));
   col*=1.-.20*tires*smoothstep(7.,16.,along);
   col+=vec3(.074,.052,.03)*(noise(p*.24)-.5);
   col=mix(col,sceneColor,(.057+puddle*.27+wet*.37)*(.36+.64*edge));
   col+=vec3(1.,.595,.259)*luminous*lit*(.22+.49*puddle+cracks);
   float tar=abs(noise(p*.133+noise(p*2.36)*.035)-.48);
   col*=1.-.42*(1.-smoothstep(.0,.009,tar))*smoothstep(.48,.66,noise(p*.21));
   col*=1.-.28*(1.-lit);
   col+=vec3(.108,.061,.023)*smoothstep(.6,.79,stains)*(1.-wet);
   col*=.82+.18*smoothstep(.0,.84,abs(across-8.77));
   col*=1.-.45*smoothstep(8.6,9.55,across);
   vec2 delta=pos.xz-driver.xz;
   float rear=dot(delta,vec2(-sin(driver.y),cos(driver.y)));
   float side=dot(delta,vec2(cos(driver.y),sin(driver.y)));
   col+=driving*vec3(.64,.012,.003)*exp(-3.*abs(abs(side)-.7)-abs(rear-2.63)*1.6)*(puddle+.2);
 }else if(k==2.){ // automotive clear coat
   vec3 reflected=env(refl,1.05);
   vec3 paint=base*base*vec3(.72,.68,.66)*(.56+.24*N.y+1.13*sunlit);
   paint+=base*.15+vec3(.016,.019,.023);
   col=mix(paint,reflected,.14+.57*edge);
   col+=reflected*reflected*.24+vec3(1.,.878,.62)*pow(gloss,156.)*1.8;
 }else if(k==3.){ // tinted glass
   col=mix(base*.27,env(refl,.65),.29+.39*edge);
   col+=vec3(1.,.74,.39)*pow(gloss,96.);
 }else if(k==4.) col=base;
 else if(k==5.){
   vec2 p=pos.xz;
   float wave=noise(p*vec2(.82,3.)+clock*.52)*.58+noise(p*vec2(.35,1.3)-clock*.33)*.42;
   col=mix(vec3(.03,.21,.27),sky(normalize(refl+vec3(0.,wave*.42,0.))),.47*edge)+wave*.1;
   col+=vec3(1.,.76,.36)*smoothstep(.52,.65,wave)*pow(max(0.,dot(normalize(v.xz),normalize(sun.xz))),44.)*1.5;
 }else if(k==6.){
   vec3 pavement=texture2D(concrete_pavement,pos.xz*.23).rgb;
   col*=.27+pavement*1.15;
   col*=.8+.2*noise(pos.xz*.4);
 }else if(k==7.)col=mix(vec3(.07),env(refl,.9),.82)+pow(gloss,124.);
 else if(k==8.){
   float wear=texture2D(asphalt,pos.xz*.23).r;
   col*=clamp(.86+2.55*(wear-.26),.26,1.);
 }else if(k==9.){
   vec2 uv=vec2(dot(pos.xz,vec2(.86,.42)),pos.y);
   col*=.45+texture2D(palm_tree_bark,uv*vec2(.95,.57)).rgb*1.96;
   col*=.73+.27*lit;
 }else if(k==10.){
   float translucency=pow(max(0.,dot(sun,v)),5.);
   col=base*(vec3(.37,.444,.405)+lit*vec3(.51,.38,.19)+translucency*vec3(.76,.52,.042))*(.79+.42*noise(pos.xz*8.));
 }else if(k==11.){
   vec3 sand=texture2D(coast_sand_01,pos.xz*.113).rgb;
   col=vec3(1.16,1.,.88)*sand*(.71+.44*lit);
   col*=1.-.26*smoothstep(39.,46.,pos.x);
 }else if(k==12.){
   col=texture2D(grass_ground,pos.xz*.18).rgb*vec3(.83,1.02,.74)*(.71+.45*lit);
 }else if(k==13.){
   col=mix(vec3(.093,.147,.18)+.15*env(refl,1.),base,.21);
 }else if(k==14.){
   vec2 grid=vec2((pos.x+pos.z)*.56,pos.y*.273);
   float frame=smoothstep(.01,.045,fract(grid.x));
   float blinds=.11*noise(floor(grid)*4.)+.05*step(.7,fract(grid.y*8.));
   col=mix(vec3(.075,.115,.152)+blinds,env(refl,1.2),.34+.37*edge)*(.52+.48*frame);
 }else if(k==15.){
   vec2 grainUV=vec2(pos.x*.37,pos.z*17.);
   col*=.52+.4*noise(grainUV)+.25*noise(grainUV*2.7);
   col*=.65+.35*smoothstep(0.,.09,fract(pos.z*6.));

 }else if(k==0.){
   vec2 uv=vec2(pos.x+pos.z,pos.y);
   col*=.5+.71*texture2D(white_plaster_02,uv*.41).rgb+.075*(rand(uv*.062)-.5);
   col*=.82+.17*noise(uv*vec2(.8,.29));
   col*=.63+.37*smoothstep(0.,.96,pos.y);
   if(abs(N.y)<.05&&pos.y>3.&&dist>12.)col*=.83+.17*smoothstep(0.,.19,fract(pos.y/3.05));
 }
 float fog=1.-exp(-max(0.,dist-12.)*.00246);
 fog=clamp(fog+wet*.57*smoothstep(5.,198.,dist),0.,1.);
 float localLight=1.-lightLevel;
 vec3 shaded=grade(col);
 if(k==4.)shaded=col*(.84+localLight*.32);
 if(k==2.)shaded+=col*localLight*.32;
 if((k==3.||k==14.||k==13.)&&pos.y>2.3){
   vec2 windowID=floor(vec2((pos.x+pos.z)*.34,pos.y*.32));
   if(rand(windowID/512.)>.64)shaded+=localLight*vec3(.82,.54,.21);
 }
 if(k==1.||k==8.){
  vec2 delta=pos.xz-driver.xz;
  float front=dot(delta,vec2(sin(driver.y),-cos(driver.y)));
  float roadside=abs(mod(pos.x+50.,100.)-50.);
  float streetPool=exp(-.049*pow(abs(roadside-7.5),2.)-.018*pow(abs(mod(pos.z+10.,20.)-10.),2.));
  shaded+=vec3(.39,.26,.146)*streetPool*localLight;
  shaded+=vec3(.23,.055,.113)*exp(-.055*pow(abs(pos.x+10.),2.))*localLight*(.32+.68*noise(pos.zy*.23));
  float side=abs(dot(delta,vec2(cos(driver.y),sin(driver.y))));
  float beam=(1.-smoothstep(.64,1.,side/(1.44+max(0.,front)*.33)))*smoothstep(1.3,3.3,front)*(1.-smoothstep(5.,30.,front));
  float relief=clamp(.58+2.*(texture2D(asphalt,pos.xz*.278).g-.26),.32,1.);
  shaded+=driving*vec3(.62,.64,.59)*beam*localLight*relief;
  shaded+=driving*vec3(.54,.021,.013)*exp(-abs(front+2.74)*1.1-2.5*abs(side-.7))*localLight;
 }
 if(wet>.018&&k==1.&&!capture&&!mirrorPass){
   vec2 uv=gl_FragCoord.xy/viewport;
   uv.y=1.-uv.y;
   vec2 ripple=texture2D(roadNormal,pos.xz*.337).xy-.5;
   float pool=smoothstep(.35,.8,noise(pos.xz*.68));
   uv+=ripple*vec2(.033,.17)*(1.-pool*.66);
   vec3 ref=textureLod(roadReflection,uv,1.45-pool*.85).rgb;
   float weight=wet*(.23+.47*edge+.15*pool);
   shaded=mix(shaded,sqrt(ref),weight)+ref*wet*.155;
 }
 col=mix(shaded,grade(horizon(v)),fog);
 gl_FragColor=vec4(outputColor(col),1.);
 }`})
// Batches of flat-shaded triangles. The fourth color component selects a surface.
export class Batch{
 p=[];c=[]
 tri(a,b,c,color,k=0){
  this.p.push(...a,...b,...c)
  let r=(color>>16)/255,g=((color>>8)&255)/255,b1=(color&255)/255
  for(let i=0;i<3;i++)this.c.push(r,g,b1,k)
 }
 quad(a,b,c,d,col,k){this.tri(a,b,c,col,k);this.tri(a,c,d,col,k)}
 box(x,y,z,w,h,d,col,k=0){
  const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z-d/2,a=z+d/2
  this.quad([l,t,f],[l,t,a],[r,t,a],[r,t,f],col,k)
  if(!h)return
  this.quad([l,b,a],[l,t,a],[l,t,f],[l,b,f],col,k)
  this.quad([r,b,f],[r,t,f],[r,t,a],[r,b,a],col,k)
  this.quad([l,b,f],[l,t,f],[r,t,f],[r,b,f],col,k)
  this.quad([r,b,a],[r,t,a],[l,t,a],[l,b,a],col,k)
  if(b>.3)this.quad([l,b,f],[r,b,f],[r,b,a],[l,b,a],col,k)
 }
 rod(a,b,r,col,k=0,r2=r,sides=6){
  const start=new T.Vector3(...a), end=new T.Vector3(...b)
  const dir=end.clone().sub(start).normalize()
  const u=new T.Vector3(0,1,0)
  if(Math.abs(dir.y)>.96)u.set(1,0,0)
  u.cross(dir).normalize()
  const v=dir.clone().cross(u)
  let last,other
  for(let i=0;i<=sides;i++){
   const d=u.clone().multiplyScalar(cos(i*tau/sides)).addScaledVector(v,sin(i*tau/sides))
   let A=start.clone().addScaledVector(d,r).toArray(),B=end.clone().addScaledVector(d,r2).toArray()
   if(i)this.quad(last,A,B,other,col,k)
   last=A;other=B
  }
 }
 mesh(parent=scene,casts=true){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
  g.setAttribute('tint',new T.Float32BufferAttribute(this.c,4))
  g.computeVertexNormals()
  const m=new T.Mesh(g,mat); if(casts){m.layers.enable(1);m.layers.enable(2)}
  parent.add(m);this.p=[];this.c=[]
  return m
 }
}
export function canvasTex(w,h,draw){
 let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
const soft=canvasTex(128,128,c=>{
 let gr=c.createRadialGradient(64,64,0,64,64,64)
 for(let [i,a] of [[0,1],[.16,.59],[.45,.17],[1,0]]) gr.addColorStop(i,'rgba(255,255,255,'+a+')')
 c.fillStyle=gr;c.fillRect(0,0,128,128)
})
export function glow(parent,x,y,z,w,h,color,opacity=.6){
 const s=new T.Sprite(new T.SpriteMaterial({map:soft,color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false}))
 s.position.set(x,y,z);s.scale.set(w,h,1);parent.add(s);return s
}
export function decal(parent,texture,x,y,z,w,h,angle=0,flat=false){
 const m=new T.Mesh(new T.PlaneGeometry(w,h), new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:T.DoubleSide}))
 m.position.set(x,y,z);m.rotation.y=angle;if(flat)m.rotation.x=-pi/2;parent.add(m);return m
}
const contact=canvasTex(128,128,c=>{
 c.fillStyle='#fff';c.filter='blur(9px)';c.fillRect(23,18,82,92)
})
export function blob(parent,w,d){
 const obj=decal(parent,contact,0,.048,0,w,d,0,true)
 obj.material.color.set(0x160e27)
 return obj
}
const override=new T.MeshDepthMaterial({side:T.DoubleSide})
light.layers.set(1)
const moving=new T.OrthographicCamera(-35,35,35,-35,.1,180)
moving.layers.set(3)
const dynamic=new T.WebGLRenderTarget(1024,1024,{depthTexture:new T.DepthTexture(1024,1024)})
uniforms.movingDepth={value:dynamic.depthTexture}
uniforms.movingLight={value:new T.Matrix4()}
scene.fog=new T.FogExp2(0xdfbfb1,.0054)

let sx=10000,sz=10000,lastLight=0
export function cinematic(){
 composer=new EffectComposer(renderer,{multisampling:Math.min(4,renderer.capabilities.maxSamples)})
 composer.addPass(new RenderPass(scene,cam))
 const bloom=new BloomEffect({blendFunction:BlendFunction.SCREEN,luminanceThreshold:.76,luminanceSmoothing:.16,intensity:.27,mipmapBlur:true,levels:4})
 composer.addPass(new EffectPass(cam,bloom))
}
const drops=new Float32Array(900*6)
const rainSeeds=Float32Array.from({length:2700},()=>Math.random())
const rainGeometry=new T.BufferGeometry()
rainGeometry.setAttribute('position',new T.BufferAttribute(drops,3))
const rainLines=new T.LineSegments(rainGeometry,new T.LineBasicMaterial({color:0xd8ecff,transparent:true,opacity:.34,depthWrite:false}))
rainLines.frustumCulled=false
scene.add(rainLines)
export function weather(s){
 const cycle=s.hour/24*tau
 const lightLevel=clamp(.61-1.02*cos(cycle),0,1)
 const noon=clamp(-cos(cycle)*2.32-1.28,0,1)
 const flash=s.wet*(s.time%17.2<.085||Math.abs(s.time%17.2-.23)<.042?.42:0)
 uniforms.bolt.value=flash
 uniforms.wet.value=s.wet
 uniforms.noon.value=noon
 uniforms.lightLevel.value=lightLevel
 scene.fog.color.setRGB(.018+.64*lightLevel,.026+.5*lightLevel,.046+.425*lightLevel)
 scene.fog.density=.0045+.004*s.wet
 sun.set(.493,.094+noon*.82,-1).normalize()
 rainLines.visible=s.wet>.08&&!s.inside
 if(rainLines.visible){
  rainLines.position.copy(cam.position)
  rainLines.material.opacity=.26*s.wet
  for(let i=0;i<900;i++){
   const k=i*6,x=((rainSeeds[i]*28+s.time*2.4)%28)-14,z=rainSeeds[i+900]*28-14,y=10-(s.time*16+rainSeeds[i+1800]*15)%15
   drops[k]=x;drops[k+1]=y;drops[k+2]=z
   drops[k+3]=x+.041;drops[k+4]=y-.24;drops[k+5]=z-.025
  }
  rainGeometry.attributes.position.needsUpdate=true
 }
 return lightLevel
}
export function render(x,z,t,heading,mirror=false){
 uniforms.driver.value.set(x,heading??0,z)
 uniforms.driving.value=+(heading!=null)
 uniforms.clock.value=t
 moving.position.set(x+32,25,z-64);moving.lookAt(x,0,z);moving.updateMatrixWorld()
 uniforms.movingLight.value.multiplyMatrices(moving.projectionMatrix,moving.matrixWorldInverse)
 scene.overrideMaterial=override;renderer.setRenderTarget(dynamic);renderer.render(scene,moving)
 renderer.setRenderTarget(null);scene.overrideMaterial=null
 if(Math.hypot(x-sx,z-sz)>28){
  sx=x;sz=z;light.position.set(x+92,72,-184+z);light.lookAt(x,0,z);light.updateMatrixWorld()
  uniforms.light.value.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse)
  scene.overrideMaterial=override;renderer.setRenderTarget(shadow);renderer.render(scene,light)
  renderer.setRenderTarget(null);scene.overrideMaterial=null
 }
 if(Math.hypot(probe.position.x-x,probe.position.z-z)>12||!uniforms.environment.value||Math.abs(uniforms.lightLevel.value-lastLight)>.13){
  lastLight=uniforms.lightLevel.value
  uniforms.environment.value=null
  uniforms.capture.value=true
  probe.position.set(x,1.42,z)
  probe.update(renderer,scene)
  uniforms.capture.value=false
  uniforms.environment.value=probeTarget.texture
 }
 if(mirror){
  rearCam.position.set(x-.34*cos(heading)-2.34*sin(heading),1.19,z-.34*sin(heading)+2.34*cos(heading))
  rearCam.rotation.set(-.058,pi-heading,0,'YXZ')
  uniforms.rearView.value=null
  renderer.setRenderTarget(rearView);renderer.render(scene,rearCam);renderer.setRenderTarget(null)
  uniforms.rearView.value=rearView.texture
 }
 // The reflected view has the eye below the road and the pitch reversed.
 // Exclude the ground from this pass to avoid sampling its own attachment.
 if(uniforms.wet.value>.018&&cam.position.y<100){
  renderer.getDrawingBufferSize(uniforms.viewport.value)
  wetCam.copy(cam)
  wetCam.position.y*=-1
  wetCam.quaternion.x*=-1
  wetCam.quaternion.z*=-1
  uniforms.mirrorPass.value=true
  uniforms.roadReflection.value=null
  rainLines.visible=false
  renderer.setRenderTarget(wetView);renderer.render(scene,wetCam);renderer.setRenderTarget(null)
  rainLines.visible=uniforms.wet.value>.08
  uniforms.roadReflection.value=wetView.texture
  uniforms.mirrorPass.value=false
 }
 if(composer)composer.render()
 else renderer.render(scene,cam)
}
