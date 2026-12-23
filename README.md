# Lornwick

Lornwick is a black-and-white music visualizer that runs in the browser. It reads a local audio file, the microphone, or a built-in synth loop, then draws the signal on a full-window canvas.

Everything stays on the machine. There is no account, no upload, and no network request after the page loads.

## Run

From this folder:

```bash
python3 -m http.server 8765
```

Open [http://127.0.0.1:8765/](http://127.0.0.1:8765/). A static server is the reliable path. Opening `index.html` as a file also works in most browsers, but microphone access and some audio APIs prefer `http://`.

If port 8765 is already taken, pick another port and use that number in the URL.

To start on the demo loop:

[http://127.0.0.1:8765/?demo=1](http://127.0.0.1:8765/?demo=1)

`mode=1` through `mode=7` selects the visual. `preview=1` keeps the overlay visible. `chrome=0` hides the overlay. `selftest=1` runs the logic checks and writes the result on the page.

## Features

- Three sources: demo synth, local file (button or drag and drop), microphone
- FFT spectrum, waveform, bass / mid / treble meters, and beat detection
- Seven canvas modes: Radial, Bars, Scope, Field, Contour, Figure, Lattice
- Crossfade when the mode changes
- Overlay controls that hide after a few seconds of idle time
- Transport for file and demo: play, pause, seek, volume, track name
- PNG still of the canvas
- Short WebM clip when `MediaRecorder` is available
- Keyboard control and a visible focus ring

The demo loop is original synthesis: kick, snare, hats, bass, and a short melodic line. It is not a recording of an existing track.

## Controls

| Control | What it does |
| --- | --- |
| Demo | Play the built-in loop |
| Open file | Choose a local audio file |
| Microphone | Ask for mic access and visualize the input |
| Play / Pause | Start or stop file or demo playback |
| Seek | Move through the file or demo loop |
| Vol | Output level |
| Sensitivity | Scale how strongly the picture follows the signal |
| Smoothing | Analyser smoothing, 0 to 0.92 |
| Bars | Spectrum resolution for bar-based modes |
| Rotation | Spin speed for Radial, Figure, and Lattice |
| Mirror | Reflect bars, scope, radial spokes, and lattice wedges |
| Save PNG | Download the current canvas |
| Record | Capture about six seconds of canvas video as WebM |
| Full screen | Toggle full screen |

### Keyboard

| Key | Action |
| --- | --- |
| `1` to `7` | Switch mode |
| `Space` | Play or pause |
| `F` | Full screen |
| `H` | Hide or show the overlay |

## Modes

1. **Radial** draws a spectrum ring. Bass widens the inner circle. A beat thickens it.
2. **Bars** draws a spectrum analyzer. Mirror folds the bars across the midline.
3. **Scope** draws the waveform as a crisp line, with no glow.
4. **Field** pushes a particle field outward on bass and scatters it on treble.
5. **Contour** stores recent spectra and draws scrolling contour lines.
6. **Figure** plots a Lissajous curve from delayed waveform samples.
7. **Lattice** repeats spectrum lines around the center in a mirrored kaleidoscope.

Bass, mids, and treble feed different parts of each picture. Beat detection compares current bass energy with a short history and fires a pulse when the level jumps past the local threshold.

## Tech notes

- Plain HTML, CSS, and JavaScript. No bundler and no third-party runtime.
- Web Audio `AnalyserNode` with `fftSize` 2048.
- File playback uses `HTMLAudioElement` and `createMediaElementSource`.
- The demo loop is synthesized into an `AudioBuffer` in the page, then played with `AudioBufferSourceNode`.
- The microphone connects to the analyser only, so the speakers do not feed back.
- Drawing is Canvas 2D. Device pixel ratio is capped at 2.
- System fonts only. The mark and favicon are inline SVG.
- PNG export uses `canvas.toBlob`. Recording uses `canvas.captureStream` and `MediaRecorder`.

## Self-test

```bash
python3 -m http.server 8765
```

Then open `http://127.0.0.1:8765/?selftest=1`. The page title becomes `Lornwick selftest pass` when the checks succeed.

## License

MIT. See [LICENSE](LICENSE).

Part of my [portfolio](https://github.com/bbdll/portfolio).
