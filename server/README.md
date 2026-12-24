# invest-edu 后台服务

Python + FastAPI 的后台服务，已实现内置账号登录（F13 / M8 / 8.8）与会话管理；其余模块按 `docs/` 下文档逐步推进。

## 启动

```bash
cd invest-edu/server
python3 -m venv .venv
.venv/bin/pip install --index-url https://pypi.org/simple -r requirements.txt
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 5181 --reload
```

健康检查：`curl -s http://127.0.0.1:5181/api/health` → `{"status":"ok"}`；接口文档在 `/api/docs`。

前端开发服务固定 5180，`web/vite.config.ts` 的 `server.proxy` 把 `/api` 转发到 `127.0.0.1:5181`，浏览器只与 5180 同源交互。

依赖只有 `fastapi` 与 `uvicorn[standard]`（开源自费）；SQLite 用 Python 标准库 `sqlite3`。本机全局 pip 镜像是公司提供的 `mirrors.tencent.com`，**本项目不使用**，安装时用 `--index-url https://pypi.org/simple` 显式指定官方源。

## 目录

```
server/
├── app/
│   ├── config.py        # 库文件路径、端口、cookie 名称；不含密钥
│   ├── db.py            # 连接助手，仅开启 PRAGMA foreign_keys = ON
│   ├── main.py          # FastAPI 应用、/api/health 与路由挂载
│   └── auth.py          # /api/login、/api/auth/me、/api/logout
├── init_db.py           # 建表脚本：accounts / login_sessions（6.2）
├── create_account.py    # 内置账号初始化：带盐 scrypt 哈希，密码不落明文
├── data/                # SQLite 单文件目录，已被 .gitignore 忽略
├── requirements.txt
└── .gitignore
```

`INVEST_EDU_DB_PATH` 可覆盖库文件路径；默认 `server/data/invest-edu.sqlite`。

## 接口与数据

| 接口 | 行为 |
|---|---|
| `GET /api/health` | 健康检查，返回 `{"status":"ok"}` |
| `POST /api/login` | 校验账号与密码；成功返回用户信息并下发 `HttpOnly` cookie；失败统一 401 与固定文案，不提示账号是否存在 |
| `GET /api/auth/me` | 读 cookie、查会话表（未失效、账号启用）返回用户信息；否则 401 |
| `POST /api/logout` | 删除服务端会话记录并下发过期 cookie |

两张表由 `init_db.py` 创建（对齐技术文档 6.2）：

- `accounts`：`account_id INTEGER PRIMARY KEY AUTOINCREMENT`、`username TEXT NOT NULL UNIQUE`、`password_hash TEXT NOT NULL`、`enabled INTEGER`（CHECK 0/1，默认 1）。
- `login_sessions`：`session_id TEXT PRIMARY KEY`（存 `sha256(凭证)`，不是凭证原文）、`account_id INTEGER NOT NULL REFERENCES accounts(account_id)`、`created_at` / `expires_at`（ISO8601 UTC 文本）。

安全口径：密码用带盐 `hashlib.scrypt` + `hmac.compare_digest` 比对，打包串 `scrypt$N$r$p$salt$hash` 存「密码哈希」字段；凭证原文只在 `HttpOnly; SameSite=lax` cookie 里，库里只存哈希；失效、退出、账号禁用统一 401。真实账号名与密码不写进文档或仓库，`data/` 已被 `.gitignore` 忽略。

脚本用法（在 `server/` 下，用 `.venv/bin/python` 执行）：

```bash
.venv/bin/python init_db.py
.venv/bin/python create_account.py
```

`db.py` 不含建表语句，健康检查不访问数据库；仓库不预置库文件或账号数据。

## 未实现（后续模块）

每日采集与数值实体、自费模型服务接入与拒答模板、复盘输出物与问答留痕落库、实验通道（默认不注册、界面无入口）；采集侧可配置 workflow 设想见 `docs/采集架构设想.md`，属未定案议题。
