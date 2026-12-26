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
        const models = [
          "GPT-6.3 Astra",
          "DeepSeek V4.1 Flash",
          "Claude Sonnet 5.6",
        ];
        const start = [0, 5, 11, 15, 21.5, 27.5, 34, 39, 44.5, 50, 55];
        const scenes = [
          [
            "WATCH AI",
            "Watch AI",
            "原生接入订阅",
            "原生接入 Codex 和 WorkBuddy 订阅。",
            0,
          ],
          [
            "MODELS",
            "多模型切换",
            "模型示例 · 以各服务商账号权限为准",
            "在手表上，轻点顶部就能切换已接入的模型。",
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
            "Codex",
            "在另一台设备上输入登录码",
            "选 Codex，在另一台设备上输入登录码。",
            0,
          ],
          [
            "SETUP    03",
            "WorkBuddy",
            "手机扫码，确认登录",
            "用 WorkBuddy，手机扫码确认，就能在手表上提问。",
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
        const { sin, cos, PI } = Math,
          tau = PI * 2;
        const smooth = (x) =>
          clamp(x) ** 3 * (10 - 15 * clamp(x) + 6 * clamp(x) ** 2);
        function grad(x, y, a, b, ...colors) {
          let g = c.createLinearGradient(x, y, a, b);
          colors.forEach((s, j) => g.addColorStop(j / (colors.length - 1), s));
          return g;
        }
        function halo(x, y, r, col) {
          let g = c.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, col);
          g.addColorStop(1, col.slice(0, 7) + "00");
          c.fillStyle = g;
          c.fillRect(x - r, y - r, 2 * r, 2 * r);
        }
        function arc(x, y, r, a, b, col, w) {
          c.strokeStyle = col;
          c.lineWidth = w;
          c.beginPath();
          c.arc(x, y, r, a, b);
          c.stroke();
        }
        function group(x, y, z, a, fn) {
          c.save();
          c.translate(x, y);
          c.scale(z, z);
          c.globalAlpha *= clamp(a);
          fn();
          c.restore();
        }
        window.frame = (t) => {
          const i = start.findLastIndex((x) => x <= t),
            u = t - start[i],
            left = start[i + 1] - t;
          const [tag, title, sub, caption, k] = scenes[i],
            ice = "#90eaff";
          const visible = smooth(u / 0.59) * smooth(left / 0.49);
          function track(keys) {
            let j = keys.findLastIndex((v) => v[0] <= t),
              a = keys[j],
              b = keys[j + 1] || a;
            return a
              .slice(1)
              .map(
                (v, n) =>
                  v + (b[n + 1] - v) * smooth((t - a[0]) / (b[0] - a[0] || 1)),
              );
          }
          let [X, Y, Z, yaw, roll] = track([
            [0, 1080, 1130, 3.1, 1.24, -0.64],
            [1.7, 960, 494, 1.04, 0.19, -0.09],
            [2.9, 1390, 491, 1, -0.16, 0.055],
            [4.48, 1360, 490, 1.03, -0.08, 0],
            [5, 961, 485, 0.82, -1.36, -0.16],
            [5.65, 515, 490, 1, 0.24, 0.04],
            [10.22, 563, 490, 1.06, 0.04, 0],
            [11, 954, 498, 1.13, 0.02, 0],
            [11.8, 955, 721, 0.52, 0, 0],
            [14.4, 955, 721, 0.54, 0, 0],
            [15.5, 1390, 492, 1.06, -0.08, 0],
            [20.9, 1350, 486, 1.01, -0.19, 0.04],
            [21.5, 960, 490, 0.77, 1.37, 0.31],
            [22.18, 538, 490, 1.02, 0.17, -0.045],
            [26.85, 565, 488, 1.06, 0.04, 0],
            [27.5, 960, 483, 0.77, 0, 0],
            [28.35, 1390, 490, 0.97, -0.15, 0],
            [33.32, 1360, 490, 1, -0.05, 0],
            [34, 950, 492, 0.82, -1.42, -0.32],
            [34.7, 522, 490, 1.01, 0.08, 0],
            [38.45, 542, 490, 1.04, 0, 0],
            [39, 540, 488, 1.15, 0.03, 0],
            [39.6, 541, 488, 1.06, 0, 0],
            [43.93, 548, 490, 1.04, 0.04, 0],
            [44.5, 958, 487, 0.8, 1.35, 0.19],
            [45.2, 1389, 485, 1.02, -0.2, 0.02],
            [49.35, 1361, 487, 1.05, -0.06, 0],
            [50.5, 960, 450, 0.89, 0, 0],
            [51.45, 960, 435, 0.87, 0, 0],
            [52.6, 960, 416, 0.001, 1.4, 0.5],
            [55, 960, 416, 0.001, 1.4, 0.5],
          ]);
          Y += 9 * sin(t * 2);
          yaw += 0.047 * sin(t * 1.86);
          const shift = 1 - smooth(Math.min(left, u) / 0.76);
          c.fillStyle = "#020410";
          c.fillRect(0, 0, 1920, 1080);
          halo(X, Y, 940, "#194d91bd");
          halo(960 + 740 * sin(t * 0.57), 350 + 230 * cos(t), 780, "#6026cb61");
          c.globalCompositeOperation = "lighter";
          const wave = grad(
            0,
            0,
            1920,
            0,
            "#5c23fa",
            "#409fff",
            "#36f9ff",
            "#9274ff",
            "#373bfa",
          );
          for (let n = 0; n < 50; n++) {
            c.beginPath();
            for (let x = -20; x < 1950; x += 16) {
              let v = x / 1920,
                h = n / 50;
              let y =
                570 +
                sin(v * 6 + t * 0.89 + h * 1.6) * 209 +
                cos(v * 8 - t * 1.72 + h * 2.3) * 95 +
                sin(v * 11 + t + h * 4) * 63;
              c.lineTo(x, y + (h - 0.5) * 130);
            }
            c.globalAlpha = (0.09 + shift * 0.17) * (1 - n / 62);
            c.strokeStyle = wave;
            c.lineWidth = n % 9 ? 1 : 3;
            c.stroke();
          }
          c.globalAlpha = 1;
          for (let n = 0; n < 230; n++) {
            let a = n * 7.13 + t * 0.055,
              r = (((n * 19.83 + t * 26) % 1180) + 90) * (1 + shift * 0.23);
            let x = 960 + r * cos(a),
              y = 490 + r * sin(a) * 0.64;
            c.fillStyle =
              "rgba(170,218,255," + (0.32 + 0.24 * sin(n * 2 + t * 3)) + ")";
            c.fillRect(x, y, 1 + (n % 3), 1 + (n % 3));
          }
          c.globalCompositeOperation = "source-over";
          if (i === 9 && u > 1.4)
            group(960, 480, 1, smooth((u - 1.4) / 0.85), () => {
              for (let n = 0; n < 10; n++)
                arc(
                  0,
                  0,
                  90 + ((u * 300 + n * 90) % 900),
                  0,
                  tau,
                  "#6db4ff22",
                  1.7,
                );
            });
          group(X, Y, Z, 1, () => {
            c.rotate(roll);
            let pitch = cos(yaw),
              depth = sin(yaw);
            for (let n = 0; n < 3; n++) {
              let a = t * (n % 2 ? -1 : 1) + (n * tau) / 3;
              arc(0, 0, 418 + n * 18, a, a + 4.4, "#81ccff36", 1);
              arc(
                0,
                0,
                418 + n * 18,
                a,
                a + 1.04,
                grad(-450, 0, 450, 0, "#835eff", "#69edff"),
                2,
              );
              halo(
                cos(a) * (418 + n * 18),
                sin(a) * (418 + n * 18),
                33,
                "#84ffffcf",
              );
            }
            const steel = grad(
              0,
              -400,
              0,
              400,
              "#101522",
              "#e6f2ff",
              "#364562",
              "#141c2c",
              "#819cb9",
              "#e6f7ff",
              "#26344a",
              "#070d19",
              "#b2cee9",
              "#111729",
            );
            c.save();
            c.translate(-depth * 40, 0);
            c.scale(pitch, 1);
            bar(365, -75, 62, 131, 19, steel);
            for (let n = -66; n < 51; n += 5)
              bar(372, n, 51, 2, 1, "#040b1cba");
            bar(363, 92, 34, 100, 12, steel);
            c.restore();
            for (let j = 86; j >= 0; j -= 2) {
              c.save();
              c.translate(-j * depth, 0);
              c.scale(pitch, 1);
              disk(j > 76 ? 383 : 389, j > 72 || j < 9 ? "#131c29" : steel);
              c.restore();
            }
            c.scale(pitch, 1);
            let rim = c.createConicGradient(t * 0.92, 0, 0);
            [
              "#0b1429",
              "#ddfaff",
              "#6e95aa",
              "#182543",
              "#728cb6",
              "#fcffff",
              "#1c3761",
              "#07132a",
              "#0b1429",
            ].forEach((s, n) => rim.addColorStop(n / 8, s));
            disk(390, rim);
            disk(385, "#081124");
            disk(380, rim);
            disk(363, "black");
            for (let n = 0; n < 120; n++) {
              c.rotate(tau / 120);
              bar(-1, -379, 2, n % 5 ? 5 : 11, 1, "#010617b3");
            }
            c.save();
            c.beginPath();
            c.arc(0, 0, 359, 0, tau);
            c.clip();
            function face(idx) {
              const u = t - start[idx];
              c.drawImage(images[scenes[idx][4]], -361, -361, 722, 723);

              if ([0, 2, 3, 9].includes(idx)) {
                bar(-145, -266, 290, 64, 0, "black");
                label(models[0] + " ﹀", 0, -221, 32, "white", 650);
              }
              if (idx === 1) {
                disk(350, "black");
                label("切换模型", 0, -215, 38, "white", 700);
                models.forEach((name, n) => {
                  let y = -161 + n * 122;
                  bar(-251, y, 502, 108, 39, n ? "#171f28" : "#18324a");
                  label(name, 0, y + 48, 35, n ? "white" : ice, 600);
                  label(
                    ["Codex", "DeepSeek", "Anthropic"][n],
                    0,
                    y + 85,
                    26,
                    "#aac6df",
                  );
                });
              }
              if (idx === 2) {
                bar(-310, -94, 620, 227, 0, "black");
                for (let j = -1; j < 2; j++)
                  group(j * 39, -2 + 8 * sin(7 * t - j), 1, 1, () =>
                    disk(9, ice),
                  );
              }
              if ([6, 7, 8].includes(idx)) {
                disk(350, "black");
                const rows =
                  idx === 6
                    ? u < 2
                      ? ["首次使用", "配置模型"]
                      : ["模型服务", "＋  添加服务商"]
                    : idx === 7
                      ? [
                          "添加服务商",
                          "导入配置或授权",
                          "Codex 设备码登录",
                          "WorkBuddy 扫码登录",
                        ]
                      : [
                          "WorkBuddy",
                          "手机扫码登录",
                          "在手机上确认",
                          "开始对话",
                        ];
                label(rows[0], 0, idx === 6 ? -91 : -212, 44, "white", 700);
                rows.slice(1).forEach((s, n) => {
                  let y = idx === 6 ? 0 : -162 + n * 106,
                    last = idx === 7 ? n === 1 : n === rows.length - 2;
                  let f =
                    idx === 6
                      ? smooth((Math.min(u, 3.99) % 2) / 0.28)
                      : smooth((u - 0.36 * n) / 0.44);
                  group(0, y + 40 * (1 - f), 1, f, () => {
                    bar(
                      -247,
                      0,
                      494,
                      87,
                      38,
                      last
                        ? grad(-240, 0, 240, 0, "#77ebfc", "#94afff")
                        : "#161d27",
                    );
                    label(
                      s,
                      0,
                      57,
                      idx === 6 ? 39 : 31,
                      last ? "#061831" : "white",
                      600,
                    );
                  });
                });
              }
            }
            if (i && u < 0.38) {
              face(i - 1);
              c.beginPath();
              c.arc(0, 0, 360 * smooth(u / 0.38), 0, tau);
              c.clip();
            }
            face(i);
            if ([1, 6, 7, 8].includes(i)) {
              let q = clamp(
                (u - { 1: 0.58, 6: u < 2 ? 1.12 : 3.1, 7: 3.45, 8: 3.12 }[i]) /
                  0.82,
              );
              group(
                0,
                i === 8 ? 94 : i === 7 ? -12 : i === 1 ? -125 : 44,
                1,
                sin(q * PI),
                () => {
                  halo(0, 0, 115, "#80eaff88");
                  arc(0, 0, 28 + 85 * q, 0, tau, ice, 4);
                },
              );
            }
            let g = 1120 * ((t * 0.43) % 1) - 560;
            bar(
              -365,
              -365,
              730,
              730,
              0,
              grad(
                g - 200,
                -180,
                g + 200,
                180,
                "#ffffff00",
                "#ceebff15",
                "#ffffff00",
              ),
            );
            c.restore();
            let a = t * 1.8;
            halo(383 * cos(a), 383 * sin(a), 84, "#96e9ff99");
          });
          const white = "#f6fbff",
            ink = grad(-340, 0, 345, 0, "#f6fcff", "#98f3ff", "#999eff");
          function head(s, y, size = 104) {
            let widths = [...s].map((h) => {
                c.font = "700 " + size + 'px "Segoe UI","Microsoft YaHei"';
                return c.measureText(h).width;
              }),
              x = -widths.reduce((a, b) => a + b, 0) / 2;
            [...s].forEach((h, n) => {
              let f = ease((u - 0.04 * n) / 0.86);
              group(0, 80 * (1 - f), 1, f, () =>
                label(h, x, y, size, ink, 700, "left"),
              );
              x += widths[n];
            });
          }
          function card(y, s, n, w = 602) {
            let f = ease((u - 0.5 - n * 0.24) / 0.84);
            group(
              165 * (1 - f),
              y + 6 * sin(t * 2 + n),
              0.93 + f * 0.07,
              f,
              () => {
                bar(
                  -w / 2,
                  -46,
                  w,
                  92,
                  32,
                  grad(-300, 0, 300, 0, "#40598ec9", "#0c1731ef"),
                );
                c.strokeStyle = "#beebff55";
                c.lineWidth = 1.6;
                c.stroke();
                label(s, 0, 13, 36, white, 600);
                group(-w / 2 + 49, 0, 1, 1, () => {
                  halo(0, 0, 26, "#66dcff88");
                  disk(7, ice);
                });
              },
            );
          }
          let B = [1, 4, 6, 7].includes(i) ? 1370 : 523;
          group(B, 485, 1, visible, () => {
            if (i === 0) {
              if (u < 1.62) return;
              group(0, 0, 1, smooth((u - 1.62) / 0.82), () => {
                head("Watch AI", -66, 152);
                label(sub, 0, 43, 58, white, 650);
                card(164, "Codex    +    WorkBuddy", 0, 690);
              });
            }
            if (i === 1) {
              head(title, -132);
              label(sub, 0, -46, 33, ice);
              models.forEach((s, n) => card(63 + n * 109, s, n, 555));
            }
            if (i === 3) {
              head("力与速度垂直", -246, 85);
              let a = t * 1.44,
                x = 161 * cos(a),
                y = 161 * sin(a) + 8;
              arc(0, 8, 161, 0, tau, "#99daff55", 2);
              for (let n = 0; n < 42; n++)
                arc(
                  0,
                  8,
                  161,
                  a - (n + 1) * 0.062,
                  a - n * 0.062,
                  "rgba(94,231,255," + (1 - n / 42) + ")",
                  6,
                );
              group(x, y, 1, 1, () => {
                halo(0, 0, 58, "#a0faffcc");
                disk(12, white);
                for (let [angle, name, col] of [
                  [a + PI, "F", "#c3a4ff"],
                  [a + PI / 2, "v", ice],
                ]) {
                  group(0, 0, 1, 1, () => {
                    c.rotate(angle);
                    bar(0, -2, 119, 4, 2, col);
                    c.fillStyle = col;
                    c.beginPath();
                    c.moveTo(133, 0);
                    c.lineTo(111, -10);
                    c.lineTo(111, 10);
                    c.fill();
                  });
                  label(
                    name,
                    163 * cos(angle),
                    163 * sin(angle) + 12,
                    38,
                    col,
                    700,
                  );
                }
              });
              label("P = F · v = 0", 0, 318, 68, white, 600);
            }
            if (i === 4) {
              head(title, -98);
              label(sub, 0, -13, 43, ice);
              card(
                117,
                "匀速圆周运动的周期".slice(
                  0,
                  Math.floor(clamp((u - 1) / 1.5) * 9),
                ),
                0,
              );
              group(0, 232, 1, smooth(u - 2.3), () =>
                label("找到对话，继续阅读", 0, 0, 33, white),
              );
            }
            if (i === 5) {
              head(title, -200);
              let colors = ["#94baff", "#c0a1ff", "#66fada"],
                a = -PI / 2;
              [75000, 25000, 28640].forEach((n, j) => {
                let len = (tau * n) / 128640 - 0.046;
                arc(
                  -151,
                  42,
                  139,
                  a,
                  a + len * ease((u - 0.42 - j * 0.23) / 1.45),
                  colors[j],
                  24,
                );
                a += len + 0.046;
                label(
                  ["缓存命中", "未命中", "输出"][j],
                  66,
                  -28 + 90 * j,
                  30,
                  colors[j],
                  600,
                  "left",
                );
                label(
                  n.toLocaleString("en-US"),
                  343,
                  -28 + 90 * j,
                  33,
                  white,
                  600,
                  "right",
                );
              });
              label(
                Math.round(128640 * ease((u - 0.4) / 1.9)).toLocaleString(
                  "en-US",
                ),
                -151,
                57,
                47,
                white,
                700,
              );
              label("Tokens", -151, 104, 26, ice);
            }
            if ([6, 7, 8].includes(i)) {
              label(
                ["首次使用", "登录方式  A", "登录方式  B"][i - 6],
                0,
                -148,
                32,
                ice,
                600,
              );
              head(title, 0, 111);
              label(sub, 0, 96, 45, white);
              for (let j = 0; j < 3; j++) {
                bar(-236 + j * 162, 174, 146, 5, 2, "#354369");
                bar(
                  -236 + j * 162,
                  174,
                  146 *
                    (j < i - 6 ? 1 : j === i - 6 ? clamp(u / (u + left)) : 0),
                  5,
                  2,
                  ice,
                );
              }
              if (i === 7 || i === 8)
                label("手表与电脑共享订阅额度", 0, 275, 33, ice);
            }
          });
          if (i === 2)
            group(960, 271, 1, visible, () => {
              head("洛伦兹力为什么不做功？", 58, 119);
            });
          if (i === 9)
            group(
              960,
              503,
              0.85 + 0.15 * ease((u - 1.84) / 1.25),
              smooth((u - 1.78) / 0.96),
              () => {
                head("Watch AI", 16, 197);
                label("Codex   +   WorkBuddy", 0, 137, 60, ice, 600);
                label(sub, 0, 227, 48, white, 600);
              },
            );
          if (shift > 0.001 && t > 0.8 && t < 51) {
            let h = left < u ? -left : u,
              x = 960 + 2140 * h;
            c.globalCompositeOperation = "lighter";
            halo(x, 490, 650, "#257bff52");
            c.fillStyle = grad(
              x - 340,
              0,
              x + 340,
              0,
              "#4488ff00",
              "#8beeff33",
              "#7a44ff00",
            );
            c.fillRect(x - 340, 0, 680, 1080);
            c.globalCompositeOperation = "source-over";
          }
          group(960, 996, 1, smooth(u / 0.22) * smooth(left / 0.21), () => {
            if (t < 2) {
              bar(
                -342,
                -51,
                684,
                74,
                37,
                "rgba(0,5,19," + 0.9 * smooth((2 - t) / 0.42) + ")",
              );
            }
            c.shadowColor = "black";
            c.shadowBlur = 14;
            label(caption, 0, 0, 39, white);
          });
          c.fillStyle =
            "rgba(1,3,7," +
            Math.max(1 - clamp(t / 0.48), smooth((t - 54) / 1)) +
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
    if (process.argv.length > 2) {
      for (const stamp of process.argv.slice(2))
        fs.writeFileSync(
          ".build/key" + stamp + ".jpg",
          Buffer.from(
            await page.evaluate((t) => window.frame(t), +stamp),
            "base64",
          ),
        );
      return;
    }
    const proc = spawn(
      "ffmpeg",
      "-y -loglevel error -f image2pipe -framerate 60 -vcodec mjpeg -i pipe:0 -pix_fmt yuv420p -c:v libx264 -preset veryfast -crf 16 .build/film.mp4".split(
        " ",
      ),
      { stdio: ["pipe", "inherit", "inherit"] },
    );
    const done = new Promise((resolve) => proc.on("close", resolve));
    for (let f = 0; f < 3300; f++) {
      let buf = Buffer.from(
        await page.evaluate((t) => window.frame(t), f / 60),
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
