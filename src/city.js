import {prop} from './models.js'
import {T,scene,Batch,canvasTex,decal,glow,rnd,pick,pi,tau,sin,cos} from './render.js'
export const obstacles=[],buildings=[],parks=[],signs=[],signals=[],chunks=[]
export const WEST=-1200,NORTH=-900,SOUTH=900
export const places=[
 {x:-12,z:264,name:'Mirage Suites',type:'Home',color:0xff6c9a},
 {x:-12,z:161,name:'Coast Customs',type:'Garage',color:0x43f8cb},
 {x:-12,z:53,name:'Apex Motors',type:'Dealer',color:0xffbc52},
 {x:-12,z:-42,name:'Boardwalk',type:'Shop',color:0x72c8ff},
 {x:-12,z:-142,name:'District HQ',type:'Police',color:0x7399ff}
]
export function visibleBlocks(x,z){
 for(const {obj,cx,cz,range} of chunks)obj.visible=(cx-x)**2+(cz-z)**2<range**2
 for(const m of signs)m.visible=(m.position.x-x)**2+(m.position.z-z)**2<145**2
 for(const item of signals)item.m.visible=(item.x-x)**2+(item.z-z)**2<150**2
}
function chunk(b,x,z,range=340){
 if(!b.p.length)return
 const obj=b.mesh()
 chunks.push({obj,cx:x,cz:z,range})
}
export function phase(time){return Math.floor(time/10)%2}
export function signalLights(time){
 const step=phase(time)
 for(const v of signals)if(v.prev!==step){
  v.prev=step;v.m.position.y=step?5.94:5.16
  v.m.material.color.setHex(step?0xff2509:0x28ffac)
 }
}
const metal=0x45364b,cream=0xffead1,wall=0xe1b09f,slate=0x24314d
function solid(x,z,w,d,h,building=false){
 const o={x,z,w:w/2,d:d/2,h}
 obstacles.push(o);if(building)buildings.push(o)
}
function palm(b,x,z,H,detail=true){
 const lean=(rnd()-.52)*2.6, tilt=rnd()*1.5-.75
 const center=[x+lean,H,z+tilt]
 if(detail){
  const right=x>0
  const y=.185
  const q=right?x+.24:x-.08
  prop('agave-rosette',q,y,z-.74,H*.77,.81,79)
  prop('bird-of-paradise-plant',q,y,z+.88,H*.63,.97,91)
  if(right){
   b.box(q,.185,z,2.56,.035,4.4,0x52653a,12)
   if(Math.abs(z%4)<2)prop('banana-plant',24,-.11,z+6,z,.88,124)
   if(Math.abs(z%5)<3)prop('tree-fern',22,-.11,z-1,H,.76,120)
  }
 }
 let old=[x,0,z]
 for(let i=1;i<=6;i++){
  const t=i/6, p=[x+lean*t*t,H*t,z+tilt*t]
  b.rod(old,p,.255-.105*t,i%2?0x704449:0x85534b,9,.24-.11*t)
  old=p
 }
 if(detail)solid(x,z,.42,.42,H)
 b.rod([center[0],H-.85,center[2]],center,.29,0x382739,0,.43)
 let off=rnd()*tau
 for(let i=0;i<17;i++){
  let a=off+i*2.4, length=(2.65+rnd()*1.4)*H/10, arch=i/17*3.35-1.78
  const col=pick([0x164446,0x275048,0x324539,0x50602f,0x283841,0x30553b])
  function point(t,side=0,drop=0){
   return [center[0]+cos(a)*length*t+sin(a)*side,H+length*(arch*t*.34+1.63*t*(1-t)*.78)-drop,center[2]+sin(a)*length*t-cos(a)*side]
  }
  const n=detail?19:12
  for(let j=0;j<n;j++){
   let t=j/n,s=(j+1)/n,w=Math.pow(sin((s+t)*pi*.5),.72)*length*.154
   for(let sign of [-1,1]){
    let shift=.115
    const bend=.73+rnd()*.6
    const tip=point(t+shift*bend,sign*w*1.12,w*bend)
    const base=point(t)
    const mid=point(t+shift*bend*.4,sign*w*.68,w*bend*.36)
    b.tri(base,point(s),mid,col,10)
    b.quad(base,mid,tip,point(t+shift*bend*.66,sign*w*.95,w*bend*.83),sign==1?col:col+0x152008,10)
   }
  }
 }
}
function textPanel(str,x,y,z,w,h,a,color='#fff4c6',script=false,vertical=false){
 let tw=vertical?128:768,th=vertical?768:192
 let tex=canvasTex(tw,th,(c,W,H)=>{
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.shadowColor=color;c.shadowBlur=14
  c.font=script?'142px yellowtail':'700 '+(vertical?94:132)+'px barlow-condensed'
  for(let j=0;j<2;j++){
   if(vertical)[...str].forEach((s,i)=>c.fillText(s,W/2,H*(i+.5)/str.length))
   else c.fillText(str,W/2,H*.45,W*.94)
  }
 })
 signs.push(decal(scene,tex,x,y,z,w,h,a))
 tex.anisotropy=12
}
function hotel(b,z,i){
 const n=[5,4,7,3,5,8,4,6][i],col=[0xffbead,0x98ded9,0xffe4bf,0xe0c0f2][i%4]
 const neon=[0xff4481,0x55fffa,0xffae48,0xff72bf][i%4]
 const H=n*3.05+4.65,W=34
 const service=places.some(p=>Math.abs(p.z-z)<18)
 if(!service&&(i===1||i===2||i===3||i===6)){
  prop('apartment-block',-23.65,.17,z,pi/2,[1.12,.92+.073*i,1.1],315)
  solid(-23.65,z,18,34,22,true)
  prop('olive-tree',-12.11,.17,z+12,pi,.66,139)
  const names=['Cafe Luz','Luna','Surf Club','Pacific','Mercado','Coral','Bayside','Espresso']
  for(let j=-1;j<=1;j++){
   const signZ=z+10.8*j
   b.box(-14.64,3.79,signZ,.19,.87,9.81,0x2a2932)
   textPanel(names[(i+j+8)%8],-14.52,3.78,signZ,7.7,.79,pi/2,'#ffe5b5',true)
  }
  return
 }
 b.box(-25,(H+4)/2,z,20,H-4,W,col);solid(-25,z,20,W,H,true)
 for(let j=0;j<n;j++){
  let y=5.9+3.05*j
  b.box(-14.96,y,z,.13,1.97,W-.7,0x463953,3)
  for(let k=-15;k<17;k+=2.5){
   b.box(-14.85,y,z+k,.19,2.25,.17,cream)
   if(rnd()>.74)b.box(-14.87,y,z+k-1.16,.16,1.85,2.2,0xffbd82,13)
  }
  b.box(-14.43,y-1.25,z,1.7,.26,W+.35,cream)
  b.box(-13.57,y-1.17,z,.05,.08,W+.32,neon,4)
  b.box(-13.62,y-.44,z,.065,.065,W+.3,metal)
  b.box(-13.62,y-.83,z,.022,.73,W+.3,0x285052,3)
  for(let u=-16;u<=16;u+=2)b.box(-13.61,y-.83,z+u,.047,.84,.046,metal)
  if(j%2===0)for(let u of [-13,-2,9])prop('potted-houseplant',-14.17,y-1.13,z+u,u,.86,67)
 }
 for(let k of [-16,-6,6,16])b.box(-14,H/2,z+k,1.56,H+.7,.69,col)
 b.box(-24,H,z,22,.5,W+.9,cream)
 b.box(-24,H+.48,z,22,.2,W+.93,neon,4)
 b.box(-25,2,z,17.3,4,W,0x252139,3)
 for(let space of [-10.8,0,10.8])prop('storefront-module',-15.02,.175,z+space,pi/2,[.9,.647,.65],117)
 for(let j=-16;j<=16;j+=3){
  b.box(-13.78,2,z+j,.74,4,.42,col)
  
 }
 b.box(-13.2,4,z,4,.55,W,cream)
 b.box(-11.15,4,z,.09,.13,W,neon,4)
 const name=['Solana','Oasis','Riviera','Paradiso','Tropico','Laguna','Mirage','Paloma'][i]
 b.box(-13,5.59,z,1.4,3.2,11,metal)
 textPanel(name,-12.25,5.55,z,10,3,pi/2,'#ff89bc',true)
 const sz=z+12
 b.box(-12.6,10.2,sz,2.65,10,.7,0x36243e)
 for(let s of [-1,1])b.box(-12.6+s*1.28,10.2,sz,.105,10.04,.77,neon,4)
 b.box(-12.6,15.2,sz,2.66,.09,.76,neon,4)
 textPanel(i%2?'HOTEL':'MOTEL',-12.6,10.23,sz+.37,2.12,9.35,0,'#ff76a8',false,true)
 for(let j=0;j<3;j++)b.box(-12.6,4.92-j*.29,sz,2.64-.44*j,.14,.75,0xffcb84,4)
}
function tower(b,x,z,w,d,h){
 const orientation=x%100< -50?-pi/2:pi/2
 if(h>=24&&h<=43){
  prop('skyscraper-kit',x,.17,z,orientation,[d/25,h/40,w/29],311)
  solid(x,z,w,d,h,true)
  return
 }
 if(h>43&&Math.floor(x-z)%3!==0){
  prop('korean-apartment-tower',x,.16,z,orientation,[d/42,h/63,w/22],394)
  solid(x,z,w,d,h,true)
  return
 }
 if(h<22&&Math.floor(z+x)%3===0){
  prop('corner-shop-block',x,.16,z,orientation,[d/21,1,w/21],266)
  solid(x,z,w,d,15,true)
  return
 }
 const c=pick([0x897997,0xe0aca5,0x817496,0xf0c4b7,0x7899ab,0xb4b0be,0xffcfaa])
 const glass=pick([0x29274a,0x344162,0x46647b,0x535079])
 b.box(x,h/2,z,w,h,d,glass,14)
 solid(x,z,w,d,h,true)
 const floors=Math.floor(h/3.8)
 for(let i=1;i<=floors;i++){
   const y=h*i/floors
   b.box(x,y,z,w+.68,i==floors?.95:1.23,d+.68,c)
 }
 for(let s of [-1,1]){
  for(let j=-1;j<=1;j++){
   b.box(x+s*w/2,h/2,z+j*(d/2-.68),.8,h,1.4,c)
   b.box(x+j*(w/2-.68),h/2,z+s*d/2,1.4,h,.8,c)
  }
 }
 b.box(x,h+1,z,w*.64,2.55,d*.78,c)
 if(h>54){
  b.rod([x,h,z],[x,h+10,z],.19,metal)
  b.box(x,h+10,z,.41,.46,.41,0xff486d,4)
 }
}
function streetLamp(b,x,z,dir){
 prop('city-street-lamp',x,.18,z,dir*pi/2,.817,185)
 if(x>-12)signs.push(glow(scene,x+2.32*dir,7.48,z,1.96,1.44,0xffac61,.56))
 prop('street-gully-grate',x+.95*dir,.016,z-.6,pi/2,1,59)
 solid(x,z,.23,.23,7.5)
}
function intersection(b,x,z){
 for(let s of [-1,1]){
  for(let i=-8;i<9;i++){
   b.box(x+i,.028,z+10.71*s,.52,0,2.22,cream)
   b.box(x+10.71*s,.029,z+i,2.22,0,.52,cream)
  }
  b.box(x+4.6*s,.029,z+s*12.58,8.35,0,.25,cream)
  let side=x+s*10,sz=z-s*10
  b.rod([side,0,sz],[side,6.2,sz],.115,metal)
  b.box(x+s*6.54,6,sz,7,.13,.14,metal)
  for(let j of [3.7,7.6]){
   b.box(x+s*j,5.55,sz,.5,1.26,.45,0x221d32)
   for(let l=0;l<3;l++)b.box(x+s*j,5.94-l*.39,sz+.236*s,.25,.24,.04,0x392633,4)
   if(j===3.7){let m=new T.Mesh(new T.SphereGeometry(.154,8,6),new T.MeshBasicMaterial());m.position.set(x+s*j,5.16,sz+.244*s);scene.add(m);signals.push({m,x,z})}
  }
 }
}
function road(b,x,z,horiz){
 const line=(across,along,w,d,c,y=.016)=>horiz?b.box(x+along,y,z+across,d,0,w,c,8):b.box(x+across,y,z+along,w,0,d,c,8)
 for(let s of [-1,1]){
  line(s*.135,0,.109,75,0xffbd54)
  line(s*8.86,0,.14,75,cream)
  for(let j=-32;j<=32;j+=8)line(s*4.52,j,.14,3.65,cream)
  line(s*9.31,0,.38,81,0x493646)
 }
}
function boardwalk(b,z,i){
 b.box(12,.09,z,5,.18,100,0xffd8be,6)
 b.box(17,.08,z,5,.16,100,0xb38566,15)
 for(let j=-49;j<50;j+=2)b.box(17,.165,z+j,5,0,.04,0xad7565)
 for(let j=-48;j<50;j+=4)b.box(19.42,.57,z+j,.14,1.04,.15,cream)
 for(let y of [.5,.95])b.box(19.42,y,z,.12,.09,100,cream)
 solid(19.45,z,.15,100,1)
 for(let j=-43;j<50;j+=17){
  palm(b,11.55,z+j+rnd()*3,8+rnd()*4)
  if(j%2)palm(b,24+rnd()*3,z+j+(i===6&&j===-43?-9:6),7+rnd()*5,false)
 }
 for(let j=-32;j<50;j+=39){
  streetLamp(b,10.1,z+j,-1)
  prop('park-bench',16,.17,z+j,pi/2,1.25,100)
  prop('street-recycling-bin',15,.175,z+j+3,0,1,80)
  prop('step-through-shopping-bicycle',17.2,.17,z+j+6,0,1,86)
  prop('fire-hydrant',-10.33,.18,z+j+4,pi/2,1,79)
  solid(16,z+j,.91,2.25,1.18)
 }
 if(i%2==0){
  prop('lifeguard-tower',31,-.12,z,pi/2,1.18,212)
  solid(30,z,6,3,4.7)
 }
 for(let j=0;j<5;j++){
  let x=31+rnd()*8,sz=z+rnd()*96-48
  prop('beach-umbrella',x,-.12,sz,sz,1.31,166)
 }
}
const wheel=new T.Group(),cabins=[]
export function waterfront(time){
 const angle=time*.086
 wheel.rotation.z=angle
 for(let i=0;i<cabins.length;i++){
  let a=i*tau/cabins.length-angle
  cabins[i].position.set(79+sin(a)*15,19+cos(a)*15,79)
  cabins[i].rotation.z=.018*sin(time*.71+i)
 }
}
function pier(){
 const b=new Batch(),z=79
 b.box(65,.36,z,90,1.14,22,0xb57362)
 for(let i=20;i<110;i+=6){
  b.box(i,-.5,z,1.2,3.7,23,metal)
  b.box(i,1.83,z+10,.15,2,.15,cream)
 }
 b.box(65,2.73,z+10,90,.14,.17,cream)
 const x=79,y=19
 wheel.position.set(x,y,z);scene.add(wheel)
 const frame=new Batch()
 for(let s of [-1,1]){
  for(let j of [-1,1])b.rod([x+j*8,1,z+s*2.35],[x,y,z+s*1.41],.36,cream)
  let last,inner
  for(let i=0;i<=80;i++){
   let a=i*tau/80,p=[sin(a)*15,cos(a)*15,s*1.14],q=[sin(a)*14.37,cos(a)*14.37,s*1.14]
   if(i){
    frame.rod(last,p,.109,0xff6787,4)
    frame.rod(inner,q,.069,cream)
    frame.rod(p,inner,.037,cream)
   }
   if(i%4===0)frame.rod([0,0,0],p,.063,cream)
   last=p;inner=q
  }
 }
 frame.rod([0,0,-1.56],[0,0,1.56],1.08,0xffae43,4)
 frame.mesh(wheel,false)
 for(let i=0;i<20;i++){
  const cabin=new Batch()
  cabin.box(0,-1.27,0,1.66,.61,1.81,0xb02a52)
  cabin.box(0,-.69,0,1.59,.71,1.74,0x383b55,3)
  cabin.box(0,-.29,0,1.82,.12,1.98,0xffb663,4)
  cabins.push(cabin.mesh(scene,false))
 }
 for(let i=0;i<27;i++){
  let x=75+rnd()*230,z=rnd()*1000-500
  prop(i%3?'sailing-yacht':'speedboat',x,-.39,z,z*1.62,i%3?.76:1,380)
 }
 b.mesh()
}
export function makeCity(){
 let b=new Batch()
 b.box(-600,0,-251,1219,0,1318,0x594e61,1)
 b.box(-600,0,701,1219,0,418,0x594e61,1)
 b.box(18,-.12,0,56,0,1840,0xffce9e,11)
 b.box(-600,-.39,0,3700,0,4100,0x554d71,5)
 b.mesh(scene,false).layers.enable(2)
 for(let i=0;i<8;i++){
  const z=i*100-350
  boardwalk(b,z,i)
  chunk(b,14,z)
  for(let j=0;j<=5;j++){
   const x=-100*j
   road(b,x,z,false)
   if(j===5)break
   b.box(x-50,.076,z,81,.152,81,0xd2adab,6)
   b.box(x-50,.168,z,78,.05,78,0xdfbdb0,6)
   if(j===0){
    hotel(b,z-20,i);hotel(b,z+20,(i+3)%8)
    for(let k=-35;k<40;k+=15)palm(b,-10.75,z+k,8+rnd()*4)
    streetLamp(b,-10,z-30,1);streetLamp(b,-10,z+29,1)
   }
   for(let s of [-1,1])for(let q of [-1,1]){
    if(s==1&&!j)continue
    const high=j===2||i===1||i===2
    tower(b,x-50+s*18,z+q*18,26+rnd()*7,24+rnd()*9,7+rnd()*(high?72:21))
   }
   if(j>0){
    for(let k=-30;k<=30;k+=30)palm(b,x-11,z+k,7+rnd()*4,false)
    streetLamp(b,x-10,z,1)
    prop('olive-tree',x-12,.17,z+13,pi,1,121)
   }
   chunk(b,x-50,z,390)
  }
  chunk(b,-500,z)
 }
 for(let i=0;i<=8;i++){
  for(let j=0;j<=5;j++){
   let x=-100*j,z=100*i-400
   intersection(b,x,z)
   if(j!==5)road(b,x-50,z,true)
  }
  b.mesh()
 }
 pier()
 for(let z=NORTH;z<=SOUTH;z+=100){
  if(z<SOUTH&&(z< -400||z>=400)){
   boardwalk(b,z+50,(z+900)/100);chunk(b,13,z+50)
  }
  for(let x=0;x>=WEST;x-=100){
   if(x< -500||z< -400||z>400){
    intersection(b,x,z)
    if(x!==WEST)road(b,x-50,z,true)
   }else if(x===-500)road(b,x-50,z,true)
   if(z===SOUTH){chunk(b,x,z);continue}
   if(x< -500||z< -400||z>=400)road(b,x,z+50,false)
   if(z===400)bridge(b,x,z+50)
   else if(x!==WEST&&(x<=-500||z< -400||z>=400))district(b,x-50,z+50)
   chunk(b,x-50,z+50,375)
  }
 }
 for(let s of [-1,1])b.box(-595,.47,s*909.5,1230,.98,.5,wall)
 b.box(-1209.5,.47,0,1,1,1820,wall)
 for(let i=0;i<35;i++){
  const x=-1370-rnd()*190,z=rnd()*2500-1250,h=60+rnd()*275
  b.rod([x,-3,z],[x+36,h,z+23],150+rnd()*140,0x506048,0,8,11)
 }
 b.mesh()
 for(let p of places){
  let icon=new Batch()
  icon.box(p.x,.205,p.z,3,0,2.65,p.color,4)
  icon.box(p.x-1,2.91,p.z,.55,.91,4.4,0x211826)
  icon.mesh()
  textPanel(p.name,p.x-.705,2.91,p.z,4.25,.83,pi/2)
 }
}
function bridge(b,x,z){
 b.box(x,-.43,z,19,.85,86,0x594e61,1)
 for(let side of [-1,1]){
  b.box(x+side*10,.09,z,1.3,.18,84,cream)
  b.box(x+side*10.5,.69,z,.15,1.24,84,metal)
  solid(x+side*10.5,z,.2,84,1.25)
  for(let d of [-42,42]){
   b.box(x+side*50,.5,z+d,79,1,.36,wall)
   solid(x+side*50,z+d,79,.36,1)
  }
  if(x%300)continue
  for(let j of [-18,18]){
   let a=[x+side*10,22,z+j]
   b.box(a[0],10,z+j,1,24,1.15,cream)
   b.box(a[0],22,z+j,1,.32,1,0xff5b52,4)
   for(let d=-16;d<=16;d+=4)b.rod(a,[a[0],.8,z+j+d],.055,cream,0,.055,4)
  }
 }
}
function district(b,x,z){
 const air=x<=-850&&z>500,far=x< -750
 if(air){
  b.box(x,.04,z,80,0,80,0x665c5e,6)
  if(x===-850){
   b.box(x,.11,z,42,0,100,0x454452,1)
   for(let d of [-1,1])b.box(x+19*d,.134,z,.23,0,100,cream)
   for(let i=-40;i<=40;i+=20)b.box(x,.14,z+i,.82,0,11,cream)
  }else if(x===-950){
   prop('narrowbody-airliner',x,.05,z,pi/2,.94,360)
   solid(x,z,34,5,5)
   solid(x,z,6,29,4)
  }else{
   prop('aircraft-hangar',x,.06,z,pi/2,.92,340)
   solid(x-19,z,6,55,17,true)
   for(const side of [-1,1])solid(x,z+side*27,42,2,14)
   if(z===650)tower(b,x+32,z+28,9,10,34)
  }
  return
 }
 if(far||rnd()<.16){
  parks.push([x,z])
  b.box(x,.065,z,80,.13,80,0x618443,12)
  b.box(x,.14,z,4,0,80,wall)
  for(let k=0;k<14;k++){
   const px=x+(rnd()-.5)*68,pz=z+(rnd()-.5)*69,h=3+rnd()*9
   prop(k%3?'scots-pine':'olive-tree',px,.124,pz,px,k%3?.37+h*.036:.7+h*.038,172)
   if(k%2)prop('juniper-shrub',px+2,.124,pz+2,pz,.7,84)
   solid(px,pz,.5,.5,h)
  }
  if(far&&rnd()<.55){
   prop('adobe-house',x,.14,z,0,1.14,235)
   solid(x,z,19,9,5,true)
  }
 }else{
  b.box(x,.084,z,81,.168,81,0xd9b69d,6)
  const high=z< -500||x> -200
  for(let d of [-19,19])tower(b,x+d,z,28,42,high?24+rnd()*70:8+rnd()*18)
  streetLamp(b,x+39,z,1)
 }
}

