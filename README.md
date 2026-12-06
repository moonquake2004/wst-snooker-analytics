# WST Snooker Analytics

基于 WST 官方数据的斯诺克职业赛场分析与 AI 胜率推演看板。

- 在线访问（GitHub Pages）：https://moonquake2004.github.io/wst-snooker-analytics/
- 备用镜像（Netlify）：https://wst-snooker-analytics.netlify.app/

## 核心功能

- **世界排名与球员全维画像**：覆盖 128 名职业球员的官方排名、赛季/生涯奖金、胜率、局胜率、单杆破百、平均出杆时间（AST）及生涯冠亚军历程。
- **实时赛事与奖金进度**：收录 169 站 2023–2027 赛季赛事与 9,590+ 场比赛，展示进行中赛事动态、横向轮次进度时间线，以及每站总奖金与冠亚军奖金标准。
- **H2H 交手对比**：支持任意两位球员历史交手统计、局分对比与五维能力雷达叠图。
- **AI 赛事预测与推理轨迹**：本地多因子定量推演模型，综合排名、交手、近 10 场状态、破百火力、出杆节奏与赛制长短计算胜率与比分，并展示可展开的推理步骤（Reasoning Trail）。
- **特色数据洞察**：包含快枪手 vs 磨王风格象限、中国军团专题看板、决胜局之王、十大爆冷战、单季/年终排名保级线及 147 满分杆编年史。
- **中英文双语切换**：界面与数据支持一键切换中文 / English。

## 技术栈

- 前端：React 18 + Vite 6 + Lucide Icons + 自定义 CSS（Blueprint 深绿金色主题）
- 数据管线：Python 3（从 WST 官方接口拉取排名与赛果，构建静态 JSON 与 CSV）
- 自动化部署：GitHub Actions + GitHub Pages + macOS launchd 定时同步

## 本地开发与手动刷新

```bash
# 安装依赖并启动开发服务器
npm install
npm run dev

# 联网拉取最新 WST 官方赛果并重建数据
python3 scripts/refresh_live.py

# 运行测试与生产构建
npm test
npm run build
```

## 每日早上 9:00 自动更新机制

为了解决 GitHub Actions 定时队列偶发延迟的问题，项目采用双保险自动更新：
1. **云端定时（GitHub Actions）**：在 `.github/workflows/update-snooker.yml` 中配置每天北京时间 09:00（01:00 UTC）主任务与 09:15（01:15 UTC）备用任务，自动拉取 WST 数据、提交并部署。
2. **本机定时（macOS launchd）**：通过 `scripts/auto_sync_and_push.sh` 与 LaunchAgent 在每天 09:00 本地执行拉取、提交并推送到 `main`，确保线上准点更新。
