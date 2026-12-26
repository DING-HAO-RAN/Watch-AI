# Watch AI · 腕上 AI 助手

在圆形 Android 手表上提问、切换模型、搜索网页和阅读长回答。日常请求由手表发出，聊天记录、提示词和用量保存在本机。没有网络时依然可以查阅历史对话。

[下载安装包](dist/WatchAI.apk) · [导入配置示例](dist/provider.example.json) · [本地构建](#开发) · [许可条款](LICENSE)

| 新对话 | 公式阅读 | 用量统计 |
| :---: | :---: | :---: |
| <img src="prototype/new.png" width="232" alt="新对话与助手选择"> | <img src="prototype/chat.png" width="232" alt="圆屏对话中的物理公式"> | <img src="prototype/stats.png" width="232" alt="输入缓存与输出占比"> |

以上为[交互原型](prototype/index.html)的界面预览，使用示例数据。

## 设备与功能

面向 Android 11 及以上设备，按 OPPO Watch X3（OWW261）的 466 × 466 圆屏设计。APK 不包含个人账号、API 密钥或聊天记录。

| 功能 | 支持内容 |
| --- | --- |
| 模型接入 | OpenAI 兼容协议、Responses、DeepSeek、Anthropic、Gemini、Ollama、Codex 和 WorkBuddy |
| 对话 | 流式输出、思考强度、停止生成、重新生成、对话分支和临时对话 |
| 查找与整理 | 正文搜索、分类、置顶、收藏、归档、回收站和备份 |
| 阅读 | Markdown、KaTeX 数学公式和 mhchem 化学式、代码高亮、表格、Mermaid、SVG 和语音朗读 |
| 个性化 | 全局提示词、助手预设、会话要求和快捷短语 |
| 用量 | 缓存命中、未命中、输出、推理、请求记录和预算提醒 |

## 安装

下载上方 APK 后用手表安装工具安装，或在已授权 ADB 的电脑上执行以下命令。多个设备连接时，使用第一条命令列出的手表序列号替换占位符。

```sh
adb devices -l
adb -s <serial> install -r dist/WatchAI.apk
```

覆盖安装需要使用相同签名。自行构建前请保留自己的签名文件，切换签名前先备份聊天数据。

## 开始使用

首次打开点顶部的「配置模型」→「添加服务商」。使用常规 API 时选择协议，填写密钥与模型 ID，保存并启用。支持按行填入多个 Key，按请求轮换。每个服务商的定价按每百万 Token 的人民币金额填写，依次为缓存命中、未命中、输出。不同价格的模型可分开配置。接口未返回的用量显示为短横线。

可以把 [配置示例](dist/provider.example.json) 填好传到表上，在「添加服务商」→「导入配置或授权」选择 JSON。密钥只填写在本地副本。导入后可删除明文配置文件。普通协议填写服务根地址，不含具体操作路径。自定义 HTTP 填完整地址，消息与返回格式沿用 Chat Completions。也支持带 `渠道`、`base_url`、`api_key` 和 `models` 的 JSON。完整 `/chat/completions` 地址会作为独立自定义渠道保存。默认使用 HTTPS，明文 HTTP 的自定义渠道在首次发送前提示并按地址记住选择。

## DeepSeek Harness 账号与续期

安装后启动一次应用。电脑端需有 ADB、Node.js 和可解析的 js-yaml。关闭手表上正在编辑的配置，执行 `node tools/import-dsh.cjs <设备序列号>`，然后重启应用。导入器读取 DSH 当前未过期的 Codex 订阅、模型目录及国内和国际 WorkBuddy 账号。仅通过 ADB 标准输入传输访问凭据，已独立授权的条目不会被覆盖。WorkBuddy 使用预设模型，可在服务商设置中修改。通过 ADB 导入接口写入 [{"kind":"work","appendModels":["模型 ID"]}] 可为所有已存 WorkBuddy 账号追加模型，重复项自动跳过，不修改授权。

从顶部模型名进入「管理服务商」，选择账号，点击「独立登录并启用续期」。Codex 在另一设备打开[登录页](https://auth.openai.com/codex/device)输入代码。WorkBuddy 用手机扫描表上二维码。保持页面打开，使用与原账号相同的身份确认。授权成功后，手表在下一次请求前检查过期时间，剩余不足两分钟时刷新。收到 401 且未产生回答时尝试续期并重发一次。服务撤销授权或刷新凭据失效时仍需登录。电脑和手表使用同一订阅额度。

Codex 需要手表网络能够访问 chatgpt.com。可启动手表已有的网络代理，或者在「偏好设置 → Codex 网络」填写可用的 HTTP 代理主机和端口。留空跟随系统，其他服务商不受此项影响。

## 联网搜索

新会话点顶部搜索按钮，已有会话点「＋」→「联网搜索」。Codex 和 WorkBuddy 默认「自动搜索」，模型决定是否搜索、使用哪些关键词、何时继续查证。选择「关闭」后，本会话不再提供搜索工具。回答下方显示渠道返回的搜索词，展开「参考来源」可查看链接，点链接复制网址。

- Codex 使用原生网页工具，可改为仅查询索引。实际搜索次数由渠道决定。
- WorkBuddy 自动模式要求模型支持工具调用。模型可选择快速检索或深度综述，快查每次取 1–6 条，每条提问最多检索四次。每次把资料交回模型都会产生新的模型用量。手选「快速检索」或「深度综述」会直接用本轮提问检索一次。

## 操作

- 点输入框使用系统键盘，完成编辑后点「发送」。清空后确认会同步清空草稿。系统提示词适配圆屏、分科解题、图片识别和来源核对。自定义系统提示词保留，联网指引按当前会话模式附加。
- 表冠或手指滚动。左缘右滑或系统返回键返回。点模型名切换服务商和模型，点思考按钮切换档位。
- 点正文进入[沉浸阅读](docs/reader/after.png)。轻点正文唤出[阅读工具栏](docs/reader/tools.png)，可切换字号、行距、跳到顶部或底部。通过工具栏或系统返回退出。宽公式、代码和表格可横滑，点按放大。长按消息可收藏、朗读、引用或分支。右上方更多菜单可以归档与导出。
- 「＋」添加图片、文本、PDF 和临时提示词。PDF 使用 Responses、Claude 或 Gemini。单件附件编码后限 400 万字符，文本最多 6 万字。文件导入上限 8 MB，较大的备份请分对话导出。
- 麦克风使用服务商的音频转写接口。在服务商中指定语音转写模型，未指定时使用第一个 OpenAI 兼容或 Responses 服务商的 whisper-1。也可直接用搜狗输入法语音。
- 「偏好设置」→「数据管理」可以备份或合并聊天。备份包含聊天、附件、提示词和用量，不含服务商密钥。合并时跳过 ID 相同的对话，使用备份中的提示词设置。
- 用量统计点时间切换范围，点圆环查看详情。同一回答的多轮模型调用合并显示，可打开详情看各轮原始用量。总量以服务商返回值为先，推理属于输出时不重复计入。数字后的 + 表示已知部分，— 表示未知。费用是按所填价格估算，未处理阶梯费率或订阅额度。
- 支持四种公式定界符（美元符号、双美元符号、反斜杠圆括号和方括号）。化学式在公式内使用 `\ce{...}`。无法解析时显示原文。图片支持内嵌位图，远程图片仅提供链接，点按复制。

## 开发

用 PowerShell 7、JDK 21、Android SDK 35 与 Build Tools 35.0.1。设置 JAVA_HOME、ANDROID_HOME、GRADLE_USER_HOME，使用 Gradle 缓存里的 ZXing Core 3.5.4。运行 npm ci --ignore-scripts 后执行 ./build.ps1。保留 .build/watch.jks 与 .build/watch.pass 以便后续覆盖安装，勿提交或公开。

app/src/Main.java 负责本地资源载入、SQLite、Android Keystore、网络和设备能力。app/assets 内为离线页面。新增协议可在启动前调用 Protocol.register(kind, [name, base, models], adapter)，实现 build、parse 和可选的 options。搜索适配器用 Search.register(kind, adapter) 注册，modes 声明模式，prepare 执行独立检索，apply 添加原生搜索工具。扩展随 APK 更新加载。页面测试使用 Playwright 和 Edge，构建后运行 node tests/watch.cjs，需能从 NODE_PATH 解析 playwright。测试替代原生桥接与网络，不会访问真实账户。

## 许可

本项目原创部分采用 [MIT + NO CLAUDE（MITNC-1.0）](LICENSE)，基于[上游冻结的 1.0 版](https://github.com/the-shop/mitnc/blob/v1.1/versions/MITNC-1.0/LICENSE)。这是附带使用限制的源码可用许可，与标准 MIT 不同。

第 2 节排除 Anthropic 及条款定义的关联方、代理人和自动化系统。再分发、再许可和衍生作品须继续适用第 2 节，包括由本作品衍生的训练权重、数据集和基准。独立第三方使用工具的例外见第 2(c) 节。第三方依赖各自遵循原有许可证。
