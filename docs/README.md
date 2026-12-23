# SUMFORGE · 前端接入与真实数据说明

> 站点：**236 页**（前台 206 + 后台 29 + 首页） · **193** 个接口 · **106** 张表
>
> R0013 起全站固定真实模式：已移除 `api.mock.js`、`data/mock_data.json`、
> `docs/mock_seed.sql`、`docs/mock_requests.md`、`docs/mock_responses.md`、`docs/mock_audit.md`
> 及所有页面内嵌示例/模板业务数据。页面默认呈真实空态，严禁以模拟数据填充。

| 文件 | 内容 |
|---|---|
| `README.md` | 本文件：前端接入方式、JS 使用点、后端实现规范 |
| `API.md` | 193 个接口清单（方法 / 路径 / JS 调用 / 关联表） |
| `DATABASE.md` | 106 张表的对象形式设计（字段 / 类型 / 约束 / 关系） |
| `schema.sql` | MySQL 8 建表脚本（仅结构，不含模拟数据） |

---

## 一、前端现状

前端只保留静态页面骨架 + 真实接口层，不含任何模拟数据或假用户：

| 文件 | 作用 |
|---|---|
| `assets/js/api.real.js` | 真实接口层 `window.REAL_API`，默认基址 `/api/sf` |
| `assets/js/i18n.js` | 中英界面词典（仅界面文案，不含业务数据） |
| `assets/js/app.js` | 全站交互（`RF.mode = 'real'` 固定真实模式，无 Mock 回退） |
| `assets/js/admin.js` | 后台交互（real 模式） |

---

## 二、接入方式

```js
// 可选：在页面加载前覆盖后端基址
window.RF_CONFIG = { apiBase: '/api/sf' };

// 全站已固定 real 模式，RF.setMode() 不再切换模拟数据
RF.mode; // 'real'
```

- 统一响应包装：`{ code:number, message:string, data:T, traceId:string }`，`code=0` 成功；
- 认证：`Authorization: Bearer <token>`，由真实登录接口签发，未登录不伪造身份；
- 空态：无真实业务数据时所有列表、详情与后台统计显示「暂无真实业务数据」；
- 页面内所有业务数据均由 `RF.api` 从真实后端拉取，禁止内置示例条目。

---

## 三、后端实现要求

- 基址 `/api/sf`，接口路径见 `API.md`；
- 支持 CORS、写操作幂等（`Idempotency-Key`）与操作留痕；
- 列表接口支持字段筛选、关键字检索与分页；
- 真实数据入库前保持空库，严禁导入历史模拟种子数据。
