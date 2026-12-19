# 轻点 · GKD广告规则

[订阅文件](https://cdn.jsdelivr.net/gh/emraku1/qingdian-gkd/gkd.json) · [GitHub直链](https://raw.githubusercontent.com/emraku1/qingdian-gkd/main/gkd.json) · [版本](./gkd.version.json)

在GKD的“订阅”页点右下角“＋”，粘贴下面一行。

```text
https://cdn.jsdelivr.net/gh/emraku1/qingdian-gkd/gkd.json
```

多个地址共用一个订阅ID，只添加一个。请停用原来两份订阅、旧离线版及重复的本地开屏组。下拉订阅列表可手动刷新，CDN缓存可能稍晚更新。

默认保留软件更新提示，启用应用专用开屏、通用开屏、微信的直接关闭项及有限的应用内广告关闭组。先使用默认配置。反馈、敏感场景、自动上滑、旧版及部分依赖坐标的规则默认关闭。开启反馈组可能向应用提交推荐偏好，部分布局会通过图标位置点击。应用界面随版本变化，发生误点可在触发记录定位并停用对应规则。不要一次性打开全部组。

## 来源与修改

本文件为个人使用的规则整合版。2026-12-19的v5以[轻点v4](https://github.com/emraku1/qingdian-gkd/tree/7af5a5a)、[AIsouler v406](https://github.com/AIsouler/GKD_subscription/tree/v406)和[aoguai v89](https://github.com/aoguai/subscription/tree/v89)为基础，按应用和场景选择规则，修改了分组、标识、前置条件、更新提示排除项与默认开关。微信使用单独适配的规则。没有自动同步上游的非广告操作。上游作者保留各自权利，相关声明见[AIsouler说明](https://github.com/AIsouler/GKD_subscription/blob/v406/README.md)和[aoguai说明](https://github.com/aoguai/subscription/blob/v89/LEGAL.md)。本仓库提供可直接查看和编辑的完整订阅源文件，适用[GPL-3.0](./LICENSE.txt)，不提供担保。

## 原图与实机检查

从v7起，微信和QQ分别提供“发送时勾选”和“打开图片时查看”，在订阅的“原图”类别下可分别关闭。原图可能包含拍摄地点等元数据，下载也会消耗流量。不会代点发送、原视频或流量确认。自动勾选每次进入选图页最多一次，手动取消后不会立即重勾。

如果全部应用均无触发，检查订阅页闪电图标是否显示已暂停匹配。该开关独立于无障碍服务。触发记录在首页。微信若没有暴露可见广告控件，无法安全自动点击入口；可手动展开广告菜单，受支持的面板会继续选择关闭项。更新提示仍保留。

[GitHub Actions维护流程](maintenance/README.md)

v8增加朋友圈标题栏兼容规则。仅在朋友圈两种已知页面、广告子控件不可见且标题栏和右侧空间符合已验证布局时，延迟复查后按标题栏相对位置点击。检测到输入框、“发表”或“发送”等控件时停止操作。自绘、动画和遮挡仍可能引起误触。如不希望使用这一动作，可关闭“微信广告-朋友圈”组。微信选图补充独立原图选项，仍不自动点发送。为避免CDN正文与快检文件的缓存进度不同，从v8起直接读取原订阅链接检查版本，版本号文件仅作展示。
