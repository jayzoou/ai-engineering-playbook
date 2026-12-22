"""Exercise the local fixture and check that its two seeded defects are reproducible."""

import os
import platform
import threading
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from importlib.metadata import version
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "test-results"


def exercise(page):
    rows = []
    field = page.get_by_label("Display name")
    save = page.get_by_role("button", name="Save")
    status = page.get_by_role("status")

    def check(key, criterion, passed, observed, screenshot):
        page.screenshot(path=OUT / screenshot)
        rows.append((key, criterion, "PASS" if passed else "FAIL", observed, screenshot))

    def submit(name):
        field.fill(name)
        save.click()
        page.wait_for_function("!document.querySelector('#save').disabled")
        stored = page.evaluate("localStorage.getItem('acceptance-fixture-display-name')")
        return stored, status.inner_text()

    stored, message = submit("Demo user")
    check("AC-01", "保存成功，写入新名称并提示成功",
          stored == "Demo user" and message == "Saved successfully.",
          f"存储值 `{stored!r}`，提示 `{message}`", "desktop-success.png")

    page.get_by_label("Simulate save failure").check()
    stored, message = submit("Unsaved demo")
    retained = field.input_value()
    check("AC-02", "保存失败，提示失败并保留旧值与当前输入",
          "fail" in message.lower() and stored == "Demo user" and retained == "Unsaved demo",
          f"存储值 `{stored!r}`，输入 `{retained}`，提示 `{message}`", "failed-save.png")

    page.set_viewport_size({"width": 375, "height": 812})
    page.reload()
    width, viewport = page.evaluate("""() => {
        const doc = document.documentElement
        return [doc.scrollWidth, doc.clientWidth]
    }""")
    check("AC-03", "375 px 宽度下页面无横向溢出",
          width <= viewport, f"文档 {width} px，视口 {viewport} px", "mobile-overflow.png")

    # A different save failure should not count as reproducing the planted bug.
    false_success = (message == "Saved successfully." and stored == "Demo user"
                     and retained == "Unsaved demo")
    return rows, false_success


def report(rows, browser_version):
    failed = [key for key, _, state, _, _ in rows if state == "FAIL"]
    lines = [
        "# 资料设置页验收记录",
        "",
        "**FAIL**　未通过的必过项为 " + "、".join(failed) if failed else "**PASS**　所有必过项通过。",
        "",
        f"{datetime.now(timezone.utc).isoformat(timespec='seconds')} · {platform.system()} · "
        f"Python {platform.python_version()} · Playwright {version('playwright')} · Chromium {browser_version}",
        "",
        "在示例目录运行 `python smoke.py`，以本地 HTTP 服务打开 `fixture/index.html`。",
        "",
        "| 编号 | 验收条件 | 结果 | 实测与截图 |",
        "| --- | --- | --- | --- |",
    ]
    for key, criterion, state, observed, screenshot in rows:
        print(key, state, observed)
        lines.append(f"| {key} | {criterion} | {state} | {observed} [截图]({screenshot}) |")
    lines.extend([
        "",
        "## 复现步骤",
        "",
        "1. 在 1280 × 800 视口输入 `Demo user`，点击 Save，核对提示和 localStorage。",
        "2. 勾选 Simulate save failure，改为 `Unsaved demo`，再次保存，核对提示、存储值和输入框。",
        "3. 切换到 375 × 812，刷新后比较页面的 scrollWidth 和 clientWidth。",
        "",
        "本次只验证合成页面。保存失败由页面模拟，窄屏使用桌面浏览器调整视口。未连接真实接口或使用移动设备。",
        "这份记录来自固定断言，不能衡量 Agent 独立发现缺陷的能力。",
    ])
    (OUT / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def main():
    OUT.mkdir(exist_ok=True)
    handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT / "fixture"))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
                page = browser.new_page(viewport={"width": 1280, "height": 800})
                page.goto(f"http://127.0.0.1:{server.server_port}/index.html")
                rows, false_success = exercise(page)
                report(rows, browser.version)
                browser.close()
        finally:
            server.shutdown()

    # The command checks the demo, while the report judges the page.
    if not false_success or [row[2] for row in rows] != ["PASS", "FAIL", "FAIL"]:
        raise SystemExit("示例已偏离预置场景，请核对 test-results/report.md。")
    print("示例验证通过，两个预置缺陷均已复现。页面验收结果为 FAIL。")


if __name__ == "__main__":
    main()
