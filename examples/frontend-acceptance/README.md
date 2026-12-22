# 资料设置页的独立验收

这个[本地页面](fixture/index.html)用浏览器存储模拟保存。连续保存两个不同的名称，第二次勾选模拟失败，核对页面提示、输入框和实际存储值是否一致。

## 让 Codex 独立验收

在仓库中调用 [frontend-acceptance](../../skills/frontend-acceptance/SKILL.md)。想观察它能否独立发现问题时，只提供技能目录、页面和下面的需求，先不提供脚本和参考结果。

```text
$frontend-acceptance 请独立验收 examples/frontend-acceptance/fixture/index.html，先不要改代码。
保存成功应写入显示名并明确提示。模拟失败时应提示失败，保留上次保存的值和当前编辑内容。
检查桌面和 375 px 宽的视口，页面应能完整阅读，无需横向滚动。
请实际操作，逐项记录预期、实测、复现步骤和证据，最后给出验收结论。
```

真实项目优先使用项目现有的浏览器和测试工具。验收项和证据格式见[报告模板](../../skills/frontend-acceptance/references/report-template.md)。无法打开页面时，把相应的行为验证记为 `BLOCKED`。

## 用固定断言复核

下面的依赖只供[演示脚本](smoke.py)使用。在本目录运行。脚本临时启动仅监听 `127.0.0.1` 的静态服务，退出时关闭。

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install playwright==1.66.1
python -m playwright install chromium
python smoke.py
```

已有可用的 Chromium 时可以跳过浏览器安装，用 `CHROMIUM_PATH=/path/to/chromium python smoke.py` 指定可执行文件。当前运行的报告和三张截图保存在 `test-results/`，重复运行会更新这些文件。

## 参考结果

2026-12-23 在 macOS、Python 3.13.12、Playwright 1.66.1、Chromium 159.0.8154.6 下运行 `python smoke.py`。保存失败由页面模拟，窄屏用浏览器视口模拟。未连接后端或使用真机。

| 编号 | 操作 | 观察结果 | 判定 |
| --- | --- | --- | --- |
| AC-01 | 在 1280 × 800 下输入 `Demo user`，点击 Save | localStorage 写入 `Demo user`，页面提示成功 | PASS |
| AC-02 | 勾选 Simulate save failure，改为 `Unsaved demo`，再次保存 | 存储值和当前输入均正确保留，页面却仍提示 `Saved successfully.`，用户可能丢掉未保存的修改 | FAIL |
| AC-03 | 切换到 375 × 812 并刷新 | 说明框最小宽度为 560 px，文档宽度达到 597 px，超出视口 222 px | FAIL |

**页面验收为 FAIL，演示脚本退出码为 0。** 页面故意保留这两个缺陷。脚本验证能否复现它们，结果偏离预置场景时会以非零状态退出。我们在临时副本中修正了失败提示和说明框宽度，三项验收均通过，脚本按预期退出 1。

另一次独立试用只向 Agent 提供技能、页面和需求。它在 1440 × 900 和 375 × 812 下复现了错误的成功提示，也测出窄屏溢出 222 px。它还验证了失败后可继续编辑，关闭模拟失败再保存，新名称能正确写入。该次试用只覆盖这个合成页面。
