# Wanderer demo video

The source of `docs/media/wanderer-demo.mp4` (42 s, 1920x1080, 24 fps, no audio). It is a [HyperFrames](https://hyperframes.heygen.com) composition: one HTML file with a GSAP timeline.

Each scene is a real screenshot of the running app, with a short caption below it. The screenshots are in `assets/shots/`. The user "Wren" and the sample data are local test data. The 24 characters are the starter characters of the app.

## Make the screenshots again

Skip this step if the screenshots are still good.

1. Start a local Postgres, the API and the web app (see the main [README](../../README.md)).
2. Add the starter characters: `node --env-file=.env dist/scripts/seed-starter-characters.js` (run it in `apps/api`, after `pnpm --filter @wanderer/api build`).
3. From the repository root, run `node docs/video/capture.mjs`. It makes a demo user with a session and writes PNG files to `docs/video/shots/`.
4. Convert the PNG files to JPEG in `assets/shots/` (the video uses these):

   ```sh
   for f in shots/*.png; do ffmpeg -y -i "$f" -q:v 3 "assets/shots/$(basename "$f" .png).jpg"; done
   ```

## Render

Needs Node.js, ffmpeg and Chrome Headless Shell (`npx hyperframes doctor` checks them). Run from this folder:

```sh
npx hyperframes@0.10.2 check                       # lint and layout check
npx hyperframes@0.10.2 preview                     # live preview in the browser
npx hyperframes@0.10.2 render -q standard -o /tmp/raw.mp4

# Make the small MP4 and the GIF preview that the README shows
ffmpeg -i /tmp/raw.mp4 -r 24 -c:v libx264 -crf 30 -preset veryslow -tune stillimage -pix_fmt yuv420p -movflags +faststart -an ../media/wanderer-demo.mp4
ffmpeg -i ../media/wanderer-demo.mp4 -vf "fps=4,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=48:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" -loop 0 ../media/wanderer-demo.gif
```

Rendering is local. It needs no account. GSAP and the fonts are in `assets/`, so a render needs no network.
