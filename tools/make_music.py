# python make_music.py <soundfont.sf2> <assets dir>
# Sega in G, 6/8. Three loops of identical length: groove, melody, heat.
import sys
from mixlib import *
from sf2 import SF2
s = SF2(sys.argv[1]); out = sys.argv[2]
E8 = 60/106/3            # an eighth note; dotted quarter = 106
BAR = 6*E8; BARS = 32; L = int(BARS*BAR*SR); TAIL = SR*5
N = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def m(n): return 12*(int(n[-1])+1)+N[n[0]]+n.count('#')
CH = {'G': 'G B D', 'C': 'C E G', 'D': 'D F# A', 'Em': 'E G B', 'Am': 'A C E', 'D7': 'D F# C'}
A1 = 'G G C C D D7 G G'.split(); A2 = 'G Em C C D D7 G D7'.split()
B = 'Em Em C C G G D D7'.split(); A3 = 'G G C Am D D7 G D7'.split()
PROG = A1+A2+B+A3
def bus(): return np.zeros((L+TAIL, 2))
def hit(b, bank, prog, key, vel, bar, e, dur, g=1, pan=0, human=.006, rel=None):
    v = int(np.clip(vel+rng.normal(0, 4), 1, 127))
    place(b, s.note(bank, prog, key, v, round(dur, 3), rel), bar*BAR+e*E8+abs(rng.normal(0, human)), g, pan)
def voicing(ch, lo=55):
    pcs = [(N[x[0]]+x.count('#')) % 12 for x in CH[ch].split()]
    ns = [k for k in range(lo, lo+17) if k % 12 in pcs]
    return ns[:5]
dr, bs, gt, ld, ht = bus(), bus(), bus(), bus(), bus()
for bar, ch in enumerate(PROG):
    last = bar % 8 == 7
    # ravanne: a big frame drum, built from a slack low conga over a soft taiko
    for e, v in [(0, 104), (3.5, 74), (5, 86)] if bar % 2 == 0 else [(0, 98), (2, 66), (3, 90), (5, 80)]:
        hit(dr, 0, 116, 43, v, bar, e, .25, .34, 0, rel=.35); hit(dr, 128, 0, 64, v-14, bar, e, .25, .42, -.1)
    for e, v in [(2, 62), (4, 70)]: hit(dr, 128, 0, 62, v, bar, e, .1, .34, .15)
    # maravanne: rocking shaker, seeds swept side to side
    for k in range(12):
        v = [92, 34, 52, 30, 66, 38, 84, 34, 50, 30, 70, 44][k]
        hit(dr, 128, 0, 82 if k % 2 == 0 else 70, v, bar, k/2, .08, .33, .35 if k % 4 < 2 else -.25, .004)
    # triangle: open, closed, closed
    for e, k, v in [(0, 81, 58), (2, 80, 50), (3, 81, 48), (5, 80, 54)]: hit(dr, 128, 0, k, v, bar, e, .3, .13, -.45)
    root = N[CH[ch].split()[0][0]]
    r = 36+root if root >= 4 else 48+root
    fifth = r-5 if r > 43 else r+7
    nxt = N[CH[PROG[(bar+1) % BARS]].split()[0][0]]; nr = 36+nxt if nxt >= 4 else 48+nxt
    pat = [(0, r, 1.8, 100), (2, r, .8, 72), (3, fifth, 1.8, 92), (5, nr+(-1 if nr > r else 2 if nr < r else 0) if last or bar % 2 else r, .8, 78)]
    for e, k, d, v in pat: hit(bs, 0, 32, k, v, bar, e, d*E8*.92, .95, 0, .004)
    # guitar: thumb on the beat, brushed offbeats
    vo = voicing(ch)
    hit(gt, 0, 24, vo[0]-12 if vo[0] > 57 else vo[0], 74, bar, 0, E8*2, .55, -.3)
    for e, v in [(1, 58), (2, 74), (4, 62), (5, 78)]:
        ns = vo[1:5] if e in (2, 5) else vo[2:5]
        for i, k in enumerate(ns if e != 4 else ns[::-1]): hit(gt, 0, 24, k, v-3*i, bar, e+i*.05, E8*.75, .42, -.3, .003, .18)
A = [[('D5', 2), ('B4', 1), ('D5', 2), ('E5', 1)], [('D5', 3), ('B4', 3)], [('E5', 2), ('C5', 1), ('E5', 2), ('G5', 1)], [('E5', 3), (None, 2), ('D5', 1)],
     [('F#5', 2), ('D5', 1), ('A4', 2), ('B4', 1)], [('C5', 2), ('B4', 1), ('A4', 3)], [('B4', 2), ('A4', 1), ('G4', 2), ('A4', 1)], [('G4', 4), (None, 2)]]
A_ = A[:1]+[[('G5', 3), ('B4', 3)]]+A[2:6]+[[('B4', 1), ('D5', 1), ('G5', 1), ('F#5', 2), ('E5', 1)], [('D5', 4), (None, 2)]]
BB = [[('B4', 1), ('E5', 2), ('G5', 3)], [('F#5', 2), ('E5', 1), ('D5', 1), ('E5', 2)], [('E5', 1), ('G5', 2), ('E5', 3)], [('D5', 2), ('C5', 1), ('E5', 3)],
      [('D5', 1), ('G5', 2), ('B5', 3)], [('A5', 2), ('G5', 1), ('D5', 3)], [('F#5', 2), ('E5', 1), ('F#5', 2), ('A5', 1)], [('F#5', 4), (None, 2)]]
A3m = A[:6]+[[('B4', 2), ('D5', 1), ('G5', 2), ('B5', 1)], [('G5', 4), (None, 2)]]
G_SCALE = [k for k in range(48, 96) if k % 12 in (7, 9, 11, 0, 2, 4, 6)]
for bar, notes in enumerate(A+A_+BB+A3m):
    e = 0; sec = bar//8
    for n, d in notes:
        if n:
            k = m(n); v = 92 if e in (0, 3) else 80
            hit(ld, 0, 21, k, v, bar, e, d*E8*.9, .78, .22, .004, .09)
            if sec in (1, 3): hit(ld, 0, 21, G_SCALE[G_SCALE.index(k)-2], v-20, bar, e, d*E8*.9, .55, .3, .006, .09)
            if sec in (0, 2): hit(ld, 0, 24, k, v-8, bar, e, d*E8, .5, -.15)
        e += d
for bar, ch in enumerate(PROG):
    vo = [k+12 for k in voicing(ch, 55)]
    # rolling marimba in sixteenths, call-and-response brass, tambourine and slap drums
    fig = [0, 2, 1, 3, 2, 4, 3, 1, 2, 0, 1, 2] if bar % 2 == 0 else [4, 3, 2, 3, 1, 2, 0, 1, 2, 3, 4, 3]
    for k, i in enumerate(fig):
        if i < len(vo): hit(ht, 0, 12, vo[i], [88, 54, 66, 58, 76, 56][k % 6], bar, k/2, .2, .55, .4, .004)
    for k in range(6): hit(ht, 128, 0, 54, [84, 44, 60, 78, 46, 72][k], bar, k, .1, .16, -.4)
    for e, k, v in [(0, 63, 96), (1.5, 62, 70), (2, 63, 84), (3, 64, 100), (4, 62, 76), (4.5, 62, 64), (5, 63, 94)]: hit(ht, 128, 0, k, v, bar, e, .1, .3, .2)
    hit(ht, 0, 116, 38, 100, bar, 0, .3, .32, 0, rel=.4); hit(ht, 0, 116, 41, 88, bar, 3, .3, .26, 0, rel=.4)
    if bar % 4 in (1, 3):
        for e, d in [(2, .7), (3, 1.6)]:
            for k in voicing(ch, 60)[:3]: hit(ht, 0, 61, k, 84, bar, e, d*E8, .26, -.2, .004, .12)
ir = room(1.5, 4800)
def loop(x, wet, hp):
    y = reverb(filt(x, 'high', hp), wet, ir); o = y[:L].copy(); t = y[L:]
    while len(t): o[:len(t[:L])] += t[:L]; t = t[L:]
    return o
groove = loop(dr, .10, 45)*1.0+loop(bs, .02, 38)*1.25+loop(gt, .16, 110)*1.15
melody = loop(ld, .24, 180); heat = loop(ht, .15, 60)
for name, x, target, mono, q in [('groove', groove, -19, 0, 4), ('melody', melody, -23, 1, 4), ('heat', heat, -21, 1, 3)]:
    x = x*10**((target-rms(x))/20)
    x = limit(x, 1.0, .95)
    if mono: x = x.mean(1)
    print(name, 'len %.3fs rms %.1f peak %.2f seam %.4f' % (len(x)/SR, rms(x), abs(x).max(), abs(x[0]-x[-1]).max()))
    save(f'{out}/sega-{name}.ogg', x, q)
