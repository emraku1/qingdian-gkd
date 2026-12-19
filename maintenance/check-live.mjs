import fs from 'node:fs'
import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
import {pathToFileURL} from 'node:url'

const repo='emraku1/qingdian-gkd'
export const url='https://raw.githubusercontent.com/'+repo+'/main/gkd.json'
const get=async address=>{
  const reply=await fetch(address,{redirect:'error',signal:AbortSignal.timeout(35000)})
  if(!reply.ok)throw Error('HTTP '+reply.status)
  return reply.json()
}
export async function verifyFeed(expected,request=get,sleep=wait) {
  assert.equal(expected.id,621946838)
  assert(Number.isSafeInteger(expected.version))
  assert.equal(expected.updateUrl,undefined)
  assert.equal(expected.checkUpdateUrl,undefined)
  // Fetch exactly what the phone requests. A cache-busting query would test a different URL.
  let last
  for(const seconds of [0,20,60,120,140,100]){
    if(seconds)await sleep(seconds*1000)
    try{
      const live=await request(url)
      if(same(live,expected))return
      last=live?.id===expected.id&&live?.version===expected.version
        ?'same version, different rules':'stale or incorrect subscription'
    }catch(error){last=error.message}
    console.log('Waiting for the phone URL:',last)
  }
  throw Error('Raw subscription verification failed: '+last)
}
export async function refreshLegacy(request=get){
  // The historical mirrors are independent cache keys. They cannot determine Raw readiness.
  for(const branch of ['','@main']){
    for(const file of ['gkd.json','gkd.version.json']){
      const key=repo+branch+'/'+file
      try{
        const result=await request('https://purge.jsdelivr.net/gh/'+key)
        const details=result.paths?.['/gh/'+key]
        if(details?.throttled)console.warn('Legacy CDN refresh throttled:',key,details.throttlingReset)
        else if(result.status!=='finished')console.warn('Legacy CDN refresh pending:',key)
      }catch(e){console.warn('Legacy mirror unavailable:',key,e.message)}
    }
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(fs.realpathSync(process.argv[1])).href){
  const expected=JSON.parse(fs.readFileSync(new URL('../gkd.json',import.meta.url),'utf8'))
  await verifyFeed(expected)
  const message='Raw verified: '+expected.id+' v'+expected.version+' (full subscription)'
  console.log(message)
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,message+'\n')
  if(process.env.RELEASE==='true')await refreshLegacy()
}
