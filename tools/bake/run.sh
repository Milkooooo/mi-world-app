#!/bin/bash
# 把特效素材从头算一遍，写进 ui/src/fx/art。4 核大约十来分钟，不用显卡。
# 先装：python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
set -e
cd "$(dirname "$0")"; P=${PY:-.venv/bin/python}
$P gas.py boom 1.4; $P gas.py fire 1.3; $P gas.py blaze 1.0; $P gas.py muzzle 1.2   # 爆炸、火焰、一长条火、枪口火
$P splash.py slam 256 24; $P splash.py crown 224 24             # 水拍在玻璃上、水冠
$P carve.py 3 flesh bones claws scyth grip charm rock ice       # 手臂、骨头、爪子、臂刃、鞭柄、石头、冰
$P flora.py                                                     # 叶、花、羽毛、霜、水光、树皮
$P pack.py                                                      # 打包
$P leaf.py "${LEAF:?真叶子照片在哪儿：gltf-sample-assets/Models}"          # 真叶子、羽毛（照片来源见 docs/licenses.md），放在打包后头
$P rime.py                                                      # 整屏的霜花（要有 gcc）
