# KigNet — Kigurumi 主题全栈社区论坛

KigNet 是一个面向 Kigurumi 同好交流与美照分享的全栈社区论坛原型，采用冷雾白（`#F5F7FA`）+ 极简白卡（`#FFFFFF`）+ 靛青强调色（`#3B5BDB`）的清透设计风格，内置解耦插件引擎与后台管理面板。

> 定位边界：专注兴趣交流、返图展示、经验互助与活动约伴，**不包含任何交易、担保、付费会员或商业红黑榜功能**。

## 核心功能

- **账号与安全**：支持「用户名或邮箱」自动识别登录、`scrypt` 随机加盐密码哈希 + HMAC 签名 HttpOnly 会话 Cookie、用户名字符白名单校验（中/日文、字母、数字、`_`、`-`）、邮箱/密码修改与账号注销（含唯一管理员保护）。
- **四大主题版块**：美照返图（`photos`）、日常闲聊（`chat`）、经验问答（`qa`）、活动约伴（`events`），支持本地多图上传（最多 9 张）、灯箱大图浏览、关键词搜索、草稿箱与帖子收藏。
- **楼层与嵌套楼中楼**：主楼层号单调递增且硬删后永不复用；支持楼中楼嵌套回复（超过 3 条自动折叠/展开）；编辑回复执行实质内容比对，无变动不写入编辑时间。
- **个人主页与分组图集**：支持自定义主页封面图或 4 套预设渐变、Kig 圈层身份、常出角色/娃设标签、分组相册管理，以及「隐藏回复 / 隐藏图集 / 允许接收私信」三项隐私开关。
- **消息中心（互动通知 + 轻量私信）**：回帖与楼中楼自动生成去重通知；支持一对一站内私信、未读角标汇总、他人主页直达私信与隐私拦截。
- **解耦插件引擎与管理后台（`/admin`）**：
  - 内置 3 个可热开关/可配置插件：`content-guard`（社区友善度守卫，拦截时不暴露触发词）、`watermark-notice`（返图版权提示条）、`post-meta-badge`（图文摘要徽标）。
  - 后台支持站点概览、插件启停与参数配置、全站内容治理，以及用户筛选、完整档案查看、角色权限调整与普通成员密码重置。

## 技术栈

- **框架**：Next.js 16.5（App Router）+ React 19 + TypeScript 5
- **样式**：Tailwind CSS 4
- **数据层**：SQLite + Prisma 6.19
- **运行环境**：Node.js 24+ / npm

## 本地启动步骤

1. 安装依赖并同步本地 SQLite 数据库：

```powershell
npm install
$env:DATABASE_URL = "file:./dev.db"
npx prisma db push
npx prisma generate
```

2. 启动开发服务器：

```powershell
npm run dev
```

打开浏览器访问 [http://localhost:3000](http://localhost:3000)。第一位注册的用户将自动获得管理员（`ADMIN`）身份，可直接访问 `/admin` 管理后台。

## 常用脚本

| 命令 | 说明 |
| --- | --- |
| `npm run seed` | 填充演示数据（4 位社区成员、6 篇跨版块帖子、16 条楼层与楼中楼回复，统一密码 `kignet123`；可重复执行，不影响真实账号） |
| `npm run seed:clean` | 一键清理演示数据（仅删除 `seed-` 前缀记录） |
| `npm run test:api` | 运行端到端接口自动化自测脚本（需先保持 `npm run dev` 运行，测试结束后自动清理临时账号） |
| `npm run build` | 执行 Next.js 生产级 TypeScript 与打包校验 |

## 目录结构

```text
prisma/
  schema.prisma           # User / Post / Reply / Album / Bookmark / Notification / DirectMessage / PluginConfig
scripts/
  seed.cjs                # 幂等演示数据填充与清理脚本
  self-test.cjs           # 端到端接口自动化自测脚本
src/
  app/                    # Next.js App Router 页面与 23 个 API Route
  components/             # 前台、个人空间、消息中心与后台管理组件
  lib/                    # 认证、密码哈希、用户名白名单校验与 Prisma 单例
  plugins/                # 解耦插件引擎（types.ts / registry.ts / builtin/*）
  types/                  # 版块、身份定位与封面主题常量定义
```

## 插件扩展机制

所有插件遵循 `src/plugins/types.ts` 中定义的 `ForumPlugin` 接口，并在 `src/plugins/registry.ts` 统一注册；启用状态与自定义参数持久化在 `PluginConfig` 表中。新增插件只需两步：

1. 在 `src/plugins/builtin/` 下新建插件文件，实现 `beforePublish`（发帖/改帖/回复/私信发布前校验）或 `renderPostFooter` / `renderPostCardBadge` 等扩展钩子；
2. 在 `src/plugins/registry.ts` 的 `BUILTIN_PLUGINS` 数组中注册该插件，后台 `/admin/plugins` 将自动展示其开关与配置项。
