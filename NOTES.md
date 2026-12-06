# Baychimo Ghost Ship — build notes

Queue 2 story 1 (user chose all 20 obscure stories 2026-12-06). Built for
GitHub rendering (build started while Lake Nyos rendered there; Lake Nyos
finished during the build, so this is the critical path — no idle gap).
Blanket ALWAYS approval. Full local render NOT run. $0 spent.
Other projects/Drive untouched.

## Verified numbers
- Facts verified 2026-12-06 (Wikipedia SS Baychimo, Univ. of Alaska GI,
  Manitoba Museum): steel-hulled 1,322-ton Hudson's Bay Company cargo steamer
  (built 1914 Sweden, acquired 1921, nine Arctic voyages). Trapped in pack
  ice 1 Oct 1931 near Barrow, Alaska loaded with furs; crew walked 0.5 mile
  to shelter, ship broke free; mired again 8 Oct; aircraft retrieved 22 crew
  15 Oct, 15 stayed in a wooden hut; 24 Nov blizzard, ship gone, captain
  assumed sunk, all men alive. Found days later 45 miles south ice-packed;
  valuable furs removed by air, ship abandoned. Sighted/boarded repeatedly
  for decades (1932-1939 boardings, Mar 1962 Inuit sighting), last recorded
  sighting 1969 frozen between Point Barrow and Icy Cape — 38 years unmanned.
  2006 Alaska search project has not found her; fate unknown, presumed sunk.
- Script: 235 words, 21 sentences (SCRIPT.md, facts + sources at top).
- Voice: avocado_v2:vdc_3756, speed 135, English steady tone.
  voice/voice.wav 67.809 s (48 kHz mono), 3.47 words/s. voice/words.json:
  235 words aligned (sentence-scale 0.8881, last word end 67.809 s).
- Total frames: 2034 at 30 fps (67.8 s). Composition BaychimoShort,
  1080x1920 base, scale 1.3333 -> 1440x2560 (2K). No captions/labels.
- Shots: 10 (shots.json; flash at frame 113).
  1 hook ghost ship alone in pack ice, golden 0-113 | 2 setting trading
  coast 113-288 | 3 trapped + crew walks to Barrow 288-493 | 4 free/grabbed/
  plane/hut 493-751 | 5 blizzard + gone, golden 751-906 | 6 luckily/
  unluckily/found south/furs removed 906-1228 | 7 merry-go-round bathtub
  analogy, golden 1228-1498 | 8 decades sightings/boardings 1498-1696 |
  9 1969 last sighting 1696-1876 | 10 callback ship alone at sunset, golden
  1876-2034.
- Audio: audio/mix.wav exact voice length (67.809 s, 48 kHz stereo 24-bit);
  integrated -14.0 LUFS (ffmpeg ebur128 verified), true peak -1.2 dBTP,
  LRA 3.2 LU. Music +3 dB / SFX -6 dB. Music dead stop when the blizzard
  clears and the ship is gone (28.091 s), returns at "Why didn't the ice
  crush her?" (40.928 s); music-box merry-go-round analogy; 41 SFX cues
  (ice cracks, hull groans, snow steps, aircraft flyby, blizzard swell,
  dogsled bells, ladder clanks, toy-boat splashes, final low horn + chime).
  Stems + cue sheet in audio/ (cues.md).
- TypeScript: tsc --noEmit clean (re-verified after final camera tweak).
- Stills: every shot visually inspected at scale 0.5 (out/stills/, local
  only), 2 fix rounds: cameras pulled back (ship cropped, house blocking),
  cast scaled up, captain out of bridge box, softer smoke, warmer hull,
  smaller floes, softer cracks, channel only in open water, rectangular fur
  bales, round snowflakes, blizzard whitens sky, tub camera out of tub wall,
  walk-shot camera (hull blocked it), hut roof, kid/parent + travellers
  repositioned, ladder climb sped up; final analogy tweak (toy boat larger,
  camera closer) after spot-check. Minor: bow/stern tips crop in hook/
  callback (ship reads big), deck crew small at distance.
- 5-frame 2K test: frames 60, 620, 1060, 1360, 1950 (out/test-2k/, local
  only) — see final numbers in the build report; local SwiftShader speed
  ~170-214 s/frame while other builds shared the VM. GitHub runners
  ~12 s/frame on previous videos, expect roughly 30-50 min across 20 ranges.

## World / cast
- ~68 m steel steamer (lofted black hull, red waterline, white
  superstructure, buff-banded funnel, two masts/booms/rigging, hatches, fur
  bales/crates, lifeboat, portholes, snow) in a pack-ice sea with dark
  cracks, closing floe ring, drifting field floes/ridges/mist, open-water
  channel + wake when free. Coast town + trading post (z~70), log hut at
  (-35,35) with chimney smoke, bush plane on skis, dogsled + 5 dogs, rope
  ladder, carried fur bales + cache, blizzard snow + whiteout fog/sky,
  giant claw-foot bathtub at PARK with faucet, icy water, circling ice
  chunks and toy steamer. Smoke only in crewed shots 2-4.
- Cast: crew + captain in fur-hooded parkas, kid + parent for the bathtub
  analogy, hunters, sailors boarding by ladder, Inuit travellers in parkas
  (shot 9, respectful, distant). Final look values unchanged from template.

## Render path (GitHub)
- Repo: https://github.com/najeebkhan1075/baychimo-short (public).
  Everything pushed EXCEPT .github/workflows (gh token lacks workflow scope).
- Workflow file for parent to add via GitHub web UI:
  ~/workspace/baychimo-workflow-render.yml
  Adapted from the proven lake-nyos workflow: 20 ranges covering frames
  0-2033 continuously (14x102 + 6x101), ffmpeg install, frames-XX backup
  artifacts uploaded BEFORE encode, image2 encode with -framerate 30 before
  -i, absolute concat paths, numpy+pillow before QA, QA failure fails the
  job, final artifact baychimo-final containing baychimo-video.mp4. (Mux
  deliberately has no -shortest, which truncated endings on earlier projects.)
- Local fallback: run-chunks-frames.sh (50-frame chunks, verified-skip,
  41 chunks) + remotion/scripts/render-frames.mjs (SwiftShader wrapper,
  per-frame JPEGs, resume).
- Parent: add workflow via browser, trigger a FRESH workflow run, assign
  watchman. Verify final artifact frame count = 2034 before delivery; repair
  from frames-XX backups if the stitch truncates (never re-render finished
  frames). On completion: numbered delivery, Drive "3D 2k shorts" upload with
  continuing number, title + hashtags file, inform user of total done.
