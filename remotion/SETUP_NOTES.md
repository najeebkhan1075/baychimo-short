# Baychimo Ghost Ship — setup notes

See ../NOTES.md for the full build record (numbers, shots, audio, test results,
GitHub render path). Composition: BaychimoShort, 2034 frames, 30 fps, 1080x1920
base, scale 1.3333 for 1440x2560 (2K). Render scripts in scripts/
(render-frames.mjs with SwiftShader wrapper, per-frame JPEGs, resume).
Workflow for GitHub Actions lives outside the repo at
~/workspace/baychimo-workflow-render.yml (gh token lacks workflow scope;
parent adds it via the GitHub web UI and triggers a fresh run).
