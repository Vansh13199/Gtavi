import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('checks',{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
async function test(){
try{
 const page=await b.newPage({viewport:{width:1360,height:768}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());console.log(m.text())})
 await page.goto(new URL('index.html',import.meta.url).href)
 await page.waitForSelector('body[data-ready]',{state:'attached',timeout:30000})
 const snap=async name=>page.screenshot({path:'checks/'+name+'.jpg',quality:91})
 const press=k=>page.keyboard.press(k)
 const until=(f,timeout=16000)=>page.waitForFunction(f,null,{timeout})
 await snap('start')
 if(process.argv.includes('--preview')){assert.deepEqual(errors,[]);process.exitCode=0;return}
 await press('m')
 await page.waitForSelector('#menu:visible')
 await snap('map')
 await press('Escape')
 await press('f')
 await until(()=>document.querySelector('#dial').hidden)
 await snap('foot')
 await press('f')
 await until(()=>!document.querySelector('#dial').hidden)
 await press('v')
 await page.keyboard.down('w')
 await page.keyboard.down('Shift')
 await until(()=>Number(document.querySelector('#speed').textContent)>60)
 await snap('drive')
 await until(()=>document.querySelector('#objective').textContent.includes('Deliver'))
 await page.keyboard.up('Shift')
 await until(()=>document.querySelector('#mission').textContent==='Golden Hour',30000)
 await page.keyboard.up('w')
 await page.keyboard.down('Space')
 await until(()=>Number(document.querySelector('#speed').textContent)===0)
 await page.keyboard.up('Space')
 await snap('delivery')
 assert.equal(await page.textContent('#cash'),'13,300')
 await press('r')
 await press('m')
 await page.locator('#map').click({position:{x:150,y:320}})
 await until(()=>document.querySelector('#mission').textContent==='City GPS')
 await page.setViewportSize({width:390,height:844})
 await snap('mobile')
 assert.deepEqual(errors,[])
 console.log('Drive, map, on foot, delivery, brake, GPS and mobile viewport passed')
}finally{await b.close()}
}
await test()

