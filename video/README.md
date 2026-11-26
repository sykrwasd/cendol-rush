# Project video (demo + market pitch)

`make-video.mjs` builds the submission video automatically:

* **Part A, app demo:** real recordings of the game (Google Chrome running in the background, invisibly):
  playing a customer, the fuzzy explanation panel (fuzzification, rules, centroid), and the Fuzzy
  Logic Sandbox with inputs being changed live.
* **Part B, market & value:** slides from `slides.html` covering target users, the problem, value,
  revenue model, SWOT and growth roadmap.
* **Narration** with the built-in Windows English voice, plus English subtitles.

```powershell
node video/make-video.mjs              # → video/out/cendol-rush-video.mp4 + .srt
node video/make-video.mjs --no-voice   # same video, silent: record your own voice over it
node video/make-video.mjs --only=title,users   # re-render a few scenes while editing
```

It needs ffmpeg on PATH, Google Chrome (Edge is a fallback, but on some PCs it throttles background pages after ~20 s and freezes the recording) and Windows for the narration voice. Output goes to `video/out/`, which git ignores.

## Editing

* **What is said:** the `text` of each scene in `scenes.mjs`.
* **What is shown:** the slides in `slides.html` (open `http://localhost:5173/video/slides.html?s=swot`
  while `npm run dev` is running), or the `run` script of a live scene in `scenes.mjs`.
* Scene length follows the narration automatically.

## Using your own voice (recommended)

A lecturer usually expects to hear the student. The simplest route:

1. Run `node video/make-video.mjs --no-voice`.
2. Open the silent video in **Clipchamp** (built into Windows) or **CapCut**, record a voiceover while
   it plays, and read the narration from `video/out/cendol-rush-video.srt` or `scenes.mjs`.
3. Export it as MP4.

Alternatively, record yourself live with **OBS** (installed) or **Win + Alt + R** (Xbox Game Bar)
while you play `npm run dev`, following the same script.

## Submitting

Upload the MP4 to **Google Drive** (Share → "Anyone with the link") or to **YouTube as Unlisted**,
then submit that link. On YouTube you can also upload the `.srt` file as subtitles.
