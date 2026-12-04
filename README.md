[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/guanbei504-creator/firefly-voyage/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/guanbei504-creator/firefly-voyage/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

# 萤火远航 · Firefly Voyage

一局完整的 2D 太空探索游戏：开单人勘测船「萤火号」，在原创的灯塔星域里绘星图、找遗物、算油耗，在 14 天期限内回家。

## 玩法

- **飞**：WASD / 方向键八向推进（带惯性漂移与尾焰），Shift 制动，滚轮缩放星图；灯塔星与行星都有引力，小行星带会撞伤船体。
- **勘测**：靠近行星、空间站或残骸、减速到 60 以下，按住 E 读条 3 秒完成勘测，拿矿石、数据与燃料。
- **扫描**：Q / 空格 / 点击画布放出扫描波，耗 5 点能量，发现藏起来的遗物信号。
- **抉择**：燃料只够走一条紧凑路线；冰水世界霜海能补油，母港灯塔站能加满修船——先去哪、回不回得来，都是算计。
- **目标**：勘测 4 处天体，找回 3 件遗物，14 天内返回灯塔站复命。超时或船体归零即失败。

## 试玩

```sh
node serve.ts
# 打开 http://localhost:8080
```

截图由游戏自身的 `?shot=` 巡演模式真实渲染：`shots.json` 列出 4 个镜头（封面、勘测、扫描、返航）。

## 结构

- `game/src/config.js` — 数值与星系布局
- `game/src/rng.js` — 可复现的种子随机
- `game/src/world.js` — 星系生成与轨道
- `game/src/physics.js` — 推进、引力、漂移与碰撞
- `game/src/input.js` — 键盘与鼠标
- `game/src/audio.js` — WebAudio 合成音效
- `game/src/render.js` — 画布绘制
- `game/src/ui.js` — 资源条、任务清单与发现日志
- `game/src/game.js` — 规则与胜负
- `game/src/main.js` — 启动与主循环
