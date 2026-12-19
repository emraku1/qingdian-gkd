# 轻点 · GKD广告规则

[订阅文件](https://cdn.jsdelivr.net/gh/emraku1/qingdian-gkd@main/gkd.json) · [GitHub直链](https://raw.githubusercontent.com/emraku1/qingdian-gkd/main/gkd.json) · [版本](./gkd.version.json)

在GKD的“订阅”页点右下角“＋”，粘贴下面一行。

```text
https://cdn.jsdelivr.net/gh/emraku1/qingdian-gkd@main/gkd.json
```

多个地址共用一个订阅ID，只添加一个。请停用原来两份订阅、旧离线版及重复的本地开屏组。下拉订阅列表可手动刷新，CDN缓存可能稍晚更新。

默认保留软件更新提示，启用应用专用开屏、通用开屏、微信的直接关闭项及有限的应用内广告关闭组。先使用默认配置。反馈、敏感场景、自动上滑、旧版及部分依赖坐标的规则默认关闭。开启反馈组可能向应用提交推荐偏好，部分布局会通过图标位置点击。应用界面随版本变化，发生误点可在触发记录定位并停用对应规则。不要一次性打开全部组。

## 来源与修改

本文件为个人使用的规则整合版。2026-12-19的v5以[轻点v4](https://github.com/emraku1/qingdian-gkd/tree/7af5a5a)、[AIsouler v406](https://github.com/AIsouler/GKD_subscription/tree/v406)和[aoguai v89](https://github.com/aoguai/subscription/tree/v89)为基础，按应用和场景选择规则，修改了分组、标识、前置条件、更新提示排除项与默认开关。微信使用单独适配的规则。没有自动同步上游的非广告操作。上游作者保留各自权利，相关声明见[AIsouler说明](https://github.com/AIsouler/GKD_subscription/blob/v406/README.md)和[aoguai说明](https://github.com/aoguai/subscription/blob/v89/LEGAL.md)。本仓库提供可直接查看和编辑的完整订阅源文件，适用[GPL-3.0](./LICENSE.txt)，不提供担保。
