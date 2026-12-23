# invest-edu 后台服务框架

Python + FastAPI 的最小工程骨架。只提供可运行的外壳，**登录功能各步骤的实现代码由用户按导师模式逐步手写**。

## 启动

```bash
cd invest-edu/server
python3 -m venv .venv
.venv/bin/pip install --index-url https://pypi.org/simple -r requirements.txt
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 5181
```

健康检查：`curl -s http://127.0.0.1:5181/api/health` → `{"status":"ok"}`；接口文档在 `/api/docs`。

前端开发服务固定 5180，`web/vite.config.ts` 的 `server.proxy` 把 `/api` 转发到 `127.0.0.1:5181`，浏览器只与 5180 同源交互。

依赖只有 `fastapi` 与 `uvicorn[standard]`（开源自费）；SQLite 用 Python 标准库 `sqlite3`。本机全局 pip 镜像是公司提供的 `mirrors.tencent.com`，**本项目不使用**，安装时用 `--index-url https://pypi.org/simple` 显式指定官方源。

## 目录

```
server/
├── app/
│   ├── config.py   # 库文件路径、端口、cookie 名称；不含密钥
│   ├── db.py       # 连接助手，仅开启 PRAGMA foreign_keys = ON
│   └── main.py     # FastAPI 应用与健康检查
├── data/           # SQLite 单文件目录，已被 .gitignore 忽略
├── requirements.txt
└── .gitignore
```

`INVEST_EDU_DB_PATH` 可覆盖库文件路径；默认 `server/data/invest-edu.sqlite`。

## 框架未实现（按步骤手写）

| 步骤 | 内容 |
|---|---|
| 第 3 步 | `accounts` / `login_sessions` 两张表的 `CREATE TABLE`（对齐技术文档 6.2） |
| 第 4 步 | 账号初始化脚本：带盐 `hashlib.scrypt` 哈希，密码不落明文、不进仓库 |
| 第 5 步 | `/api/login` 校验接口：固定失败文案、不提示账号是否存在 |
| 第 6 步 | 会话建立、失效判断、`/api/auth/me`、退出清理与 `HttpOnly` cookie |
| 第 7 步 | 前端登录页、路由守卫、退出按钮接入接口 |
| 第 8 步 | V1/V5 验收、绕过测试、按账号隔离、合规重审清单 |

`db.py` 不含建表语句，健康检查不访问数据库；`data/` 下不预置任何库文件或账号数据。
