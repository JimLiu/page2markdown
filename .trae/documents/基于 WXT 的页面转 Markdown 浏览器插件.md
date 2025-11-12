## 功能与约束
- 打开插件弹窗后，自动抓取当前页：`title`、`source url`、主要正文转 Markdown
- 弹窗最大尺寸 `400x600`，`Title` 与 `Properties` 中的每条 Meta 单行省略号显示
- Markdown 文本区域占满剩余空间并可滚动
- 底部提供复制按钮，复制完整 Markdown：`# title\n\ncontent\n\nSource: url`

## 初始化与依赖
- 在项目根执行：`npx wxt init -t react-shadcn -pm npm .`
- 追加依赖：`npm i turndown @mozilla/readability`（正文抽取与 HTML→Markdown）
- Tailwind 已随模板配置；使用 `truncate` 控制单行省略；用 shadcn 的 `Card`、`Accordion`、`ScrollArea`、`Button`

## 数据采集方案
- 内容脚本在当前页面运行，负责抽取：
  - `title`: 先取 `document.title`，优先 `meta[property=og:title]`
  - `description`: 取 `meta[name=description]` 或 `meta[property=og:description]`
  - `published`: 取常见出版时间选择器：`meta[property=article:published_time]`、页面内 `time[datetime]`
  - `url`: `location.href`
  - `content`: 使用 `@mozilla/readability` 提取主要正文的 HTML；若失败回退到 `article/main` 或 `document.body`
  - 将正文 HTML 用 `turndown` 转 Markdown，保留基本结构（标题、段落、链接、列表、代码块）
- 内容脚本通过消息把以上数据返回给弹窗页面

## UI 结构与样式
- 弹窗页面布局：容器 `w-[400px] h-[600px]`，`flex flex-col overflow-hidden`
- 顶部标题区：`h-适配`，`text-xl font-semibold truncate`
- `Properties` 使用 `Accordion` 展开/折叠；每条属性（Title/Source/Published/Description）行内 `truncate`
- Markdown 显示区：使用 `ScrollArea` 或只用一个 `textarea`（`readOnly`）`flex-1 overflow-auto`
- 底部 `Button`：点击后复制完整 Markdown，并以 shadcn `toast` 提示成功

## Manifest 与权限
- `manifest.permissions`: `['activeTab','clipboardWrite']`
- `manifest.action.default_popup`: 指向弹窗 React 页
- 注册内容脚本：在 WXT 配置中添加 `contentScripts`（匹配 `http/https`）

## 事件与消息流
- 弹窗 `mounted` 时：查询当前激活标签页 → 发送 `getPageMarkdown` 请求到内容脚本
- 内容脚本收到请求后：抽取数据 → 返回 `{title, url, description, published, markdown}`
- 弹窗渲染 UI；点击复制按钮：拼接完整 Markdown → `navigator.clipboard.writeText`

## 目录与文件
- `entrypoints/popup/index.tsx`：弹窗入口，React + shadcn UI
- `entrypoints/content/main.ts`：内容脚本，抽取与转 Markdown
- `src/lib/extract.ts`：抽取与转 Markdown的纯函数封装（供内容脚本调用）
- `wxt.config.ts`：注册内容脚本、声明权限与 popup 页

## 构建与验证
- 开发：`npm run dev`，在浏览器加载开发扩展并在任意文章页测试
- 验证要点：
  - 弹窗尺寸不超过 `400x600`；文本行单行省略正常
  - 长内容 Markdown 可滚动、不会溢出
  - 复制的内容包含标题、正文 Markdown 与源链接
  - 在多种站点（新闻、博客）抽取结果稳定；失败时回退逻辑工作

## 交付物
- 可运行的 WXT 扩展项目（React + shadcn + Tailwind）
- 弹窗 UI 与内容脚本实现，满足截图所示交互
- 代码与依赖按上述结构组织；支持打包与发布
