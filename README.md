# Agent 47

A realistic 3D budgie in your browser. Show her your hand and she nibbles it, climbs on and rides along.

**[Meet her](https://rachitkhurana.github.io/agent-47/)** (a 35 MB download; best in Chrome on a laptop with a webcam)

![Agent 47 riding on a see-through hand](docs/ride.jpg)

She is modelled after a real sky-blue budgie, also called Agent 47, and so are her habits.

## Things to try

Press **Say hello**, hold your hand up for a second, then reach slowly towards her. She gives hints as you go, and forgets them when you close the page.

- **Her beak:** she nibbles your fingertip.
- **Her head:** she leans into the scratch.
- **Her feet:** she lifts one and puts it on top of your finger. Hers goes on top.
- **Her lower belly, finger sideways:** she steps on, one foot and then the other. Move slowly and she rides along. Bring her back to the branch and she steps off.
- **Carry her out of the picture:** she peeks at you till the end, then flies back in.

Wave, smile or give a thumbs up, too. With the mic on she hears you talk and whistle.

![She peeks from the edge of the picture](docs/peek.jpg)

## Your camera stays yours

Video and sound are used in memory on your device, then dropped. Neither is ever recorded or sent. The live site counts visits with Google Analytics (no ads, and no cookies in Europe), clicks on the link to my portfolio and clicks on the share buttons, and tells it nothing about your camera, your mic or what you do with her. The page's security policy blocks requests to any other server, and `tools/live-check.mjs` tests that on the real site.

## Run it

```sh
npm install
npm run dev     # http://127.0.0.1:4747
```

## How it works

| File | What it does |
|---|---|
| `src/rig.js`, `src/life.js` | Skeleton channels, reflexes, moods and actions |
| `src/sight-worker.js`, `src/senses.js` | Face and hand tracking with MediaPipe, hearing |
| `src/handfit.js` | Depth from one webcam: bones can't shrink, so a finger that looks short must point at you |
| `src/solid.js` | Her mesh as a distance field, so hands can't pass through |
| `src/reach.js` | Your hand in her world, and what each touch means |
| `src/feet.js` | Foot placement, climbing, riding, peeking |
| `src/start.js`, `src/hints.js` | The first screen and the hints beside her |
| `src/share.js` | Share panel and the story picture (rendered fresh, never the webcam or your hand) |
| `src/voice.js` | Her synthesised voice |
| `mind/` | Training a 270M-parameter model to choose her mood and next action |

Her mind is an experiment. It isn't on the live site and the trained weights aren't included; `mind/README.md` explains how to train it. Then run `mind/serve.py` and open `http://127.0.0.1:4747/?mind`.

The tests in `tools/` drive her with a simulated hand. They need Chrome and the dev server: `node tools/feet-test.mjs`.

## Limits

- Depth comes from one ordinary webcam, so expect an error of a centimetre or two, more in dim light.
- Don't point straight into the lens: your fingertip hides the rest of the finger.
- Not tested on phones yet.

## Licence

The code is MIT. Agent 47's model is CC BY-NC 4.0: share and adapt it with credit, not commercially. Details in [ASSETS.md](ASSETS.md). Photos and videos of the real bird are not included.
