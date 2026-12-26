# Vite 8 升级指南（Rolldown/Oxc）

> 首次落地：erp-view（2026-12-24）。本文是水平展开到其他 portal-framework 前端的操作手册。
> 升级的机械步骤很少，真正的坑集中在「Node 版本」「分组配置搬家」「antd 特异度」三处。

## 0. 前置：Node 版本（不满足则编译必挂）

- Vite 8 / Rolldown 的 engines = `^20.19.0 || >=22.12.0`。
- 本地：≥ 20.19（erp-view 实测 24.x）。
- CI：共享库 `resources/pipeline.yaml` 的 npm 默认构建镜像**已于 2026-12-24 统一切到** `harbor.bidr.com.cn/library/node:26`
  （devops `resources/pipeline.yaml` npm.dockerAgent，commit d589708；erp-view 先以项目级覆盖跑通 Vite8 前后各一次 pre 构建后升级）。
  依据：`library/node:26` 实测 Node 26.5.1 / npm 11.17 / git 2.47.3，`git` 在镜像内自带，
  `isSubmodule: true` 的递归检出不受影响；`library/node-git` 只有 12/14/18 三个旧 tag，没有新版本。
  存量项目 Jenkinsfile 里的 `cfg.put('dockerAgent', ...)` 覆盖仍优先生效，同值时可留可删。

## 1. 依赖升级（正源＝`config/framework-deps.json`）

只升 `vite` 不够，下列插件必须同代一起升（小版本随意，大版本不可拆）：

| 包 | 旧 | 新 |
|---|---|---|
| vite | ^5.4.8 | ^8.4.5 |
| @vitejs/plugin-vue | ^5.0.5 | ^6.1.2 |
| @vitejs/plugin-vue-jsx | ^3.1.0 | ^5.1.8 |
| unplugin-auto-import | ^0.16.7 | ^21.1.0 |
| unplugin-vue-components | ^0.25.2 | ^32.1.0 |
| vite-plugin-vue-devtools | ^7.0.27 | ^8.2.1 |
| @vitejs/plugin-legacy | ^5.3.0 | **删除** |

- 改 `framework-deps.json` 后，项目里跑一次 `npm run install`（`check-install.js` 会把框架正源对齐进项目 `package.json`）；**不要只改项目 package.json**，否则下次 dev 会被覆写回去。
- ~~`typescript` 5.4.5 / `vue-tsc` 1.8.27 的钉版与 Vite 8 无关，保持不动~~ —— **此结论错误，2026-12-24 实测订正**：上表把 unplugin-auto-import 升到 21、unplugin-vue-components 升到 32 之后，它们的 dts 由 tsdown 生成，导出别名写成字符串（`export { vite as "module.exports" }`），**TS ≤ 5.5 解析不了**（报 `TS1003`/`TS1128`，bisect 结果 5.5.4 ✗ / 5.6.3 ✓）。而 TS 一旦 ≥5.5，vue-tsc 1.8.27 的 Volar 基座改 tsc 内部源码的字符串补丁就抛 `Search string not found: "supportedTSExtensions = .*(?=;)/"` 直接崩。所以 TS 与 vue-tsc 必须**同代一起升**，本次定版 `typescript 5.9.3` ＋ `vue-tsc 2.2.12`（实测最小样例两者搭配 0 错）。
- `eslint` 留 `^8.57.1` 是有意的：实测 lint 门在 Vite 8（Rolldown）下仍然生效（违规文件会让 `vite build` 红在 `✖ N problems`），升 9/10 要转 flat config ＋ 重写 `script/optimize-code-style.js` 的 eslintrc 时代 API ＋ 换掉 2022-08 后停更的 `vite-plugin-eslint`，不解决任何现有问题。

## 2. 配置改造（`config/vite.config.ts`）

1. **删除 legacy 插件**（import 与插件块整体删掉）。Chrome 52 双份产物作废；浏览器下限改由 `build.target` 决定。
2. **`build.target` 显式钉 Vite 5 的 modules 基线**：

   ```ts
   target: ['es2020', 'edge88', 'firefox78', 'chrome87', 'safari14'],
   ```

   Vite 8 默认是 `baseline-widely-available`（chrome107 等），不钉会把浏览器下限悄悄抬一大截。
3. **分包配置搬家**：`rollupOptions.output.manualChunks` 已 deprecated（Rolldown 内部转译），
   等价写法是 `rolldownOptions.output.codeSplitting.groups`，按 `node_modules` 包名返回 name：

   ```ts
   rolldownOptions: {
     output: {
       codeSplitting: {
         groups: [{
           name: (id: string) => {
             if (id.includes('node_modules')) {
               return id.split('node_modules/').pop()!.split('/')[0]
             }
             return null
           }
         }]
       }
     },
     external: [/* 原 rollupOptions.external 原样迁过来 */]
   }
   ```
4. `optimizeDeps` / `css.preprocessorOptions` / `server.proxy` / `preview.proxy` / `base` 等其余配置无需改动。

## 3. 项目侧连带改动

- 项目 `main.ts`：删除 `import 'regenerator-runtime/runtime'`（legacy 插件的 additionalLegacyPolyfills 才有它，插件删了它就没有意义）。
- `core-js/stable` 保留：target 只保证语法，运行时 API 缺口仍靠 core-js。
- **App.vue 不要为「老浏览器 :where()」加 StyleProvider** —— 见下节。

## 4. 重要教训：不要开 antd `hash-priority="high"`

为 chrome≤87（不支持 `:where()`）引入 `StyleProvider hash-priority="high"` 看似合理，实际代价是：
hash 类从零特异度变真实类名，antd 选择器从 (0,1,0) 抬到 (0,2,0)、带后代链到 (0,3,0)，
框架里所有 `:deep(.ant-*)` 覆盖集体输给运行时注入样式（症状：侧栏/面板/弹窗整体回落成 antd 默认深色）。
全库加类名重复加固能救，但覆盖面太大、改不完，2026-12-24 实测后**整体回退**。

结论：Vite 8 升级**不动 antd cssinjs 配置**，样式形态与 Vite 5 完全一致；样式支持基线就是 `build.target`（chrome87 起）。

## 4.1 重要教训：关掉 CSS 预处理器 worker（`preprocessorMaxWorkers: 0`）

Vite 8 默认 `css.preprocessorMaxWorkers: true`（实验特性）：less/scss 在 worker 线程里编译，worker 回主线程取数据
走 `Atomics.wait` 同步锁，主线程稍忙（CI 低配/并发构建）worker 侧就抛 `[less] timed-out`，整个 build 红。
2026-12-24 CI 实测：**同代码两次 pre 构建一次过、一次随机挂**（erp-view #538 SUCCESS / #539 FAILURE），属该实验特性的偶发竞态，重试只会赌运气。

定解＝`css.preprocessorMaxWorkers: 0` 关掉 worker，预处理回主线程，构建时间几乎不变但确定性。

## 5. 验证链（每个项目必走）

1. 本地 `npm run dev` 起服，过一遍关键页：门户首页、列表表格、带侧栏页面（`#side` 背景应为白卡）、弹窗/抽屉。
2. 编译：`npm run build:pre`（或直接 `node ./node_modules/vite/bin/vite.js --config ./src/framework/config/vite.config.ts build --mode pre`），成功判据 `✓ built in`。
3. CI：devops 推送后触发项目 job，console 里确认两件事：构建容器 `node -v ≥ 20.19`、`npm run build:pre/prod` 通过。

## 6. 水平展开清单（逐项打勾）

- [ ] 确认目标项目有 `src/framework` 子模块，且能先行升级子模块指针（框架改动先进框架仓，再进项目仓指针）。
- [ ] `framework-deps.json` 已含 Vite 8 一代依赖（框架仓库更新后项目 `npm run install` 对齐）。
- [ ] 🔴 **确认对齐真的生效了**：在项目根跑 `node src/framework/script/check-install.js`，输出里**不得**出现 `⚠️ 框架依赖对齐失败`。该脚本的对齐块包在 try/catch 里，`framework-deps.json` 只要不是合法 JSON（注释串里写了裸 `"`），就打一行警告继续跑——构建照绿，依赖版本静默不更新。改完正源先 `node -e "JSON.parse(require('fs').readFileSync('config/framework-deps.json','utf8'))"` 自检。另：`⚠️ 提示：scripts.build:prod 链路未触发 npm run install...` 只是提示不是失败——脚本沿 `npm run` 调用链判断，`build:prod` 经 `bidr` 间接调 `npm run install` 的不算缺。若项目 CI 的命令是 `npm install && npm run build:prod`（共享 `pipeline.yaml` 默认如此），第一次安装发生在对齐之前：想让它先对齐，构建命令前置 `node src/framework/script/check-install.js --align-only`（只对齐 package.json、不安装），或直接把项目 `package.json` 对齐后提交。
- [ ] 项目根 `tsconfig.json` 加 `"exclude": ["node_modules", "dist", "src/framework/config"]`：主程序的 `include: src/**/*.ts` 会把 `src/framework/config/vite.config.ts` 收进来，而它又是 `references` 指向的 composite 子项目源文件，同一份文件两个程序各收一次 ⇒ TS 5.9 起报 `TS6305 Output file ... has not been built`。`config/` 下只有 `vite.config.ts`／`tsconfig.node.json`／`framework-deps.json` 三个文件、全仓无人 import，排掉零影响。
- [ ] `vite.config.ts`：legacy 删除 / target 钉基线 / manualChunks → codeSplitting / external 迁移。
- [ ] `main.ts` 删 `regenerator-runtime`；App.vue 无 `hash-priority="high"`。
- [ ] 本地 dev + build 验证；浏览器关键页回归。
- [ ] CI 构建一次 SUCCESS，console 核 Node 版本（`dockerAgent` 应为 node:26，共享默认已切）与 build 命令。
