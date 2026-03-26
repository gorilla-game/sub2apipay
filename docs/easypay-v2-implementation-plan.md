# EasyPay V2 实施计划归档

## 背景

当前仓库已有的聚合支付实现位于 `src/lib/easy-pay/*`，使用旧 EasyPay 协议：

- 接口路径：`mapi.php` / `api.php`
- 签名方式：MD5

目标接入的是新的 EasyPay V2 协议：

- 接口路径：`/api/pay/*`、`/api/merchant/*`
- 请求包含 `timestamp`
- 签名方式：`RSA-SHA256`
- 响应与回调使用平台公钥验签

## 设计原则

1. 不替换旧 `easypay`
2. 新增独立 `easypay_v2` 扩展层
3. 保持用户侧支付类型不变，仍使用 `alipay` / `wxpay`
4. 最小侵入接入现有订单主流程
5. 不做数据库迁移，不扩展通用 `PaymentProvider` 抽象到无关能力

## 实施方案

### 1. 新增独立模块

新增目录：

- `src/lib/easy-pay-v2/types.ts`
- `src/lib/easy-pay-v2/sign.ts`
- `src/lib/easy-pay-v2/client.ts`
- `src/lib/easy-pay-v2/provider.ts`

职责划分：

- `types.ts`
  - 定义 V2 请求/响应类型
- `sign.ts`
  - 实现参数过滤
  - ASCII 排序
  - RSA-SHA256 签名
  - 平台公钥验签
- `client.ts`
  - 封装 `/api/pay/create`
  - 封装 `/api/pay/submit`
  - 封装 `/api/pay/query`
  - 封装 `/api/pay/refund`
  - 封装 `/api/pay/refundquery`
  - 封装 `/api/pay/close`
  - 封装 `/api/merchant/info`
  - 封装 `/api/merchant/orders`
- `provider.ts`
  - 对接现有 `PaymentProvider`
  - 仅承接主支付流程所需能力

### 2. 支付注册层扩展

在支付注册层新增 `PAYMENT_PROVIDERS=easypay_v2` 支持，并增加互斥限制：

- `easypay` 与 `easypay_v2` 不允许同时启用
- `easypay_v2` 可与 `alipay_direct`、`wxpay_direct`、`stripe` 共存

涉及文件：

- `src/lib/payment/index.ts`

### 3. 配置层扩展

新增环境变量：

- `EASY_PAY_V2_PID`
- `EASY_PAY_V2_API_BASE`
- `EASY_PAY_V2_PRIVATE_KEY`
- `EASY_PAY_V2_PUBLIC_KEY`
- `EASY_PAY_V2_NOTIFY_URL`
- `EASY_PAY_V2_RETURN_URL`
- `EASY_PAY_V2_ORDER_MODE`
- `EASY_PAY_V2_CREATE_METHOD`
- `EASY_PAY_V2_DEVICE_PC`
- `EASY_PAY_V2_DEVICE_MOBILE`
- `EASY_PAY_V2_CHANNEL_ID_ALIPAY`
- `EASY_PAY_V2_CHANNEL_ID_WXPAY`

默认策略：

- `EASY_PAY_V2_ORDER_MODE=create`
- `EASY_PAY_V2_CREATE_METHOD=web`
- `EASY_PAY_V2_DEVICE_PC=pc`
- `EASY_PAY_V2_DEVICE_MOBILE=mobile`

同时复用现有“密钥内容或文件路径”解析逻辑。

涉及文件：

- `src/lib/config.ts`
- `.env.example`

### 4. 复用现有支付主链路

保持现有订单服务与支付抽象不大改：

- `createOrder()`
- `handlePaymentNotify()`
- `processRefund()`
- `cancelOrderCore()`

只通过新 provider 接缝接入。

### 5. 复用现有回调地址

继续使用现有公开回调路由：

- `/api/easy-pay/notify`

不新增第二套公网地址，路由内部根据当前激活的聚合支付 provider 进行解析和验签。

涉及文件：

- `src/app/api/easy-pay/notify/route.ts`

### 6. `pay_type` 支持范围

本期只支持当前 UI 能承载的子集：

- `jump -> payUrl`
- `qrcode -> qrCode`
- `urlscheme -> payUrl`

本期不支持：

- `html`
- `jsapi`
- `app`
- `scan`
- `wxplugin`
- `wxapp`
- `applet`

### 7. 后台能力独立实现

新增 admin-only API：

- `/api/admin/easypay-v2/merchant`
- `/api/admin/easypay-v2/orders`
- `/api/admin/easypay-v2/refund-query`

新增后台页面：

- `/admin/easypay-v2`

页面能力包括：

- 商户信息概览
- 上游订单列表
- 退款查询工具

涉及文件：

- `src/app/api/admin/easypay-v2/merchant/route.ts`
- `src/app/api/admin/easypay-v2/orders/route.ts`
- `src/app/api/admin/easypay-v2/refund-query/route.ts`
- `src/app/admin/easypay-v2/page.tsx`
- `src/app/admin/layout.tsx`

### 8. 文档同步

同步更新以下文档：

- `.env.example`
- `README.md`
- `README.en.md`

## 测试计划

### 单元测试

- `src/__tests__/lib/easy-pay-v2/sign.test.ts`
  - 参数过滤
  - ASCII 排序
  - RSA-SHA256 签名
  - 平台公钥验签
- `src/__tests__/lib/easy-pay-v2/client.test.ts`
  - `create/submit/query/refund/refundquery/close/merchant/orders`
  - 响应验签成功与失败
- `src/__tests__/lib/easy-pay-v2/provider.test.ts`
  - `jump/qrcode/urlscheme` 映射
  - 回调验签
  - `pid` 与金额校验

### 路由测试

- `src/__tests__/app/api/easy-pay-notify-route.test.ts`
- `src/__tests__/app/api/admin/easy-pay-v2-routes.test.ts`

## 已知边界

1. 不覆盖 `jsapi/app/applet/scan` 等终端专属模式
2. 不新增数据库字段
3. 不将商户查询类能力提升到通用 `PaymentProvider` 抽象
4. 不修复仓库全局既有 TypeScript 历史问题

## 相关文档

- Review 修复计划：`docs/easypay-v2-fix-plan.md`
