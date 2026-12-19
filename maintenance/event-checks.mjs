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
 [28844016,5,401,5,11], [28844015,5,401,7,8],
 [32857934,20,450,0,151],[33297749,14,450,0,44],
 [16987145,13,450,0,215],[27852612,11,450,0,243],
 [25009442,27,451,0,54],[19638010,27,451,0,50],[19515095,7,451,0,20],
 [19665911,11,401,6,56],[28844017,11,401,6,63],
 [15531539,11,401,6,62],[14783802,11,401,6,66]
]
for(const [id,source,k,key,target] of examples){
 const snapshot=JSON.parse(fs.readFileSync(path+'/'+id+'.json'))
 const g=group(k),r=g.rules.find(r=>r.key===key)
 const event=query(snapshot.nodes,new Map(),source)
 assert.equal(evaluate(g,{...r,matchRoot:true},event),null)
 assert.equal(evaluate(g,r,event),target,'event subtree '+id+' / '+source)
 if(r.position)assert((r.actionDelay??0)>=300)
 else assert.equal(r.actionDelay??g.actionDelay??0,0)
}
for(const g of wx.groups.filter(g=>g.enable)){
 for(const r of g.rules){
   assert.equal(evaluate(g,r,rootQuery),null)
   if((r.position||r.action==='clickCenter')&&!(g.key===401&&r.key===6))assert(r.matchRoot??g.matchRoot)
 }
}
const covered=JSON.parse(fs.readFileSync(path+'/27969204.json'))
const list=covered.nodes.find(n=>n.attr?.name?.endsWith('RecyclerView')&&n.attr.visibleToUser)
assert(list)
const header=group(401).rules.find(r=>r.key===6)
assert.equal(evaluate(group(401),header,query(covered.nodes,new Map(),list.id)),null)
console.log('Empty-root, event subtree, self target and covered-edit checks passed:',examples.length)

for(const [id,source,k] of [[27852606,11,450],[34987211,7,451]]){
 const s=JSON.parse(fs.readFileSync(path+'/'+id+'.json'))
 assert.equal(evaluate(group(k),group(k).rules[0],query(s.nodes,new Map(),source)),null)
}
const snap=id=>JSON.parse(fs.readFileSync(path+'/'+id+'.json')).nodes
// Prove the toolbar and the entire comment region can actually be checked from a list event.
const visibleCard=snap(28844017)
const noToolbar=structuredClone(visibleCard)
const camera=noToolbar.find(n=>n.attr?.desc==='拍照分享')
camera.attr.visibleToUser=false
assert.equal(evaluate(group(401),header,query(noToolbar,new Map(),11)),null)
const disconnected=structuredClone(visibleCard)
disconnected.find(n=>n.id===11).pid=-1
assert.equal(evaluate(group(401),header,query(disconnected,new Map(),11)),null)
const editor=structuredClone(visibleCard)
const container=editor.find(n=>n.attr?.vid==='crd')
editor.push({id:90001,pid:container.id,attr:{name:'android.widget.EditText',visibleToUser:true,childCount:0}})
assert.equal(evaluate(group(401),header,query(editor,new Map(),11)),null)
const selected=snap(32857934)
selected.find(n=>n.id===152).attr.checked=true
assert.equal(evaluate(group(450),group(450).rules[0],query(selected,new Map(),20)),null)
const unreadable=snap(32857934)
unreadable.find(n=>n.id===153).attr.text=null
assert.equal(evaluate(group(450),group(450).rules[0],query(unreadable,new Map(),20)),null)
console.log('Rejected editor overlay, disconnected list, missing title bar, checked and missing photo controls')

const closeMenu=group(401).rules.find(r=>r.key===2)
assert.equal(closeMenu.preKeys,undefined)
assert.equal(closeMenu.action,'clickNode')
function manualClose(nodes){
 const q=query(nodes)
 const cell=q(closeMenu.matches[0],false)
 if(closeMenu.excludeMatches.some(t=>q(t,false)))return null
 return cell?.id??null
}
const sponsor=snap(14783820)
assert.equal(manualClose(sponsor),12)
for(const edit of [
  nodes=>{nodes.find(n=>n.id===5).attr.text='其他标题'},
  nodes=>{nodes.find(n=>n.id===6).attr.text='其他问题'},
  nodes=>{nodes.find(n=>n.id===12).attr.clickable=false},
  nodes=>{nodes.find(n=>n.id===14).attr.text='查看详情'},
  nodes=>{nodes.find(n=>n.id===14).attr.visibleToUser=false},
  nodes=>{nodes.push({id:90002,pid:0,attr:{name:'android.widget.TextView',text:'发现新版本',visibleToUser:true}})}
]){
 const nodes=structuredClone(sponsor)
 edit(nodes)
 assert.equal(manualClose(nodes),null)
}
assert.equal(manualClose(snap(18817451)),null)
const newIds=snap(32857934)
for(const n of newIds)if(n.attr){n.attr.id=null;n.attr.vid=null}
const pick=group(450).rules[0]
assert.equal(evaluate(group(450),pick,query(newIds,new Map(),20)),151)
newIds.find(n=>n.id===152).attr.checked=true
assert.equal(evaluate(group(450),pick,query(newIds,new Map(),20)),null)
console.log('Manual ad menu, silent control, changed resource names and selection reversals checked')
