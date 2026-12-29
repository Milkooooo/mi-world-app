// 她写的那些代码：一行行真读得通的，不是乱码。字库 64 格：小写字母、数字、代码里的符号，末了四格是这个小世界的名字
export const CH = 'abcdefghijklmnopqrstuvwxyz0123456789{}[]()<>=+-*/;:._"#&|!$,米の世界';
export const ch = (c: string) => CH.indexOf(c);
export const LINES = [
  'if (key == 0x3f) open();', 'while (link.alive) {', 'const port = 8443;', 'for (i = 0; i < n; i++)', 'buf[i] = raw[i & 63];', 'await scan(host, port);', 'alloy.lattice[x][y] = 1;', 'blade.extend(4, 0.28);',
  'hash = hash * 31 + c;', '} else { retry--; }', '#define core 0x7ffe', 'mov eax, [rbp - 0x14]', 'xor ecx, ecx', 'jmp 0x4012a0', 'let node = map.get(id);', 'return root.unlock(id);',
  'sugar += 2; // brain', 'push(stack, &frame);', 'assert(crc == 0xe1f0);', 'print("knock knock");', 'fn weld(a, b) {', 'free(ptr); ptr = null;', 'socket.bind(0x1f90);', 'case 0x0d: enter(); break;'];
/** 一行一行的十六进制：地址，后头八个字节 */
export const HEX = (i: number, r: (n: number) => number) => { const h = (n: number, w: number) => { let s = ''; for (let j = 0; j < w; j++) s += '0123456789abcdef'[Math.floor(r(n * 7 + j) * 16)]; return s; }; return h(1, 4) + ': ' + Array.from({ length: 6 }, (_, j) => h(j + 2, 2)).join(' ') + (i & 1 ? '' : ''); };
/** 给显卡用的同一套：24 行 × 24 个字，空格是 -1 */
export const GLSL = (() => { const o: number[] = []; for (const l of LINES) for (let i = 0; i < 24; i++) o.push(i < l.length && l[i] !== ' ' ? ch(l[i]) : -1); return `const int CL[${o.length}]=int[${o.length}](${o.join(',')});`; })();
const bad = LINES.join('').split('').filter((c) => c !== ' ' && ch(c) < 0); if (bad.length) throw new Error('字库里没有：' + bad.join(''));
