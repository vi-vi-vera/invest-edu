# 采集 agent 设计说明：自动总结汇总与 RAG 准备（2026-12-25 定案 · 2026-12-28 更新）

> 状态：应「将收集到的数据自动总结汇总并存入数据库，方便后续的 RAG 检索」记录；2026-12-25 追加第 8、9 章定案。**实现由用户手写**：AI 只在回复里给参考代码、命令与验收口径，不直接改业务代码。沿用调研红线，不复制任何开源项目代码；AkShare 已按官方源安装（MIT，1.20.94），技术文档 7.1 的接口名已按 1.20.46 更名单独修订；未做 git 操作。
>
> 2026-12-28 进度：第 1～5 步已实现并验收（建表、执行器、Web API、provider 抽象与 AkShare、三留痕字段、失败分类换源、重试降频、手动 / 定时触发、前端三视图）；第 6 步 6-1～6-5 已实现；6-6 / M4 非向量检索链路与问答留痕展示已实现并验收（见 9.3）；M2 数据与口径已实现并验收，采集产物可在数据页与全局顶部栏查看（见 9.4）。向量检索、embedding 模型与维度、自费模型服务接入仍待单独定。

---

## 1. 一句话结论

把「总结汇总」作为采集流程末端的一个**可选、异步**节点；产物是一份**新的自有内容（AI 生成）**，单独落一张派生内容表，`content_chunks` / `content_embeddings` 只记怎么找到它，正文不再抄第二遍。这样既方便后续 RAG 检索，也不破坏已定的「索引只保存怎么找到内容源，不复制正文，可由内容源重建」口径。

## 2. 需求落在哪

| 层 | 变化 |
|---|---|
| 界面 | 节点库加「总结汇总（AI 生成）」；流程定义末端加一个异步节点；运行详情的留痕里能看到「总结产物：已生成 / 未生成」 |
| 流程定义 | 多一种节点类型，参数写清：总结范围、模型与生成配置版本、预算上限、失败策略 |
| 执行器 | 采集写入成功后触发总结节点；总结失败不影响已完成的采集写入，只把状态与原因写进运行记录 |
| 数据库 | 新增一张派生内容表（暂名 `content_summaries`）；已规划的两张派生表按原设计扩展来源类型，仍**未建表** |
| 检索（M4，未实现） | 向量 → 块 → 来源 → 回到内容实体取正文与出处；回答附 AI 生成标识、引用出处、免责并写问答留痕 |

## 3. 必须先处理的口径冲突

| 已定口径（一手） | 直接把总结塞进索引的问题 | 处理方式 |
|---|---|---|
| `server/README.md`「索引只保存怎么找到内容源，不复制正文，可由 `course_steps`、已核对内容、带三个留痕字段的数值实体重建」 | 若把 AI 总结文本复制进 `content_chunks` 的块文本，索引开始承载正文，重建还要依赖当时的模型输出 | 总结正文只在 `content_summaries` 存一份；`content_chunks` 增加来源类型 `summary`，`source_id` 指向它，只承担定位；`content_embeddings` 只存块 id、向量、模型与版本 |
| `技术文档.md:258`「检索来源只读自有存储（数值实体、课程内容、已核对内容）与课程出处；不引入外部实时检索作为回答依据」 | 总结产物是 AI 二次生成内容，不能算「已核对内容」直接放行 | 明确它是**自有存储里的派生内容**：带出处、授权核验状态、模型与版本、生成配置版本，可由原始数值实体 + 运行记录 + 模型版本重建；检索时按来源类型区分，回答里的引用仍指回原始出处 |
| `产品文档.md:188`「任何数字必须可回溯；任何 AI 输出必须可识别为 AI 生成」、`技术文档.md:151` 内容性质按来源判定 | 总结里的数字若脱离留痕，就无法回溯 | 总结产物保留数值实体的三个留痕字段（数据源 / 采集时间 / 口径），并带显式 AI 生成标识状态、引用出处、免责 |
| `产品文档.md:41` 把「输出具体标的结论」从产品结构上隔离；`技术文档.md:324` 边界拦截在检索前 | 自动总结容易滑向具体标的结论或收益话术 | 节点职责限定为「汇总与口径说明」；产出前经边界与回答类型判定，命中具体标的类走拒答模板；实验通道默认 `off`，总结不进默认通道以外的输出 |
| `技术文档.md:35/88/299`「自费模型服务只写接口边界与通用环境变量命名，不写调用代码」、`:373` 密钥自费自有、不落文档不进仓库 | 设计里容易写成调用代码或写入密钥 | 只定义节点与模型服务之间的接口边界和通用环境变量命名；密钥、模型名、预算数值不写进文档或仓库 |
| `docs/采集架构设想.md` 待决问题 4「模型调用：自费服务、缓存、调用量上限、留痕与边界拦截」 | 每批采集都调一次模型，成本与重复生成不可控 | 同一 `run_id` 不重复生成（缓存）、按运行计预算上限、失败可重试并记原因、每次调用写留痕 |

## 4. 具体设计

### 4.1 节点：总结汇总（AI 生成）

- **位置**：采集流程「写入与留痕」之后，异步、可选；也能定时对「尚未总结」的批次补跑。
- **输入**：本次运行记录里已留痕的数值实体、采集时间、口径、出处；不读外部实时检索。
- **输出**：一段汇总文本 + 一小段口径说明；只描述「这批数据是什么、来自哪、什么时候采集、口径是什么、哪些缺失或失败」，不给具体标的结论、不出现收益承诺与诱导话术。
- **参数（写进流程定义的数据里）**：总结范围、生成配置版本、预算上限、超时与重试、失败策略、只读声明。
- **失败处理**：不影响已落库的采集数据；运行记录里标「总结未生成」+ 原因（限流 / 额度耗尽 / 认证错误 / 上游无响应分开记，沿用 Vibe-Trading News 的错误分类经验）；可从该节点重试。

### 4.2 实体（字段清单，暂名，待修订）

`content_summaries`：

| 字段 | 用途 |
|---|---|
| `summary_id` | 主键 |
| `run_id` | 指向本次运行记录，保证可追溯与缓存去重 |
| `source_ref` | 指回原始数值实体 / 课程内容 |
| `summary_text` | 总结正文，**唯一一份** |
| `model` / `model_version` / `prompt_version` | 模型与生成配置版本，用于重建与口径核对 |
| `created_at` | ISO8601 UTC |
| `ai_generated` | 显式标识状态，恒为真 |
| `source` / `collected_at` / `caliber` | 数值实体三个留痕字段：数据源 / 采集时间 / 口径 |
| `license_checked` | 授权核验状态，对齐 `course_steps.license_checked` |
| `experiment_channel` | 是否来自实验通道，默认通道恒为否 |
| `status` / `failure_reason` | 生成状态与失败原因 |

已规划的两张派生表（M4 第 0 步，仍未建表）：

- `content_chunks`：块文本、来源类型、来源 id、出处、授权核验状态 → **增加来源类型 `summary`**，`source_id` 指向 `content_summaries.summary_id`。
- `content_embeddings`：块 id、向量、embedding 模型与版本 → 不变，不存正文。

> 表名与字段最终定案属于 `docs/技术文档.md` 第 6 章实体修订，需要单独修订；本文档不改动既有口径。

### 4.3 检索链路（只描述，未实现）

提问 → **边界拦截在检索前**判定回答类型，命中具体标的类直接转拒答模板 → `content_embeddings` 找块 → `content_chunks` 按来源类型与来源 id 定位 → 回 `content_summaries` / `course_steps` / 数值实体取正文与出处 → 生成回答，附 AI 生成标识、引用出处、免责 → 写问答留痕（时间、问题、回答类型、正文引用出处、标识状态、是否来自实验通道）。

总结产物在回答里作为「AI 生成的汇总内容」引用，引用出处指回原始数值实体或课程出处，不把总结本身当权威数据源。

### 4.4 成本与留痕

调用量上限按运行计；同一 `run_id` 命中缓存不重复调模型；每次调用记录模型版本、花费量级与 trace 信息进运行记录/留痕；密钥走自费自有环境变量，不落文档、不进仓库（V10）。

## 5. 界面调整（已同步到 `docs/assets/采集agent界面设计.html`）

- 节点库新增「总结汇总（AI 生成）」，流程定义末端新增第 6 步，标注「异步、可选」。
- 「边界与留痕」卡新增「RAG 索引：派生、可重建、不复制正文」。
- 运行详情「本次留痕」新增「总结产物：已生成 / 未生成 + 模型与版本」。
- 工作原理标注补一条；不变：无一键下单、无实验区入口、不出现真实标的与具体数值、免责条与 AI 生成标识常驻。

## 6. 待决与定案

| 项 | 状态 |
|---|---|
| 第一版是否就做总结节点 | **已定案：先完成采集闭环**，总结节点作为第二步，避免一次引入模型调用、预算与合规三个新变量（用户「按推荐的来」） |
| `content_summaries` 表名与字段 | **暂按第 4.2 节定案**，写进 `docs/技术文档.md` 第 6 章实体清单仍需单独修订 |
| 模型调用预算、缓存与失败口径 | 待第 6 步单独定（对应 `docs/采集架构设想.md` 待决问题 4） |
| embedding 模型与版本、向量维度、索引重建 | 待 M4 第 0 步 |
| 总结内容进 RAG 检索范围后 `技术文档.md:258` 表述 | 待单独修订 |

## 7. 结果在哪看（边界定案）

| 想看什么 | 在哪看 | 现状 |
|---|---|---|
| 采集回来的数值 | 「数据」页（产品文档 8.4 / UI 文档 8.4）：曲线区 + 三列指标卡 + 口径展开，每个数字带数据源 / 采集时间 / 口径 | **M2 已实现（2026-12-28，见 9.4）**：`GET /api/data/quotes` 提供真实数值与三留痕字段；切换器、历史收盘价曲线、三张指标卡、口径展开、正常 / 缺失 / 失败三类状态均已接入，更新时间取自采集运行记录 |
| 这次跑得怎么样 | 「采集流程」页三视图：流程列表、流程编辑、运行详情（节点状态时间线 + 本次留痕）；流程列表卡片有最近一次状态 | 第 5 步前端三视图已接真实接口；页面按 UI 文档 5.3 不出现具体数值 |
| 自动总结的正文 | **暂不开放面向用户的入口**；只在留痕显示「已生成 / 未生成 + 模型与版本」，由助教回答附出处呈现（M4 非向量检索链路已实现） | 若要直接看正文，需单独加入口，并带 AI 生成标识、引用出处、免责、留痕，且受边界拦截 |

设计缺口记录：运行详情到「数据」页的数值跳转仍未补（只有「返回数据页」链接），也没有总结正文入口；按第一版边界不补。

## 8. 第一版最小闭环方案（定案）

- **流程定义存成数据，不是代码**：执行器只解释定义；前端只编辑定义、查看运行状态。
- **单进程 + SQLite 单文件**：不引入 Postgres/Redis/S3、K8s、多角色 worker；沿用 `get_connection()`、ISO8601 UTC 文本、参数化查询。
- **新增三张表**（第一版闭环用）：
  - `workflow_definitions`：`id`、`name`、`definition_json`、`trigger_type`、`enabled`、`created_at`、`updated_at`。
  - `workflow_runs`：`id`、`workflow_id` → `workflow_definitions`、`status`、`trigger_type`、`started_at`、`finished_at`、`failure_reason`。
  - `workflow_run_steps`：`id`、`run_id` → `workflow_runs`、`step_index`、`node_type`、`node_name`、`status`、`provider`、`failure_reason`、`started_at`、`finished_at`。
- **鉴权口径**：流程定义与运行记录是平台级配置，不按 `account_id` 隔离；Web API 仍走 `current_account` 校验登录态，未登录统一 401。数值实体等业务数据继续按既有口径处理。
- **第二步能力**：`content_summaries` + `content_chunks`（来源类型 `summary`）+ `content_embeddings`，与总结汇总节点、预算上限、缓存、留痕一起做；不复制正文。
- **不变**：无一键下单、实验开关默认 `off` 且界面无入口、密钥自费自有不落文档不进仓库、AI 生成标识与免责常驻、不引入公司资源。

## 9. 实现路线（分步带做）

| 步 | 做什么 | 验收口径 |
|---|---|---|
| 1 | 建三张表：`server/db/init_workflows.py` | `.venv/bin/python -m db.init_workflows` 后 `PRAGMA table_info` / `foreign_key_list` / `index_list` 与第 8 节字段一致；库文件仍被忽略 |
| 2 | 执行器骨架放 `server/app/collection/engine.py`：读 `definition_json`、按顺序跑节点、写运行记录与节点状态；先用占位 provider，不接 AkShare | 命令行跑一次，库里出现一条 `workflow_runs` 与对应 `workflow_run_steps`，失败步写 `failure_reason` |
| 3 | 接口落 `server/app/api/collection.py`：流程定义与运行记录的读写，挂 `prefix="/api"` | OpenAPI 路径清单、未登录 401、按登录态可读写 |
| 4 | provider 抽象 + 真实数据源节点，写数值实体并带三个留痕字段；失败重试与换源 | 数值实体有三字段；失败原因与换源记录进节点状态；**依赖安装单独确认** |
| 5 | 定时 / 手动触发 + 前端三视图接真实接口；决定要不要补「查看本次数据」跳转 | 浏览器三视图与库里状态一致；构建通过 |
| 6 | 总结汇总节点 + 派生表 + 预算 / 缓存 / 留痕 / 合规检查 | 总结产物可重建、带 AI 生成标识与出处；索引不复制正文 |

> 每一步只引入一个新东西；代码由用户手写，AI 给完整参考代码、命令与真实输出口径，验收通过再进下一步。

### 9.1 第 6 步拆解（2026-12-28）

| 小步 | 做什么 | 验收 |
|---|---|---|
| 6-1 | 建 `content_summaries`（字段按 4.2） | PRAGMA 字段 / 外键 / 索引一致；库文件仍被忽略 |
| 6-2 | 占位总结节点（不调模型）：`NODE_RUNNERS['summary']` 汇总本次运行与数值实体状态，写一条产物 | 产物带三留痕字段、AI 生成标识、模型与版本（占位）、授权核验状态、实验通道默认否；同一 `run_id` 不重复生成 |
| 6-3 | 预算上限、缓存、失败原因分类与留痕 | 失败不影响已落库采集数据；原因区分限流 / 额度耗尽 / 认证错误 / 上游无响应 |
| 6-4 | 派生索引表 `content_chunks`（来源类型 `summary`、`source_id` 定位、出处、授权核验状态，**不存正文**）与 `content_embeddings` | 索引可由内容源重建；正文只在 `content_summaries` 存一份 |
| 6-5 | 模型服务只定接口边界与通用环境变量命名 | 不写调用代码、密钥不落文档不进仓库（技术文档 9.1 / V10） |
| 6-6 | 检索链路（M4 第 0 步，可后置；2026-12-28 已实现非向量版，见 9.3） | 边界拦截在检索前；回答附 AI 生成标识、出处、免责并写问答留痕 |

> 9.1 待决项进度：`server/README.md` 的 `content_chunks`「块文本」口径已在 6-4 修订为只做定位；接哪个自费模型服务、预算数值、embedding 模型与维度仍待单独定。

### 9.2 模型服务接口边界（6-5 定案，2026-12-28）

技术文档 9.1 / 88 / 299 规定：自费模型服务只定义接口边界与通用环境变量命名，不写调用代码。因此本步只定边界，不实现请求。

| 项 | 口径 |
|---|---|
| 调用方 | 采集流程末端的「总结汇总」节点（异步、可选） |
| 输入 | 本次运行的汇总草稿、数据源 / 采集时间 / 口径、出处与授权核验状态、生成配置版本 |
| 输出 | 总结正文、模型与版本、生成配置版本、花费量级、trace 信息 |
| 失败 | 按 6-3 的分类写 `content_summaries.status='failed'` + 原因；不冒泡，不影响已落库采集数据 |
| 缓存 / 预算 | 同一 `run_id` + `prompt_version` 已有 success 产物则跳过（已实现）；按花费计的预算上限等模型服务接入时单独定 |
| 边界 | 回答前先做边界拦截；节点只写汇总与口径说明，不给具体标的结论；实验通道默认 `off` 且界面无入口 |

通用环境变量命名（只列名字，不写值）：`INVEST_EDU_MODEL_BASE_URL`、`INVEST_EDU_MODEL_API_KEY`、`INVEST_EDU_MODEL_NAME`、`INVEST_EDU_MODEL_BUDGET`。

约束：密钥自费自有、不落文档不进仓库（V10 / 技术文档 373）；模型名与预算数值不写进文档或仓库；接哪个自费服务、预算数值、embedding 模型与维度均单独定。6-6 检索链路属 M4 第 0 步，后置。

### 9.3 6-6 / M4 检索链路拆解（2026-12-28）

现状核实：后端无助教接口（OpenAPI 12 条路径）；`FloatingAssistant.tsx` 是静态骨架（自注「模型服务与拒答模板待接入」）；派生索引已有 `content_chunks` 1 条、`content_embeddings` 0 行、`content_summaries` 2 条；向量与 embedding 模型未定。

口径（技术文档 8.1 / 9.2 / 308 行、产品文档 8.5）：检索来源只读自有存储与课程出处、不引入外部实时检索；数值只能引用带三留痕字段的记录，无记录答「暂无数据」并说明原因；回答类型为方法论讲解 / 数据口径解释 / 拒答转方法论；命中具体标的选择、买卖时机、分析预测、个人配置比例时在**检索前**走固定拒答模板；回答附 AI 生成标识、引用出处、免责并写问答留痕；留痕按账号隔离、`是否来自实验通道` 恒为否。

| 小步 | 做什么 | 验收 |
|---|---|---|
| 6-6a | 建 `qa_traces` 问答留痕表（时间、账号标识、问题、回答类型、正文、引用出处、标识状态、是否来自实验通道） | PRAGMA 字段 / 索引一致；按账号隔离；库文件仍被忽略 |
| 6-6b | 边界拦截与回答类型判定（纯函数）+ 固定拒答模板 | 禁止类提问在检索前转拒答模板；三类回答类型可判定；本地可验收 |
| 6-6c | 检索层先做**非向量版**：`content_chunks` 按来源类型定位 → 回 `content_summaries` / 课程内容 / 数值实体取正文与出处 | 只读自有存储；无记录答「暂无数据」+ 原因；不编造数值 |
| 6-6d | 助教回答接口 `POST /api/assistant/ask`（`app/api/assistant.py`） | 未登录 401；先拦截再检索；回答附标识 / 出处 / 免责；写问答留痕 |
| 6-6e | 浮层 `FloatingAssistant.tsx` 接真实接口 + 「我的与复盘」留痕列表 | 浏览器问答可回看；构建通过 |
| 合规验收 | V4 禁止类检索前拒答、V5 标识 / 出处 / 留痕回看、V9 不出现具体标的结论 | 实验开关 `off` 且界面无入口；留痕 `是否来自实验通道` 全为否 |

> 2026-12-28 结果：6-6a～6-6e 全部实现并验收。`POST /api/assistant/ask` 与 `GET /api/assistant/traces` 已上线（OpenAPI 14 条路径）；浮层与「我的与复盘」留痕列表接真实接口；`qa_traces` 按账号隔离、留痕列表响应不返回回答正文；合规口径中 V4（检索前拒答）、V5（标识 / 出处 / 留痕回看）已覆盖，`experiment_channel` 全为否、实验开关 `off` 且界面无入口。

待单独定：embedding 模型与维度、向量检索、`content_embeddings` 写入与重建策略；自费模型服务接入仍只定接口边界、不写调用代码。

### 9.4 M2 数据与口径拆解（2026-12-28）

现状核实：`daily_quotes` 已有 `DEMO-001` / `20261225` 一条示意记录，带 `source` / `collected_at` / `caliber` 三留痕字段；`workflow_runs` 已有成功与失败运行记录（含 `failure_reason`、重试次数）；`web/src/pages/DataPage.tsx` 仍是静态骨架（曲线示意、三张指标卡「— —」、口径写「待数据层写入」）；后端无数据查询接口。

口径依据：技术文档 6.1 / 7.2 / 7.3 与 V3（每条数值带三留痕字段、缺失日与采集失败由采集运行记录驱动展示、无估算值写入、首页与数据页更新时间取自该记录）；UI 文档第 7 章（数据正常 / 数据缺失 / 采集失败三类状态必须配文字，不只靠颜色）；产品文档 8.4 与 F3 / F10（切换器、当日与历史曲线、指标卡口径展开、唤起悬浮助教）。

边界：不新建估值指标表、交易日日历或「缺失日记录」表（第一版无这些实体）；不插值、不补估算值、不造缺失日；不接实时行情、不装依赖、不改采集器；指标卡只用 `daily_quotes` 现有字段并标注来自同一条日线记录，不编造估值指标或历史分位；示意数据保留「示意」标注；采集失败的「重试入口」指向已有「采集流程」页的手动触发，数据页不直接触发采集；V9 口径不变，本页不出现具体标的结论、收益承诺或走势预测。

| 小步 | 做什么 | 验收 |
|---|---|---|
| M2-1 | 后端 `app/api/data.py` 提供 `GET /api/data/quotes`：返回库里可选的 `code` 列表、按所选 code 与上限返回的日线记录（含三留痕字段）、最近一次采集运行的状态与更新时间；`main.py` 挂载 | 未登录 401；每条记录三字段齐全；只列库里已有的 code；`updated_at` 来自 `workflow_runs`；无估算值 |
| M2-2 | `DataPage.tsx` 接真实接口：切换器用 `codes`、曲线用历史 `close`、三张指标卡用最新记录的现有字段，口径展开显示来源 / 采集时间 / 口径 | 浏览器数值与库一致，每个数字可展开三字段；构建通过 |
| M2-3 | 缺失与采集失败状态：曲线区留空 + 「暂无数据」与原因，失败色细边框 + 来源 + 重试入口；更新时间改取运行记录 | 三类状态都配文字、不补值；更新时间与库一致 |
| M2-4 | 验收 V3 与合规口径 | 三留痕字段、缺失/失败按规则、无估算值；实验开关 `off` 且界面无入口；无一键下单 |

2026-12-29 补充：曲线原先只有折线与数据点（`<Tooltip content={() => null} />` 只留下一条悬停竖线），没有 `<XAxis>` / `<YAxis>` / 网格，截图反馈「怎么没有坐标」。现补上交易日横轴（`20261228` 显示成 `12-28`，`minTickGap` 控制标签密度）、收盘价纵轴（`domain=['auto','auto']`、两位小数）、横向虚线网格与显示「交易日 + 收盘价」的悬停提示，图注写明横轴与纵轴含义；只加刻度与提示，不插值、不补估算值、不造缺失日，V3 / V9 口径不变。`npm run build`（`tsc -b && vite build`）通过、`git diff --check` 无输出。随后反馈「纵轴没有单位」：`<YAxis>` 补 `label`（轴顶显示「元」，`margin.top` 调到 24 留空间）、悬停数值带「元」、图注改为「纵轴为收盘价（元/股）」；只标单位，刻度值仍来自库里的 `close`，不换算、不补值。构建与 `git diff --check` 再次通过。

> 2026-12-28 结果：M2-1～M2-4 已实现并验收。OpenAPI 15 条路径；数据页切换器、曲线、三张指标卡与口径展开均由真实接口驱动；三类状态（正常 / 数据缺失 / 采集失败）临时构造验收通过且库已完整恢复；V3 三留痕字段与无估算值、V9 无具体标的结论与收益承诺、V5 免责与 AI 生成标识常驻均通过命令侧核对；构建通过。全局 `TopBar.tsx` 的「数据更新」在 M2-4 接了同一接口，首页摘要卡保留频率描述文案（不矛盾），未引入跨组件共享状态。

> 每一步只引入一个新东西；代码由用户手写，AI 只给参考代码、命令与验收口径。

### 9.5 F10 课程与数据联动追问拆解（2026-12-28）

现状核实：`AppLayout.tsx` 无 props 挂载 `<FloatingAssistant />`；浮层只有内部 `open` / `draft` state，全仓无 `CustomEvent` / `dispatchEvent` 外部唤起机制；`DataPage.tsx` 底部只写「点右下角悬浮入口唤起投教助教」的文字提示，没有唤起入口。技术文档 115 行把「指标解读联动」列在 M2 职责里并支撑 F10；产品文档 6.3 / 8.4 线框要求「一键唤起悬浮对话浮层问『这数什么意思、什么行业不适用』」，452 行原型成功指标含「一次数据口径追问走通」。

| 小步 | 做什么 | 验收 |
|---|---|---|
| F10-1 | 轻量事件通道：新建 `web/src/constants/assistant.ts` 导出事件名与 detail 类型；`FloatingAssistant.tsx` 监听事件后打开浮层、预填问题并聚焦输入框 | 事件只改 `open` / `draft`，不影响拖拽、位置记忆、发送与回答链路；构建通过 |
| F10-2 | `DataPage.tsx` 按 8.4 线框加「唤起助教」按钮，发出口径类预填问题 | 按钮不触发页面跳转；预填问题不含禁止类关键词，命中 `CALIBER_KEYWORDS` 的「指标」 |
| F10-3 | 验收与收尾：口径类追问走通、留痕新增且复盘可回看、边界拦截仍生效、V5 标识与免责常驻 | 浏览器一键唤起 → 发送 → 回答带出处与免责 → `qa_traces` 新增 → 「我的与复盘」可见；清理过时静态文案；同步文档后提交 |

边界：不引入状态库 / Context、不改后端与 `guard.py` / `answer.py` / `retrieval.py`；事件**只预填不自动发送**，由用户按 Enter 或点发送确认，不自动写留痕；预填问题固定为口径类措辞，不含具体标的、买卖时机、分析预测或配置比例；不新增导航、不改四项导航编号，浮层跨页面常驻与位置记忆不变；8.4 线框里的「加入自选池」入口不在本步范围。

> 2026-12-28 结果：F10-1～F10-3 已实现并验收。事件名 `invest-edu:assistant-ask` 由 `constants/assistant.ts` 单点定义，浮层监听只改 `open` / `draft` 并聚焦输入框，数据页按钮按 8.4 线框文案发事件，事件只预填不自动发送；构建通过。本地纯函数核对：预填问题归「数据口径解释」且带 `content_summaries:1` 与课程出处、免责常驻；禁止类仍归「拒答转方法论」、`retrieved=false`、出处为空。浏览器侧已验一键唤起与预填；追问链路用同一预填问题在命令侧补了一次等价 `POST /api/assistant/ask`（200、数据口径解释、带两处出处与免责），`qa_traces` 6→7 且 `GET /api/assistant/traces` 可读到该条。

> 每一步只引入一个新东西；代码由用户手写，AI 只给参考代码、命令与验收口径。

### 9.6 采集流程数据整理（2026-12-29）

按「实际生产中用不上的流程就删掉」整理 `workflow_definitions` / `workflow_runs` / `workflow_run_steps`。清理前只读盘点：8 条流程定义全部是测试或示意（骨架测试流程、接口测试流程、数值落地测试、重试测试-限流/异常、`ee`、定时流程示意、总结节点测试），没有一条把 `source` 节点的 `symbol` / `start_date` / `end_date` 写全，因此都不能用于实际取数。

| 处理 | 内容 |
|---|---|
| 删除 | 7 条测试/示意流程定义、14 条运行记录、22 条节点状态、1 条 `status='failed'` 的总结产物（正文「总结未生成」，不参与检索） |
| 保留并改造 | 原 id 8 定义改为「A股日线采集与总结」：`source`（`provider=akshare`，参数 `symbol` / `period` / `start_date` / `end_date` / `adjust` 写全）+ `summary`，`trigger_type='schedule'`、`enabled=1`，参数口径来自 `app/collection/providers.py` 的 `akshare_fetch` |
| 必须保留的依赖链 | `content_summaries:1`（RAG 出处）→ `workflow_runs.id=14` → `workflow_definitions.id=8`；`content_chunks` 唯一一条指向该 summary。外键均为 `ON DELETE NO ACTION`，删掉任一条都会破坏检索链路，故这 1 条运行记录与其 2 条节点状态原样保留，不改写历史 |
| 未动（当次） | `daily_quotes` 唯一那条 `DEMO-001` 数值实体（数据页与助教口径解释依赖它）；**2026-12-29 第二次数据库整理时已删除**，见 9.12 节 |

清理前把 6 张相关表全量导出到 `server/data/workflow_cleanup_backup_20261229.json`（被 `.gitignore` 忽略）作为回滚依据；清理后用 `PRAGMA foreign_key_check` 确认无悬挂外键。结果：流程 8→1、运行 15→1、节点状态 24→2、总结产物 2→1、chunks 1、数值实体 1；`/api/collection/workflows` 只返回生产流程，`/collection/runs` 只返回被依赖的成功运行，定时脚本 `run_scheduled.py` 现在只会查到这一条 `schedule` 流程（**未实际执行**，执行会真实调用 AkShare，当前环境常被限流）；`retrieve()` 仍返回 `content_summaries:1` 出处。

边界说明：流程定义里的 `symbol` 是数据采集参数，不构成标的结论或建议；日期区间是静态节点参数，第一版没有交易日日历实体，动态日期与 cron 配置仍属待定案项。

### 9.7 支持编辑流程（2026-12-29）

**现状核实**：`server/app/api/collection.py` 只有 `POST /collection/workflows` 新建，`GET /collection/workflows` 返回定义列表；`web/src/components/WorkflowEditor.tsx` 只做新建，节点模型 `NodeInput` 仅 `node_type` / `node_name` / `provider`，`NODE_TYPES` 只有 `placeholder` / `source`，保存时 `nodes.map` 也只取这三个字段。当前唯一的生产流程 `definition_json` 含 `symbol` / `period` / `start_date` / `end_date` / `adjust` 和一个 `summary` 节点，**若直接复用该表单保存，参数与总结节点会丢失**。`apiFetch` 支持任意 method（含 `PUT`），`workflow_definitions` 有 `enabled` / `created_at` / `updated_at` 字段可支撑更新。

**边界**：流程定义仍是数据（`definition_json` 存 `{"nodes": [...]}`），不执行代码；更新只改 `name` / `trigger_type` / `nodes` / `enabled`，`created_at` 不动、`updated_at` 更新；不动执行器、provider、运行记录与节点状态；不引入删除流程接口（会牵动 `workflow_runs` / `content_summaries` 外键，见 9.6）；不做拖拽编排、版本历史、草稿态；编辑不自动触发运行。

**拆解**：

| 步 | 内容 |
|---|---|
| E1 | 后端加 `PUT /api/collection/workflows/{workflow_id}`：存在性 404、名称非空、改名不与别流程重名 400、触发方式白名单（manual / schedule / subscription）、`enabled` 可选（0/1）；`enabled` 用 `COALESCE(?, enabled)` 保持原值；返回 id 与 name |
| E2 | 前端：流程列表加「编辑」按钮 → 载入该流程到编辑器；`WorkflowEditor` 增加编辑模式（可选 props `editing` / `onDone`），`NodeInput` 加 `paramText`（JSON 文本）保留节点其余参数并原样写回，`NODE_TYPES` 补 `summary`，节点提供参数 JSON 编辑框，保存走 `PUT`（新建仍走 `POST`），编辑模式用 switch 开关改启用状态（`role="switch"` / `aria-checked`，键盘可聚焦有可见描边），提供「取消编辑」回到新建 |
| E3 | 验收：未登录 401 / 不存在 404 / 重名 400 / 非法触发方式 400 / 更新后 `created_at` 不变且参数无损；`npm run build`；README 接口表与实现状态段、本节补结果 |

**E1 结果（2026-12-29，命令侧）**：补丁落在 `server/app/api/collection.py`（`PUT /api/collection/workflows/{workflow_id}`），模块可导入，OpenAPI 16 → 17 条路径。用临时会话走真实 HTTP（经 5180 代理）逐项核对：未登录 401；不存在 id 404；空名 400；非法触发方式 400；`enabled=2` 400；改名撞另一流程 400；正常更新 200 且 `created_at` 不变、`updated_at` 刷新、`definition_json` 的 `nodes` 与原值逐字段一致（含 `symbol` / 起止日期 / `qfq` 与 `summary` 节点）；不传 `enabled` 时 `COALESCE` 保持原值；`GET /api/collection/workflows` 读到新名。验收用临时流程、临时会话与字段改动**全部还原**（`workflow_definitions`、`login_sessions`、`sqlite_sequence` 与基线一致）。

**E2 / E3 结果（2026-12-29，命令侧）**：`web/src/components/WorkflowEditor.tsx` 与 `web/src/pages/CollectionPage.tsx` 落地编辑态，前端 `npm run build` 通过（3.66s）、`git diff --check` 无输出；顺手清理了多余空行与缩进。E2-1 曾把启用状态块误插进「触发方式」`<label>` 形成嵌套 label，已移到该 label 之后；标题改为「编辑流程（编号 X）」不含旧名，`onSaved` 只刷新流程列表、不同步 `editing`，避免 `useEffect` 重置把成功提示冲掉。按前端 `nodesFromDefinition` + `save` 的等价逻辑做了一次真实 HTTP 验收：载入再保存的节点与原 `nodes` 逐字段一致；把参数框里 `end_date` 改成 `20261228` 后 `PUT` 返回 200，库里该参数已更新、其余参数与 `summary` 节点无损，`name` / `trigger_type` / `enabled` / `created_at` 不变、`updated_at` 刷新，`GET` 能读到；临时会话与字段改动全部还原。README 接口表与实现状态段已同步。

**启用状态 switch（2026-12-29）**：编辑模式里的启用状态由下拉改为 switch 开关（原生 `button` + `role="switch"` / `aria-checked` / `aria-label`，全局 `:focus-visible` 给可见描边，圆点位移用 `translate-x-1` / `translate-x-6`），`enabled` 仍是 0/1 数字随 `PUT` 提交，保存 payload 不变；`npm run build` 通过（3.60s）、`git diff --check` 无输出，Tailwind 产物里开关用到的样式类均已生成。命令侧按开关关 / 开各提交一次：库与 `GET` 的 `enabled` 分别变 0 再回 1、`nodes` 无损，最后还原。编辑态与流程列表共用 `web/src/components/EnabledSwitch.tsx`（`disabled` 态防重复提交）。

**列表直接启停（2026-12-29）**：流程列表的「启用 / 停用」徽章改为同一个 `EnabledSwitch`，点击直接 `PUT /api/collection/workflows/{workflow_id}/enabled`（请求体仅 `enabled`，0/1），成功后 `GET /collection/workflows` 刷新列表并给「已启用 / 已停用流程」提示；请求中用 `togglingId` 禁用所有开关防重复提交。新增专用端点而不用 E1 的整包 `PUT`，是因为后者要求提交 `name` / `trigger_type` / `nodes`，列表提交整包会覆盖编辑中的流程定义；专用端点只改 `enabled` 与 `updated_at`，不动 `name` / `definition_json` / `trigger_type` / `created_at`，也不触发运行。验收：OpenAPI 17 → 18，未登录 401、不存在 404、`enabled=2` 400、关 / 开各一次 200 且库与 `GET` 的 `enabled` 依次 0 → 1、定义四字段不变、`updated_at` 刷新、`GET /collection/runs` 不受影响；`npm run build` 通过（3.67s）、`git diff --check` 无输出，临时会话与字段改动全部还原。

**后续**：浏览器侧交互（编辑载入、取消编辑、非法 JSON 前端拦截、保存后列表刷新）需人工过一遍；编辑后的流程未自动触发运行，要试跑仍走列表「试跑」。

### 9.8 采集标的清单（2026-12-29）

对应 `docs/采集架构调研.md` 9.2 节的第一步：让采集不再写死一只票。

**改动**：`server/app/collection/engine.py` 的 `run_source_node` 先取 `symbols`（股票代码字符串列表），按清单逐个把 `symbol` 写进节点副本再调 provider，合并结果后一次 UPSERT 写 `daily_quotes`；没有 `symbols` 时退回老的单个 `symbol`，两者都没有时只调一次（placeholder 的 `records` 形态不受影响）。`symbols` 不是非空字符串列表时报「symbols 必须是股票代码字符串列表」，仍走既有失败分类与节点状态留痕。
`web/src/components/WorkflowEditor.tsx` 给 `source` 节点加「股票代码（多个用逗号分隔）」输入框：载入定义时把 `symbols` / `symbol` 收进该框并从参数 JSON 中剔除，保存时按逗号 / 中文逗号 / 空白切分写成 `symbols`；数据源节点不填代码时前端拦下，其余参数与 `summary` 节点原样保留。
数据页切换器不用改：`GET /api/data/quotes` 的 `codes` 来自 `daily_quotes` 的 `DISTINCT code`，采集到几只票就出现几只。

**验收（命令侧）**：`npm run build` 通过（3.70s）、`git diff --check` 无输出；用 stub provider + 临时流程跑 `run_workflow`：`symbols=["000001","600519"]` 一次运行写进两只票且节点状态 success，`GET /api/data/quotes` 的 `codes` 出现 `000001` / `600519` / `DEMO-001`；老定义 `symbol="000002"` 仍成功；`symbols` 误传字符串时运行 failed 且失败原因可读。按前端载入 / 保存的等价逻辑核对现有流程：参数框只剩 `period` / `start_date` / `end_date` / `adjust`，代码框显示 `000001`，保存后除 `symbol` → `symbols=["000001"]` 外字段逐项一致、`summary` 节点不变；代码框改成两个代码时 payload 为 `["000001","600519"]`。临时流程、运行记录、节点状态、行情行、临时会话与 `sqlite_sequence` 全部还原。

**后续**：交易日日历、缓存 / 限流与源健康留痕（调研 9.1）、每次采集台账（9.3）尚未做；真实 AkShare 多标的采集需外网可用，并注意公开接口请求频率。

### 9.9 定时触发的交易日判断与失败来源留痕（2026-12-29）

对应 `docs/采集架构调研.md` 9.1 的第二步：抓之前先查交易日、失败时看清来源与原因。

**改动**：新增 `server/app/collection/calendar.py` 的 `skip_reason(day)`，只判周末与配置里明确列出的休市日（`app/core/config.py` 的 `holiday_dates()` 读 `INVEST_EDU_HOLIDAYS`，YYYYMMDD 逗号分隔），不把交易所公布安排硬编码进代码。`server/db/run_scheduled.py` 在查流程列表之前先判断，非交易日打印「跳过定时触发：…（不生成运行记录）」并退出，不写运行记录、不刷新数据页更新时间；手动「试跑」不受影响。
`server/app/collection/providers.py` 的两个 AkShare provider 在 `SourceError` 文案里补「来源=<接口名>；代码=<股票代码>」，配合 `workflow_run_steps.provider` 与 `failure_reason`，运行详情能看清「用的哪个来源、抓哪只票、为什么失败」；异常类型、`kind` 与重试分类不变。

**验收（命令侧）**：`npm run build` 通过（3.62s）、`compileall` 通过、`git diff --check` 无输出。日历纯函数：2026-12-29（周二）可跑，2026-12-27（周日）返回「周末休市」，配置 `INVEST_EDU_HOLIDAYS=20261229, 20261230` 时返回「交易所休市日」，去掉配置后又可跑。`run_scheduled.main()` 非交易日分支打印跳过且运行记录 / 节点状态 / 数值实体 / 流程定义计数不变；交易日分支用 stub 执行器确认仍会触发（**未真实调用 AkShare**，避免限流与脏运行记录）。用 stub 的 akshare 模块模拟限流，`failure_reason` 为「接口异常/限流: 来源=akshare:stock_zh_a_hist_em:eastmoney；代码=600519；ConnectionError: 模拟限流；…；重试 0 次」，`kind` 仍是「接口异常/限流」。

**边界与后续**：法定休市日需按交易所公布安排配置到 `INVEST_EDU_HOLIDAYS`，未配置时只判周末；完整交易日日历实体、动态日期区间、cron 配置仍是待定案项。缓存 / 限流与源健康留痕（调研 9.1）、每次采集台账（9.3）未做。

### 9.10 每次采集台账（2026-12-29）

对应 `docs/采集架构调研.md` 9.3 的第三步：每次抓完留一条记录，看得到抓了什么、和上次的库内数据比变了没。

**改动**：新增第 14 张业务表 `collection_snapshots`（`server/db/init_collection_snapshots.py`）与初始化命令；`UNIQUE (run_id, code)`，`run_id` 外键指向 `workflow_runs`。`engine.run_source_node` 在 UPSERT `daily_quotes` 之前先按 `(code, trade_date, caliber)` 查已有行，比对 `open` / `high` / `low` / `close` / `volume` / `amount` / `source`，分成新增 / 有变化 / 没变三类；按 `(run_id, code)` 累计条数、最新交易日、来源与口径，多个数据源节点用 `ON CONFLICT` 累加。不改 `daily_quotes` 表结构、不给行情行加 `run_id`，9.6 的外键依赖链保持原样。
`GET /api/collection/runs/{run_id}/snapshots` 按代码返回台账（登录态）；`web/src/pages/CollectionPage.tsx` 在运行详情新增「本次采集」区，与节点状态一起加载，展示共几条、最新交易日、来源、口径，以及「和上次比：新增 / 有变化 / 没变」；旧运行或没取到数据时显示空态而不是补估算值。

**验收（命令侧）**：`npm run build` 通过（3.65s）、`git diff --check` 无输出、OpenAPI 18 → 19、未登录访问新接口 401。用 stub provider + 临时流程跑两次：第一次两个代码各 `inserted=1`、`updated=0`、`unchanged=0`；第二次把 `000001` 收盘价改掉、给 `600519` 加一个交易日，台账分别为 `updated=1` 与 `inserted=1 / unchanged=1 / rows_total=2`，`last_trade_date` 推进到 20261229；接口读数与库一致，旧运行 `id=14` 返回空列表。临时流程、运行记录、节点状态、行情行、台账行、临时会话与 `sqlite_sequence` 全部还原。

**边界**：「和上次比」是**和库里已有的数值实体行比**，不是和上一次运行的台账行比，也不是行情涨跌结论；台账只记录事实，不产出任何方向性判定。缓存 / 限流、源健康留痕、信号告警与通知通道（调研 9.1 / 9.3）仍未做。

### 9.11 多源捞数与限流保护（2026-12-29）

**起因**：生产流程用 `akshare`（`stock_zh_a_hist_em`，东方财富 push2）试跑时报 `Push2RateLimitError`，上游提示短时间内请求过多、IP 被临时限流，首次约 5 分钟恢复、反复触发可能 40 分钟以上且等待期间不要重复调用。核实 `engine.py` 虽有限流不重试（`RETRY_BY_KIND`），但流程写死单一 provider，**没有自动换源**。核实本机 AkShare 1.20.94 已含 `stock_zh_a_hist_tx`（腾讯日频、需 `sz`/`sh` 前缀、`adjust=qfq`、volume 单位股）与 `stock_zh_a_hist_sina`（doc 注明大量抓取容易封 IP），各探测一次两者均返回 20 天真实数据且数值基本一致。

**改动**：
- `app/collection/providers.py` 新增 `with_market_prefix`（`000001`→`sz000001`、`600519`→`sh600519`、北交所 `bj`）、`normalize_hist_tx` 与 `akshare_tx_fetch`；腾讯 volume 除以 100 记为「成交量按手」，与东财 / 新浪口径一致，`source` 记为 `akshare:stock_zh_a_hist_tx:tencent`。`akshare_sina_fetch` 也改为自动补前缀，切换备源时能直接复用同一个节点参数。
- `app/collection/source_chain.py` 的 `fetch_records` 按 `FALLBACKS` 顺序尝试（腾讯→新浪→东财；新浪→腾讯→东财；东财→腾讯→新浪），被限流的源记入进程内冷却，`candidate_providers` 跳过冷却中的源；全部冷却时报「所有候选数据源都在冷却中（近期被限流），本次不请求上游」，不重试、不补假数据。同参数抓取响应按 TTL 复用，命中缓存不发上游请求。
- `app/core/config.py` 提供 `source_cooldown_seconds` / `source_cache_ttl` / `source_interval_seconds`（默认 300 / 300 / 1 秒，可由 `INVEST_EDU_SOURCE_COOLDOWN`、`INVEST_EDU_SOURCE_CACHE_TTL`、`INVEST_EDU_SOURCE_INTERVAL` 覆盖）；`engine.run_source_node` 多标的仍串行、票与票之间按间隔暂停，成功后返回实际 provider，`run_workflow` 把它写回 `workflow_run_steps.provider`。
- 生产流程 `id=8` 的 `definition_json` 把 `provider` 由 `akshare` 改为 `akshare_tx`（其余参数与 `created_at` 等字段不变，`updated_at` 刷新）；`web/src/components/WorkflowEditor.tsx` 的数据源下拉补「AkShare 腾讯」并排在主源位置。

**验收**：`npm run build` 通过（3.65s）、`compileall` 通过、`git diff --check` 无输出；前缀换算五例正确，provider 注册顺序为腾讯 / 新浪 / 东财。**验收全程只请求腾讯与新浪，未调用东方财富**：用临时流程（腾讯主源、`symbols=["000001","600519"]`）真实跑 `run_workflow`，运行 success、节点状态 success 且 `provider=akshare_tx`，两只票各写入 20 条 20261201–20261228 的日线，台账两行 `inserted=20`、`source=akshare:stock_zh_a_hist_tx:tencent`、口径「前复权(qfq), 成交量按手」。用 stub 验证换源链：主源抛 `接口异常/限流` 后自动切备源、候选只剩备源（主源冷却）、第二次同参数命中缓存上游调用计数不变、把备源也置冷却后明确抛出「所有候选数据源都在冷却中」。临时流程、运行记录、节点状态、行情行、台账行与 `sqlite_sequence` 全部还原，stub 与缓存/冷却状态已清理。

**边界**：冷却与缓存是进程内状态，重启即清空，不是持久化熔断；东财仍保留在兜底链最后但不再是主源，冷却期内不会被请求。未引入新依赖、未复制开源项目代码、未做全市场高频扫描；缓存 / 限流的持久化、源健康下架与多 key 轮询（调研 9.1）仍是后续项。

### 9.12 数据库整理：清理示意的测试数据（2026-12-29）

清理前全量核查 14 张业务表并导出备份 `server/data/db_cleanup_backup_20261229.json`（`data/` 被 `.gitignore` 忽略，不进仓库）。

**删除**：`daily_quotes` 的 `DEMO-001 / 20261225` 示意行（1 条）；`qa_traces` 演示问答留痕（7 条，含拒答类演示问题、单字符问题与口径类演示问题等）；`review_outputs` 手工测试输出物（4 条，含乱码与示例内容）；`login_sessions` 已过期会话（9 条，保留 2 条仍有效）。合计删 1 + 7 + 4 + 9 = 21 行。

**保留**：生产流程 `workflow_definitions.id=8`；3 条真实运行记录（14 成功、16 东财限流失败、17 腾讯主源成功）与 6 条节点状态；20 条 `000001` 腾讯真实行情（20261201–20261228）与 `collection_snapshots` 那条台账；`content_summaries` 3 条、`content_chunks:1` 指向 `summary:1` 的 RAG 出处链；24 步课程内容、5 条学习进度、账号。`sqlite_sequence` 不动，不复用历史 id。

**验收**：`PRAGMA foreign_key_check` 为空；接口烟测（临时会话用后即删）：`GET /api/data/quotes` 返回 `codes=['000001']`、20 条曲线数据、`last_run=17/success`、更新时间 `2026-12-29T06:52:32Z`；流程列表仍为生产流程，运行记录 3 条，运行 17 的台账 1 条；`GET /api/review/outputs` 与 `GET /api/assistant/traces` 返回空列表（空态，不补示例值）；课程清单仍 5 门课；烟测未写任何问答留痕，会话数回到 2。

## 10. 本期不做

不复制开源项目代码、不装依赖、不改既有四份文档、不做 git 操作、模型调用代码与派生表留到第 6 步。
