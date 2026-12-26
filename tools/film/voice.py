import asyncio, os, edge_tts
lines = [
"原生接入 Codex 和 WorkBuddy 订阅。",
"在手表上，轻点顶部，就能切换已接入的模型。",
"比如，洛伦兹力，为什么不做功？",
"因为力始终垂直于速度。连公式，也能在圆屏上看清。",
"想再看一遍？搜一句关键词，离线也能翻阅历史对话。",
"每次对话用了多少？输入、缓存和输出，一目了然。",
"第一次用，点配置模型，添加服务商。",
"选 Codex，在另一台设备上输入登录码。",
"用 WorkBuddy，手机扫码确认，就能在手表上提问。",
"Watch A I。答案，就在腕间。"]
async def main():
    for i,line in enumerate(lines):
        await edge_tts.Communicate(line, 'zh-CN-YunxiNeural',rate='+6%',proxy=os.getenv('HTTPS_PROXY')).save(f'.build/v{i}.mp3')
asyncio.run(main())
