import {addWechatVoice} from './voice.mjs'
import {useWechatEventSources,addWechatPanelQueries,manualMoments} from './wechat.mjs'
import {articleMenus} from './articles.mjs'
import {addPhotoRules,adaptWeibo} from './photos.mjs'
import {adapt} from './adapt.mjs'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {Selector,createDefaultSelectorTypeModel} from '@gkd-kit/selector'
const load=name=>JSON.parse(readFileSync('inputs/'+name+'.json','utf8'))
const lists=['ai','ao'].map(load), s=load('v4'), pairs=load('pairs'),omit=load('omit')
const version=Number(process.argv[2])
if(!Number.isInteger(version)||version<5) throw Error('Supply the next version number')
mkdirSync('build',{recursive:true})
const put=(f,obj)=>writeFileSync('build/'+f,JSON.stringify(obj)+'\n')
const arr=x=>x==null?[]:[x].flat()
const uniq=a=>[...new Set(a)]
const ad=g=>/^(开屏|全屏|局部|分段)广告/.test(g.name)
const snapshots=o=>arr(o.snapshotUrls).map(x=>x.split('/').pop())
const clean=o=>{
 for(const f of ['activityIds','excludeActivityIds','matches','anyMatches','excludeMatches','excludeAllMatches','preKeys','scopeKeys'])if(o[f]!=null)o[f]=arr(o[f])
 for(const f of ['snapshotUrls','excludeSnapshotUrls','exampleUrls'])delete o[f]
 return o
}
const model=createDefaultSelectorTypeModel(),cache=new Map()
const canon=x=>{
 if(!cache.has(x)){
  try{cache.set(x,Selector.parse(x).value.validateType(model).value.toString())}
  catch(e){throw Error(x+' '+e.message)}
 }
 return cache.get(x)
}
const update='[visibleToUser=true][text~="(?is)(更新|升级|update|upgrade|正在更新|检查新版本|立即检查更新|稍后安装|.*(新版本|升级至新版|发现新版|版本更新|版本升级|版本下载|升级安装|版本内测|更新版本|更新提示|升级提示|升级提醒|检测到更新|立即升级|立即更新|立即安装|一键更新|马上更新|下载更新|安装更新|更新包|软件更新|应用更新|更新应用|快来更新|忽略此版本|跳过此版本|暂不升级|立即升級|發現新版|升級提醒|版本升級|点击安装|免流量更新|现在更新|现在升级|暂不更新|稍后更新|检测到新版|更新到最新|更新提醒|立即下载并更新|安装新版本|update available|new version|update now|upgrade now|app update).*)"||desc~="(?is)(更新|升级|update|upgrade|正在更新|检查新版本|立即检查更新|稍后安装|.*(新版本|升级至新版|发现新版|版本更新|版本升级|版本下载|升级安装|版本内测|更新版本|更新提示|升级提示|升级提醒|检测到更新|立即升级|立即更新|立即安装|一键更新|马上更新|下载更新|安装更新|更新包|软件更新|应用更新|更新应用|快来更新|忽略此版本|跳过此版本|暂不升级|立即升級|發現新版|升級提醒|版本升級|点击安装|免流量更新|现在更新|现在升级|暂不更新|稍后更新|检测到新版|更新到最新|更新提醒|立即下载并更新|安装新版本|update available|new version|update now|upgrade now|app update).*)"||vid~="(?is).*((update|upgrade)_(dialog|btn|title|content|popup|close|window|confirm)|btn_(update|upgrade)|version_dialog|ll_un_download_state).*"]'
const protect='[visibleToUser=true][text="支付密码"||text="确认支付"||text="确认转账"||text="立即支付"||text="同意并继续"||text="输入验证码"||text="放弃升级，直接付款"||text="暂不升级，继续付款"||text="允许访问"||text="确认登录"]'
const guard=[update,protect]
const hardSafety=/银行|钱包|支付宝|云闪付|金融|信用卡|支付|证券|理财|登录|密码|免密|转账|授权|隐私|权限|付款|软件商店|应用商店|系统服务|手机管家|云服务|支付|备份|安装|升级|通知栏|安全中心|收银台|征信/
const feedback=/不感兴趣|屏蔽|不喜欢|不想看|不看此|反馈|与我无关|不再显示|不再提醒|不想看到|投诉|举报|重复出现|不相关|不喜歡|减少推荐|不再推荐|dislike|not interested|确认|确定/
const cg=s.globalGroups[0]
const extraCats=['开屏广告','局部广告','全屏广告','分段广告','广告反馈','敏感场景','兼容广告','小程序广告反馈']
for(const [i,name] of extraCats.entries())if(name!=="分段广告")s.categories.push({key:i+20,name,enable:null})
s.id=621946838;s.version=version;s.name='轻点·只关广告';s.author='轻点 · 基于 AIsouler / aoguai';delete s.checkUpdateUrl // One CDN object is authoritative for both version and rules.
const core=new Map(s.apps.map(a=>[a.id,structuredClone(a)]))
const apps=new Map(s.apps.map(a=>[a.id,a]))
const summary=[],pool=new Map(),keyOf=(src,id,k)=>src+'|'+id+'|'+k
for(const [i,src] of ['ai','ao'].entries()){
 const dataset=lists[i]
 for(const a of dataset.apps)for(const original of a.groups.filter(g=>ad(g)||src==='ao'&&a.id==='com.autonavi.minimap'&&g.key===10)){
  const g=structuredClone(original),k=keyOf(src,a.id,g.key)
  const entry={src,id:a.id,app:a.name,key:g.key,name:g.name,notes:[]}
  summary.push(entry)
  const exclusion=omit.find(o=>o.src===src&&o.id===a.id&&o.key===g.key)
  if(exclusion&&!exclusion.dropKeys){entry.reason=exclusion.reason;continue}
  // 微信动作必须沿用限定页面与前置步骤。旧版隐藏区域、通用确认动作不直接复制。
  if(a.id==='com.tencent.mm'&&!(src==='ao'&&g.key===14)&&!(src==='ai'&&g.key===30)){
   entry.reason='按微信专组替代同场景入口，保留直接关闭及可选反馈';continue
  }
  if(a.id==='com.tencent.mobileqq'&&g.key===13){entry.reason='保留轻点QQ小程序专组，排除主开屏重复触发';continue}
  g.rules=arr(g.rules).map(r=>typeof r==='string'?{matches:r}:r)
  if(exclusion){
   entry.notes.push(exclusion.reason)
   if(['com.zhihu.android','com.twitter.android'].includes(a.id)){
    for(const r of g.rules)if(exclusion.dropKeys.includes(r.key))r.matches=a.id==='com.zhihu.android'?'@[clickable=true][visibleToUser=true] >(1,3) [text$="不感兴趣"||text="不喜欢该内容"][visibleToUser=true]':'@[clickable=true][visibleToUser=true] > [text^="我不喜"||text="Not interested in this ad"||text="不感興趣"][visibleToUser=true]'
    g.desc='仅处理广告反馈，不操作账号设置'
   }else g.rules=g.rules.filter(r=>!exclusion.dropKeys.includes(r.key))
  }
  if(a.id==='com.zhihu.android'&&src==='ao'&&g.key===14)g.rules[0].anyMatches=g.rules[0].anyMatches.slice(1)
  if(a.id==='com.eg.android.AlipayGphone'&&src==='ao'&&g.key===16)for(const r of g.rules)if(r.key===5)r.excludeMatches=[...arr(r.excludeMatches),'[text="添加会员小组件"]']
  if(a.id==='com.tencent.mobileqq'&&g.key===0){delete g.scopeKeys;delete g.actionMaximumKey}
  if(a.id==='com.autonavi.minimap'&&src==='ao'&&g.key===10){g.name='局部广告-地图横幅'; g.rules=g.rules.filter(r=>r.key===1);g.rules[0].matches='[vid="activity_icon_bar"] > TextView[text="广告"] + ImageView[clickable=true][visibleToUser=true]';entry.reason='使用已验证的高德顶部广告条，保留普通消息';continue}
  if(!g.rules.length){entry.reason='去除不属于关广告的动作后无剩余分支';continue}
  pool.set(k,{g,entry})
 }
}
// 依据人工核对的共同场景选择主组。同名或同编号本身不作为冲突依据。
const loses=new Map()
for(const p of pairs){
 const a=keyOf('ai',p.id,p.ai),b=keyOf('ao',p.id,p.ao)
 if(!pool.has(a)||!pool.has(b))continue
 const [winner,loser]=p.prefer==='ai'?[a,b]:[b,a]
 if(!loses.has(loser))loses.set(loser,[])
 loses.get(loser).push({winner,reason:p.reason})
}
const selectors=r=>[...arr(r.matches),...arr(r.anyMatches)].map(canon)
const overlap=(r,q)=>snapshots(r).some(v=>snapshots(q).includes(v))||selectors(r).join('|')===selectors(q).join('|')
for(const [k,ws] of loses){
 const {g,entry}=pool.get(k)
 const target=ws.flatMap(({winner})=>pool.get(winner).g.rules)
 const replacement=ws.map(o=>o.winner.split('|')[0]+'#'+o.winner.split('|')[2]).join('、')
 entry.notes.push('冲突优先 '+replacement+'。'+ws.map(w=>w.reason).join(' '))
 const additional=g.rules.filter(r=>r.preKeys==null&&!g.rules.some(q=>r.key!=null&&arr(q.preKeys).includes(r.key))&&snapshots(r).length&&!target.some(t=>overlap(r,t)))
 if(!additional.length||g.name.startsWith('开屏广告')){entry.reason='归并至'+replacement;continue}
 g.rules=additional;entry.notes.push('只保留未重叠的独立布局')
}
const bases=new Map()
for(const a of core.values()){
 const map=new Map()
 for(const g of a.groups)for(const r of g.rules)for(const sn of snapshots(r))map.set(sn,{g,r})
 bases.set(a.id,map)
}
const allRules=new Map()
for(const [k,{g,entry:e}] of pool){
 if(e.reason)continue
 const id=e.id,base=bases.get(id),wasSplash=g.name.startsWith('开屏广告')&&!g.name.includes('小程序')
 const groupRefs=snapshots(g),newKey=(e.src==='ai'?10000:20000)+e.key+100
 const app=apps.get(id)??{id,name:e.app,groups:[]}
 // 已验证过的开屏场景优先定位可点击父控件，避免同一广告触发原坐标点击。
 const useCore=['com.qiyi.video','com.ss.android.ugc.aweme','com.jingdong.app.mall','com.autonavi.minimap','com.xingin.xhs','com.tencent.qqlive','com.kugou.android']
 if(wasSplash&&useCore.includes(id)){
  const keys={
   'com.qiyi.video':[2],'com.ss.android.ugc.aweme':[0],'com.jingdong.app.mall':[0,1],
   'com.autonavi.minimap':[0],'com.xingin.xhs':[0],'com.tencent.qqlive':[0,1],'com.kugou.android':[0]
  }
  const excluded=uniq(g.rules.flatMap(r=>arr(r.excludeActivityIds)))
  g.rules=keys[id].map(key=>({...structuredClone(cg.rules.find(r=>r.key===key)),excludeActivityIds:excluded}))
  e.notes.push('优先采用已回放的可点击节点及父控件定位')
 }
 if(wasSplash&&id==='cn.soulapp.android')g.rules=g.rules.filter(r=>r.key!==1)
 if(wasSplash&&id==='com.douban.frodo'){
  const r=g.rules.find(r=>r.key===1)
  r.matches=arr(r.matches).map(s=>s+'[width!=1216&&width!=1440]')
 }
 if(id==='com.youku.phone'&&e.key===5)for(const r of g.rules)r.excludeMatches=[...arr(r.excludeMatches),'[vid="xadsdk_pause_ad_close_layout"][visibleToUser=true]']
 if(id==='com.apkpure.aegon'&&e.key===5)g.rules=g.rules.filter(r=>r.key!==2)
 if(id==='com.greenpoint.android.mc10086.activity'&&wasSplash)g.rules.find(r=>r.key===1).excludeMatches=['[vid="video_time_skip"][visibleToUser=true]']
 const active=[]
 for(const r of g.rules){
  const refs=snapshots(r).length?snapshots(r):groupRefs
  const shared=refs.filter(sn=>base?.has(sn))
  const chain=r.preKeys!=null||g.rules.some(q=>r.key!=null&&arr(q.preKeys).includes(r.key))
  if(shared.length&&!chain){
   const covers=shared.map(sn=>base.get(sn))
   if(shared.length===refs.length||id==='com.ss.android.ugc.aweme'&&e.key===24){e.notes.push('同快照保留轻点 '+uniq(covers.map(x=>x.g.key)).join(','));continue}
   const veto=uniq(covers.flatMap(({r})=>arr(r.anyMatches??r.matches?.at(-1))))
   r.excludeMatches=uniq([...arr(r.excludeMatches),...veto])
   e.notes.push('旧版独有样式保留，已验证控件出现时让位')
  }
  const sig=JSON.stringify([id,arr(r.activityIds??g.activityIds).sort(),arr(r.excludeActivityIds??g.excludeActivityIds).sort(),arr(r.matches).map(canon),arr(r.anyMatches).map(canon).sort(),arr(r.excludeMatches).map(canon).sort(),r.position??null,r.action??'click'])
  if(!chain&&allRules.has(sig)){e.notes.push('同页同动作归并至'+allRules.get(sig));continue}
  if(!chain)allRules.set(sig,k)
  active.push(r)
 }
 if(!active.length){e.reason='已由同应用同场景规则覆盖';continue}
 g.rules=active;g.key=newKey
 const originalText=JSON.stringify(g.rules.map(r=>[r.name,r.matches,r.anyMatches]))
 const financial=hardSafety.test(e.app+' '+g.name)||/支付|银行|免密|付款|手机验证|密码|信用卡|登录授权/.test(originalText)
 const isFeedback=feedback.test(originalText+' '+(g.desc??''))||g.name.startsWith('分段广告')
 const broad=g.rules.some(r=>r.position||r.action&&r.action!=='click'&&r.action!=='clickNode')||/误触|长按|关闭功能|有概率|小组件|推送|关注|试用|个性化|通知提示|自动开启/.test(g.name+(g.desc??''))
 const strong=active.every(r=>/(?:[aA]d[_A-Za-z]*[cC]lose|[cC]lose[_A-Za-z]*[aA]d|关闭广告|关闭此广告|关闭该广告|广告|推广)/.test(selectors(r).join(''))&&!r.preKeys)
 let cat=financial?'敏感场景':wasSplash?'开屏广告':isFeedback?'广告反馈':broad?'兼容广告':g.name.split('-')[0]
 if(id==='com.tencent.mm'&&e.key===14)cat='小程序广告反馈'
 g.enable=cat==='开屏广告'||(['局部广告','全屏广告'].includes(cat)&&strong&&!broad)
 if(cat!==g.name.split('-')[0])g.name=cat+'-'+g.name
 if(id==='com.tencent.mm'&&e.key===14){g.enable=false;g.desc='对小程序内部广告提交不感兴趣、与我无关。不会在开屏跳过或插屏关闭时启动。'}
 if(id==='com.tencent.mm'&&e.key===30){g.enable=false;g.name='兼容广告-文档页打开App推广'}
 if(wasSplash&&cat==='开屏广告'){
  g.matchTime=Math.min(g.matchTime||8000,10000);g.resetMatch='app';g.actionMaximum=1
  const used=g.rules.map(r=>r.key)
  let n=0
  for(const r of g.rules)if(r.key==null){while(used.includes(n))n++;r.key=n++}
  g.actionMaximumKey=g.rules[0].key
  for(const r of g.rules){
   if(!r.preKeys){r.actionMaximum=1;r.actionMaximumKey=g.actionMaximumKey}
   else {r.actionMaximum=1;r.actionMaximumKey=r.key}
   r.resetMatch='app'
  }
  delete g.ignoreGlobalGroupMatch
  const block=cg.apps.find(o=>o.id===id)
  g.excludeActivityIds=uniq([...arr(g.excludeActivityIds),...arr(block?.excludeActivityIds)])
 }
 const scope=new Set(g.rules.map(r=>r.key))
 for(const o of [g,...g.rules]){
  for(const property of ['actionMaximumKey','actionCdKey'])if(o[property]!=null&&!scope.has(o[property]))delete o[property]
  if(o.preKeys!=null)o.preKeys=arr(o.preKeys).filter(v=>scope.has(v))
 }
 for(const r of g.rules){
  if(r.preKeys&&!r.preKeys.length)throw Error('Missing predecessor '+k)
  r.excludeMatches=uniq([...arr(r.excludeMatches),...guard])
  if(id==='com.tencent.mm')r.excludeMatches.push(...core.get(id).groups[0].rules[0].excludeMatches.slice(-2))
  if(id==='com.tencent.mm'&&e.key===14&&!r.preKeys)r.excludeMatches.push('[text="跳过"||text="跳過"||text="秒"][visibleToUser=true]',...core.get(id).groups.find(g=>g.key===406).rules[0].matches.slice(-1))
  if(wasSplash)r.excludeMatches.push('[text="选择兴趣推荐更精准"||text="跳过验证"||text="跳过登录"||text="跳过片头"||text="跳过片尾"||text="跳过引导"][visibleToUser=true]')
  if(r.excludeActivityIds||g.excludeActivityIds)r.excludeActivityIds=uniq([...arr(r.excludeActivityIds),...arr(g.excludeActivityIds)])
  r.matchRoot=true
  clean(r)
 }
 clean(g)
 e.group=g.key;e.category=cat;e.enabled=g.enable;e.rules=g.rules.length
 app.groups.push(g);apps.set(id,app)
}
s.apps=[...apps.values()]
cg.disableIfAppGroupMatch='开屏广告'
const ao=lists[1].globalGroups
// 通用开屏只保留一条执行路径。SDK分支必须有广告证据，通用倒计时和模糊关闭不单独点击。
for(const i of [1,2]){
 const r=structuredClone(ao[0].rules[i])
 r.key=10+i;r.actionMaximumKey=0;r.actionMaximum=1
 if(i===1)r.anyMatches=r.anyMatches.slice(0,1)
 r.excludeMatches=uniq([...arr(r.excludeMatches),...guard]);cg.rules.push(clean(r))
}
cg.rules.push({key:13,name:'其他SDK的明确广告跳过按钮',action:'clickNode',matches:['[vid="ad_skip"||vid="ad_skip_btn"||vid="tme_ad_skip_button"||vid="skip_ad_button"||vid="splash_skip"||vid="ksad_skip_view"][visibleToUser=true][clickable=true][width>0&&width<500&&height>0&&height<280][left>width][text=null||text=""||text="跳过"||text="跳过广告"]'],excludeMatches:[...guard],actionMaximumKey:0})
for(const o of ao[0].apps)if(!cg.apps.some(a=>a.id===o.id))cg.apps.push(o)
for(const o of ao.slice(1,3)){
 const g=structuredClone(o),full=g.key===1
 g.key+=6192410;g.name=(full?'全屏广告':'局部广告')+'-通用广告组件（可选）'
 g.enable=false;g.matchRoot=true;g.matchSystemApp=false;g.matchLauncher=false
 g.disableIfAppGroupMatch=full?'全屏广告':'局部广告'
 g.apps=structuredClone(cg.apps.filter(a=>a.enable===false))
 g.rules=g.rules.filter(r=>full||r.key>=13)
 if(!full)g.rules.unshift({key:0,name:'明确广告关闭按钮',action:'clickNode',matches:['[vid="iv_ad_close"||vid="ad_close"||vid="iv_close_ad"||vid="ad_close_btn"||vid="btn_ad_close"||vid="adClose"||vid="ad_close_iv"][clickable=true][visibleToUser=true][width>0&&width<260&&height>0&&height<260][text=null||text=""||text="关闭"||text="关闭广告"]']})
 for(const app of s.apps)if(app.groups.length&&!g.apps.some(a=>a.id===app.id))g.apps.push({id:app.id,enable:false})
 for(const r of g.rules){r.excludeMatches=uniq([...arr(r.excludeMatches),...guard]);clean(r)}
 for(const p of ['actionCdKey','actionMaximumKey'])if(g[p]!=null&&!g.rules.some(r=>r.key===g[p]))g[p]=g.rules[0].key
 s.globalGroups.push(clean(g))
}
for(const g of [...s.globalGroups,...s.apps.flatMap(a=>a.groups)]){
 for(const r of g.rules){
  if(!r.excludeMatches?.includes(update))r.excludeMatches=uniq([...(r.excludeMatches??[]),update])
  clean(r)
 }
 clean(g)
}
adapt(s,update,protect)
addPhotoRules(s,update,protect)
adaptWeibo(s,update,protect)
articleMenus(s,update,protect)
useWechatEventSources(s)
addWechatPanelQueries(s)
manualMoments(s,update,protect)
addWechatVoice(s,update,protect)
put('gkd.json',s);put('gkd.version.json',{id:s.id,version:s.version});put('mapping.json',summary)
console.log({apps:s.apps.length,groups:s.apps.flatMap(a=>a.groups).length,records:summary.length,selectors:cache.size})

