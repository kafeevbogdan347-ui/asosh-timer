"""
Фирменный шрифт АСОШ — «ASOSH Display».

Каждая буква нарисована здесь же, в коде: скелет из линий и скруглённых углов
обводится пером постоянной толщины, концы штрихов срезаются ровно по линии
строки. Получается моноширинный по толщине «техно»-гротеск со скруглёнными
квадратными чашками — он нужен для заголовков и больших цифр таймера.

Строчные буквы — это капитель (те же буквы, но ниже), поэтому заголовок
«Расписание» выглядит как РАСПИСАНИЕ с маленькими буквами после первой.

Запуск:  pip install fonttools brotli shapely
         python3 scripts/font/build_font.py
Результат: public/fonts/asosh-display.woff2
"""
from __future__ import annotations

import math
import os
from dataclasses import dataclass, field

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from shapely.geometry import LinearRing, LineString, Polygon, MultiPolygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT_WOFF2 = os.path.join(ROOT, "public", "fonts", "asosh-display.woff2")
OUT_TTF = os.path.join(ROOT, "public", "fonts", "asosh-display.ttf")  # промежуточный, удаляется после сборки

UPM = 1000
CAP = 700          # высота прописных
SC = 520           # высота капители (строчные)
STROKE = 104       # толщина пера
SB = 46            # отступы по бокам буквы
DESC = 150         # хвосты Д, Ц, Щ, Q
DIGIT_W = 520      # ширина цифр (все одинаковые — таймер не «прыгает»)
TIMESTAMP = 3880000000  # фиксированная дата сборки (2026), чтобы файл не менялся без причины


# ---------------------------------------------------------------- геометрия

def fillet(pts, closed):
    """Скругляет углы. Точка — (x, y) или (x, y, радиус)."""
    n = len(pts)
    out = []
    for i, p in enumerate(pts):
        x, y = p[0], p[1]
        r = p[2] if len(p) > 2 else 0
        is_end = not closed and (i == 0 or i == n - 1)
        if r <= 0 or is_end:
            out.append((x, y))
            continue
        a = pts[(i - 1) % n]
        c = pts[(i + 1) % n]
        da = math.hypot(a[0] - x, a[1] - y)
        dc = math.hypot(c[0] - x, c[1] - y)
        ka = min(r, da * 0.5) / da
        kc = min(r, dc * 0.5) / dc
        p1 = (x + (a[0] - x) * ka, y + (a[1] - y) * ka)
        p2 = (x + (c[0] - x) * kc, y + (c[1] - y) * kc)
        # «суперэллипс»: кубическая кривая чуть полнее окружности
        k = 0.62
        c1 = (p1[0] + (x - p1[0]) * k, p1[1] + (y - p1[1]) * k)
        c2 = (p2[0] + (x - p2[0]) * k, p2[1] + (y - p2[1]) * k)
        steps = 14
        for s in range(steps + 1):
            t = s / steps
            mt = 1 - t
            bx = mt**3 * p1[0] + 3 * mt * mt * t * c1[0] + 3 * mt * t * t * c2[0] + t**3 * p2[0]
            by = mt**3 * p1[1] + 3 * mt * mt * t * c1[1] + 3 * mt * t * t * c2[1] + t**3 * p2[1]
            out.append((bx, by))
    return out


@dataclass
class Stroke:
    pts: list
    closed: bool = False
    width: float = STROKE
    clip: bool = True     # срезать по линии строки (False — для хвостов и надстрочных знаков)


@dataclass
class Box:
    """Рабочая область буквы: L/R/B/T — линии, по которым идёт середина пера."""
    ink_w: float
    h: float
    w: float = STROKE

    @property
    def L(self): return self.w / 2
    @property
    def R(self): return self.ink_w - self.w / 2
    @property
    def B(self): return self.w / 2
    @property
    def T(self): return self.h - self.w / 2
    @property
    def M(self): return self.h / 2
    @property
    def C(self): return self.ink_w / 2

    def X(self, f): return self.L + (self.R - self.L) * f
    def Y(self, f): return self.B + (self.T - self.B) * f

    @property
    def r(self):  # большое скругление: О, С, Э
        return min(self.R - self.L, self.T - self.B) * 0.46
    @property
    def rb(self):  # скругление чашек Б, В, Р, Ь
        return min(self.R - self.L, self.T - self.B) * 0.3


def stroke_geom(s: Stroke, h: float):
    pts = fillet(s.pts, s.closed)
    if s.closed:
        line = LinearRing(pts)
    else:
        line = LineString(pts)
    g = line.buffer(s.width / 2, cap_style="square", join_style="mitre", mitre_limit=2.4, quad_segs=10)
    if s.clip:
        g = g.intersection(box(-500, 0, 3000, h))
    return g


@dataclass
class Glyph:
    name: str
    ink_w: float
    strokes: list = field(default_factory=list)
    shapes: list = field(default_factory=list)   # готовые многоугольники (точки и т.п.)
    h: float = CAP
    sb: float = SB
    advance: float | None = None

    def geometry(self):
        parts = [stroke_geom(s, self.h) for s in self.strokes] + list(self.shapes)
        if not parts:
            return None
        return unary_union(parts).simplify(0.6)


def dot(cx, cy, size=STROKE):
    """Точка — квадратик со скруглёнными углами, как и вся буква."""
    s = size / 2 - 14
    return box(cx - s, cy - s, cx + s, cy + s).buffer(14, quad_segs=6)


# ---------------------------------------------------------------- буквы
# Каждая функция получает Box и возвращает список штрихов.
# Ширины даны для прописных; капитель — та же функция с меньшей высотой.

def S(*pts, closed=False, clip=True, w=STROKE):
    return Stroke(list(pts), closed=closed, clip=clip, width=w)


def g_A(b):
    return [S((b.L, b.B), (b.L, b.T, b.r), (b.R, b.T, b.r), (b.R, b.B)), S((b.L, b.Y(0.42)), (b.R, b.Y(0.42)))]

def g_B(b):
    x = b.X(0.86)
    return [S((b.L, b.M), (x, b.M, b.rb * 0.8), (x, b.T, b.rb * 0.8), (b.L, b.T), (b.L, b.B), (b.R, b.B, b.rb), (b.R, b.M, b.rb), (b.L, b.M))]

def g_C(b):
    return [S((b.R, b.T), (b.L, b.T, b.r), (b.L, b.B, b.r), (b.R, b.B))]

def g_D(b):
    return [S((b.L, b.B), (b.L, b.T), (b.R, b.T, b.r), (b.R, b.B, b.r), closed=True)]

def g_E(b):
    return [S((b.R, b.T), (b.L, b.T), (b.L, b.B), (b.R, b.B)), S((b.L, b.M), (b.X(0.82), b.M))]

def g_F(b):
    return [S((b.R, b.T), (b.L, b.T), (b.L, b.B)), S((b.L, b.M), (b.X(0.82), b.M))]

def g_G(b):
    return [S((b.R, b.T), (b.L, b.T, b.r), (b.L, b.B, b.r), (b.R, b.B, b.r * 0.6), (b.R, b.Y(0.48)), (b.X(0.5), b.Y(0.48)))]

def g_H(b):
    return [S((b.L, b.B), (b.L, b.T)), S((b.R, b.B), (b.R, b.T)), S((b.L, b.M), (b.R, b.M))]

def g_I(b):
    return [S((b.C, b.B), (b.C, b.T))]

def g_J(b):
    return [S((b.R, b.T), (b.R, b.B, b.r), (b.L, b.B, b.r), (b.L, b.Y(0.32)))]

def g_K(b):
    return [S((b.L, b.B), (b.L, b.T)), S((b.R, b.T), (b.X(0.1), b.M), (b.R, b.B))]

def g_L(b):
    return [S((b.L, b.T), (b.L, b.B), (b.R, b.B))]

def g_M(b):
    return [S((b.L, b.B), (b.L, b.T), (b.C, b.Y(0.38)), (b.R, b.T), (b.R, b.B))]

def g_N(b):
    return [S((b.L, b.B), (b.L, b.T), (b.R, b.B), (b.R, b.T))]

def g_O(b):
    return [S((b.L, b.B, b.r), (b.L, b.T, b.r), (b.R, b.T, b.r), (b.R, b.B, b.r), closed=True)]

def g_P(b):
    y = b.Y(0.44)
    return [S((b.L, b.B), (b.L, b.T), (b.R, b.T, b.rb), (b.R, y, b.rb), (b.L, y))]

def g_Q(b):
    return g_O(b) + [S((b.X(0.6), b.Y(0.28)), (b.R + b.w * 0.25, -b.w * 0.6), clip=False)]

def g_R(b):
    return g_P(b) + [S((b.X(0.45), b.Y(0.44)), (b.R, b.B))]

def g_S(b):
    r = b.rb
    return [S((b.R, b.T), (b.L, b.T, r), (b.L, b.M, r), (b.R, b.M, r), (b.R, b.B, r), (b.L, b.B))]

def g_T(b):
    return [S((b.L, b.T), (b.R, b.T)), S((b.C, b.T), (b.C, b.B))]

def g_U(b):
    return [S((b.L, b.T), (b.L, b.B, b.r), (b.R, b.B, b.r), (b.R, b.T))]

def g_V(b):
    return [S((b.L, b.h + 40), (b.C, b.B - 30), (b.R, b.h + 40))]

def g_W(b):
    return [S((b.L, b.h + 40), (b.X(0.25), b.B - 30), (b.C, b.Y(0.62)), (b.X(0.75), b.B - 30), (b.R, b.h + 40))]

def g_X(b):
    return [S((b.L, b.h + 30), (b.R, -30)), S((b.R, b.h + 30), (b.L, -30))]

def g_Y(b):
    return [S((b.L, b.h + 30), (b.C, b.Y(0.42))), S((b.R, b.h + 30), (b.C, b.Y(0.42))), S((b.C, b.Y(0.45)), (b.C, b.B))]

def g_Z(b):
    return [S((b.L, b.T), (b.R, b.T), (b.L, b.B), (b.R, b.B))]

# --- кириллица

def g_Be(b):  # Б
    y = b.Y(0.56)
    return [S((b.R, b.T), (b.L, b.T), (b.L, b.B), (b.R, b.B, b.rb), (b.R, y, b.rb), (b.L, y))]

def g_Ge(b):  # Г
    return [S((b.R, b.T), (b.L, b.T), (b.L, b.B))]

def g_De(b):  # Д
    d = DESC * b.h / CAP
    return [
        S((b.X(0.12), b.B), (b.X(0.2), b.T), (b.X(0.86), b.T), (b.X(0.86), b.B)),
        S((b.L, b.B), (b.R, b.B)),
        S((b.L, b.B), (b.L, -d), clip=False), S((b.R, b.B), (b.R, -d), clip=False),
    ]

def g_Zhe(b):  # Ж
    c = b.C
    return [S((c, b.B), (c, b.T)), S((b.L, b.T), (c - b.w * 0.6, b.M), (b.L, b.B)), S((b.R, b.T), (c + b.w * 0.6, b.M), (b.R, b.B))]

def g_Ze(b):  # З
    x = b.X(0.88)
    return [S((b.L, b.T), (x, b.T, b.rb * 0.8), (x, b.M, b.rb * 0.8), (b.X(0.32), b.M)), S((b.X(0.32), b.M), (b.R, b.M, b.rb), (b.R, b.B, b.rb), (b.L, b.B))]

def g_Ii(b):  # И
    return [S((b.L, b.T), (b.L, b.B), (b.R, b.T), (b.R, b.B))]

def g_El(b):  # Л
    return [S((b.L, b.B), (b.X(0.24), b.T), (b.R, b.T), (b.R, b.B))]

def g_Pe(b):  # П
    return [S((b.L, b.B), (b.L, b.T), (b.R, b.T), (b.R, b.B))]

def g_U_cyr(b):  # У
    y = b.Y(0.46)
    return [S((b.L, b.T), (b.L, y, b.rb), (b.R, y)), S((b.R, b.T), (b.R, b.B, b.rb), (b.L, b.B))]

def g_Ef(b):  # Ф
    return [S((b.C, b.B), (b.C, b.T)), S((b.L, b.Y(0.16), b.rb), (b.L, b.Y(0.84), b.rb), (b.R, b.Y(0.84), b.rb), (b.R, b.Y(0.16), b.rb), closed=True)]

def g_Tse(b):  # Ц
    d = DESC * b.h / CAP
    x = b.X(0.84)
    return [S((b.L, b.T), (b.L, b.B), (b.R, b.B)), S((x, b.T), (x, b.B)), S((b.R, b.B), (b.R, -d), clip=False)]

def g_Che(b):  # Ч
    y = b.Y(0.46)
    return [S((b.L, b.T), (b.L, y, b.rb), (b.R, y)), S((b.R, b.T), (b.R, b.B))]

def g_Sha(b):  # Ш
    return [S((b.L, b.T), (b.L, b.B), (b.R, b.B), (b.R, b.T)), S((b.C, b.B), (b.C, b.T))]

def g_Shcha(b):  # Щ
    d = DESC * b.h / CAP
    x = b.X(0.86)
    c = b.L + (x - b.L) / 2
    return [S((b.L, b.T), (b.L, b.B), (b.R, b.B)), S((x, b.B), (x, b.T)), S((c, b.B), (c, b.T)), S((b.R, b.B), (b.R, -d), clip=False)]

def soft(b, x0):  # чашка Ь, Ъ, Ы
    y = b.Y(0.56)
    return S((x0, b.T), (x0, b.B), (b.R, b.B, b.rb), (b.R, y, b.rb), (x0, y))

def g_Hard(b):  # Ъ
    x0 = b.X(0.3)
    return [S((b.L, b.T), (x0, b.T)), soft(b, x0)]

def g_Yery(b):  # Ы
    x = b.X(0.68)
    inner = Box(x + b.w / 2, b.h, b.w)
    return [soft(inner, b.L), S((b.R, b.B), (b.R, b.T))]

def g_Soft(b):  # Ь
    return [soft(b, b.L)]

def g_E_rev(b):  # Э
    return [S((b.L, b.T), (b.R, b.T, b.r), (b.R, b.B, b.r), (b.L, b.B)), S((b.X(0.36), b.M), (b.R, b.M))]

def g_Yu(b):  # Ю
    x = b.X(0.36)
    o = Box(b.R - x + b.w, b.h, b.w)
    strokes = [S((b.L, b.B), (b.L, b.T)), S((b.L, b.M), (x, b.M))]
    dx = x - o.L
    for s in g_O(o):
        s.pts = [(p[0] + dx,) + tuple(p[1:]) for p in s.pts]
        strokes.append(s)
    return strokes

def g_Ya(b):  # Я
    y = b.Y(0.44)
    return [S((b.R, b.B), (b.R, b.T), (b.L, b.T, b.rb), (b.L, y, b.rb), (b.R, y)), S((b.X(0.55), y), (b.L, b.B))]

def g_Schwa(b):  # Ә / Ə
    return [S((b.L, b.T), (b.R, b.T, b.r), (b.R, b.B, b.r), (b.L, b.B, b.r), (b.L, b.M), (b.R, b.M))]

def g_Ka_desc(b):  # Қ: К с хвостиком
    d = DESC * b.h / CAP
    return g_K(b) + [S((b.R, b.B), (b.R + b.w * 0.55, b.B), (b.R + b.w * 0.55, -d), clip=False)]

def g_En_desc(b):  # Ң
    d = DESC * b.h / CAP
    return g_H(b) + [S((b.R, b.B), (b.R + b.w * 0.55, b.B), (b.R + b.w * 0.55, -d), clip=False)]

def g_Che_desc(b):  # Ҷ
    d = DESC * b.h / CAP
    return g_Che(b) + [S((b.R, b.B), (b.R + b.w * 0.55, b.B), (b.R + b.w * 0.55, -d), clip=False)]

def g_Ha_desc(b):  # Ҳ
    d = DESC * b.h / CAP
    return g_X(b) + [S((b.R - b.w * 0.2, b.B), (b.R + b.w * 0.55, b.B), (b.R + b.w * 0.55, -d), clip=False)]

def g_Ghe_bar(b):  # Ғ
    x = b.X(0.18)
    return [S((b.R, b.T), (x, b.T), (x, b.B)), S((b.L - b.w * 0.2, b.M), (b.X(0.62), b.M))]

def g_Ka_bar(b):  # Ҡ (башкирская)
    x = b.X(0.3)
    return [S((b.L, b.T), (x, b.T), (x, b.B)), S((b.R, b.T), (b.X(0.36), b.M), (b.R, b.B))]

def g_O_bar(b):  # Ө
    return g_O(b) + [S((b.L, b.M), (b.R, b.M))]

def g_U_straight(b):  # Ү
    return [S((b.L, b.h + 30), (b.C, b.Y(0.42))), S((b.R, b.h + 30), (b.C, b.Y(0.42))), S((b.C, b.Y(0.45)), (b.C, b.B))]

def g_U_straight_bar(b):  # Ұ
    return g_U_straight(b) + [S((b.X(0.18), b.Y(0.3)), (b.X(0.82), b.Y(0.3)))]

def g_Shha(b):  # Һ
    y = b.Y(0.56)
    return [S((b.L, b.T), (b.L, b.B)), S((b.L, y), (b.R, y, b.rb), (b.R, b.B))]

def g_Dze_tail(b):  # Ҙ: З с хвостиком
    d = DESC * b.h / CAP
    return g_Ze(b) + [S((b.C, b.B), (b.C, -d), clip=False)]

def g_Es_tail(b):  # Ҫ: С с хвостиком
    d = DESC * b.h / CAP
    return g_C(b) + [S((b.C, b.B), (b.C, -d), clip=False)]


# --- цифры (одинаковая ширина)

def n0(b):
    # фирменный ноль: точка в центре, чтобы не путать с буквой О
    return g_O(b)

def n1(b):
    x = b.X(0.6)
    return [S((b.X(0.18), b.Y(0.76)), (x, b.T + b.w * 0.2), (x, b.B))]

def n2(b):
    return [S((b.L, b.T), (b.R, b.T, b.rb), (b.R, b.M, b.rb), (b.L, b.M, b.rb), (b.L, b.B), (b.R, b.B))]

def n3(b):
    x = b.X(0.9)
    return [S((b.L, b.T), (x, b.T, b.rb * 0.8), (x, b.M, b.rb * 0.8), (b.X(0.3), b.M)), S((b.X(0.3), b.M), (b.R, b.M, b.rb), (b.R, b.B, b.rb), (b.L, b.B))]

def n4(b):
    x = b.X(0.76)
    return [S((b.L, b.T), (b.L, b.Y(0.38)), (b.R, b.Y(0.38))), S((x, b.T), (x, b.B))]

def n5(b):
    return [S((b.R, b.T), (b.L, b.T), (b.L, b.M), (b.R, b.M, b.rb), (b.R, b.B, b.rb), (b.L, b.B))]

def n6(b):
    return [S((b.R, b.T), (b.L, b.T, b.rb), (b.L, b.B, b.rb), (b.R, b.B, b.rb), (b.R, b.M, b.rb), (b.L, b.M))]

def n7(b):
    return [S((b.L, b.T), (b.R, b.T), (b.X(0.32), -20))]

def n8(b):
    top = [S((b.X(0.06), b.M, b.rb * 0.8), (b.X(0.06), b.T, b.rb * 0.8), (b.X(0.94), b.T, b.rb * 0.8), (b.X(0.94), b.M, b.rb * 0.8), closed=True)]
    bot = [S((b.L, b.B, b.rb), (b.L, b.M, b.rb), (b.R, b.M, b.rb), (b.R, b.B, b.rb), closed=True)]
    return top + bot

def n9(b):
    return [S((b.L, b.B), (b.R, b.B, b.rb), (b.R, b.T, b.rb), (b.L, b.T, b.rb), (b.L, b.M, b.rb), (b.R, b.M))]


# ---------------------------------------------------------------- надстрочные знаки

def acc_dots(cx, top, h):
    """Две точки (Ё, Ö, Ü)."""
    y = top + 70 * h / CAP + 46
    gap = 70
    return [dot(cx - gap, y, 92), dot(cx + gap, y, 92)]

def acc_dot(cx, top, h):
    return [dot(cx, top + 70 * h / CAP + 46, 96)]

def acc_breve(cx, top, h):
    y0 = top + 60
    return [S((cx - 120, y0 + 110), (cx - 120, y0, 60), (cx + 120, y0, 60), (cx + 120, y0 + 110), clip=False, w=STROKE * 0.72)]

def acc_macron(cx, top, h):
    y = top + 90
    return [S((cx - 130, y), (cx + 130, y), clip=False, w=STROKE * 0.72)]

def acc_caron_breve(cx, top, h):  # Ğ — та же дужка
    return acc_breve(cx, top, h)

def acc_cedilla(cx, top, h):
    return [S((cx, 0), (cx, -70), (cx - 70, -150), clip=False, w=STROKE * 0.72)]


# ---------------------------------------------------------------- состав набора
# (имя, символ прописной, символ строчной или None, функция, ширина, надстрочный знак)

LETTERS = [
    ("A", "A", "a", g_A, 560), ("B", "B", "b", g_B, 540), ("C", "C", "c", g_C, 520), ("D", "D", "d", g_D, 560),
    ("E", "E", "e", g_E, 470), ("F", "F", "f", g_F, 460), ("G", "G", "g", g_G, 560), ("H", "H", "h", g_H, 560),
    ("I", "I", None, g_I, STROKE), ("J", "J", "j", g_J, 470), ("K", "K", "k", g_K, 540), ("L", "L", "l", g_L, 450),
    ("M", "M", "m", g_M, 700), ("N", "N", "n", g_N, 580), ("O", "O", "o", g_O, 580), ("P", "P", "p", g_P, 520),
    ("Q", "Q", "q", g_Q, 580), ("R", "R", "r", g_R, 540), ("S", "S", "s", g_S, 520), ("T", "T", "t", g_T, 520),
    ("U", "U", "u", g_U, 560), ("V", "V", "v", g_V, 580), ("W", "W", "w", g_W, 820), ("X", "X", "x", g_X, 560),
    ("Y", "Y", "y", g_Y, 560), ("Z", "Z", "z", g_Z, 500),
    # кириллица
    ("uni0410", "А", "а", g_A, 560), ("uni0411", "Б", "б", g_Be, 530), ("uni0412", "В", "в", g_B, 540),
    ("uni0413", "Г", "г", g_Ge, 450), ("uni0414", "Д", "д", g_De, 610), ("uni0415", "Е", "е", g_E, 470),
    ("uni0416", "Ж", "ж", g_Zhe, 780), ("uni0417", "З", "з", g_Ze, 510), ("uni0418", "И", "и", g_Ii, 580),
    ("uni041A", "К", "к", g_K, 540), ("uni041B", "Л", "л", g_El, 580), ("uni041C", "М", "м", g_M, 700),
    ("uni041D", "Н", "н", g_H, 560), ("uni041E", "О", "о", g_O, 580), ("uni041F", "П", "п", g_Pe, 560),
    ("uni0420", "Р", "р", g_P, 520), ("uni0421", "С", "с", g_C, 520), ("uni0422", "Т", "т", g_T, 520),
    ("uni0423", "У", "у", g_U_cyr, 540), ("uni0424", "Ф", "ф", g_Ef, 700), ("uni0425", "Х", "х", g_X, 560),
    ("uni0426", "Ц", "ц", g_Tse, 600), ("uni0427", "Ч", "ч", g_Che, 520), ("uni0428", "Ш", "ш", g_Sha, 740),
    ("uni0429", "Щ", "щ", g_Shcha, 800), ("uni042A", "Ъ", "ъ", g_Hard, 640), ("uni042B", "Ы", "ы", g_Yery, 720),
    ("uni042C", "Ь", "ь", g_Soft, 520), ("uni042D", "Э", "э", g_E_rev, 520), ("uni042E", "Ю", "ю", g_Yu, 800),
    ("uni042F", "Я", "я", g_Ya, 540),
    # буквы языков приложения (казахский, башкирский, таджикский, киргизский, белорусский)
    ("uni04D8", "Ә", "ә", g_Schwa, 560), ("uni0492", "Ғ", "ғ", g_Ghe_bar, 480), ("uni049A", "Қ", "қ", g_Ka_desc, 560),
    ("uni04A2", "Ң", "ң", g_En_desc, 580), ("uni04E8", "Ө", "ө", g_O_bar, 580), ("uni04B0", "Ұ", "ұ", g_U_straight_bar, 560),
    ("uni04AE", "Ү", "ү", g_U_straight, 560), ("uni04BA", "Һ", "һ", g_Shha, 520), ("uni0498", "Ҙ", "ҙ", g_Dze_tail, 510),
    ("uni04A0", "Ҡ", "ҡ", g_Ka_bar, 600), ("uni04AA", "Ҫ", "ҫ", g_Es_tail, 520), ("uni04B2", "Ҳ", "ҳ", g_Ha_desc, 580),
    ("uni04B6", "Ҷ", "ҷ", g_Che_desc, 540), ("uni0406", "І", "і", g_I, STROKE), ("uni018F", "Ə", "ə", g_Schwa, 560),
]

# составные буквы: (имя, прописная, строчная, основа-функция, ширина, знак)
ACCENTED = [
    ("uni0401", "Ё", "ё", g_E, 470, acc_dots), ("uni0419", "Й", "й", g_Ii, 580, acc_breve),
    ("uni040E", "Ў", "ў", g_U_cyr, 540, acc_breve), ("uni04E2", "Ӣ", "ӣ", g_Ii, 580, acc_macron),
    ("uni04EE", "Ӯ", "ӯ", g_U_cyr, 540, acc_macron), ("uni0407", "Ї", "ї", g_I, STROKE, acc_dots),
    ("Odieresis", "Ö", "ö", g_O, 580, acc_dots), ("Udieresis", "Ü", "ü", g_U, 560, acc_dots),
    ("Gbreve", "Ğ", "ğ", g_G, 560, acc_caron_breve), ("Idotaccent", "İ", None, g_I, STROKE, acc_dot),
    ("Ccedilla", "Ç", "ç", g_C, 520, acc_cedilla), ("Scedilla", "Ş", "ş", g_S, 520, acc_cedilla),
]

DIGITS = [("zero", n0), ("one", n1), ("two", n2), ("three", n3), ("four", n4),
          ("five", n5), ("six", n6), ("seven", n7), ("eight", n8), ("nine", n9)]


def sc_box(width):
    """Капитель: та же буква ниже и чуть уже."""
    return Box(max(STROKE, width * 0.88), SC)


def make_letter(name, func, width, h=CAP, accent=None):
    b = Box(width, h) if h == CAP else sc_box(width)
    g = Glyph(name, b.ink_w, func(b), h=h)
    if accent:
        for item in accent(b.C, h, h):
            if isinstance(item, Stroke):
                g.strokes.append(item)
            else:
                g.shapes.append(item)
    return g


# ---------------------------------------------------------------- знаки препинания

def punctuation():
    out = []
    w = STROKE

    def P(name, ch, ink_w, strokes=(), shapes=(), sb=SB, advance=None):
        g = Glyph(name, ink_w, list(strokes), list(shapes), sb=sb, advance=advance)
        out.append((g, ch))

    b = Box(w, CAP)
    P("period", ".", w, shapes=[dot(w / 2, w / 2)], sb=60)
    P("comma", ",", w, strokes=[S((w * 0.7, w), (w * 0.7, 0), (0, -150), clip=False)], sb=60)
    P("colon", ":", w, shapes=[dot(w / 2, w / 2), dot(w / 2, CAP * 0.62)], sb=70)
    P("semicolon", ";", w, strokes=[S((w * 0.7, w), (w * 0.7, 0), (0, -150), clip=False)], shapes=[dot(w / 2, CAP * 0.62)], sb=70)
    P("exclam", "!", w, strokes=[S((w / 2, CAP * 0.32), (w / 2, b.T))], shapes=[dot(w / 2, w / 2)], sb=64)
    qb = Box(440, CAP)
    P("question", "?", 440, strokes=[S((qb.L, qb.T), (qb.R, qb.T, qb.rb), (qb.R, qb.Y(0.56), qb.rb), (qb.C, qb.Y(0.56)), (qb.C, CAP * 0.3))],
      shapes=[dot(qb.C, w / 2)])
    P("hyphen", "-", 300, strokes=[S((w / 2, CAP * 0.42), (300 - w / 2, CAP * 0.42))])
    P("endash", "–", 480, strokes=[S((w / 2, CAP * 0.42), (480 - w / 2, CAP * 0.42))])
    P("emdash", "—", 860, strokes=[S((w / 2, CAP * 0.42), (860 - w / 2, CAP * 0.42))])
    P("underscore", "_", 520, strokes=[S((w / 2, -90), (520 - w / 2, -90), clip=False)])
    pb = Box(250, CAP)
    P("parenleft", "(", 250, strokes=[S((pb.R, 820), (pb.L, 820, 150), (pb.L, -110, 150), (pb.R, -110), clip=False)])
    P("parenright", ")", 250, strokes=[S((pb.L, 820), (pb.R, 820, 150), (pb.R, -110, 150), (pb.L, -110), clip=False)])
    P("bracketleft", "[", 230, strokes=[S((pb.R, 820), (pb.L, 820), (pb.L, -110), (pb.R, -110), clip=False)])
    P("bracketright", "]", 230, strokes=[S((pb.L - 20, 820), (pb.R - 20, 820), (pb.R - 20, -110), (pb.L - 20, -110), clip=False)])

    def chev(x0, right, size=190, y=CAP * 0.42):
        if right:
            return S((x0, y + size * 0.85), (x0 + size * 0.85, y), (x0, y - size * 0.85), clip=False, w=w * 0.86)
        return S((x0 + size * 0.85, y + size * 0.85), (x0, y), (x0 + size * 0.85, y - size * 0.85), clip=False, w=w * 0.86)

    P("guillemotleft", "«", 430, strokes=[chev(50, False), chev(230, False)])
    P("guillemotright", "»", 430, strokes=[chev(50, True), chev(230, True)])
    P("quotedbl", '"', 280, strokes=[S((w / 2, CAP), (w / 2, CAP - 230)), S((280 - w / 2, CAP), (280 - w / 2, CAP - 230))])
    P("quotesingle", "'", w, strokes=[S((w / 2, CAP), (w / 2, CAP - 230))])
    P("quoteright", "’", w, strokes=[S((w / 2, CAP), (w / 2, CAP - 200))])
    P("quotedblleft", "“", 280, strokes=[S((w / 2, CAP), (w / 2, CAP - 200)), S((280 - w / 2, CAP), (280 - w / 2, CAP - 200))])
    P("quotedblright", "”", 280, strokes=[S((w / 2, CAP), (w / 2, CAP - 200)), S((280 - w / 2, CAP), (280 - w / 2, CAP - 200))])
    P("slash", "/", 400, strokes=[S((w / 2, -60), (400 - w / 2, CAP + 60), clip=False)])
    P("plus", "+", 460, strokes=[S((w / 2, CAP * 0.42), (460 - w / 2, CAP * 0.42)), S((230, CAP * 0.42 - 180), (230, CAP * 0.42 + 180))])
    P("equal", "=", 460, strokes=[S((w / 2, CAP * 0.28), (460 - w / 2, CAP * 0.28)), S((w / 2, CAP * 0.56), (460 - w / 2, CAP * 0.56))])
    P("asterisk", "*", 400, strokes=[S((200, CAP - 60), (200, CAP - 330)),
                                     S((80, CAP - 120), (320, CAP - 270), w=w * 0.8), S((320, CAP - 120), (80, CAP - 270), w=w * 0.8)])
    P("degree", "°", 260, strokes=[S((60, CAP - 200, 70), (60, CAP - 60, 70), (200, CAP - 60, 70), (200, CAP - 200, 70), closed=True, w=w * 0.7)])
    # %: две «нолика» и косая
    pc = []
    o1 = Box(220, 300, w * 0.8)
    pc.append(S((o1.L, 400 + o1.B, 80), (o1.L, 400 + o1.T, 80), (o1.R, 400 + o1.T, 80), (o1.R, 400 + o1.B, 80), closed=True, w=w * 0.8))
    pc.append(S((480 + o1.L, o1.B, 80), (480 + o1.L, o1.T, 80), (480 + o1.R, o1.T, 80), (480 + o1.R, o1.B, 80), closed=True, w=w * 0.8))
    pc.append(S((120, -20), (580, CAP + 20), w=w * 0.85))
    P("percent", "%", 700, strokes=pc)
    # №
    nb = Box(560, CAP)
    numero = g_N(nb)
    ob = Box(200, 300, w * 0.75)
    numero.append(S((620 + ob.L, 360 + ob.B, 70), (620 + ob.L, 360 + ob.T, 70), (620 + ob.R, 360 + ob.T, 70), (620 + ob.R, 360 + ob.B, 70), closed=True, w=w * 0.75))
    numero.append(S((620, 200), (820, 200), w=w * 0.75))
    P("numero", "№", 820, strokes=numero)
    P("numbersign", "#", 560, strokes=[S((60, CAP * 0.3), (500, CAP * 0.3), w=w * 0.85), S((60, CAP * 0.66), (500, CAP * 0.66), w=w * 0.85),
                                        S((200, 0), (200, CAP), w=w * 0.85), S((380, 0), (380, CAP), w=w * 0.85)])
    P("ellipsis", "…", 3 * w + 2 * 70, shapes=[dot(w / 2, w / 2), dot(w * 1.5 + 70, w / 2), dot(w * 2.5 + 140, w / 2)])
    P("periodcentered", "·", w, shapes=[dot(w / 2, CAP * 0.42)], sb=60)
    P("bullet", "•", 180, shapes=[box(0, CAP * 0.42 - 90, 180, CAP * 0.42 + 90).buffer(0)], sb=60)
    return out


# ---------------------------------------------------------------- сборка

def draw(glyph: Glyph):
    pen = TTGlyphPen(None)
    geom = glyph.geometry()
    if geom is None or geom.is_empty:
        return pen.glyph(), 0, 0
    polys = [geom] if isinstance(geom, Polygon) else [p for p in getattr(geom, "geoms", []) if isinstance(p, Polygon)]
    minx = min(p.bounds[0] for p in polys)
    # прижимаем рисунок к левому отступу
    dx = glyph.sb - minx

    def ring(coords):
        pts = [(round(x + dx), round(y)) for x, y in list(coords)[:-1]]
        clean = []
        for p in pts:
            if not clean or clean[-1] != p:
                clean.append(p)
        if len(clean) >= 2 and clean[0] == clean[-1]:
            clean.pop()
        if len(clean) < 3:
            return
        pen.moveTo(clean[0])
        for p in clean[1:]:
            pen.lineTo(p)
        pen.closePath()

    for p in polys:
        p = orient(p, sign=-1.0)  # TrueType: внешний контур по часовой
        ring(p.exterior.coords)
        for hole in p.interiors:
            ring(hole.coords)
    maxx = max(p.bounds[2] for p in polys)
    ink = maxx - minx
    adv = glyph.advance if glyph.advance is not None else round(ink + 2 * glyph.sb)
    if glyph.advance is not None:
        # цифры: рисунок по центру фиксированной ширины
        shift = (glyph.advance - ink) / 2 - glyph.sb
        pen2 = TTGlyphPen(None)
        dx2 = dx + shift
        for p in polys:
            p = orient(p, sign=-1.0)
            for coords in [p.exterior.coords] + [h.coords for h in p.interiors]:
                pts = [(round(x + dx2), round(y)) for x, y in list(coords)[:-1]]
                clean = []
                for q in pts:
                    if not clean or clean[-1] != q:
                        clean.append(q)
                if len(clean) < 3:
                    continue
                pen2.moveTo(clean[0])
                for q in clean[1:]:
                    pen2.lineTo(q)
                pen2.closePath()
        return pen2.glyph(), adv, round(dx2 + minx)
    return pen.glyph(), adv, round(glyph.sb)


def build():
    glyphs: dict[str, Glyph] = {}
    cmap: dict[int, str] = {}

    def add(g: Glyph, *chars):
        glyphs[g.name] = g
        for ch in chars:
            if ch:
                cmap[ord(ch)] = g.name

    for name, up, low, func, width in LETTERS:
        add(make_letter(name, func, width), up)
        if low:
            add(make_letter(name + ".sc", func, width, h=SC), low)
    # ı (турецкая без точки) и i — капитель I
    add(make_letter("I.sc", g_I, STROKE, h=SC), "i", "ı")

    for name, up, low, func, width, acc in ACCENTED:
        add(make_letter(name, func, width, accent=acc), up)
        if low:
            add(make_letter(name + ".sc", func, width, h=SC, accent=acc), low)

    for name, func in DIGITS:
        b = Box(DIGIT_W - 2 * SB - 40, CAP)
        g = Glyph(name, b.ink_w, func(b), advance=DIGIT_W)
        if name == "zero":
            g.shapes.append(dot(b.C, CAP / 2, 92))
        add(g, chr(ord("0") + DIGITS.index((name, func))))

    for g, ch in punctuation():
        add(g, ch)

    order = [".notdef", "space", "nbspace"] + list(glyphs.keys())
    fb = FontBuilder(UPM, isTTF=True)
    fb.setupGlyphOrder(order)
    cmap[0x20] = "space"
    cmap[0xA0] = "nbspace"
    cmap[0x2009] = "space"
    fb.setupCharacterMap(cmap)

    tt_glyphs = {}
    metrics = {}
    # .notdef — пустой прямоугольник
    pen = TTGlyphPen(None)
    for pts in ([(50, 0), (50, 700), (450, 700), (450, 0)], [(110, 60), (390, 60), (390, 640), (110, 640)]):
        pen.moveTo(pts[0])
        for p in pts[1:]:
            pen.lineTo(p)
        pen.closePath()
    tt_glyphs[".notdef"] = pen.glyph()
    metrics[".notdef"] = (500, 50)
    for sp in ("space", "nbspace"):
        tt_glyphs[sp] = TTGlyphPen(None).glyph()
        metrics[sp] = (250, 0)

    for name, g in glyphs.items():
        glyph, adv, lsb = draw(g)
        tt_glyphs[name] = glyph
        metrics[name] = (adv, lsb)

    fb.setupGlyf(tt_glyphs)
    # lsb пересчитывается fontTools по реальным границам
    glyf = fb.font["glyf"]
    hmtx = {}
    for name in order:
        gl = glyf[name]
        gl.recalcBounds(glyf)
        hmtx[name] = (metrics[name][0], getattr(gl, "xMin", 0) if gl.numberOfContours else 0)
    fb.setupHorizontalMetrics(hmtx)
    asc, desc = 940, -260
    fb.setupHorizontalHeader(ascent=asc, descent=desc, lineGap=0)
    fam = "ASOSH Display"
    fb.setupNameTable({
        "familyName": fam,
        "styleName": "Bold",
        "uniqueFontIdentifier": "ASOSH Display Bold 1.0",
        "fullName": "ASOSH Display Bold",
        "psName": "ASOSHDisplay-Bold",
        "version": "Version 1.000",
        "copyright": "Шрифт АСОШ, нарисован для приложения «АСОШ таймер»",
        "designer": "Команда АСОШ",
        "description": "Фирменный шрифт заголовков и цифр таймера АСОШ",
    })
    fb.setupOS2(
        sTypoAscender=asc, sTypoDescender=desc, sTypoLineGap=0,
        usWinAscent=asc + 20, usWinDescent=-desc + 20,
        sxHeight=SC, sCapHeight=CAP, usWeightClass=800, fsSelection=0x20 | 0x80,
        achVendID="ASOS", fsType=0,
    )
    fb.setupPost()
    fb.setupHead(unitsPerEm=UPM, fontRevision=1.0, macStyle=1, created=TIMESTAMP, modified=TIMESTAMP)
    fb.font["OS/2"].version = 4
    add_kerning(fb, glyphs, cmap)
    fb.font["OS/2"].ulUnicodeRange1 = (1 << 0) | (1 << 1) | (1 << 9)  # Latin, Latin-1, Cyrillic
    os.makedirs(os.path.dirname(OUT_WOFF2), exist_ok=True)
    fb.save(OUT_TTF)
    f = TTFont(OUT_TTF)
    f.flavor = "woff2"
    f.save(OUT_WOFF2)
    os.remove(OUT_TTF)
    print(f"глифов: {len(order)}, символов: {len(cmap)}")
    print(f"woff2: {os.path.getsize(OUT_WOFF2)} байт -> {OUT_WOFF2}")


def add_kerning(fb, glyphs, cmap):
    """Немного кернинга для частых пар, чтобы заголовки не «разваливались»."""
    from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
    def names(chars):
        out = set()
        for c in chars:
            for ch in (c, c.lower()):
                if ord(ch) in cmap:
                    out.add(cmap[ord(ch)])
        return sorted(out)
    rounds = names("ОСЭQOCG")
    lines = ["languagesystem DFLT dflt;", "languagesystem cyrl dflt;", "languagesystem latn dflt;", "feature kern {"]
    lines.append(f"  pos [{' '.join(names('ГТTF'))}] [{' '.join(names('АAДЛ.,'))}] -60;")
    lines.append(f"  pos [{' '.join(names('PР'))}] [{' '.join(names('.,'))}] -60;")
    lines.append(f"  pos [{' '.join(names('ЛДAА'))}] [{' '.join(names('ТTVYWУЧ'))}] -30;")
    lines.append(f"  pos [{' '.join(names('LЬ'))}] [{' '.join(names('ТTVYW'))}] -50;")
    lines.append(f"  pos [{' '.join(names('ТTГ'))}] [{' '.join(rounds)}] -20;")
    lines.append("} kern;")
    addOpenTypeFeaturesFromString(fb.font, "\n".join(lines))


if __name__ == "__main__":
    build()
