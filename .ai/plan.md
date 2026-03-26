# 历史规划摘要

## 来源
- 原始文档：`.claude/plan.md`
- 当前文件用途：为 `.ai/` 目录提供可快速阅读的规划摘要，便于后续 AI 协作统一引用。

## 背景概览
- 历史规划围绕 `Sub2ApiPay` 的一次较大改造展开，重点是把项目从“基础充值页”扩展为：
  - 渠道卡片化展示
  - 订阅套餐购买
  - 管理员可配置渠道、套餐与系统配置
  - 运行时配置从单纯环境变量扩展为数据库配置覆盖

## 规划中已经落地或强相关的方向
- Prisma 层已包含：
  - `Channel`
  - `SubscriptionPlan`
  - `SystemConfig`
  - `Order` 中的订阅相关字段
- 前端已存在：
  - `ChannelGrid`
  - `TopUpModal`
  - `SubscriptionPlanCard`
  - `SubscriptionConfirm`
  - `UserSubscriptions`
  - `MainTabs`
- 服务层已存在：
  - `src/lib/system-config.ts`
  - `src/lib/sub2api/client.ts` 中的分组、订阅与余额接口
  - `src/lib/order/service.ts` 中的订阅订单、履约、重试、退款流程

## 规划里最值得保留的 guardrail
- 订阅订单必须校验：
  - `SubscriptionPlan.forSale = true`
  - `Sub2API group.status = active`
- 订阅价格应由服务端计划数据决定，不信任客户端传值。
- 运行时配置优先读取数据库 `system_configs`，查不到再回退环境变量。
- 配置、订单、订阅履约、失败回滚都应留下状态记录和审计信息。
- 支付成功但履约失败时，需要保留清晰的失败原因和人工介入入口。

## 阅读建议
- 需要完整历史上下文时，直接查看 `.claude/plan.md`。
- 需要当前事实结构时，优先查看 `.ai/project-map.md`。
- 需要执行约束时，优先查看 `.ai/AGENTS.md` 与 `.ai/rules.md`。
