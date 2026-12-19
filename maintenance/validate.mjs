import {query} from './query.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {Selector,createDefaultSelectorTypeModel,JsNodeAdapter} from '@gkd-kit/selector'
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const s=read('build/gkd.json'),listed=read('build/mapping.json')
const unique=(l,id)=>{let a=l.map(v=>v[id]).filter(t=>t!=null);assert.equal(a.length,new Set(a).size,JSON.stringify(a.slice(0,15)))}
assert.equal(s.id,621946838);assert.equal(s.checkUpdateUrl,undefined);assert.deepEqual(read('build/gkd.version.json'),{id:s.id,version:s.version})
unique(s.apps,'id');unique(s.globalGroups,'key');unique(s.categories,'key')
const canon=new Map(),model=createDefaultSelectorTypeModel()
let groups=0,active=0,total=0,dupes=[]
for(const app of [...s.apps,{id:'ALL',groups:s.globalGroups}]){
 unique(app.groups,'key')
 const seen=new Map()
 for(const g of app.groups){
  groups++;if(g.enable)active++
  unique(g.rules,'key')
  assert(g.rules.length&&typeof g.enable==='boolean')
  if(app.id!=='ALL')assert(s.categories.some(c=>g.name.startsWith(c.name)),app.name+' '+g.name)
  const keys=g.rules.map(r=>r.key)
  for(const o of [g,...g.rules]){
   for(const k of [o.actionCdKey,o.actionMaximumKey,...o.preKeys??[]])if(k!=null)assert(keys.includes(k),app.id+' '+g.key+' missing '+k)
   for(const f of ['matches','anyMatches','excludeMatches','excludeAllMatches','activityIds','excludeActivityIds','preKeys','scopeKeys'])if(o[f]!=null)assert(Array.isArray(o[f]))
  }
  for(const r of g.rules){
   total++;assert(r.matches?.length||r.anyMatches?.length)
   assert(r.excludeMatches?.some(t=>t.includes('发现新版')))
   assert(!/^更新提示/.test(g.name))
   assert(!/暂不升级，继续付款|放弃升级，直接付款|屏蔽作者|屏蔽账号|确定屏蔽|封鎖|立即更新|更新此应用|跳过更新|暂不更新|确认支付/.test(JSON.stringify([r.matches,r.anyMatches])),app.id+' '+g.key)
   for(const f of ['matches','anyMatches','excludeMatches','excludeAllMatches'])for(const t of r[f]??[])if(!canon.has(t)){
    try{canon.set(t,Selector.parse(t).value.validateType(model).value)}catch(e){throw Error(t+' '+e.message)}
   }
   if(!r.preKeys){
    const signature=JSON.stringify([(r.activityIds??g.activityIds??[]).slice().sort(),(r.matches??[]).map(t=>String(canon.get(t))),(r.anyMatches??[]).map(t=>String(canon.get(t))).sort()])
    if(seen.has(signature))dupes.push([app.id,seen.get(signature),g.key,r.key,signature.slice(-94)])
    seen.set(signature,[g.key,r.key])
   }
  }
 }
}
assert.equal(dupes.length,0,'duplicate triggers '+JSON.stringify(dupes.slice(0,3)))
const info={apps:s.apps.length,groups,active,total,selectors:canon.size,dupes}
console.log(JSON.stringify(info).slice(0,1200))
fs.writeFileSync('build/validation.json',JSON.stringify(info))
assert.equal(listed.length,new Set(listed.map(x=>[x.src,x.id,x.key].join('|'))).size)
assert(listed.every(x=>x.reason||x.group!=null))
assert.equal(s.apps.filter(a=>a.groups.filter(g=>g.name.startsWith('开屏广告')).length>1).length,0)
assert(s.globalGroups.filter(g=>g.enable).length===1&&s.globalGroups[0].disableIfAppGroupMatch==='开屏广告')
for(const [title,r] of Object.entries({'立即更新':true,'发现新版本':true,'应用升级提示':true,'更新至9集':false,'上次更新 10-31':false})){
 const a=new (class extends JsNodeAdapter{getName(n){return 'android.widget.TextView'} getAttr(n,k){return n[k]??null}getParent(){return null}getChildCount(){return 0}getChild(){return null}getNodeKey(){return 0}})()
 const guard=s.globalGroups[0].rules[0].excludeMatches.find(t=>t.startsWith('[visibleToUser=true][text~="(?is)(更新'))
 assert.equal(!!a.match({text:title,visibleToUser:true},canon.get(guard)),r,title)
}
if(!process.argv[2])process.exit()
const {stats,log}={stats:{},log:[]}
const dir=process.argv[2]
const refs=read('inputs/cases.json')
for(const [sid,expected] of Object.entries(refs)){
 const snap=read(dir+'/'+sid+'.json'),id=snap.appId,activity=snap.activityId??''
 const applies=l=>l?.some(x=>activity.startsWith(x.startsWith('.')?id+x:x))
 const groups=s.apps.find(a=>a.id===id)?.groups??[]
 const applicable=s.globalGroups.filter(g=>{
  let block=g.apps?.find(a=>a.id===id)
  if(block?.enable===false||applies(block?.excludeActivityIds))return false
  return !groups.some(h=>h.name.startsWith(g.disableIfAppGroupMatch)&&!h.ignoreGlobalGroupMatch)
 })
 const ask=query(snap.nodes,canon),hits=[]
 for(const g of [...groups,...applicable])for(const r of g.rules){
  if(!g.enable&&!expected.optional)continue
  if(!expected.step&&r.preKeys)continue
  const inc=r.activityIds??g.activityIds
  if(inc?.length&&!applies(inc)||applies(r.excludeActivityIds??g.excludeActivityIds))continue
  const q=x=>ask(x, process.env.MODEL_FAST==="1"&&(r.fastQuery??g.fastQuery??false))
  let t
  if(r.anyMatches){for(const x of r.anyMatches){t=q(x);if(t)break}if(!t)continue}
  if(r.matches){for(const x of r.matches){t=q(x);if(!t)break}if(!t)continue}
  if(r.excludeMatches?.some(q)||r.excludeAllMatches?.some(q))continue
  hits.push([g.key,r.key??'-',t.id,g.enable])
 }
 const on=hits.filter(x=>x[3])
 let state=expected.targets.length?(hits.some(h=>expected.targets.includes(h[2]))?'ok':'miss'):(on.length?'unexpected':'quiet')
 if(on.length>1)state='overlap'
 stats[state]=(stats[state]??0)+1
 log.push({sid,id,expected,state,hits})
}
fs.writeFileSync(process.env.MODEL_FAST==='1'?'build/fast.json':'build/replay.json',JSON.stringify(log))
console.log(stats)
for(const t of log.filter(t=>!['ok','quiet'].includes(t.state)))console.log(t.sid,t.id,t.expected.targets,JSON.stringify(t.hits))

assert(!stats.unexpected&&!stats.overlap&&!stats.miss,'Review unexpected matches, overlaps or misses before release')
