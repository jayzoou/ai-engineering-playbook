# 第一次负责后端，我会从页面能核对的行为开始

## 先读再写

用两个不同权限的账号和一组已知 ID，定义相同 URL 应该返回什么。追踪请求入口、身份来源、参数解析、查询条件、排序、分页和最终响应。把“订单总数相同但归属不同”留作反例。详情和取消都要独立检查身份。

```text
先读接口规范和当前实现。对于每个查询参数，列出省略、非法值、重复值以及分页越界的实际行为。
用一个正常账号和另一个无权访问该记录的账号说明差异。
涉及写数据时先指出允许的初始状态、写入失败和重试的预期。
只在专用演示库操作，拿不准的规则单独列出。
```

## 看一条读路径

从 [OpenAPI](../examples/order-management/contracts/openapi.yaml) 看 `GET /api/orders`，再看 [SQL](../examples/order-management/database/list.sql)。账号来自会话。第 10 页可能为空但仍有 18 笔总数。把总数按当前身份与条件算准，再看是否值得按真实数据分布调整索引。不要拿 36 条样本估计生产性能。

## 从读到写

取消前先找会同时改这行数据的另一个动作。分别试先付后撤、两个会话同时撤、另一个用户撤。检查 HTTP 返回值和数据库终态。

- [条件更新](../examples/order-management/database/cancel.sql) 把身份和状态一起放入 UPDATE。只允许 pending 转为 cancelled。
- [测试](../examples/order-management/tests/api.test.mjs) 在 Read Committed 下控制两个连接的执行顺序。无条件更新会把支付方已提交的值改掉。带状态条件时影响 0 行。
- 状态不匹配和资源不可见处理不同。实际业务还需要明确幂等策略和审计。多表事务、外部支付和跨服务回滚请分别设计。

## 用同一组预期换语言

读 [Fastify 入口](../examples/order-management/backend-node/server.ts)，再看 [FastAPI 入口](../examples/order-management/backend-python/server.py)。不要只做逐行翻译。对照框架解析重复参数、会话生命周期、连接池、参数占位符、异常处理与事务提交位置。此处两者共用 SQL，所以需要独立的数据预期。

```text
按同一 OpenAPI 和已确认的验收表接入另一套服务。不修改测试来迎合新实现。
发生差异时先给两次实际请求与结果，定位在解析、权限、查询还是序列化。
修复后复跑两套服务，列出共用代码可能掩盖的问题。
```

## 数据迁移和发布

变更字段前确认读写方及旧客户端。优先加兼容结构，验证双版本读写，再做回填和一致性核对，最后按团队发布计划移除旧结构。迁移先在隔离数据副本测时长和锁影响。回滚程序是否仍能读新数据？哪些动作需要补偿？记录答案后再按授权执行。

参考 [PostgreSQL 事务隔离](https://www.postgresql.org/docs/17/transaction-iso.html) 和 [Psycopg 游标](https://www.psycopg.org/psycopg3/docs/advanced/cursors.html)。
