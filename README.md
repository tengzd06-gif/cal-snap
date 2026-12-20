<div align="center">
  <img src="public/icon-192.png" alt="拍卡 CalSnap 图标" width="96" />

  <h1>拍卡 · CalSnap</h1>

  <p><strong>零后端 · 纯本地 · 隐私优先的移动端 AI 饮食与健身食票 PWA</strong></p>

  <p>
    米纸 <code>#F7F2E7</code> × 票面 <code>#FFFDF8</code> × 墨 <code>#171512</code> × 印章红 <code>#E8482F</code>
  </p>

  <p>
    <a href="https://tengzd06-gif.github.io/cal-snap/">
      <img src="https://img.shields.io/badge/在线体验-GitHub_Pages-E8482F?style=flat-square" alt="Live Demo" />
    </a>
    <img src="https://img.shields.io/badge/React_19-TypeScript_5-171512?style=flat-square" alt="Stack" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-5E7A8A?style=flat-square" alt="Tailwind CSS v4" />
    <img src="https://img.shields.io/badge/PWA-Offline_Ready-F0B429?style=flat-square" alt="PWA" />
    <img src="https://img.shields.io/badge/WebAuthn-Face_ID_/_Passkey-171512?style=flat-square" alt="WebAuthn" />
  </p>

  <p>
    <a href="https://tengzd06-gif.github.io/cal-snap/"><strong>立即在线体验</strong></a> ·
    <a href="#界面预览">界面预览</a> ·
    <a href="#核心功能">核心功能</a> ·
    <a href="#技术栈与项目结构">项目结构</a> ·
    <a href="#本地开发与构建">本地开发</a>
  </p>
</div>

---

## 界面预览

> **「今日食票」设计语言**：暖米纸底 + 米白票面 + `2px` 浓墨描边 + 硬偏移阴影（`4px 4px 0 #171512`）+ 印章红唯一主色，让每天打开三五次的记录工具清晰、克制、有辨识度。

| 今日食票 | 饮食方案 | 问 AI 助手 | 我的与设置 |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/home.png" alt="今日首页" width="190" /> | <img src="docs/screenshots/diet.png" alt="饮食页" width="190" /> | <img src="docs/screenshots/ai-chat.png" alt="问 AI 页" width="190" /> | <img src="docs/screenshots/me.png" alt="我的页" width="190" /> |
| 剩余额度主角 · 齿孔票面 · 餐次字牌 | 食票方案卡 · 三色比例条 · 等比缩放 | 票据气泡 · 深度思考 · 上下文互通 | 盖章连胜卡 · 大字报分组 · 隐私锁 |

---

## 设计理念与界面结构

拍卡采用 **「今日食票」** 视觉语言——暖米纸底色（`#F7F2E7`）搭配米白餐票卡片（`#FFFDF8`）、浓墨黑边框与硬偏移阴影（`4px 4px 0 #171512`），以 **印章红（`#E8482F`）** 作为全站唯一主色贯穿底栏「拍」主钮、关键数字与倾斜印章。所有二级沉浸页面均支持 **左上角返回** 与 **左边缘右滑返回手势**（`EdgeSwipeBack`）。

| 入口位置 | 模块名称 | 核心能力 |
| :--- | :--- | :--- |
| **Dock 1** | **今日** | 剩余热量大数字食票、`ink/stamp` 能量条、碳/蛋/脂三列（`yolk / stamp / fat`）、快捷 `喝水 +250ml`、餐次字牌流水与左滑两段确认删除 |
| **Dock 2** | **饮食** | 3 套离线科学饮食模板 + 可编辑「我的方案」+ AI 多维度后台定制，支持参考热量与碳蛋脂等比缩放 |
| **Dock C** | **拍一餐** | 拍照或相册多图识餐 / 营养成分表识别、餐票确认弹窗（倾斜「AI 估算」红章、步进微调、`kJ → kcal` 换算） |
| **Dock 4** | **问 AI** | 独立流式对话页，**零重复调用**直接共享身体目标、饮食方案与今日实时数据，支持「极速直答 / 深度思考」分段切换 |
| **Dock 5** | **我的** | 盖章连胜票面、**14 枚 3D 翻面勋章陈列馆**、身体档案与 TDEE 离线推算、引擎配置与费用统计、JSON 备份、Face ID 隐私锁 |
| **首页顶栏** | **周报 & 打卡** | 7 天 / 30 天长票据趋势复盘、状态称号红印章与长图分享导出；日历切日补记 |

---

## 核心功能

### 1. 「今日」食票看板与微营养管理
- **唯一视觉中心票面**：突出展示今日剩余热量、能量条（已摄入 / 运动抵扣 / 净摄入）与碳/蛋/脂三列进度，超标时票面不变色，仅将大数字切换为印章红提示。
- **餐次字牌流水**：支持自定义 `HH:MM` 与餐次，食物有缩略图时直接占领左侧 `56px` 图位，否则显示 `早 / 午 / 晚 / 运` 醒目字牌；支持左滑两段式确认删除。
- **微营养与饮水详情**：点击主票面展开钠、钾、膳食纤维、添加糖参考上限及自定义 `ml` 饮水调节，并支持流式 AI 生成当日微营养简评（自动缓存复用）。

### 2. 「问 AI」营养助手与全站共享记忆
- **全站上下文自动互通**：无需重复报体重、目标或今日餐单，顶部小食票直观展示已共享的记忆项，可一键开关。
- **极速直答 / 深度思考切换**：日常问答默认极速直答省额度；复杂配比或训练恢复分析可切换深度思考模式。
- **高兼容流式引擎**：支持 OpenAI 兼容格式 SSE 流式输出，内置尾行缓冲兜底与非流式自动降级重试，并带呼吸红方块流式光标（尊重 `prefers-reduced-motion`）。

### 3. AI 拍一餐与科学饮食方案
- **多模态识图与成分表换算**：直接拍摄餐食或包装袋营养成分表（支持最多 3 张联合识图，自动将 `kJ ÷ 4.184` 换算为 `kcal`），兼容 Google Gemini、硅基流动 SiliconFlow 及任意 OpenAI 兼容 Base URL；支持烹饪标签二次重算与一句话手写估算。
- **模板库与自定义方案**：内置「16+8 轻断食」「高蛋白增肌」「碳循环（高/低/无碳日）」静态模板，支持将今日流水存为个人方案或新建空白方案自由增删食材。
- **等比缩放与 AI 异步定制**：修改参考总热量或任一宏量克数即可按主导营养素等比缩放全天份量；AI 定制向导支持后台生成，切页不中断。

### 4. 14 枚 3D 翻面勋章陈列馆
- **双系列图鉴 & 历史回溯**：
  - **连击征程（7 枚）**：破冰启程（1 天）→ 初燃微火（3 天）→ 一周稳住（7 天）→ 半月节奏（14 天）→ 习惯成型（21 天）→ 月度自律（30 天）→ 百日传奇（100 天）。
  - **拍卡高光（7 枚）**：慧眼识卡（AI 识图 ≥1 次）、识味大师（AI 识图 ≥10 次）、水润元气（单日饮水 ≥2000ml）、燃脂先锋（累计运动 ≥5 次）、晨光早安（记录早餐 ≥3 天）、高蛋白猎手（单日蛋白 ≥80g）、三餐自律（单日早午晚齐全）。
- **一章一形 + 3D 翻面**：已解锁徽章配 `ticket` 票面底座与倾斜 `stamp` 红日期小印章，未解锁仅徽章本体灰度并挂虚线红「待盖章」标签；详情页支持手指 3D 倾斜与轻点 180° 翻看米纸背板铭文，支持导出纪念长卡。

### 5. 隐私安全与本地存储
- **零后端本地架构**：无注册账号、无云端数据库、无广告追踪；记录与压缩缩略图仅保存于浏览器 `IndexedDB`，配置与目标保存于 `localStorage`，支持全量 JSON 导出导入迁移。
- **Face ID / 生物识别隐私锁**：支持调用系统 **WebAuthn（平台通行密钥）** 进行 Face ID / 指纹快速解锁，同时保留 4 位数字密码兜底。
- **AI 用量与费用透明**：本地统计输入 / 输出 Token 消耗与预估费用。

---

## 技术栈与项目结构

- **核心框架**：React 19 · TypeScript 5 · Vite 6 · Tailwind CSS v4（`@theme` 令牌层）
- **离线与 PWA**：`vite-plugin-pwa`（支持 iOS / Android 添加到主屏幕独立全屏运行）
- **数据层**：`IndexedDB` + `localStorage` + WebAuthn (`navigator.credentials`)

```text
cal-snap/
├── docs/screenshots/                 # README 界面预览截图
├── public/                           # 今日食票 PWA 图标 (SVG / PNG / maskable)
├── src/
│   ├── index.css                     # 「今日食票」Tailwind v4 @theme 令牌与动效
│   ├── components/
│   │   ├── CalorieDashboard.tsx      # 今日食票主看板与齿孔能量槽
│   │   ├── LogList.tsx               # 餐次字牌流水与左滑两段删除
│   │   ├── SnapReviewModal.tsx       # AI 识图餐票确认与步进微调弹窗
│   │   ├── DietPage.tsx              # 食票方案卡、我的方案与 AI 定制
│   │   ├── AIChatView.tsx            # 问 AI 票据对话页（极速 / 深度思考）
│   │   ├── MarkdownText.tsx          # 食票风 Markdown 排版渲染
│   │   ├── EntryModal.tsx            # 记一笔（食卡 / 运动 / 体重）
│   │   ├── NutritionDetailModal.tsx  # 微营养素、饮水与 AI 流式简评
│   │   ├── ReportModal.tsx           # 7/30 天长票据周报与分享图导出
│   │   ├── SettingsModal.tsx         # 「我的」大字报分组设置与身体档案
│   │   ├── StreakCard.tsx            # 盖章连胜票面与 12 周热力图
│   │   ├── MedalGalleryView.tsx      # 14 枚勋章陈列馆与纪念卡导出
│   │   ├── MedalBadge.tsx            # 异形 SVG 3D 倾斜与正反翻面勋章
│   │   ├── LockScreen.tsx            # Face ID / 生物识别与数字锁屏
│   │   ├── SplashScreen.tsx          # 冷启动印章开屏
│   │   └── EdgeSwipeBack.tsx         # 二级页面右滑返回手势容器
│   └── lib/
│       ├── ai.ts                     # 多模态识图、流式 SSE 与降级兜底
│       ├── aiContext.ts              # 全站 AI 共享记忆上下文汇总
│       ├── biometrics.ts             # WebAuthn Face ID / 指纹注册与校验
│       ├── streak.ts                 # 连续打卡、热力图与 14 枚成就回溯
│       ├── db.ts                     # IndexedDB 本地持久化读写
│       ├── storage.ts                # 设置、目标、隐私锁与方案存储
│       └── tdee.ts                   # TDEE 预算计算与方案联动
└── .github/workflows/deploy.yml      # GitHub Pages 自动构建发布
```

---

## 本地开发与构建

```bash
# 安装依赖
npm install

# 启动本地开发服务器
npm run dev

# TypeScript 类型检查
npm run typecheck

# 生产构建（输出至 dist/）
npm run build

# 本地预览生产包
npm run preview
```

---

## 免责声明

> 本应用提供的所有热量与营养素估算、TDEE 预算、饮食建议及 AI 分析内容仅供日常健康记录参考，不构成任何医疗诊断或临床营养处方；AI 识别存在一定误差，请以食品实际包装营养成分表为准。所有数据仅保存在当前设备本地，请定期通过「我的 → 本地数据与备份」导出 JSON 备份。
