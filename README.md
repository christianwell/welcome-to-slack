# Welcome to Hack Club Slack — Chrome Extension

A Manifest V3 Chrome extension that runs a first-time onboarding tutorial
inside Slack Web for the Hack Club workspace (`E09V59WQY1E`).

The tour overlays a non-blocking guide on top of Slack: spotlights, an arrow,
and step cards that auto-advance. It starts by itself on the first visit and
stays out of the way afterwards.

## Install (unpacked)

1. Open `chrome://extensions`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this folder.
4. Pin the extension icon for quick access to the popup.
5. Visit the onboarding URL:
   <https://app.slack.com/client/E09V59WQY1E/C0A9PMV58R5>

The tour starts automatically on first visit and runs to completion without
manual clicks.

## Files

| File | Purpose |
|---|---|
| `manifest.json` | MV3 manifest, permissions, content-script registration |
| `background.js` | Service worker — popup ↔ content-script bridge |
| `content.js` | Onboarding engine (auto-advancing state machine, overlay) |
| `overlay.css` | Spotlight, tooltip, arrow, toast styles (namespaced `hc-`) |
| `popup.html` / `popup.css` / `popup.js` | Toolbar popup to restart / stop the tour |
| `icons/icon{16,48,128}.png` | Toolbar icons |

## Storage keys

Persisted in the Slack page's `localStorage`:

- `hc_guide_seen` — set when the user first starts or skips.
- `hc_guide_completed` — set when the tour finishes.
- `hc_guide_step` — current step index, used to resume.
- `hc_guide_substep` — sub-phase inside multi-phase steps (e.g. step 7).

Open the popup → **Restart tutorial** to clear and replay.

## Step flow (13 steps)

Informational steps have a **Next** button (or use <kbd>→</kbd> /
<kbd>Enter</kbd> to advance). **Action steps** (5: #help, 6: DM Christian,
9: #lounge) hide Next — the user must actually perform the action (click
the channel, search for Christian, send a DM) before the tour advances.
Steps that highlight a sidebar channel (5, 9) use a pulsing spotlight glow.
Step 6 is a multi-phase interactive tutorial where the user searches for
Christian, sends a DM, replies in a thread, and adds a reaction.

1. **Welcome** — community intro, "Start the tour"
2. **Sidebar + Channels** — explains the sidebar and how channels work
3. **Search** — the top search bar finds channels, people, messages
4. **Join Channels** — how to discover and join new channels
5. **#help** — highlights the `#help` channel + Gardeners
6. **DM Christian** — search, send a DM, reply in a thread, add a reaction
7. **Threads & Reactions recap** — explains why those features are useful
8. **Formatting** — bold, code blocks, links in messages
9. **#lounge** — highlights `#lounge`, say hi when ready
10. **Notifications** — mute channels, DND, notification prefs
11. **Be excellent & stay safe** — Code of Conduct + Shroud
12. **Meet Evan** — optional walkthrough to find and join `#eps-conduit`
13. **You're all set! 🎉** — confetti, Finish button

## Behavior & constraints

- **Self-paced:** Informational steps show a **Next** button. Action
  steps (5: #help, 6: DM Christian, 9: #lounge) hide Next — the user
  must perform the action to advance. No auto-advancing timers.
- **Interactive DM step:** Step 6 is a multi-phase tutorial that walks the
  user through searching for Christian, clicking their name in search
  results, and sending a real DM. No automation — the user does everything
  themselves.
- **Non-blocking:** The dim layer uses `pointer-events: none`, so the user
  can keep clicking Slack normally throughout the tour.
- **Keyboard controls:** Press <kbd>→</kbd> / <kbd>Enter</kbd> / <kbd>Space</kbd>
  to advance, or <kbd>←</kbd> to go back. Shortcuts stay out of the way
  when you're typing in Slack's composer (or any editable field), so the
  tour never hijacks a keystroke or message send.
- **Escape hatch:** Every non-final card shows a *Skip tutorial* button that
  stops the tour and surfaces a "Resume onboarding" pill.
- **Celebration:** Reaching step 13 fires a confetti burst (honors
  `prefers-reduced-motion`) to make finishing feel rewarding.
- **Accessible:** The step card is exposed as an `aria-live` `role="dialog"`
  so screen readers announce each step without trapping focus.
- **Graceful degradation:** Slack DOM selectors are tried in priority order
  with timeouts. If a target can't be found, the tooltip still renders.
- **SPA aware:** A URL-change watcher repositions overlays after Slack
  client-side navigations.

## Testing without Slack

A local harness mimics Slack's DOM hooks so you can verify the overlay and
state machine without logging in.

```bash
# Open in a real browser for manual click-through
google-chrome file:///$(pwd)/test/fake-slack.html

# Or run the headless smoke test (walks all 13 steps automatically)
./test/run-smoke.sh
```

The harness uses [`test/chrome-shim.js`](./test/chrome-shim.js) to stub
`chrome.runtime.*` and sets `window.__hcTestMode = true`, which tells
`content.js` to expose `window.__hcEngine` / `__hcOverlay` for inspection.

## Reset for testing

In the Slack tab's DevTools console:

```js
localStorage.removeItem('hc_guide_seen');
localStorage.removeItem('hc_guide_completed');
localStorage.removeItem('hc_guide_step');
location.reload();
```

Or just click **Restart tutorial** in the extension popup.
