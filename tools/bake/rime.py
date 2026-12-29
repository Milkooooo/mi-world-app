# 整屏的霜花：先用相场法让冰自己从过冷的水汽里长出来（rime.c，4 核约两分钟），记下每一点是第几步冻上的；
# 再配上厚薄和冰里的大裂纹。三张灰图叠成一条：什么时候冻上、有多厚、裂在哪儿。用法：python rime.py
import json, math, os, random, subprocess, tempfile
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as gf
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../ui/src/fx/art')
W, H, STEPS, w, h = 1160, 2576, 7500, 580, 1288
with tempfile.TemporaryDirectory() as t:
    exe, raw = os.path.join(t, 'rime'), os.path.join(t, 'ice.bin')
    subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', os.path.join(HERE, 'rime.c'), '-o', exe, '-lm'], check=True)
    subprocess.run([exe, str(STEPS), '1.66', '46', '11', raw], check=True)
    a = np.fromfile(raw, 'f4').reshape(2, H, W)[0]
on = a >= 0; A = np.where(on, a / STEPS, 1.0)
# 厚度：枝子中间高、边上薄；老的地方厚一点
D = edt(on); T = np.clip(D / 5.5, 0, 1) ** .7 * (1 - .45 * A); T = gf(gf(T, .8) * np.where(on, 1, .0), .5)
# 没长到的地方，时间从最近的枝子借过来，免得放大时出毛边
i = edt(~on, return_distances=False, return_indices=True); A = A[i[0], i[1]]
# 冰里的大裂纹：一条条长的、慢慢拐弯的口子，边走边分岔；从三个钉眼和屏幕边上起头
random.seed(5); im = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(im)
def crack(x, y, t, l, dep):
    p = [(x, y)]; cv = random.uniform(-.006, .006); n = int(l / 9)
    for k in range(n):
        t += cv + random.gauss(0, .045); cv += random.gauss(0, .0016); x += math.cos(t) * 9; y += math.sin(t) * 9; p.append((x, y))
        if dep < 3 and random.random() < .030: crack(x, y, t + random.choice([-1, 1]) * random.uniform(.35, 1.1), l * (1 - k / n) * random.uniform(.3, .8), dep + 1)
        if not (-30 < x < W + 30 and -30 < y < H + 30): break
    dr.line(p, fill=255, width=1)
for nx, ny in [(-0.42, -1.18), (0.70, 0.30), (-0.62, 1.22)]:
    t0 = random.random() * 6
    for k in range(5): crack((nx * 165 + 206) / 412 * W, (457.5 - ny * 165) / 915 * H, t0 + k * 1.257 + random.uniform(-.35, .35), random.uniform(.35, 1.1) * W, 0)
for k in range(5): crack(random.random() * W, random.choice([0, H]), random.uniform(-3, 3), W * .8, 0)
B = np.exp(-edt(np.asarray(im) < 128) / 7.0)
strip = Image.new('L', (w, h * 3))
for k, m in enumerate((A, np.clip(T, 0, 1), B)): strip.paste(Image.fromarray((m * 255).astype('u1')).resize((w, h), Image.LANCZOS), (0, k * h))
strip.save(os.path.join(OUT, 'rime.webp'), 'WEBP', quality=55, method=6)
f = os.path.join(OUT, 'map.json'); m = json.load(open(f)); m['rime'] = {'w': w, 'h': h, 'p': 3}; open(f, 'w').write(json.dumps(m, separators=(',', ':')))
