/**
 * WeChat can expose a populated event source while its active-window root is blank.
 * GKD uses that event source, or the normal root if no source is available.
 * A delayed retry can lose the event and go back to an empty root.
 */
export function useWechatEventSources(subscription) {
  const wx=subscription.apps.find(app=>app.id==='com.tencent.mm')
  for(const g of wx.groups){
    if(![401,402,403,404,450,451].includes(g.key))continue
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
  // Require a native node action for the visible Moments entry. In particular,
  // never synthesize a tap on a comment editor that might cover the list.
  wx.groups.find(g=>g.key===401).rules.find(r=>r.key===0).action='clickNode'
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
 // A partial feed cannot see a sibling editor directly. Require both the
 // unobstructed list container and the independently visible toolbar above it.
 const header=group(401).rules.find(r=>r.key===6)
 const card=header.matches[0]
 const list='RecyclerView[id="com.tencent.mm:id/hbs"][visibleToUser=true][parent.id="com.tencent.mm:id/mce"]'
 const feed=list+'[parent.childCount=2]'
 const toolbar='[desc="拍照分享"][visibleToUser=true][height>0][bottom<getPrev(1).top]'
 const container='ViewGroup[id="com.tencent.mm:id/crd"][visibleToUser=true]'
 header.matchRoot=false
 header.matches=[feed,toolbar+' <<n '+container+' >n @'+card+'[parent.parent!=null]']
 header.excludeMatches.push('[name$="EditText"||text="发表"||text="发送"||desc="发表"||desc="发送"][visibleToUser=true] <<n '+container+' >n '+list)
 header.name='广告标题栏菜单（复查工具栏和评论区域）'
 header.actionDelay=300
}

// This is a separate window. It can be reached by a user tap or by a rule.
// Match the whole dialog including both prompts and the right-hand close cell.
export function bindSponsoredMenu(subscription){
 const wx=subscription.apps.find(a=>a.id==='com.tencent.mm')
 const moments=wx.groups.find(g=>g.key===401)
 const prompt='RelativeLayout > TextView[index=0][text="赞助商提供的广告信息"||text="Sponsored story"][visibleToUser=true] + TextView[text="你觉得这条广告怎么样？"||text="你觉得这条广告怎么样"||text="你觉得这条广告怎么样?"||text="What do you think of this ad?"][visibleToUser=true] + FrameLayout > LinearLayout[childCount=2]'
 const target='@LinearLayout[index=1][clickable=true][visibleToUser=true][width>0&&height>0]'
 const label='TextView[text="关闭该广告"||text="Close Ad"][visibleToUser=true]'
 const close=moments.rules.find(r=>r.key===2)
 delete close.preKeys
 close.name='赞助商广告菜单直接关闭'
 close.matchRoot=true
 close.action='clickNode'
 close.matches=[prompt+' > '+target+' > '+label]
 // The variant with no button text still requires a prior successful entry.
 // Never infer the feedback choice from an unlabelled pair after a manual tap.
 const oldCell=moments.rules.find(r=>r.key===4)
 delete oldCell.matches
 oldCell.anyMatches=[['n2i','n2t'],['hue','hup']].map(([left,right])=>
  prompt+' > LinearLayout[id="com.tencent.mm:id/'+left+'"][childCount=0][clickable=true] + LinearLayout[id="com.tencent.mm:id/'+right+'"][childCount=0][clickable=true][visibleToUser=true][width>0&&height>0]')
 const legacy=wx.groups.find(g=>g.key===402)
 legacy.rules.find(r=>r.key===2).excludeMatches.push(close.matches[0])
 moments.desc='可识别的朋友圈广告自动打开菜单。手动点开标有赞助商提示的菜单也可直接关闭，不选择反馈。'
}
