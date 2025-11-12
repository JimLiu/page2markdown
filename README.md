# Page2Markdown（WXT + React + Tailwind + shadcn）

将当前网页的标题、链接与正文内容提取并转换为 Markdown，在弹窗中预览并一键复制。

<img width="2400" height="1962" alt="image" src="https://github.com/user-attachments/assets/4583323e-ef53-49a3-9d82-1436f6c12e81" />


## 功能

- 抓取：标题、Source URL、正文（Readability 提取主体 + Turndown 转 Markdown）
- UI 约束：最大 `400x600`；Title/Meta 单行省略号；正文区域撑满剩余空间且可滚动
- 复制：按钮复制完整 Markdown（`# title` + content + `Source: url`）

## 技术栈

- `wxt`（扩展框架）
- `React 19`、`Tailwind CSS v4`、`shadcn ui`
- `@mozilla/readability`、`turndown`

## 目录结构（关键文件）

- `entrypoints/extract.content.ts`：内容脚本，负责抽取并转换为 Markdown
- `entrypoints/popup/`：弹窗入口与 UI（`App.tsx`、`index.html`、`main.tsx`）
- `assets/tailwind.css`：全局样式入口
- `wxt.config.ts`：WXT 配置，挂载 `@tailwindcss/vite` 插件

## 开发

```bash
pnpm install
pnpm dev
```

- 打开 `chrome://extensions`，开启“开发者模式”
- 点击“加载已解压的扩展程序”，选择目录：`react-shadcn/.output/chrome-mv3-dev`
- 在任意文章页点击扩展图标即可使用

常见问题：
- 看到“内容脚本未响应”：该页面可能是受限协议（如 `chrome://`、`file://`、PDF 预览等），或扩展需重新加载；请在普通 `http/https` 页面重试并在扩展管理页点击“重新加载”。

## 构建发布包

```bash
pnpm build
```

- 产物目录：`react-shadcn/.output/chrome-mv3/`
- 将该目录压缩为 zip（根目录需包含 `manifest.json`）

## 发布到商店

Chrome Web Store：
- 注册开发者账号；在开发者后台创建扩展，上传 `.output/chrome-mv3` 的 zip
- 填写权限说明（本项目仅用 `tabs` 与 `scripting`），隐私声明与截图
- 审核通过后即可公开或设为非公开（Unlisted）分享链接

Edge Add-ons：
- 使用同一 zip 包直接提交，流程与 Chrome 类似

## 私下分享

不经商店：
- 发送 zip 给朋友，让其解压后在 `chrome://extensions` → “开发者模式” → “加载已解压的扩展程序”选择该目录

## 使用说明

- 打开任意文章页 → 点击扩展图标
- 弹窗顶部显示单行省略的标题；Properties 中显示 Title/Source/Published/Description（均单行省略）
- 正文 Markdown 区域可滚动；底部按钮可复制完整 Markdown

## 版本管理建议

- 修改功能或修复问题后，更新 `package.json` 的 `version`，重新运行 `pnpm build` 并上传新版本

---

下方保留原始示例文档，介绍如何在 WXT 中集成 Tailwind 与 shadcn ui 的基础流程，作为参考。

1. **Initialize a new WXT project:**

   Open your terminal and run the following command to create a new WXT project with the React template:

   ```sh
   pnpm dlx wxt@latest init
   ```

   The CLI will guide you through the project setup. Choose the `react` template and your preferred package manager. For this example, I use pnpm.

   ```
   WXT 0.20.6
   ℹ Initializing new project
   ✔ Project Directory … react-shadcn
   ✔ Choose a template › react
   ✔ Package Manager › pnpm
   ✔ Downloading template
   ✨ WXT project created with the react template.
   Next steps:
     1. cd react-shadcn
     2. pnpm install
   ```

2. **Navigate to the project directory and install dependencies:**

   ```sh
   cd react-shadcn
   pnpm install
   ```

3. **Install Tailwind CSS and `@tailwindcss/vite`:**

   You should follow the official Tailwind Vite installation [guide](https://tailwindcss.com/docs/installation/using-vite). As the time of creating this example, it asked to run the following command:

   ```sh
   pnpm install tailwindcss @tailwindcss/vite
   ```

4. **Configure Tailwind CSS in `wxt.config.ts`:**

    To configure Tailwind CSS, modify `wxt.config.ts`. While official documentation says to change `vite.config.ts`, WXT configures Vite internally, so you need to update `wxt.config.ts` instead. This file manages the build process. To integrate Tailwind, add it as a Vite plugin within the wxt.config.ts file, as shown here:

   ```ts
   import { defineConfig } from "wxt";
   import tailwindcss from "@tailwindcss/vite";
   // See https://wxt.dev/api/config.html
   export default defineConfig({
     modules: ["@wxt-dev/module-react"],
     vite: () => ({
       plugins: [tailwindcss()],
     }),
   });
   ```

5. **Create a `tailwind.css` file:**

   Create a `tailwind.css` file in your `assets` directory (or the root directory of your project if you don't have an assets dir) with the following content:

   ```css
   @import "tailwindcss";
   ```

6. **Import `tailwind.css`:**

   You can now easily import the `tailwind.css` file in your React components:

   ```ts
   import "@/assets/tailwind.css"; // Adjust the path if necessary
   ```

   or you can include it directly in your `index.html` file:

   ```html
   <!doctype html>
   <html>
     <head>
       <meta charset="UTF-8" />
       <meta name="viewport" content="width=device-width, initial-scale=1.0" />
       <link href="@/assets/tailwind.css" rel="stylesheet" />
     </head>
     <body></body>
   </html>
   ```

   Now you can start styling your components with Tailwind CSS classes.

7. **Install and Configure Shadcn UI:**

   Integrating Shadcn UI requires a few extra steps. You can choose either the [manual installation](https://ui.shadcn.com/docs/installation/manual) or the [Vite installation](https://ui.shadcn.com/docs/installation/vite) method. Both of them have workarounds we need to do, however this guide will use the Vite installation method.

   You also need to decide whether to stick with WXT's default project structure or introduce a `src/` directory to separate source code from configuration files. WXT provides documentation on adding a `src/` directory [here](https://wxt.dev/guide/essentials/project-structure.html#adding-a-src-directory). This guide will continue without a `src/` directory for simplicity.

8. **Configure `tsconfig.json`:**

   Before installing Shadcn UI components, you need to configure your `tsconfig.json` file. Add the following within the `compilerOptions` section:

   ```json
     "compilerOptions": {
       "baseUrl": ".",
       "paths": {
         "@/*": ["./*"] // or "./src/*" if using src directory
       }
     }
   ```

9. **Configure `wxt.config.ts` for Alias Resolution:**

   Update your `wxt.config.ts` to include an alias for resolving paths. Make sure to install `@types/node` for the `path` module: `pnpm add -D @types/node`

   ```ts
   import { defineConfig } from "wxt";
   import tailwindcss from "@tailwindcss/vite";
   import path from "path";

   // See https://wxt.dev/api/config.html
   export default defineConfig({
     modules: ["@wxt-dev/module-react"],
     vite: () => ({
       plugins: [tailwindcss()],
       resolve: {
         alias: {
           "@": path.resolve(__dirname, "./"), // or "./src" if using src directory
         },
       },
     }),
   });
   ```

10. **Temporarily Add `vite.config.ts` (Workaround for Shadcn CLI):**

    The Shadcn CLI relies on detecting a `vite.config.ts` file to identify which framework to use. So before initializing the tool, we have to temporarily create a `vite.config.ts` file with the following content:

    ```ts
    import path from "path";
    import react from "@vitejs/plugin-react";
    import { defineConfig } from "vite";
    import tailwindcss from "@tailwindcss/vite";
    export default defineConfig({
      plugins: [react(), tailwindcss()],
      resolve: {
        alias: {
          "@": path.resolve(__dirname, "./"), // or "./src" if using src directory
        },
      },
    });
    ```

    This file ensures that the Shadcn CLI correctly identifies your project as a Vite project and configures the alias. **This file should be deleted after the initialization.**

11. **Initialize Shadcn UI:**

    Run the Shadcn UI initialization command:

    ```sh
    pnpm dlx shadcn-ui@latest init
    ```

    Answer the prompts in the CLI to configure Shadcn UI according to your preferences (color scheme, etc.).

12. **Delete Temporary `vite.config.ts`:**

    After Shadcn UI is initialized, you can safely delete the temporary `vite.config.ts` file you created in step 10.

13. **Add Shadcn UI Components:**

    You can now add Shadcn UI components using the CLI:

    ```sh
    pnpm dlx shadcn-ui@latest add button
    ```

    This will install the button component and its dependencies. Repeat this command for any other components you wish to use.

## Notes

There are some potential conflicts with WXT's recommended configuration and best practices in this setup, particularly in `wxt.config.ts` and `tsconfig.json`.

WXT advises against directly adding paths to `tsconfig.json` and prefers using the `alias` option in `wxt.config.ts` (see [WXT documentation](https://wxt.dev/guide/essentials/config/typescript.html#tsconfig-paths)). However, Shadcn currently fails to resolve paths correctly if they are only defined in `wxt.config.ts`. There is an [open issue](https://github.com/shadcn-ui/ui/issues/6020) about this in the Shadcn UI repository.

**Therefore, the current approach of modifying both `tsconfig.json` and `wxt.config.ts` is a temporary workaround.**

Ideally, the configuration should look like this:

```diff
// tsconfig.ts
{
  "extends": "./.wxt/tsconfig.json",
  "compilerOptions": {
    "allowImportingTsExtensions": true,
    "jsx": "react-jsx",
-    "baseUrl": ".",
-    "paths": {
-      "@/*": ["./*"]
-    }
  }
}
```

```diff
// wxt.config.ts
export default defineConfig({
  modules: ["@wxt-dev/module-react"],
+  alias: {
+    "@": path.resolve(__dirname, "./"),
+  },
  vite: () => ({
    plugins: [tailwindcss()],
-    resolve: {
-      alias: {
-        "@": path.resolve(__dirname, "./"),
-      },
-    },
  }),
});
```

However, this will not work correctly with Shadcn UI until the linked issue is resolved. Remember to monitor the linked issue in the Shadcn UI repository and update your configuration when a fix is available.

For a more in-depth guide that goes through the manual installation process, please check this [detailed guide](https://aabidk.dev/tags/wxt/).
