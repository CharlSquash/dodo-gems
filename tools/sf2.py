"""Minimal SoundFont 2 player: renders single notes to stereo numpy arrays."""
import struct
from functools import lru_cache
import numpy as np
from scipy.signal import butter, sosfilt
SR = 48000

class SF2:
    def __init__(self, path):
        d = open(path, 'rb').read()
        self.ch = {}
        self._walk(d, 12, len(d))
        self.pcm = np.frombuffer(self.ch['smpl'], '<i2')
        rd = lambda k, f: [struct.unpack_from(f, self.ch[k], i) for i in range(0, len(self.ch[k]), struct.calcsize(f))]
        self.phdr, self.pbag, self.pgen = rd('phdr', '<20sHHHIII'), rd('pbag', '<HH'), rd('pgen', '<H2s')
        self.inst, self.ibag, self.igen = rd('inst', '<20sH'), rd('ibag', '<HH'), rd('igen', '<H2s')
        self.shdr = rd('shdr', '<20sIIIIIBbHH')
        self.presets = {(p[2], p[1]): i for i, p in enumerate(self.phdr[:-1])}
    def _walk(self, d, a, b):
        while a+8 <= b:
            k, n = d[a:a+4].decode('latin1'), struct.unpack_from('<I', d, a+4)[0]
            if k == 'LIST': self._walk(d, a+12, a+8+n)
            else: self.ch[k] = d[a+8:a+8+n]
            a += 8+n+(n & 1)
    @staticmethod
    def _zones(lo, hi, bag, gen, last):
        glob, out = {}, []
        for z in range(lo, hi):
            g = {o: v for o, v in gen[bag[z][0]:bag[z+1][0]]}
            if last not in g:
                if z == lo: glob = g
                continue
            out.append({**glob, **g})
        return out
    def zones(self, bank, prog, key, vel):
        i = self.presets[(bank, prog)]
        hit = lambda g: all(g[o][0] <= x <= g[o][1] for o, x in ((43, key), (44, vel)) if o in g)
        s16 = lambda b: struct.unpack('<h', b)[0]
        for pz in self._zones(self.phdr[i][3], self.phdr[i+1][3], self.pbag, self.pgen, 41):
            if not hit(pz): continue
            n = struct.unpack('<H', pz[41])[0]
            for iz in self._zones(self.inst[n][1], self.inst[n+1][1], self.ibag, self.igen, 53):
                if not hit(iz): continue
                g = {o: s16(v) for o, v in iz.items() if o not in (43, 44)}
                for o, v in pz.items():
                    if o not in (41, 43, 44): g[o] = g.get(o, DEF.get(o, 0)) + s16(v)
                yield g
    @lru_cache(maxsize=4000)
    def note(self, bank, prog, key, vel, dur, rel=None):
        """dur = seconds held. Returns (n, 2) float array at SR."""
        parts = []
        for g in self.zones(bank, prog, key, vel):
            G = lambda o: g.get(o, DEF.get(o, 0))
            tc = lambda o: 2**(G(o)/1200)
            s = self.shdr[g[53]]
            st = s[1]+G(0)+32768*G(4); en = s[2]+G(1)+32768*G(12)
            l0 = s[3]+G(2)+32768*G(45)-st; l1 = s[4]+G(3)+32768*G(50)-st
            root = G(58) if G(58) >= 0 else s[6]
            cents = (key-root)*G(56)+100*G(51)+G(52)+s[7]
            step = s[5]/SR*2**(cents/1200)
            r = rel if rel is not None else min(3, max(.02, tc(38)))
            n = int((dur+r)*SR)
            pos = np.arange(n)*step
            x = self.pcm[st:en].astype(np.float32)/32768
            if G(54) & 1 and l1 > l0+4:
                over = pos >= l1
                pos[over] = l0+(pos[over]-l0) % (l1-l0)
            ok = pos < len(x)-1
            y = np.where(ok, np.interp(np.minimum(pos, len(x)-1), np.arange(len(x)), x), 0)
            t = np.arange(n)/SR
            dl, at, ho, de = tc(33), tc(34), tc(35), max(.001, tc(36))
            sus = min(1000, max(0, G(37)))/10  # dB down
            a = t-dl
            db = np.where(a < at+ho, 0, np.minimum(sus, (a-at-ho)/de*100))
            env = np.where(a < 0, 0, np.where(a < at, a/at, 10**(-db/20)))
            env *= np.where(t < dur, 1, 10**(-np.maximum(0, t-dur)/r*80/20))
            fc = 8.176*2**(G(8)/1200)
            fc *= 2**(-(1-vel/127)*1.5)
            if fc < 16000: y = sosfilt(butter(2, min(fc, 20000)/(SR/2), output='sos'), y)
            y = y*env*10**(-G(48)*.4/200)*(vel/127)**1.8
            p = (max(-500, min(500, G(17)))/1000+.5)*np.pi/2
            parts.append(np.stack([y*np.cos(p), y*np.sin(p)], 1)*1.41)
        if not parts: return np.zeros((1, 2))
        out = np.zeros((max(map(len, parts)), 2))
        for q in parts: out[:len(q)] += q
        return out
DEF = {8: 13500, 33: -12000, 34: -12000, 35: -12000, 36: -12000, 38: -12000, 56: 100, 58: -1}
