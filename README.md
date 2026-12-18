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
