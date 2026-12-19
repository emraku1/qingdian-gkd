import test from 'node:test'
import assert from 'node:assert/strict'
import {review,restrict} from './policy.mjs'
const source=groups=>({apps:[{id:'org.example.reader',name:'Reader',groups}],globalGroups:[]})
const base={key:7,name:'局部广告-阅读页',activityIds:'.MainActivity',
 rules:[{matches:'[vid="ad_close"]',snapshotUrls:['https://i.gkd.li/i/12345678']}]}
test('only scoped ad control with a snapshot is automatic',()=>{
 const {issues,accepted}=review(source([]),source([base]),{apps:[]})
 assert.equal(issues.length,0);assert.deepEqual(accepted[0].ids,['12345678'])
 const copy=structuredClone(base);restrict(copy)
 assert.equal(copy.rules[0].action,'clickNode')
 assert.match(copy.rules[0].matches[0],/visibleToUser=true/)
})
test('overlap, removal, navigation, payment and feedback stop the release',()=>{
 assert.equal(review(source([base]),source([]),source([])).issues.length,1)
 assert.equal(review(source([]),source([base]),source([base])).issues.length,1)
 for(const altered of [{activityIds:'.PayActivity'},{name:'全屏广告-更新弹窗'},{rules:[{...base.rules[0],action:'back'}]},{rules:[{...base.rules[0],matches:'[text="不感兴趣"]'}]},{rules:[{...base.rules[0],matches:'[text="取消"]'}]}]){
  const output=review(source([]),source([{...base,...altered}]),{apps:[]})
  assert.equal(output.issues.length,1);assert.equal(output.accepted.length,0)
 }
})
test('ordinary update prompts are never imported',()=>{
 const r=review(source([]),source([{...base,name:'更新提示'}]),{apps:[]})
 assert.deepEqual([r.issues.length,r.accepted.length],[0,0])
})
