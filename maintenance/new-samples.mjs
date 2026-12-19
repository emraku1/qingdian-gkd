import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {query} from './query.mjs'
export async function testUpdates(eligible,next,config,stage){
 const issues=[]
 const refs=Object.fromEntries(eligible.flatMap(e=>e.ids.map(id=>[id,true])))
 fs.writeFileSync('build/new-cases.json',JSON.stringify(refs))
 execFileSync(process.execPath,['fetch-cases.mjs',stage,'build/new-cases.json'],{stdio:'inherit'})
 for(const e of eligible){
  const app=next.apps.find(x=>x.id===e.app)
  const g=app.groups.find(x=>x.key===config[e.src].offset+e.key)
  const r=g.rules[0]
  for(const id of e.ids){
   const s=JSON.parse(fs.readFileSync(stage+'/'+id+'.json'))
   const target=nodes=>{
    const q=query(nodes)
    if(r.excludeMatches.some(t=>q(t,false)))return null
    return q(r.matches[0],r.fastQuery??g.fastQuery??false)
   }
   const scope=r.activityIds??g.activityIds
   const ok=s.appId===app.id&&scope.some(x=>s.activityId?.startsWith(x.startsWith('.')?s.appId+x:x))
   const bait={id:999999,pid:0,attr:{visibleToUser:true,name:'android.widget.TextView',text:'发现新版本'}}
   if(!ok||!target(s.nodes)||target([...s.nodes,bait])){
    issues.push({...e,why:'新快照未命中或更新提示未受保护'});break
   }
  }
 }
 return issues
}
