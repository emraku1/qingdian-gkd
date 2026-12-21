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
 [16987144,25,450,0,25], [32857934,148,450,1,151],
 [32857934,20,450,1,151],[33297749,14,450,2,44],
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
console.log('Manual ad menu, clipped controls and changed subtitle checked')

// Keep old gallery and both new activities distinct. Verify native index lookups
// independently from the event subtree and normal window traversal.
const photos=group(450)
const original=photos.rules.find(r=>r.key===0)
assert.equal(photos.actionMaximum,1)
for(const [id,key,source,target] of [[32857934,1,20,151],[33297749,2,14,44]]){
 const sample=JSON.parse(fs.readFileSync(path+'/'+id+'.json'))
 const rules=photos.rules.filter(r=>(r.activityIds??photos.activityIds).includes(sample.activityId.slice(wx.id.length)))
 assert.deepEqual(rules.map(r=>r.key),[key])
 const r=rules[0]
 assert.equal(r.actionMaximumKey,original.key)
 assert.equal(r.actionCdKey,original.key)
 assert.equal(r.action,'clickNode')
 assert(!r.position)
 const test=(edit,expect,start=source,indexOnly=false)=>{
  const nodes=structuredClone(sample.nodes)
  const attr=k=>nodes.find(n=>n.id===k).attr
  edit(attr(target),attr(target+1),attr(target+2),nodes)
  const q=query(nodes,new Map(),indexOnly?0:start,indexOnly)
  assert.equal(evaluate(photos,r,q),expect,id+' '+String(edit).slice(0,100))
 }
 test(()=>{},target)
 // No text or text search, but the verified three-ID cell and state survive.
 test((c,b,l)=>{l.text=null},target,source,true)
 test((c,b,l,nodes)=>{l.text=null;for(const n of nodes){n.idQf=false;n.textQf=false}},target,target)
 test((c,b,l,nodes)=>{l.text='';nodes[target].idQf=false},target,source,true)
 test((c,b,l,nodes)=>{nodes[target+1].idQf=false;l.text=null},target,source,true)
 test((c,b,l,nodes)=>{for(const n of nodes)n.idQf=false},target,source,true)
 test((c,b,l,nodes)=>{for(const n of nodes){n.idQf=false;n.textQf=false}},null,source,true)
 for(const edit of [
  (c,b,l)=>{l.text=null;b.checked=true},
  (c,b,l)=>{l.text=null;b.checkable=false},
  (c,b,l)=>{l.text=null;b.checked=null},
  (c,b,l)=>{l.text=null;b.vid=null},
  (c,b,l,nodes)=>{l.text=null;c.vid=null;nodes[target-2].attr.vid=null},
  (c,b,l,nodes)=>{l.text=null;l.vid=null;nodes[target+3].attr.vid=null},
  (c,b,l)=>{l.text=null;b.visibleToUser=false},
  (c,b,l)=>{l.text=null;c.clickable=false},
  (c,b,l,nodes)=>{l.text=null;c.vid=key===1?'vh3':'vbn';nodes[target-1].attr.childCount=2},
  (c,b,l)=>{c.desc='发送(1)'},
  (c,b,l)=>{c.text='发送'},
  (c,b,l)=>{l.text='选择'},
  (c,b,l)=>{l.text='发送'},
  (c,b,l)=>{b.checked=true},
  (c,b,l)=>{c.visibleToUser=false},
  (c,b,l,nodes)=>{for(const n of nodes)n.attr={name:null,visibleToUser:false,childCount:0}},
  (c,b,l,nodes)=>{nodes.push({id:5000,pid:0,attr:{name:'android.widget.TextView',text:'立即更新',visibleToUser:true}})}
 ])test(edit,null)
 // A native ID hit alone cannot establish the identity or the check state.
 const partial=(c,b,l,nodes)=>{
  for(const n of nodes){n.idQf=n.id===target+1;n.textQf=false}
  b.name=null
  c.name=null
  l.name=null
  c.vid=null
  l.vid=null
  l.text=null
  l.visibleToUser=false
 }
 test(partial,target,source,true)
 test((c,b,l,nodes)=>{partial(c,b,l,nodes);l.text='原图';l.visibleToUser=true;nodes[target+3].attr.vid=null},target,source,true)
 for(const edit of [
  (c,b,l,nodes)=>{nodes[target-2].attr.vid=null},
  (c,b,l,nodes)=>{nodes[target+3].attr.vid=null},
  (c,b,l,nodes)=>{nodes[target-1].attr.index=0},
  (c,b,l)=>{l.text='发送'},
  (c,b,l)=>{b.checked=true},
  (c,b,l)=>{b.checked=null},
  (c,b,l)=>{b.checkable=false},
  (c,b,l)=>{b.visibleToUser=false},
  (c,b,l)=>{b.vid=null},
  (c,b,l)=>{c.clickable=false}
 ])test((...args)=>{partial(...args);edit(...args)},null,source,true)
 const changeIds=(c,b,l,nodes)=>{for(const n of nodes){n.attr.vid=null;n.attr.id=null;n.textQf=false;n.idQf=false}}
 test(changeIds,target,target)
 test(changeIds,target,source)
 test((c,b,l,nodes)=>{changeIds(c,b,l,nodes);b.checked=true},null)
 test((c,b,l,nodes)=>{changeIds(c,b,l,nodes);c.name='android.widget.LinearLayout';b.name='android.widget.CompoundButton'},target,target)
}
console.log('WeChat picker and preview: separate scopes, IDs, unavailable text, state and vetoes checked')

// AIsouler's inline exclusion 18135054 is a real voice menu. It must
// trigger the menu rule alone, never the adjacent-message shortcut.
const voice=group(452)
const inline=voice.rules.find(r=>r.key===1)
function voiceTargets(nodes){
 const q=query(nodes)
 return voice.rules.flatMap(r=>{
  const target=evaluate(voice,r,q,q)
  return target==null?[]:[[r.key,target]]
 })
}
for(const [id,target] of [[18135054,27],[25002786,35],[19774491,27]]){
 const menu=snap(id)
 assert.deepEqual(voiceTargets(menu),[[0,target]])
 menu.find(n=>n.attr.text==='听筒播放').attr.text='扬声器播放'
 assert.deepEqual(voiceTargets(menu),[[0,target]])
 menu.find(n=>n.attr.text==='扬声器播放').attr.text='复制'
 assert.deepEqual(voiceTargets(menu),[])
}
for(const [id,source,target] of [[14538322,38,111],[18135057,112,118],[24989479,123,129]]){
 const nodes=snap(id)
 assert.deepEqual(voiceTargets(nodes),[[1,target]])
 assert.equal(evaluate(voice,inline,query(nodes,new Map(),source)),target)
 const attr=i=>nodes.find(n=>n.id===i).attr
 attr(target).visibleToUser=false
 assert.deepEqual(voiceTargets(nodes),[])
 attr(target).visibleToUser=true
 attr(target-3).desc='语音2秒已播放'
 assert.deepEqual(voiceTargets(nodes),[])
 // Missing metadata is allowed only for a labelled inline control.
 attr(target-3).desc=null
 attr(target-2).text=null
 assert.deepEqual(voiceTargets(nodes),id===24989479?[]:[[1,target]])
}
for(const edit of [
 nodes=>{nodes[119].attr.text='发送'},
 nodes=>{nodes[115].attr.desc=null;nodes[115].attr.text='转文字'},
 nodes=>{nodes[116].attr.text='123456'},
 nodes=>{nodes[118].attr.clickable=false},
 nodes=>{nodes.push({id:9001,pid:0,attr:{name:'android.widget.TextView',visibleToUser:true,text:'立即更新'}})},
 nodes=>{nodes.push({id:9002,pid:0,attr:{name:'android.widget.TextView',visibleToUser:true,text:'确认支付'}})}
]){
 const nodes=snap(18135057)
 edit(nodes)
 assert.deepEqual(voiceTargets(nodes),[])
}
const unknownIcon=snap(24989479)
unknownIcon[129].attr.vid='other'
assert.deepEqual(voiceTargets(unknownIcon),[])
console.log('WeChat voice: unread shortcut, long-press menu, unrelated labels, hidden or played messages and vetoes checked')

// Regression: the chat event contains no readable messages, but WeChat can
// return the shortcut via the independent window text index.
const chat=snap(18135057)
chat[115].attr.desc=null
chat[116].attr.text=null
for(const n of chat){n.attr.vid=null;n.attr.id=null}
function fromIndex(nodes){
 return evaluate(voice,inline,query(nodes,new Map(),0,true))
}
assert.equal(fromIndex(chat),118)
chat[119].textQf=false
assert.equal(fromIndex(chat),null)
assert.equal(evaluate(voice,inline,query(chat,new Map(),112)),118)
chat[119].textQf=true
for(const edit of [
 n=>{n[119].attr.text=null},
 n=>{n[119].attr.visibleToUser=false},
 n=>{n[117].attr.name='android.widget.TextView'},
 n=>{n[115].attr.text='转文字'},
 n=>{n[115].attr.desc='语音3秒已播放'},
 n=>{n[118].attr.desc='发送'},
 n=>{n[115].attr.clickable=false}
]){
 const copy=structuredClone(chat)
 edit(copy)
 assert.deepEqual(voiceTargets(copy),[])
}
const standalone=chat.filter(n=>n.id!==119)
Object.assign(standalone[118].attr,{childCount:0,name:'android.widget.Button',text:'转文字'})
standalone[118].textQf=true
assert.equal(fromIndex(standalone),118)
standalone[118].attr.name='android.widget.EditText'
assert.equal(fromIndex(standalone),null)
console.log('Inline conversion: empty window, missing duration, alternate label layouts and wrong targets checked')
