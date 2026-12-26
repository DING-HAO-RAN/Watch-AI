const { chromium } = require("playwright");
const fs = require("fs"),
  { spawn } = require("child_process");
async function render() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
    });
    await page.setContent(
      '<style>body{margin:0}</style><canvas width="1920" height="1080"></canvas>',
    );
    await page.evaluate(
      async (sources) => {
        const images = await Promise.all(
          sources.map(async (src) => {
            let im = new Image();
            im.src = src;
            await im.decode();
            return im;
          }),
        );
        const c = document
          .querySelector("canvas")
          .getContext("2d", { alpha: false });
        const start = [0, 5, 11, 15, 21.5, 27.5, 34, 39, 44.5, 50, 55];
        const scenes = [
          [
            "WATCH AI",
            "Watch AI",
            "抬腕，即可提问",
            "一个问题，抬腕就能问。Watch AI。",
            0,
          ],
          [
            "MODELS",
            "自由切换",
            "轻点顶部模型名称",
            "从 DeepSeek 到其他常用模型，轻点顶部就能切换。",
            1,
          ],
          [
            "ASK",
            "为什么",
            "洛伦兹力不做功？",
            "比如，洛伦兹力为什么不做功？",
            2,
          ],
          [
            "READ",
            "看清每一步",
            "圆屏排版   /   数学公式",
            "因为力始终垂直于速度。连公式，也能在圆屏上看清。",
            2,
          ],
          [
            "HISTORY",
            "离线回看",
            "搜索标题和正文",
            "想再看一遍？搜一句关键词，离线也能翻阅历史对话。",
            3,
          ],
          [
            "USAGE",
            "用量有数",
            "缓存命中   /   未命中   /   输出",
            "每次对话用了多少？输入、缓存和输出，一目了然。",
            4,
          ],
          [
            "SETUP    01",
            "配置模型",
            "选择「添加服务商」",
            "第一次用，点「配置模型」，添加服务商。",
            0,
          ],
          [
            "SETUP    02",
            "接入服务",
            "填写密钥与模型 ID",
            "选好协议，填入密钥和模型编号，保存并启用。",
            0,
          ],
          [
            "SETUP    03",
            "开口就问",
            "键盘输入   /   语音输入",
            "回到新对话，输入问题，或点麦克风直接说。",
            0,
          ],
          ["WATCH AI", "Watch AI", "答案，就在腕间", "", 0],
        ];
        const clamp = (x) => Math.max(0, Math.min(1, x)),
          ease = (x) => 1 - (1 - clamp(x)) ** 4;
        function label(
          s,
          x,
          y,
          size,
          color = "white",
          weight = 500,
          align = "center",
        ) {
          c.font =
            weight + " " + size + 'px "Segoe UI","Microsoft YaHei",sans-serif';
          c.textAlign = align;
          c.fillStyle = color;
          c.fillText(s, x, y);
        }
        function disk(r, f) {
          c.beginPath();
          c.arc(0, 0, r, 0, 7);
          c.fillStyle = f;
          c.fill();
        }
        function bar(x, y, w, h, r, f) {
          c.fillStyle = f;
          c.beginPath();
          c.roundRect(x, y, w, h, r);
          c.fill();
        }
        window.frame = (t) => {
          let i = start.findLastIndex((x) => x <= t),
            u = t - start[i],
            d = start[i + 1] - start[i],
            p = u / d;
          let [tag, title, sub, caption, k] = scenes[i],
            right = [1, 4, 6, 7, 8].includes(i),
            X = right ? 502 : 1418,
            A = right ? 1020 : 158;
          const blue = "#9bcdff",
            inout = ease(u / 0.85),
            exit = clamp((u - d + 0.35) / 0.35) ** 3;
          c.fillStyle = "#03050a";
          c.fillRect(0, 0, 1920, 1080);
          c.save();
          c.translate(X, 492);
          let glow = c.createRadialGradient(
            100 * Math.cos(t),
            -150,
            20,
            0,
            0,
            948,
          );
          glow.addColorStop(0, "#387bb9");
          glow.addColorStop(0.48, "#102a49");
          glow.addColorStop(1, "#03050a");
          disk(960, glow);
          for (let j = 0; j < 48; j++) {
            c.beginPath();
            c.strokeStyle =
              "rgba(111,175,255," +
              (0.032 + 0.045 * Math.sin(j * 0.066) ** 2) +
              ")";
            c.ellipse(
              0,
              0,
              530 + j * 10,
              360 + j * 7,
              -0.62 + 0.17 * Math.sin(t * 0.85 + j * 0.04),
              0,
              7,
            );
            c.stroke();
          }
          c.restore();
          c.save();
          c.translate(X + (right ? -1 : 1) * 130 * (1 - inout), 494);
          let z =
            (i === 2 ? 1.14 : i === 3 ? 1.09 : 1) +
            0.048 * p +
            (i === 0 ? 1.45 : 0.2) * (1 - inout) +
            0.08 * exit;
          c.scale(z, z);
          c.rotate((1 - inout) * -0.23 + 0.018 * Math.sin(t));
          let metal = c.createConicGradient(t * 0.48, 0, 0);
          [
            "#1e2832",
            "#e1f4ff",
            "#445364",
            "#101520",
            "#798796",
            "#ffffff",
            "#273749",
            "#06090d",
            "#1e2832",
          ].forEach((v, n) => metal.addColorStop(n / 8, v));
          bar(364, -75, 43, 128, 15, metal);
          for (let j = -65; j < 48; j += 5) bar(379, j, 27, 2, 1, "#0009");
          disk(387, metal);
          disk(382, "#080e19");
          disk(376, metal);
          disk(363, "#020407");
          c.save();
          c.beginPath();
          c.arc(0, 0, 358, 0, 7);
          c.clip();
          c.drawImage(images[k], -360, -360, 720, 721);
          if (i === 2) {
            bar(-290, -92, 580, 218, 0, "black");
            label("•••", 0, -6, 46, blue);
          }
          if (i === 6 || i === 7) {
            disk(348, "black");
            let a =
              i === 6
                ? u < 2
                  ? ["首次使用", "配置模型"]
                  : ["模型服务", "＋  添加服务商"]
                : [
                    "添加服务商",
                    "协议     DeepSeek",
                    "密钥     ••••••••",
                    "模型 ID    deepseek-chat",
                    "保存并启用",
                  ];
            label(a[0], 0, i === 6 ? -91 : -212, 44, "white", 700);
            a.slice(1).forEach((s, n) => {
              let y = i === 6 ? 0 : -162 + n * 106,
                last = n === a.length - 2;
              bar(-247, y, 494, 87, 38, last ? blue : "#161d27");
              label(
                s,
                0,
                y + 57,
                i === 6 ? 39 : 31,
                last ? "#061831" : "white",
                600,
              );
            });
          }
          if (i === 8 || i === 6 || i === 7) {
            let q = clamp(
              (u - (i === 8 ? 3.1 : i === 7 ? 3.5 : u < 2 ? 1.1 : 3.1)) / 0.85,
            );
            c.beginPath();
            c.arc(
              i === 8 ? 159 : 0,
              i === 8 ? 203 : i === 7 ? 199 : 44,
              35 + 75 * q,
              0,
              7,
            );
            c.strokeStyle = "rgba(177,225,255," + Math.sin(q * Math.PI) + ")";
            c.lineWidth = 5;
            c.stroke();
          }
          c.restore();
          c.restore();
          c.save();
          c.translate(A + 70 * (1 - inout), 0);
          c.globalAlpha = inout * (1 - exit);
          bar(4, 300, 70, 5, 2, blue);
          label(tag, 97, 313, 28, blue, 650, "left");
          label(
            title,
            0,
            504,
            title === "Watch AI" ? 158 : 134,
            "#f5f9ff",
            700,
            "left",
          );
          label(sub, 5, 612, 52, blue, 500, "left");
          for (let n = 0; n < 28; n++) {
            c.beginPath();
            for (let x = 0; x < 630; x += 4) {
              let y =
                747 +
                Math.sin(x / 57 + t * 3 + n * 0.106) *
                  Math.sin((x * Math.PI) / 630) ** 2 *
                  49;
              c.lineTo(x, y);
            }
            c.strokeStyle = "rgba(119,184,255,.31)";
            c.stroke();
          }
          c.restore();
          label(caption, 960, 1000, 39, "#e7effb");
          if (i > 0 && i < 9) bar(0, 1076, (1920 * t) / 55, 4, 0, blue);
          c.fillStyle =
            "rgba(1,3,7," +
            Math.max(
              i === 0 ? 1 - clamp(u / 0.45) : 0,
              i === 9 ? clamp((u - 4) / 1) : exit * 0.56,
            ) +
            ")";
          c.fillRect(0, 0, 1920, 1080);
          return c.canvas.toDataURL("image/jpeg", 0.944).split(",")[1];
        };
      },
      ["new", "models", "chat", "history", "stats"].map(
        (n) =>
          "data:image/png;base64," +
          fs.readFileSync("prototype/" + n + ".png").toString("base64"),
      ),
    );
    const proc = spawn(
      "ffmpeg",
      "-y -loglevel error -f image2pipe -framerate 30 -vcodec mjpeg -i pipe:0 -pix_fmt yuv420p -c:v libx264 -preset veryfast -crf 16 .build/film.mp4".split(
        " ",
      ),
      { stdio: ["pipe", "inherit", "inherit"] },
    );
    const done = new Promise((resolve) => proc.on("close", resolve));
    for (let f = 0; f < 1650; f++) {
      let buf = Buffer.from(
        await page.evaluate((t) => window.frame(t), f / 30),
        "base64",
      );
      if (!proc.stdin.write(buf))
        await new Promise((r) => proc.stdin.once("drain", r));
    }
    proc.stdin.end();
    if (await done) throw Error("ffmpeg");
  } finally {
    await browser.close();
  }
}
render();
