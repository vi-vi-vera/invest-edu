# invest-edu 前端

投资理财教程平台的前端工程，对应 `invest-edu/docs/` 下的产品文档、技术文档、UI 文档，以及「采集架构设想」（未定案议题）。

## 启动

```bash
cd invest-edu/web
npm install
npm run dev
```

开发服务固定监听 `0.0.0.0:5180`（`strictPort: true`，端口被占用会直接报错而不是自动换端口；5173 是工作区里另一个项目 `v-code` 的服务）。本地电脑浏览器访问 http://9.135.80.19:5180/ ，不要用 localhost。

在远程开发机上长期运行需后台常驻，避免随会话回收：

```bash
setsid nohup npm run dev > /tmp/invest-edu-web.log 2>&1 < /dev/null &
```

`npm run build` 做类型检查与生产构建，`npm run preview` 预览构建结果。

## 技术栈

Vite 5 + React 18 + TypeScript 5 + Tailwind CSS 3.4.17，路由用 react-router-dom，图表用 recharts，图标用 lucide-react。全部为开源依赖，本地即可运行，不依赖任何公司资源。

## 目录

```
src/
├── main.tsx                 # 入口
├── App.tsx                  # 路由与登录态守卫（loading / ok / no 三态）
├── index.css                # Tailwind 指令、配色变量与通用组件类
├── userInfoCache.ts         # 用户信息展示缓存（invest-edu.user）
├── api/request.ts           # 公共请求方法 apiFetch（默认 /api 前缀、可自定义/空前缀、超时、401 拦截）与 ApiError
├── auth/authApi.ts          # fetchMe / logout 两个认证接口调用
├── constants/nav.ts         # 四项导航与全局免责文案
├── layout/AppLayout.tsx     # 顶部栏 + 导航 + 主体 + 免责条 + 悬浮助教
├── components/              # TopBar / NavBar / DisclaimerBar / FloatingAssistant
└── pages/                   # LoginPage(8.8) / HomePage(8.2) / CoursePage(8.3)
                             # DataPage(8.4) / ReviewPage(8.6)
```

## 本期范围

已实现：工程配置、路由与守卫、全局布局（渐变顶部栏、四项导航、免责与 AI 生成标识、数据更新时间、来源与口径标注、可拖拽悬浮助教与对话浮层）、登录页与四个页面骨架；公共请求方法 `apiFetch`（统一 `credentials`、`Content-Type`、JSON 解析、`ApiError` 与 401 拦截）；内置账号登录（F13 / M8 / 8.8）前后端打通——服务端算哈希比对、`HttpOnly` cookie 承载凭证、守卫按 `/api/auth/me` 判定、退出与失效统一 401。

页面内的课程步骤、数据曲线、复盘清单目前是界面骨架示意，不是真实业务数据。

未实现（后续功能模块）：学习进度实体与断点续学、每日采集与数值实体、自费模型服务接入与拒答模板、复盘输出物与问答留痕落库、实验通道（默认不注册、界面无入口）；采集侧的可配置 workflow 设想见 `docs/采集架构设想.md`，属未定案议题。

设计口径以 `docs/UI文档.md` 为准：中蓝→青绿渐变顶部栏、深蓝只作标题文字、轻玻璃感面板、大字号与大留白；免责条、AI 生成标识、数据更新时间、来源与口径标注、悬浮入口为全局固定元素，登录页不显示四项导航与悬浮入口。

本项目为个人学习/自用原型，不公开运营、不收费、不构成投资建议。
