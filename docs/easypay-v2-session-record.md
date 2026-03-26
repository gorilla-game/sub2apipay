# EasyPay V2 对话记录归档

## 归档信息

- 日期：2026-03-26
- 当前分支：`codex/easypay-v2`
- 当前已提交基线：`b708cb5 feat: add easypay v2 integration`

## 本轮对话目标

用户希望在现有项目中接入 EasyPay V2，并明确提出以下约束：

1. 支持 EasyPay V2
2. 通过 `.env` 传参配置所需参数
3. 先分析官方 API 文档并规划开发计划
4. 尽量少改原项目
5. 优先采用“扩展式接入”，便于后续兼容上游项目变更
6. 实现完成后需要进行 code review
7. 将当前开发内容提交到 `codex/easypay-v2` 分支
8. 最后把当前对话和计划落盘

## 对话过程记录

### 阶段 1：需求确认与方案约束

确定接入的官方文档范围包括：

- 跳转支付
- 下单
- 订单查询
- 支付结果通知
- 订单退款
- 订单退款查询
- 订单关闭
- 查询商户信息
- 查询订单列表

同时明确新增要求：

- 采用 `easypay_v2` 新 provider，而不是替换旧 `easypay`
- 配置全部通过环境变量传入
- 优先保持原有支付页、订单服务、用户侧支付类型不变

### 阶段 2：仓库接缝分析

结合仓库现状，确认关键接缝如下：

- 支付注册层：`src/lib/payment/index.ts`
- 老 EasyPay client：`src/lib/easy-pay/client.ts`
- EasyPay 回调入口：`src/app/api/easy-pay/notify/route.ts`
- 支付主流程：`src/lib/order/service.ts`
- 后台入口：`src/app/admin/layout.tsx`

结论：

- 当前仓库的聚合支付实现是旧 EasyPay 协议
- V2 协议无法直接复用旧 `easy-pay` 模块
- 适合新增独立扩展层接入

### 阶段 3：实施计划确认

确定采用“外挂式扩展”方案：

1. 新增 `src/lib/easy-pay-v2/*`
2. 支持 `PAYMENT_PROVIDERS=easypay_v2`
3. 与旧 `easypay` 互斥
4. 复用 `/api/easy-pay/notify`
5. 新增后台页 `/admin/easypay-v2`
6. 新增三个 admin API
7. 文档与 `.env.example` 一并补齐

实施计划已整理到：

- `docs/easypay-v2-implementation-plan.md`

### 阶段 4：开发落地

已完成的主要开发内容：

- 新增 EasyPay V2 签名、请求、provider 模块
- 新增 V2 admin API
- 新增 `/admin/easypay-v2` 页面
- 新增 V2 相关测试
- 更新支付注册与环境变量
- 更新 README 和 `.env.example`
- 新增 review 修复计划文档

主要新增/修改文件：

- `src/lib/easy-pay-v2/types.ts`
- `src/lib/easy-pay-v2/sign.ts`
- `src/lib/easy-pay-v2/client.ts`
- `src/lib/easy-pay-v2/provider.ts`
- `src/lib/config.ts`
- `src/lib/payment/index.ts`
- `src/app/api/easy-pay/notify/route.ts`
- `src/app/api/admin/easypay-v2/merchant/route.ts`
- `src/app/api/admin/easypay-v2/orders/route.ts`
- `src/app/api/admin/easypay-v2/refund-query/route.ts`
- `src/app/admin/easypay-v2/page.tsx`
- `src/app/admin/layout.tsx`
- `.env.example`
- `README.md`
- `README.en.md`

### 阶段 5：验证记录

已执行的定向验证包括：

1. EasyPay V2 相关 `vitest` 测试
2. 回调路由测试
3. admin 路由测试
4. 变更文件定向 `eslint`

确认通过的测试范围包括：

- `src/__tests__/lib/easy-pay-v2/sign.test.ts`
- `src/__tests__/lib/easy-pay-v2/client.test.ts`
- `src/__tests__/lib/easy-pay-v2/provider.test.ts`
- `src/__tests__/app/api/easy-pay-notify-route.test.ts`
- `src/__tests__/app/api/admin/easy-pay-v2-routes.test.ts`

说明：

- 全局 `typecheck` 仍受仓库历史问题阻塞
- 已知阻塞点主要为：
  - `@prisma/client` 缺失
  - 多处历史 `implicit any`
- 这些问题不是本轮 `easypay_v2` 扩展单独引入的

### 阶段 6：Review 结论

在对照最初计划、当前实现和官方文档后，review 发现以下问题：

1. V2 订单状态 `status=3` 被错误映射为失败
2. 回调与接口响应未校验 `timestamp` 时间窗
3. 后台上游订单列表参数校验不完整
4. 商户概览缺少“昨日收入”展示

对应修复计划已整理到：

- `docs/easypay-v2-fix-plan.md`

### 阶段 7：分支提交

已将当前 EasyPay V2 开发内容提交到：

- 分支：`codex/easypay-v2`
- 提交：`b708cb5 feat: add easypay v2 integration`

## 当前状态总结

### 已完成

- EasyPay V2 扩展层接入
- 配置与文档补齐
- admin 页面与接口补齐
- 基础测试补齐
- review 与 fix plan 归档
- 分支提交完成

### 待继续

后续建议直接按 `docs/easypay-v2-fix-plan.md` 继续修复：

1. 先修状态映射
2. 再补时间戳校验
3. 再补 admin 参数校验和页面错误处理
4. 最后补“昨日收入”展示

## 相关文档索引

- 实施计划：`docs/easypay-v2-implementation-plan.md`
- Review 修复计划：`docs/easypay-v2-fix-plan.md`
