# CLAUDE.md

## RESOLVED — AI chat: text formatting + voice input

**Goal:** Give the site's AI chat (1) LLM text formatting — **bold**, *italic*, emojis;
(2) voice / sound input.

**Status:** ✅ Done. The site now uses its **own in-repo chat panel** as the live chat
surface (matching `bilingualexecutive`), and that panel already has formatting + voice.

### What the site does now
- The 3D mascot float (`Js/mascot-assistant.js`, loaded dynamically by `Js/site.js`)
  opens the **in-repo `.mascot-chat` panel** directly. `onMascotClick` no longer forwards
  to any external bubble.
- **Formatting:** `renderText()` in `Js/mascot-assistant.js` renders light Markdown
  (`**bold**`, `*italic*`, code, links, lists); the system prompt in `api/chat.js` asks the
  model to use bold/italic/emoji tastefully.
- **Voice:** the panel's mic button uses the native Web Speech API when available, and falls
  back to an on-device Whisper model (`@xenova/transformers`, `whisper-tiny.en`) for browsers
  without it (e.g. Firefox). Mobile excluded from the Whisper path.
- **Backend / engine:** the panel drives `window._AskAmrAPI` in `Js/chatbot-llm.js`, which
  tiers **server → local WebLLM → KB**: primary is `api/chat.js` (GLM-5.1 via the OpenClaw
  gateway at `chat.amrelharony.com/v1`); fallback 1 is an on-device WebLLM model; fallback 2
  is a keyword-matched knowledge base (which also feeds the panel's topic chips).
- **Terminal chat removed:** the separate in-terminal "Ask ElharonyClaw" chat (`ask`/`amr`
  commands + their renderers/welcome/CSS) was deleted so the mascot panel is the only chat
  surface. `Js/chatbot-llm.js` keeps the shared engine above plus the terminal's `llm*`
  model-control commands; `Js/terminal-commands.js` no longer registers `ask`/`amr`.

### How we got here (the key finding)
The earlier hypothesis — "both sites load the same external `chat-widget.js`, the difference is
config in `window.AmrChatConfig`" — was **wrong**. With `amrelharony/bilingualexecutive` now in
session scope, we confirmed the reference site does **not** load any external widget; it opens its
own in-repo mascot panel (`js/mascot/mascot-assistant.js`) which has formatting + voice built in.
This repo's in-repo panel was already a superset of it (it also has the Whisper fallback) — it just
wasn't being shown, because the mascot forwarded clicks to the external
`https://chat.amrelharony.com/widget/chat-widget.js` widget.

### The change (branch `claude/charming-pascal-73cfl4`)
- `Js/mascot-assistant.js` — `onMascotClick` now opens the in-repo panel directly
  (removed the `#amr-chat-bubble` forwarding; also cleaned the dead reference in the disabled
  `showAutoComment`).
- `_index.html` — removed the external widget entirely: the `window.AmrChatConfig` script, the
  `chat-widget.js` `<script>`, the `#amr-chat-*` / `.amr-msg-*` style overrides, and the
  thinking-dots DOM-hook script.
- Earlier commits on this branch (`7e96fc6`, `c5b7028`, `316b77a`) added the formatting prompt +
  italic rendering and the voice hardening / Whisper fallback to the in-repo panel.

### If formatting/voice ever needs more work
It all lives in this repo now — edit `Js/mascot-assistant.js` (panel UI, `renderText`, voice),
`api/chat.js` (system prompt / backend), and `Js/chatbot-llm.js` (the `_AskAmrAPI` chat engine:
KB + WebLLM + server). There is no longer a separate external widget project in the loop for this
site.
