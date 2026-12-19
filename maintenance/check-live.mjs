import fs from 'node:fs'
import {isDeepStrictEqual as same} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
const repo='emraku1/qingdian-gkd'
const main='https://cdn.jsdelivr.net/gh/'+repo
const files=['gkd.json','gkd.version.json']
const get=async url=>{const res=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!res.ok)throw Error('HTTP '+res.status);return res.json()}
const expected=files.map(p=>JSON.parse(fs.readFileSync('../'+p)))
async function verify(base){
 try{
  const data=await Promise.all(files.map(p=>get(base+'/'+p)))
  if(data.every((x,i)=>same(x,expected[i])))return true
  console.log(base,'waiting for v'+expected[0].version,'received',data.map(x=>x.version))
 }catch(e){console.log(base,e.message)}
 return false
}
async function refresh(){
 for(const p of files) {
  const result=await Promise.allSettled(['','@main'].map(branch=>get('https://purge.jsdelivr.net/gh/'+repo+branch+'/'+p)))
  if(result.some(r=>r.status==='rejected'))console.log('Could not purge all endpoints for',p)
 }
}
if(process.env.RELEASE==='true'||!(await verify(main)))await refresh()
for(const seconds of [0,30,90,210,120]){
 await wait(seconds*1000)
 if(seconds===210)await refresh()
 if(await verify(main)){console.log('CDN matches source v'+expected[0].version);process.exit(0)}
}
throw Error('CDN not synchronized. Preserve Git history and investigate before the next release.')
