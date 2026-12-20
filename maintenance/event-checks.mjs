import assert from 'node:assert/strict'
import fs from 'node:fs'
import {query} from './query.mjs'

const path=process.argv[2]
const sub=JSON.parse(fs.readFileSync('build/gkd.json','utf8'))
const wx=sub.apps.find(a=>a.id==='com.tencent.mm')
const group=k=>wx.groups.find(g=>g.key===k)
const empty=[{id:0,pid:-1,attr:{name:null,text:null,desc:null,visibleToUser:false,width:0,height:0,childCount:0}}]
const rootQuery=query(empty)
function evaluate(g,r,eventQuery,windowQuery=rootQuery){
 const lookup=(r.matchRoot??g.matchRoot)?windowQuery:eventQuery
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
 [16796725,21,403,0,61], [17113565,21,403,20,63],
 [16796663,21,403,0,360], [16987144,24,450,0,25],
 [16987144,25,450,0,25], [32857934,148,450,0,151],
 [32857934,20,450,0,151],[33297749,14,450,0,44],
 [16987145,13,450,0,215],[27852612,11,450,0,243],
 [25009442,27,451,0,54],[19638010,27,451,0,50],[19515095,7,451,0,20],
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
   if((r.position||r.action==='clickCenter'))assert(r.matchRoot??g.matchRoot)
 }
}
console.log('Empty-root and event subtree checks passed:',examples.length)
for(const [id,source,k] of [[27852606,11,450],[34987211,7,451]]){
 const s=JSON.parse(fs.readFileSync(path+'/'+id+'.json'))
 assert.equal(evaluate(group(k),group(k).rules[0],query(s.nodes,new Map(),source)),null)
}
const snap=id=>JSON.parse(fs.readFileSync(path+'/'+id+'.json')).nodes
const moments=group(401)
assert(!group(402))
for(const r of moments.rules){
 assert.equal(r.action,'clickNode')
 assert(!r.position&&!r.preKeys)
 assert.equal(r.actionDelay??moments.actionDelay,0)
}
function panel(nodes){
 const q=query(nodes)
 return moments.rules.map(r=>evaluate(moments,r,q,q)).filter(x=>x!=null)
}
for(const id of [19633571,19644924,19665911,28844017,15531539,14783802,27969204,14647940,18817451])assert.deepEqual(panel(snap(id)),[])
for(const [id,target] of [[14783820,12],[14783534,7],[28844015,8],[28844016,11]]){
 const nodes=snap(id)
 const button=nodes.find(n=>n.id===target)
 assert.deepEqual(panel(nodes),[target])
 const height=button.attr.height
 for(const h of [1,3,8]){
  button.attr.height=h
  assert.deepEqual(panel(nodes),[target])
 }
 button.attr.height=0
 assert.deepEqual(panel(nodes),[])
 button.attr.height=height
 assert.deepEqual(panel(nodes),[target])
}
// A full sheet may be visible for a single event. The next root can be blank.
const reason=snap(14783534)
const direct=moments.rules.find(r=>r.key===7)
assert.equal(evaluate(moments,direct,query(reason,new Map(),4)),7)
assert.equal(evaluate(moments,direct,rootQuery),null)
reason.find(n=>n.id===6).attr.text=null
assert.deepEqual(panel(reason),[7])
reason.find(n=>n.id===5).attr.text='其他原因'
assert.deepEqual(panel(reason),[])
const selected=snap(32857934)
selected.find(n=>n.id===152).attr.checked=true
assert.equal(evaluate(group(450),group(450).rules[0],query(selected,new Map(),20)),null)
const unreadable=snap(32857934)
unreadable.find(n=>n.id===153).attr.text=null
assert.equal(evaluate(group(450),group(450).rules[0],query(unreadable,new Map(),20)),null)
console.log('Manual-only menus, animation, changed subtitle, checked and missing photo controls passed')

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

const wrapped=snap(32857934)
const picker=wrapped.find(n=>n.id===9)
picker.attr.vid=null
picker.attr.childCount=4
wrapped.push({id:999,pid:9,attr:{name:'android.widget.FrameLayout',childCount:0}})
assert.equal(evaluate(group(450),pick,query(wrapped,new Map(),20)),151)
// Model an empty child list with an independent native text index. The
// selector must query the label and still verify the actual check state.
const indexed=group(450).rules.find(r=>r.key===1)
assert.equal(indexed.actionMaximumKey,pick.key)
assert.equal(indexed.actionCdKey,pick.key)
function nativeTarget(nodes){
 const ask=query(nodes)
 const index=(t,fast)=>rootQuery(t,fast)??(fast&&indexed.anyMatches.includes(t)?ask(t,fast):null)
 return evaluate(group(450),indexed,rootQuery,index)
}
for(const [id,target] of [[32857934,151],[33297749,44]]){
 const nodes=snap(id)
 assert.equal(nativeTarget(nodes),target)
 const label=nodes.find(n=>n.id===target+2)
 const check=nodes.find(n=>n.id===target+1)
 label.textQf=false
 assert.equal(nativeTarget(nodes),target)
 check.attr.checked=true
 assert.equal(nativeTarget(nodes),null)
 check.attr.checked=false
 check.idQf=false
 assert.equal(nativeTarget(nodes),null)
 label.textQf=true
 assert.equal(nativeTarget(nodes),target)
 check.idQf=true
 for(const text of [null,'选择','发送']){
  label.attr.text=text
  assert.equal(nativeTarget(nodes),null)
 }
 label.attr.text='原图'
 check.attr.checked=true
 assert.equal(nativeTarget(nodes),null)
}
console.log('Extra picker children and independent ID and text lookup checked')
