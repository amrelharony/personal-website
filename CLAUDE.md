# CLAUDE.md

## Ask Amr, the chat: fixed questions and answers, no AI

Amr asked on 2026-12-25 to take the AI out of the chat. Visitors choose a question from buttons and
get an answer that is written in the repository, word for word. Do not bring back a model, a chat
server, free text or voice input unless Amr asks for it.

| File | What it does |
| --- | --- |
| `Js/amr-answers.js` | All questions, answers, links and topics, and the greeting on each page. **To change what Amr says, edit this file only.** |
| `Js/mascot-assistant.js` | The chat window: topics, questions, answers, options, and what Amr does meanwhile. |
| `Js/amr-sprite.js`, `Js/amr-mind.js`, `Js/amr-parts.js` | Amr himself: the figure in the corner, how he reacts to the page, and how he moves. |
| `Js/amr-props.js` | What he does with the buttons, cards and fields of the page: where he has to stand, how they move with him, and what he brings himself. It loads after the visitor's first movement. |
| `Js/amr-games.js` | Three small games on the page: paper ball, padel, and red light, green light. It loads when somebody plays. |
| `Assets/amr-natural/` | His pictures. `parts.json` says what belongs together, and `amr-291` to `amr-540` are 250 movements of eight drawings each. In those from `amr-416` on he handles something of the page, and `things` in the file beside the pictures says where it is. |
| `Css/ask-amr.css` | The look of all of it. |

- Every page loads `portfolio-context.js`, `amr-sprite.js`, `amr-answers.js` and `mascot-assistant.js`, in this order.
- Answers only state what the site itself says. When a fact changes on a page, change it in `Js/amr-answers.js` too.
- `npm run check` fails when a question has no topic, a link leads nowhere, a reaction doesn't exist, the number of
  speaking sessions is out of date, or the chat files start to use the network.
- He never needs a drawn movement (a film): every list of reactions also has one that works while its pictures are still on their way.
- The buttons of the page only move while he holds them: `Js/amr-props.js` sets `translate`, `rotate` and `scale` on them and takes them away again.
  Under the pointer they move at most 13 pixels, so nobody clicks beside them.
- When a file in `Assets/amr-natural/` changes, raise `VERSION` in `Js/amr-parts.js`, because browsers keep these files for a year.
- The chat stores nothing. It deletes what the AI version had saved in the visitor's browser: conversations (`localStorage`,
  keys that start with `elharonyclaw_history`) and downloaded models (Cache Storage, `webllm/…` and `transformers-cache`).

### What was removed

`api/chat.js` (the route to the OpenClaw gateway), `Js/chatbot-llm.js` (server chat, on-device WebLLM and the keyword
knowledge base), voice input with its Whisper fallback, and the terminal commands `llm`, `llm-load`, `llm-on` and
`llm-off`. The Supabase table `chat_usage` and the functions `check_chat_rate_limit` and `record_chat_usage` still exist
in the database, but nothing on the site calls them.

The site no longer reads `OPENCLAW_URL`, `OPENCLAW_API_KEY` and `OPENCLAW_MODEL`, so they can go from the Vercel project.
`SUPABASE_URL`, `SUPABASE_KEY` and `CRON_SECRET` must stay, `api/db-keepalive.js` needs them.

## The intro on the homepage

Cairo in cut paper, seen through the arch of the portrait. It has four versions (morning, midday, dusk, night), uses the
hour and the weather in Cairo, and ends with the arch, the name and the photo exactly where they stand on the page.

| File | What it does |
| --- | --- |
| `_index.html`, `#introOverlay` | When it plays. `data-plays="first-visit"`: by itself, once for a new visitor. `data-plays="button"`: only with Play intro in the footer. |
| `Js/intro.js` | Starts it, ends it with any key, tap or scroll, and shows a simpler version without 3D. |
| `Js/intro-3d.js` | The film: `TIMES`, the camera and the four stories. |
| `Js/intro-cairo.js` | The paper city, its colours for each hour, and the weather. |
| `Css/style.css`, "THE INTRO" | The colours of the sky and the greeting, because they show before the scripts arrive. |

- It is built on `createScene` from `Js/hero-scene-3d.js`. Whatever moves in the 3D portrait moves in the intro too.
- To see one: `intro dusk storm` in the terminal of the site, or `_intro.play({ hour: 'dusk', weather: 'storm' })` in the console.
- To see the first visit again, delete `amr_intro_seen` from `localStorage`. Safari deletes it by itself after seven days without a visit, so the intro can play again there.
- With reduced motion it never starts by itself, and Play intro shows a single picture.
