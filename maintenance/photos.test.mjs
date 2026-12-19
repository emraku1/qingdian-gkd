import assert from 'node:assert/strict'
import test from 'node:test'
import {addPhotoRules,adaptWeibo} from './photos.mjs'
import {query} from './query.mjs'
const sub={apps:['com.tencent.mm','com.tencent.mobileqq','com.sina.weibo'].map(id=>({id,groups:[]})),categories:[]}
addPhotoRules(sub,'[text="立即更新"]','[text="确认支付"]')
adaptWeibo(sub,'[text="立即更新"]','[text="确认支付"]')
const [wx,qq,wb]=sub.apps
const node=(id,name,text,attr={},pid=0)=>({id,pid,attr:{text,desc:null,name:'android.widget.'+name,visibleToUser:true,clickable:true,left:50,top:30,width:100,height:60,childCount:0,checked:false,checkable:false,...attr}})
function target(app,key,nodes){
 const q=query([node(0,'FrameLayout',null,{childCount:nodes.length},-1),...nodes])
 const r=app.groups.find(x=>x.key===key).rules[0]
 if(r.excludeMatches.some(t=>q(t,false)))return null
 if(r.anyMatches)return r.anyMatches.map(t=>q(t,false)).find(Boolean)?.id??null
 let last
 for(const m of r.matches){last=q(m,false);if(!last)return null}
 return last.id
}
test('Weibo bottom ad label and skip, never the promotion or an unlabelled skip',()=>{
 const ad=node(1,'TextView','广告',{left:64,top:2976,width:58,height:33})
 const skip=node(2,'TextView','跳过',{left:1150,top:2920,width:232,height:128,clickable:false})
 const promo=node(3,'Button','点击进入活动',{left:64,top:2384,width:1312,height:317})
 assert.equal(target(wb,460,[ad,promo,skip]),2)
 assert.equal(target(wb,460,[ad,promo]),null)
 assert.equal(target(wb,460,[promo,skip]),null)
 assert.equal(target(wb,460,[ad,promo,skip,node(4,'Button','立即更新')]),null)
 assert.equal(target(wb,460,[ad,node(2,'TextView','跳过',{top:120,left:950})]),null)
})
test('WeChat new checkbox layout, honor selected state and never click send',()=>{
 for(const checked of [true,false]){
 const image=node(1,'RelativeLayout',null,{childCount:2})
 const checkbox=node(2,'CheckBox',null,{checked,checkable:true,clickable:false},1)
 assert.equal(target(wx,450,[image,checkbox,node(3,'TextView','原图',{},1),node(4,'Button','发送')]),checked?null:1)
 }
})
test('original photos exclude video, zero length and network confirmation',()=>{
 for(const app of [wx,qq]){
  const photo=node(1,app===wx?'Button':'TextView','查看原图 (5MB)',{desc:'查看原图'})
  assert.equal(target(app,451,[photo]),1)
  assert.equal(target(app,451,[photo,node(2,'TextView','流量提醒'),node(3,'Button','继续')]),null)
  for(const text of ['查看原图 0K','查看原视频 3M','查看详情','发送','原图一段时间后会过期']){
   assert.equal(target(app,451,[{...photo,attr:{...photo.attr,text}}]),null)
  }
 }
})
test('WeChat explicit original option without a label sibling and text-only gallery button',()=>{
 const button=node(1,'ImageButton',null,{desc:'未选中,原图,复选框'})
 assert.equal(target(wx,450,[button]),1)
 button.attr.desc='已选中,原图,复选框'
 assert.equal(target(wx,450,[button]),null)
 assert.equal(target(wx,451,[node(1,'Button','查看原图')]),1)
 assert.equal(target(wx,451,[node(1,'Button','查看原视频')]),null)
})
