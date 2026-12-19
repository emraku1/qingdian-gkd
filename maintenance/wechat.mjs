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
