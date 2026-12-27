# Watch AI · 腕上 AI 助手

在 OPPO Watch X3 上直接提问、查资料、读公式。配置好模型后，手表自行联网请求服务，日常对话无需电脑或手机转发。历史对话保存在手表上，离线也能阅读。

**[下载最新版 APK](https://github.com/DING-HAO-RAN/Watch-AI/releases/latest/download/WatchAI.apk)** · [版本说明](https://github.com/DING-HAO-RAN/Watch-AI/releases/latest) · [配置示例](dist/provider.example.json) · [本地构建](#开发) · [许可条款](LICENSE)

## 手表实机截图

| 新对话 | 公式阅读 | Token 用量 |
| :---: | :---: | :---: |
| ![选择助手、思考强度和自动搜索](docs/watch/new.png) | ![圆锥曲线方程与根式](docs/watch/math.png) | ![输入缓存命中、未命中和输出的占比](docs/watch/usage.png) |

以上及下方截图均在 OPPO Watch X3（466 × 466）上使用 v1.3.1 界面和示例数据截取。

## 第一次提问

支持 Android 11 及以上设备，界面按 OPPO Watch X3（OWW261）的圆屏设计。安装包不附带账号、密钥或模型额度。

1. **安装应用**。下载上方的 `WatchAI.apk`，用手表安装工具安装。更新时使用同一签名的 APK 覆盖安装。
2. **连接模型**。点顶部「配置模型」→「添加服务商」。选择协议，填入服务地址、API Key 和服务商提供的模型 ID，保存并启用。已有 Codex 或 WorkBuddy 账号可参考下方的[账号授权说明](#账号授权与续期)。
3. **发送问题**。点「输入问题」，使用手表系统键盘输入，确认后点「发送」。试试问「为什么洛伦兹力不做功？用一个公式解释」。
4. **阅读回答**。点正文进入沉浸阅读，轻点再次唤出工具栏。点公式可放大，长按回答可复制原文、朗读或继续追问。

<details>
<summary>用 ADB 安装或更新</summary>

在 APK 所在目录执行以下命令。把 `SERIAL` 换成第一条命令列出的手表序列号。

```sh
adb devices -l
adb -s SERIAL install -r WatchAI.apk
```

若安装提示签名不一致，请先在原应用中导出聊天备份并保留服务商配置。卸载会清除本地数据，聊天备份不含账号密钥。

</details>

## 常用功能

| 想做的事 | 在手表上怎么操作 |
| --- | --- |
| 切换模型 | 点顶部模型名，选择服务商和模型。点「思考」调整可用档位，设置按模型记忆。 |
| 切换模型 | 在「偏好设置 → 模型列表」点按切换平铺、按同名模型折叠或按服务商折叠。只有一项时直接选中。 |
| WorkBuddy 积分 | 模型列表显示目录基础倍率。用量统计显示实际返回的积分，可筛选会话或查看单次请求。＋ 表示仅统计已知部分，— 表示未知。 |
| Codex 生图 | 选用支持生图的 Codex 模型，点「＋ → 本次生图」，输入描述后发送。这一次不联网搜索。点生成图片可缩放或保存到手表相册的 Pictures/WatchAI。 |
| 看图或读文件 | 点「＋」添加图片、文本或 PDF。模型需支持相应输入，PDF 可用 Responses、Claude 或 Gemini。 |
| 定制回答 | 点助手名称切换学习、数学、物理等预设。「会话提示词」适用于当前对话，「＋」→「本次要求」只影响下一次提问。 |
| 追问或换个思路 | 长按消息可引用、收藏或创建分支。生成时可随时停止，之后可重新生成。 |
| 查找旧对话 | 从左上角菜单进入「历史记录」，搜索标题、正文或分类。右上角更多菜单可置顶、归档、导出 Markdown 或 JSON。 |
| 暂时不保存正文 | 从主菜单选择「临时对话」。退出后不保存正文，用量仍计入统计。 |
| 管理备份 | 「偏好设置」→「数据管理」可导出聊天备份、合并备份、查看已归档对话、收藏和回收站。 |

### 阅读长回答

| 化学方程式 | 阅读工具栏 |
| :---: | :---: |
| <img src="docs/watch/chemistry.png" width="245" alt="可逆反应和沉淀符号"> | <img src="docs/watch/tools.png" width="245" alt="跳转、退出、字号和阅读密度"> |

- 用手指或表冠上下滚动。生成时往上翻可以暂停跟随，回到底部继续看新内容。
- 轻点正文唤出工具栏，切换三档字号和紧凑、标准、舒适三种密度。点「退出」、左缘右滑或使用系统返回键离开阅读模式。
- 支持 Markdown 标题、列表、引用、代码高亮、表格、Mermaid 和 SVG。宽公式、代码和表格可在局部横滑，点按可放大。
- KaTeX 与数学字体随应用安装。支持 `$…$`、`$$…$$`、`\(…\)`、`\[…\]`，化学反应可写成 `$\ce{N2 + 3H2 <=> 2NH3}$`。无法解析的公式会保留源码。内嵌位图可直接显示，远程图片提供可复制的链接。

### 查看 Token 与费用

价目表随安装包离线使用。在项目根目录运行 `./tools/update-prices.ps1` 后重新构建即可刷新 [Models.dev](https://models.dev/api.json)、[LiteLLM](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) 和 [美元汇率](https://www.exchangerate-api.com/) 快照。[DeepSeek](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/) 的 Flash 和 V4 Pro 使用人民币时段价，按北京时间工作日估算，未扣除法定节假日。已记录的金额保留，缺价历史按现有价格补算。仅估算 Token，不含图片、搜索等单独收费项目。

进入「用量统计」，点时间切换统计范围，点圆环查看明细。多轮搜索产生的模型调用按回答汇总，单条详情保留各轮原始用量。

| 显示项 | 如何理解 |
| --- | --- |
| 缓存命中、未命中 | 输入 Token 的两部分。服务商未提供缓存数据时，不会把它当作零命中。 |
| 输出、其中推理 | 已含在输出中的推理 Token 不再重复计入总量。 |
| 数字后的 `+`、`—` | 前者表示只统计了已知部分，后者表示没有数据或未配置价格。 |
| 预估费用 | 按模型 ID 自动匹配内置 API 价，订阅按同名 API 折算，积分单列。服务商手填价优先，按命中、未命中、输出填写每百万 Token 的人民币价。缺缓存明细按普通输入估算。＋ 表示只计入已知费用。 |

## 配置服务商

支持 OpenAI 兼容的 Chat Completions、Responses、DeepSeek、Anthropic、Gemini、Ollama、Codex 和 WorkBuddy。多个 API Key 可按行填写，请求时轮换使用。

| 接入方式 | 地址与配置 |
| --- | --- |
| 普通 API | 填服务根地址，不含具体操作路径。模型 ID 以服务商实际开放的列表为准。 |
| 自定义 HTTP | 填完整请求地址，消息和响应沿用 Chat Completions 格式。优先使用 HTTPS，明文 HTTP 首次发送前需按地址确认。 |
| JSON 导入 | 将[示例文件](dist/provider.example.json)另存为本地副本，填好后传到表上。点「添加服务商」→「导入配置或授权」，选择 JSON。导入完成后可删除明文副本。 |

导入器也识别 `渠道`、`base_url`、`api_key` 和 `models` 字段。带完整 `/chat/completions` 路径的地址会保存为自定义渠道。

## 账号授权与续期

### 手表独立登录

首次添加账号时，进入「添加服务商」，选择「Codex 设备码登录」或「WorkBuddy 扫码登录」。已有导入账号时，点顶部模型名 →「管理服务商」，选择账号，再点「独立登录并启用续期」。保持手表授权页打开，使用同一账号完成确认。

| 渠道 | 首次授权 |
| --- | --- |
| Codex | 在另一台设备打开[设备登录页](https://auth.openai.com/codex/device)，输入手表显示的代码。 |
| WorkBuddy | 用手机扫描手表上的二维码并确认。 |

独立授权后，手表会在请求前检查凭据。剩余不足两分钟时尝试刷新；遇到 401 且尚未生成回答时尝试续期并重发一次。授权被撤销或刷新凭据失效后需要重新登录。电脑和手表使用同一账号时共享订阅额度。

### 从 DeepSeek Harness 导入已有账号（可选）

导入只复制当前有效的访问凭据，不使用电脑的刷新令牌。需要长期在手表上独立使用时，请在导入后完成上面的独立登录。

1. 在手表上启动一次应用，退出正在编辑的配置页。
2. 电脑需已安装 ADB、Node.js，且能加载 `js-yaml`。在仓库根目录运行 `node tools/import-dsh.cjs SERIAL`，把 `SERIAL` 换成手表序列号。
3. 重启手表上的应用，点顶部模型名查看已导入的账号和模型。

导入器读取有效的 Codex 订阅、模型目录以及国内和国际 WorkBuddy 账号。访问凭据通过 ADB 标准输入传输，已独立授权的条目不会被覆盖。WorkBuddy 预设模型可在服务商设置中修改。

<details>
<summary>向所有已有 WorkBuddy 账号追加模型</summary>

通过 ADB 导入接口写入以下 JSON，替换其中的模型 ID。重复项自动跳过，不修改账号授权。

```json
[{"kind":"work","appendModels":["模型 ID"]}]
```

</details>

Codex 需要手表网络能够访问 chatgpt.com。可启动手表已有的网络代理，或者在「偏好设置 → Codex 网络」填写可用的 HTTP 代理主机和端口。留空跟随系统，其他服务商不受此项影响。

## 联网搜索

| 回答正文 | 展开思考 | 参考来源 |
| :---: | :---: | :---: |
| ![回答和折叠栏](docs/watch/answer.png) | ![展开模型返回的思考内容](docs/watch/thought.png) | ![来源标题、域名和检索词](docs/watch/sources.png) |

新会话点顶部搜索按钮，已有会话点「＋」→「联网搜索」。Codex 和 WorkBuddy 默认「自动搜索」，模型决定是否搜索、使用哪些关键词、何时继续查证。选择「关闭」后，本会话不再提供搜索工具。展开回答下方的「参考来源」可查看标题、网站和搜索词，点来源整行即可复制网址。仅有搜索词时展开「搜索记录」。模型返回的思考内容可在正文上方的「思考过程」查看。

- Codex 使用原生网页工具，可改为仅查询索引。实际搜索次数由渠道决定。
- WorkBuddy 自动模式要求模型支持工具调用。模型可选择快速检索或深度综述，快查每次取 1–6 条，每条提问最多检索四次。每次把资料交回模型都会产生新的模型用量。手选「快速检索」或「深度综述」会直接用本轮提问检索一次。

## 使用提示

| 遇到的情况 | 处理方式 |
| --- | --- |
| 只想让本次回答更简短 | 在「＋」→「快捷短语」选「只要答案」，或在「本次要求」里指定格式。 |
| 找不到语音转写服务 | 在服务商设置中指定转写模型。未指定时使用第一个 OpenAI 兼容或 Responses 服务商的 `whisper-1`，也可使用系统输入法语音。 |
| 文件导入失败 | 文件导入上限为 8 MB，单件附件编码后限 400 万字符，文本最多 6 万字。较大的聊天记录可分对话导出。 |
| 更换设备或重新安装 | 先导出聊天备份。备份含聊天、附件、提示词和用量，不含服务商密钥。合并时会跳过相同 ID 的对话，并采用备份中的提示词设置。 |

## 开发

用 PowerShell 7、JDK 21、Android SDK 35 与 Build Tools 35.0.1。设置 JAVA_HOME、ANDROID_HOME、GRADLE_USER_HOME，使用 Gradle 缓存里的 ZXing Core 3.5.4。运行 npm ci --ignore-scripts 后执行 ./build.ps1。保留 .build/watch.jks 与 .build/watch.pass 以便后续覆盖安装，勿提交或公开。

app/src/Main.java 负责本地资源载入、SQLite、Android Keystore、网络和设备能力。app/assets 内为离线页面。新增协议可在启动前调用 Protocol.register(kind, [name, base, models], adapter)，实现 build、parse 和可选的 options。搜索适配器用 Search.register(kind, adapter) 注册，modes 声明模式，prepare 执行独立检索，apply 添加原生搜索工具。扩展随 APK 更新加载。页面测试使用 Playwright 和 Edge，构建后运行 node tests/watch.cjs，需能从 NODE_PATH 解析 playwright。测试替代原生桥接与网络，不会访问真实账户。

## 许可

本项目原创部分采用 [MIT + NO CLAUDE（MITNC-1.0）](LICENSE)，基于[上游冻结的 1.0 版](https://github.com/the-shop/mitnc/blob/v1.1/versions/MITNC-1.0/LICENSE)。这是附带使用限制的源码可用许可，与标准 MIT 不同。

第 2 节排除 Anthropic 及条款定义的关联方、代理人和自动化系统。再分发、再许可和衍生作品须继续适用第 2 节，包括由本作品衍生的训练权重、数据集和基准。独立第三方使用工具的例外见第 2(c) 节。第三方依赖各自遵循原有许可证。
