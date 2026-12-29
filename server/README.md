# invest-edu 后台服务

Python + FastAPI 的后台服务，已实现内置账号登录（F13 / M8 / 8.8）、会话管理、课程进度（M1）、复盘输出物（M5 / V8）、采集 agent 第一版、助教问答留痕（M4 / 6-6，非向量检索链路）与数据与口径页面（M2 / V3）；其余模块按 `docs/` 下文档逐步推进。

## 启动

```bash
cd invest-edu/server
python3 -m venv .venv
.venv/bin/pip install --index-url https://pypi.org/simple -r requirements.txt
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 5181 --reload
```

健康检查：`curl -s http://127.0.0.1:5181/api/health` → `{"status":"ok"}`；接口文档在 `/api/docs`。

前端开发服务固定 5180，`web/vite.config.ts` 的 `server.proxy` 把 `/api` 转发到 `127.0.0.1:5181`，浏览器只与 5180 同源交互。

依赖写在 `requirements.txt`：`fastapi` 与 `uvicorn[standard]` 承担 Web API，`akshare>=1.20.94,<2.0`（MIT）承担行情取数并随附 pandas 等传递依赖；SQLite 用 Python 标准库 `sqlite3`。本机全局 pip 镜像是公司提供的 `mirrors.tencent.com`，**本项目不使用**，安装时用 `--index-url https://pypi.org/simple` 显式指定官方源。AkShare 要求 Python ≥ 3.11.5（当前 `.venv` 为 3.11.6）；官方项目概览声明数据来自公开数据源、**仅用于学术研究且商用风险自负**，即代码许可与数据授权分离（技术文档 6.2）。

## 目录

```
server/
├── app/
│   ├── main.py                   # FastAPI 应用、/api/health 与路由挂载
│   ├── api/                      # 接口声明集中
│   │   ├── auth.py               # /api/login、/api/auth/me、/api/logout
│   │   ├── course.py             # /api/course/list、/api/course/step、/api/course/answer
│   │   ├── review.py             # /api/review/outputs 系列
│   │   ├── collection.py         # /api/collection/workflows、/api/collection/runs 系列
│   │   ├── assistant.py          # /api/assistant/ask、/api/assistant/traces
│   │   └── data.py               # /api/data/quotes
│   ├── core/                     # 工具函数与基础设施集中
│   │   ├── config.py             # 库文件路径、端口、cookie 名称、休市日与数据源冷却/缓存配置；不含密钥
│   │   ├── db.py                 # 连接助手，仅开启 PRAGMA foreign_keys = ON
│   │   ├── utils.py              # 公共时间工具：now_text / later_text（ISO8601 UTC）
│   │   ├── security.py           # token_hash / verify_password / current_account
│   │   ├── guard.py              # 边界拦截与回答类型判定、固定拒答模板
│   │   ├── retrieval.py          # 非向量检索层：chunks 定位 → 回内容源取正文与出处
│   │   └── answer.py             # 回答模板组装与免责文案
│   ├── collection/               # 采集 agent 业务实现
│   │   ├── engine.py             # 解释型执行器、运行记录与节点状态
│   │   ├── providers.py          # provider 抽象、AkShare 接入、失败分类与换源
│   │   ├── calendar.py           # 定时触发前的轻量交易日历判断
│   │   ├── source_chain.py       # 主源→备源自动切换、限流冷却与响应缓存
│   │   └── summary.py            # 占位总结节点与 content_summaries 产物
├── db/
│   ├── init_db.py                # accounts / login_sessions
│   ├── create_account.py         # 内置账号初始化：带盐 scrypt 哈希
│   ├── init_course_steps.py      # course_steps + 5 行按真实顺序的开户课程
│   ├── init_reading_data.py      # course_steps 追加 5 行「看数据与做研究」课程
│   ├── init_investment_basics.py # course_steps 追加 6 行「投资入门：财报与估值」课程
│   ├── init_risk_suitability.py  # course_steps 追加 4 行「风险测评与适当性」课程
│   ├── init_financial_statements.py # course_steps 追加 4 行「三表与指标口径」课程
│   ├── init_learning_progress.py # learning_progress
│   ├── init_review_outputs.py    # review_outputs + 按账号/层级索引
│   ├── init_workflows.py         # workflow_definitions / workflow_runs / workflow_run_steps
│   ├── init_daily_quotes.py      # daily_quotes（数值实体三留痕字段）
│   ├── init_collection_snapshots.py # collection_snapshots（每次采集的标的台账）
│   ├── init_content_summaries.py # content_summaries（AI 总结产物）
│   ├── init_rag_index.py         # content_chunks / content_embeddings（派生索引）
│   ├── init_qa_traces.py         # qa_traces（问答留痕）
│   └── run_scheduled.py          # 定时触发入口（独立脚本，跑完即退出）
├── data/                # SQLite 单文件目录，已被 .gitignore 忽略
├── requirements.txt
└── .gitignore
```

结构约定：按技术职责分层。`app/` 根只放 `main.py` 与 `__init__.py`；**接口声明全部进 `api/`**，**工具函数与基础设施全部进 `core/`**，采集 agent 的业务实现放 `collection/`；`db/` 只放初始化脚本。接口依赖 `..core.db` / `..core.utils` / `..core.security`，`current_account` 由 `core/security.py` 提供；新增接口不再新建业务目录，直接加 `api/` 下的模块并在 `main.py` 挂载。

`INVEST_EDU_DB_PATH` 可覆盖库文件路径；默认 `server/data/invest-edu.sqlite`。

脚本都在 `db/` 下，要从 `server/` 目录用模块方式运行（否则找不到 `app` 包）：

```bash
.venv/bin/python -m db.init_db
.venv/bin/python -m db.create_account
.venv/bin/python -m db.init_course_steps
.venv/bin/python -m db.init_reading_data
.venv/bin/python -m db.init_investment_basics
.venv/bin/python -m db.init_risk_suitability
.venv/bin/python -m db.init_financial_statements
.venv/bin/python -m db.init_learning_progress
.venv/bin/python -m db.init_review_outputs
.venv/bin/python -m db.init_workflows
.venv/bin/python -m db.init_daily_quotes
.venv/bin/python -m db.init_collection_snapshots
.venv/bin/python -m db.init_content_summaries
.venv/bin/python -m db.init_rag_index
.venv/bin/python -m db.init_qa_traces
```

定时触发单独用 `.venv/bin/python -m db.run_scheduled`：跑完即退出、不常驻；cron 配置尚未做。触发前先判周末与 `INVEST_EDU_HOLIDAYS`（YYYYMMDD、逗号分隔）里配置的休市日，非交易日直接退出、不生成运行记录；交易所公布安排需自行配置，代码里不硬编码猜测值。

`core/db.py` 不含建表语句，健康检查不访问数据库；仓库不预置库文件或账号数据，`data/` 已被 `.gitignore` 忽略。

## 接口

| 接口 | 行为 |
|---|---|
| `GET /api/health` | 健康检查，返回 `{"status":"ok"}` |
| `POST /api/login` | 校验账号与密码；成功返回用户信息并下发 `HttpOnly` cookie；失败统一 401 与固定文案，不提示账号是否存在 |
| `GET /api/auth/me` | 读 cookie、查会话表（未失效、账号启用）返回用户信息；否则 401 |
| `POST /api/logout` | 删除服务端会话记录并下发过期 cookie |
| `GET /api/course/list` | 按 `course_steps` 分组返回课程 id 与总步数；课程清单来自库，不是前端硬编码 |
| `GET /api/course/step` | 可选 `course_id`（默认 `account_opening`，且只接受库里已有的课程，否则 404）；按账号进度返回当前一步（正文、题干与选项、出处、总步数、完成状态）；无进度时按 `(account_id, course_id)` 惰性创建 |
| `POST /api/course/answer` | 请求体可选 `course_id`（默认同 `GET`，不存在返回 404）；比对判断题、返回库里的反馈文案；答对才推进该课的 `current_step_id`，末步置 `completed = 1` |
| `GET /api/review/outputs` | 按账号返回五层输出物（层级升序、创建时间倒序），含内容与回看状态 |
| `POST /api/review/outputs` | 保存一条输出物；层级限 1-5、内容非空，`related_target` 仅第 2 层（自选池）可传 |
| `POST /api/review/outputs/{output_id}/reviewed` | 标记已回看；`WHERE id = ? AND account_id = ?` 保证按账号隔离，越权返回 404 |
| `GET /api/collection/workflows` | 返回流程定义列表（含 `definition_json`、触发类型、启用状态） |
| `POST /api/collection/workflows` | 新建流程定义；流程名非空且不可重名，节点列表存成 `{"nodes": [...]}` |
| `PUT /api/collection/workflows/{workflow_id}` | 更新已有流程定义的名称、触发方式、节点列表与启用状态；流程不存在 404，名称为空 / 与别的流程重名 / 触发方式不在 manual·schedule·subscription / `enabled` 非 0·1 均 400；`created_at` 不动、`updated_at` 刷新，不传 `enabled` 时保持原值 |
| `PUT /api/collection/workflows/{workflow_id}/enabled` | 只改启用状态，请求体仅 `enabled`（0/1）；流程不存在 404、值非法 400；不动名称 / 定义 / 触发方式 / 创建时间，只刷新 `updated_at`，不触发运行 |
| `GET /api/collection/runs` | 按运行 id 倒序返回运行记录，可按 `workflow_id` 过滤、`limit` 限 1-100 |
| `GET /api/collection/runs/{run_id}/steps` | 按 `step_index` 返回该次运行的节点状态、provider 与失败原因 |
| `GET /api/collection/runs/{run_id}/snapshots` | 按代码返回该次运行的采集台账：本次条数、与库里已有数据比的新增 / 有变化 / 没变条数、最新交易日、来源与口径；旧运行返回空列表 |
| `POST /api/collection/workflows/{workflow_id}/run` | 手动触发一次执行，返回 `run_id`；流程不存在或停用返回 400 |
| `POST /api/assistant/ask` | 先 `current_account` 与边界拦截，再走非向量检索组装回答；返回回答类型、正文、引用出处、AI 生成标识、免责与 `retrieved`，并写一条 `qa_traces` |
| `GET /api/assistant/traces` | 按账号隔离返回最近 50 条问答留痕（时间、问题、回答类型、引用出处、AI 生成标识、实验通道状态），**不返回回答正文** |
| `GET /api/data/quotes` | 返回库里可选的 `code` 列表、所选标的的日线记录（含数据源 / 采集时间 / 口径三留痕字段）、最近一次采集运行状态与更新时间；`code` 只接受库里已有的值，`limit` 限 1-200 |

上述接口除 `/api/health`、`/api/login` 与 `/api/logout` 外均要求登录态，未登录统一 401。

## 数据库结构

单文件 `data/invest-edu.sqlite`，当前已落地 14 张业务表（另有 SQLite 内部的 `sqlite_sequence`）。下图是账号、课程与复盘相关的 5 张基础表，采集与 RAG 相关的表见后文：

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

### RAG 派生索引与问答留痕（非向量检索链路已实现，向量待定）

按已定的存储分层，助教 RAG 不做第二个数据库，复用同一份内容源，在同一 SQLite 文件里的**派生表与留痕表**：

- `content_chunks`：来源类型、来源 id、出处、授权核验状态、创建时间；**只做定位，不存正文**（与「索引不复制正文」口径一致，原先记录的「块文本」已修订）。
- `content_embeddings`：块 id、向量（第一版可空）、embedding 模型与版本、创建时间；表结构已建但**未写向量**，模型与维度待单独定。
- `content_summaries`：采集总结产物唯一一份正文，带数据源 / 采集时间 / 口径三留痕字段、模型与生成配置版本、AI 生成标识、授权核验与状态原因。
- `daily_quotes`：采集入库的数值实体，带三留痕字段。
- `qa_traces`：问答留痕，按 `account_id` 外键隔离；含时间、问题、回答类型、正文、引用出处、AI 生成标识、是否来自实验通道（恒为否）。

索引只保存"怎么找到内容源"，不复制正文，可由 `course_steps`、已核对内容、带三个留痕字段的数值实体与 `content_summaries` 重建；检索范围限定在自有存储与已核对课程内容（技术文档 8 章），回答附出处、AI 生成标识、免责并写入问答留痕。2026-12-28 已实现**非向量版**检索链路（`content_chunks` 定位 → 回内容源取正文与出处）与「我的与复盘」留痕回看；向量检索与 `content_embeddings` 写入仍待定，上图不含这些表。

采集侧另有 `workflow_definitions` / `workflow_runs` / `workflow_run_steps` 三张表：流程定义是数据（`definition_json`），运行记录与节点状态分别留痕；`workflow_runs.id` 与 `content_summaries.run_id` 关联总结产物。`collection_snapshots` 是每次采集按 `(run_id, code)` 的台账，记本次条数、新增 / 变化 / 未变、最新交易日、来源与口径；它不改 `daily_quotes` 的表结构，也不建立行情行到运行记录的直接外键。

## 实现状态与后续模块

- 已实现：采集 agent 第一版（流程定义 / 运行记录 / 节点状态三张表、解释型执行器、provider 抽象与 AkShare 接入、数值实体三留痕字段、失败分类与换源、重试降频、手动与定时触发入口、前端三视图），见 `docs/采集agent设计说明.md` 与 `docs/采集架构调研.md`。
- 已实现：第 6 步 6-1～6-5（总结产物 `content_summaries`、占位总结节点与缓存 / 失败分类、两张派生索引表、模型服务只定接口边界）；助教问答 M4 的非向量检索链路与问答留痕展示（6-6a～6-6e，含边界拦截、固定拒答模板、出处与免责、按账号隔离的留痕列表）。
- 已实现：M2 数据与口径（V3）：`GET /api/data/quotes`、数据页切换器 / 历史收盘价曲线（交易日横轴、收盘价纵轴刻度与「元」单位、网格与悬停提示）/ 三张指标卡与口径展开、数据正常 / 数据缺失 / 采集失败三类状态与「前往采集流程重试」入口、数据页与全局顶部栏更新时间取自采集运行记录；不补估算值、不造缺失日；数据页「唤起助教」联动（F10）经轻量自定义事件把口径类问题预填进对话浮层，不自动发送、不自动写留痕。见 `docs/采集agent设计说明.md` 9.4、9.5 节。
- 已实现：课程内容完善（`reading_data` 5 步「看数据与做研究」）：正文与出处只用项目自有文档口径，官方公开投教资料与 GitHub 开源仓库只作事实核对、不入库，`license_checked` 保持 `0`；`GET /api/course/list` 提供课程清单，`course/step` 与 `course/answer` 支持可选 `course_id` 且按 `(account_id, course_id)` 隔离进度，课程页有切换器。来源核实与合规边界见 `docs/课程内容来源调研.md`、`docs/投资策略开源调研.md`。
- 已实现：投资知识主课 `investment_basics` 6 步（三张报表 / 五类财务分析 / 估值指标口径 / 适用条件与局限 / 风险与分散 / 从数字到方法论），课程页默认显示该课；正文与出处都用自有文档口径 + 通用财务事实的原创表述，`license_checked=0`，`BLOCK_KEYWORDS` 与 V9 词扫描零命中。见 `docs/课程内容来源调研.md` 第 8 节。
- 已实现：规划课程收尾（`risk_suitability` 4 步「风险测评与适当性」、`financial_statements` 4 步「三表与指标口径」），课程页切换清单与中文名映射同步补齐；开户教程的占位内容也已按产品文档 6.2 的真实顺序替换为 5 步（准备材料 / 身份验证 / 绑卡 / 风险测评问卷 / 提交），每步标注「在真实 App 里对应什么」并配独立判断题，顺序与课程内容实体一致（V2）。现共 5 门课 24 步，正文与出处仍全部用自有文档口径，`license_checked=0`，`BLOCK_KEYWORDS` 与 V9 词扫描零命中；课程默认显示 `investment_basics`，后端默认契约不变。见 `docs/课程内容来源调研.md` 第 4、8 节。
- 已实现：采集流程数据整理（2026-12-29）：8 条测试/示意流程定义清理为 1 条参数写全的「A股日线采集与总结」（`akshare` 取数 + 总结汇总，定时触发），连带清理 14 条测试运行记录与 22 条节点状态；保留 RAG 内容源 `content_summaries:1` 依赖的那条成功运行与数值实体，外键完整。备份在 `server/data/workflow_cleanup_backup_20261229.json`（被忽略），口径见 `docs/采集agent设计说明.md` 9.6 节。
- 已实现：流程编辑（2026-12-29，E1–E3）：`PUT /api/collection/workflows/{workflow_id}` 更新定义，前端流程列表新增「编辑」入口，`WorkflowEditor` 载入现有流程并支持改名称 / 触发方式 / 启用状态（switch 开关，`role="switch"` 且键盘可达）/ 节点类型与节点参数（JSON 框），保存走 `PUT`、新建仍走 `POST`；节点除三个固定字段外的参数原样写回，不丢 `symbol` / 日期 / 复权口径与 `summary` 节点；流程列表的启用状态也是同款 switch，点一下直接走 `PUT /api/collection/workflows/{workflow_id}/enabled` 启停（只改 `enabled`，不提交整包定义、不触发运行）；不提供删除流程接口、编辑不自动触发运行。见 `docs/采集agent设计说明.md` 9.7 节。
- 已实现：采集标的清单（2026-12-29）：数据源节点支持 `symbols` 代码列表，执行器按清单逐个取数后合并写入 `daily_quotes`，单个 `symbol` 的老定义仍兼容；流程编辑器的数据源节点有「股票代码（多个用逗号分隔）」输入框，数据页切换器按库里 `DISTINCT code` 自动出现多只票。见 `docs/采集agent设计说明.md` 9.8 节。
- 已实现：定时触发的交易日判断与失败来源留痕（2026-12-29）：`app/collection/calendar.py` 判周末与可配置休市日，`db/run_scheduled.py` 非交易日直接退出且不生成运行记录；两个 AkShare provider 的失败原因补「来源=<接口名>；代码=<股票代码>」，异常分类与重试策略不变。见 `docs/采集agent设计说明.md` 9.9 节。
- 已实现：每次采集台账（2026-12-29）：新增第 14 张业务表 `collection_snapshots`，`engine.run_source_node` 写 `daily_quotes` 前比对该行是否已存在、数值或来源是否变化，按 `(run_id, code)` 记本次条数、新增 / 有变化 / 没变、最新交易日、来源与口径；`GET /api/collection/runs/{run_id}/snapshots` 供运行详情的「本次采集」视图展示，旧运行返回空列表。见 `docs/采集agent设计说明.md` 9.10 节。
- 已实现：多源捞数与限流保护（2026-12-29）：新增 `akshare_tx`（腾讯日线，`stock_zh_a_hist_tx`）作生产流程主源，新浪接受无前缀代码，东财退到兜底链最后；`collection/source_chain.py` 按「主源→备源」自动切换，被限流的源冷却 300 秒不再请求上游，同参数响应缓存 300 秒，多标的串行间隔 1 秒（三项可用 `INVEST_EDU_SOURCE_COOLDOWN` / `INVEST_EDU_SOURCE_CACHE_TTL` / `INVEST_EDU_SOURCE_INTERVAL` 覆盖）；`workflow_run_steps.provider` 记实际使用的源，冷却与缓存只存进程内、不落库。见 `docs/采集agent设计说明.md` 9.11 节。
- 已实现：数据库整理（2026-12-29，第二次）：删除示意行情 `DEMO-001`、7 条演示问答留痕、4 条测试复盘输出物与 9 条过期会话（共 21 行）；保留生产流程、3 条真实运行记录与节点状态、20 条腾讯真实行情、1 条采集台账、3 条总结产物与 RAG 出处链、课程内容与学习进度。备份在 `server/data/db_cleanup_backup_20261229.json`（被忽略），口径见 `docs/采集agent设计说明.md` 9.12 节。
- 后续：M6 规则层其余留痕与边界拦截、M7 实验通道（默认 `off`、界面无入口）、向量检索与 `content_embeddings` 写入策略；完整交易日日历实体与动态日期区间、cron 配置仍待定案（当前只做周末 + 可配置休市日的轻量判断）。
- 未定案议题：cron 配置、交易日日历实体、自费模型服务接入与预算数值、embedding 模型与维度、索引重建，见 `docs/采集架构设想.md`（7 项待决问题）与 `docs/采集agent设计说明.md` 第 9 节。
