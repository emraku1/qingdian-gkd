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
      // Coordinate-based targeting needs an intact page to rule out a comment editor
      // covering the ad. Do not infer that it is safe from a partial list.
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
