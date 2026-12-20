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
 const photo=group(450),send=photo.rules[0]
 send.activityIds=photo.activityIds.filter(id=>id.startsWith('.plugin.gallery.'))
 send.action='clickNode'
 send.anyMatches.push(
  '@[name$="ImageButton"||name$="ImageView"][desc="未选中,原图,复选框"||desc="未选中，原图，复选框"||desc="Unselected, full image, check box"][text=null||text=""][clickable=true][checked!=true]'+positive+' <<n FrameLayout[vid="m7g"||vid="jlt"] >n RecyclerView[childCount>0]'+positive
 )
 // The grid and preview have different original-image containers. Never click a
 // thumbnail checkbox or infer the state from the label. Share one action limit.
 const root=' <<n [parent=null]'
 const safeCell='[clickable=true][checkable!=true][text=null||text=""][desc=null||desc!^="发送"&&desc!^="Send"]'+positive
 const cell='@'+safeCell
 const check='[checkable=true][checked=false]'+positive
 const label='[text="原图"||text="原圖"||text="Full Image"][visibleToUser=true]'
 // Native lookup can return a control with no class name. Check its actual
 // resource ID and checked state before considering any clickable ancestor.
 const indexedCheck=' > [vid="km0"]'+check+'[index=0]'+root
 const captionText='[getChild(1).text=null||getChild(1).text=""||getChild(1).text="原图"||getChild(1).text="原圖"||getChild(1).text="Full Image"]'
 // Both picker layouts put the original option in an isolated middle cell
 // between these controls. Their IDs are anchors only, never action targets.
 const toolbar='getChild(1).clickable=false&&parent.index=1&&parent.childCount=1&&parent.parent.childCount=3&&parent.parent.getChild(0).vid="i05"&&parent.parent.getChild(2).vid="m3m"'
 const readable='getChild(1).visibleToUser=true&&(getChild(1).text="原图"||getChild(1).text="原圖"||getChild(1).text="Full Image")'
 const literal=cell+' > '+check+' + '
 const control=cell+'[childCount=2][getChild(0).checkable=true][getChild(0).checked=false][getChild(0).visibleToUser=true][getChild(1).visibleToUser=true][getChild(1).text="原图"||getChild(1).text="原圖"||getChild(1).text="Full Image"]'
 for(const [key,name,activity,container,caption] of [
  [1,'新相册选图','.plugin.picker.LocalMediaPickerUI','vbn','vbr'],
  [2,'新相册预览','.plugin.picker.preview.LocalMediaPreviewUI','vh3','vh7']
 ]){
  const known='@[vid="'+container+'"][childCount=2]'+safeCell+
   '[getChild(0).vid="km0"][getChild(0).checkable=true][getChild(0).checked=false][getChild(0).visibleToUser=true]'+
   '[getChild(1).vid="'+caption+'"]'+captionText
  const paired='vid="'+container+'"&&getChild(1).vid="'+caption+'"'
  const indexed=cell+'[childCount=2]'+captionText+'[('+readable+')||('+paired+')||('+toolbar+')]'+indexedCheck
  photo.rules.push({
   key,name,activityIds:[activity],action:'clickNode',matchRoot:false,fastQuery:true,
   actionMaximumKey:0,actionCdKey:0,
   anyMatches:[
    // Start with native lookups from the window even for a partial grid event.
    indexed,
    known+root,
    literal+label+root,
    // Plain traversal still works when Android's text index is incomplete.
    known+' > [checkable=true][checked=false][visibleToUser=true]',
    literal+'[text~="^(原图|原圖|Full Image)$"][visibleToUser=true]',
    control+' > [checkable=true][checked=false][visibleToUser=true]',
    control+' <<n LinearLayout[index=2][visibleToUser=true] <3 ViewGroup[childCount=3][visibleToUser=true] >n RecyclerView[childCount>0]'+positive,
    control+' <<n LinearLayout[vid="gbm"] <n ViewGroup >n RecyclerView[vid="lqa"][childCount>0]',
    control+' <<n ViewGroup[visibleToUser=true][vid="umg"||vid="uqd"] >n RecyclerView[childCount>0]'+positive
   ],
   excludeMatches:[...send.excludeMatches,...send.excludeMatches.map(t=>t+root)]
  })
 }
 const view=group(451).rules[0]
 const imageScope=' <<n RelativeLayout[vid="cn9"||vid="bis"||vid="cwv"||vid="ddn"||vid="djg"] > ImageView[width>450][visibleToUser=true]'
 const buttons=view.anyMatches.slice()
 view.anyMatches.push(...buttons.map(t=>'@'+t+imageScope))
 view.action='clickNode'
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
