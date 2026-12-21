# 阶段 2：动效与互动

目标：把米の世界做成有动效、有互动的 App，同时不拖慢手机，也不让人头晕。
所有动效都受「设置 → 动效」管：完整 / 柔和 / 关闭。系统开了「减少动画」时默认是柔和。

## 十个仓库各自负责什么

| 仓库 | 用在哪 | 状态 |
| --- | --- | --- |
| motiondivision/motion | 页面切换（往里走从右滑入，返回从左）、底部导航和分栏的滑动高亮、卡片依次浮现、按下回弹、底部面板往下拖收起 | ✅ 2A |
| juliangarnier/anime（anime.js） | 标题逐字浮现、统计数字从 0 数上去、登录页星标一笔笔画出来 | ✅ 2A |
| jonobr1/two.js | 背景氛围层：星夜主题是会眨眼的星空、星座连线和流星；云笺主题是飘起的光尘。只引入画布渲染器和两种图形 | ✅ 2A |
| konvajs/konva | 项目「星图」：人物关系网、世界线网。拖动、双指缩放、点星看连线、点开档案 | ✅ 2A |
| flohoeller/affectui | 借鉴骨架屏流光写法（2A）；之后的待核对修改审批卡（decision-inbox）、修改历史（change-summary）、通知堆叠 | 🟡 部分 |
| airbnb/lottie-web | 收藏星星迸开、同步完成打勾、空状态小插画 | ⏳ 2B |
| createjs/tweenjs | 老式全局库，motion + anime.js 已覆盖它能做的事，不引入 | — 不用 |
| motion-canvas/motion-canvas | 阶段 3：程序化生成的讲解动画（世界线分叉演示） | ⏳ 阶段 3 |
| manimcommunity/manim | 阶段 3：离线渲染的数学风格动画素材（Python，不进 App 包） | ⏳ 阶段 3 |
| remotion-dev/skills | 阶段 3：Remotion 做章节预告、人物出场卡视频 | ⏳ 阶段 3 |

## 2A 已完成（界面 2.0.0-alpha.2）

- 动效强度设置：`mi_motion`（full / soft / off），根元素 `data-mi-motion`。
- 页面切换：AnimatePresence + 方向；每个页面拿自己那层路由（`RouteContext`），退场的旧页面不会闪成别的内容。
- 返回时回到离开时的滚动位置，往里走从顶部开始。
- 弹层：手机上是底部面板，按住顶部横条或标题区往下拖就收起；关闭有滑出动画。
- 星空背景：`ui/src/motion/Ambient.tsx`，约 30 帧、切到后台暂停、像素比最多 1.5。
- 星图：`ui/src/views/StarMap.tsx` + `ui/src/lib/graph.ts`（力导向布局，固定种子）。缩放只拉开距离，星星和字大小不变。
  感情类关系（CP、恋人、伴侣……）是粉色线；世界线网里主世界是大金星，分支是实线，关联是虚线。
- 测试：`npm test` 83 项，含星图、拖动收起面板、动效开关。

## 体积

| 库 | 压缩后 |
| --- | --- |
| motion（含布局动画） | 约 58 KB |
| konva（只引核心 + 4 种图形） | 约 38 KB |
| two.js（只引画布渲染器） | 约 32 KB |
| anime.js（按需） | 约 22 KB |

界面包整体压缩后约 257 KB（阶段 1 是约 90 KB）。只在换版本时下载一次，之后存在手机里。

## 第三方说明

- affectUI（MIT，© 2026 Florian Höller）：骨架屏「所有骨架共用一道流光」的写法参考了 `motion/shimmer-loader.tsx`。
- 其余库均为 MIT，按 npm 包引入，许可证随包分发。
