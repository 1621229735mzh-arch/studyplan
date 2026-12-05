# 前端（Vue 3 + TypeScript + Vite）

人生任务系统的前端。产品范围与业务规则见根目录 `PLAN.md`，工程约定见 `AGENTS.md`，
目录落点见 `docs/STRUCTURE.md`。后端是仓库内的单一 Spring Boot 应用，所有接口在 `/api` 下。

## 环境要求

- Node.js 22（版本要求见 `package.json`；当前使用 Vite 5.4.21）
- pnpm 9.15.0（本项目唯一的包管理器；已提交 `pnpm-lock.yaml`）

## 命令

```bash
# 1. 安装依赖（在 frontend/ 目录执行）
pnpm install --frozen-lockfile

# 2. 本地开发（默认 http://localhost:5173，/api 代理到 http://127.0.0.1:8080）
pnpm dev

# 3. 类型检查（严格模式）
pnpm typecheck

# 4. 构建（先类型检查再打包到 dist/）
pnpm build

# 5. 预览构建产物
pnpm preview

# 6. 单元测试（Vitest + jsdom，不需要后端）
pnpm test
```

配置：复制 `.env.example` 为 `.env`（只放无敏感信息的变量）。可用变量：

- `VITE_API_BASE`：接口前缀，默认 `/api`。

## 目录说明（与 docs/STRUCTURE.md 一致）

```text
src/
├── api/           通用 HTTP 客户端（axios 实例、CSRF、错误归一化）
├── assets/        参与打包的静态资源
├── components/    跨功能通用组件（AmountUnit、EmptyState、OfflineNotice）
├── composables/   跨功能组合式函数（网络状态、展示格式化）
├── features/      各业务功能：api / components / views（+ 功能内 types）
├── layouts/       应用主布局
├── router/        路由与登录守卫
├── stores/        全局会话（session）与科目单位缓存（catalog）
├── styles/        全局样式
├── types/         跨功能通用类型（ApiError、科目、单位……）
├── offline/       IndexedDB 快照读写（唯一的数据缓存入口）
└── pwa/           Service Worker 注册与更新提示
tests/
├── unit/          Vitest 单元与组件测试
├── e2e/           Playwright 说明（尚未接入运行环境）
└── fixtures/      无敏感信息的测试数据
```

## 关键约定

宽屏人物画框右上角的「剪影」可切换当前人物的显示效果，浏览器会记住选择。

数学教材的连续阅读段在“剩余”默认填“已学完到第几页”，范围由后端明确给出并按印刷页码换算进度；可切回百分比，混合习题或范围不明时沿用百分比。原记录保留页码说明和可选用时，旧快照兼容且继续只读。

今日页面顶部保留学习日和刷新操作，展示互斥任务项数；不再要求填写实际用时、预计用时或预算。数学任务可显示已有估算派生的只读剩余时间，并可选填本次实际学习分钟数；今日、补记、记录修改和规划上下文导出沿用同一记录，当前只积累样本，不自动改估算或排期。

1. **CSRF 与凭证**：所有请求 `withCredentials: true`。写操作自动读取 `XSRF-TOKEN` Cookie
   并回填 `X-XSRF-TOKEN` 请求头；遇到 403 会重新获取令牌并**只重试一次**（后端 CSRF 失败与权限不足
   都返回 403，无法从错误码区分，因此不能无限重试）。实现集中在 `src/api/http.ts`。
2. **登录与退出**：`GET /api/auth/me` 未登录返回 200 + `authenticated:false`；路由守卫据此跳转登录页。
   退出登录即使接口调用失败，也会清空本地离线快照（个人数据不留在浏览器）。
3. **离线只读**：只缓存“今日、本周、进度概览”三个切片 + 用户名与同步时间（`src/offline/`），
   全部读写都必须通过 `useOfflineSnapshotStore`。第一版不建离线写队列：离线时写入会被明确拒绝，
   并保留表单内容供联网后重试。Service Worker 只预缓存应用外壳，`workbox.runtimeCaching` 为空，
   绝不缓存 `/api/**`。
4. **统计口径**：进度、剩余量、额度校验全部由后端计算，前端只格式化展示。
   不同单位不求和、不生成总体百分比；学习时长、内容完成量、掌握情况分开显示。
   预算/额度为空表示“未设置”，不能当作 0。
5. **并发与防重**：修改类请求都带上从服务端读取的 `version`，冲突（409）时提示刷新而不是静默覆盖；
   学习记录创建时附带 `clientToken`（配合后端防重），并在提交中禁用按钮。
6. **显式导入**：业务代码显式导入 Vue / Element Plus 的 API，Element Plus 在 `main.ts` 全局注册并加载样式。
   构建不使用自动导入插件或生成的类型声明；全局组件类型来自 `element-plus/global`（见 `env.d.ts`）。
7. **Element Plus 输入组件的绑定**：数值/日期/下拉组件使用 `:model-value` + `@update:model-value`
   而不是 `v-model`，因为这些组件的 `modelValue` 是较宽的联合类型，`v-model` 在 `vue-tsc` 下会报类型不兼容。

## 与后端接口的对应关系

- 账号：`GET /api/auth/csrf`、`POST /api/auth/login`、`GET /api/auth/me`、`POST /api/auth/logout`（204）
- 设置：`/api/settings/subjects`、`/api/settings/units`、`/api/settings/study`（PUT 需带 `version`）
- 其余模块（plan / learning / today / progress / review / memo / target）的路径集中在各
  `src/features/<module>/api/`，字段类型在对应功能的 `types.ts` 或 `catalog.ts`。
  列表接口按后端实际合同返回数组，不维护未实现的分页兼容结构。

当前进度页使用 `api/catalog.ts` 与 SVG 课程环形图；旧趋势、对比图及其 ECharts 依赖已清理。

## 验收要点（前端相关）

- 未登录无法读取学习数据；退出后本地缓存被清理。
- 保存失败不误报成功，并保留当前表单输入。
- 不同单位不混加，复习不重复增加首次学习量。
- 离线只能查看规定范围，且显示最后同步时间。
- 未完成任务不会自动出现在次日安排中。
- 计划日／周／月在内容标题前显示接口返回的 `bookTitle`，保留接续资料中的分科与教材信息；手机月历显示当天资料列表。普通任务与没有该字段的旧快照兼容，不按标题猜测归属；本周重新同步后缓存资料名称，离线范围不扩大。

## 今日清单更新

今日页采用主线／每日／支线任务面板。分类依据原任务模式，LeetCode 和背词类归每日，教材学习与复习归当前考研主线；自选下一段仍在原教材下。支线无归属数据时显示空状态，不从标题推断。各类内部保留学科层级，电脑侧边按钮、手机顶部按钮，每次只显示选中类别，默认每日；按钮标记选中态并绑定内容，切换保留教材展开状态。每日题号与词数支持已记录后继续追加。顶部使用后端返回的已完成、进行中、还剩项数；原完成／剩余、反馈、09:00学习日与离线只读保持。细则见 [今日清单](../docs/business/today-checklist.md) 和 [反馈与读取恢复](../docs/business/review-feedback-correction.md)。网站名称统一为“人生任务系统”，同步网页标题、导航、登录及 PWA manifest。
