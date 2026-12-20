/** Keep the existing group keys so GKD retains local switches. */
export function adapt(s,update,protect){
 // Some WebViews expose nodes to traversal but not to Android text lookup.
 const traverse={'com.sina.weibo':[1],'com.taobao.idlefish':[1],'tv.danmaku.bili':[3],'com.ss.android.ugc.aweme':[5]}
 for(const a of s.apps)for(const g of a.groups){
  if(traverse[a.id]?.includes(g.key))g.fastQuery=false
 }
 const visible='[visibleToUser=true][width>0&&height>0&&top>=0]'
 // Use one shared update veto, including visible descriptions and update IDs.
 const wake=group=>{
  group.forcedTime=1800
  group.priorityTime=2200
  group.matchTime=Math.max(group.matchTime??0,10000)
  for(const r of group.rules){
   if(r.matchTime!=null)r.matchTime=Math.max(r.matchTime,group.matchTime)
   if(r.action==='clickNode')r.action='click'
  }
 }
 const splash=s.globalGroups[0]
 wake(splash)
 const splashStop='[text="跳过验证"||text="跳过片头"||text="跳过片尾"||text="跳过登录"||text="跳过引导"||text="选择兴趣推荐更精准"||text="选择你的兴趣"||text="下一步"||text="同意并继续"||text="确认支付"][visibleToUser=true]'
 const size='[visibleToUser=true][name!$="EditText"][checkable!=true][width>0&&width<540&&height>0&&height<300][left>width&&top>=0]'
 // Extra positive evidence is required for bare skip buttons; allow non-clickable text for overlays.
 const labels=[
  '[text*="跳过"||text*="跳過"||text*="Skip Ad"][text~="^ *(跳过广告|跳過廣告|Skip Ad)( *[0-9]{1,2} *[秒sS]?)? *$"]'+size,
  '[text*="跳过"||text*="跳過"][text~="^ *([0-9]{1,2} *[秒sS]? *[|｜·]? *跳[过過]|跳[过過] *[|｜·:：]? *[（(]?[0-9]{1,2} *[秒sS]?[)）]?) *$"]'+size+'[top<550||top>left.plus(left)]',
  '[id="com.byted.pangle:id/tt_splash_skip_btn"||vid="tt_splash_skip_btn"||vid="ksad_splash_skip_view"||vid="splash_skip_btn"||vid="splash_skip_text"]'+size+'[text=null||text=""||text="跳过"]',
  '@TextView[text="跳过"]'+size+'[top<520] + TextView[text~="^[0-9]{1,2} *[秒sS]?$"][visibleToUser=true][parent.childCount=2]'
 ]
 function extend(g){
  const first=g.rules[0],cap=g.actionMaximumKey??first.key
  const key=Math.max(...g.rules.map(r=>r.key??0))+1
  const previous=[...new Set(g.rules.flatMap(r=>r.anyMatches??r.matches.slice(-1)))]
  const next={key,name:'广告文字和倒计时',action:'click',fastQuery:true,matchRoot:true,actionDelay:120,
   actionMaximumKey:cap,actionMaximum:1,resetMatch:'app',matchTime:g.matchTime,excludeMatches:[update,protect,splashStop,...previous]}
  g.rules.push({...next,anyMatches:labels})
  g.rules.push({...next,key:key+1,name:'广告标识与跳过按钮同时出现',matches:[
   '[text="广告"||text="广告推广"||text="互动广告"||text="第三方广告"||text="启动图广告"||text="摇一摇跳转详情页"]'+visible,
   '[text="跳过"||text="跳過"||text="Skip"]'+size+'[top<520]'
  ]})
 }
 extend(splash)
 for(const a of s.apps)for(const g of a.groups){
  if(!g.name.startsWith('开屏广告')||!g.enable)continue
  wake(g)
  if(a.id==="com.xingin.xhs")for(const r of g.rules)r.fastQuery=false
  // Local fallback stays in the same group and shares its one-action limit.
  // Do not widen exclusions or reach screens where a narrower app rule was required.
  if(g.rules.some(r=>r.activityIds?.length||r.excludeActivityIds?.length||r.preKeys||r.excludeSnapshotUrls?.length))continue
  if(g.rules.some(r=>r.excludeMatches.some(t=>t!==update&&t!==protect&&!t.startsWith('[text="选择兴趣推荐更精准"'))))continue
  extend(g)
 }
 for(const g of [...s.globalGroups,...s.apps.flatMap(a=>a.groups)])for(const r of g.rules){
  r.excludeMatches=r.excludeMatches.filter(t=>!t.startsWith('[text="更新"||text="升级"||text="Update"')&&!t.startsWith('[text*="点击安装"||text*="免流量更新"'))
 }
}

