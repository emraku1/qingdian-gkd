/**
 * WeChat can expose a populated event source while its active-window root is blank.
 * GKD uses that event source, or the normal root if no source is available.
 * A delayed retry can lose the event and go back to an empty root.
 */
export function useWechatEventSources(subscription) {
  const wx=subscription.apps.find(app=>app.id==='com.tencent.mm')
  for(const g of wx.groups){
    if(![403,404,450,451].includes(g.key))continue
    g.matchRoot=false
    g.fastQuery=false
    for(const rule of g.rules){
      // Keep position-based actions root-only unless additional checks are provided below.
      if(rule.position || rule.action==='clickCenter'){
        rule.matchRoot=true
        continue
      }
      rule.fastQuery=false
      rule.matchRoot=false
      rule.actionDelay=0
    }
    delete g.actionDelay
  }
}

/**
 * The source of an Android event can be the photo grid. Restrict upward traversal
 * to the picker or gallery container that owns the grid, then verify the actual
 * checkbox or download button. No position is inferred from the screen size.
 */
export function addWechatPanelQueries(subscription){
 const wx=subscription.apps.find(a=>a.id==='com.tencent.mm')
 const group=key=>wx.groups.find(g=>g.key===key)
 const positive='[visibleToUser=true][width>0&&height>0][left>=0&&top>=0]'
 const original='[getChild(0).name$="CheckBox"][getChild(0).visibleToUser=true][getChild(0).checkable=true][getChild(0).checked=false][getChild(1).visibleToUser=true][getChild(1).text="原图"||getChild(1).text="原圖"||getChild(1).text="Full Image"]'
 const box='@RelativeLayout[childCount=2][clickable=true]'+positive+original
 const send=group(450).rules[0]
 // Start at the event node and target the sibling toolbar before traversing thumbnail children.
 // Even when resource names change, require a true unchecked checkbox and an original-image label.
 send.anyMatches.unshift(box+' <<n LinearLayout[index=2][visibleToUser=true] <3 ViewGroup[childCount=3][visibleToUser=true] >n RecyclerView[childCount>0]'+positive)
 send.action='clickNode'
 send.anyMatches.push(
  box+' > CheckBox[checkable=true][checked=false][visibleToUser=true]',
  box+' <<n ViewGroup[visibleToUser=true][vid="umg"||vid="uqd"] >n RecyclerView[childCount>0]'+positive,
  '@[name$="ImageButton"||name$="ImageView"][desc="未选中,原图,复选框"||desc="未选中，原图，复选框"||desc="Unselected, full image, check box"][text=null||text=""][clickable=true][checked!=true]'+positive+' <<n FrameLayout[vid="m7g"||vid="jlt"] >n RecyclerView[childCount>0]'+positive
 )
 const view=group(451).rules[0]
 const imageScope=' <<n RelativeLayout[vid="cn9"||vid="bis"||vid="cwv"||vid="ddn"||vid="djg"] > ImageView[width>450][visibleToUser=true]'
 const buttons=view.anyMatches.slice()
 view.anyMatches.push(...buttons.map(t=>'@'+t+imageScope))
 view.action='clickNode'
 // A grid event may come from a reparented picker. Require the toolbar in
 // the same picker, without relying on the number of wrappers or their IDs.
 send.anyMatches.unshift(box+' <<n LinearLayout[vid="gbm"] <n ViewGroup >n RecyclerView[vid="lqa"][childCount>0]')
 // Android can index controls independently of child traversal. Only use this
 // path in a blank window. Both rules share one check per picker activity.
 group(450).rules.push({
  key:1,name:'按复选框标识或原图标签查找未选中项',action:'clickNode',
  matchRoot:true,fastQuery:true,actionMaximumKey:0,actionCdKey:0,
  activityIds:['.plugin.picker.LocalMediaPickerUI','.plugin.picker.preview.LocalMediaPreviewUI'],
  anyMatches:[
   box+' > CheckBox[vid="km0"][checkable=true][checked=false][visibleToUser=true]',
   '@RelativeLayout[childCount=2][clickable=true]'+positive+' > CheckBox[checkable=true][checked=false][visibleToUser=true] + TextView[text="原图"||text="原圖"||text="Full Image"][visibleToUser=true]'],
  excludeMatches:['[parent=null][childCount>0]',...send.excludeMatches]
 })
}

// Only act on the open sheet. Its second step may be reached entirely by hand.
// A valid sheet may only be readable once. Use its native action immediately,
// even if the visible region is clipped during animation. No coordinate taps.
export function manualMoments(s,update,protect){
 const wx=s.apps.find(a=>a.id==='com.tencent.mm')
 wx.groups=wx.groups.filter(g=>g.key!==402)
 s.categories=s.categories.filter(c=>c.key!==10)
 const moments=wx.groups.find(g=>g.key===401)
 const shown='[visibleToUser=true]'
 const button=shown+'[clickable=true][checkable!=true][width>0&&height>0&&top>=0]'
 const veto=[update,protect,'[name$="EditText"||text="发表"||text="发送"||text="不感兴趣原因"||text="提交投诉"||text="举报"]'+shown]
 const prompt='RelativeLayout > TextView[index=0][text="赞助商提供的广告信息"||text="Sponsored story"]'+shown+' + TextView[text="你觉得这条广告怎么样？"||text="你觉得这条广告怎么样"||text="你觉得这条广告怎么样?"||text="What do you think of this ad?"]'+shown+' + FrameLayout > LinearLayout[childCount=2]'
 const close=(key,name,...matches)=>({key,name,action:'clickNode',matches,excludeMatches:veto})
 Object.assign(moments,{
  desc:'手动点广告标记后，自动点关闭项和“直接关闭”。不打开广告，不选择反馈原因。',
  matchRoot:true,fastQuery:false,actionDelay:0,actionCd:650,
  rules:[
   close(2,'关闭赞助商广告',prompt+' > @LinearLayout[index=1]'+button+' > TextView[text="关闭该广告"||text="Close Ad"]'+shown),
   close(5,'关闭广告菜单','TextView[text="对广告不感兴趣?"||text="对广告不感兴趣？"||text="广告反馈"]'+shown+' < LinearLayout + FrameLayout > TextView[text="关闭该广告"||text="关闭广告"]'+button),
   close(1,'关闭旧版广告菜单','RelativeLayout > TextView[text="对这条广告不感兴趣？"||text="對這則廣告不感興趣？"||text="Not interested in this ad?"]'+shown+' +n TextView[text="关闭该广告"||text="關閉此廣告"||text="Close the ad"]'+button),
   {...close(7,'原因面板直接关闭','[text="关闭该广告的原因"]'+shown,'[text="直接关闭"]'+button),matchRoot:false},
   close(3,'英文原因面板直接关闭','RelativeLayout > TextView[text="Reason for closing the ad"]'+shown+' +n TextView[text="Close"]'+button)
  ]
 })
}
