# Pre-recorded voice clips

Drop audio files in this folder named `step1.mp3` … `step12.mp3` and the
extension will use them instead of the browser's text-to-speech.

Supported extensions (probed in this order): `mp3`, `ogg`, `wav`, `m4a`.

If a file for a given step is missing, that step falls back to Web Speech
narration using the inline text in `content.js`.

## Suggested script (matches the on-screen text)

| Step | File | Line |
|---|---|---|
| 1  | `step1.mp3`  | "Welcome to Hack Club Slack. I'll guide you step by step." |
| 2  | `step2.mp3`  | "Start by saying hey to the community." |
| 3  | `step3.mp3`  | "Nice! You just sent your first message." |
| 4  | `step4.mp3`  | "These are channels. This is where conversations happen." |
| 5  | `step5.mp3`  | "If you need help, this is the place to ask questions." |
| 6  | `step6.mp3`  | "We keep Hack Club safe with clear community rules." |
| 7 (search) | `step7.mp3`  | "This is our search bar. You can search for channels, messages, and people. Let me show you Shroud." |
| 7 (Shroud) | `step7b.mp3` | "This is Shroud. If you see anything wrong, report it here. You can report anonymously or with your username." |
| 8  | `step8.mp3`  | "Now let's go to Lounge. This is where most conversations happen." |
| 9  | `step9.mp3`  | "You can read first or join whenever you feel comfortable." |
| 10 | `step10.mp3` | "When you're ready, try sending your first message. People will welcome you." |
| 11 | `step11.mp3` | "If you need help, use the help channel. If something feels wrong, use Shroud." |
| 12 | `step12.mp3` | "You're ready to explore Hack Club Slack. Welcome." |

> **Step 7 is a two-phase step.** Phase 0 highlights the search bar
> (`step7.mp3`); phase 1 runs after navigating to the Shroud DM
> (`step7b.mp3`). Provide both files, or leave either out to fall back to
> text-to-speech for that phase.

## How to record

Easy options:

- **macOS / iOS** — open Voice Memos, record, share → "Save to Files", then
  convert with `afconvert -f mp4f -d aac infile.m4a outfile.m4a` (or just
  leave as `.m4a`, the extension supports it).
- **Linux** — `arecord -f cd -d 5 step1.wav` then `ffmpeg -i step1.wav -b:a 96k step1.mp3`.
- **Any browser** — use https://online-voice-recorder.com (download as MP3).
- **AI TTS** — ElevenLabs, OpenAI TTS, or Google Cloud TTS; export each line
  as a separate MP3.

Keep clips short (1–4 seconds). The extension calls `stop()` between steps
so a long clip will be cut off when the user advances.

## Notes

- Chrome may block audio autoplay until the user has interacted with the
  Slack page. The first step's audio may be silent if the user hasn't
  clicked yet — subsequent steps will work normally.
- Users can mute narration any time with the 🔊 button in the step card
  or the popup toggle. The preference is stored in `localStorage` under
  `hc_voice_enabled`.
