# monitor-theme-luminaplus

LuminaPlus 是为 [monitor](https://github.com/monitor-probe/monitor) 移植的独立公开状态主题，保留原版 LuminaPlus 的高信息密度卡片、响应式布局、资源图表、流量统计、资产统计和背景外观能力。

本项目基于 [Komari-Theme-LuminaPlus](https://github.com/shanyang242/Komari-Theme-LuminaPlus) 移植，并继续遵循 MIT 许可证。

本仓库维护与发布地址：[xiaoxiong996/Monitor-Theme-LuminaPlus](https://github.com/xiaoxiong996/Monitor-Theme-LuminaPlus)

上游项目：[kure29/Monitor-Theme-LuminaPlus](https://github.com/kure29/Monitor-Theme-LuminaPlus)。本版本基于上游提交 `cbc6472fc7b1d707cc44d8863f6751b9ab606293` 修改，保留原作者署名及 MIT 许可证。

## 0.2.13 正式版 · suna

本次按维护者要求沿用 **0.2.13**，同步当前已授权发布的源码和安装包，替换之前同版本的旧发布、附件和标签。作者显示名为 **suna**，保留上游署名及 MIT 许可证。

- 未设置到期时间显示 **∞**；已有到期日期、长期、颜色和续费价格规则保留。
- **主题设置 → 首页巡检 → 离线节点保留在线显示**：默认关闭，必须手动开启并保存。有最后有效资源帧的离线节点显示在线，冻结最后收到的 CPU、内存、磁盘、带宽、运行时长和时间戳；关闭后恢复真实离线，重连后使用新数据。
- 卡片、详情指标和在线统计共用上述开关。最后资源帧缓存在当前浏览器、当前站点，刷新可恢复；没有有效记录的节点无法恢复未收到的数据。此开关不改变服务端真实状态或历史探测结果。
- 流量重置读取独立字段 `traffic_reset_day`，保留「X天后重置／今日重置」，不再使用续费到期日。短月按计划日取月末；按浏览器本地日历日估算，实际时刻以服务端账单时区和重置时间为准。缺失或无效重置日不显示提示。
- 详情页 **「按日期和小时查看」**：选择年月日、开始和结束整点，支持 00:00–24:00；延迟、丢包、负载共享时间范围，负载保留实时模式。
- 时间面板默认收起，展开/收起保留输入及当前查询；日期、小时和按钮跟随当前亮色、暗色及自定义主题。
- 每台服务器可设置多个 **1–8760 整数小时**或 **1–365 整数天**快捷范围。固定 1 小时 / 4 小时 / 1 天 / 7 天，默认额外 30 天并选择最长档，兼容旧天数配置。
- 历史快捷配置入口：**主题设置 → 主页延迟检测 → 按服务器自定义显示 → 选择服务器 → 历史记录范围**。探测点与历史范围独立保存。
- 保留延迟/丢包上下图时间轴和游标联动、线路颜色同步，以及平滑和拖拽缩放修复。

从 [最新 Release](https://github.com/xiaoxiong996/Monitor-Theme-LuminaPlus/releases/latest) 下载 **`theme.tar.gz`**，在 monitor 后台主题管理上传并启用。**旧版同为 0.2.13，必须手动重新上传，不会作为更高版本自动更新。**

自动化验证：TypeScript、ESLint、生产构建通过，**64 个测试文件、537 项测试全部通过**；完整性和 SHA-256 见发布附件 `verification.json`。维护者已授权同步发布；本环境 Chrome 不可用，未执行自动化真实浏览器点击与视觉验证。

历史精度取决于服务端实际保留的数据。日期查询回溯后严格筛选所选区间；较早记录可能多小时汇总，界面显示真实采样间隔，无法恢复未保留的逐小时记录。日期模式不显示无法准确计算的累计丢包率。

![Monitor Theme LuminaPlus 预览](docs/images/monitor-theme-preview.png)

上图沿用上游预览图，未展示本次定制图表和时间面板。

## 当前能力

- 大卡片、小卡片、迷你卡片和列表四种节点视图
- monitor `/api/ws` 实时节点快照，断线时自动回退 HTTP
- CPU、内存、Swap、磁盘、负载、网络和连接数实时指标
- CPU、内存、磁盘和网络历史图表
- 多探测点 Ping 延迟与丢包历史图表
- 今日流量、速率历史和峰值统计
- 费用、账单周期、到期时间和资产统计
- 国家地区筛选、亮色/暗色外观、背景图片、桌面视频和环境动效
- 桌面、平板和移动端布局

## 当前限制

- monitor 目前没有公开标签字段，相应展示项在无数据时自动隐藏；节点分组和公开备注
  （monitor 1.3.2+，后台节点编辑里的「公开备注」）已支持，私有备注不会出现在公开页。
- monitor 不向匿名主题下发 IP 地址；本主题不依赖额外的 IP 信息插件。
- monitor 1.4.1 起历史接口提供 Swap、TCP/UDP 连接数和进程数，详情页会画出这几项的历史；
  更早的 hub 只显示实时值。Load 历史 monitor 仍未提供。
- 首页 Ping 与节点详情页都读取 monitor 后台分配给服务器的探测任务和历史；后台调整分配后，
  首页会自动同步。主题设置只调整显示顺序和按服务器筛选。
- 开启「后台未分配任务时显示模拟延迟」后，在线且未分配任务的节点会显示带「模拟」标记的数值；
  多线路模式默认匹配首页最多的可见真实线路数，也可在主题设置中固定为 1–24 条；
  没有可见真实线路时自动显示 1 条。模拟值不代表真实网络质量。

## 主题设置保存在哪里

新版 monitor 提供 `GET/PUT /api/themes/LuminaPlus/config`。站长登录后在主题设置页保存，
配置写入 hub 数据库；所有设备和访客读取同一份配置，更新或重装主题不会清除它。
`PUT` 需要已安装 LuminaPlus 且保持登录。保存失败会在设置页显示接口错误，不会假报成功。
主题配置暂时无法读取时，公开页面会先用默认外观展示并每 30 秒重试；设置页会阻止保存，
避免把未知的旧配置覆盖掉。私有站点的匿名访客会直接看到登录入口。

旧版浏览器 `localStorage` 和手工放置的 `theme-settings.json` 不再作为配置来源，也不会覆盖
monitor 数据库中的设置。主题设置页不再提供旧版配置迁移入口。

## 开发

准备一个运行在 `127.0.0.1:9911` 的 monitor hub：

```bash
npm ci
npm run dev
```

Vite 会把 `/api` 和 WebSocket 请求代理到 hub。

提交前运行：

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## 打包与安装

生成 monitor 可安装的主题包：

```bash
npm run package
```

产物为仓库根目录下的 `theme.tar.gz`，内部结构为：

```text
dist/
theme.json
preview.png
```

在 monitor 后台的「主题」页面上传 `theme.tar.gz`，然后选择 LuminaPlus。

后台卡片上的作者、版本和「源码」链接都来自 `theme.json`；卡片右侧的刷新按钮会读取
`url` 指向仓库的最新 release，从中取 `theme.tar.gz` 更新（版本号与 release tag 相同则跳过）。
发布新版本：改 `theme.json` 与 `package.json` 的 `version`，提交后推送 `vX.Y.Z` tag，
`.github/workflows/release.yml` 会自动打包并创建 release。
tag 必须与 `version` 一致（`v1.2.3` 对 `1.2.3`），否则工作流会直接失败、不发布。

也可以手动解压到 hub 的主题目录：

```text
<themes-dir>/LuminaPlus/
├── theme.json
├── preview.png
└── dist/
    └── index.html
```

## 自定义背景资源

把图片或视频放入 `public/assets/`，重新执行 `npm run package`，然后在主题设置中填写 `/assets/<文件名>`。

桌面视频建议使用短循环、无音轨的 H.264 MP4 或兼容 WebM。触屏设备、窄屏、减少动态效果和省流量模式会自动使用背景图片。

桌面端与移动端背景图互为回退：只填一侧时另一侧使用同一张图，同一个背景在手机和电脑上都会生效；
两端都填则各用各的。

### 背景遮罩（压暗/提亮背景，保护眼睛）

主题设置第 3 节有「浅色模式遮罩」和「深色模式遮罩」两个 0–100 的输入框：它在背景图或桌面视频
之上叠一层主题底色（`--bg-0`），深色模式压暗、浅色模式提亮，默认 0（不加遮罩，与升级前一致）。

- 深色模式背景图偏亮时，40%–70% 比较合适；100% 等于完全盖住背景图。
- 卡片透明度低于 95 时会自动叠加一层可读性遮罩，此时最终浓度取两者中较大的一个，不会叠加成双倍。
- 遮罩写在 `<html>` 的 `--bg-scrim` 上：图片层（`body::after`）和视频层（`.background-video-scrim`）
  共用它，所以视频背景同样会被压暗。首帧遮罩由 `index.html` 的内联脚本从背景缓存里直接恢复，
  不会出现"先亮一下再变暗"。

## 费用与账单周期

续费价格按 monitor 后台的付款周期展示与摊销，识别 `monthly` / `quarterly` / `semiannual` /
`yearly` / `biennial` / `triennial` / `once`，monitor 1.3.1 起的任意月数 `<n>m`（如 `18m`
显示成 `/18个月`，`60m` 显示成 `/5年`），以及对应的中文写法与天数（30 / 90 / 180 / 365 /
730 / 1095）。三年付会显示成 `¥1,095/3年` 并按 36 个月摊销，而不是当成一年。

货币与 monitor 后台一样按 zh-CN 写法显示，符号或代码在数字前：`¥48`、`US$18`、`HK$38`、
`JP¥1,200`、`SGD 12.50`。旧数据里不是三字母代码的货币（如 `$`、`港币`）照原样显示。

## 延迟与丢包从哪里来

- 线路顺序跟随 monitor 后台「延迟」页的拖拽顺序（monitor 1.3.1+），首页卡片、详情页图例
  和配色都按这个顺序；主题设置里的全局优先顺序和按服务器自定义仍然优先。

- 数据来自 monitor 的 Ping 记录：由**节点上的 agent 主动连接探测目标**测出的往返时间，
  不是从"三网"一侧去测节点，所以和其他从探测端测量的监控（比如 Cloudflare Workers 探针）
  数值天然不同。
- 卡片上的延迟是最近一分钟桶的中位数，按探测任务的间隔刷新（`interval` 秒，最低 10 秒）；
  任务目标不通时 monitor 存 `-1`，主题显示"无样本"并把这段时间计入丢包。
- **首页自动显示后台当前分配的任务**，无需在主题里重复绑定。开启多线路模式后，大卡片和
  小卡片显示每台服务器的全部已分配任务，数量不限；全局优先顺序只调整排列，未列出的任务
  仍会显示。按服务器自定义时，可以选择显示任意数量的已分配任务并调整顺序，未选的任务会
  隐藏。迷你卡片和列表默认显示后台首条任务，也可以为节点指定一条优先显示的任务。
  后台撤销的任务不会继续出现在首页；没有分配任务的服务器不显示多线路 Ping 区域。
- 丢包率取 monitor 给出的**窗口丢包率**（响应里的 `loss`）。逐桶的 `loss` 是桶内百分比、
  分母已经丢了，平均它们会低估丢包，所以主题不再自己平均。
- hub 同时只允许 4 个历史查询（`HISTORY_GATE`），超出的请求会返回 503。主题会把同一节点同
  一窗口的并发请求合并成一次，并在 503 时短暂退避重试，避免多任务/多节点时整块图表显示
  "加载失败"。

## 致谢

- [shanyang242/Komari-Theme-LuminaPlus](https://github.com/shanyang242/Komari-Theme-LuminaPlus)
- [stqfdyr/komari-theme-Lumina](https://github.com/stqfdyr/komari-theme-Lumina)
- [monitor-probe/monitor](https://github.com/monitor-probe/monitor)
- [monitor-probe/monitor-theme-default](https://github.com/monitor-probe/monitor-theme-default)

## 许可证

MIT。分发修改版本时请保留原项目及本项目的版权和许可声明。
