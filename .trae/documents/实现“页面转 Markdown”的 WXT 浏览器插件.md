## 目标与约束
- 抓取当前标签页：`标题`、`链接`、`正文为 Markdown`
- 弹窗（Popup）最大尺寸：`400x600`
- `Title` 仅显示一行，超长省略号
- `Properties` 中的 Meta 信息（如 Source/Published/Description）各仅一行，超长省略号
- 正文 Markdown 区域撑满剩余空间，内容过长可滚动
- 底部有“复制”按钮，点击复制完整 Markdown（`title + content + source url`）
- 技术栈：WXT + React + Tailwind CSS + shadcn UI

## 基线项目
- 直接以官方示例 `wxt-dev/examples/tree/main/examples/react-shadcn` 为起点
- 该示例已集成：React19、Tailwind v4、shadcn UI 与 WXT 配置（参考示例说明：在 `wxt.config.ts` 里挂载 `@tailwindcss/vite` 插件，`@` 别名指向项目根目录，必要时用于 shadcn CLI 的临时 `vite.config.ts`）

## 依赖与提取方案
- 内容抽取：`@mozilla/readability`（提炼文章主体）
- HTML → Markdown：`turndown`
- 元信息提取：优先读取以下标签并做回退
  - Title：`Readability.title` → `document.title`
  - Source：`location.href`
  - Published：`meta[property="article:published_time"], meta[name="pubdate"], time[datetime]`
  - Description：`meta[name="description"], meta[property="og:description"]`
- 安全：对 `Readability` 的输出 HTML 做最小清理（移除脚本/样式节点），避免复制带入不必要脚本

## 架构与数据流
- Content Script：在所有普通网页上加载，响应消息 `extract-markdown`
  1. 克隆 `document`，用 `Readability` 解析主体
  2. 获得 `article.content`（HTML）与 `article.title`
  3. 用 `turndown` 转为 Markdown
  4. 采集 `published`、`description`、`url`
  5. 返回 `{ title, url, markdown, meta }`
- Popup（React）：打开弹窗时
  1. 通过 `browser.tabs.query({active: true, currentWindow: true})`
  2. 向该标签页发送消息 `extract-markdown`
  3. 接收数据后渲染 UI；提供复制按钮
- 不需要后台脚本；消息直接在弹窗与内容脚本之间往返

## UI 设计（shadcn + Tailwind）
- 外层容器：`w-[400px] h-[600px]`（或 `max-w-[400px] max-h-[600px]`），`flex flex-col`
- 标题：`text-xl font-semibold truncate`，`line-clamp-1` 保证一行
- Properties：使用 `Accordion` 或 `Card` + `Separator`；每个字段一行，`truncate`；图标使用 `lucide-react`
  - Title、Source、Published、Description 以 `Label + 值` 形式展示
- 正文区域：`flex-1 overflow-auto`，用 `ScrollArea` 包裹 Markdown 文本
- 底部复制按钮：`Button`，容器 `sticky bottom-0`，宽度全行

## Markdown 组合与复制
- 复制文本格式：
  ```
  # {title}
  
  {markdown}
  
  Source: {url}
  ```
- 复制实现：`navigator.clipboard.writeText(fullMarkdown)`；失败时降级为创建临时 `textarea` 选中复制

## 代码改动清单
- `entrypoints/content.ts`：新增内容脚本，注册消息监听并实现抽取/转换逻辑
- `entrypoints/popup.tsx` 或 `entrypoints/popup/main.tsx`：实现弹窗入口，挂载 React 组件
- `components/Properties.tsx`：渲染 Meta 信息（Title/Source/Published/Description）的一行样式
- `components/MarkdownView.tsx`：渲染 Markdown 纯文本（不进行富渲染，满足“可滚动”与复制需求）；若需要富渲染可选用 `react-markdown`，但本次先按纯文本
- `lib/extract.ts`：封装提取与 Markdown 转换函数，供内容脚本调用
- `wxt.config.ts`：确保 React 模块与 Tailwind Vite 插件已启用；无需变更别名（示例已包含 `@`）
- `assets/tailwind.css`：示例已包含；确保弹窗入口有全局样式引入

## 开发与运行
1. 克隆示例目录：`examples/react-shadcn` 到本地工作区
2. 安装依赖：`pnpm install`
3. 新增依赖：`pnpm add @mozilla/readability turndown`
4. 启动开发构建：`pnpm dev`（WXT 会输出一个可供浏览器加载的扩展目录）
5. 在浏览器加载开发版扩展，打开任意文章页，点击扩展图标验证

## 验证用例
- 超长标题与 Description：确认单行省略号效果与不换行
- 非文章页（如主页、列表页）：回退到 `document.title` 与 `document.body` 的 Markdown
- 复制按钮：确认剪贴板内容完整、格式正确（包含 `# 标题` 与 `Source:`）
- 长文：正文区域可滚动，不影响底部按钮可见

## 交付物
- 可运行的 WXT 插件工程，基于 `react-shadcn` 示例
- 弹窗 UI 满足所有尺寸与展示约束
- 一键复制完整 Markdown 内容

请确认以上方案；确认后我将直接在示例项目中添加内容脚本与弹窗组件并交付可运行版本。