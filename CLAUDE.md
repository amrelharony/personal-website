# CLAUDE.md

## ACTIVE TASK (handoff) — AI chat: text formatting + voice input

**Goal:** Give the site's AI chat (1) LLM text formatting — **bold**, *italic*, emojis;
(2) voice / sound input.

### ⚠️ Critical finding: there are TWO chat surfaces
1. **LIVE chat = external widget.** Loaded from `https://chat.amrelharony.com/widget/chat-widget.js`
   (`_index.html:1122-1133`). Its bubble `#amr-chat-bubble` is hidden; its panel `#amr-chat-panel`
   is restyled. The 3D mascot float forwards clicks to `#amr-chat-bubble`
   (`Js/mascot-assistant.js:1682-1688` → "external OpenCLA widget"). **This widget's UI and its LLM
   system prompt live in a SEPARATE project hosted on `chat.amrelharony.com` — NOT in this repo.**
2. **In-repo fallback = `.mascot-chat` panel** in `Js/mascot-assistant.js`, backed by `api/chat.js`
   (GLM-5.1 via OPENCLAW proxy) + local WebLLM in `Js/chatbot-llm.js`. Only opens when the external
   widget bubble is absent → rarely in production.

### What was changed on branch `claude/charming-pascal-73cfl4`
Commits: `7e96fc6`, `c5b7028`, `316b77a`. **These all target the IN-REPO fallback, NOT the live
external widget, so they do NOT appear on the live site.**
- **Formatting:** added "use light Markdown (bold/italic/emoji)" to system prompts in
  `api/chat.js:17` and `Js/chatbot-llm.js` `buildSystemPrompt()`; taught the terminal renderer in
  `Js/chatbot-llm.js` to render `*italic*` (it only did `**bold**`).
- **Voice hardening:** `Js/mascot-assistant.js` native Web Speech path — error toasts
  (blocked mic / no-speech / no-device), "Listening…" placeholder, safe start/stop.
- **Voice fallback:** `Js/mascot-assistant.js` `setupWhisperVoice()` — on-device Whisper
  (`@xenova/transformers`, `whisper-tiny.en`) for browsers without the Web Speech API (e.g. Firefox);
  records via MediaRecorder, decodes to 16 kHz mono, transcribes, drops text into the input. Mobile excluded.

### Why nothing "applied" on the live site
The user interacts with the **external `chat.amrelharony.com` widget**. Its message rendering and
system prompt are in that separate project; our edits only touched the in-repo fallback. (Also: the
commits are on the feature branch, not deployed.)

### Reference implementation the user pointed to
`bilingualexecutive.amrelharony.com` reportedly already has formatting + voice.
Repo: `https://github.com/amrelharony/bilingualexecutive` — **PRIVATE**.

### BLOCKER (as of handoff)
Could not read the reference by any available means:
- Site fetch (`bilingualexecutive…`, `chat-widget.js`) → **403** (bot protection).
- Wayback Machine → no snapshot.
- `git clone` → private, needs auth.
- GitHub MCP → **denied**; session scoped to `amrelharony/personal-website` only.
- `add_repo` / `list_repos` tooling → **not available** in the session.

### NEXT STEPS (new session)
1. **Unblock the reference:** add `amrelharony/bilingualexecutive` to the session's repo scope
   (Claude Code web/app environment settings), OR have the user paste its chat config.
2. **Strongest hypothesis:** both sites load the SAME `chat-widget.js`, so the difference is almost
   certainly **config** in `window.AmrChatConfig`. This repo's is bare:
   `window.AmrChatConfig = { whatsappNumber: null };` (`_index.html:1122`). Compare with
   bilingualexecutive's `AmrChatConfig` block and replicate the relevant keys here → this targets the
   **real** widget the user actually uses.
3. If the widget lacks these features entirely, the change must go into the `chat.amrelharony.com`
   widget project (separate repo).
4. **Alternative product option:** switch the mascot to open the in-repo `.mascot-chat` panel (already
   has voice + formatting from this branch) instead of forwarding to the external widget — but first
   verify auth/rate-limit parity with the widget.

### Resume
WIP is on branch `claude/charming-pascal-73cfl4`:
```
git fetch origin claude/charming-pascal-73cfl4
git checkout claude/charming-pascal-73cfl4
```
Then read this file's "NEXT STEPS" and start at step 1.
