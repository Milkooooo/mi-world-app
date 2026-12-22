# 米の世界 · 安卓 App

把「米の世界」从浏览器里的网页，变成能单独安装在手机上的 App。

## 现在是阶段 0：独立外壳

| 做了什么 | 为什么 |
|---|---|
| 用 Capacitor 把界面装进安卓安装包 | Supabase 已不允许边缘函数托管网页（会被强制改成纯文本 + 沙盒），原来的网页入口全都打不开了。装进安装包后，不再需要任何网页托管 |
| 安装包自带一份界面（打包时自动拉云端当前启用的版本） | 断网、云端出问题时也能打开 |
| 启动后在后台检查云端 `app_releases` 的启用版本，新版本下载到手机后提示切换 | 界面更新继续走云端热更新，不用每次重装 |
| 云端界面启动报错，或几秒内没渲染出页面，就自动退回自带版本，并把坏版本屏蔽 12 小时 | 发错版本不会把 App 弄得打不开 |
| 安装包本身有新版时，App 里弹「下载安装」，下载后校验包名、版本号、签名，再调起系统安装界面 | 原生那层的更新也不用再开浏览器 |
| 界面不钻到状态栏、手势条底下，两条系统栏颜色跟随星夜 / 云笺主题；返回键按“关弹层 → 回首页 → 退到后台”的顺序处理 | 像原生 App 一样顺手（安卓 15 起应用强制全屏绘制，这一步必须外壳来做） |

外壳只负责启动和更新，**不读写任何创作资料**。登录、同步、离线快照、编辑都由界面包自己完成，数据库结构一个字没动。

## 阶段 1 进行中：React 新界面（`ui/`）

新界面打成和旧界面同样格式的界面包，外壳直接就能跑。本机登录状态和档案缓存跟旧界面共用，切换时不用重新登录。进度和功能对齐清单见 [docs/phase1.md](docs/phase1.md)。

新界面转正以前，所有人默认用的仍是旧界面（正式渠道）。新界面放在**测试渠道**：外壳 0.14.0 起会提示一次「试试看」，在新界面的「设置 → 界面版本」随时可以切回旧界面。外壳 0.14.1 起，新旧界面里**长按左上角「米の世界」**都能弹出界面版本切换（点过提示上的 × 也不影响）；升级外壳后之前点的 × 会失效一次。提交说明里带 `[测试版]` 推到 main，测试全部通过后会自动发布到测试渠道（只能写测试渠道，正式版不会被改动）。

## 目录

```
www/index.html            外壳页面（启动动画、更新提示）
www/shell.js              外壳逻辑：启动 / 热更新（正式 / 测试渠道）/ 兜底 / 状态栏 / 返回键
www/builtin/bundle.json   安装包自带的界面包（{version, html, css, js}）
android/                  Capacitor 生成的安卓工程
assets/                   图标与启动图源文件（八芒星）
scripts/fetch-builtin.mjs 打包前把云端启用版本更新进 www/builtin
scripts/check.mjs         打包前体检（含“钥匙文件不准进仓库”）
scripts/shell-smoke.mjs   外壳自动化测试（首次启动 / 新版本 / 断网 / 坏版本 / 返回键 / 系统栏 / 安装包更新）
android/app/src/main/java/com/miworld/archive/MiShellPlugin.java  原生小插件：系统栏上色、下载并安装新安装包、震动反馈（0.15.0 起）
supabase/functions/mi-world-apk/  云端安装包接口（已部署到 Supabase；改了要重新部署）
supabase/functions/mi-world-release/  云端界面版本接口（正式 / 测试渠道；已部署）
ui/                       阶段 1 的 React 新界面（Vite + TypeScript）
ui/src/data/              登录、续期、同步、本机档案缓存
ui/scripts/pack.mjs       把构建结果装成界面包 ui/dist/bundle.json
ui/scripts/ui-smoke.mjs   新界面自动化测试（假数据）
ui/scripts/shader-test.mjs 特效坏点检查（假装成最较真的手机显卡，逐层逐像素查）
ui/scripts/edit-smoke.mjs 提修改 / 拖动排序 / 分段和多选 / 参考图 / 联动卡共用图 / 卡片手感 / 招牌特效（普通画法 + 显卡画法）/ 时间线和资料柜 / 纵览模式的自动化测试（假数据）
docs/phase1.md            阶段 1 计划与功能对齐清单
docs/phase2.md            阶段 2 动效计划：十个仓库各自负责什么
docs/licenses.md          直接带着的第三方内容的许可全文
.github/workflows/android.yml  自动打包 APK
.github/workflows/ui.yml       新界面检查（类型检查 / 构建 / 冒烟测试）
```

## 怎么拿到安装包

**以后基本不用管**：
- 界面更新：打开 App 会自动下载，提示「新界面 X 已下载好 · 现在切换」。
- 安装包更新（只有原生那层变了才会有）：App 里提示「米の世界安装包 X 可以更新了 · 下载安装」。点一下就下载，下载完会调起系统安装界面。第一次会让你在系统设置里允许「米の世界」安装应用，允许后返回 App 会自动继续。资料和登录都会保留。

**打包和发布**（GitHub Actions 自动完成）：
- 每次推送：打好的 APK 放在这次运行的 **Artifacts** 里（保留 30 天）。
- 提交说明里带 `[发布]`，或在 Actions 页面手动运行并勾选“发布”：发布到 **Releases**，同时上传一份到云端存储桶 `mi-world-apk`，App 里就会提示更新。
  上传不用任何口令：用 GitHub 签发的一次性身份证明（OIDC），云端接口只认本仓库 main 分支。

第一次安装只能从 Releases 下载。安卓会问“是否允许安装未知来源应用”，允许即可。
新 App 和旧的浏览器版存储是分开的，第一次打开需要重新登录一次，之后的离线快照都存在 App 里。

## 签名钥匙

正式包用同一把钥匙签名，手机才能覆盖安装更新。

钥匙以**加密包**的形式放在 `signing/mi-signing.tgz.enc`（AES-256-CBC，PBKDF2 60 万轮）。没有解锁口令，这个文件就是一堆乱码。打包时用仓库 Secret 里的口令（就是钥匙库密码）解开：

| Secret | 内容 |
|---|---|
| `MI_SIGNING_UNLOCK` | 钥匙库密码（32 个字符；多带空格、换行或说明文字也能认出来） |

也可以不用加密包，改填四个 Secret：`MI_KEYSTORE_BASE64`、`MI_KEYSTORE_PASSWORD`、`MI_KEY_ALIAS`、`MI_KEY_PASSWORD`。两种都没配时只会打调试包。

解锁口令和钥匙原件的备份由仓库主人自行保管，**仓库里永远不放未加密的钥匙文件**（`npm run check` 会拦 `.jks / .keystore / .p12 / .pem`）。
如果口令泄露：换一把新钥匙重新加密即可，但已安装的旧版需要卸载重装一次。

## 本地开发

```sh
npm ci                     # 需要 Node 24（Capacitor 9 的要求）
npm run test:shell         # 外壳测试，加 -- --live 再测一次真实云端下载
npm run check
npx cap sync android       # 之后可用 Android Studio 打开 android/

cd ui && npm ci            # 新界面
npm run dev                # 浏览器里预览（连真实云端，用自己的账号登录）
npm run typecheck && npm run build && npm test
```

## 路线图

- **阶段 0**（已完成）：独立外壳 + 云端热更新 + 离线兜底 + App 内更新安装包
- **阶段 1**（进行中）：Vite + React + TypeScript 重写界面，保留全部现有功能和数据结构
- **阶段 2**（进行中，2A 和 2B 卡片互动已上测试版）：动效与互动（Motion、anime.js、Konva 关系星图 / 世界线地图、two.js 氛围背景、lottie 微交互、affectui 组件与归档审批卡片），见 `docs/phase2.md`
- **阶段 3**：用 Remotion 从资料库生成章节预告、人物出场卡等视频
