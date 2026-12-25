# invest-edu 后台服务

Python + FastAPI 的后台服务，已实现内置账号登录（F13 / M8 / 8.8）、会话管理、课程进度（M1）与复盘输出物（M5 / V8）；其余模块按 `docs/` 下文档逐步推进。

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
│   ├── utils.py         # 公共时间工具：now_text / later_text（ISO8601 UTC）
│   ├── main.py          # FastAPI 应用、/api/health 与路由挂载
│   ├── auth.py          # /api/login、/api/auth/me、/api/logout
│   ├── course.py        # /api/course/step、/api/course/answer
│   └── review.py        # /api/review/outputs 系列
├── db/
│   ├── init_db.py                # accounts / login_sessions
│   ├── create_account.py         # 内置账号初始化：带盐 scrypt 哈希
│   ├── init_course_steps.py      # course_steps + 4 行课程内容
│   ├── init_learning_progress.py # learning_progress
│   └── init_review_outputs.py    # review_outputs + 按账号/层级索引
├── data/                # SQLite 单文件目录，已被 .gitignore 忽略
├── requirements.txt
└── .gitignore
```

`INVEST_EDU_DB_PATH` 可覆盖库文件路径；默认 `server/data/invest-edu.sqlite`。

脚本都在 `db/` 下，要从 `server/` 目录用模块方式运行（否则找不到 `app` 包）：

```bash
.venv/bin/python -m db.init_db
.venv/bin/python -m db.create_account
.venv/bin/python -m db.init_course_steps
.venv/bin/python -m db.init_learning_progress
.venv/bin/python -m db.init_review_outputs
```

`db.py` 不含建表语句，健康检查不访问数据库；仓库不预置库文件或账号数据，`data/` 已被 `.gitignore` 忽略。

## 接口

| 接口 | 行为 |
|---|---|
| `GET /api/health` | 健康检查，返回 `{"status":"ok"}` |
| `POST /api/login` | 校验账号与密码；成功返回用户信息并下发 `HttpOnly` cookie；失败统一 401 与固定文案，不提示账号是否存在 |
| `GET /api/auth/me` | 读 cookie、查会话表（未失效、账号启用）返回用户信息；否则 401 |
| `POST /api/logout` | 删除服务端会话记录并下发过期 cookie |
| `GET /api/course/step` | 按账号进度返回当前一步（正文、题干与选项、出处、总步数、完成状态）；无进度时惰性创建 |
| `POST /api/course/answer` | 比对判断题、返回库里的反馈文案；答对才推进 `current_step_id`，末步置 `completed = 1` |
| `GET /api/review/outputs` | 按账号返回五层输出物（层级升序、创建时间倒序），含内容与回看状态 |
| `POST /api/review/outputs` | 保存一条输出物；层级限 1-5、内容非空，`related_target` 仅第 2 层（自选池）可传 |
| `POST /api/review/outputs/{output_id}/reviewed` | 标记已回看；`WHERE id = ? AND account_id = ?` 保证按账号隔离，越权返回 404 |

## 数据库结构

单文件 `data/invest-edu.sqlite`，当前已落地 5 张表：

```mermaid
erDiagram
    accounts ||--o{ login_sessions : "一个账号可有多条会话"
    accounts ||--o| learning_progress : "账号+课程一条进度"
    accounts ||--o{ review_outputs : "一个账号可有多条输出物"
    course_steps ||..o{ learning_progress : "course_id / step_id 逻辑关联，无外键"

    accounts {
        INTEGER account_id PK "AUTOINCREMENT"
        TEXT username "UNIQUE, NOT NULL"
        TEXT password_hash "打包串 scrypt$N$r$p$salt$hash"
        INTEGER enabled "CHECK 0/1, DEFAULT 1"
    }
    login_sessions {
        TEXT session_id PK "sha256(凭证)，不是凭证原文"
        INTEGER account_id FK "REFERENCES accounts"
        TEXT created_at "ISO8601 UTC"
        TEXT expires_at "ISO8601 UTC"
    }
    course_steps {
        TEXT course_id PK "复合主键 1/2"
        INTEGER step_id PK "复合主键 2/2"
        TEXT stage "阶段"
        TEXT body "正文"
        TEXT question_json "题干与选项 JSON"
        TEXT feedback_json "对错反馈 JSON"
        TEXT source "内容出处"
        INTEGER license_checked "授权核验状态"
    }
    learning_progress {
        INTEGER account_id PK "复合主键 1/2, FK accounts"
        TEXT course_id PK "复合主键 2/2"
        INTEGER current_step_id "对应 course_steps.step_id"
        INTEGER completed "CHECK 0/1"
        TEXT updated_at "ISO8601 UTC"
    }
    review_outputs {
        INTEGER id PK "AUTOINCREMENT"
        INTEGER account_id FK "REFERENCES accounts"
        INTEGER level "CHECK 1-5"
        TEXT output_type "输出物类型"
        TEXT content "内容"
        TEXT related_target "仅自选池记录，可空"
        TEXT created_at "ISO8601 UTC"
        INTEGER reviewed "CHECK 0/1, DEFAULT 0"
    }
```

口径要点：

- `accounts` 与 `login_sessions`：密码带盐 `hashlib.scrypt` + `hmac.compare_digest` 比对；凭证原文只在 `HttpOnly; SameSite=lax` cookie 里，库里只存哈希；失效、退出、账号禁用统一 401。
- `course_steps` 与 `learning_progress`：`course_id` / `step_id` 复合主键保证同课步骤唯一且有序；`current_step_id` 对应步骤号，时间字段统一 ISO8601 UTC 文本，便于直接比较。
- 外键 `learning_progress.account_id`、`login_sessions.account_id`、`review_outputs.account_id` 均指向 `accounts.account_id`；`get_connection()` 每次连接都会开启 `PRAGMA foreign_keys = ON`。
- `review_outputs` 按账号隔离，`idx_review_outputs_account(account_id, level)` 服务于按层级回看；`related_target` 可空且只用于自选池记录。
- 业务数据按 `account_id` 隔离；实验通道记录（`self_only` 时才有）不进默认通道。

### 后续规划：RAG 派生索引（未建表）

按已定的存储分层，助教 RAG 不做第二个数据库，复用同一份内容源，在同一 SQLite 文件里新增两张**派生表**：

- `content_chunks`：块文本、来源类型、来源 id、出处、授权核验状态。
- `content_embeddings`：块 id、向量、embedding 模型与版本。

索引只保存"怎么找到内容源"，不复制正文，可由 `course_steps`、已核对内容、带三个留痕字段的数值实体重建；检索范围限定在自有存储与已核对课程内容（技术文档 8 章），回答附出处、AI 生成标识、免责并写入问答留痕。该设计属 M4 助教模块的第 0 步，**目前未建表**，上图不含它们。

## 未实现（后续模块）

- 后续：M2 数据与口径、M3 采集调度、M4 助教问答（含上述 RAG）、M6 规则层留痕与边界拦截（含问答留痕展示）、M7 实验通道（默认 `off`、界面无入口）。
- 未定案议题：采集侧可配置 workflow / 行情监控 agent，见 `docs/采集架构设想.md`（7 项待决问题）。
