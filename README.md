# Parallel · 你的平行人生

让另一个你在虚拟的斯坦福及周边生活：探索兴趣、认识朋友、一起参加活动，把每天的经历留成故事和成长记录。

本仓库收录当前线上版本的 **v49.0.0** 完整应用源码，整理日期为 **2026-11-30**。包含前端、后端、云端生活工作流、数据库初始化逻辑、3D 模型及生成脚本、地图资源、音乐、测试和部署配置。

线上应用：[Parallel](https://parallel-public-web.vercel.app/)。

## 目录

| 路径 | 内容 |
| --- | --- |
| `public/` | 页面、PWA、3D 人物与场景、地图、音乐和其他静态资源 |
| `src/` | Express API 入口和浏览器登录客户端 |
| `lib/` | 自主生活、AI 对话、记忆、群体活动、好友、日志、足迹、成长、预算和安全逻辑 |
| `workflows/` | Vercel Workflow 的生活任务和世界调度 |
| `tests/` | 自动化测试与虚构用户样例 |
| `scripts/` | 构建、SQL 流程验证、3D 模型及音乐生成脚本 |
| `docs/` | 世界地标及本次源码整理说明 |
| `nitro.config.ts`、`vercel.json` | Nitro / Vercel 构建与部署配置 |

## 开发环境

- Node.js **24.x**。测试使用 Node 的实验性模块模拟功能。
- pnpm，使用仓库中的 `pnpm-lock.yaml` 安装锁定依赖。
- PostgreSQL 数据库；当前登录服务为 Neon Auth。
- AI 功能需要你自己的服务器端 OpenAI 配置。
- 持久后台生活任务使用 Vercel Workflow，本地开发不能单独证明线上调度正常。

```sh
pnpm install --frozen-lockfile
cp .env.example .env.local
```

填写 `.env.local` 后启动：

```sh
node --env-file=.env.local --run dev
```

也可以先通过自己的运行器加载环境变量，再执行 `pnpm dev`。这里使用 Node 24 的 `--env-file` 显式加载配置。

**域名配置：** `lib/auth.mjs` 中的 `ORIGIN` 固定为原站点地址。运行自己的本地环境或部署到新域名时，需将其改为自己的完整应用 origin，并同步调整 Neon Auth 允许的来源及回调设置。该检查参与身份验证和请求来源校验，请不要直接删除。

应用会在首次相关 API 请求时执行 `lib/db.mjs` 中的数据库初始化。开发请使用独立数据库，避免将测试连接到已有生产用户数据。

## 环境变量

| 变量 | 用途 |
| --- | --- |
| `DATABASE_URL` | PostgreSQL 连接字符串 |
| `NEON_AUTH_BASE_URL` | Neon Auth 服务地址 |
| `NEON_AUTH_COOKIE_SECRET` | 服务端会话 cookie 签名密钥，至少 32 字符 |
| `OPENAI_API_KEY` | 服务端 AI 请求凭据 |
| `PARALLEL_MODERATOR_HASHES` | 可选，管理员账号 ID 的 SHA-256 哈希，逗号分隔 |

`VERCEL_DEPLOYMENT_ID`、`VERCEL_URL` 由 Vercel 部署环境提供。环境变量模板只有空值，不包含任何可用的生产凭据。

## 测试与构建

```sh
pnpm test
pnpm build
```

SQL 端到端验证脚本使用隔离的 PGlite，并以虚构用户运行。默认群聊验证不调用付费模型：

```sh
# 在单独目录安装 @electric-sql/pglite，再把其入口文件的绝对路径填在下面
PGLITE_MODULE_PATH=/absolute/path/to/@electric-sql/pglite/dist/index.js \
  node --experimental-test-module-mocks scripts/verify-groups-sql.mjs
```

`PARALLEL_GROUP_LIVE=1` 会让该脚本调用真实 AI 并产生费用；它不是普通测试所必需的。其他 SQL 验证脚本位于 `scripts/verify-*-sql.mjs`。

已有 GLB 模型随源码提供，无需重新生成即可运行。若需重新雕刻基础网格，`scripts/sculpt-avatar.py` 使用 Python、NumPy 和 scikit-image；具体模型设计见 `scripts/avatar-model.md`。

## 部署

使用自己的 Vercel 项目导入仓库，在项目设置中填写环境变量。仓库已有构建命令和锁定安装配置，后台任务通过 `workflow/nitro` 集成。首次上线后检查 `/api/health`、登录、单人生活、真实授权用户的对话和历史读取。

建议让 Vercel 在 Linux 上从源码构建。macOS 本机构建的产物可能缺少服务器所需的 Sharp / libvips 原生二进制，不宜直接作为 Linux 生产预构建产物上传。

## 数据边界与源码整理

- 这是程序源码和通用资源备份，不是生产数据库备份。真实用户的原始照片、头像、资料、聊天、日志、反馈、登录记录和 IP 不在仓库中。
- `.env.local`、Vercel 项目绑定和令牌、依赖目录、构建缓存及本机输出不会提交。
- `lib/budget-seed.json` 保留文件和迁移接口，但内容设为空数组；原部署的历史计费记录不随源码复制。现有线上数据库和服务未被此整理改动。
- `README.txt` 保留原项目的早期版本说明；当前版本以 `package.json`、`lib/version.mjs` 和本文件为准。
- 地图与第三方依赖的来源和许可声明保留在 `public/assets/maps/**/NOTICE.json`、`public/vendor/` 及各依赖包中。私有仓库备份不等同于对外授予开源许可。

本仓库是当前完整源码快照；此前未使用 Git 管理的修改不具有可恢复的逐次 Git 提交历史。
