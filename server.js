import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const url=new URL('index.html',import.meta.url)
createServer(async (req,res)=>{
 if(!['/','/index.html'].includes(req.url.split('?')[0])){
  res.writeHead(req.url==='/favicon.ico'?204:404).end()
  return
 }
 try{
  const body=await readFile(url)
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'})
  res.end(body)
 }catch{res.writeHead(500).end('Run npm run build to generate index.html.')}
}).listen(5173,'127.0.0.1',()=>console.log('Sunset Heat running at http://127.0.0.1:5173/'))
