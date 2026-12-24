import {clamp,sin,cos} from './render.js'
let ctx,out,engine,street,alarm,rain,city
export let muted=false
// The game uses only recorded samples. Crossfade the loop seams before playback.
function loop(buffer,a,b){
 const n=Math.floor((b-a)*ctx.sampleRate),start=Math.floor(a*ctx.sampleRate)
 const overlap=Math.floor(.14*ctx.sampleRate),len=n-overlap
 const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
 source.buffer=ctx.createBuffer(1,len,ctx.sampleRate)
 const pcm=buffer.getChannelData(0),dst=source.buffer.getChannelData(0)
 for(let i=0;i<len;i++){
  const k=Math.min(1,i/overlap)
  dst[i]=pcm[start+i]*k+(i<overlap?pcm[start+i+len]*(1-k):0)
 }
 source.loop=true;source.connect(gain);gain.connect(pan);pan.connect(out)
 gain.gain.value=0;source.start()
 return {gain:gain.gain,rate:source.playbackRate,pan:pan.pan}
}
export function audioStart(){
 if(ctx){if(ctx.state==='suspended')ctx.resume();return}
 if(!window.AudioContext)return
 ctx=new AudioContext()
 out=ctx.createGain();out.connect(ctx.destination);out.gain.value=muted?0:.64
 Promise.all(['motor','siren','city','storm'].map(async k=>ctx.decodeAudioData(await (await fetch(resources[k+'.mp3'])).arrayBuffer()))).then(([m,s,c,r])=>{
  city=c
  engine=loop(m,.33,3.6);alarm=loop(s,.04,5.88);street=loop(c,4.2,13.5);rain=loop(r,.12,5.8)
 })
}
export function toggle(){muted=!muted;audioStart();if(ctx)out.gain.setTargetAtTime(muted?0:.64,ctx.currentTime,.03)}
export function effects(s,gas,slip,distance){
 if(!engine)return
 const v=Math.abs(s.car?.speed||0),gear=Math.min(5,Math.floor(v/10.73))
 const rev=.67+Math.min(1.24,v/(7+gear*3))+.52*(v/10.73-gear)+(gas?.17:0)
 const set=(param,value)=>param.setTargetAtTime(value,ctx.currentTime,.085)
 set(engine.rate,rev)
 set(engine.gain,!s.paused&&s.car?(gas?1.34:.72):0)
 set(street.gain,s.paused?0:s.car?.46+v*.016:1.15)
 set(rain.gain,s.paused?0:(s.wet||0)*.75)
 set(alarm.gain,!s.paused&&s.heat?.18*clamp(1-distance/121,0,1):0)
 const nearest=s.cops?.find(o=>o.root.visible)
 if(nearest)set(alarm.pan,clamp(((nearest.x-s.p.x)*cos(s.heading)+(nearest.z-s.p.z)*sin(s.heading))/24,-1,1))
}
export function cue(what){
 if(!city||!['hit','door'].includes(what))return
 let src=ctx.createBufferSource();src.buffer=city;src.playbackRate.value=what==='hit'?.7:1
 src.connect(out);src.start(ctx.currentTime,22.79,1.19)
}
