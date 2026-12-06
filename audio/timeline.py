# Baychimo Ghost Ship picture/sound timeline. DUR is the measured voice.wav
# duration; every beat is anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 67.809 s (measured)
TOTAL = int(round(DUR * FPS))            # 2034 frames
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 3.752, 2: 9.608, 3: 14.097, 4: 16.427,
        5: 19.231, 6: 21.036, 7: 25.024, 8: 28.091, 9: 30.185,
        10: 32.121, 11: 34.636, 12: 37.808, 13: 40.928, 14: 42.522,
        15: 49.931, 16: 52.972, 17: 56.54, 18: 60.949, 19: 62.543,
        20: 65.716}

# ---- anchors from the narration ----
HOOK_END = SENT[1]        # 3.752  "This was the Baychimo..."
SETTING_END = SENT[2]     # 9.608  "In October 1931..."
TRAPPED = SENT[2]         # pack ice trapped her
WALK = SENT[3]            # crew walked over ice to shelter
FREE = SENT[4]            # she had broken free
GRABBED = SENT[5]         # ice grabbed her again
PLANE = SENT[6]           # aircraft took 22, 15 stayed in hut
BLIZZARD = SENT[7]        # Nov 24 blizzard
GONE = SENT[8]            # 28.091 "the Baychimo was gone" -- music dead stop
LUCKILY = SENT[9]
UNLUCKY = SENT[10]        # she had not sunk
FOUND = SENT[11]          # found 45 miles south
ABANDON = SENT[12]        # furs removed, abandoned
WHY = SENT[13]            # 40.928 "Why didn't the ice crush her?" -- music returns
ANALOGY = SENT[14]        # 42.522 steel hull / merry-go-round / toy boat bathtub
DECADES = SENT[15]        # 49.931 decades of sightings
BOARDED = SENT[16]        # climbed aboard, driven away
LAST1969 = SENT[17]       # 1969 last sighting
NOBODY = SENT[18]         # 60.949 nobody has found her since
NOCAPTAIN = SENT[19]      # needed no captain/crew/engine
REFUSED = SENT[20]        # Arctic refused to give her back
END = DUR

# aliases used by music.py / mix.py (same contract as the template)
SAND = GONE               # music dead stop: blizzard clears, ship gone
FLAME = SAND
DROPOUT_START = SAND
RETURN = WHY              # music returns for the explanation
CRASH = GRABBED           # ice grabs her again
POOL = ANALOGY            # analogy section (mix REPORT "pool")
POP = ANALOGY
BALLOON = ANALOGY
TOY = ANALOGY
WIDEN = DECADES
AFTER = DECADES
FIRST = DECADES
TIDE = NOBODY             # callback begins: nobody since
FLEW = NOBODY
SAILON = NOCAPTAIN
CAREER = NOCAPTAIN
# legacy names, re-pointed at Baychimo beats
NOT0 = SENT[1]
DESIGN = TRAPPED
ANVIL = 11.5
CAT = WALK
CATOK = FREE
CLIMB = WALK
LID = 15.2
PUMP = 18.0
TIP = BLIZZARD
TIPPED = 26.5
FELL = 27.2
SPLASH = GONE
MATTRESS = 46.0
AIR = ANALOGY
BRUISED = DECADES
AGAIN = BOARDED
FAME = LAST1969
MANAGER = NOBODY
DETECTIVE = NOCAPTAIN
POOR = REFUSED
BILL = REFUSED
LEAK = DESIGN
KID = CAT
WARM = CATOK
EXPAND = CLIMB
THIN = LID
RIVET = TIP
RIP = TIPPED
SNAP = GRABBED
SLOW = WHY
STORED = TOY
HONEY = TOY
GRAV = MATTRESS
STRONG = FIRST
STAND = AGAIN
CLEAN = MANAGER
SMELL = CAREER

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, SAND),
    ("dropout", SAND, RETURN),
    ("return", RETURN, POOL),
    ("pool", POOL, WIDEN),
    ("consequence", WIDEN, TIDE),
    ("callback", TIDE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
