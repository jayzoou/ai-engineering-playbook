# AI Engineering Playbook

从前端走到全栈的一套中文开发实践。适合接手已有项目、跨前后端实现需求和验证交付。每条建议都尽量配一个能检查对错的例子。

**第一次用**　读 [七个判断](handbook/method.md)，复制 [需求卡](templates/feature.md)，沿着 [完整流程](workflows/new-feature.md) 做一次。只想跑代码，可以直接进 [订单实验室](examples/order-management/README.md)。

| 今天要做的事 | 从这里开始 |
| --- | --- |
| 新项目怎么向 AI 交代上下文 | [接入指南](handbook/environment.md) · [项目约定示例](templates/agents/fullstack.md) |
| 有设计稿，想让 Codex 完成功能 | [前端六阶段指令和验收表](handbook/frontend.md) |
| 页面已实现，想独立核对交互、失败提示和窄屏布局 | [前端验收示例](examples/frontend-acceptance/README.md) · [报告模板](skills/frontend-acceptance/references/report-template.md) |
| 要评审一个方案 | [技术方案模板](templates/technical-design.md) |
| 从前端接手服务端开发 | [Node.js 与 Python 实操指南](handbook/backend.md) |
| 修 Bug、重构或准备发布 | [按任务选择验证方法](workflows/maintenance.md) |
| 提测和上线 | [提测模板](templates/qa-handoff.md) · [发布记录](templates/release.md) |
| 复现异步请求或数据库冲突 | [最小竞态实验](cases/request-race-condition/README.md) · [全栈验收证据](examples/order-management/verification.md) |

## 直接试一次

用 Node.js 22 执行 `node cases/request-race-condition/order-filter.test.mjs`。加上 `--naive` 运行同一组用例，观察旧实现如何失败。这个最小实验无需依赖。

完整项目用 Vue 3 + TypeScript、Fastify 或 FastAPI、PostgreSQL 17。配置独立演示库后，在示例目录执行 `node check.mjs`，重跑类型生成、构建、数据库、HTTP 和浏览器回归。使用虚构身份，勿暴露到公网。

## 将 Skill 带到项目

| 本地工作方法 | 何时用 |
| --- | --- |
| [requirement-review](skills/requirement-review/SKILL.md) | 逐项对照需求和实际行为 |
| [technical-design](skills/technical-design/SKILL.md) | 追踪旧代码、权衡实现 |
| [figma-implementation](skills/figma-implementation/SKILL.md) | 从设计映射到组件并走查 |
| [development-self-test](skills/development-self-test/SKILL.md) | 按业务结果挑选测试 |
| [frontend-acceptance](skills/frontend-acceptance/SKILL.md) | 在浏览器里独立复核前端需求，附复现证据和验收结论 |
| [qa-handoff](skills/qa-handoff/SKILL.md) | 提测前区分证据和盲区 |

先阅读内容。可以直接提供要用的 SKILL.md 路径，也可以用 Python 3.9+ 在本机按项目链接。默认预览，加 `--apply` 才在目标项目的 `.agents/skills` 建立指向本仓库的符号链接。已有同名文件会停止，不覆盖。链接仅适用于本机，请勿把机器相关的绝对链接提交给团队。本仓库内的相对链接随仓库一起维护。

```sh
python3 scripts/link_skills.py /path/to/project
python3 scripts/link_skills.py /path/to/project --apply
```

在 Codex 中可明确请它“用 requirement-review 先只读对照这张工单和当前实现”。不需要搬走整套流程。准确、简短的仓库说明和可运行的测试往往更有用。

## 更新方法

记录问题、复现、修复和未覆盖项。可重复执行的规则优先做成脚本或测试。确实需要跨场景判断的重复工作才更新 Skill。参见 [变更记录](CHANGELOG.md)。
