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
