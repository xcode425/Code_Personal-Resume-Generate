# 个人信息库与简历 Agent

本仓库用于管理桌面应用源码及产品规范，当前实现基于 Tauri + React，包含前端交互、应用逻辑、Rust 原生桥接、Agent 规则、构建配置和锁文件。

## 目录

- `src/` 前端页面、组件、状态与业务逻辑
- `src-tauri/` Tauri 配置与 Rust 后端命令
- `public/` 应用运行所需的静态资源
- `01-docs/` 产品、设计、架构和功能规范
- `AGENTS.md` 项目协作及隐私约束

## 依赖与构建

仓库不包含依赖安装环境或构建输出。Node/npm 与 Rust/Tauri 工具链需在开发机单独安装。依赖由 `package.json` 声明，并由 `package-lock.json` 固定解析版本。在仓库根目录运行 `npm ci` 安装前端依赖，运行 `npm run lint` 检查 TypeScript，运行 `npm run build` 构建前端。桌面端可在满足 Tauri 前置条件后运行 `npx tauri build --no-bundle`。

## 仓库边界

本仓库不存放个人简历、用户数据库、头像、API 密钥、会话数据、依赖目录、构建产物或发布 EXE。`public/assets/local/`、`node_modules/`、`dist/` 和 Rust `target/` 已排除。锁文件属于源码管理的一部分，用于稳定复现依赖解析结果。

此仓库记录代码状态，不代表应用功能已通过用户验收。实际状态见 `01-docs/CONTEXT.md` 和各功能规范。
