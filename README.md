# Alan 的运动记录

[打开主页](https://xsoway.github.io/alan-running-page/) · [Actions](https://github.com/xsoway/alan-running-page/actions) · [上游中文文档](README-CN.md)

基于 [running_page](https://github.com/yihong0618/running_page/tree/2a31171)，保留 MIT 许可。默认使用中文深色仪表盘，初始活动为空。头像、目标和地图可在 `config.yml` 调整。

使用 Node 24 和 pnpm 8.9.0。执行 `pnpm install --frozen-lockfile` 后用 `pnpm dev` 预览。用 `PATH_PREFIX=/alan-running-page pnpm build` 构建。推送到 main 自动发布 GitHub Pages。

## 启用运动同步

当前仓库使用 Keep（`RUN_TYPE=keep`），默认同步跑步。在 [Actions Secrets](https://github.com/xsoway/alan-running-page/settings/secrets/actions) 分别新增 `KEEP_MOBILE`（手机号）和 `KEEP_PASSWORD`（登录密码）。缺少任一项会跳过同步。配置后可以直接执行第 3 步。

**这是公开仓库。** 启用后，活动 JSON、统计图和运动数据库会进入公开 Git 历史，可能包含精确路线和时间。先确认可公开范围。不要提交密码、令牌或私密轨迹。

1. 按上游中文文档选定平台，在 [Actions Secrets](https://github.com/xsoway/alan-running-page/settings/secrets/actions) 配置对应凭据。
2. 在 [Actions Variables](https://github.com/xsoway/alan-running-page/settings/variables/actions) 添加 `RUN_TYPE`，值按平台填写，例如 `strava`、`garmin_cn` 或 `keep`。
3. 从 Actions 手动运行 Run Data Sync，检查活动和部署结果。之后每天 UTC 00:00（北京时间 08:00）计划同步。删除变量或设为 `pass` 可暂停。

## 路线地图

首页和轨迹墙共用地图。高德 JS API 2.0 优先，未配置或加载失败时切换到 MapLibre GL JS + CARTO。底图无法访问或浏览器不支持 WebGL 时，仍可查看仅轨迹视图。地图下方可手动切换和重试。

- 在 Actions Secrets 设置 `AMAP_KEY`（Web 端 JS API Key）。更新后重新运行 Publish GitHub Pages。浏览器可以读取此 Key，请在高德控制台限制域名为 `xsoway.github.io`。
- 需要安全代理时，在 Actions Variables 设置 `AMAP_SERVICE_HOST` 为代理的 HTTPS 地址（含 /_AMapService）。安全密钥仅放在代理服务器。请勿把安全密钥写入仓库或 Vite 变量。
- 本地预览可用根目录已忽略的 `.env` 配置 `VITE_AMAP_KEY` 和可选的 `VITE_AMAP_SERVICE_HOST`。不配置时使用 CARTO。
- Keep 导入时已转为 WGS-84，只有高德显示时转换成 GCJ-02。切换地图不会改写活动记录。经典主题继续使用原地图组件。
