"""
Фирменные звуки АСОШ — записываются сюда заранее, в обычные mp3-файлы.

Раньше звуки профиля «АСОШ» каждый раз собирались на лету генератором
браузера. Теперь это наши собственные записи: звук рисуется здесь
(модель маримбы, стеклянного колокольчика, деревянного щелчка, «вжуха»),
проходит через «комнату» с эхом и сохраняется в public/sounds/asosh/*.mp3.
Приложение просто проигрывает готовые файлы.

Запуск:  pip install numpy scipy   (нужен ffmpeg с libmp3lame)
         python3 scripts/sounds/build_sounds.py
"""
from __future__ import annotations

import os
import subprocess
import tempfile
import wave

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "public", "sounds", "asosh")
rng = np.random.default_rng(2026)  # одинаковый «шум» при каждой сборке


def silence(sec):
    return np.zeros((int(SR * sec), 2))


def t_axis(sec):
    return np.arange(int(SR * sec)) / SR


def place(buf, snd, at):
    """Кладёт звук snd в буфер buf с момента at (сек), расширяя буфер при надобности."""
    start = int(at * SR)
    end = start + len(snd)
    if end > len(buf):
        buf = np.vstack([buf, np.zeros((end - len(buf), 2))])
    buf[start:end] += snd
    return buf


def pan(mono, p=0.0, width=0.0, detune_delay=0.0):
    """Стерео: p от -1 (лево) до 1 (право); width — лёгкая задержка одного канала."""
    l = mono * np.cos((p + 1) * np.pi / 4)
    r = mono * np.sin((p + 1) * np.pi / 4)
    if detune_delay:
        d = int(detune_delay * SR)
        r = np.concatenate([np.zeros(d), r[:-d]]) if d else r
    return np.stack([l, r], axis=1)


def lp(x, f, order=2):
    return sosfilt(butter(order, f, "low", fs=SR, output="sos"), x, axis=0)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, "high", fs=SR, output="sos"), x, axis=0)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], "band", fs=SR, output="sos"), x, axis=0)


# ------------------------------------------------------------------ инструменты

def endfade(x, sec=0.04):
    """Плавный конец ноты — без щелчка на обрыве."""
    n = min(len(x), int(sec * SR))
    x = x.copy()
    x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2
    return x


def marimba(freq, dur=1.2, vel=1.0):
    """Маримба: брусок с неровными обертонами (1 : 3.9 : 9.2) и стук мягкой колотушки."""
    t = t_axis(dur)
    modes = [(1.0, 1.0, 0.55), (3.93, 0.32, 0.16), (9.2, 0.08, 0.05), (2.0, 0.05, 0.3)]
    x = np.zeros_like(t)
    for mul, amp, dec in modes:
        f = freq * mul
        if f > SR / 2.2:
            continue
        d = dec * (600 / max(freq, 200)) ** 0.35  # низкие ноты звучат дольше
        x += amp * np.sin(2 * np.pi * f * t + rng.uniform(0, 0.3)) * np.exp(-t / d)
    # резонатор-трубка под бруском: чуть «гудит» основной тон
    x += 0.18 * np.sin(2 * np.pi * freq * t) * np.exp(-t / 0.9) * (1 - np.exp(-t / 0.02))
    # стук колотушки
    n = min(len(t), int(0.012 * SR))
    knock = rng.standard_normal(n) * np.exp(-np.arange(n) / (0.0025 * SR))
    knock = lp(knock, min(freq * 4, 9000))
    x[:n] += knock * 0.35
    attack = np.minimum(1, t / 0.0015)
    return endfade(x * attack * vel, 0.12)


def glass(freq, dur=2.0, vel=1.0):
    """Стеклянный колокольчик: чистый тон, обертоны как у челесты, долгий хвост."""
    t = t_axis(dur)
    modes = [(1.0, 1.0, 0.9), (2.0, 0.16, 0.45), (2.76, 0.12, 0.3), (5.4, 0.05, 0.12)]
    x = np.zeros_like(t)
    for mul, amp, dec in modes:
        f = freq * mul
        if f > SR / 2.2:
            continue
        # лёгкое биение, как у настоящего стекла
        x += amp * np.sin(2 * np.pi * f * t) * (1 + 0.04 * np.sin(2 * np.pi * 3.1 * t)) * np.exp(-t / dec)
    n = int(0.004 * SR)
    ping = hp(rng.standard_normal(n), 5000) * np.exp(-np.arange(n) / (0.0008 * SR))
    x[:n] += ping * 0.12
    return endfade(x * np.minimum(1, t / 0.002) * vel, 0.2)


def wood_tick(dur=0.05, center=3000, vel=1.0):
    """Деревянный щелчок клавиатуры."""
    t = t_axis(dur)
    noise = bp(rng.standard_normal(len(t)), center * 0.6, center * 1.6) * np.exp(-t / 0.004)
    body = np.sin(2 * np.pi * center * 0.62 * t) * np.exp(-t / 0.006)
    return endfade((noise * 0.8 + body * 0.5) * vel, 0.01)


def pop(f0=1150, f1=620, dur=0.09, vel=1.0):
    """Мягкий «поп» — как пузырёк."""
    t = t_axis(dur)
    f = f1 + (f0 - f1) * np.exp(-t / 0.012)
    phase = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(phase) * np.exp(-t / 0.022) * np.minimum(1, t / 0.001)
    return endfade(x * vel, 0.02)


def whoosh(dur=0.3, f_from=600, f_to=3500, vel=1.0):
    """«Вжух»: шум, через который проезжает фильтр."""
    n = int(dur * SR)
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    block = 256
    zi = None
    for i in range(0, n, block):
        k = i / n
        fc = f_from * (f_to / f_from) ** k
        sos = butter(2, [fc * 0.7, min(fc * 1.4, SR / 2.3)], "band", fs=SR, output="sos")
        seg = noise[i:i + block]
        if zi is None:
            from scipy.signal import sosfilt_zi
            zi = sosfilt_zi(sos) * 0
        y, zi = sosfilt(sos, seg, zi=zi)
        out[i:i + block] = y
    t = np.arange(n) / n
    env = np.sin(np.pi * np.minimum(1, t / 0.55) / 2) * (1 - t) ** 1.5
    return out * env * vel


def thud(freq=180, dur=0.2, vel=1.0):
    """Глухой стук «не то»."""
    t = t_axis(dur)
    f = freq * (1 + 0.25 * np.exp(-t / 0.01))
    phase = 2 * np.pi * np.cumsum(f) / SR
    x = (np.sin(phase) + 0.3 * np.sin(2 * phase)) * np.exp(-t / 0.06)
    return endfade(lp(x, 1200) * np.minimum(1, t / 0.002) * vel, 0.05)


def pad(freqs, dur=2.5, vel=1.0):
    """Тихая «подушка» аккорда под мелодией."""
    t = t_axis(dur)
    x = np.zeros_like(t)
    for i, f in enumerate(freqs):
        x += np.sin(2 * np.pi * f * t + i) + 0.2 * np.sin(4 * np.pi * f * t)
    env = np.minimum(1, t / 0.35) * np.exp(-np.maximum(0, t - 0.4) / 0.9)
    return endfade(lp(x * env, 2500) * vel / len(freqs), 0.3)


# ------------------------------------------------------------------ комната

def make_room(sec=1.3, damp=4000):
    n = int(sec * SR)
    t = np.arange(n) / SR
    ir = np.zeros((n, 2))
    for ch in range(2):
        noise = rng.standard_normal(n) * np.exp(-t / (sec / 5.5))
        ir[:, ch] = lp(noise, damp)
    ir[: int(0.008 * SR)] = 0  # предзадержка
    return ir / np.sqrt(np.sum(ir ** 2, axis=0))


ROOM = make_room()


def finish(x, wet=0.16, peak_db=-3.0, tail=0.4):
    """Эхо комнаты, нормировка громкости, плавное затухание в конце."""
    x = np.vstack([x, np.zeros((int(tail * SR), 2))])
    rev = np.stack([fftconvolve(x[:, c], ROOM[:, c])[: len(x)] for c in range(2)], axis=1)
    y = x + rev * wet
    y = hp(y, 60)
    # обрезаем тишину в конце
    level = np.max(np.abs(y), axis=1)
    above = np.where(level > 10 ** (-60 / 20) * np.max(level))[0]
    y = y[: above[-1] + 1] if len(above) else y
    fade = min(len(y), int(0.03 * SR))
    y[-fade:] *= np.linspace(1, 0, fade)[:, None]
    y = y / (np.max(np.abs(y)) + 1e-9) * 10 ** (peak_db / 20)
    return y


# ------------------------------------------------------------------ ноты

def note(name):
    names = {"C": -9, "D": -7, "E": -5, "F": -4, "G": -2, "A": 0, "B": 2}
    base = names[name[0]]
    rest = name[1:]
    if rest.startswith("#"):
        base += 1
        rest = rest[1:]
    octave = int(rest)
    return 440.0 * 2 ** ((base + (octave - 4) * 12) / 12)


def mar(n, dur=1.0, vel=1.0, p=0.0):
    return pan(marimba(note(n), dur, vel), p, detune_delay=0.0004)


def gls(n, dur=2.0, vel=1.0, p=0.0):
    return pan(glass(note(n), dur, vel), p, detune_delay=0.0007)


# ------------------------------------------------------------------ звуки

def s_click():
    return finish(pan(wood_tick(0.05, 3100), 0), wet=0.05, peak_db=-12, tail=0.05)


def s_nav():
    return finish(pan(pop(1150, 640), 0), wet=0.08, peak_db=-11, tail=0.08)


def s_settings():
    b = silence(0.12)
    b = place(b, pan(wood_tick(0.04, 2600), -0.15), 0)
    b = place(b, pan(wood_tick(0.04, 3700, 0.8), 0.15), 0.05)
    return finish(b, wet=0.05, peak_db=-12, tail=0.05)


def s_flip():
    b = pan(whoosh(0.16, 900, 3000), 0)
    return finish(b, wet=0.08, peak_db=-13, tail=0.05)


def s_coin():
    b = silence(0.1)
    b = place(b, mar("E6", 0.6, 0.9, -0.15), 0)
    b = place(b, mar("A6", 0.9, 1.0, 0.15), 0.085)
    return finish(b, peak_db=-7)


def s_star():
    b = silence(0.1)
    b = place(b, gls("G6", 1.2, 0.9, -0.2), 0)
    b = place(b, gls("C7", 1.5, 0.8, 0.2), 0.06)
    return finish(b, wet=0.2, peak_db=-8)


def s_combo():
    b = silence(0.1)
    for i, n in enumerate(["C6", "E6", "G6"]):
        b = place(b, mar(n, 0.6, 0.85 + i * 0.07, -0.3 + i * 0.3), i * 0.06)
    return finish(b, peak_db=-7)


def s_warn():
    """«Скоро звонок»: три мягкие ноты вниз."""
    b = silence(0.1)
    for i, n in enumerate(["G5", "E5", "C5"]):
        b = place(b, mar(n, 1.1, 1.0, 0.2 - i * 0.2), i * 0.17)
    b = place(b, gls("G6", 1.6, 0.25, 0), 0.0)
    return finish(b, peak_db=-4)


def s_bell():
    """Фирменный звонок АСОШ: перелив маримбы дважды, стекло и аккорд снизу."""
    line = ["C6", "G5", "E6", "D6", "G6"]
    b = silence(0.1)
    for r in range(2):
        for i, n in enumerate(line):
            vel = 1.0 if i < 4 else 1.1
            b = place(b, mar(n, 1.0, vel * (0.92 if r else 1.0), -0.35 + i * 0.17), r * 0.92 + i * 0.135)
    b = place(b, pan(pad([note("C4"), note("G4"), note("E5")], 3.2, 0.35), 0), 0.0)
    b = place(b, gls("C6", 2.6, 0.55, -0.25), 1.84)
    b = place(b, gls("G6", 2.6, 0.4, 0.25), 1.86)
    b = place(b, gls("E7", 2.2, 0.2, 0), 1.9)
    return finish(b, wet=0.22, peak_db=-2)


def s_pomodoro():
    b = silence(0.1)
    for i, n in enumerate(["C5", "E5", "G5", "C6"]):
        b = place(b, mar(n, 1.2, 1.0, -0.3 + i * 0.2), i * 0.14)
    b = place(b, gls("E6", 2.2, 0.5, 0.1), 0.56)
    b = place(b, pan(pad([note("C4"), note("G4")], 2.0, 0.3), 0), 0.0)
    return finish(b, wet=0.2, peak_db=-3)


def s_levelup():
    b = pan(whoosh(0.32, 500, 4200, 0.8), 0)
    for i, n in enumerate(["C6", "E6", "G6", "C7"]):
        b = place(b, gls(n, 1.6, 0.8, -0.3 + i * 0.2), 0.18 + i * 0.07)
    return finish(b, wet=0.2, peak_db=-5)


def s_victory():
    b = silence(0.1)
    for i, n in enumerate(["C5", "E5", "G5", "C6", "E6"]):
        b = place(b, mar(n, 1.0, 0.9 + i * 0.03, -0.4 + i * 0.2), i * 0.09)
    for n, p in (("C6", -0.3), ("G6", 0.3), ("C7", 0)):
        b = place(b, gls(n, 2.4, 0.5, p), 0.5)
    b = place(b, pan(pad([note("C4"), note("E4"), note("G4")], 2.4, 0.3), 0), 0.45)
    return finish(b, wet=0.22, peak_db=-3)


def s_gameover():
    b = silence(0.1)
    b = place(b, mar("E5", 1.0, 1.0, 0.15), 0)
    b = place(b, mar("C5", 1.4, 1.0, -0.15), 0.19)
    b = place(b, mar("C4", 1.4, 0.5, 0), 0.19)
    return finish(b, peak_db=-5)


def s_buzzer():
    b = silence(0.05)
    b = place(b, pan(thud(190, 0.16), -0.1), 0)
    b = place(b, pan(thud(168, 0.2), 0.1), 0.13)
    return finish(b, wet=0.06, peak_db=-5, tail=0.1)


SOUNDS = {
    "click": s_click, "nav": s_nav, "settings": s_settings, "flip": s_flip,
    "coin": s_coin, "star": s_star, "combo": s_combo, "warn": s_warn,
    "bell": s_bell, "pomodoro": s_pomodoro, "levelup": s_levelup,
    "victory": s_victory, "gameover": s_gameover, "buzzer": s_buzzer,
}


def save_mp3(name, y):
    pcm = (np.clip(y, -1, 1) * 32767).astype(np.int16)
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, name + ".wav")
        with wave.open(wav, "wb") as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        out = os.path.join(OUT, name + ".mp3")
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-codec:a", "libmp3lame", "-b:a", "128k",
             "-map_metadata", "-1", "-metadata", "title=ASOSH " + name, "-metadata", "artist=АСОШ", out],
            check=True,
        )
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    total = 0
    for name, fn in SOUNDS.items():
        y = fn()
        path = save_mp3(name, y)
        size = os.path.getsize(path)
        total += size
        print(f"{name:9s} {len(y) / SR:5.2f} с  {size / 1024:5.1f} КБ")
    print(f"всего {total / 1024:.0f} КБ -> {OUT}")


if __name__ == "__main__":
    main()
