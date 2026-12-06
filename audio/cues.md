# Baychimo Ghost Ship - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 3,254,850 samples = 67.809 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 3.2 LU, max momentary -9.3 LUFS, max short-term -11.4 LUFS
- Stems: voice -14.0 LUFS, music -24.5 LUFS, sfx -31.0 LUFS (voice gain +6.34 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 5.69 dB, active (>0.1 dB) on 13.67 % of samples, >0.5 dB on 5.70 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.2 LUFS
  Loudness range:
    LRA:         3.2 LU
    Threshold: -34.2 LUFS
    LRA low:   -15.9 LUFS
    LRA high:  -12.7 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-3.75 | -12.2 | -22.1 | -28.1 | -21.3 | 9.1 | 8.5 | 3.8 |
| setting | 3.75-9.61 | -15.2 | -25.7 | -28.9 | -24.1 | 8.9 | 9.4 | 2.4 |
| action | 9.61-28.09 | -13.0 | -23.3 | -30.7 | -22.7 | 9.7 | 9.6 | 4.4 |
| gone (dropout) | 28.09-40.93 | -13.9 | -45.6 | -33.1 | -33.1 | 19.2 | 22.3 | 13.6 |
| return | 40.93-42.52 | -16.1 | -28.1 | -31.9 | -26.6 | 10.5 | 11.6 | 5.7 |
| analogy (pool) | 42.52-49.93 | -14.9 | -26.4 | -32.3 | -25.7 | 10.7 | 10.9 | 6.3 |
| consequence | 49.93-60.95 | -14.7 | -25.2 | -30.7 | -24.2 | 9.5 | 9.0 | 5.1 |
| callback | 60.95-67.81 | -15.3 | -26.6 | -32.5 | -25.7 | 10.4 | 10.2 | 4.1 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, pool -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -10.6, setting -7.1, action -8.6, return -11.8, pool -10.3, consequence -8.2, callback -11.3, dropout -8.6.

Rides (music only, dB): 3.00-3.65 s -3.0, 27.20-28.00 s -4.0, 64.90-65.65 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; fill 3.0-3.72 under 'nobody on board.' |
| 3.75 | 113 | setting: theme A3-A4 light (glock + fife) then A5, crewed steamer carrying supplies north / furs south |
| 9.61 | 288 | action: full band A1-A2 as pack ice traps her near Barrow |
| 13.61 | 408 | action: light A3-A4 under the crew walking over the ice and returning |
| 17.61 | 528 | action: full A5-A6, broken free then grabbed again by the ice |
| 21.61 | 648 | action: light A7-A8 under the aircraft departure and the fifteen men in the hut |
| 25.65 | 770 | blizzard: low pedal + snare roll crescendo through the whiteout |
| 28.09 | 843 | DEAD STOP at 28.091: blizzard cleared, Baychimo gone - music silent through luckily/unluckily/found/abandoned |
| 40.93 | 1228 | warm return: pad Bb - F7, soft low brass, vibes question on 'Why didn't the ice crush her?' |
| 42.52 | 1276 | analogy: music-box theme circling like a toy boat in a frozen bathtub (pack-ice merry-go-round) |
| 49.93 | 1498 | consequence: march returns soft, 6 whistlers A1-A2, decades of hunters/prospectors/sailors finding her |
| 53.93 | 1618 | consequence: light A3-A4 under boarders climbing aboard and being driven off |
| 57.93 | 1738 | consequence: light A5-A6 under the 1969 last sighting |
| 60.95 | 1828 | callback: relaxed swung vibes, walking pizzicato bass, brushes on 'Nobody has found her since.' |
| 66.55 | 1996 | final Bb chord under 'refused to give her back', rings out to the end |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -14.0 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_arctic (bed, integrated) | Arctic sea + pack ice: cold wind, faint slosh under floes (hook to blizzard) | -27 | -27.0 | -41.0 | +0.00 |
| 2 | 0.150 | 4.5 | ship_horn_hook | distant ship horn over the hook (nobody on board) | -9 | -15.0 | -29.0 | -0.25 |
| 3 | 0.400 | 12.0 | ice_creak_hook | pack ice creaking around the empty hull | -11 | -17.0 | -31.0 | +0.30 |
| 4 | 3.752 | 112.6 | engine_chuff | steam engine chuffing as the crewed Baychimo works north (crewed shot only) | -10 | -16.0 | -30.0 | -0.15 |
| 5 | 4.952 | 148.6 | sea_slosh | sea sloshing against the hull under way | -13 | -19.0 | -33.0 | +0.00 |
| 6 | 7.600 | 228.0 | ship_horn_short | short horn blast as she nears the ice | -10 | -16.0 | -30.0 | +0.20 |
| 7 | 11.208 | 336.2 | ice_crack_trap | pack ice cracking and closing around the hull at Barrow | -6 | -12.0 | -26.0 | +0.15 |
| 8 | 12.808 | 384.2 | hull_groan_trap | steel hull groaning under ice pressure | -8 | -14.0 | -28.0 | -0.20 |
| 9 | 14.097 | 422.9 | snow_steps_walk | crew boots crunching half a mile over snow and ice to shelter | -9 | -15.0 | -29.0 | +0.00 |
| 10 | 17.327 | 519.8 | ice_crack_free | ice cracking open: she has broken free | -7 | -13.0 | -27.0 | -0.30 |
| 11 | 18.127 | 543.8 | sea_slosh_free | open water sloshing round the freed hull | -12 | -18.0 | -32.0 | +0.00 |
| 12 | 19.781 | 593.4 | ice_grab | the ice grabs her again: hard crack + hull strain | -5 | -11.0 | -25.0 | +0.00 |
| 13 | 20.686 | 620.6 | aircraft_flyby | aircraft flyby taking twenty-two men away (~21 s) | -8 | -14.0 | -28.6 | +0.35 |
| 14 | 23.636 | 709.1 | hut_wind | wind worrying the wooden hut while fifteen men watch | -12 | -18.0 | -32.0 | +0.00 |
| 15 | 25.024 | 750.7 | amb_blizzard (bed, integrated) | blizzard whiteout swell 25.0-28.1, cutting to silence as it clears | -16 | -16.0 | -30.0 | +0.00 |
| 16 | 25.424 | 762.7 | ice_crack_blizzard | ice cracking somewhere inside the whiteout | -9 | -15.0 | -29.1 | -0.40 |
| 17 | 28.071 | 842.1 | gone_silence_creak | one faint distant creak where she was, then nothing (music dead stop) | -15 | -21.0 | -35.0 | +0.45 |
| 18 | 28.091 | 842.7 | amb_empty_ice (bed, integrated) | empty ice after she vanishes: thin wind only, near-silence (dropout) | -31 | -31.0 | -45.0 | +0.00 |
| 19 | 30.485 | 914.5 | snow_steps_alive | survivors' boots crunching in the snow (every man alive) | -11 | -17.0 | -31.0 | -0.20 |
| 20 | 33.421 | 1002.6 | distant_groan_unlucky | far-off hull groan: she has not sunk | -12 | -18.0 | -32.0 | +0.50 |
| 21 | 35.436 | 1063.1 | dogsled_found | dogsled bells and runners approaching the ship found 45 miles south | -10 | -16.0 | -30.0 | -0.35 |
| 22 | 36.836 | 1105.1 | ice_creak_found | pack ice creaking round the rediscovered hull | -10 | -16.0 | -30.0 | +0.25 |
| 23 | 38.308 | 1149.2 | fur_bales | fur bales thumping down as the valuable furs are removed | -9 | -15.0 | -29.0 | +0.20 |
| 24 | 39.908 | 1197.2 | snow_steps_leave | boots crunching away: she is finally abandoned | -11 | -17.0 | -31.0 | +0.30 |
| 25 | 40.928 | 1227.8 | amb_ghost (bed, integrated) | ghost-ship decades: sparse Arctic wind + distant sea (why to end) | -29 | -29.0 | -43.0 | +0.00 |
| 26 | 41.278 | 1238.3 | ice_press_why | ice pressing and cracking against the strong steel hull (why not crushed?) | -9 | -15.0 | -29.0 | -0.20 |
| 27 | 43.922 | 1317.7 | bathtub_water | bathtub water sloshing as the merry-go-round analogy begins | -14 | -20.0 | -34.0 | +0.00 |
| 28 | 45.622 | 1368.7 | toy_splash | toy boat splash 1/3 circling the frozen bathtub | -10 | -16.0 | -30.0 | -0.30 |
| 29 | 47.022 | 1410.7 | toy_splash | toy boat splash 2/3 circling the frozen bathtub | -10 | -16.0 | -30.0 | +0.00 |
| 30 | 48.422 | 1452.7 | toy_splash | toy boat splash 3/3 circling the frozen bathtub | -10 | -16.0 | -30.0 | +0.30 |
| 31 | 49.122 | 1473.7 | ice_tinkle_toy | thin ice tinkling round the toy boat | -13 | -19.0 | -33.0 | +0.35 |
| 32 | 50.331 | 1509.9 | distant_horn_ghost | distant ghost-ship horn across the ice (decades of sightings) | -12 | -18.0 | -32.0 | -0.45 |
| 33 | 51.831 | 1554.9 | dogsled_sighting | hunters' dogsled bells arriving at another sighting | -11 | -17.0 | -31.0 | +0.40 |
| 34 | 53.322 | 1599.7 | ladder_clanks | boots clanking up a steel ladder as boarders climb aboard | -8 | -14.0 | -28.0 | +0.20 |
| 35 | 55.122 | 1653.7 | closing_ice_driveoff | closing ice cracking hard, driving the boarders off | -6 | -12.0 | -26.0 | -0.25 |
| 36 | 57.640 | 1729.2 | distant_creak_1969 | distant ship creak/groan at the 1969 last sighting | -11 | -17.0 | -31.0 | +0.45 |
| 37 | 59.540 | 1786.2 | snow_steps_1969 | travellers' boots crunching away from the frozen ship | -11 | -17.0 | -31.0 | -0.30 |
| 38 | 61.199 | 1836.0 | empty_wind_nobody | empty Arctic wind: nobody has found her since | -13 | -19.0 | -33.1 | +0.00 |
| 39 | 63.543 | 1906.3 | ghost_creak_nocrew | crewless hull creaking on alone (no captain, no crew, no engine) | -10 | -16.0 | -30.0 | -0.35 |
| 40 | 65.166 | 1955.0 | final_low_horn | final low horn answering the Arctic (she is not given back) | -10 | -16.0 | -30.0 | +0.15 |
| 41 | 67.059 | 2011.8 | final_chime | soft chime callback on the final chord | -12 | -18.0 | -32.0 | +0.30 |
