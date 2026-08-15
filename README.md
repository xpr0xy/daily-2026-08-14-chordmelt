# Chordmelt

A deterministic minor-nine dub chord foundry for UKG, dubstep, and bass production. Choose a root, shape the tail, stereo spread, and scorch, audition natively, then export a stereo 48 kHz / 16-bit PCM WAV for Ableton.

## run

```sh
npm install
npm run build
python3 -m http.server 4175 --directory docs
npm test
npm run validate:wav -- qa/chordmelt-test.wav
```
