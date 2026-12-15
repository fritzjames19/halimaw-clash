"""Step 3: synthesize the reel soundtrack (92 bpm trap beat, bass, gong bells, hits on every cut). Writes reel.wav"""
import numpy as np, wave
SR = 44100; DUR = 20.0; N = int(SR * DUR); out = np.zeros((N, 2)); rs = np.random.RandomState(3)
FR = 78 / 30.0; BEAT = FR / 4; CUTS = [i * FR for i in range(6)] + [6 * FR]
def add(t0, sig, gl=1.0, gr=1.0):
    i = int(t0 * SR); e = min(N, i + len(sig)); 
    if i < N: out[i:e, 0] += sig[:e - i] * gl; out[i:e, 1] += sig[:e - i] * gr
def env(n, a, d): t = np.arange(n) / SR; return np.minimum(t / a, 1) * np.exp(-t / d)
def kick(): n = int(.5 * SR); t = np.arange(n) / SR; f = 50 + 110 * np.exp(-t * 28); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, .002, .16) * 1.3
def clap(): n = int(.25 * SR); x = rs.randn(n); x = x - np.convolve(x, np.ones(8) / 8, 'same'); return x * env(n, .001, .06) * .55
def hat(o=False): n = int((.22 if o else .06) * SR); x = rs.randn(n); x = x - np.convolve(x, np.ones(4) / 4, 'same'); return x * env(n, .001, .09 if o else .018) * .22
def bass(f, d): n = int(d * SR); t = np.arange(n) / SR; s = np.sin(2 * np.pi * f * t + 1.2 * np.sin(2 * np.pi * f * t) * np.exp(-t * 6)); return np.tanh(s * 2.4) * env(n, .004, d * .55) * .55
def bell(f, d=1.2): n = int(d * SR); t = np.arange(n) / SR; m = np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 5) * 2.0; return np.sin(2 * np.pi * f * t + m) * env(n, .002, d * .35) * .25
def boom(): n = int(1.0 * SR); t = np.arange(n) / SR; x = np.sin(2 * np.pi * np.cumsum(38 + 90 * np.exp(-t * 7)) / SR) * env(n, .002, .45) * 1.1; z = rs.randn(n) * env(n, .001, .12) * .5; return x + z
def riser(d): n = int(d * SR); t = np.arange(n) / SR; x = rs.randn(n); k = np.cumsum(x); b = x - np.convolve(x, np.ones(int(SR / 900)) / int(SR / 900), 'same'); return b * (t / d) ** 3 * .35
ROOTS = [55.0, 55.0, 65.41, 73.42, 55.0, 49.0]; SCALE = [1, 1.2, 1.5, 1.8, 2, 2.4]
for c in range(6):
    t0 = c * FR; add(t0, boom() * .9)
    for b in range(4):
        tb = t0 + b * BEAT
        if b in (0, 2): add(tb, kick())
        if b == 3 or b == 1: add(tb, clap(), .9, 1.1)
        add(tb, hat(), .8, 1.1); add(tb + BEAT / 2, hat(b == 3), 1.1, .8)
    add(t0 + BEAT * 2.5, kick() * .8)
    add(t0, bass(ROOTS[c], BEAT * 2.4)); add(t0 + BEAT * 2.5, bass(ROOTS[c] * 1.5, BEAT * 1.4))
    for j, (o, sc) in enumerate([(0.5, 4), (1.5, 3), (2.0, 5), (3.5, 4)]): add(t0 + o * BEAT, bell(ROOTS[c] * 4 * [1, 1.125, 1.333, 1.5, 1.78][ (c + j) % 5] , 1.0), 1.0 if j % 2 else .6, .6 if j % 2 else 1.0)
add(6 * FR - 1.2, riser(1.2))
T = 6 * FR  # outro: big hit, held drone, pulsing kick
add(T, boom() * 1.2); add(T, kick() * 1.3)
for i in range(12): add(T + i * BEAT / 1.0 * 1.0 if False else T + 0.65 * i, kick() * (.9 if i % 2 == 0 else .0) )
add(T, bass(55, 4.5) * 1.2); 
for j, f in enumerate([220, 261.6, 329.6, 440]): add(T + .2 + j * .12, bell(f, 3.0) * 1.2, .8, 1)
add(T + 2.6, boom() * .9); add(T + 3.25, boom() * .7)
fade = np.ones(N); fade[-int(SR * .6):] = np.linspace(1, 0, int(SR * .6)); out *= fade[:, None]
out = np.tanh(out * .9) / np.tanh(.9); out *= 10 ** (-2.0 / 20) / max(1e-9, np.abs(out).max())
pcm = (out * 32767).astype('<i2'); w = wave.open('reel.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes()); w.close(); print('audio ok', DUR)
