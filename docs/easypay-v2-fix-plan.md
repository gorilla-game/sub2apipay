# EasyPay V2 Review Fix Plan

## 目标

本计划用于修复 EasyPay V2 接入在 review 中发现的高风险与中风险问题，保持以下原则：

1. 继续采用新增 `easypay_v2` 扩展层的方案，不替换旧 `easypay`
2. 最小必要改动，优先修复支付正确性和安全性问题
3. 不做数据库迁移，不扩展现有主支付抽象
4. 修复顺序以“避免错单、丢单、错关单”为最高优先级

## 发现的问题

### F1. `status=3` 被错误映射为失败单

- 位置：`src/lib/easy-pay-v2/provider.ts`
- 当前问题：
  - `mapQueryStatus()` 把 `status=3` 映射成 `failed`
  - V2 文档中 `status=3` 为“已冻结”，`status=4` 为“预授权”，都不应直接视为失败
- 风险：
  - 取消订单、超时关单时会把上游冻结单按未支付处理
  - 本地订单可能被提前取消，后续上游支付完成后无法正常履约

### F2. 回调与接口响应未校验 `timestamp` 时间窗

- 位置：
  - `src/lib/easy-pay-v2/client.ts`
  - `src/lib/easy-pay-v2/provider.ts`
- 当前问题：
  - 已参与签名，但未验证 `timestamp` 是否处于允许时间范围
- 风险：
  - 旧回调或旧响应在签名有效的前提下仍可能被接受
  - 与 V2 文档的“时间戳校验”要求不一致

### F3. 后台上游订单列表参数校验不完整

- 位置：
  - `src/app/api/admin/easypay-v2/orders/route.ts`
  - `src/app/admin/easypay-v2/page.tsx`
- 当前问题：
  - `offset`、`limit` 允许进入 `NaN`
  - 页面“查询”按钮直接调用 `loadOrders()`，异常时没有统一收敛到友好错误提示
- 风险：
  - 管理后台容易出现 500
  - 管理员操作体验不稳定，不利于排障

### F4. 商户概览缺少“昨日收入”展示

- 位置：`src/app/admin/easypay-v2/page.tsx`
- 当前问题：
  - 文档字段 `order_money_lastday` 已在类型里定义，但 UI 未展示
- 风险：
  - 与原计划不一致
  - 不影响支付正确性，但属于功能交付缺口

## 修复范围

### T1. 修复 V2 状态映射与关单判断

- 目标：
  - 仅将明确失败/关闭状态映射为 `failed`
  - 冻结、预授权等非终态一律按 `pending` 处理
- 修改点：
  - 调整 `src/lib/easy-pay-v2/provider.ts` 中 `mapQueryStatus()`
  - 新增状态映射测试，覆盖：
    - `1 -> paid`
    - `2 -> refunded`
    - `3 -> pending`
    - `4 -> pending`
    - 未知状态 -> `pending`
- 预期收益：
  - 避免冻结单被错误取消
  - 让 `cancelOrderCore()` 更符合上游状态语义

### T2. 补齐 V2 时间戳校验

- 目标：
  - 对接口响应和支付回调统一增加时间戳有效期校验
- 修改点：
  - 在 `src/lib/easy-pay-v2/client.ts` 增加响应时间戳校验函数
  - 在 `src/lib/easy-pay-v2/provider.ts` 增加通知时间戳校验
  - 默认允许窗口建议为 `300s`
  - 缺少 `timestamp`、非法时间戳、超时数据统一拒绝
- 建议规则：
  - `abs(now - timestamp) <= 300`
  - 错误信息区分：
    - `missing timestamp`
    - `invalid timestamp`
    - `timestamp expired`

### T3. 收紧 admin 查询参数与错误处理

- 目标：
  - 让后台查询接口只接收合法整数参数
  - 让页面按钮触发的查询失败时有稳定反馈
- 修改点：
  - 在 `src/app/api/admin/easypay-v2/orders/route.ts` 中：
    - 明确校验 `offset`、`limit` 是否为整数
    - 明确限制 `limit` 范围
    - 明确校验 `status` 仅允许文档定义的值或为空
  - 在 `src/app/admin/easypay-v2/page.tsx` 中：
    - 将按钮查询逻辑包装为 `try/catch`
    - 失败时更新 `error` 状态
    - 查询前清空旧错误与旧结果
- 预期收益：
  - 后台更易用
  - 错误态更可控，减少“点了没反应 / 直接炸”的情况

### T4. 补齐商户概览“昨日收入”

- 目标：
  - 与最初计划和文档字段对齐
- 修改点：
  - 在 `src/app/admin/easypay-v2/page.tsx` 商户概览卡片中增加 `order_money_lastday`
  - 中英文文案同步补齐

## 不在本轮修复范围

以下内容暂不纳入本轮 fix plan：

1. 全仓 TypeScript 历史问题修复
2. `@prisma/client` 基线环境问题
3. EasyPay V2 支持 `html/jsapi/app/applet/scan` 等更多 `pay_type`
4. 退款查询与商户信息能力向通用 `PaymentProvider` 抽象上提
5. 全局后台页面重构

## 影响面

### 代码影响

- `src/lib/easy-pay-v2/provider.ts`
- `src/lib/easy-pay-v2/client.ts`
- `src/app/api/admin/easypay-v2/orders/route.ts`
- `src/app/admin/easypay-v2/page.tsx`
- `src/__tests__/lib/easy-pay-v2/provider.test.ts`
- `src/__tests__/lib/easy-pay-v2/client.test.ts`
- 可视情况补充：
  - `src/__tests__/app/api/admin/easy-pay-v2-routes.test.ts`

### 业务影响

- 用户支付主链路仅受 `easypay_v2` 影响
- 旧 `easypay` 不受影响
- 支付宝直连 / 微信直连 / Stripe 不受影响
- 后台只影响新增的 `/admin/easypay-v2`

## 验证计划

### V1. 单测

- `src/__tests__/lib/easy-pay-v2/provider.test.ts`
  - 覆盖 `status=3/4` 映射不再误判为失败
- `src/__tests__/lib/easy-pay-v2/client.test.ts`
  - 覆盖响应 `timestamp` 缺失、非法、过期
- `src/__tests__/app/api/admin/easy-pay-v2-routes.test.ts`
  - 覆盖非法 `offset/limit/status`

### V2. 针对性检查

- `eslint` 仅跑本次改动文件
- `vitest` 仅跑 EasyPay V2 相关测试文件

### V3. 手工回归

至少检查以下场景：

1. 正常创建 `easypay_v2` 订单并返回 `jump` / `qrcode`
2. 查询到冻结状态时，本地订单不会被误判为失败
3. 后台订单列表输入非法分页参数时返回明确错误
4. 后台商户概览展示昨日收入

## 回滚方案

若修复引入新问题，按以下顺序回滚：

1. 先回滚本次 fix plan 相关代码改动
2. 保留现有 `easypay_v2` 基础接入能力
3. 如问题仍影响支付主链路，临时从 `.env` 中移除 `easypay_v2`

## 执行顺序

建议顺序如下：

1. 先做 `T1`，修复状态映射
2. 再做 `T2`，补齐时间戳校验
3. 再做 `T3`，收紧后台参数和错误处理
4. 最后做 `T4`，补齐 UI 展示

## 完成标准

满足以下条件视为本轮修复完成：

1. `T1~T4` 改动落地
2. 新增/更新测试通过
3. 定向 `eslint` 通过
4. 没有新增影响旧 `easypay`、支付宝直连、微信直连、Stripe 的回归
