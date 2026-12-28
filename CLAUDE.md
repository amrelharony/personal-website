# CLAUDE.md

## Ask Amr, the chat: written answers, and an AI for typed questions

Visitors choose a question from buttons and get an answer that is written in the repository, word for word. Since Amr asked for
it on 2026-12-27 they can also type a question, which the AI service of Amr's sites answers from what this site says.

| File | What it does |
| --- | --- |
| `Js/amr-answers.js` | All questions, answers, links and topics, the greeting on each page, and the address of the AI service. **To change what Amr says, edit this file only.** |
| `Js/mascot-assistant.js` | The chat window: topics, questions, answers, typed questions, options, and what Amr does meanwhile. |
| `scripts/ask-amr-notes.mjs` | What the AI knows: the written answers and the text of the pages. `--show` prints it. Every release publishes it as `/ask-amr.txt`. |
| `Js/amr-sprite.js`, `Js/amr-mind.js`, `Js/amr-parts.js` | Amr himself: the figure in the corner, how he reacts to the page, and how he moves. |
| `Css/ask-amr.css` | The look of all of it. |

- Every page loads `portfolio-context.js`, `amr-sprite.js`, `amr-answers.js` and `mascot-assistant.js`, in this order.
- Answers only state what the site itself says. When a fact changes on a page, change it in `Js/amr-answers.js` too. The AI gets
  the new text with the release.
- `npm run check` fails when a question has no topic, a link leads nowhere, a reaction doesn't exist, the number of
  speaking sessions is out of date, the chat talks to anything but the AI service, or `/ask-amr.txt` would show an email address,
  WhatsApp or Telegram. The homepage hides those on purpose.

### Typed questions

- The AI service is shared by all of Amr's sites and is not part of this repository. No key, rule or model name belongs here.
- When the chat opens it asks the service whether it is on. Only then the box shows. Without the service, or when its budget for
  the day is used up, the chat has just the buttons. An empty `ai` in `Js/amr-answers.js` switches typed questions off here.
- A question goes out only when the visitor sends it, with the last three questions and answers and the name of the page.
- Every such answer is marked as an AI answer, and the line under the box names whose AI it is. Keep both, the provider asks for it.
- What the AI writes is shown as text. Only paragraphs, lists, bold words and https links are turned into elements, by `write()`.
- No voice input. The chat stores nothing. It deletes what an earlier AI version had saved in the visitor's browser:
  conversations (`localStorage`, keys that start with `elharonyclaw_history`) and downloaded models (Cache Storage, `webllm/…`
  and `transformers-cache`).

### What was removed on 2026-12-25

`api/chat.js` (the route to the OpenClaw gateway), `Js/chatbot-llm.js` (server chat, on-device WebLLM and the keyword
knowledge base), voice input with its Whisper fallback, and the terminal commands `llm`, `llm-load`, `llm-on` and
`llm-off`. The Supabase table `chat_usage` and the functions `check_chat_rate_limit` and `record_chat_usage` still exist
in the database, but nothing on the site calls them.

The site no longer reads `OPENCLAW_URL`, `OPENCLAW_API_KEY` and `OPENCLAW_MODEL`, so they can go from the Vercel project.
`SUPABASE_URL`, `SUPABASE_KEY` and `CRON_SECRET` must stay, `api/db-keepalive.js` needs them.
