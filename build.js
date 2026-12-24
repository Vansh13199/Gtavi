import {join} from 'node:path'
import {build} from 'esbuild'
import {readFileSync as read,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
const qa=process.argv.includes('--qa')
if(qa)mkdirSync("checks",{recursive:true})
const bundle=await build({stdin:{contents:read('src/main.js','utf8')+(qa?'\nwindow.check={s,press,update,keys,pause,visit,purchase,reset,interact,roam}':''),resolveDir:join(process.cwd(),'src')},bundle:true,write:false,minify:true,legalComments:'inline',target:'es2022',define:{'import.meta.url':'location.href'}})
const resources={}
const libs='node_modules/three/examples/jsm/libs/'
const models=readdirSync('assets/models').filter(f=>f.endsWith('.glb'))
for(const file of [...models,'sport.glb','walker.glb','crowd.glb','basis_transcoder.js','basis_transcoder.wasm','draco_wasm_wrapper.js','draco_decoder.wasm','city.mp3','motor.mp3','siren.mp3','storm.mp3']){
 const path=(file.startsWith('basis')?libs+'basis/':file.startsWith('draco')?libs+'draco/gltf/':models.includes(file)?'assets/models/':'assets/')+file
 resources[file]='data:application/octet-stream;base64,'+read(path).toString('base64')
}
const images=Object.fromEntries(['sunset','asphalt','normal','palm_tree_bark','concrete_pavement','grass_ground','coast_sand_01','white_plaster_02'].map(key=>[key,'data:image/jpeg;base64,'+read('assets/'+key+'.jpg').toString('base64')]))
let html=read('src/page.html','utf8').replace('/*bundle*/',()=> 'const resources='+JSON.stringify(resources)+',textures='+JSON.stringify(images)+';/*bundle*/')
const fonts=[['barlow',600],['barlow',800],['barlow-condensed',700],['barlow-condensed',800,'italic'],['yellowtail',400]]
let css=fonts.map(([name,w,style='normal'])=>{
 const data=read('node_modules/@fontsource/'+name+'/files/'+name+'-latin-'+w+'-'+style+'.woff2').toString('base64')
 return '@font-face{font-family:'+name+';font-weight:'+w+';font-style:'+style+';src:url(data:font/woff2;base64,'+data+') format("woff2")}'
}).join('')
const licenses=['three','@fontsource/barlow','@fontsource/barlow-condensed','@fontsource/yellowtail'].map(n=>read('node_modules/'+n+'/LICENSE','utf8')).join('\n')
const extra=['motion/LICENSE.md','motion-dom/LICENSE.md','motion-utils/LICENSE.md','framer-motion/LICENSE.md','tslib/LICENSE.txt','postprocessing/LICENSE.md','recast-navigation/LICENSE','@recast-navigation/wasm/LICENSE','@recast-navigation/core/LICENSE','@recast-navigation/generators/LICENSE'].map(p=>read('node_modules/'+p,'utf8')).join('\n')
const credits=read('assets/CREDITS.txt','utf8')+'\n'+extra+'\n'+read('assets/Apache-2.0.txt','utf8')
writeFileSync(qa?'checks/test.html':'index.html',html.replace('/*styles*/',()=>css+read('src/style.css','utf8')).replace('/*bundle*/',()=>bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))+'\n<!--\n'+licenses+'\n'+credits+'\n-->')

