# Every sound effect + ambience bed of the Baychimo Ghost Ship short as a cue list timed to the
# narration (timeline.py / words.json), rendered into one stereo SFX stem.
# Levels follow the user's standard mix: each EVENT has a "naive" level (LU relative
# to the voice stem, measured as the event's max momentary loudness) and is placed
# SFX_DB = -6 dB under it; ambience BEDS (integrated loudness) are not reduced.
# All sound is original: synthesized in numpy/scipy by sfx_gen.py / instruments.py.
import math
import numpy as np
from dsp import (SR, ns, tt, rng, dbg, lp, hp, bp, peq, shelf, pan, st, place, fades, widen, make_ir, convolve_st,
                 momentary_max, integrated, colored, smooth_noise, modal)
import instruments as I
import sfx_gen as G
import timeline as T

N = ns(T.DUR)
SFX_DB = -6.0


class Cue:
    def __init__(self, t, name, desc, gen, naive, kind="event", p=0.0, extra=0.0, lpf=None, send=0.12, group=None, cut=None):
        self.t, self.name, self.desc, self.gen, self.naive = t, name, desc, gen, naive
        self.kind, self.p, self.extra, self.lpf, self.send, self.cut = kind, p, extra, lpf, send, cut
        self.group = group or name
        self.applied = naive + (SFX_DB if kind == "event" else 0.0) + extra
        self.measured = None


def _cut(gen, dur, fin, fout):
    def g():
        x, a = gen()
        return fades(x, fin, fout), a
    return g


def _env(gen, dur, fin, fout):
    return _cut(gen, dur, fin, fout)


def _pad(x, dur):
    """pad (or trim) a mono or stereo clip to exactly dur seconds so `+` never broadcasts wrong"""
    n = ns(dur)
    x = np.asarray(x, float)
    if x.ndim == 2:
        return x[:, :n] if x.shape[1] >= n else np.pad(x, ((0, 0), (0, n - x.shape[1])))
    if len(x) >= n:
        return x[:n]
    return np.pad(x, (0, n - len(x)))


def _street(dur, r):
    """Legacy helper (unused): breeze + birds."""
    x = G.breeze(dur, r, 0.9, 0.15, 850) * 0.5  # breeze is already stereo
    x += pan(G.bird_chirps(dur, r, 0.4, "sparrow") * 0.07, 0.5)
    x += pan(G.bird_chirps(dur, r, 0.25, "sparrow") * 0.05, -0.6)
    return x


def _burstbed(dur, r):
    """legacy helper: deep rumble that swells, then settles."""
    n = ns(dur)
    t = np.arange(n) / SR
    rum = modal(dur, [(38, 1.0, 0.5), (55, 0.8, 0.4), (82, 0.5, 0.25)], r) * 1.0
    gro = G.creak(dur, r, 40, 90, G.CHAIN, [(0, 0), (0.5, 1), (1, 0.6)], 0.25, 0.05) * 0.5
    env = np.interp(t, [0, dur * 0.3, dur], [0.5, 1.0, 0.8])
    return st(rum) * env[None, :] + st(gro) * env[None, :]


def _horn(r, dur=1.8, midi=41):
    """a container ship's horn: low brass, slow attack, two notes a fifth apart"""
    y = I.brass(I.m2f(midi), dur, 0.75, r, "horn", scoop=-10)
    y += I.brass(I.m2f(midi + 7), dur, 0.45, r, "horn", scoop=-10) * 0.7
    return y


def _groan(r, dur=1.8):
    """wood/iron straining: creak + low modal strain"""
    y = G.creak(dur, r, 40, 90, G.CHAIN, [(0, 0), (0.5, 1), (1, 0.6)], 0.25, 0.05) * 0.9
    y = st(y) + st(modal(dur, [(55, 1.0, 0.35), (110, 0.5, 0.2)], r) * 0.7)
    return y


def _thud(r, big=1.0):
    """soft earth thud: low modal thump + dirt rustle"""
    y = modal(0.4, [(70, 1.0, 0.12), (140, 0.6, 0.07), (260, 0.3, 0.04)], r) * big
    y += bp(r.standard_normal(ns(0.4)), 500, 2500, 1) * np.exp(-tt(0.4) / 0.06) * 0.3 * big
    return y


def _crash(r):
    """legacy helper (unused): deep boom + big splash"""
    y = G.splash_big(r) * 0.9
    boom = modal(1.6, [(42, 1.0, 0.5), (84, 0.6, 0.32), (168, 0.3, 0.16)], r)
    y = np.pad(y, (0, max(0, ns(1.6) - len(y))))[: ns(1.6)] + boom
    y += G.whoosh(1.6, r, 0.5, 120, 800, 1.0, 0.4, 0.1)
    return y


def _murmur(dur, r, voices, early=False):
    n = ns(dur)
    out = np.zeros((2, n))
    for v in range(voices):
        kind = r.uniform()
        base, scale = ((r.uniform(95, 140), r.uniform(0.95, 1.05)) if kind < 0.45 else
                       (r.uniform(175, 235), r.uniform(1.12, 1.2)) if kind < 0.85 else (r.uniform(260, 330), r.uniform(1.25, 1.35)))
        y = G.babble(dur, r, base, scale, r.uniform(3.6, 4.8), r.uniform(0.55, 0.8), fmax=3400)
        y = lp(y, r.uniform(2200, 3600), 1) * r.uniform(0.3, 1.0)
        out += pan(y, r.uniform(-0.85, 0.85))
    if early:
        for k in range(4):
            h = G.hurrah(r, r.uniform(110, 230), r.uniform(1.0, 1.18))
            place(out, pan(lp(h, 3000, 1) * 0.5, r.uniform(-0.8, 0.8)), r.uniform(0.2, 1.6))
    return fades(out, 0.25, 0.8)


def _groans(r, parts):
    out = np.zeros((2, ns(0.9)))
    for tm, kd, g in parts:
        o = G.oof(r, kd, base=r.uniform(90, 125), scale=r.uniform(0.95, 1.05))
        place(out, pan(o * g, r.uniform(-0.6, 0.6)), tm)
    return out


def _honey(dur, r):
    """legacy helper (unused): slow pour + glugs"""
    x = G.water_bed(dur, r, close=1.2, slosh_rate=0.8) * 0.6
    x += st(G.bubbles(dur, r, 80, 200, 1800)) * 0.7
    return x



def _arctic(dur, r, wind=0.55, sea=0.35):
    """Arctic ambience: cold wind over pack ice + faint sea slosh under floes (no birds)."""
    x = G.breeze(dur, r, wind, 0.12, 620)
    x = x + G.water_bed(dur, r, close=sea, slosh_rate=0.28) * 0.55
    return x


def cues():
    C = []
    R = rng(1931)
    rr = lambda: rng(int(R.integers(1 << 30)))
    add = C.append

    # ------------------------------------------------ ambience beds (not reduced by the -6 dB event rule)
    add(Cue(0.0, "amb_arctic", "Arctic sea + pack ice: cold wind, faint slosh under floes (hook to blizzard)",
            _cut(lambda: (_arctic(T.BLIZZARD, rng(1), 0.55, 0.4), 0.0), T.BLIZZARD, 0.4, 0.4), -27, "bed", send=0.0))
    add(Cue(T.BLIZZARD, "amb_blizzard", "blizzard whiteout swell 25.0-28.1, cutting to silence as it clears",
            lambda: (G.blizzard(T.GONE - T.BLIZZARD + 0.05, rng(2)), 0.0), -16, "bed", send=0.0))
    add(Cue(T.GONE, "amb_empty_ice", "empty ice after she vanishes: thin wind only, near-silence (dropout)",
            _cut(lambda: (_arctic(T.RETURN - T.GONE, rng(3), 0.32, 0.12), 0.0), T.RETURN - T.GONE, 0.6, 0.5), -31, "bed", send=0.0))
    add(Cue(T.RETURN, "amb_ghost", "ghost-ship decades: sparse Arctic wind + distant sea (why to end)",
            _cut(lambda: (_arctic(T.DUR - T.RETURN, rng(4), 0.42, 0.22), 0.0), T.DUR - T.RETURN, 0.5, 0.08), -29, "bed", send=0.0))

    # ------------------------------------------------ hook / setting: crewed steamer
    add(Cue(0.15, "ship_horn_hook", "distant ship horn over the hook (nobody on board)",
            lambda: (_horn(rng(11), 2.0, 41), 0.0), -9, p=-0.25, send=0.3, lpf=2600))
    add(Cue(0.4, "ice_creak_hook", "pack ice creaking around the empty hull",
            lambda: (_groan(rng(12), 2.4) * 0.7, 0.0), -11, p=0.3, send=0.15))
    add(Cue(T.HOOK_END, "engine_chuff", "steam engine chuffing as the crewed Baychimo works north (crewed shot only)",
            lambda: (G.engine_chuff(5.4, rng(13), 2.4), 0.0), -10, p=-0.15, send=0.1))
    add(Cue(T.HOOK_END + 1.2, "sea_slosh", "sea sloshing against the hull under way",
            lambda: (G.water_bed(4.2, rng(14), close=0.8, slosh_rate=0.7) * 0.7, 0.0), -13, send=0.1))
    add(Cue(7.6, "ship_horn_short", "short horn blast as she nears the ice",
            lambda: (_horn(rng(15), 1.1, 43), 0.0), -10, p=0.2, send=0.25, lpf=2800))

    # ------------------------------------------------ trapped / walk / free / grabbed
    add(Cue(T.TRAPPED + 1.6, "ice_crack_trap", "pack ice cracking and closing around the hull at Barrow",
            lambda: (G.ice_crack(rng(21), 1.0), 0.0), -6, p=0.15, send=0.18))
    add(Cue(T.TRAPPED + 3.2, "hull_groan_trap", "steel hull groaning under ice pressure",
            lambda: (_groan(rng(22), 2.0), 0.0), -8, p=-0.2, send=0.15))
    add(Cue(T.WALK, "snow_steps_walk", "crew boots crunching half a mile over snow and ice to shelter",
            lambda: (G.snow_steps(2.3, rng(23), 2.3), 0.0), -9, send=0.08))
    add(Cue(T.FREE + 0.9, "ice_crack_free", "ice cracking open: she has broken free",
            lambda: (G.ice_crack(rng(24), 0.85), 0.0), -7, p=-0.3, send=0.18))
    add(Cue(T.FREE + 1.7, "sea_slosh_free", "open water sloshing round the freed hull",
            lambda: (G.water_bed(1.8, rng(25), close=0.9, slosh_rate=0.9) * 0.7, 0.0), -12, send=0.1))
    add(Cue(T.GRABBED + 0.55, "ice_grab", "the ice grabs her again: hard crack + hull strain",
            lambda: (st(_pad(G.ice_crack(rng(26), 1.1), 1.8)) + _pad(_groan(rng(27), 1.6), 1.8) * 0.7, 0.0), -5, send=0.18))

    # ------------------------------------------------ aircraft / hut / blizzard / gone
    add(Cue(T.PLANE - 0.35, "aircraft_flyby", "aircraft flyby taking twenty-two men away (~21 s)",
            lambda: (G.aircraft_flyby(3.4, rng(31)), 0.0), -8, p=0.35, send=0.12, lpf=4200))
    add(Cue(T.PLANE + 2.6, "hut_wind", "wind worrying the wooden hut while fifteen men watch",
            lambda: (G.breeze(1.9, rng(32), 0.85, 0.22, 700) + pan(G.creak(1.9, rng(33), 60, 110, G.WOOD, [(0, 0), (0.4, 1), (1, 0)], 0.2, 0.05) * 0.5, -0.3), 0.0), -12, send=0.12))
    add(Cue(T.BLIZZARD + 0.4, "ice_crack_blizzard", "ice cracking somewhere inside the whiteout",
            lambda: (G.ice_crack(rng(34), 0.8), 0.0), -9, p=-0.4, send=0.15, lpf=3200))
    add(Cue(T.GONE - 0.02, "gone_silence_creak", "one faint distant creak where she was, then nothing (music dead stop)",
            lambda: (_groan(rng(35), 1.6) * 0.45, 0.0), -15, p=0.45, send=0.25, lpf=1800))

    # ------------------------------------------------ dropout: luckily / unluckily / found / abandoned
    add(Cue(T.LUCKILY + 0.3, "snow_steps_alive", "survivors' boots crunching in the snow (every man alive)",
            lambda: (G.snow_steps(1.7, rng(41), 2.0), 0.0), -11, p=-0.2, send=0.08))
    add(Cue(T.UNLUCKY + 1.3, "distant_groan_unlucky", "far-off hull groan: she has not sunk",
            lambda: (_groan(rng(42), 2.0) * 0.6, 0.0), -12, p=0.5, send=0.3, lpf=1600))
    add(Cue(T.FOUND + 0.8, "dogsled_found", "dogsled bells and runners approaching the ship found 45 miles south",
            lambda: (G.dogsled_bells(2.6, rng(43)), 0.0), -10, p=-0.35, send=0.12))
    add(Cue(T.FOUND + 2.2, "ice_creak_found", "pack ice creaking round the rediscovered hull",
            lambda: (_groan(rng(44), 1.7) * 0.7, 0.0), -10, p=0.25, send=0.15))
    add(Cue(T.ABANDON + 0.5, "fur_bales", "fur bales thumping down as the valuable furs are removed",
            lambda: (_pad(_thud(rng(45), 1.0), 1.6) + np.roll(_pad(_thud(rng(47), 0.9), 1.6), ns(0.65)), 0.0), -9, p=0.2, send=0.12))
    add(Cue(T.ABANDON + 2.1, "snow_steps_leave", "boots crunching away: she is finally abandoned",
            lambda: (G.snow_steps(1.6, rng(48), 1.9), 0.0), -11, p=0.3, send=0.08))

    # ------------------------------------------------ why / analogy: toy boat in a frozen bathtub
    add(Cue(T.WHY + 0.35, "ice_press_why", "ice pressing and cracking against the strong steel hull (why not crushed?)",
            lambda: (G.ice_crack(rng(51), 0.75), 0.0), -9, p=-0.2, send=0.15))
    add(Cue(T.ANALOGY + 1.4, "bathtub_water", "bathtub water sloshing as the merry-go-round analogy begins",
            lambda: (G.bathtub_water(5.6, rng(52)) * 0.75, 0.0), -14, send=0.08))
    for k, dt in enumerate([3.1, 4.5, 5.9]):
        add(Cue(T.ANALOGY + dt, "toy_splash", f"toy boat splash {k + 1}/3 circling the frozen bathtub",
                (lambda r=rr(): (G.toy_splash(r, 0.9), 0.0)), -10, p=-0.3 + 0.3 * k, send=0.12, group="toy_splash"))
    add(Cue(T.ANALOGY + 6.6, "ice_tinkle_toy", "thin ice tinkling round the toy boat",
            lambda: (G.rattle(1.1, rng(53), density=16, heavy=False) * 0.4, 0.0), -13, p=0.35, send=0.15))

    # ------------------------------------------------ decades: sightings, boarding, driven off, 1969
    add(Cue(T.DECADES + 0.4, "distant_horn_ghost", "distant ghost-ship horn across the ice (decades of sightings)",
            lambda: (_horn(rng(61), 1.9, 39), 0.0), -12, p=-0.45, send=0.35, lpf=1700))
    add(Cue(T.DECADES + 1.9, "dogsled_sighting", "hunters' dogsled bells arriving at another sighting",
            lambda: (G.dogsled_bells(1.9, rng(62)), 0.0), -11, p=0.4, send=0.12))
    add(Cue(T.BOARDED + 0.35, "ladder_clanks", "boots clanking up a steel ladder as boarders climb aboard",
            lambda: (G.ladder_clanks(rng(63), 5), 0.0), -8, p=0.2, send=0.18))
    add(Cue(T.BOARDED + 2.15, "closing_ice_driveoff", "closing ice cracking hard, driving the boarders off",
            lambda: (st(_pad(G.ice_crack(rng(64), 1.05), 1.9)) + _pad(G.breeze(1.9, rng(65), 0.9, 0.3, 800), 1.9) * 0.5, 0.0), -6, p=-0.25, send=0.15))
    add(Cue(T.LAST1969 + 1.1, "distant_creak_1969", "distant ship creak/groan at the 1969 last sighting",
            lambda: (_groan(rng(66), 2.4) * 0.65, 0.0), -11, p=0.45, send=0.3, lpf=1700))
    add(Cue(T.LAST1969 + 3.0, "snow_steps_1969", "travellers' boots crunching away from the frozen ship",
            lambda: (G.snow_steps(1.7, rng(67), 2.0), 0.0), -11, p=-0.3, send=0.08))

    # ------------------------------------------------ callback: nobody / no captain / refused
    add(Cue(T.NOBODY + 0.25, "empty_wind_nobody", "empty Arctic wind: nobody has found her since",
            lambda: (G.breeze(1.8, rng(71), 0.8, 0.14, 560), 0.0), -13, send=0.15, lpf=4200))
    add(Cue(T.NOCAPTAIN + 1.0, "ghost_creak_nocrew", "crewless hull creaking on alone (no captain, no crew, no engine)",
            lambda: (_groan(rng(72), 2.2) * 0.7, 0.0), -10, p=-0.35, send=0.22, lpf=2000))
    add(Cue(T.REFUSED - 0.55, "final_low_horn", "final low horn answering the Arctic (she is not given back)",
            lambda: (_horn(rng(73), 2.3, 38), 0.0), -10, p=0.15, send=0.32, lpf=1900))
    add(Cue(T.DUR - 0.75, "final_chime", "soft chime callback on the final chord",
            lambda: (G.clink(rng(74), 2600, 0.55) * 0.7, 0.0), -12, p=0.3, send=0.25))
    return C


# ================================================================ render
def render(v_ref, on_event=None):
    """v_ref = integrated loudness of the voice stem (stereo). Returns (stereo stem, cue list with measured levels)."""
    C = cues()
    out = np.zeros((2, N))
    send = np.zeros(N)
    for c in C:
        x, anchor = c.gen()
        x = np.asarray(x, float)
        x = pan(x, c.p) if x.ndim == 1 else x
        if c.cut is not None:
            k = ns(c.cut - (c.t - anchor))
            if 0 < k < x.shape[1]:
                x = fades(x[:, :k], 0.0, 0.02)
        tgt = v_ref + c.applied
        cur = momentary_max(x) if c.kind == "event" else integrated(x)
        if np.isfinite(cur):
            x = x * dbg(tgt - cur)
        if c.lpf:
            x = lp(x, c.lpf, 1)
        c.measured = momentary_max(x) - v_ref if c.kind == "event" else integrated(x) - v_ref
        t0 = c.t - anchor
        place(out, x, t0)
        if on_event:
            on_event(c, x, t0)
        if c.send > 0:
            G._place_mono(send, c.send * x.mean(0), t0)
    field = make_ir(1.1, 77, pre=0.01, hf=1.6, early=[(0.09, 0.45, -0.5), (0.14, 0.3, 0.6), (0.23, 0.2, -0.2)])
    out += 0.55 * convolve_st(send, field)
    out = hp(out, 25, 2)
    end = ns(T.DUR - 0.12)
    out[:, end:] *= np.linspace(1, 0, N - end)[None, :] ** 2
    return out, C
