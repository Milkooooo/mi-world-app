// 八十八星座的连线图：按真实星空的位置投影到一个方块里（东在左，跟抬头看天一样）。
// 数据整理自 d3-celestial 0.7.35（BSD-3-Clause，© 2015 Olaf Frohn，许可全文见 docs/licenses.md）。
// 每行：缩写、中文名（可以有几个）: 每颗星三个字（横、竖、亮度） 之后是一段段连线（星的序号）
const RAW = [
  "Ari 白羊 牡羊: 0b3Lv5-I4_Q3 0123",
  "Tau 金牛: 0h4ts7wu3Au3zq3wn3736JA3-F3IN3_H3WY2 0123456 3789 8ab",
  "Gem 双子: _u4Vv4Gn4n828260d66h3hx3sC3LO5GZ3iO3 0123456789a 7b",
  "Cnc 巨蟹: fS2qy3ro2p03M_3 0123 14",
  "Leo 狮子: RL6RA3Ku5js50D5iD4Mm3Xg3_l4 0123450 2678",
  "Vir 处女 室女: _m3Zt3Pw3Hx4yD2sL7bE31D3Ag4Dr3pw3gt20t3 01234567 893 4abc",
  "Lib 天秤 天平: CN4Nl4t04fh3fW3e_3 012345 13",
  "Sco 天蝎: -i4-85X05Mf4Hh7Dm4vC5uM4tY3k-47_51U43R57L6 012 13456789abcd",
  "Cen 半人马: _L3RA5My3Iv5rD5ms5nj3ni3g958l50n4x84fS6nQ7PD3VT1 0123456789a 7b c4d 2ef",
  "Sgr 射手 人马: PL4NF6Pv4Ml4Uc3n_3mS3vv4Do49W25I25o2ek2kj1pk1zn5Wx4tq4ud3sb4n71l43l02yb3zf1 01234 56783 9abcdef82g17hfijklm inof",
  "Cap 摩羯 山羊 魔羯: _b2Yh4Sq2GL2CQ2fD30m45n3hn2to2 01234567890",
  "Aqr 水瓶 宝瓶: _w3Zv2Lp4yh4sj3qh3nh3hs38v2cM3yB2us2rf27L30I1 0123456789 2a 3b 5c d8e",
  "Psc 双鱼: ij2jb2hf2jo2cw36E20N33N28K2cJ1hH1lH2qH2HI3OK2SI2VK1WN3TQ1NP2MN1_M2 01203456789abcdefghijke hl",
  "Peg 天马 飞马: O82Ce4uh55d50B4tD5AJ2CL3QT3_M5zn3Ap3Qm3Yk2 0123456789 52abcd",
  "Cyg 白鸟 天鹅: 4U4jM5wy5Mm4R53V03ol6IK3X_4 012345 6278",
  "Dra 天龙: 9Q36Z5eZ4eU12r4cp2lC4uJ4AO3IL4Tu3Wb3_23dn30k3 01230456789abc 5d 4e",
  "And 仙女: 0h5hx5tG4GJ5lU2pT2tJ2uB2Oh2_h3Ng2Nb3ns3qn2kb2b73Lc1 0123 4562789 8ab 1cdef ag",
  "Phe 凤凰: P35jm40730x3iY3_k3 01234150",
  "Lyr 天琴: Ci2D02Q78kp2b_4sV3 01203450",
  "Cet 白鲸 鲸鱼: 7k3ag1dc27921b20j59p2hu1rF3uO3RS5_D3IF3CC3 01234506789abcd8",
  "Crv 乌鸦: S_3QL4G85g049R4 012341",
  "Per 英仙: b-35_43Q35F4cz3em4hl2mh6t74y03y83sh3tt3uE5sH2wJ4zH2yD04e20j22l3Dh2_83 0123456789abcdefghd ijk5 blm",
  "CVn 猎犬: 0S0_92 01",
  "Lac 蜥蜴: y02s83uk2Ap2tE2ly2xc2GS2F_2 012345260 478",
  "Cha 变色龙 蝘蜓: _v3pr2mA10z22s1 012341",
  "Mon 独角兽 麒麟: gR30D2wx2TL3_K3Jq2Wm2Rg2Na2 01234 25678",
  "Lup 豺狼 天狼: f03n22A93Ao4Ox4WN5E_3BM2zB3rp4ah35c2 0123456789ab 39",
  "UMa 大熊: mi4Ad6Al5pn5fg69f50j6pv3uQ3uT3xB4JF4KD3O93Y83Mg3Nm2Sp4_r4-s3 01230456 3789 7ab ac 1def2 2ghi jh",
  "UMi 小熊: tH2mO1z_4FS5ms2od2s05 01230456",
  "Cas 仙后: 0c3ew4wu5IP5_z5 01234",
  "Cep 仙王: RG2NL3CL5uW2h_2jY3cW3az3b04wo4 01234567892 97",
  "Her 武仙: QR3LN4Gt4Ef3H82L03P22W62yv3sj4ch3pi2rG4eA39x35x3r_4 01234567 28 39 ab98cdef g1",
  "Ori 猎户: db2k02f02ad2fm2jr7yt6Ol2MD2OB3Qv3Rs4Qo2Ne3Ja2Ga2EY8zM3vH5tm3qL6m_5sJ6 01234567 89abc7def ghi6j5kl kmi",
  "CMa 大犬: Ul5Bg9nF4jO6oT3qW6T_47Y5sh2mc2u02 0123456 73 189a8",
  "CMi 小犬: 1_7-04 01",
  "Aur 御夫: in5Al8Fw4LP4w_6gF4l03Hq4Hw3 01234506178",
  "Boo 牧夫: MU2JT4AS8uA3um4lj3fu3pF5q_3za2z02w03 0123456728 49ab9",
  "Hya 长蛇 水蛇: Ze3Zf2-h2_h2_f2Yf4Uh3Qk3Sp5Ot2Lr3Iu3Eu4yF3vH2gC48I40N2 01234056789abcdefgh",
  "Oph 蛇夫: cy4gf3ic4l05z54Jg3Po4Nq4Gy5uG5IH2JK2KM2KR2qU4p_2 0123456789 48abcd 29ef",
  "Ser 巨蛇: Xf3Y92Wb2Uf3_l3Yq4Ws3PD4yS5pS3iK4hI2bC40s2 012304567 89abcd",
  "Del 海豚: R_3Dk3w33a01ke2 012341",
  "Cru 南十字: as6Ri4B_7v06 01 23",
  "Aql 天鹰: pb4mh7ip34N4kH3HA3X04X_3 0123456157",
  "Crt 巨爵: l12z62Fo3_F2N-2BH1zC3dF20A1 012345678 26",
  "Lep 天兔: 0k2ag3kj3zw5Up4_Q4EJ4nQ3gJ3Ub2Nc2 012345678 94a",
  "Car 船底: _k4Vy9lK6dL47E48A4az3lv5vw5Cp3Cg6sp52D22D10B20z33x3 0123456789ab7 4cdefg5",
  "CrB 北冕: R92_s3ON5zQ3mS26L20l1 0123456",
  "Sge 天箭: _C2Cv30h3YK2 012 31",
  "Pav 孔雀: ba5cB3mz3Jn2Tn2Vv2_A3HN3rR30E2 01234567819",
  "Gru 天鹤: 8_2fU3iC5qp2GC6ro3Bf2J82T04 012342 5678",
  "Tuc 杜鹃: _t4yg30D27J2gL2SK2 0123450",
  "Vol 飞鱼: 0m3mh3xw2-u3_K3 0123420",
  "Mus 苍蝇: _83yh3hr49i40P3mT3 0123452",
  "Cir 圆规: g03T_4862 012",
  "Pyx 罗盘: T_5kC3gr3803 0123",
  "Hor 时钟: 503Um1Ws1Uy1JO1L_1 012345",
  "For 天炉: 0p3mC2_q2 012",
  "Pic 绘架 画架: 9_4Ot2S03 012",
  "Dor 剑鱼: -02Le4cM38_21Q2qo2 01234251",
  "Ara 天坛: mC4i_3NS3HA4Hj3e04lx4 0123456",
  "TrA 南三角: 0T5C84_P4 0120",
  "Tri 三角: -_3k041d3 0120",
  "Cam 鹿豹: p_2oK3sw2Fi2Iw2RI2ak2c02 012345 267",
  "Lyn 天猫: _22R72Mt2rI2cK32U30Z4 0123456",
  "LMi 小狮: Bw2mC20z3lq2_p2 012304",
  "Vul 狐狸: _K2Nw2nz2fh20h2 01234",
  "Sct 盾牌: Am3h02ps2K_2 01230",
  "Com 后发: 4_2332Y02 012",
  "Equ 小马: n_3r22E02 012",
  "Sex 六分仪: B62_V11l1071 0123",
  "Ant 唧筒: _E2lk20H2 012",
  "Col 天鸽: 043Dh4R74_g3uX3 0123 14",
  "Eri 波江: 934f03i03p43tb4w92x73A63K63Nc2Nh2Im2Dk3Ak2wm2lv3oy3qy3wA2zE2DH2HF4LF2NO2OT3RU3S_7 0123456789abcdefghijklmnopq",
  "PsA 南鱼: fi20u62G25H2nE2HH2_J2ZA1 0123456750",
  "Mic 显微镜: M91L_1fK2g02z02 012340",
  "Tel 望远镜: -026031_2 012",
  "Nor 矩尺: P026v2n_3VQ2 01230",
  "Aps 天燕: _H3ew20k27z3 0123",
  "Ind 印第安: _34Ur2KY30J2sy2 012340",
  "Scl 玉夫: 0o2Jh2_v2RK2 0123",
  "Cae 雕具: R_1GG2Ea1a02 0123",
  "Ret 网罟: fA4b02An2Q_3 01230",
  "Men 山案: 0L1x_1_K1Y01 0123",
  "Oct 南极: U_27m2f03 0120",
  "Pup 船尾: ST4BB4se2qa3k53f02944dI5c_6k82nf3 012345678 49a2",
  "Vel 船帆: KN5xN5lM30D4aj3ue3El5_z6 01234567",
  "CrA 南冕: k216221a20n23y2dM2zZ0_Q2 01234567",
  "Hyi 小水蛇: S_49P4np2uq2Dn2D04 012345",
];
const A = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
export type Sky = { id: string; names: string[]; /** x、y 在 -1…1，m 越大越亮（0…9） */ stars: { x: number; y: number; m: number }[]; lines: number[][] };
const all = new Map<string, Sky>();
const NAMES = RAW.map((r) => { const [id, ...names] = r.slice(0, r.indexOf(':')).split(' '); return { id, names, raw: r.slice(r.indexOf(':') + 2) }; });

export function skyOf(id: string): Sky | null {
  const old = all.get(id);
  if (old) return old;
  const x = NAMES.find((n) => n.id === id);
  if (!x) return null;
  const [s, ...lines] = x.raw.split(' '), at = (c: string) => A.indexOf(c), stars = [];
  for (let i = 0; i < s.length; i += 3) stars.push({ x: (at(s[i]) / 63) * 2 - 1, y: (at(s[i + 1]) / 63) * 2 - 1, m: Number(s[i + 2]) });
  const sky = { id, names: x.names, stars, lines: lines.map((l) => [...l].map(at)) };
  all.set(id, sky);
  return sky;
}
/** 名字 → 缩写；长的排前面，「半人马」不会被认成「人马」 */
export const SKY_NAMES: [string, string][] = NAMES.flatMap((n) => n.names.map((v) => [v, n.id] as [string, string])).sort((a, b) => b[0].length - a[0].length);
