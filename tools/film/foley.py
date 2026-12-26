import numpy as np
import wave

rate = 48000
out = np.zeros((55 * rate, 2))
rng = np.random.default_rng(83)

def cue(start, samples, pan):
    offset = round(start * rate)
    out[offset:offset + len(samples)] += samples[:, None] * np.sqrt(
        np.stack([1-pan, 1+pan], axis=-1)
    )

for n, cut in enumerate([1.62, 5, 11, 15, 21.5, 27.5, 34, 39, 44.5, 50, 52.3]):
    t = np.arange(rate) / rate
    noise = np.convolve(rng.normal(size=rate), np.hanning(46)/6, mode='same')
    wind = noise * np.exp(-((t-.54)/.17)**2)
    bass = np.sin(2*np.pi*(49*t - 3*np.exp(-t*22))) * np.exp(-t*7)
    cue(cut-.54, .024 * wind, .88*np.tanh((t-.54)*6)*(-1)**n)
    cue(cut, .081 * bass * np.minimum(1,t*220), 0)

for n, tap in enumerate([5.64, 5.88, 6.12, 23.6, 28.1, 28.33, 28.56, 35.4, 37.4, 42.85, 47.98]):
    t = np.arange(rate//4)/rate
    phase = (840+140*(n%3))*t
    cue(tap, .049*np.sin(2*np.pi*phase)*np.exp(-t*47), .37*(-1)**n)

with wave.open('.build/foley.wav', 'wb') as stream:
    stream.setparams((2, 2, rate, 0, 'NONE', 'NONE'))
    stream.writeframes((out * 32767).astype('<i2').tobytes())
