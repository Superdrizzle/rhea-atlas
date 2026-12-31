#!/usr/bin/env python3
"""Procedural ambient / sonification synthesizer shared by the Atlas variant build.

All clips are original procedural sonifications synthesized from scratch with
numpy and encoded offline with ffmpeg. They are NOT spacecraft recordings.
"""
import json
import math
import os
import subprocess
import sys
import wave

import numpy as np

SR = 44100
ANALYSIS_RATE = 16000
BARS = 72
BITRATE = "80k"
FFMPEG = os.environ.get("FFMPEG", "ffmpeg")
TAU = 2.0 * math.pi


def t_axis(n):
    return np.arange(n, dtype=np.float64) / SR


def db(x):
    return 20.0 * math.log10(max(float(x), 1e-9))


def band(x, lo=0.0, hi=22050.0, order=2.0):
    """Zero-phase smooth band-pass filter via FFT."""
    n = len(x)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1.0 / SR)
    mask = np.ones_like(f)
    if lo > 0:
        mask *= 1.0 / (1.0 + (lo / np.maximum(f, 1e-6)) ** (2.0 * order))
    if hi < SR * 0.499:
        mask *= 1.0 / (1.0 + (f / hi) ** (2.0 * order))
    return np.fft.irfft(X * mask, n)


def noise(n, lo, hi, rng, order=2.0):
    x = rng.standard_normal(n)
    y = band(x, lo, hi, order)
    s = float(np.std(y))
    return y / s if s > 1e-12 else y


def slow_lfo(n, rng, rate_lo, rate_hi, count=3, floor=0.0):
    """Smooth positive LFO in [floor, 1] built from a few random sinusoids."""
    t = t_axis(n)
    y = np.zeros(n)
    for _ in range(count):
        rate = rng.uniform(rate_lo, rate_hi)
        y += np.sin(TAU * rate * t + rng.uniform(0, TAU)) * rng.uniform(0.5, 1.0)
    y = y / max(1e-9, float(np.max(np.abs(y))))
    return floor + (1.0 - floor) * (0.5 + 0.5 * y)


def fade(x, fin=1.2, fout=2.5):
    n = len(x)
    a = min(int(fin * SR), n // 2)
    b = min(int(fout * SR), n // 2)
    if a > 0:
        x[:a] *= 0.5 - 0.5 * np.cos(np.linspace(0, math.pi, a))
    if b > 0:
        x[-b:] *= 0.5 + 0.5 * np.cos(np.linspace(0, math.pi, b))
    return x


def add(buf, sig, t0, gain=1.0):
    i0 = int(round(t0 * SR))
    if i0 >= len(buf):
        return
    if i0 < 0:
        sig = sig[-i0:]
        i0 = 0
    i1 = min(len(buf), i0 + len(sig))
    if i1 > i0:
        buf[i0:i1] += sig[: i1 - i0] * gain


def midi_f(root, semis):
    return root * (2.0 ** (semis / 12.0))


# ---------------------------------------------------------------- instruments

def chime(freq, dur, decay, rng, bright=1.0, attack=0.005):
    n = int(dur * SR)
    t = t_axis(n)
    parts = [(1.0, 1.0, 1.0), (2.0, 0.42, 1.5), (2.76, 0.24, 2.3),
             (5.4, 0.11, 3.4), (8.93, 0.05, 4.8)]
    y = np.zeros(n)
    for ratio, amp, dm in parts:
        f = freq * ratio
        if f > 9500:
            continue
        ph = rng.uniform(0, TAU)
        y += amp * bright ** math.log2(max(ratio, 1.0)) * np.sin(TAU * f * t + ph) * np.exp(-t / max(0.05, decay / dm))
    y *= np.minimum(1.0, t / max(attack, 1e-4))
    return y


def ping(freq, dur, decay=1.4, rng=None, detune=0.0):
    n = int(dur * SR)
    t = t_axis(n)
    f = freq * (1.0 + detune)
    y = np.sin(TAU * f * t) + 0.35 * np.sin(TAU * f * 2.003 * t + 0.7) + 0.12 * np.sin(TAU * f * 3.01 * t)
    y *= np.exp(-t / decay) * np.minimum(1.0, t / 0.004)
    return y


def thud(f0, f1, dur, decay, tau=0.05):
    """Pitch-dropping low thump (f0 -> f1)."""
    n = int(dur * SR)
    t = t_axis(n)
    f = f1 + (f0 - f1) * np.exp(-t / tau)
    phase = TAU * (f1 * t + (f0 - f1) * tau * (1.0 - np.exp(-t / tau)))
    y = np.sin(phase) * np.exp(-t / decay) * np.minimum(1.0, t / 0.006)
    return y


def whoosh(dur, lo, hi, rng, rise=0.35, hold=0.25, decay=0.6, order=2.0):
    """Shaped band-noise burst with smooth rise / hold / decay."""
    n = int(dur * SR)
    t = t_axis(n)
    env = np.zeros(n)
    a = int(dur * rise * SR)
    b = int(dur * (rise + hold) * SR)
    env[:a] = 0.5 - 0.5 * np.cos(np.linspace(0, math.pi, a))
    env[a:b] = 1.0
    c = n - b
    if c > 0:
        env[b:] = np.exp(-np.linspace(0, 4.5 / max(decay, 0.05), c))
    x = noise(n, lo, hi, rng, order) * env
    return x


def glide_tone(f_start, f_end, dur, rng, vibrato=0.0, vib_rate=5.0, curve=1.0):
    n = int(dur * SR)
    t = t_axis(n)
    u = np.linspace(0, 1, n) ** curve
    f = f_start + (f_end - f_start) * u
    if vibrato:
        f = f * (1.0 + vibrato * np.sin(TAU * vib_rate * t + rng.uniform(0, TAU)))
    phase = TAU * np.cumsum(f) / SR
    return np.sin(phase)


# ---------------------------------------------------------------- archetypes

def synth_drone(d, rng):
    n = int(d["dur"] * SR)
    t = t_axis(n)
    root = d["root"]
    buf = np.zeros(n)
    # Slow evolving partial stack with gentle detune beating.
    partials = [(1.0, 1.0), (1.5, 0.42), (2.0, 0.5), (3.0, 0.22), (4.0, 0.16), (6.0, 0.07), (8.0, 0.045)]
    for ratio, amp in partials:
        f = root * ratio * (1.0 + rng.uniform(-0.004, 0.004))
        det = f * rng.uniform(0.0015, 0.004)
        lfo = slow_lfo(n, rng, 0.025, 0.11, 3, 0.25)
        ph1, ph2 = rng.uniform(0, TAU), rng.uniform(0, TAU)
        drift = 0.004 * np.sin(TAU * rng.uniform(0.01, 0.04) * t + rng.uniform(0, TAU))
        phase = TAU * f * t + drift * f
        buf += amp * lfo * (np.sin(phase + ph1) + 0.6 * np.sin(TAU * (f + det) * t + ph2))
    # Sub swell.
    sub_lfo = slow_lfo(n, rng, 0.02, 0.07, 2, 0.15)
    buf += 0.75 * sub_lfo * np.sin(TAU * (root * 0.5) * t)
    # Airy noise bed.
    bed = noise(n, root * 1.2, min(900.0, root * 14.0), rng)
    buf += 0.10 * bed * slow_lfo(n, rng, 0.03, 0.14, 3, 0.2)
    # Distant soft pings on scale notes.
    scale = d["scale"]
    n_events = d.get("events", 5)
    for i in range(n_events):
        when = rng.uniform(2.0, d["dur"] - 5.0)
        semi = scale[rng.integers(0, len(scale))] + 12 * int(rng.integers(1, 3))
        f = midi_f(root, semi)
        c = chime(f, 5.5, rng.uniform(1.6, 2.8), rng, bright=0.7)
        add(buf, c, when, 0.085 * rng.uniform(0.7, 1.0))
        # faint echo
        add(buf, c, when + rng.uniform(0.35, 0.6), 0.03)
    return buf


def synth_wind(d, rng):
    n = int(d["dur"] * SR)
    t = t_axis(n)
    root = d["root"]
    gust = slow_lfo(n, rng, 0.04, 0.19, 4, 0.0)
    gust = 0.18 + 0.82 * gust ** 1.7
    low = noise(n, 45.0, root * 2.2, rng) * (0.35 + 0.65 * slow_lfo(n, rng, 0.03, 0.09, 2, 0.1))
    mid = noise(n, root * 2.0, root * 7.0, rng, order=2.5) * gust
    high = noise(n, root * 6.0, root * 22.0, rng, order=2.5) * (0.25 + 0.75 * gust ** 2.2)
    buf = 0.55 * low + 0.62 * mid + 0.20 * high
    # Wandering resonant whistle that rides the gust peaks.
    center = midi_f(root, d.get("whistle_semi", 26)) * (1.0 + 0.04 * np.sin(TAU * 0.07 * t + rng.uniform(0, TAU)))
    drift = 0.018 * np.sin(TAU * 0.053 * t + rng.uniform(0, TAU)) + 0.008 * np.sin(TAU * 0.131 * t + 1.3)
    phase = TAU * np.cumsum(center * (1.0 + drift)) / SR
    whistle = np.sin(phase + 0.4 * np.sin(TAU * 3.1 * t)) * np.maximum(0.0, gust - 0.35) ** 1.5
    buf += 0.16 * whistle
    # Occasional soft gusts of grit / dust.
    for _ in range(d.get("dust", 7)):
        w = rng.uniform(0.5, 1.4)
        add(buf, whoosh(w, root * 5.0, root * 18.0, rng, rise=0.3, hold=0.2, decay=0.5), rng.uniform(1.5, d["dur"] - 2.0), rng.uniform(0.08, 0.2))
    return buf


def synth_chimes(d, rng):
    n = int(d["dur"] * SR)
    t = t_axis(n)
    root = d["root"]
    scale = d["scale"]
    buf = np.zeros(n)
    # Soft pad underneath.
    for ratio, amp in [(1.0, 0.55), (1.5, 0.24), (2.0, 0.3), (4.0, 0.08)]:
        f = root * ratio
        buf += amp * slow_lfo(n, rng, 0.03, 0.09, 3, 0.3) * np.sin(TAU * f * t + rng.uniform(0, TAU))
    buf += 0.06 * noise(n, root * 2.0, root * 16.0, rng) * slow_lfo(n, rng, 0.05, 0.15, 3, 0.2)
    # Melodic motif: irregular, bell-like, with long tails.
    pattern = d.get("pattern") or [0, 7, 3, 10, 12, 7, 5, 15, 10, 3, 7, 0, 12, 5]
    octave = d.get("octave", 3)
    when = rng.uniform(1.0, 2.2)
    i = 0
    while when < d["dur"] - 4.0 and i < 40:
        semi = pattern[i % len(pattern)] + 12 * octave
        f = midi_f(root, semi)
        dur_c = rng.uniform(4.5, 7.0)
        c = chime(f, dur_c, rng.uniform(2.0, 3.6), rng, bright=d.get("bright", 0.9))
        g = rng.uniform(0.16, 0.26)
        add(buf, c, when, g)
        add(buf, c, when + rng.uniform(0.5, 0.85), g * 0.28)  # echo
        if rng.random() < 0.3:
            add(buf, chime(f * 2.0, 4.0, 1.6, rng, bright=0.7), when + rng.uniform(0.12, 0.3), g * 0.35)
        when += rng.uniform(1.25, 2.35)
        if i % 4 == 3:
            when += rng.uniform(1.0, 2.4)
        i += 1
    return buf


def synth_geyser(d, rng):
    n = int(d["dur"] * SR)
    t = t_axis(n)
    root = d["root"]
    buf = np.zeros(n)
    # Continuous vent rumble and hiss.
    buf += 0.5 * noise(n, 28.0, 150.0, rng) * slow_lfo(n, rng, 0.03, 0.1, 3, 0.3)
    buf += 0.10 * noise(n, 1500.0, 6500.0, rng, order=2.0) * slow_lfo(n, rng, 0.08, 0.22, 3, 0.15)
    # Weak low tonal core.
    buf += 0.30 * slow_lfo(n, rng, 0.04, 0.1, 2, 0.2) * np.sin(TAU * root * 0.5 * t + 0.3 * np.sin(TAU * 0.11 * t))
    interval = d.get("interval", 7.0)
    count = max(2, int((d["dur"] - 6.0) / interval))
    start = 2.6 + rng.uniform(0, 1.2)
    for k in range(count):
        tb = start + k * interval + rng.uniform(-0.45, 0.45)
        if tb > d["dur"] - 4.5:
            break
        # Rising hiss column.
        dur_b = rng.uniform(3.2, 4.4)
        body = whoosh(dur_b, 380.0, 3600.0, rng, rise=0.16, hold=0.2, decay=0.55)
        add(buf, body, tb, rng.uniform(0.55, 0.95))
        hi = whoosh(dur_b * 0.8, 2800.0, 7500.0, rng, rise=0.1, hold=0.12, decay=0.4)
        add(buf, hi, tb + 0.15, 0.28)
        # Upward glide (steam whistle) + downward sub.
        g_up = glide_tone(root * 2.2, root * 6.6, 1.5, rng, curve=0.7) * np.exp(-np.linspace(0, 3.6, int(1.5 * SR))) * np.minimum(1, t_axis(int(1.5 * SR)) / 0.09)
        add(buf, g_up, tb, 0.22)
        sub = thud(root * 2.2, root * 0.7, 1.8, 0.55, tau=0.18)
        add(buf, sub, tb - 0.05, 0.5)
    return buf


def synth_ice(d, rng):
    n = int(d["dur"] * SR)
    t = t_axis(n)
    root = d["root"]
    buf = np.zeros(n)
    # Warm low pad.
    for ratio, amp in [(1.0, 0.5), (1.5, 0.25), (2.0, 0.2)]:
        buf += amp * slow_lfo(n, rng, 0.03, 0.08, 2, 0.35) * np.sin(TAU * root * ratio * t + rng.uniform(0, TAU))
    # Glassy partial cloud: high sines with independent slow AM and entry/exit.
    scale = d["scale"]
    n_partials = d.get("partials", 14)
    for _ in range(n_partials):
        semi = scale[rng.integers(0, len(scale))] + 12 * int(rng.integers(4, 7))
        f = midi_f(root, semi) * rng.uniform(0.997, 1.003)
        if not (900.0 < f < 7500.0):
            continue
        lfo = slow_lfo(n, rng, 0.05, 0.35, 3, 0.0)
        swell = slow_lfo(n, rng, 0.02, 0.06, 2, 0.0)
        buf += (0.055 * rng.uniform(0.5, 1.0)) * lfo * swell * np.sin(TAU * f * t + rng.uniform(0, TAU))
    # Airy high noise.
    buf += 0.09 * noise(n, 1800.0, 8000.0, rng, order=2.5) * slow_lfo(n, rng, 0.04, 0.13, 3, 0.2)
    # Icy sparkles: short high pings.
    for _ in range(d.get("sparkles", 34)):
        semi = scale[rng.integers(0, len(scale))] + 12 * int(rng.integers(5, 8))
        f = midi_f(root, semi)
        if f > 8500:
            f *= 0.5
        when = rng.uniform(0.4, d["dur"] - 1.5)
        dec = rng.uniform(0.10, 0.45)
        c = ping(f, min(2.2, dec * 7.0), dec, rng)
        add(buf, c, when, 0.10 * rng.uniform(0.4, 1.0))
        add(buf, c, when + rng.uniform(0.18, 0.34), 0.035 * rng.uniform(0.4, 1.0))
    return buf


def synth_pulse(d, rng):
    n = int(d["dur"] * SR)
    t = t_axis(n)
    root = d["root"]
    scale = d["scale"]
    buf = np.zeros(n)
    # Soft tonal bed.
    for ratio, amp in [(1.0, 0.35), (2.0, 0.18), (3.0, 0.06)]:
        buf += amp * slow_lfo(n, rng, 0.04, 0.1, 2, 0.3) * np.sin(TAU * root * ratio * t + rng.uniform(0, TAU))
    buf += 0.10 * noise(n, root * 2.0, root * 12.0, rng) * slow_lfo(n, rng, 0.06, 0.16, 3, 0.2)
    beat = d.get("beat", 1.25)
    pattern = d.get("pattern") or [0, 0, 1, 0, 0, 1, 0, 1]
    motif = d.get("motif") or [0, 7, 5, 3, 10, 7, 12, 5]
    nb = int((d["dur"] - 2.0) / beat)
    for k in range(nb):
        tb = 0.8 + k * beat
        accent = pattern[k % len(pattern)]
        # Heartbeat kick.
        add(buf, thud(root * 2.4 if accent else root * 2.0, root * 0.62, 1.1, 0.30 if accent else 0.22, tau=0.045), tb, 0.62 if accent else 0.36)
        # Tick on off-beat.
        if k % 2 == 1:
            tk = noise(int(0.05 * SR), 1800.0, 5200.0, rng) * np.exp(-np.linspace(0, 5, int(0.05 * SR)))
            add(buf, tk, tb + beat * 0.5, 0.07)
        # Sonar ping every other beat, walking the scale.
        if k % 2 == 0:
            semi = motif[(k // 2) % len(motif)] + 12 * d.get("octave", 3)
            f = midi_f(root, semi)
            p = ping(f, 3.6, 1.25, rng)
            add(buf, p, tb + beat * 0.25, 0.20)
            add(buf, p, tb + beat * 0.25 + beat * 0.5, 0.075)
    return buf


def synth_event(d, rng):
    n = int(d["dur"] * SR)
    t = t_axis(n)
    root = d["root"]
    buf = np.zeros(n)
    # Wind before / after.
    buf += 0.32 * noise(n, 60.0, 700.0, rng) * slow_lfo(n, rng, 0.03, 0.09, 3, 0.25)
    buf += 0.08 * noise(n, 900.0, 4000.0, rng, order=2.5) * slow_lfo(n, rng, 0.05, 0.15, 3, 0.2)
    # Low constant hum.
    buf += 0.22 * slow_lfo(n, rng, 0.02, 0.06, 2, 0.4) * np.sin(TAU * root * 0.5 * t)
    times = d.get("times") or [2.4]
    for j, t0 in enumerate(times):
        strength = 1.0 if j == 0 else rng.uniform(0.45, 0.75)
        # Deep boom.
        boom = thud(root * 1.9, root * 0.42, 4.0, 1.15, tau=0.22)
        add(buf, boom, t0, 0.95 * strength)
        # Body rumble burst.
        rb = whoosh(4.5, 28.0, 260.0, rng, rise=0.03, hold=0.08, decay=1.6)
        add(buf, rb, t0, 0.75 * strength)
        # Crack / debris.
        cr = whoosh(1.6, 700.0, 5200.0, rng, rise=0.01, hold=0.03, decay=0.28)
        add(buf, cr, t0, 0.42 * strength)
        # Basin echoes with progressive low-pass shading.
        for k, delay in enumerate([1.9, 3.6, 5.5]):
            e = thud(root * 1.1, root * 0.5, 3.0, 0.9, tau=0.16)
            e = band(np.concatenate([e, np.zeros(int(1.2 * SR))]), 30.0, 240.0 / (k + 1), 2.0)
            add(buf, e, t0 + delay * rng.uniform(0.95, 1.05), 0.34 * strength / (k + 1.3))
    # Recovering chime motif in the distance.
    scale = d["scale"]
    for i in range(4):
        semi = scale[rng.integers(0, len(scale))] + 24
        add(buf, chime(midi_f(root, semi), 5.0, 2.2, rng, bright=0.7), rng.uniform(d["dur"] * 0.55, d["dur"] - 5.0), 0.06)
    return buf


def synth_tectonic(d, rng):
    n = int(d["dur"] * SR)
    t = t_axis(n)
    root = d["root"]
    buf = np.zeros(n)
    # Subsurface rumble.
    buf += 0.42 * noise(n, 25.0, 110.0, rng) * slow_lfo(n, rng, 0.03, 0.08, 3, 0.3)
    buf += 0.10 * noise(n, 1500.0, 5000.0, rng, order=2.0) * slow_lfo(n, rng, 0.04, 0.12, 2, 0.15)
    # Groans: slowly gliding low-mid tones with gritty amplitude flutter.
    n_groans = d.get("groans", 7)
    for i in range(n_groans):
        when = rng.uniform(1.0, d["dur"] - 5.0)
        dur = rng.uniform(2.4, 4.2)
        f0 = root * rng.uniform(1.4, 2.4)
        f1 = f0 * rng.uniform(0.62, 1.55)
        g = glide_tone(f0, f1, dur, rng, vibrato=0.012, vib_rate=rng.uniform(3.5, 6.5), curve=rng.uniform(0.7, 1.4))
        m = int(dur * SR); tt = t_axis(m)
        env = np.sin(np.linspace(0, math.pi, m)) ** 1.3
        flutter = 0.72 + 0.28 * np.sin(TAU * rng.uniform(9.0, 17.0) * tt + rng.uniform(0, TAU))
        g = g * env * flutter
        g = g + 0.35 * band(g, 150.0, 900.0, 1.5)
        add(buf, g, when, rng.uniform(0.18, 0.30))
    # Grinding stress bursts.
    for i in range(d.get("grinds", 6)):
        when = rng.uniform(0.8, d["dur"] - 3.0)
        dur = rng.uniform(1.2, 2.8)
        m = int(dur * SR); tt = t_axis(m)
        raw = noise(m, 110.0, 900.0, rng, order=2.0)
        env = np.sin(np.linspace(0, math.pi, m)) ** 1.6
        rough = 0.3 + 0.7 * (0.5 + 0.5 * np.sin(TAU * rng.uniform(11.0, 26.0) * tt)) ** 2
        add(buf, raw * env * rough, when, rng.uniform(0.2, 0.42))
        # Creak accent.
        if rng.random() < 0.6:
            cr = glide_tone(root * rng.uniform(3.0, 4.6), root * rng.uniform(2.2, 3.4), 1.1, rng, vibrato=0.03, vib_rate=rng.uniform(14.0, 22.0))
            mm = len(cr)
            cr *= np.sin(np.linspace(0, math.pi, mm)) ** 1.4
            add(buf, cr, when + rng.uniform(0.2, 0.6), 0.09)
    return buf


ARCHETYPES = {
    "drone": synth_drone,
    "wind": synth_wind,
    "chimes": synth_chimes,
    "geyser": synth_geyser,
    "ice": synth_ice,
    "pulse": synth_pulse,
    "event": synth_event,
    "tectonic": synth_tectonic,
}


# ---------------------------------------------------------------- output pipeline

def synthesize_clip(c, idx):
    rng = np.random.default_rng(c.get("seed", 1000 + idx * 37))
    fn = ARCHETYPES[c["kind"]]
    x = fn(c, rng)
    n = int(c["dur"] * SR)
    if len(x) < n:
        x = np.concatenate([x, np.zeros(n - len(x))])
    x = x[:n].astype(np.float64)
    x = band(x, 24.0, 15000.0, 2.0)
    x = fade(x, c.get("fade_in", 1.4), c.get("fade_out", 2.8))
    x -= float(np.mean(x))
    rms = float(np.sqrt(np.mean(x * x)))
    peak = float(np.max(np.abs(x)))
    if peak > 0:
        # Target -20 dBFS RMS with peaks held below -2.5 dBFS (pre-MP3 margin).
        target_rms = 10.0 ** (-20.0 / 20.0)
        max_peak = 10.0 ** (-2.5 / 20.0)
        g = target_rms / max(rms, 1e-12)
        if peak * g > max_peak:
            g = max_peak / peak
        x *= g
    return x


def write_wav(path, x):
    pcm = np.clip(x, -1.0, 1.0)
    pcm = (pcm * 32767.0).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def decode_analysis(path):
    cmd = [FFMPEG, "-hide_banner", "-loglevel", "error", "-i", path,
           "-vn", "-ac", "1", "-ar", str(ANALYSIS_RATE), "-f", "s16le", "-"]
    raw = subprocess.run(cmd, check=True, stdout=subprocess.PIPE).stdout
    return np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0


def peaks_for(samples, bars=BARS):
    n = len(samples)
    out = []
    for i in range(bars):
        a, b = int(i * n / bars), max(int((i + 1) * n / bars), int(i * n / bars) + 1)
        seg = samples[a:b]
        out.append(float(np.sqrt(np.mean(seg * seg))) if len(seg) else 0.0)
    arr = np.array(out)
    top = float(arr.max()) or 1.0
    shaped = np.clip((arr / top) ** 0.6 * 100.0, 6, 100)
    return [int(round(v)) for v in shaped]


def encode_mp3(src_wav, out_path):
    cmd = [FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-i", src_wav,
           "-vn", "-ac", "1", "-ar", "44100", "-c:a", "libmp3lame", "-b:a", BITRATE,
           "-map_metadata", "-1", "-id3v2_version", "0", "-write_xing", "1", out_path]
    subprocess.run(cmd, check=True)


def build(clips, out_dir, js_out, var_name, header):
    os.makedirs(out_dir, exist_ok=True)
    tmp_dir = os.path.join(out_dir, "_wav")
    os.makedirs(tmp_dir, exist_ok=True)
    js_sounds = []
    total_bytes = 0
    total_dur = 0.0
    for i, c in enumerate(clips):
        x = synthesize_clip(c, i)
        wav_path = os.path.join(tmp_dir, "%02d.wav" % (i + 1))
        write_wav(wav_path, x)
        out_name = "%02d-%s.mp3" % (i + 1, c["id"])
        out_path = os.path.join(out_dir, out_name)
        encode_mp3(wav_path, out_path)
        samples = decode_analysis(out_path)
        rms, peak = float(np.sqrt(np.mean(samples ** 2))), float(np.max(np.abs(samples)))
        dur = len(x) / SR
        total_bytes += os.path.getsize(out_path)
        total_dur += dur
        js_sounds.append({
            "id": c["id"],
            "title": c["title"],
            "place": c["place"],
            "placeId": c["placeId"],
            "instrument": c["instrument"],
            "when": c["when"],
            "credit": c["credit"],
            "desc": c["desc"],
            "src": "sounds/" + out_name,
            **({"ambient": True} if c.get("ambient") else {}),
            "duration": round(dur, 2),
            "peaks": peaks_for(samples),
        })
        print("%-26s %5.1fs  rms %6.1f dBFS  peak %6.1f dBFS  %5.1f KB" % (
            c["id"], dur, db(rms), db(peak), os.path.getsize(out_path) / 1024.0), flush=True)
    try:
        os.remove(os.path.join(tmp_dir, ".."))
    except Exception:
        pass
    try:
        for fn in os.listdir(tmp_dir):
            os.remove(os.path.join(tmp_dir, fn))
        os.rmdir(tmp_dir)
    except Exception:
        pass
    body = var_name + " = " + json.dumps(js_sounds, ensure_ascii=False, indent=2) + ";\n"
    with open(js_out, "w", encoding="utf-8") as f:
        f.write(header + body)
    print("TOTAL clips=%d duration=%.1fs size=%.2f MB -> %s" % (
        len(js_sounds), total_dur, total_bytes / 1e6, js_out), flush=True)


# ---------------------------------------------------------------- clips
CLIPS = [{'kind': 'ice',
  'id': 'inktomi-rays',
  'ambient': True,  # loops at 30% in background on startup
  'title': 'Inktomi Ice Rays',
  'place': 'Inktomi',
  'placeId': 'inktomi',
  'instrument': 'Procedural sonification · ice-shell shimmer',
  'when': 'Inktomi · 47 km ray crater',
  'credit': 'Original procedural sonification · not a NASA recording',
  'desc': 'Clear, glassy partials and soft sparkles sketch the bright icy rays radiating from Inktomi crater. A '
          'quiet pad keeps the texture open and cold. Original procedural sonification, synthesized offline — not a '
          'spacecraft recording.',
  'dur': 30,
  'seed': 5555,
  'scale': [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17],
  'root': 61.74,
  'partials': 14,
  'sparkles': 36},
 {'kind': 'event',
  'id': 'tirawa-boom',
  'title': 'Tirawa Basin Boom',
  'place': 'Tirawa',
  'placeId': 'tirawa',
  'instrument': 'Procedural sonification · impact boom & echoes',
  'when': 'Tirawa · ancient impact basin',
  'credit': 'Original procedural sonification · not a NASA recording',
  'desc': 'Two heavy, low booms with long rolling echoes imagine the ancient impacts that hollowed out Tirawa basin. '
          'Thin wind and distant chimes slowly return afterward. Original procedural sonification, synthesized '
          'offline — not a spacecraft recording.',
  'dur': 32,
  'seed': 5692,
  'scale': [0, 2, 3, 5, 7, 8, 10],
  'root': 61.74,
  'times': [2.6, 13.0]},
 {'kind': 'tectonic',
  'id': 'wispy-scarps',
  'title': 'Wispy Scarps',
  'place': 'Wispy Terrain',
  'placeId': 'wispy',
  'instrument': 'Procedural sonification · crustal stress model',
  'when': 'Wispy terrain · Kirinyaga Linea',
  'credit': 'Original procedural sonification · not a NASA recording',
  'desc': "Bending groans and fine grinding bursts imitate bright ice scarps pulling apart across Rhea's wispy "
          'terrain. The tempo is irregular, like cracks opening one after another. Original procedural sonification, '
          'synthesized offline — not a spacecraft recording.',
  'dur': 30,
  'seed': 5829,
  'scale': [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17],
  'root': 61.74,
  'groans': 8,
  'grinds': 6},
 {'kind': 'wind',
  'id': 'cassini-pass',
  'title': 'Cassini Pass',
  'place': 'Cassini Rhea Flybys',
  'placeId': 'cassini_rhea',
  'instrument': 'Procedural sonification · filtered wind model',
  'when': 'Rhea flybys · 2005–2013',
  'credit': 'Original procedural sonification · not a NASA recording',
  'desc': "A wide wind bed sweeps past with a drifting high whistle and light dust swells, evoking Cassini's close "
          "pass over Rhea's cratered plains. The gust builds mid-piece before settling. Original procedural "
          'sonification, synthesized offline — not a spacecraft recording.',
  'dur': 32,
  'seed': 5966,
  'scale': [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17],
  'root': 61.74,
  'whistle_semi': 31,
  'dust': 8},
 {'kind': 'drone',
  'id': 'mamaldi-dust',
  'title': 'Mamaldi Dust',
  'place': 'Mamaldi',
  'placeId': 'mamaldi',
  'instrument': 'Procedural sonification · sub-bass drone',
  'when': 'Mamaldi · ancient basin',
  'credit': 'Original procedural sonification · not a NASA recording',
  'desc': 'A low, grainy drone slowly turns beneath sparse bell tones, imagining dust and ancient crater rims around '
          'Mamaldi basin. The sound is soft-edged and spacious. Original procedural sonification, synthesized '
          'offline — not a spacecraft recording.',
  'dur': 34,
  'seed': 6103,
  'scale': [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17],
  'root': 61.74,
  'events': 6},
 {'kind': 'pulse',
  'id': 'puchou-chain',
  'title': 'Puchou Chain',
  'place': 'Puchou Catenae',
  'placeId': 'puchou',
  'instrument': 'Procedural sonification · pulse & sonar pings',
  'when': 'Puchou Catenae · crater chain',
  'credit': 'Original procedural sonification · not a NASA recording',
  'desc': 'A pulsing rhythm with sonar pings steps along like a train of impacts stitching Puchou Catenae across the '
          'surface. Each beat lands slightly differently. Original procedural sonification, synthesized offline — '
          'not a spacecraft recording.',
  'dur': 28,
  'seed': 6240,
  'scale': [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17],
  'root': 61.74,
  'beat': 1.2,
  'pattern': [1, 1, 0, 1, 0, 1, 1, 0],
  'motif': [0, 7, 3, 10, 12, 8, 15, 10],
  'octave': 3}]

HEADER = '/* Rhea Atlas — Ambient Sonifications.\n * GENERATED by scripts/build_sounds.py with original procedural synthesis\n * (numpy + ffmpeg). These clips are original offline sonifications, not\n * spacecraft recordings. Edit the clip list in the build script instead.\n */\n'

if __name__ == "__main__":
    HERE = os.path.dirname(os.path.abspath(__file__))
    ROOT = os.path.dirname(HERE)
    build(CLIPS, os.path.join(ROOT, "app", "src", "main", "assets", "sounds"),
          os.path.join(ROOT, "app", "src", "main", "assets", "js", "audio.js"),
          'window.RHEA_SOUNDS', HEADER)
