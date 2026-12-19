import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {isDeepStrictEqual as same} from 'node:util'
import assert from 'node:assert/strict'
import JSON5 from 'json5'
import {review,restrict,simple} from './policy.mjs'

const config={
 ai:{repo:'AIsouler/GKD_subscription',branch:'main',file:'AIsouler_gkd.json5',id:666,offset:10100},
 ao:{repo:'aoguai/subscription',branch:'custom',file:'aoguai_gkd.json5',id:86,offset:20100}
}
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const put=(file,data,spaces=0)=>fs.writeFileSync(file,JSON.stringify(data,null,spaces)+'\n')
const run=(cmd,args)=>execFileSync(cmd,args,{maxBuffer:16e6,encoding:'utf8',timeout:90000})
const node=(...args)=>execFileSync(process.execPath,args,{stdio:'inherit'})
const output=(key,value)=>{if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,key+'='+value+'\n')}
const report=text=>{console.log(text);if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,text+'\n\n')}
const lock=read('sources.json'),current=read('../gkd.json')
const stage=process.env.SNAPSHOT_DIR||'scratch/snap'
assert.equal(current.id,621946838)
assert.deepEqual(read('../gkd.version.json'),{id:current.id,version:current.version})
fs.mkdirSync('build',{recursive:true})
// The pinned v4 commit contains only public rules. All test snapshots stay on the disposable runner.
put('inputs/v4.json',JSON.parse(run('git',['show','7af5a5ab959a835d3c54cf519485397ab44e9a35:gkd.json'])))
const held=[],eligible=[]
for(const [src,c] of Object.entries(config)){
 const pin=lock[src]
 const load=sha=>{
  assert.match(sha,/^[0-9a-f]{40}$/)
  const data=JSON5.parse(run('curl',['-fsSL','--proto','=https','--proto-redir','=https','--retry','2','--max-time','25','https://raw.githubusercontent.com/'+c.repo+'/'+sha+'/dist/'+c.file]))
  assert.equal(data.id,c.id);assert(Number.isSafeInteger(data.version)&&data.version>=pin.version)
  return data
 }
 const base=load(pin.revision)
 assert.equal(base.version,pin.version)
 const head=run('git',['ls-remote','https://github.com/'+c.repo+'.git','refs/heads/'+c.branch]).split(/\s/)[0]
 const latest=head===pin.revision?base:load(head)
 const {issues,accepted}=review(base,latest,current)
 report(src+' v'+base.version+' → v'+latest.version+'，简单变更'+accepted.length+'项，待复核'+issues.length+'项。')
 if(issues.length)held.push(...issues.map(i=>({...i,src})))
 if(accepted.length){
  eligible.push(...accepted.map(i=>({...i,src})))
  lock[src]={...pin,revision:head,version:latest.version}
 }
 // Apply the exact pinned source only after all ad deltas are classified.
 put('inputs/'+src+'.json',accepted.length?latest:base)
}
function conflict(problems){
 const brief=problems.map(x=>[x.src,x.app,x.key,x.why].join(' / ').replace(/[^a-zA-Z0-9. /_\u4e00-\u9fff、-]/g,'').slice(0,160))
 put('build/conflicts.json',brief,2)
 report('发现复杂变化，保留已发布版本，交给Codex复核。\n\n'+brief.slice(0,60).map(t=>'- '+t).join('\n'))
 output('conflict','true')
 process.exit(0)
}
if(held.length)conflict(held)
if(new Set(eligible.map(x=>x.app)).size!==eligible.length)conflict(eligible.map(i=>({...i,why:'同一应用有多个变化'})))
node('merge.mjs',String(current.version+1))
const next=read('build/gkd.json')
for(const [src,c] of Object.entries(config)){
 const committed=read('inputs/'+src+'.json')
 for(const a of committed.apps)for(const g of a.groups){
  if(!simple({app:a.id,name:a.name,group:g}))continue
  const rule=next.apps.find(x=>x.id===a.id)?.groups.find(x=>x.key===c.offset+g.key)
  if(!rule)continue
  if((lock[src].automatic??[]).includes(a.id+'#'+g.key)||eligible.some(e=>e.src===src&&e.app===a.id&&e.key===g.key))
   restrict(rule)
 }
}
for(const e of eligible){
 const found=next.apps.find(a=>a.id===e.app)?.groups.find(g=>g.key===config[e.src].offset+e.key)
 if(found?.rules?.[0]?.action!=='clickNode')conflict([{...e,why:'改动与已有选择器冲突'}])
 lock[e.src].automatic=[...new Set([...(read('sources.json')[e.src].automatic??[]),...(lock[e.src].automatic??[]),e.app+'#'+e.key])]
}
put('build/gkd.json',next)
const changed=!same({...next,version:current.version},current)
node('validate.mjs')
node('compat.mjs')
if(changed||process.env.FULL_TEST==='true'){
 node('fetch-cases.mjs',stage)
 node('validate.mjs',stage)
 node('event-checks.mjs',stage)
 execFileSync(process.execPath,['validate.mjs',stage],{env:{...process.env,MODEL_FAST:'1'},stdio:'inherit'})
 if(eligible.length){
  const {testUpdates}=await import('./new-samples.mjs')
  const issues=await testUpdates(eligible,next,config,stage)
  if(issues.length)conflict(issues)
 }
}
if(changed){
 fs.copyFileSync('build/gkd.json','../gkd.json')
 fs.copyFileSync('build/gkd.version.json','../gkd.version.json')
 put('sources.json',lock,2)
 output('changed','true')
 report('已通过构建与两种回放检查，候选版本v'+next.version+'。')
}else {put('build/gkd.json',current);put('build/gkd.version.json',{id:current.id,version:current.version});report('订阅无变化，保留v'+current.version+'。')}
const month=new Date().toISOString().slice(0,7)
const file='last-check.json'
if(changed||!fs.existsSync(file)||read(file).month!==month){
 put(file,{month,version:changed?next.version:current.version,upstream:{ai:lock.ai.version,ao:lock.ao.version},checks:read('build/validation.json')},2)
}
