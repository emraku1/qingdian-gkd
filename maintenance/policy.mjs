import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'

const list = v => v == null ? [] : [].concat(v)
const isAd = g => /^(开屏|全屏|分段|局部)广告/.test(g.name) || g.name.includes('广告')
const index = src => new Map([...src.apps, {id:'global',groups:src.globalGroups}].flatMap(a =>
  a.groups.filter(isAd).map(g=>[a.id+'#'+g.key, {app:a.id,name:a.name,group:g}])))
const technical = o => {
 if(Array.isArray(o)) return o.map(technical)
 if(o && typeof o==='object') return Object.fromEntries(Object.entries(o)
    .filter(([key])=>!['exampleUrls','desc'].includes(key)).map(([key,v])=>[key,technical(v)]))
 return o
}
// New automatic actions must be single explicit close controls scoped to an activity.
// Everything else requires review. A remote file must never be able to inject code or new actions.
export function simple(item) {
 const {app,name,group:g}=item
 if(!/^[a-zA-Z][.\w]+$/.test(app)||app==='global'||!Number.isSafeInteger(g.key)||g.key<0||g.key>999) return false
 if(!/^(全屏|局部)广告/.test(g.name)||/银行|支付|权限|安装|更新|升级|授权|钱包|理财|登录|隐私|确认|备份|通知|设置|系统|安全|转账|反馈/.test(name+g.name)) return false
 const keys=(o,allowed)=>Object.keys(o).every(k=>allowed.includes(k))
 const common=['key','name','fastQuery','activityIds','snapshotUrls','exampleUrls']
 if(!keys(g,[...common,'desc','rules','enable','matchRoot','actionCd','actionMaximum','matchTime'])) return false
 if(list(g.rules).length!==1)return false
 const r=list(g.rules)[0]
 if(!r||typeof r!=='object'||!keys(r,[...common,'matches','action']))return false
 if(r.action && r.action!=='clickNode')return false
 const activities=list(r.activityIds??g.activityIds)
 if(!activities.length||!activities.every(v=>/^[.\w$]+Activity\w*$/.test(v)&&!/pay|permission|update|upgrade|login|settings|account|install/i.test(v)))return false
 const matches=list(r.matches)
 if(matches.length!==1||typeof matches[0]!=='string')return false
 const id=matches[0].match(/^(?:ImageView|ImageButton|View|Button)?\[(?:vid|id)="([.\w:/]+)"\](?:\[(?:visibleToUser|clickable)=true\])*$/)?.[1]
 if(!id || (id.includes(':')&&!id.startsWith(app+':id/')))return false
 return /^(?:(?:iv|btn|img|tv)_?)?(?:ad_?close|close_?ad)(?:_?(?:iv|button|btn|icon))?$/i.test(id.split('/').pop())
}
export function review(old,latest,existing) {
 const before=index(old),after=index(latest),issues=[],accepted=[]
 // Discard upstream metadata and non-ad changes at the boundary.
 const candidate=structuredClone(old)
 for(const k of new Set([...before.keys(),...after.keys()])){
  const a=before.get(k),b=after.get(k)
  if(same(technical(a),technical(b))) continue
  const scope=a??b
  const held=why=>issues.push({app:scope.app,key:scope.group.key,why})
  if(!b){held('删除或改名');continue}
  if(!simple(b)||a&&!simple(a)){held('复杂动作、页面或选择器变更');continue}
  if(a&&(!same(a.group.name,b.group.name)||!same(a.group.activityIds,b.group.activityIds)||!same(list(a.group.rules)[0].activityIds,list(b.group.rules)[0].activityIds))){held('页面或用途变化');continue}
  if(!a&&existing.apps.some(x=>x.id===b.app)){held('同一应用已有专组');continue}
  const samples=list(list(b.group.rules)[0].snapshotUrls??b.group.snapshotUrls)
  if(!samples.length||!samples.every(v=>/^https:\/\/i\.gkd\.li\/(i|import)\/[0-9]+$/.test(v))){held('缺少公开样本');continue}
  let app=candidate.apps.find(x=>x.id===b.app)
  if(!app){app={id:b.app,name:b.name,groups:[]};candidate.apps.push(app)}
  if(!a&&app.groups.some(g=>g.key===b.group.key||isAd(g))){held('上游组编号或场景重叠');continue}
  const entry=structuredClone(b.group)
  if(a)app.groups[app.groups.findIndex(g=>g.key===entry.key)]=entry
  else app.groups.push(entry)
  accepted.push({app:b.app,key:entry.key,ids:samples.map(u=>u.split('/').pop())})
 }
 return {candidate,issues,accepted}
}
export function restrict(g) {
 const r=list(g.rules)[0]
 if(!r||!r.matches)throw Error('new automatic action lost in merge')
 const t=list(r.matches)[0]
 r.matches=[t+'[visibleToUser=true][clickable=true][width>0&&height>0&&width<360&&height<320][top>=0&&left>=0]']
 r.action='clickNode'
 g.matchRoot=true;g.actionMaximum=1;g.actionCd=5000
}
