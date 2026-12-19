import test from 'node:test'
import assert from 'node:assert/strict'
import {verifyFeed,url,refreshLegacy} from './check-live.mjs'
const current={id:621946838,version:9,apps:[{id:'com.tencent.mm'}]}
test('retry an older edge and a mismatched same-version body on the exact Raw URL',async()=>{
 const urls=[],delays=[]
 const responses=[{...current,version:8},{...current,apps:[]},current]
 await verifyFeed(current,async u=>{urls.push(u);return responses.shift()},async t=>delays.push(t))
 assert.equal(url,'https://raw.githubusercontent.com/emraku1/qingdian-gkd/main/gkd.json')
 assert.deepEqual(urls,[url,url,url])
 assert.deepEqual(delays,[20000,60000])
})
test('a stale response or blocked request cannot count as success',async()=>{
 await assert.rejects(verifyFeed(current,async()=>({...current,version:8}),async()=>{}),/verification failed/)
 await assert.rejects(verifyFeed(current,async()=>{throw Error('HTTP 403')},async()=>{}),/HTTP 403/)
 await assert.rejects(verifyFeed({...current,checkUpdateUrl:'gkd.version.json'},async()=>current))
})
test('legacy purge is isolated from primary verification',async()=>{
 const seen=[]
 await refreshLegacy(async u=>{seen.push(u);throw Error('throttled')})
 assert.equal(new Set(seen).size,4)
 assert(seen.every(u=>u.startsWith('https://purge.jsdelivr.net/gh/')))
})
