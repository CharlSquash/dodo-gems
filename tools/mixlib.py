import subprocess, os, tempfile
import numpy as np
import soundfile as sf
from scipy.signal import fftconvolve, butter, sosfilt
from sf2 import SR
rng = np.random.default_rng(7)
def filt(x, kind, f): return sosfilt(butter(2, f, kind, fs=SR, output='sos'), x, axis=0)
def room(sec=1.6, bright=5000, pre=.012):
    n = int(sec*SR); t = np.arange(n)/SR
    ir = rng.standard_normal((n, 2))*np.exp(-6.9*t/sec)[:, None]
    ir = filt(filt(ir, 'low', bright), 'high', 220)
    ir = np.vstack([np.zeros((int(pre*SR), 2)), ir])
    return ir/np.sqrt((ir**2).sum(0))
def reverb(x, wet, ir): return np.vstack([x, np.zeros((len(ir)-1, 2))])+wet*fftconvolve(np.vstack([x, np.zeros((len(ir)-1, 2))]), ir, axes=0)[:len(x)+len(ir)-1]
def place(buf, x, t, g=1.0, pan=0.0):
    i = max(0, int(t*SR)); n = min(len(x), len(buf)-i)
    if n > 0: buf[i:i+n] += x[:n]*g*np.array([min(1, 1-pan), min(1, 1+pan)])
def limit(x, drive=1.0, ceil=.89):
    return np.tanh(x*drive)*ceil
def save(path, x, q=4):
    w = tempfile.mktemp('.wav'); sf.write(w, x, SR, subtype='PCM_24')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', w, '-map_metadata', '-1', '-c:a', 'libvorbis', '-q:a', str(q), path], check=True); os.remove(w)
def rms(x): return 20*np.log10(np.sqrt((x**2).mean())+1e-9)
