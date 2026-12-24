import {T,Batch,scene,pi,tau,cos,sin,clamp,mix,decal,blob,glow} from './render.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const rubber=0x0d0e14,graphite=0x22242a,black=0x0c0d13,glass=0x0a111a,alloy=0xadaeaf
const matrix=new T.Matrix4(), rotation=new T.Euler()
// Build the coachwork from parametric panels. Shared normals within a panel
// keep the paint continuous while adjacent panels can have distinct creases.
class Panels {
 p=[];c=[];ix=[]
 vertex(x,y,z,color,type){
  this.p.push(x,y,z)
  this.c.push((color>>16)/255,((color>>8)&255)/255,(color&255)/255,type)
 }
 surface(m,n,fn,color,type=2){
  const first=this.p.length/3
  for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
   this.vertex(...fn(i/m,j/n),color,type)
   let a=first+j*(m+1)+i
   if(i<m&&j<n)this.ix.push(a,a+1,a+m+1,a+1,a+m+2,a+m+1)
  }
 }
 box(x,y,z,w,h,d,r,col,k=0,rx=0,ry=0,rz=0){
  const shape=new RoundedBoxGeometry(w,h,d,2,r)
  matrix.makeRotationFromEuler(rotation.set(rx,ry,rz))
  matrix.setPosition(x,y,z)
  shape.applyMatrix4(matrix)
  const p=shape.getAttribute('position')
  const dedup=new Map()
  for(let i=0;i<p.count;i++){
   let a=p.getX(i),b=p.getY(i),c=p.getZ(i)
   let id=Math.round(a*100000)+','+Math.round(b*100000)+','+Math.round(c*100000)
   if(!dedup.has(id)){
    dedup.set(id,this.p.length/3);this.vertex(a,b,c,col,k)
   }
   this.ix.push(dedup.get(id))
  }
  shape.dispose()
 }
 tube(fn,r,col,k=0,m=32,n=8){
  const up=new T.Vector3(0,0,1)
  this.surface(m,n,(u,v)=>{
   const p=new T.Vector3(...fn(u))
   const dir=new T.Vector3(...fn(Math.min(1,u+.0001))).sub(new T.Vector3(...fn(Math.max(0,u-.0001)))).normalize()
   const x=dir.clone().cross(Math.abs(dir.z)>.98?new T.Vector3(1,0,0):up).normalize()
   const y=x.clone().cross(dir)
   return p.addScaledVector(x,r*cos(v*tau)).addScaledVector(y,r*sin(v*tau)).toArray()
  },col,k)
 }
 mesh(parent){
  const mesh=new Batch().mesh(parent,false),g=mesh.geometry
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
  g.setAttribute('tint',new T.Float32BufferAttribute(this.c,4))
  g.setIndex(this.ix)
  g.deleteAttribute('normal')
  g.computeVertexNormals()
  return mesh
 }
}
const bell=x=>Math.exp(-x*x)
function wheel(parent,s,z){
 const w=new Panels(),r=.392
 function lathe(start,end,ra,rb,col,k=0){
  w.surface(52,1,(u,v)=>[s*mix(start,end,v),cos(u*tau)*mix(ra,rb,v),sin(u*tau)*mix(ra,rb,v)],col,k)
 }
 lathe(-.297,-.04,r,r,rubber)
 for(let i=1;i<=4;i++)lathe(-.034-.06*i,-.022-.06*i,r+.002,r+.002,black)
 lathe(-.04,0,r,r-.035,rubber)
 lathe(0,.004,r-.035,.294,rubber)
 lathe(.005,-.02,.297,.275,alloy,7)
 lathe(-.02,-.16,.275,.275,graphite)
 lathe(-.1,-.1,.243,0,0x727279)
 lathe(.01,.016,.07,.054,alloy,7);lathe(.016,.016,.054,0,graphite)
 for(let i=0;i<10;i++){
  const a=tau*i/10
  for(let d of [-1,1]){
   w.surface(1,3,(u,v)=>{
    let angle=a+.078*v*d+.11*(u-.5)
    return [s*(.008-.049*v+.016*sin(pi*v)),cos(angle)*(.058+v*.224),sin(angle)*(.058+v*.224)]
   },alloy,7)
  }
 }
 const m=w.mesh(parent)
 m.position.set(s*1.05,.39,z)
 m.rotation.order='YXZ'
 return m
}
export function coupe(color,plate,logo){
 const root=new T.Group(),body=new T.Group()
 root.add(body);scene.add(root)
 const b=new Panels(),wheels=[],lights=[]
 const half=z=>.978+.108*bell((z-1.43)/.78)+.086*bell((z+1.42)/.65)-.063*Math.pow(z/2.4,8)
 const belt=z=>.88+.075*bell((z+1.4)/.73)+.155*bell((z-1.43)/.83)-.146*Math.pow(Math.max(0,-z/2.36),5)
 const arch=z=>.393+Math.sqrt(Math.max(0,.438**2-Math.min(Math.abs(z-1.43),Math.abs(z+1.42))**2))
 const roof=(x,z)=>1.381-.087*x*x-.066*Math.pow(z-.035,2)
 const cabin=(u,v)=>{
  let x=2*u-1,z=mix(-.54,.642,v)+.086*x*x*(1-2*v)
  return [x*(.71+.028*sin(pi*v)),roof(x,z),z]
 }
 b.surface(30,18,cabin,color)
 for(let back of [false,true]){
  const window=(u,v)=>{
   const x=u*2-1,edge=cabin(u,back?1:0),z=back?1.668-.148*x*x:-1.48+.198*x*x
   return [x*mix(.708,.866,v),mix(edge[1]-.009,(back?.99:.86)-.035*x*x,v)+.042*sin(pi*v),mix(edge[2],z,v)]
  }
  b.surface(30,16,window,glass,3)
  for(let v of [0,1])b.tube(u=>window(u,v),.011,black)
  if(back){
   for(let i=1;i<=12;i++)b.tube(u=>window(.025+u*.95,i/13),.00135,0x242027,0,24,4)
   b.box(0,1.332,.706,.55,.026,.039,.011,0x7a0612,4)
  }
 }
 for(let s of [-1,1]){
  // Door skins, haunches and rolled lips around both wheel openings.
  const flank=(z,v)=>{
   const a=arch(z),h=belt(z),y=mix(a,h,v)
   return [s*(half(z)+.019*sin(pi*v)-.036*(1-v)**2),y,z]
  }
  for(let [lo,hi] of [[-2.25,-1.858],[-1.858,-.982],[-.982,.992],[.992,1.868],[1.868,2.25]]){
   b.surface(46,9,(u,v)=>flank(mix(lo,hi,u),v),color)
   if(hi-lo!==0&&Math.abs(hi-lo-.876)>.001){
    b.surface(24,6,(u,v)=>{
     let z=mix(lo,hi,u)
     return [s*(half(z)-.036-.044*v),.393-.19*v,z]
    },color)
   }
  }
  for(let z of [-1.42,1.43]){
   wheels.push(wheel(root,s,z))
   b.surface(66,6,(u,v)=>{
    const a=u*pi,r=.426+.048*v,t=z+r*cos(a)
    return [s*(half(t)+.014*sin(v*pi)-.021*v),.39+r*sin(a),t]
   },color)
   b.surface(60,1,(u,v)=>{
    let t=z+.425*cos(u*pi)
    return [s*(half(t)-v*.37),.39+.425*sin(pi*u),t]
   },rubber,0)
  }
  // Rounded shoulder and deck.
  b.surface(100,14,(u,v)=>{
   let z=mix(-2.25,2.25,u)
   let peak=.071*bell((z-1.45)/.75)+.06*bell((z+1.42)/.77)
   let y=belt(z)+.055*sin(v*pi*.65)-peak*v*v
   return [s*half(z)*(1-.23*v*v),y,z]
  },color)
  for(let [lo,hi] of [[-2.25,-1.07],[1.25,2.25]]){
   b.surface(28,12,(u,v)=>{
    let z=mix(lo,hi,u)
    let peak=.071*bell((z-1.45)/.75)+.06*bell((z+1.42)/.77)
    return [s*half(z)*.77*(1-v),belt(z)+.049-peak+.013*sin(v*pi/2),z]
   },color)
  }
  // Side glass and the sweeping rear pillars.
  let side=(u,v)=>{
   let width=mix(.721,.912,v)+.024*sin(pi*u)
   let z=mix(mix(-.454,-1.282,v),mix(.556,1.283,v),u)
   let y=mix(roof(1,z),belt(z)+.016,v)
   return [s*width,y,z]
  }
  b.surface(28,10,side,glass,3)
  b.tube(t=>side(t,0),.028,color,2)
  b.tube(t=>side(t,1),.019,black)
  b.tube(t=>side(0,t),.039,color,2)
  b.tube(t=>side(.693,t),.032,black)
  b.surface(20,10,(u,v)=>[s*(.699+.258*v+.043*sin(pi*v)),mix(1.272-u*.021,1.003,v)+.015*sin(pi*v),mix(.528,.59+u*.951,v)+.025*u],color)
  b.tube(t=>side(1,t),.035,color,2)
  b.box(s*.954,.2,0,.099,.109,2.08,.039,graphite)
  b.box(s*.975,.235,0,.091,.052,2.012,.021,color,2)
  b.box(s*1.006,.827,.548,.031,.041,.218,.015,black)
  b.tube(v=>[s*(.887+v*.21),.962+.105*v,-.838+.08*v],.032,black)
  b.box(s*1.124,1.066,-.792,.251,.111,.168,.052,color,2,0,s*.18)
  b.box(s*1.12,1.061,-.707,.203,.078,.023,.011,alloy,7,0,s*.18)
  b.tube(t=>flank(.795-.056*sin(t*pi),t),.0045,black)
 }
 b.box(0,.535,-2.175,1.908,.522,.336,.135,color,2)
 b.box(0,.349,-2.332,1.364,.232,.071,.035,black)
 b.box(0,.196,-2.234,1.967,.073,.307,.035,graphite)
 // Rear bumper, inset lamp panel, lip, exhaust and finned diffuser.
 b.box(0,.57,2.111,1.951,.822,.474,.145,color,2)
 b.box(0,.759,2.313,1.886,.294,.129,.062,black,3)
 b.box(0,.761,2.365,1.745,.193,.038,.018,black)
 b.box(0,.843,2.395,1.705,.017,.018,.008,0xff1422,4)
 b.box(0,.847,2.404,1.702,.006,.005,.002,0xff8d72,4)
 b.box(0,.476,2.325,.741,.266,.092,.045,0x250d14)
 b.box(0,.469,2.373,.56,.228,.033,.016,black)
 decal(body,plate,0,.47,2.392,.502,.199)
 decal(body,logo,0,.756,2.405,.388,.102)
 b.box(0,.257,2.25,1.969,.245,.329,.102,graphite)
 b.box(0,.215,2.383,1.152,.173,.114,.044,black)
 for(let i=-3;i<=3;i++)b.box(i*.146,.172,2.357,.024,.144,.241,.011,graphite)
 for(let s of [-1,1]){
  b.box(s*.694,.648,-2.332,.467,.098,.037,.018,0xffedc5,4,0,-s*.13)
  b.box(s*.715,.404,2.336,.318,.028,.045,.013,0xb5050d,4)
  for(let i=0;i<3;i++){
   let x=(.523+.123*i)*s
   b.box(x,.758,2.388,.081,.151,.022,.011,0x9a0719,4,0,0,-.272*s)
   b.box(x,.753,2.4,.041,.14,.014,.007,0xff1322,4,0,0,-.272*s)
   b.box(x,.753,2.408,.012,.124,.006,.003,0xffab7d,4,0,0,-.272*s)
  }
  lights.push(glow(body,s*.657,.786,2.43,1.12,.57,0xff1c0b))
  for(let d of [-1,1]){
   const x=s*(.73+d*.087)
   b.surface(36,1,(u,v)=>[x+.081*cos(u*tau),.256+.081*sin(u*tau),2.375+v*.087],alloy,7)
   b.surface(36,1,(u,v)=>[x+(.081-v*.012)*cos(u*tau),.256+(.081-v*.012)*sin(u*tau),2.462],alloy,7)
   b.surface(36,1,(u,v)=>[x+.069*v*cos(u*tau),.256+.069*v*sin(u*tau),2.453],black,0)
  }
 }
 b.surface(56,14,(u,v)=>{
  let x=u*2-1
  return [x*.963,1.025+.026*cos(v*tau)+.022*x*x+.026*sin(v*tau),2.233+.118*sin(v*tau)-.163*x*x]
 },graphite,7)
 b.box(0,1.,2.201,1.55,.082,.165,.041,color,2)
 b.mesh(body)
 blob(root,4.17,7.56).position.set(-.43,.046,.36);blob(root,3.87,6.95)
 const boost=glow(body,0,.222,2.62,3.75,1.27,0x32daff)
 boost.visible=false
 return {root,body,wheels,lights,boost,flash:[],kind:'sport',x:0,z:0,a:0,speed:0}
}
