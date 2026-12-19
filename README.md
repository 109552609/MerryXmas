# MerryXmas

Local mirror of the **WrapPlay C22 "Aurora Noël"** Christmas tree page:
<https://wrapplay.com/c22/>

## Run

```bash
python3 serve.py
```

Then open <http://localhost:12000/c22/> (or <http://localhost:12000/>).

`PORT` can be changed with the environment variable, for example:

```bash
PORT=8080 python3 serve.py
```

## What is included

- `site/c22/` — the C22 scene, themes, audio, fonts and UI assets.
- `site/c22/wp-purple-stage.html` — the purple theme scene.
- `site/c22-v3/`, `site/c22-v13/`, `site/immutable/` — renderer and font assets.
- `site/gallery/` — small local landing page used by the "back to gallery" link.
- `site/privacy/` — local privacy note for the mirror.

## Local photo upload

The original page uploads photos through a phone QR flow backed by a payment API.
This mirror keeps the same album UI but lets you pick photos from the local device:

- The **＋ 本机上传** tile in **回忆相册** opens a file picker.
- Photos are resized in the browser and stored in `localStorage`.
- Up to 5 photos are allowed in the trial album, matching the original free tier.
- Photos are sent only to the embedded scene; nothing is uploaded to a server.
