# dsh-market-hub · 插件市场汇

> 把 DeepSeek Harness 里所有已配置的插件索引汇成一个列表，按包名去重、一次搜完；点安装时用右下角浮窗，装插件的整个过程都不再挡住你的工作区。

[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

一个 DeepSeek Harness（DSH）Web 客户端插件。纯 JavaScript，无构建步骤，不注入后端逻辑。

---

## 界面

**浮窗安装**：装在右下角，安装期间照常用会话。下面是详情页的「安装中…」状态，左下角是浮窗开关：

![浮窗安装插件，不影响其他会话](https://raw.githubusercontent.com/fooying/dsh-market-hub/main/docs/screenshots/dock-installing.png)

**装完之后**浮窗变完成态，并提示关闭浮窗不会中断安装：

![安装完成](https://raw.githubusercontent.com/fooying/dsh-market-hub/main/docs/screenshots/dock-done.png)

**聚合发现**：多源合并去重，一个搜索框搜全部索引，分类胶囊可筛选：

![聚合发现列表](https://raw.githubusercontent.com/fooying/dsh-market-hub/main/docs/screenshots/list.png)

**插件详情**：来源事实、分类与标签、全部版本、详细介绍：

![插件详情](https://raw.githubusercontent.com/fooying/dsh-market-hub/main/docs/screenshots/detail.png)

## 它解决什么

DSH 自带的插件安装是**模态弹窗**：打开后整个工作区被遮住，装一个插件意味着你得停下手里的会话，盯着 pnpm 跑完。

同时，插件索引（market index）通常不止一个：官方精选、社区排行榜、第三方目录各有一份，每个索引在「发现」页里是独立的一屏，同一个插件可能被三个源收录，你只能逐个翻。

这个插件做两件事：

1. **聚合发现**：把所有已配置的索引合并、按包名去重，一个搜索框搜全部来源；分类、标签、来源、版本都在一处看。
2. **浮窗安装**：安装过程放在右下角的非模态浮窗里，可以拖动、可以最小化成状态胶囊，关闭浮窗也不会中断安装；你可以随时切回会话继续干活。

它**不新增索引格式**，也不自建插件目录——只读 Host 上已经配置好的索引（与官方「发现」页同一套数据）。

## 功能

- **多源聚合去重**：一个包一行；标出「N 源收录」，安装时选各源里最高的兼容正式版本（优先索引自己的 `defaultVersion`）。
- **一次搜索全部源**：关键词交给每个索引各自的模糊搜索，结果合并后统一排序。
- **排序**：最佳匹配、索引默认顺序、发布时间，以及各索引自己声明的排序键（如 stars / 下载量）；发布时间和排序键在**合并后统一排**，缺值的排最后，旁边可一键切换升降序。
- **分类筛选**：分类来自各索引声明的 `metadata.categories`；只向声明了该分类的源查询，没声明的源会灰掉并说明「已跳过」。
- **详情页**：作者、主页、源代码、软件包/注册表或仓库/提交/目录、发布时间、分类、标签、所属索引；「可选版本」逐版本安装；详细介绍按索引现读并轻量渲染。
- **浮窗安装**：进度、pnpm 输出、失败原因都在浮窗里；失败时会给出与官方一致的失败说法和「重试」；待批准的安装脚本可以直接「允许脚本并重试」。
- **跟踪内置弹窗的安装**：即使安装是从官方「发现」页的弹窗发起的，浮窗也会同步显示这条安装的状态与日志。
- **缓存与后台刷新**：本地快照先画后更；查询结果短时复用；页面空闲时后台刷新；打开「插件」页就会预热。
- **渐进加载**：按源边读边画，先回来的源先出内容；单源 20 秒超时、整轮 45 秒看门狗，不会无限转圈。

## 使用

```
插件页  ──▶  聚合发现  ──▶  搜索 / 分类  ──▶  点插件名看详情
                                                │
                                                └─▶ 浮窗安装 ──▶ 右下角浮窗（可最小化）
```

1. 打开左侧「插件」页，切到 **聚合发现** 标签。
2. 搜索关键词，或用顶部分类胶囊筛选；来源行显示每个索引读到了多少条，失败的源会标红。
3. 点插件名（或该行空白处）打开详情：字段与官方「发现」的详情页一致，另加逐版本安装。
4. 点 **浮窗安装**：右下角浮窗打开并开始安装。切回会话照样看得到它；`—` 最小化成胶囊，`×` 关闭（不中断安装），双击标题栏复位位置。
5. 浮窗打开或安装进行中时，侧边栏底部会出现一个同款图标，任意会话里都能展开/收起。
6. 也可以在插件页「添加插件」旁的小箭头里选 **浮窗安装插件…**，手动输入包名 / Git 地址 / 本地目录。

## 安装

前置条件：

- DSH `>=0.2.2-alpha.2 <0.4.0`（`package.json` 的 `engines.dsh` 声明；0.2.2-alpha.2 起的每一个已发布版本——0.2.2-alpha.2/alpha.3、0.2.2-rc.1…rc.5、0.2.3-alpha.1…alpha.4、0.3.0-alpha.1、0.3.0-rc.1…rc.4——都登记为兼容，实测于 `0.2.2-rc.5`、`0.3.0-rc.1` 与 `0.3.0-rc.4`；0.2.1 及更早未验证，按声明会被拒绝）；
- DSH Desktop，或带 Web 客户端的 profile；
- **已启用插件市场**（Host 侧提供 `pluginMarket` 服务）。本插件声明了对该命名空间的依赖，未启用时不会激活。

从本地目录安装（当前方式）：

```bash
dsh plugin --profile desktop add /path/to/dsh-market-hub
```

或者：插件页 →「添加插件」→ 选择这个目录。

发布到 npm 之后：

```bash
dsh plugin --profile desktop add dsh-market-hub
```

安装后刷新页面（⌘R / Ctrl+R）。

## 实现

四个纯增量挂载点（不改动、不替换任何官方界面）：

| Slot | 用途 |
|---|---|
| `plugins.tab` | 「聚合发现」标签页（排在官方「发现」之后） |
| `shell.overlay` | 右下角浮窗与最小化胶囊（整个层是 click-through，只有浮窗本身接指针事件） |
| `plugins.add.actions` | 「添加插件」菜单里的「浮窗安装插件…」 |
| `sidebar.footer.action` | 侧边栏底部的浮窗开关（仅在浮窗打开或安装中显示，避免挤占其他插件入口） |

用到的 Host 能力（全部是既有 Remote，没有自建后端）：

- `pluginManager.installBundle / cancelInstall / waitForInstall` —— 与插件管理页同一套安装通道；
- `pluginMarket.listIndexes / search / readEntryDetail` —— 读取已配置索引与详情文档；
- 事件：`plugin-manager/install-state`、`plugin-manager/install-log`、`plugin-manager/changed`、`plugin-market/changed`。

客户端零依赖：只用页面模块表里的 `react`，样式全部使用 `--dsw-alias-*` / `--dsw-radius-*` 主题 token，不引入任何 Harness Client 包，也不往 `document.body` 里塞东西。

代码分三块（都在 `client.js`）：

- `createDock`：浮窗状态机（安装/取消/重试/批准脚本/跟踪外部安装）；
- `createMarket`：聚合页的读取、合并、去重、分类、缓存与详情；
- `mergeListings` / `pickInstallVersion` / `renderMarkdown`：纯函数部分。

## 缓存与网络

| 存储键 | 内容 | 生命周期 |
|---|---|---|
| `dsh.market-hub` | 浮窗位置、上次安装源、启用勾选 | 长期 |
| `dsh.market-hub.market.v1` | 默认列表快照（最多 150 行，超过 1.5 MB 会去掉图标） | 10 分钟内视为新鲜 |
| `dsh.market-hub.market.used` | 是否用过聚合页（决定是否值得预热） | 长期 |

- 会话内每个「关键词 + 分类」的查询结果缓存 2 分钟；
- 页面空闲每 5 分钟后台刷新一次，窗口重新可见且缓存超过 10 分钟也会刷新；
- 打开「插件」页就开始预热，启动 4 秒后也会补一次（仅当用过且缓存过期）；
- 安装完成、插件变更会**绕过**本地缓存强制重读，已安装状态不会残留。

清缓存：浏览器控制台执行 `localStorage.removeItem('dsh.market-hub.market.v1')`，或清空该站点存储。

这些键里只放**界面状态和公开索引快照**（浮窗位置、上次安装源、启用勾选、插件条目与版本）。不保存凭据、令牌、会话内容、聊天记录或任何个人身份信息；没有任何数据被发送到本插件自己的服务器（插件没有服务器）。安全扫描会把 `localStorage` 的每一次使用列为 Info —— 对需要记住浮窗位置和做离屏缓存的界面插件，这是预期行为，不是漏洞；0 Critical / 0 Warning。

网络请求只发往你配置的索引 URL、npm 文件 CDN（读 npm 版本的详情）和对应 Git 仓库（读 git 版本的详情）；插件不收集、不上传任何本地数据。

## 边界与已知限制

- **不能替换官方安装弹窗**：它是 DSH 自带的模态界面，插件只能新增界面。浮窗是同一安装通道上的另一块界面。
- 每个源每个查询最多 60 条结果，结果多时用关键词缩小范围；分类条数是「当前页」的条数。
- 排序键（stars / 下载量这类）是在**已加载的这一页**上排序的，不是整库排名；发布时间则是由各源按时间取回后合并排序。
- 详情文档里的**图片不内嵌**，只保留替代文字；版本列表最多列 20 个。
- **更新不代劳**：已安装的包点「查看」跳到插件详情页，用那里的更新流程（更新要先卸载再安装）。
- 需要 Host 提供 `pluginMarket`；在完全没有插件市场的 profile 里，这个插件不会激活。
- 兼容性在 `package.json` 里声明：`engines.dsh` 为 `>=0.2.2-alpha.2 <0.4.0`，`peerDependencies` 标出 `@deepseek-ai/dsh`（`^0.2.0-rc.1 || ^0.3.0-rc.1`）；`dsh.compatibility.dshReleases` 逐一登记了 0.2.2-alpha.2 起至 0.3.0-rc.4 的每一个已发布版本（共 16 个，全部标为 compatible），其中 0.2.2-rc.5、0.3.0-rc.1、0.3.0-rc.4 做过实测。
- 只有中英文文案；其他语言回落到英文。

## 开发

无构建：`client.js` 是浏览器直接 `window.__ModuleLoader__.load(...)` 的模块，改完文件后在插件页把本插件关掉再打开（或刷新页面）即可生效。

```bash
node --check client.js          # 语法检查
node --check index.js
python3 -m json.tool package.json >/dev/null
```

目录：

```
client.js           # 客户端全部逻辑（浮窗 + 聚合页 + 详情）
index.js            # Host 半身（空实现，只声明 bundle 行）
cordis.patch.yml    # 插入一行 market-hub
locale/             # 显示用的 meta 文案（zh / en）
icon.svg            # 36×36 图标
docs/screenshots/   # README 里的界面截图
LICENSE             # MIT
```

## License

[MIT](./LICENSE) © 2026 fooying

---

## English

**dsh-market-hub** is a DeepSeek Harness web-client plugin. It adds an *All sources* tab to the Plugins page that merges every configured plugin index into one deduplicated list (search, categories, per-plugin details, all versions), and installs through a small floating dock instead of the modal install dialog — so you can keep working in a Session while pnpm runs. Closing the dock does not cancel the install, and installs started from the built-in dialog are followed in the dock too.

It adds four purely additive slots (`plugins.tab`, `shell.overlay`, `plugins.add.actions`, `sidebar.footer.action`), uses only the existing `pluginManager` and `pluginMarket` remotes, ships no build step, and imports no Harness client packages. Requires a profile with the plugin market enabled. MIT licensed.
