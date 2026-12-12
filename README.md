# SPIRE // MINISTRY DOSSIER · 尖塔密档控制台

面向《Spire: The City Must Fall》TRPG 的纯前端实时 GM 中控台（中英双语对照）。所有角色档案、备团笔记与 Gemini API Key 均严格保存在本地浏览器（`localStorage` + `IndexedDB`），无需部署后端服务器。

An unofficial, bilingual (CN/EN) live GM cockpit for **Spire: The City Must Fall** (Resistance System). 100% client-side static web app with local persistence (`localStorage` + `IndexedDB`) and BYOK (Bring Your Own Key) native Gemini integration.

---

## 核心功能 / Features

- **TRACKER · 实况追踪台**：
  - 系统内置交互骰盘（Live Dice Tray），支持 `+d3` / `+d6` / `+d8` 压力骰与 `d10` 恶果骰实时掷骰与命中判别。
  - 五维抗性（Blood 血肉 [含 Armor] / Mind 心智 / Silver 银币 / Shadow 暗影 / Reputation 声望）、免费抗性槽（Free Slots）与尖顶菱形总计压预警。
  - 恶果触发后按 `Minor -3 / Moderate -5 / Severe -7` 自动分配清压并支持逐项微调；内置 45 条双语本地标准恶果表。
- **AI 动态恶果 & 二阶段 Review**：
  - 默认使用 `gemini-3.5-flash-lite` 结合特工密档摘要、场景/挑战标签与一句话短语极速生成 3 种风味恶果。
  - 支持二阶段调用 `Gemini 4 Hydrogen` 或 `Gemini 3.8 Flash` 进行 **Review & Improve** 深度润色与对比还原。
  - 内置 Spire 世界观专属 System Instructions（可编辑）、高自由度 Temperature 调节（默认 `1.25`）及全项 `BLOCK_NONE` 安全设置开关。
- **WORKBENCH · 遭遇 / 即兴 / 备团密档**：
  - **冲突敌人**：内置预设敌人卡片、点格扣减抗性、装备词条悬停双语释义。
  - **即兴生成**：本地词表秒抽高等精灵贵族面具、街头线人、谣言与教团钩子，支持 AI 扩写并一键转为敌人卡片。
  - **备团笔记（IndexedDB）**：支持上传 `.md` / `.txt` / `.json` / `.pdf`（≤15MB）或在线新建 Markdown 笔记，自动注入 Gemini 1M 上下文窗口。
- **`Ctrl+K` 全局速查**：毫秒级模糊检索双语装备词条、技能、领域与核心规则。

---

## 本地运行 / Local Development

```bash
npm install
npm run dev
```

---

## 部署到 GitHub Pages / Deploy to GitHub Pages

项目已配置 `base: './'` 与自动化部署工作流 [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)：

1. 在 GitHub 创建一个 **Public（公开）** 仓库并将代码推送至 `main` 分支：
   ```bash
   git init
   git add .
   git commit -m "chore: initial Spire GM Cockpit"
   git branch -M main
   git remote add origin https://github.com/STwho/spire-gm-cockpit.git
   git push -u origin main
   ```
2. 打开 GitHub 仓库页面 → **Settings → Pages → Build and deployment** → 将 **Source** 选为 **GitHub Actions**。
3. 等待 Actions 运行完成，即可通过 `https://stwho.github.io/spire-gm-cockpit/` 访问。

> **私有仓库备选方案**：若希望仓库保持 Private，可将仓库直接连接至 **Cloudflare Pages** 或 **Vercel**（构建命令 `npm run build`，输出目录 `dist`），同样免费且每次 `git push` 自动上线。

---

## 隐私、数据迁移与 API Key 安全提示

- **本地数据隔离**：浏览器的 `localStorage` 与 `IndexedDB` 按域名隔离。从 `localhost` 迁移到 `github.io` 时，在顶栏点击 **导出 JSON**（自动携带所有纯文本备团笔记，并强制剥离 API Key），再到新网址点击 **导入 JSON** 即可无缝搬家（PDF 文件需在备团笔记页重新拖入）。
- **Key 白名单建议（HTTP Referrer）**：虽然 Key 仅保存在你自己浏览器的 `localStorage`（并支持在设置弹窗一键「清空 Key」），仍建议在 Google Cloud / AI Studio 中为该 API Key 设置 **Website (HTTP Referrer) 限制**（例如仅允许 `https://stwho.github.io/*` 与 `http://localhost:5173/*`）。

---

## 免责声明 / Disclaimer

本项目为非官方粉丝自制辅助工具，仅包含简明双语规则摘要与自拟示例数据。  
*Unofficial fan-made GM utility for **Spire: The City Must Fall** by Rowan, Rook and Decard.*
