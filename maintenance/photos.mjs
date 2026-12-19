/** Only change the original-image option and load an opened photo. Never send, confirm traffic or load video. */
export function addPhotoRules(s,update,protect){
 const wx=s.apps.find(a=>a.id==='com.tencent.mm')
 const qq=s.apps.find(a=>a.id==='com.tencent.mobileqq')
 const visible='[visibleToUser=true][width>0&&height>0&&left>=0&&top>=0]'
 const clickable=visible+'[clickable=true]'
 const veto=[update,protect,'[text="流量提醒"||text="流量提示"||text="继续下载"||text="使用移动网络下载"||text="使用流量下载"||text="使用流量查看原图"][visibleToUser=true]']
 const group=(app,key,name,activityIds,anyMatches,toggle)=>{
  app.groups.push({key,name:'原图-'+name,enable:true,activityIds,
   desc:toggle?'只勾未选中的原图选项，不发送。每次进入该页面至多勾选一次。':'只加载已打开照片的原图，会增加流量。保留流量提示，不加载原视频。',
   fastQuery:false,matchRoot:true,resetMatch:'activity',...(toggle?{actionMaximum:1}:{}),
   actionCd:toggle?1000:1800,actionDelay:toggle?120:260,
   rules:[{key:0,action:app===wx?'click':'clickNode',anyMatches,excludeMatches:veto}]})
 }
 s.categories.push({key:40,name:'原图',enable:true})
 const tag='[text="原图"||text="原圖"||text="Full Image"]'+visible
 const buttonForImage=clickable+'[width<240&&height<240]'
 const unselected='[desc="未选中,原图,复选框"||desc="未选中，原图，复选框"||desc="Unselected, full image, check box"||desc^="未選定,原圖"][checked!=true]'
 group(wx,450,'发送时勾选',[
  '.plugin.gallery.ui.AlbumPreviewUI','.plugin.gallery.ui.ImagePreviewUI',
  '.plugin.picker.LocalMediaPickerUI','.plugin.picker.preview.LocalMediaPreviewUI'
 ],[
  '[desc="未选中,原图,复选框"||desc="未选中，原图，复选框"||desc="Unselected, full image, check box"||desc^="未選定,原圖"][text=null||text=""][checked!=true][name$="ImageButton"||name$="ImageView"||name$="CheckBox"]'+buttonForImage,
  '@[desc^="未选中"||desc^="未選定"||desc^="Unselected"][text=null||text=""][checked!=true][clickable=true]'+visible+' + TextView'+tag,
  '@RelativeLayout[childCount=2]'+clickable+' > CheckBox[checkable=true][checked=false]'+visible+' + TextView'+tag,
  'ImageButton[vid="km9"][text="原图"]'+visible+' + TextView[vid="km5"][text=""]'+unselected+clickable
 ],true)
 group(qq,450,'发送时勾选',['.activity.SplashActivity','com.tencent.qqnt.qbasealbum.WinkHomeActivity','.activity.photo.album.NewPhotoListActivity'],[
  '@CheckBox[checkable=true][checked=false]'+clickable+' + TextView'+tag+' +n Button[visibleToUser=true]'
 ],true)
 const size=' *[（(]?([1-9][0-9]*([.][0-9]+)?|0[.][0-9]*[1-9][0-9]*) *[KkMmGg][Bb]?[)）]?'
 group(wx,451,'打开图片时查看',['.ui.chatting.gallery.ImageGalleryUI','.ui.LauncherUI'],[
  'Button[text="查看原图"||text="查看原圖"||text="View Original"]'+clickable,
  'Button[text~="^(查看)?原[图圖]'+size+'$"]'+clickable
 ],false)
 const original='TextView[desc="查看原图"||desc="查看原圖"][text~="^查看原[图圖]('+size+')?$"]'
 group(qq,451,'打开图片时查看',['com.tencent.richframework.gallery.QQGalleryActivity','.richmediabrowser.AIOGalleryActivity'],[
  original+clickable,'@FrameLayout[childCount=1]'+clickable+' > '+original+'[clickable=false]'+visible
 ],false)
}
export function adaptWeibo(s,update,protect){
 const a=s.apps.find(a=>a.id==='com.sina.weibo')
 // Keep general skip for SDK layouts. This rule only handles a bottom-right bare skip on a labelled ad.
 const bare='[text="跳过"||desc="跳过"||text="跳過"||desc="跳過"][text=null||text=""||text="跳过"||text="跳過"][visibleToUser=true][width>0&&width<500&&height>0&&height<280][left>width][top>left][top>520][checkable!=true][name!$="EditText"]'
 const mark='[text="广告"||desc="广告"||text="廣告"||desc="廣告"][visibleToUser=true][left>=0&&left<260][width>0&&width<220&&height>0&&height<150][top>520]'
 a.groups.push({key:460,name:'开屏广告-微博底部跳过',enable:true,ignoreGlobalGroupMatch:true,fastQuery:false,matchRoot:true,matchTime:8500,forcedTime:1800,actionMaximum:1,resetMatch:'app',priorityTime:2200,actionDelay:120,
  excludeActivityIds:['.feed.','.search.','.browser.','.comment.','.story.','.video.','.detail.'],
  rules:[{key:0,action:'click',matches:[mark,bare],excludeMatches:[update,protect,'[text="转发"||text="写评论"||text="发微博"||text="跳过片头"||text="跳过验证"||text="跳过登录"||text="好友圈"||text="关注"||text="热搜"][visibleToUser=true]']}]})
}
