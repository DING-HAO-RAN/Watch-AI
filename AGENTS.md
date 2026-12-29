# Watch AI

- [README](README.md) 为构建、签名与运行约束的权威说明。prototype 只用于设计对照，打包入口是 app/assets/index.html。
- 目标系统 WebView 为 Chromium 83，页面不可依赖联网资源。新增 JS 和 CSS 需核对这一版本支持情况。仅受信任的本地页面可以访问 Watch 原生桥。Marked 含 Chromium 83 无法解析的私有方法，构建时保留 esbuild 的 chrome83 目标与 IIFE 封装，避免全局变量冲突。
- 生成的 HTML 只在 HtmlPreview 的独立 WebView 中运行，不挂载原生桥。不要在聊天 WebView 用 iframe 执行模型脚本，Android 会把原生桥暴露给子框架。
- DSH 导入只读电脑账号库，禁止共用或消耗电脑的刷新令牌。测试续期使用模拟响应。
- 协议返回的缓存和推理字段可能已计入输入或输出。同一模型调用内合并流式用量快照，跨调用才求和。修改计量后用 tests/watch.cjs 检查重复计数和未知值。
- 手表输入由 WatchEditor 接收输入法的组合文字。WebView 仅在确认后回填最终值，包括空串。
- 在 Windows 上用 jar 写入 APK 的 assets，避免 aapt2 把字体目录打成反斜杠路径。改动字体打包后用真机验证 KaTeX_Main 与 KaTeX_Math 加载状态，页面出现公式节点不足以证明字体可用。样题见 tests/reader-samples.json。
