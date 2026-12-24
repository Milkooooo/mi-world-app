# 第三方许可

界面包里直接带着的、不是按 npm 包引入的第三方内容，许可全文放在这里（App 里的「设置 → 用到的开源作品」也能看到）。

## d3-celestial 0.7.35 的星座数据

- 用在哪儿：`ui/src/fx/stars.ts`，四十多个星座的亮星位置和连线，挑出来以后换算成了小图坐标。
- 来源：<https://github.com/ofrohn/d3-celestial>，BSD-3-Clause。

```text
Copyright (c) 2015, Olaf Frohn
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## Poly Haven 环境光

`ui/src/fx/art/studio.webp`、`shop.webp`（兵器照的那间屋子）、`sky.webp` 由 Poly Haven 的 `studio_small_03`、`blouberg_sunrise_2` 压缩而来。

CC0 1.0（公有领域贡献，可以随便用，不要求署名）。来源：https://polyhaven.com

## 真叶子的照片

`ui/src/fx/art/leaf.webp` 里的叶子和花瓣，取自 Khronos 的 glTF 示例模型库（https://github.com/KhronosGroup/glTF-Sample-Assets）里两件模型的贴图：

- **ScatterPlant**：© 2024 Darmstadt Graphics Group GmbH，作者 Eric Chadwick，**CC BY 4.0**（https://creativecommons.org/licenses/by/4.0/legalcode）；底子是 Rico Cilliers 的作品，CC0 1.0。
  改动：抠出单片叶子，去掉原来的颜色只留明暗和叶脉，掰成几种不同的叶形，再算出高低起伏（`tools/bake/leaf.py`）。
- **GlassVaseFlowers** 里的 `shrub_sorrel_01`：Rico Cilliers（Poly Haven），CC0 1.0。

羽毛不是照片，是同一个脚本一根根羽枝算出来的。
