# 订单实验室

同一份 Vue 页面、OpenAPI 和验收用例，两个可互换的本地 API。订单、身份均为虚构。点击身份按钮后，服务端创建进程内演示会话。**只用于本地教学，不提供生产身份验证**。请用空的专用库，不要接生产服务或公开端口。

## 1. 安装

在本目录操作。需要 macOS / Linux、Node.js 22.12+、npm、uv、Python 3.13、PostgreSQL 17（或 Docker Compose）。首次安装会下载依赖和浏览器。Linux 可能需要另装 Playwright 系统依赖。

```sh
npm ci
uv sync --frozen --python 3.13
npx playwright install chromium
```

## 2. 准备测试数据，任选一种

**Docker Compose**。需保留当前终端环境。密码只用于新建的隔离演示实例，请勿提交。初始化 SQL 仅在新数据卷上运行，已有实例不会重置。

```sh
export PGHOST=127.0.0.1 PGPORT=56127 PGUSER=playbook PGDATABASE=orders_lab
export PGPASSWORD="$(node -p "require('node:crypto').randomUUID()")"
docker compose up -d --wait
```

**本机已有 PostgreSQL 工具**。下面创建新的临时实例和私有套接字，不监听 TCP。使用非 root 账号，不要放进代码目录。保留 LAB 的值，稍后用于停库。

```sh
LAB=$(mktemp -d /tmp/order-lab.XXXXXXXX)
export PGHOST="$LAB" PGPORT=56127 PGUSER=playbook PGDATABASE=orders_lab
initdb -D "$LAB/db" --auth-local=trust --auth-host=reject -E UTF8 --locale=C -U playbook
pg_ctl -D "$LAB/db" -l "$LAB/log" -o "-k $LAB -h '' -p 56127" start
createdb orders_lab
psql -X -f database/schema.sql
```

## 3. 一次运行完整回归

```sh
node check.mjs
```

检查契约生成结果、类型与构建，运行最小竞态实验、打印 CSV 汇总。依次启动两个服务及 Vue，执行同一组接口、数据库和 Chromium 测试，最后停止所启动的 Web 进程。使用回环端口 4871、4287。保留最后一轮截图于 test-results/。测试写入临时订单并清理，依赖未改动的种子数据，请在手动取消种子订单前运行。

## 4. 手动体验

在设置好 PG 环境变量的终端运行 `npm run api`。也可以改用 `.venv/bin/python -m uvicorn server:app --app-dir backend-python --host 127.0.0.1 --port 4811`。仅选一个。另一终端在本目录运行 `npm run dev`，访问 [本机页面](http://127.0.0.1:4187)。切换后端后重新选择账号。

- 选择林遥，翻到第 2 页，点已付款，首行 #1016。复制链接后退出，用周宁打开同一地址，首行 #2016。两个账号都显示 6 笔。
- 搜索“录音笔”，再选已付款。没有匹配项。清空条件后，打开待付款订单的详情，可以取消。此操作持久写入本地测试库。
- 报表在设好 PG 环境变量的终端执行 `.venv/bin/python backend-python/report.py`，输出只包含各账号分状态的笔数和总分数额。需要保存时重定向到仓库外。
- 关闭开发服务用 Ctrl+C。临时实例用 `pg_ctl -D "$LAB/db" stop`。Compose 路径使用 `docker compose stop`，再次启动原容器用 `docker compose start` 并保持相同客户端密码。不要在有保留价值的数据库上执行清理。

## 查代码

[接口定义](contracts/openapi.yaml) → [页面](frontend/App.vue) → [Node](backend-node/server.ts) / [Python](backend-python/server.py) → [查询](database/list.sql) / [条件更新](database/cancel.sql)。接口改动后执行 `npm run types` 并检查生成差异。两套实现复用 SQL，业务行为的判断依据见 [验收记录](verification.md)。
