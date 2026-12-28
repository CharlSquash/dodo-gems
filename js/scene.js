/* Mauritius as flat-colour travel posters (Le Morne, Chamarel), painted once per time of day. Everything is in a 1920x1080 space. */
var Scene = (function () {
  'use strict';
  var HORIZON = 800, CX = 430, WIDE = { x: 0, y: 0, w: 1920, h: 1080 }; // the sun's path and the sky rings share this centre
  // sky runs top to horizon; rock is light, mid, shade; sea runs horizon to shore
  var TIMES = [
    { name: 'dawn', sky: ['#33406f', '#6b5287', '#b8678a', '#ee9184', '#ffc48f', '#ffe3b0'], far: '#8d6690', rock: ['#d98a86', '#9a5c7d', '#5d4070'], green: ['#4f6a6d', '#3a5163', '#2a3b55'], sand: '#f0c9a4', sea: ['#e8a596', '#a57f9e', '#5e6f9c', '#3d5588', '#2c4073'], foam: '#ffe6cf', near: ['#231f45', '#33295a', '#d2506a'], glint: '#ffd9b8' },
    { name: 'morning', sky: ['#1b6f8e', '#3795a6', '#6bb8b6', '#a5d3c1', '#d9e6c4', '#fbf0cd'], far: '#7fb0ad', rock: ['#d9a878', '#a8765d', '#6d5257'], green: ['#6fa35a', '#3f8156', '#24604f'], sand: '#f7e2b4', sea: ['#a9dcc6', '#5fc4ba', '#2fa5ab', '#1c8199', '#14607f'], foam: '#fffbe8', near: ['#0d3b45', '#14535a', '#e4523b'], glint: '#f3ffe9' },
    { name: 'noon', sky: ['#0d5c8f', '#1b7dac', '#3c9fc2', '#6dbfd0', '#a6dadb', '#d8f0e0'], far: '#5fa3b5', rock: ['#e3b57c', '#b0805b', '#715654'], green: ['#7db653', '#3f9150', '#1f6b4d'], sand: '#fdeebb', sea: ['#8fe3cf', '#3ccfc0', '#13b0b4', '#0c87a3', '#0a5f88'], foam: '#ffffff', near: ['#083a4a', '#0e5558', '#e8442f'], glint: '#f2fffb' },
    { name: 'sunset', sky: ['#3a2450', '#7a2f57', '#bf4350', '#ea6b43', '#fb9b45', '#ffcf6b'], far: '#93405a', rock: ['#e07a48', '#8f3e4e', '#4d2747'], green: ['#6b5340', '#4a3a48', '#2f2741'], sand: '#f3b071', sea: ['#fbab58', '#dd6a53', '#a14562', '#653464', '#3c2858'], foam: '#ffdf9e', near: ['#1d1233', '#2f1a44', '#c22f3d'], glint: '#ffe08a' },
    { name: 'night', sky: ['#0a1030', '#101a45', '#18285c', '#223a73', '#2f5088', '#47709c'], far: '#1d3260', rock: ['#4b6596', '#2c4072', '#17244e'], green: ['#1e3f5c', '#152d4b', '#0e1f3a'], sand: '#7f96b4', sea: ['#5480a6', '#2f5a8a', '#1f4274', '#16305d', '#0e2147'], foam: '#cfe2ef', near: ['#060a20', '#0c1431', '#5b2348'], glint: '#ffd58a' }
  ];
  function seeded(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function poly(g, col, pts) { g.fillStyle = col; g.beginPath(); for (var i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); }
  // smooth hill line through points, closed at the bottom
  function hill(g, col, pts, base) {
    g.fillStyle = col; g.beginPath(); g.moveTo(pts[0], base); g.lineTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length - 2; i += 2) g.quadraticCurveTo(pts[i], pts[i + 1], (pts[i] + pts[i + 2]) / 2, (pts[i + 1] + pts[i + 3]) / 2);
    g.lineTo(pts[pts.length - 2], pts[pts.length - 1]); g.lineTo(pts[pts.length - 2], base); g.closePath(); g.fill();
  }
  function frond(g, x, y, ang, len, col, droop) {
    g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0);
    var n = 13, i, t, px, py;
    for (i = 1; i <= n; i++) { t = i / n; px = t * len; py = droop * t * t * len; var w = Math.sin(Math.PI * Math.min(1, t * .9 + .1)) * len * .2; g.lineTo(px - len * .035, py - 3); g.lineTo(px + len * .05, py - w + droop * 30); }
    g.lineTo(len, droop * len);
    for (i = n; i >= 1; i--) { t = i / n; px = t * len; py = droop * t * t * len; w = Math.sin(Math.PI * Math.min(1, t * .9 + .1)) * len * .23; g.lineTo(px + len * .03, py + w); g.lineTo(px - len * .035, py + 3); }
    g.closePath(); g.fill(); g.restore();
  }
  function palm(g, x, y, h, lean, col, col2, size) {
    var tx = x + lean, ty = y - h, i;
    g.strokeStyle = col; g.lineCap = 'round';
    for (i = 0; i < 14; i++) { var a = i / 14, b = (i + 1) / 14; g.lineWidth = (1 - a) * size * .085 + size * .045; g.beginPath(); g.moveTo(x + lean * a * a, y - h * a); g.lineTo(x + lean * b * b, y - h * b); g.stroke(); }
    var A = [-2.75, -2.2, -1.6, -1.0, -.45, .05, 3.05, .45, 2.65];
    for (i = 0; i < A.length; i++) { var left = Math.cos(A[i]) < 0; g.save(); g.translate(tx, ty); if (left) g.scale(-1, 1); frond(g, 0, 0, left ? Math.PI - A[i] : A[i], size * (.9 + (i % 3) * .1), i % 2 ? col : col2, .28); g.restore(); }
  }
  function leMorne(g, T, rnd, tall) {
    var i, x, y;
    // Le Morne Brabant: sheer block, sloping crown
    var rk = T.rock;
    poly(g, rk[1], [118, 800, 176, 716, 214, 690, 236, 610, 262, 588, 284, 540, 330, 512, 372, 506, 404, 528, 452, 530, 498, 552, 540, 556, 566, 590, 584, 640, 628, 684, 676, 724, 742, 800]);
    poly(g, rk[0], [236, 610, 262, 588, 284, 540, 330, 512, 372, 506, 360, 560, 372, 622, 340, 690, 300, 704, 262, 694, 214, 690]);
    poly(g, rk[0], [404, 528, 452, 530, 440, 588, 452, 650, 424, 700, 396, 690, 408, 610]);
    poly(g, rk[0], [498, 552, 540, 556, 530, 612, 540, 668, 512, 700, 494, 640]);
    poly(g, rk[2], [372, 506, 404, 528, 408, 610, 396, 690, 366, 706, 372, 622, 360, 560]);
    poly(g, rk[2], [452, 530, 498, 552, 494, 640, 512, 700, 470, 712, 452, 650, 440, 588]);
    poly(g, rk[2], [540, 556, 566, 590, 584, 640, 628, 684, 676, 724, 600, 730, 556, 708, 540, 668, 530, 612]);
    poly(g, rk[1], [284, 540, 300, 580, 292, 640, 304, 700, 276, 696, 270, 630]);
    poly(g, rk[2], [330, 512, 338, 556, 328, 606, 336, 660, 322, 690, 314, 620, 320, 560]);
    // wooded skirt
    hill(g, T.green[0], [60, 800, 130, 760, 200, 706, 280, 716, 360, 700, 450, 724, 540, 706, 640, 734, 720, 760, 820, 800], HORIZON + 4);
    hill(g, T.green[1], [20, 800, 110, 776, 190, 744, 300, 756, 400, 738, 520, 762, 620, 746, 740, 776, 880, 800], HORIZON + 6);
    for (i = 0; i < 60; i++) { x = 60 + i * 13.4 + rnd() * 8; y = 800 - Math.sin((x - 20) / 860 * Math.PI) * 26; g.fillStyle = T.green[i % 3 ? 2 : 1]; g.beginPath(); g.arc(x, y, 9 + rnd() * 13, Math.PI, 0); g.fill(); }
    // lagoon in cut-paper bands
    g.fillStyle = T.sea[0]; g.fillRect(0, HORIZON, 1920, 280);
    poly(g, T.sand, [-10, 800, 900, 800, 1010, 805, 820, 815, 560, 822, 260, 820, 80, 828, -10, 832]);
    var tops = [822, 856, 902, 962];
    for (i = 0; i < 4; i++) {
      g.fillStyle = T.sea[i + 1]; g.beginPath(); g.moveTo(-10, 1090); g.lineTo(-10, tops[i] + 14);
      for (x = 0; x <= 1920; x += 160) g.quadraticCurveTo(x + 40, tops[i] + (((x / 160) + i) % 2 ? 26 : -8), x + 160, tops[i] + 10 + 8 * Math.sin(x * .01 + i * 2));
      g.lineTo(1930, 1090); g.closePath(); g.fill();
    }
    g.fillStyle = T.foam; for (i = 0; i < 26; i++) { x = 690 + i * 50 + rnd() * 20; g.fillRect(x, 846 + rnd() * 4, 24 + rnd() * 34, 4 / tall); }
    // light on the water under the arc
    g.fillStyle = T.glint; for (i = 0; i < 46; i++) { y = 836 + Math.pow(rnd(), 1.4) * 170; var w = 20 + rnd() * 80; g.globalAlpha = .28 + rnd() * .5; g.fillRect(CX + (rnd() - .5) * (190 + (y - 800) * 2.2) - w / 2, y, w, (4 + (y - 800) * .014) / tall); }
    g.globalAlpha = 1;
  }
  function blend(a, b, t) { var o = '#', i, p, q; for (i = 1; i < 7; i += 2) { p = parseInt(a.substr(i, 2), 16); q = parseInt(b.substr(i, 2), 16); o += ('0' + Math.round(p + (q - p) * t).toString(16)).slice(-2); } return o; }
  // Chamarel: the waterfall dropping off its green plateau, and the seven coloured earths rolling up to the viewer
  function chamarel(g, T, rnd) {
    var i, x, y, w, G = T.green, rk = T.rock, night = T.name === 'night';
    hill(g, blend(T.far, G[0], .45), [-10, 640, 90, 600, 200, 560, 300, 590, 420, 540, 560, 580, 700, 560, 820, 640, 980, 690, 1160, 660, 1340, 720, 1560, 690, 1760, 730, 1930, 710], HORIZON);
    // cliff
    poly(g, rk[1], [150, 800, 168, 640, 230, 616, 330, 608, 430, 614, 540, 606, 640, 622, 700, 650, 726, 800]);
    poly(g, rk[2], [330, 608, 372, 612, 366, 690, 384, 800, 300, 800, 316, 700]); poly(g, rk[2], [500, 610, 560, 607, 548, 700, 572, 800, 488, 800, 496, 690]);
    poly(g, rk[0], [196, 628, 262, 612, 250, 700, 268, 800, 206, 800, 212, 710]); poly(g, rk[0], [600, 616, 650, 626, 640, 720, 660, 800, 604, 800, 612, 700]);
    // the fall, brightest down the middle
    g.globalAlpha = .55; poly(g, T.sea[0], [396, 612, 474, 612, 482, 800, 384, 800]); g.globalAlpha = 1;
    poly(g, T.foam, [408, 610, 462, 610, 470, 800, 398, 800]);
    g.fillStyle = blend(T.foam, T.sea[1], .45); for (i = 0; i < 9; i++) { y = 622 + rnd() * 120; g.fillRect(406 + i * 6.4, y, 3, 30 + rnd() * 60); }
    // forest on the plateau and down both sides
    for (i = 0; i < 74; i++) { x = 120 + i * 8.4; if (x > 388 && x < 482) continue; y = 634 - Math.sin((x - 120) / 620 * Math.PI) * 22; g.fillStyle = G[i % 3]; g.beginPath(); g.arc(x, y, 13 + rnd() * 15, 0, 7); g.fill(); }
    hill(g, G[1], [-10, 660, 60, 640, 140, 650, 220, 712, 290, 752, 350, 800], HORIZON + 6); hill(g, G[1], [510, 800, 580, 750, 660, 700, 760, 660, 900, 700, 1050, 740, 1300, 764, 1930, 750], HORIZON + 6);
    for (i = 0; i < 90; i++) { x = i < 34 ? i * 10 : 540 + (i - 34) * 25; y = 806 - (i < 34 ? Math.max(0, 1 - x / 340) * 70 : Math.max(0, Math.sin((x - 540) / 700 * Math.PI)) * 50); g.fillStyle = G[i % 3 ? 2 : 1]; g.beginPath(); g.arc(x, y, 16 + rnd() * 20, Math.PI, 0); g.fill(); }
    // mist where it lands
    g.fillStyle = T.foam; g.globalAlpha = .5; for (i = 0; i < 9; i++) { g.beginPath(); g.arc(372 + i * 15, 800 - rnd() * 8, 13 + rnd() * 12, Math.PI, 0); g.fill(); } g.globalAlpha = 1;
    // seven earths
    var E = ['#e8b05c', '#cf7440', '#b24a3a', '#8c3f55', '#6d4a7c', '#4f5f94', '#7a3a34'], wash = { dawn: .22, morning: .04, noon: 0, sunset: .16, night: .66 }[T.name], c;
    g.fillStyle = blend(E[0], T.sea[2], wash); g.fillRect(0, HORIZON, 1920, 290);
    for (i = 1; i < 7; i++) {
      c = blend(E[i], T.sea[3], wash); w = 800 + i * 34 + i * i * 1.6;
      g.fillStyle = c; g.beginPath(); g.moveTo(-10, 1090);
      for (x = -10; x <= 1940; x += 30) g.lineTo(x, w + Math.sin(x * .0062 + i * 1.25) * (12 + i * 3) + Math.sin(x * .017 + i * 2.1) * 5);
      g.lineTo(1940, 1090); g.closePath(); g.fill();
      // rain-worn ridges
      g.strokeStyle = blend(c, night ? '#0a1030' : '#3a1a2c', .28); g.lineWidth = 3; g.lineCap = 'round';
      for (x = 20 + i * 17; x < 1920; x += 74 + rnd() * 50) { y = w + Math.sin(x * .0062 + i * 1.25) * (12 + i * 3) + 12; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y + 14, x - 6, y + 22 + i * 2); g.stroke(); }
    }
  }
  // view is the part of the scene to show; an upright phone sees a narrow strip that carries on below 1080.
  function paint(canvas, idx, place, view) {
    var v = view || WIDE, T = TIMES[idx], g = canvas.getContext('2d'), k = canvas.width / v.w, deep = v.y + v.h - 1080, rnd = seeded(77), i, x, y;
    g.setTransform(k, 0, 0, k, -v.x * k, -v.y * k);
    // sky: printed rings spreading from where the sun rises and sets
    g.fillStyle = T.sky[0]; g.fillRect(0, Math.min(0, v.y), 1920, HORIZON - Math.min(0, v.y));
    var R = [1500, 1130, 830, 600, 400];
    for (i = 0; i < 5; i++) { g.fillStyle = T.sky[i + 1]; g.beginPath(); g.arc(CX, HORIZON, R[i], Math.PI, 0); g.fill(); }
    if (T.name === 'night') for (i = 0; i < 150; i++) {
      x = rnd() * 1920; y = rnd() * 640; var s = rnd() < .1 ? 3.4 : 1.4 + rnd();
      g.fillStyle = i % 6 ? '#dbe8ff' : '#ffe2a8'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
    }
    // distant ranges
    hill(g, T.far, [-10, 742, 60, 720, 130, 752, 230, 735, 330, 770, 700, 772, 860, 735, 960, 690, 1040, 712, 1130, 655, 1210, 700, 1330, 668, 1450, 720, 1600, 690, 1740, 735, 1930, 715], HORIZON);
    var land = place ? chamarel : leMorne; land(g, T, rnd, 1);
    // more height below: stretch the water or the earths down to the bottom, and move the foreground with it
    if (deep > 0) {
      g.save(); g.beginPath(); g.rect(0, HORIZON, 1920, 280 + deep); g.clip(); g.translate(0, HORIZON); g.scale(1, (280 + deep) / 280); g.translate(0, -HORIZON); land(g, T, seeded(77), (280 + deep) / 280); g.restore();
      g.translate(0, deep);
    }
    // foreground: palms and a flamboyant branch
    var nr = T.near;
    hill(g, nr[1], [-10, 960, 120, 936, 260, 985, 420, 1004, 560, 1040, 760, 1050, 900, 1078, 1010, 1090], 1090);
    palm(g, 40, 1080, 420, -22, nr[0], nr[1], 190); palm(g, 1888, 1090, 560, 14, nr[0], nr[1], 230);
    hill(g, nr[0], [-10, 1004, 160, 976, 330, 1026, 520, 1044, 700, 1072, 820, 1090], 1090);
    hill(g, nr[0], [1240, 1090, 1420, 1050, 1600, 1062, 1760, 1010, 1930, 1000], 1090);
    for (i = 0; i < 70; i++) { x = 1620 + rnd() * 320; y = 1066 - (x - 1620) * .22 + rnd() * 60 - 26; g.fillStyle = i % 4 ? nr[2] : nr[1]; g.beginPath(); g.arc(x, y, 7 + rnd() * 11, 0, 7); g.fill(); }
    if (deep > 0) g.translate(0, -deep);
    // paper grain, so flat areas feel printed
    for (i = 0; i < 5200; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.045)' : 'rgba(10,0,30,.05)'; g.fillRect(v.x + rnd() * v.w, v.y + rnd() * v.h, 2 + rnd() * 2, 2); }
  }
  function boat(canvas) {
    var g = canvas.getContext('2d'); g.scale(canvas.width / 200, canvas.width / 200);
    poly(g, '#fff3d6', [96, 12, 98, 104, 28, 104]); poly(g, '#e2543c', [104, 26, 104, 104, 158, 104]); poly(g, '#f4c14d', [104, 60, 104, 78, 134, 78, 126, 60]);
    g.fillStyle = '#2a1b3a'; g.fillRect(98, 6, 6, 110); poly(g, '#2a1b3a', [14, 112, 186, 108, 160, 134, 44, 134]); poly(g, '#e9e0c8', [22, 116, 178, 113, 175, 118, 27, 121]);
  }
  // Drawn facing right on a 260x260 square
  function dodo(canvas) {
    var g = canvas.getContext('2d'), k = canvas.width / 260, i; g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = g.lineJoin = 'round';
    function blob(col, x, y, rx, ry, rot) { g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(rx, ry); g.fillStyle = col; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); }
    var ink = '#2a1b3a', body = '#6f83a8', dark = '#4d5f88', pale = '#fff3d6', gold = '#f4b23f';
    g.strokeStyle = gold; g.lineWidth = 11; g.beginPath(); g.moveTo(104, 200); g.lineTo(104, 244); g.lineTo(126, 246); g.moveTo(104, 244); g.lineTo(88, 248); g.moveTo(144, 200); g.lineTo(144, 244); g.lineTo(166, 246); g.moveTo(144, 244); g.lineTo(128, 248); g.stroke();
    blob(pale, 34, 118, 20, 13, .7); blob(pale, 28, 138, 21, 13, .2); blob(pale, 38, 100, 17, 12, 1.2);
    blob(body, 112, 160, 80, 58, -.12); blob(body, 164, 112, 34, 56, .3); blob(pale, 150, 176, 42, 34, -.35);
    blob(dark, 92, 152, 42, 25, .25); blob(dark, 66, 164, 22, 12, .6);
    blob(body, 178, 66, 38, 35);
    g.fillStyle = gold; g.beginPath(); g.moveTo(196, 44); g.quadraticCurveTo(240, 40, 250, 72); g.quadraticCurveTo(254, 96, 236, 102); g.quadraticCurveTo(238, 86, 222, 84); g.lineTo(194, 86); g.quadraticCurveTo(208, 64, 196, 44); g.closePath(); g.fill();
    g.fillStyle = '#e2543c'; g.beginPath(); g.moveTo(250, 72); g.quadraticCurveTo(254, 96, 236, 102); g.quadraticCurveTo(238, 86, 228, 84); g.quadraticCurveTo(240, 80, 250, 72); g.closePath(); g.fill();
    blob(pale, 188, 58, 12, 12); blob(ink, 191, 58, 6.5, 7); blob('#fff', 193, 55, 2.2, 2.2);
    g.strokeStyle = dark; g.lineWidth = 6; g.beginPath(); g.moveTo(164, 34); g.quadraticCurveTo(158, 18, 146, 18); g.moveTo(172, 32); g.quadraticCurveTo(172, 14, 162, 8); g.stroke();
  }
  function cloud(canvas) {
    var g = canvas.getContext('2d'); g.fillStyle = '#fff6e2'; g.beginPath(); g.moveTo(10, 90);
    g.arc(70, 72, 34, Math.PI * .8, Math.PI * 1.6); g.arc(140, 50, 46, Math.PI * 1.05, Math.PI * 1.8); g.arc(220, 66, 36, Math.PI * 1.3, Math.PI * .1); g.lineTo(300, 90); g.closePath(); g.fill();
  }
  return { WIDE: WIDE, TIMES: TIMES, HORIZON: HORIZON, CX: CX, RX: 372, RY: 452, PLACES: ['Le Morne', 'Chamarel'], paint: paint, boat: boat, dodo: dodo, cloud: cloud };
})();
