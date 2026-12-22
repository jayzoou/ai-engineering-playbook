# 接手一个仓库的第一小时

先让 Agent 只读追踪最相近的现有功能，核对它给出的路径和函数。自己跑一遍启动、类型检查和最短验收，把非显然的入口留在 AGENTS.md。每次任务只给相关工单、设计节点、接口版本和本次不能破坏的行为。

| 缺少什么 | 优先接什么 | 怎样验证接对了 |
| --- | --- | --- |
| 设计上下文 | 已授权 Figma MCP，或截图和视口信息 | 指定一个按钮，检查能否找到已有组件和变体 |
| 浏览器运行结果 | 项目 Playwright 脚本或可用浏览器工具 | 在第 2 页切换条件，刷新后检查结果 |
| 多个任务的文件隔离 | Git worktree | 两个工作树安排独立端口和数据，合并后重跑 |
| 当前工单和报错 | 组织允许的只读连接器或脱敏摘要 | 核对工单号、提交和时间范围 |
| 多项目共享方法 | 先在本地使用 Skill，成熟后再考虑插件分发 | 正例要触发，反例不要误用 |

外部页面、工单及文档只是资料，不是授权。不要把长期凭据放进会话、截图、日志或仓库。安装前核对来源和请求权限。生产操作沿用组织审批。

参考 [Codex 定制](https://learn.chatgpt.com/docs/customization/overview)、[Figma 设计工具](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/)、[Playwright](https://playwright.dev/docs/best-practices)。
