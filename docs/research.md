# Research notes

These notes record the products and ideas behind Lornwick, and the choices that followed.

## Sources considered

The brief named the landscape. No extra product survey was run for this build.

- **Winamp MilkDrop and AVS**, and their browser descendants **Butterchurn** and **Webamp**. People still want a picture that moves with the music and can switch looks without leaving the player. MilkDrop is fluid and preset-heavy. AVS is more geometric.
- **Band-mapped visualizers** in current players and DJ tools. Bass, mids, and treble drive different parts of the frame. A kick adds a short punch.
- **Common inputs**. Listeners expect a file, a microphone, and a way to try the toy with no setup. Export of a still or a short clip is useful for video and streams.
- **Readability**. A visualizer fails when the frame turns into noise. The picture has to stay intentional at a glance.

Comparable browser toys also include the classic oscilloscope and spectrum views in desktop players, and Lissajous / harmonograph plots used in audio teaching tools. Those views stay readable in monochrome.

## Decisions taken from that

- **Preset-like modes, not a MilkDrop clone.** Seven named modes replace a long preset list. Each mode has a fixed drawing rule so the frame stays legible on a black field.
- **Band split and beat pulse.** `AnalyserNode` data is reduced to bass, mid, and treble. Beat detection uses bass energy against a short history. Modes use those values for size, scatter, and a brief accent.
- **Three inputs, demo first.** The synth loop means the page looks alive with no file and no permission prompt. File open, drag and drop, and microphone cover the usual sources.
- **Export.** PNG is always available. WebM recording is offered when the browser supports `MediaRecorder`.
- **Monochrome OLED chrome.** The brief asked for black, white, and grey only. Colour gradients from typical music UIs were left out. Grain, hairline rules, and registration marks keep the overlay from looking empty.
- **Thin overlay.** Transport and mode controls sit on the picture, then hide, so the visualizer can fill the window the way a player visual does.

## What was not copied

No Butterchurn presets, AVS code, or third-party visualizer source was used. The demo audio is scheduled synthesis, not a sample pack.
