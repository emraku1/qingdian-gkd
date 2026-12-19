import assert from 'node:assert/strict'
import fs from 'node:fs'
import {query} from './query.mjs'

const path=process.argv[2]
const sub=JSON.parse(fs.readFileSync('build/gkd.json','utf8'))
const wx=sub.apps.find(a=>a.id==='com.tencent.mm')
const group=k=>wx.groups.find(g=>g.key===k)
const empty=[{id:0,pid:-1,attr:{name:null,text:null,desc:null,visibleToUser:false,width:0,height:0,childCount:0}}]
const rootQuery=query(empty)
function evaluate(g,r,eventQuery){
 const lookup=(r.matchRoot??g.matchRoot)?rootQuery:eventQuery
 const q=t=>lookup(t,r.fastQuery??g.fastQuery)
 let result=null
 if(r.anyMatches){
   for(const t of r.anyMatches){result=q(t);if(result)break}
   if(!result)return null
 }
 for(const t of r.matches??[]){result=q(t);if(!result)return null}
 return r.excludeMatches.some(q)?null:result?.id??null
}
// Public snapshots only. Source IDs are subtree roots, not screen positions.
const examples=[
 [19633571,11,401,0,45], [19644924,11,401,0,42],
 [16796725,21,403,0,61], [17113565,21,403,20,63],
 [16796663,21,403,0,360], [16987144,24,450,0,25],
 [16987144,25,450,0,25], [32857934,148,450,0,151],
 [28844016,5,401,5,11], [28844015,5,401,7,8]
]
for(const [id,source,k,key,target] of examples){
 const snapshot=JSON.parse(fs.readFileSync(path+'/'+id+'.json'))
 const g=group(k),r=g.rules.find(r=>r.key===key)
 const event=query(snapshot.nodes,new Map(),source)
 assert.equal(evaluate(g,{...r,matchRoot:true},event),null)
 assert.equal(evaluate(g,r,event),target,'event subtree '+id+' / '+source)
 assert.equal(r.actionDelay??g.actionDelay??0,0)
}
for(const g of wx.groups.filter(g=>g.enable)){
 for(const r of g.rules){
   assert.equal(evaluate(g,r,rootQuery),null)
   if(r.position||r.action==='clickCenter')assert(r.matchRoot??g.matchRoot)
 }
}
const covered=JSON.parse(fs.readFileSync(path+'/27969204.json'))
const list=covered.nodes.find(n=>n.attr?.name?.endsWith('RecyclerView')&&n.attr.visibleToUser)
assert(list)
const header=group(401).rules.find(r=>r.key===6)
assert.equal(evaluate(group(401),header,query(covered.nodes,new Map(),list.id)),null)
console.log('Empty-root, event subtree, self target and covered-edit checks passed:',examples.length)
