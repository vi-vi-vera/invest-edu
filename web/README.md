# invest-edu 前端框架

投资理财教程平台的前端工程骨架，对应 `invest-edu/docs/` 下的产品文档、技术文档与 UI 文档。

## 启动

```bash
cd invest-edu/web
npm install
npm run dev
```

开发服务固定监听 `0.0.0.0:5180`（`strictPort: true`，端口被占用会直接报错而不是自动换端口；5173 是工作区里另一个项目 `v-code` 的服务）。`npm run build` 做类型检查与生产构建，`npm run preview` 预览构建结果。

## 技术栈

Vite 5 + React 18 + TypeScript 5 + Tailwind CSS 3.4.17，路由用 react-router-dom，图表用 recharts，图标用 lucide-react。全部为开源依赖，本地即可运行，不依赖任何公司资源。

## 目录

```
src/
├── main.tsx                 # 入口
├── App.tsx                  # 路由与登录态守卫
├── index.css                # Tailwind 指令、配色变量与通用组件类
├── auth/session.ts          # 本地会话占位（后续接 M8）
├── constants/nav.ts         # 四项导航与全局免责文案
├── layout/AppLayout.tsx     # 顶部栏 + 导航 + 主体 + 免责条 + 悬浮助教
├── components/              # TopBar / NavBar / DisclaimerBar / FloatingAssistant
└── pages/                   # LoginPage(8.8) / HomePage(8.2) / CoursePage(8.3)
                             # DataPage(8.4) / ReviewPage(8.6)
```

## 本期范围

已搭出可运行的框架壳：工程配置、路由与守卫、全局布局、渐变顶部栏与四项导航、免责与 AI 生成标识、可拖拽悬浮助教与对话浮层、登录页与四个页面骨架。

未实现：内置账号校验与密码哈希、SQLite 数据表、每日采集、自费模型服务接入、拒答模板与留痕落库、实验通道（默认不注册、界面无入口）。登录页当前仅打通页面跳转，写入本地会话占位。

设计口径以 `docs/UI文档.md` 为准：中蓝→青绿渐变顶部栏、深蓝只作标题文字、轻玻璃感面板、大字号与大留白；免责条、AI 生成标识、数据更新时间、来源与口径标注、悬浮入口为全局固定元素，登录页不显示四项导航与悬浮入口。

本项目为个人学习/自用原型，不公开运营、不收费、不构成投资建议。
