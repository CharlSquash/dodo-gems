# python make_fonts.py <LeagueSpartan variable ttf> <assets dir>: fixed-weight files, because 2017 TVs can't read variable fonts
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset
for w in (500, 800):
    f = instantiateVariableFont(TTFont(sys.argv[1]), {'wght': w})
    o = subset.Options(); o.layout_features = ['*']; s = subset.Subsetter(o); s.populate(unicodes=list(range(32, 383))+[0x2019, 0x2013, 0x2026, 0xd7]); s.subset(f)
    # 2015-era engines reject the newer 'overlapping outlines' flag
    for g in f['glyf'].glyphs.values():
        g.expand(f['glyf'])
        if g.isComposite():
            for c in g.components: c.flags &= ~0x400
        elif g.numberOfContours > 0: g.flags = bytearray(x & ~0x40 for x in g.flags)
    del f['STAT']; f.flavor = 'woff'; f.save(f'{sys.argv[2]}/spartan-{w}.woff')
