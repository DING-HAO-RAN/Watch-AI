# Watch AI

[简体中文](README.md) · English

Watch AI is an AI chat app for round and square Android watches running Android 11 or later. Bring your own provider account or API key. The APK includes no credentials or model credits.

**[Download v1.15.1 ARMv7 APK](https://github.com/DING-HAO-RAN/Watch-AI/releases/download/v1.15.1/WatchAI.apk)** · [ARM64 APK](https://github.com/DING-HAO-RAN/Watch-AI/releases/download/v1.15.1/WatchAI-arm64.apk) · [Releases](https://github.com/DING-HAO-RAN/Watch-AI/releases) · [Provider example](dist/provider.example.json) · [License](LICENSE)

Choose ARMv7 for the OPPO OWW261. Use [Background activity](#background-activity) to choose when Watch AI stays active after you leave the app.

## Get started

1. Install the APK with your watch installation tool or use ADB:

   ```sh
   adb devices -l
   adb -s SERIAL install -r WatchAI.apk
   ```

   Replace `SERIAL` with the watch serial number. Updates require the same signing key. Uninstalling clears local data.
2. Open **Configure model (配置模型) → Add provider (添加服务商)**. Select a protocol, enter the endpoint, API key and model ID, then save and enable the provider.
3. Tap **输入问题** to type a question, confirm the text, then tap **发送**. Tap an answer for full-screen reading. Long-press a message to copy, quote or branch from it.

## Codex networking

Open **偏好设置 → Codex 网络**. Import your own HTTPS Clash/Mihomo subscription or a YAML file with a `proxies` list. Tap **选择节点** to choose a working node. Imports enable the built-in proxy. Update subscriptions manually with **更新订阅**. An authorized ADB import can also copy the subscription, node list and selected node from a computer. The watch keeps an independent copy. The app only uses the node list and stores subscription credentials encrypted on the watch.

The [Mihomo v1.19.36 executable](https://github.com/MetaCubeX/mihomo/tree/v1.19.36) (GPL-3.0) runs on demand for chatgpt.com and auth.openai.com and shuts down after 15 seconds of inactivity. Other apps and providers keep their own routes. To check the connection, tap a Codex account under **账号与额度**. If no nodes load, refresh the subscription. If the connection fails, switch nodes and tap the account again. Disable the built-in proxy to use the HTTP proxy field or leave it blank for system routing.

Press and hold a model, group, nested option or provider to reorder it. Drag to the edge to scroll. Each list remembers its own order.

## Background activity

Open **偏好设置 → 后台保活**. The watch saves changes immediately.

- **仅任务期间** (default) keeps the service active during replies, searches and tools, image or wallpaper generation, recording, transcription, speech and APK downloads. It stops when the last task finishes, fails or is canceled. Pausing speech releases its task.
- **全天保活** keeps a foreground service running after launch without holding the CPU awake while idle. This uses more battery. Open the app again after rebooting.
- **关闭保活** stops the service without canceling existing work.

Tap the quiet notification to return to Watch AI. The display can sleep. Power restrictions or force-stopping the app can interrupt work. Interrupted requests are not resent.

## Type without an Enter key

Go to **Preferences → Display and controls → Triple-space line break** (偏好设置 → 显示与操作 → 三空格换行). This option is off by default. In a multiline field, press Space three times in a row to insert a line break. One or two spaces remain unchanged. Pasting a block preserves its indentation. Single-line fields and API keys are unaffected.

## Offline previews

Enable **偏好设置 → 可视化回答** to request charts, diagrams or interactive HTML. Ask for a self-contained `html` code block with inline CSS and JavaScript, then tap **运行**. Previews cannot load remote resources or access the chat's native bridge. Closing a preview discards its runtime state.

Pinch to shrink or enlarge the page. Tap **••• → 整页** to fit the page, **移动** to pan freely, **交互** to resume interacting or **复位** to reset the view.

For 3D scenes, use the bundled Three.js r162 globals `THREE` and `THREE.OrbitControls` without imports or a CDN. If WebGL 2 is unavailable, the renderer tries WebGL 1. A successful fallback no longer triggers an error badge. If WebGL cannot start, ask the model to redraw the scene using Canvas 2D. For other errors, tap **报错 → 源码** to inspect the message.

## Sensors and usage dates

Open **趣味功能 → 传感器数据** at the bottom of the main menu. Confirm access to view live plots or numerical readings. Sampling stops when the panel leaves the foreground. **撤销面板授权** revokes access. This permission is independent of HTML.

The same menu offers six instruments. The compass shows the bearing of the top of the display relative to magnetic north. Lock the reading with **锁定**. Use **校零** on the bubble level to set a reference angle. The barometric altimeter reports relative height only. Tap **归零** to set a new starting point. Changing weather can affect it. The magnetic field meter (μT), light meter (lx) and vibration meter (peak linear acceleration in m/s²) show recent readings and let you reset the peak. Missing sensors are identified in the menu.

Open **偏好设置 → HTML 传感器** and explicitly confirm each sensor you want offline pages to use. All are off by default. **关闭全部** revokes access. A foreground preview can listen for `watchsensor` events and read arrays such as `event.detail.acceleration` or `event.detail.magnetic` at up to 10 Hz. Viewing source or leaving the preview suspends sampling. Only enabled field names and units go into the model prompt.

Tap the date on the usage overview to choose a range from the drop-down menu.

## Build and test

Use PowerShell 7, Node.js, JDK 21, Android SDK 35 and Build Tools 35.0.1. Set `JAVA_HOME`, `ANDROID_HOME` and `GRADLE_USER_HOME`. The Gradle cache must contain ZXing Core 3.5.4. Browser tests require Edge and Playwright resolvable through `NODE_PATH`.

```powershell
npm ci --ignore-scripts
./build.ps1 # ARMv7
./build.ps1 -Abi arm64-v8a # ARM64
node tests/watch.cjs
```

Keep `.build/watch.jks` and `.build/watch.pass` private and backed up for future updates. Browser tests simulate the native bridge and network, not the watch keyboard or GPU.
