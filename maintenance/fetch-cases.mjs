import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import fs from 'node:fs'
import {unzipSync,strFromU8} from 'fflate'
const dir=process.argv[2]
if(!dir)throw Error('Supply a dedicated temporary directory')
fs.mkdirSync(dir,{recursive:true})
const cases=Object.keys(JSON.parse(fs.readFileSync(process.argv[3]??'inputs/cases.json','utf8')))
const curl=promisify(execFile)
const failed=[]
async function worker(){
 while(cases.length){
  const id=cases.pop()
  if(!/^\d+$/.test(id))throw Error(id)
  const dest=dir+'/'+id+'.json'
  if(fs.existsSync(dest))continue
  try{
   const {stdout}=await curl('curl',['-fsSL','--proto','=https','--proto-redir','=https','--retry','2','--max-time','35','https://github.com/user-attachments/files/'+id+'/file.zip'],{encoding:'buffer',maxBuffer:8e6})
   const entries=unzipSync(stdout,{filter:f=>/^(snapshot|[0-9]+)\.json$/.test(f.name)&&f.originalSize<5e6})
   const {nodes,appId,activityId}=JSON.parse(strFromU8(Object.values(entries)[0]))
   if(!Array.isArray(nodes)||!nodes.length)throw Error('empty snapshot')
   fs.writeFileSync(dest,JSON.stringify({appId,activityId,nodes}))
  }catch{failed.push(id)}
 }
}
await Promise.all(Array.from({length:5},worker))
if(failed.length)throw Error('Incomplete snapshots: '+failed.join(','))

