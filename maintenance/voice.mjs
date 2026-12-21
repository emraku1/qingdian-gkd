// AIsouler 38/40 and aoguai 23. Use the existing WeChat actions only.
export function addWechatVoice(s,update,protect){
 const wx=s.apps.find(a=>a.id==='com.tencent.mm')
 const visible='[visibleToUser=true][width>0&&height>0][left>=0&&top>=0]'
 const button='[clickable=true][checkable!=true][text=null||text=""][desc=null||desc=""||desc="转文字"]'+visible
 // A chat bubble may itself contain the words 转文字. Require the icon-and-caption
 // menu cell and an audio routing item, or the adjacent unplayed voice and duration.
 const item='LinearLayout[childCount=1]'+button+' > LinearLayout[childCount=2] > ImageView + TextView'
 const playback=item+'[text="听筒播放"||text="扬声器播放"][clickable=false]'+visible
 const transcribe='@'+item+'[text="转文字"][clickable=false]'+visible
 const shortcut='@RelativeLayout[index=2]'+button+
  '[(childCount=1&&getChild(0).text="转文字"&&getChild(0).visibleToUser=true)||(childCount=0&&vid="c1i")]'+
  ' -2 FrameLayout[visibleToUser=true] >2 [desc^="语音"&&desc$="未播放"][visibleToUser=true][clickable=true] + '+
  `[text~='^[0-9]{1,2}["″”秒]$'][visibleToUser=true][clickable=false]`
 s.categories.push({key:41,name:'微信语音',enable:true})
 wx.groups.push({
  key:452,name:'微信语音-自动转文字',enable:true,
  desc:'自动点未播放语音旁的转文字按钮，或手动长按语音后点菜单中的转文字。不播放，不自动长按。',
  activityIds:['.ui.LauncherUI','.ui.chatting.ChattingUI','.ui.chatting.variants.ChattingMainUI'],
  actionCd:1000,fastQuery:false,matchRoot:false,
  rules:[
   {key:0,name:'长按菜单转文字',action:'clickNode',matchRoot:true,fastQuery:true,
    matches:[playback,transcribe],excludeMatches:[update,protect]},
   {key:1,name:'未播放语音旁的转文字',action:'clickNode',actionCdKey:0,
    matches:[shortcut],excludeMatches:[update,protect,playback]}
  ]
 })
}
