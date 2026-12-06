# Original light comedic military march for the Baychimo Ghost Ship short, composed and synthesized here (Bb major, 120 bpm:
# one quarter note = one footfall). Same theme/instruments as the house march (shared band sound), retimed to the
# Baychimo picture: hook tutti | setting march | action march (trapped/walk/free/grabbed/plane) | snare roll into a
# DEAD STOP at 28.091 as the blizzard clears and the ship is gone | silence through luckily/unluckily/found/abandoned |
# warm return on 'why' (40.928) | music-box toy-boat analogy (42.522) | soft march for decades of sightings |
# lazy swung callback from 'nobody has found her since' (60.949).
import numpy as np
from dsp import SR, ns, rng, pan, place, fades, dbg, make_ir, convolve_st, integrated, lp, hp
import instruments as I
import timeline as T

N = ns(T.DUR)
Q = 0.5  # quarter note (s)

# theme A: (bar, beat, length in quarters, midi)  - whistle / fife register
THEME = [
    (1, 0, 1, 82), (1, 1, .75, 82), (1, 1.75, .25, 84), (1, 2, 1, 86), (1, 3, 1, 82),
    (2, 0, 1, 77), (2, 1, .5, 79), (2, 1.5, .5, 81), (2, 2, 1, 82), (2, 3.5, .5, 77),
    (3, 0, .75, 79), (3, .75, .25, 81), (3, 1, .5, 82), (3, 1.5, .5, 79), (3, 2, 1, 87), (3, 3, .5, 86), (3, 3.5, .5, 84),
    (4, 0, 2, 84), (4, 3.5, .5, 77),
    (5, 0, 1, 82), (5, 1, .75, 82), (5, 1.75, .25, 84), (5, 2, 1, 86), (5, 3, 1, 89),
    (6, 0, .5, 87), (6, .5, .5, 86), (6, 1, .5, 84), (6, 1.5, .5, 82), (6, 2, 1, 81), (6, 3, .5, 82), (6, 3.5, .5, 84),
    (7, 0, .75, 86), (7, .75, .25, 84), (7, 1, .5, 82), (7, 1.5, .5, 81), (7, 2, 1, 79), (7, 3, 1, 84),
    (8, 0, 1, 82), (8, 1, .5, 77), (8, 1.5, .5, 74), (8, 2, 1, 70),
]
PICKUP3 = [(0, 2.5, .5, 74), (0, 3, .5, 75), (0, 3.5, .5, 77)]
CHB = {1: ["Bb"] * 4, 2: ["F", "F", "Bb", "Bb"], 3: ["Cm", "Cm", "Eb", "Eb"], 4: ["F7"] * 4, 5: ["Bb"] * 4,
       6: ["Eb", "Eb", "F", "F"], 7: ["Gm", "Gm", "Cm", "F7"], 8: ["Bb"] * 4}
CH = {
    "Bb": dict(oom=(34, 41), pah=[53, 58, 62], hi=[58, 62, 65]),
    "F": dict(oom=(41, 36), pah=[53, 57, 60], hi=[57, 60, 65]),
    "F7": dict(oom=(41, 36), pah=[51, 57, 60], hi=[57, 60, 63]),
    "Cm": dict(oom=(36, 43), pah=[55, 60, 63], hi=[60, 63, 67]),
    "Eb": dict(oom=(39, 46), pah=[55, 58, 63], hi=[58, 63, 67]),
    "Gm": dict(oom=(43, 38), pah=[55, 58, 62], hi=[58, 62, 67]),
    "F#o7": dict(oom=(42, 42), pah=[54, 57, 60, 63], hi=[57, 60, 63]),
    "G#o7": dict(oom=(44, 44), pah=[56, 59, 62, 65], hi=[59, 62, 65]),
}
F = I.m2f



def swingb(b):
    fl = np.floor(b)
    fr_ = b - fl
    return fl + (2 / 3 if fr_ in (0.5, 0.75) else (1 / 3 if fr_ == 0.25 else fr_))


def theme(t_bar1, bars=range(1, 9), transpose=0, pickup=False, swing=False, late=0.0):
    ev = []
    for (b, beat, d, m) in THEME + (PICKUP3 if pickup else []):
        if b == 0 and not pickup:
            continue
        if b != 0 and b not in bars:
            continue
        bb = swingb(beat) if swing else beat
        ev.append((t_bar1 + (b - 1) * 4 * Q + bb * Q + late, d * Q, m + transpose))
    return sorted(ev)


class Band:
    def __init__(self):
        self.tr = {}
        self.send = {}
        self.cues = []

    def track(self, name, send):
        if name not in self.tr:
            self.tr[name] = np.zeros((2, N))
            self.send[name] = send
        return self.tr[name]

    def add(self, name, x, t, p=0.0, g=1.0, send=0.15):
        buf = self.track(name, send)
        place(buf, pan(x, p) if np.ndim(x) == 1 else x, t, g)


R = rng(2021)


def _r():
    return rng(int(R.integers(1 << 30)))


def oompah(b, t_bar, chords, vel=0.6, every=True, pah_vel=0.4, bounce=False, pah=True):
    """tuba on the beats (root/fifth alternating) + after-beat horns on the &s; bounce = octave eighths"""
    for beat in range(4):
        c = CH[chords[beat]]
        t = t_bar + beat * Q
        if bounce:
            lo = c["oom"][0] if c["oom"][0] >= 36 else c["oom"][0] + 12
            b.add("tuba", I.brass(F(lo), 0.2, vel, _r(), "tuba", scoop=-30), t, -0.1)
            b.add("tuba", I.brass(F(lo + 12), 0.16, vel * 0.85, _r(), "tuba", scoop=-45), t + Q / 2, -0.1)
        elif every or beat in (0, 2):
            m = c["oom"][beat % 2] if every else c["oom"][0 if beat == 0 else 1]
            b.add("tuba", I.brass(F(m), 0.3, vel * (1.0 if beat in (0, 2) else 0.88), _r(), "tuba"), t, -0.1)
        if pah:
            if every:
                for k, m in enumerate(c["pah"]):
                    b.add("pah", I.brass(F(m), 0.15, pah_vel, _r(), "horn", scoop=-12), t + Q / 2 + 0.004 * k, 0.32 - 0.12 * k)
            elif beat in (1, 3):
                for k, m in enumerate(c["pah"]):
                    b.add("pah", I.brass(F(m), 0.17, pah_vel, _r(), "horn", scoop=-12), t + 0.004 * k, 0.32 - 0.12 * k)


SN = {
    "light": [1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 1, 1],
    "march": [3, 0, 1, 1, 2, 0, 1, 0, 3, 0, 1, 1, 2, 0, 1, 0],
    "drive": [2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1],
}


def snare_bar(b, t_bar, pat, vel, steps=range(16), cres=0.0):
    for s in steps:
        v = SN[pat][s]
        if not v:
            continue
        t = t_bar + s * Q / 4
        vv = vel * (1 + cres * s / 16) * {1: 0.5, 2: 0.9, 3: 0.95}[v] * R.uniform(0.93, 1.05)
        if v == 3:
            b.add("snare", I.snare(vv * 0.4, _r()), t - 0.026, 0.05)
        b.add("snare", I.snare(vv, _r()), t + R.normal(0, 0.002), 0.05)


def roll(b, t0, t1, v0, v1, accent=None, at=None):
    for t, v in I.snare_roll(t0, t1, v0, v1, _r()):
        b.add("snare", I.snare(v, _r(), dur=0.14, buzz=True), t, 0.05)
    if accent:
        at = t1 if at is None else at
        b.add("snare", I.snare(accent * 0.4, _r()), at - 0.026, 0.05)
        b.add("snare", I.snare(accent, _r()), at, 0.05)


def melody(b, name, notes, vel, transpose=0, fn="glock", p=0.0, gate=0.9):
    for (t, d, m) in notes:
        m = m + transpose
        if fn == "glock":
            x = I.glock(F(m), vel * R.uniform(0.92, 1.05), _r())
        elif fn == "fife":
            x = I.fife(F(m), d * gate, vel * R.uniform(0.94, 1.04), _r())
        elif fn == "vibes":
            x = I.vibes(F(m), vel * R.uniform(0.92, 1.05), _r(), dur=max(1.2, d + 0.8), damp=d + 0.35)
        elif fn == "musicbox":
            x = I.musicbox(F(m), vel * R.uniform(0.92, 1.05), _r())
        b.add(name, x, t, p)


def chorus(b, name, notes, voices, seed, joins=None, falters=None, spread=0.75, vel=1.0, solo_gain=1.0):
    """several soldiers whistling the same tune: own detune, timing, vibrato, breath and place in the column"""
    rr = rng(seed)
    for v in range(voices):
        rv = rng(seed * 101 + v)
        nv = [(t, d, m, vel * rv.uniform(0.85, 1.0)) for (t, d, m) in notes if joins is None or t >= joins[v] - 1e-6]
        if not nv:
            continue
        fal = (falters[v], -rv.uniform(1.2, 3.2)) if falters else None
        t0, y = I.whistle(nv, rv, detune=rv.uniform(-11, 11) if v else 0.0, jit=0.010, lag=rv.uniform(0, 0.022) if v else 0.0,
                          vib_rate=rv.uniform(5.0, 6.6), vib_depth=rv.uniform(10, 22), breath=rv.uniform(0.04, 0.07), falter=fal)
        g = (solo_gain if v == 0 else rv.uniform(0.45, 0.8))
        p = 0.0 if v == 0 else spread * rr.uniform(-1, 1)
        if v:  # the rest of the column is further away: a little duller
            y = lp(y, rv.uniform(5000, 9000), 1)
        b.add(name, y, t0, p, g)



SECTIONS = T.SECTIONS


def build():
    b = Band()
    for name, send in [("whistle", 0.0), ("fife", 0.16), ("glock", 0.22), ("tuba", 0.10), ("pah", 0.18), ("snare", 0.13),
                       ("cymbal", 0.16), ("stab", 0.16), ("timpani", 0.18), ("pad", 0.25), ("vibes", 0.26), ("musicbox", 0.26),
                       ("pluck", 0.18), ("brush", 0.12), ("triangle", 0.25)]:
        b.track(name, send)

    def phrase(t0, bars, full=False, whistlers=0, seed=11, trim=None, cymbal=False):
        bars = list(bars)
        notes = theme(t0, bars=bars)
        if trim is not None:
            notes = [n for n in notes if n[0] < trim]
        if whistlers:
            chorus(b, "whistle", notes, whistlers, seed, spread=0.7, vel=0.9 if full else 0.8,
                   solo_gain=1.0 if full else 0.8)
            melody(b, "glock", notes, 0.5 if full else 0.32, 12, "glock", -0.35)
        else:
            melody(b, "glock", notes, 0.5 if full else 0.36, 12, "glock", -0.35)
            melody(b, "fife", notes, 0.58 if full else 0.42, 0, "fife", 0.25)
        if cymbal:
            b.add("cymbal", I.cymbal(0.42 if full else 0.22, _r()), t0, 0.0)
        for i, bar in enumerate(bars):
            tb = t0 + i * 2.0
            if trim is not None and tb >= trim:
                continue
            oompah(b, tb, CHB[bar], 0.64 if full else 0.5, full, 0.44 if full else 0.34)
            last = (i == len(bars) - 1)
            snare_bar(b, tb, "march" if full else "light", 0.58 if full else 0.36,
                      steps=range(12) if (full and last) else range(16))

    # ============ HOOK 0 - 3.752: tutti theme A1-A2, 7 whistlers, snare fill into the setting
    phrase(0.0, [1, 2], full=True, whistlers=7, seed=11, trim=3.70, cymbal=True)
    roll(b, 3.0, 3.72, 0.25, 0.6)
    b.cues.append((0.0, "hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; fill 3.0-3.72 under 'nobody on board.'"))

    # ============ SETTING 3.752 - 9.608: light story march A3-A4, then A5 as she works north
    phrase(T.HOOK_END, [3, 4], full=False)
    phrase(T.HOOK_END + 4.0, [5], full=False, trim=9.58)
    b.cues.append((T.HOOK_END, "setting: theme A3-A4 light (glock + fife) then A5, crewed steamer carrying supplies north / furs south"))

    # ============ ACTION 9.608 - 28.091: trapped, walk, free, grabbed, plane/hut, blizzard roll
    phrase(T.TRAPPED, [1, 2], full=True, cymbal=True)
    b.cues.append((T.TRAPPED, "action: full band A1-A2 as pack ice traps her near Barrow"))
    phrase(13.608, [3, 4], full=False)
    b.cues.append((13.608, "action: light A3-A4 under the crew walking over the ice and returning"))
    phrase(17.608, [5, 6], full=True)
    b.cues.append((17.608, "action: full A5-A6, broken free then grabbed again by the ice"))
    phrase(21.608, [7, 8], full=False, trim=25.58)
    b.cues.append((21.608, "action: light A7-A8 under the aircraft departure and the fifteen men in the hut"))
    # blizzard: low pedal + snare roll crescendo into the DEAD STOP at GONE (28.091)
    b.add("tuba", I.brass(F(34), 2.3, 0.38, _r(), "soft", scoop=-8), 25.65, -0.1)
    roll(b, 25.65, 28.07, 0.35, 1.0)
    stop = np.ones(N)
    a = ns(T.SAND - 0.01)
    stop[a:a + ns(0.012)] = np.linspace(1, 0, ns(0.012))
    stop[a + ns(0.012):] = 0
    for k in b.tr:
        if k != "whistle":
            b.tr[k] *= stop[None, :]
    b.cues.append((25.65, "blizzard: low pedal + snare roll crescendo through the whiteout"))
    b.cues.append((T.SAND, "DEAD STOP at 28.091: blizzard cleared, Baychimo gone - music silent through luckily/unluckily/found/abandoned"))

    # ============ RETURN 40.928 - 42.522: warm pad question, 'Why didn't the ice crush her?'
    chords = [(T.RETURN, 41.75, [46, 58, 62, 65]), (41.75, T.POOL, [41, 57, 60, 63])]
    for (ta, tb_, ms) in chords:
        b.add("pad", I.pad([F(m) for m in ms], tb_ - ta, 0.55, _r(), att=0.35, rel=0.45), ta, 0.0)
        b.add("tuba", I.brass(F(ms[0] - 12 if ms[0] > 40 else ms[0]), tb_ - ta - 0.05, 0.3, _r(), "soft", scoop=-8), ta + 0.05, -0.1)
    for tb_, m in zip([41.15, 41.95], [86, 82]):
        b.add("vibes", I.vibes(F(m), 0.5, _r(), dur=1.1, damp=0.55, trem_depth=0.12), tb_, -0.25)
    b.cues.append((T.RETURN, "warm return: pad Bb - F7, soft low brass, vibes question on 'Why didn't the ice crush her?'"))

    # ============ POOL/ANALOGY 42.522 - 49.931: music-box merry-go-round / toy boat in frozen bathtub
    bk = theme(T.POOL, bars=[1, 2]) + theme(T.POOL + 4.0, bars=[3, 4])
    bk = [n for n in bk if n[0] < 49.88]
    melody(b, "musicbox", bk, 0.55, 12, "musicbox", 0.2)
    melody(b, "glock", bk, 0.3, 12, "glock", -0.35)
    for bar in (1, 2, 3, 4):
        tb = T.POOL + (bar - 1) * 2
        oompah(b, tb, CHB[bar], 0.5, False, 0.32)
        snare_bar(b, tb, "light", 0.32, steps=range(8))
    b.cues.append((T.POOL, "analogy: music-box theme circling like a toy boat in a frozen bathtub (pack-ice merry-go-round)"))

    # ============ CONSEQUENCE 49.931 - 60.949: decades of sightings, boarding, 1969
    phrase(T.DECADES, [1, 2], full=False, whistlers=6, seed=54, cymbal=True)
    b.cues.append((T.DECADES, "consequence: march returns soft, 6 whistlers A1-A2, decades of hunters/prospectors/sailors finding her"))
    phrase(53.931, [3, 4], full=False)
    b.cues.append((53.931, "consequence: light A3-A4 under boarders climbing aboard and being driven off"))
    phrase(57.931, [5, 6], full=False, trim=60.88)
    b.cues.append((57.931, "consequence: light A5-A6 under the 1969 last sighting"))

    # ============ CALLBACK 60.949 - 67.809: swung vibes, walking bass, brushes, final chord
    t0 = T.TIDE
    tn = theme(t0, bars=[1, 2], swing=True, late=0.025)
    tn += [(65.05, Q, 82), (65.55, Q / 2, 77), (65.55 + Q * 2 / 3, Q / 2, 74)]
    melody(b, "vibes", tn, 0.6, 0, "vibes", -0.25)
    walk = [46, 50, 53, 50, 41, 45, 46, 48, 46, 41, 34]
    for k, m in enumerate(walk):
        t = t0 + k * Q
        if t > 66.2:
            break
        b.add("pluck", I.pluck(F(m), 0.85, _r(), dur=0.9), t, -0.05)
        b.add("brush", I.brush(0.55 if k % 2 else 0.35, _r(), dur=0.42, swish=True), t - 0.05, 0.1)
        b.add("brush", I.brush(0.35, _r()), t + Q * 2 / 3, 0.15)
    for t in [t0 + 0.3, t0 + 2.3, t0 + 4.3]:
        for mm in CH["Bb"]["hi"]:
            b.add("vibes", I.vibes(F(mm), 0.22, _r(), dur=0.9, damp=0.3, trem_depth=0.2), t, 0.3)
    for mm in [58, 62, 65, 70]:
        b.add("vibes", I.vibes(F(mm), 0.32, _r(), dur=1.1, damp=None, trem_depth=0.3), 66.55, 0.2)
    b.add("triangle", I.triangle(0.25, _r(), dur=0.9), 66.55, 0.3)
    b.cues.append((t0, "callback: relaxed swung vibes, walking pizzicato bass, brushes on 'Nobody has found her since.'"))
    b.cues.append((66.55, "final Bb chord under 'refused to give her back', rings out to the end"))
    end = np.ones(N)
    a = ns(T.DUR - 0.25)
    end[a:] = np.linspace(1, 0, N - a) ** 1.5
    for k in b.tr:
        b.tr[k] *= end[None, :]
    return b


TARGET = {  # relative balance inside the band (LU, measured on each track's own active span)
    "whistle": 0.0, "fife": -3.0, "glock": -6.0, "tuba": -2.5, "pah": -7.5, "snare": -5.5, "cymbal": -11.0,
    "stab": -3.0, "timpani": -5.0, "pad": -3.5, "vibes": -2.0, "musicbox": -1.5, "pluck": -4.0, "brush": -13.0, "triangle": -15.0,
}


def render(b, ref=-20.0):
    hall = make_ir(1.5, 7, pre=0.018, hf=1.4)
    yard = make_ir(0.9, 8, pre=0.008, hf=1.8, early=[(0.11, 0.5, -0.4), (0.19, 0.35, 0.5)])
    dry = np.zeros((2, N))
    wet_hall = np.zeros((2, N))
    wet_yard = np.zeros((2, N))
    levels = {}
    for k, x in b.tr.items():
        if not np.any(x):
            continue
        L = integrated(x)
        g = dbg(ref + TARGET.get(k, -6) - L)
        levels[k] = (round(L, 1), round(ref + TARGET.get(k, -6), 1))
        x = x * g
        b.tr[k] = x
        dry += x
        if k == "whistle":
            wet_yard += 0.16 * x
        else:
            wet_hall += b.send[k] * x
    out = dry + 0.7 * convolve_st(wet_hall.mean(0), hall) + 0.8 * convolve_st(wet_yard.mean(0), yard)
    out = hp(out, 30, 2)
    return out, levels
