/** WeChat article ads. Keep the default close action and optional preference feedback separate. */
export function articleMenus(s, update, protect) {
 const wx=s.apps.find(a=>a.id==='com.tencent.mm')
 const direct=wx.groups.find(g=>g.key===403)
 const feedback=wx.groups.find(g=>g.key===404)
 const moments=wx.groups.find(g=>g.key===401)
 const both=moments.rules.find(r=>r.key===5)
 const second=both.anyMatches.pop()
 both.name='关闭该广告面板'
 moments.rules.push({...both,key:7,name:'广告原因面板直接关闭',anyMatches:[second]})
 const header=moments.rules.find(r=>r.key===6)
 // Permit another attempt on a subsequent ad without repeatedly tapping a moving title.
 header.actionCd=3000
 header.actionMaximum=6
 const shown='[visibleToUser=true][width>0&&height>0&&top>=0]'
 const adLabel='[text="广告"||text="广告 "||text="广告　"||text="廣告"]'+shown
 const openPanel='[text="关闭此广告"||text="关闭该广告"||text="不感兴趣"||text="与我无关"||text="感谢你的反馈"||text="投诉广告"||text="反馈原因"]'+shown
 const stop=[update,protect,'EditText[visibleToUser=true][editable=true][text.length>0]']
 const articleBadge='@View[childCount<5][width<420&&height<195][left>=0][parent.childCount=1]'+shown+' > '+adLabel
 const close='[text="关闭此广告"||text="关闭该广告"]'+shown
 const small='[width<840&&height<250][checkable!=true]'
 // Explicit targets may lack a WebView ID and may not accept ACTION_CLICK.
 const label=adLabel
 const optOut='[text="不感兴趣"]'+shown
 const reason='[text="与我无关"]'+shown
 const done='[text="感谢你的反馈"||text="反馈成功"]'+shown
 const menuTargets=(word)=>[
  label+' <n View[childCount<5] + View >n '+word+small,
  '[id="feedbackTagContainer"] + View >n '+word+small,
  'View[id="ad_container"] View[childCount<5][getChild(0).text="广告 "] ListView '+word+small,
  'View[id="ad_container"] + View > View[childCount=2] > '+word+small
 ]
 const step=(key,name,preKeys,word,extra=[])=>({
  key,name,preKeys,action:'click',anyMatches:menuTargets(word),
  excludeMatches:[...stop,done,...extra]
 })
 direct.desc='优先选择关闭此广告。兼容无控件ID的文章菜单。若仅能提交反馈，交由微信公众号反馈组处理。'
 direct.rules=[
  {key:0,name:'打开公众号广告菜单',action:'click',actionCd:2800,actionDelay:160,
   anyMatches:[
    articleBadge+' + Image[id="feedbackIcon"||text="feedback"||text="feedback-black"||text="feedback_icon"]'+shown,
    '@View[id="feedbackTagContainer"][childCount<5][width<420&&height<195]'+shown+' > '+adLabel,
    'View[id="ad_container"] @View[childCount=2][left>=0&&left<width][width<260&&height<150][bottom<2000][parent.childCount=1][clickable=true]'+shown+' > TextView[text="广告 "][index=0]'+shown
   ],excludeMatches:[...stop,openPanel,done]},
  {...step(20,'关闭此广告',[0],close),anyMatches:[...menuTargets(close),close+small]}
 ]
 // Use the original group number for the switch. The only cross-group dependency is entry 403/0.
 feedback.name='微信公众号反馈-不感兴趣及与我无关'
 feedback.desc='只在广告菜单没有直接关闭选项时选择不感兴趣和与我无关，会影响广告推荐。'
 feedback.scopeKeys=[403]
 feedback.enable=true
 s.categories.find(c=>c.name==='微信公众号反馈').enable=true
 feedback.rules=[
   step(25,'无直接关闭项时选择不感兴趣',[0],optOut,[close]),
   step(50,'选择与我无关',[25],reason,[close, optOut])
 ]
}
