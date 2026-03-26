# Sub2ApiPay 项目地图

## 项目定位
- `Sub2ApiPay` 是面向 `Sub2API` 平台的自托管支付网关。
- 业务目标是让用户完成 `余额充值` 或 `订阅套餐购买` 后，自动调用 `Sub2API` 管理接口完成余额到账或订阅履约。
- 仓库同时包含用户支付页、管理员后台、支付渠道适配层、订单与退款服务、数据库模型和容器化部署入口。

## 技术栈
- 前端与服务端框架：`Next.js 16 App Router`
- 语言与 UI：`TypeScript 5`、`React 19`
- 样式：`TailwindCSS 4`
- 数据库访问：`Prisma 7`
- 数据库：`PostgreSQL 16`
- 测试：`Vitest`
- 部署：`Dockerfile`、`docker-compose*.yml`

## 核心链路
1. 用户进入 `src/app/pay/page.tsx`。
2. 前端读取用户信息、支付方式、渠道列表、订阅套餐和历史订单。
3. `POST /api/orders` 调用 `src/lib/order/service.ts#createOrder` 创建待支付订单。
4. 支付渠道适配层生成二维码、跳转链接或 Stripe `clientSecret`。
5. 支付平台异步回调到 `src/app/api/*/notify/route.ts` 或 `src/app/api/stripe/webhook/route.ts`。
6. 订单状态进入 `PAID / RECHARGING / COMPLETED / FAILED / REFUND_*` 等阶段。
7. 履约阶段通过 `src/lib/sub2api/client.ts` 调用外部平台完成余额充值或订阅开通。

## 顶层目录
- `src/`
  - 主应用代码，包含页面、API 路由、业务服务、组件和测试。
- `prisma/`
  - Prisma schema 与数据库迁移。
- `docs/`
  - 支付渠道接入说明和参考截图。
- `scripts/`
  - 发布脚本，目前主要是 Docker 镜像发布。
- `public/`
  - 静态资源和支付图标。
- `vendor/stripe-node/`
  - Git 子模块形式引入的第三方 Stripe SDK 源码，默认只读。
- `.claude/`
  - 现存 AI 相关目录，当前只发现历史计划文档 `plan.md`。
- `vendor/stripe-node/.claude/`
  - 第三方子模块自带的协作说明，仅适用于 `stripe-node` 子模块本身。
- `.ai/`
  - 当前新增的 AI 协作文档目录。

## `src/` 模块职责

### 页面与路由
- `src/app/page.tsx`
  - 根入口页，会按语言参数将用户重定向到 `/pay` 或 `/pay?lang=en`。
- `src/app/pay/**`
  - 用户支付页、支付结果页、订单页、短链或弹窗相关页面。
- `src/app/admin/**`
  - 管理后台页面，涵盖仪表盘、订单、渠道、订阅等页面。
- `src/app/api/**`
  - 用户端 API、支付回调 API、管理员 API。

### 业务服务层
- `src/lib/order/**`
  - 订单码生成、金额与费率计算、限额校验、订单状态派生、履约、重试、退款。
- `src/lib/payment/**`
  - 支付渠道注册表、统一类型定义、支付方式启用逻辑。
- `src/lib/payment/index.ts`
  - 按环境变量懒加载并注册支付提供商。
- `src/lib/alipay/**`
  - 支付宝官方接入实现。
- `src/lib/easy-pay/**`
  - EasyPay 聚合渠道接入实现。
- `src/lib/wxpay/**`
  - 微信支付官方接入实现。
- `src/lib/stripe/**`
  - Stripe 接入实现。
- `src/lib/sub2api/**`
  - 对接 Sub2API 的用户、分组、订阅、余额接口。
- `src/lib/system-config.ts`
  - 数据库配置读取与缓存，优先级高于环境变量。
- `src/lib/config.ts`
  - 环境变量解析、密钥文件读取、默认值与约束。
- `src/lib/db.ts`
  - Prisma 客户端创建与复用，使用 `@prisma/adapter-pg`。
- `src/lib/admin-auth.ts`
  - 管理员鉴权，支持本地 `ADMIN_TOKEN` 与 Sub2API 管理员令牌。
- `src/instrumentation.ts`
  - Node runtime 启动时注册订单超时调度器。
- `src/lib/order/timeout.ts`
  - 定时扫描过期订单并调用统一取消逻辑。

### 组件层
- `src/components/**`
  - 用户支付流程组件，如 `PaymentForm`、`PaymentQRCode`、`MainTabs`、`ChannelGrid`、`SubscriptionConfirm`。
- `src/components/admin/**`
  - 管理后台图表、表格、退款弹窗等组件。

### 测试层
- `src/__tests__/app/**`
  - API 路由与页面相关测试。
- `src/__tests__/lib/**`
  - 订单、支付适配器、Sub2API 客户端、工具函数测试。

## 数据模型
- `Order`
  - 订单主表，含用户信息、金额、状态、支付渠道、支付单号、过期时间、退款信息、来源信息、订单类型与订阅字段。
- `AuditLog`
  - 审计日志表，记录订单动作、详情和操作者。
- `Channel`
  - 用户前台展示的渠道配置，与 Sub2API 分组关联。
- `SubscriptionPlan`
  - 订阅套餐配置，控制价格、时长、展示与是否上架。
- `SystemConfig`
  - 运行时系统配置表，用于覆盖环境变量。

## 关键文件
- `package.json`
  - 开发、构建、测试、格式化命令入口。
- `src/lib/order/service.ts`
  - 订单主服务，贯穿创建、履约、重试、退款。
- `src/app/pay/page.tsx`
  - 用户端主支付页面，集成充值、订阅、历史订单与支付状态流。
- `src/app/api/orders/route.ts`
  - 创建订单入口。
- `src/app/api/admin/config/route.ts`
  - 管理员配置接口。
- `prisma/schema.prisma`
  - 数据模型定义。
- `Dockerfile`
  - 多阶段构建，使用假环境变量规避构建期校验。
- `start.sh`
  - 容器启动脚本，先执行 `prisma migrate deploy`，再启动 `server.js`。
- `prisma.config.ts`
  - Prisma CLI 配置入口，指定 schema 路径和数据源。
- `scripts/publish.sh`
  - 以 git tag 为版本来源的镜像发布脚本。

## 构建、测试、部署入口
- 本地开发：
  - `pnpm install`
  - `pnpm prisma migrate dev`
  - `pnpm dev`
- 质量检查：
  - `pnpm test`
  - `pnpm typecheck`
  - `pnpm lint`
  - `pnpm format:check`
- 容器部署：
  - `docker compose up -d --build`
  - `docker compose -f docker-compose.hub.yml up -d`
  - `docker compose -f docker-compose.app.yml up -d`
  - `docker compose -f docker-compose.prod.yml up -d`
- 发布镜像：
  - `bash scripts/publish.sh`

## 默认只读或高风险区域
- `vendor/stripe-node/**`
  - 第三方 Git 子模块，默认只读。
- `.env*`
  - 敏感配置，禁止在文档或提交中暴露真实值。
- `src/lib/order/service.ts`
  - 高耦合高风险文件，涉及支付、履约、退款和幂等。
- `src/lib/admin-auth.ts`
  - 鉴权核心，修改前需做安全审查。
- `prisma/migrations/**`
  - 迁移历史，禁止随意重写或删除既有迁移。

## 常见任务的首读文件
- 支付下单或履约问题：
  - `src/app/api/orders/route.ts`
  - `src/lib/order/service.ts`
  - `src/lib/payment/registry.ts`
  - 对应渠道的 `src/lib/*pay*/provider.ts`
- 管理员配置问题：
  - `src/app/api/admin/config/route.ts`
  - `src/lib/system-config.ts`
  - `src/lib/config.ts`
- Sub2API 对接问题：
  - `src/lib/sub2api/client.ts`
  - `src/lib/sub2api/types.ts`
- 数据结构问题：
  - `prisma/schema.prisma`
  - `prisma/migrations/**`
- 用户支付页交互问题：
  - `src/app/pay/page.tsx`
  - `src/components/**`

## 相关记忆
- `.claude/plan.md`
  - 仓库里已有一份较长的历史改造方案，描述了渠道卡片、订阅套餐、后台配置、SystemConfig 和 Sub2API 扩展等演进背景。
  - 这份文档更像历史计划，不应直接视为当前事实来源，但适合在需要回溯设计意图时参考。
- `vendor/stripe-node/.claude/CLAUDE.md`
  - 这是第三方 Stripe 子模块自己的协作说明，可在排查子模块行为时参考，但不应覆盖本仓库的主规则。
