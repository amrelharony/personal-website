// What each 3D book looks like and what its preview pages say. The words come
// from this site, the printed back covers and the books' own public pages.
// Sample pages are images of the book's real pages, at the book's proportions (square for
// Agile at Work):
//   pdftoppm -f 11 -l 11 -singlefile -scale-to-x 1000 -scale-to-y 1600 -png book.pdf 11
// saved as lossless WebP for text and quality 77 for comics. Keep even numbers on the left, and an odd count of pages.
const exec = { cloth: '#142644', endpaper: '#2f8a84', ink: '#14294a', accent: '#0b7a70' };
const comic = { ratio: 1, ink: '#1b1f24', accent: '#b5481f' };
const sample = (id, number, about) => ({ number, image: `books/${id}/${number}.webp`, about });

export const BOOKS = {
  'bilingual': {
    ...exec, ratio: .7, depth: 15.5,
    label: 'Book 01', title: 'The Bilingual Executive',
    front: 'books/bilingual-front.webp', small: 'books/bilingual-front-small.webp',
    spine: 'books/bilingual-spine.webp', back: 'books/bilingual-back.webp',
    link: { href: 'https://bilingualexecutive.amrelharony.com/the-bilingual-executive/', text: 'Explore the 10 chapters' },
    ar: { ios: '/Assets/book.usdz', android: '/Assets/book.glb' },
    pages: [
      { title: 'The Bilingual Executive', sub: 'How to Build the Agile Bank and Survive the Fintech Tsunami', by: true },
      { head: 'Start here if…', big: 'A customer waits weeks for a decision that takes just a few minutes of work.',
        text: ['Follow a loan application through the teams, data and approvals that determine its fate.'] },
      { head: 'You will learn how to', list: ['Dismantle the “Clay Layer” of middle management that blocks innovation.',
        'Implement “Agile Data Governance” to stop the war between Compliance and Tech.',
        'Shift from “Project” to “Product” and stop destroying institutional knowledge.',
        'Deploy the “Lighthouse Strategy” to prove value in 90 days.'] },
      { head: 'Meridian Trust', big: 'What makes customers wait?',
        text: ['And when AI handles a decision, who gets the final say? These two questions keep coming up at a fictional bank.'] },
      { head: 'Keep reading', big: 'A field manual for bridging the gap between the Boardroom and the Server Room.', text: ['The book has 10 chapters. A 21-page summary is on the books page as a PDF.'] },
    ],
  },
  'human-ai': {
    ...exec, ratio: .625, depth: 8, cloth: '#0c2444', endpaper: '#04897f',
    label: 'Book 02', total: 301, title: 'Leading Human–AI Teams', spineText: 'LEADING HUMAN–AI TEAMS   ·   AMR ELHARONY',
    front: 'books/human-ai-front.webp', small: 'books/human-ai-front-small.webp',
    link: { href: 'https://bilingualexecutive.amrelharony.com/human-ai/', text: 'Read all 13 chapters free' },
    pages: [
      { title: 'Leading Human–AI Teams', sub: 'A Practical Playbook for Banking and Transformation Leaders', by: true },
      sample('human-ai', 2, 'Contents, first of two pages. Introduction: The Translator’s Next Responsibility. Part I, Where AI Agents Belong: 1. From Assistants to Agents. 2. The Velocity Trap Returns. 3. Selecting Work for AI Agents. Part II, Delegating Work, Retaining Accountability: 4. Who Decides When Agents Act? 5. Turning Business Intent into Delegated Work. 6. Enforcing the Boundaries of Autonomy. Part III, Organising Human–AI Work: 7. Prioritising Work and Coordinating Handoffs. 8. Protecting Human Capacity, Judgment and Skills.'),
      sample('human-ai', 3, 'Contents, second of two pages. Part IV, Evidence, Trust and Recovery: 9. Evidence for Acceptance and Readiness. 10. Trust in Practice: Putting FACTS to Work. 11. When Agents Fail. Part V, Value and the Next Commitment: 12. From Velocity to Value. 13. Your First 90 Days of Human–AI Leadership. Then the epilogue, the practical toolkit, a glossary, references and an index.'),
      sample('human-ai', 10, 'Part I, Where AI Agents Belong. Before committing money or people, establish which problem deserves attention and which approach is worth testing.'),
      sample('human-ai', 11, 'Chapter 1, From Assistants to Agents. An AI system has finished an investigation. A person is still waiting for an answer they can use. Who has completed what?'),
      sample('human-ai', 16, 'Chapter 1: Agency and authority are separate decisions. Discretion over the process asks which steps the system can select or revise. Authority over consequences asks which records, commitments or communications it can change.'),
      sample('human-ai', 17, 'Chapter 1: The agency and authority map. Figure 1.2 is a two by two matrix. Adaptive investigation and adaptive execution sit above fixed preparation and fixed execution, moving from a restricted result to a permitted external action.'),
      sample('human-ai', 70, 'Chapter 4: Air Canada revisited, who owns the service promise? Then, pausing should not require a political campaign, and the decision chain.'),
      sample('human-ai', 71, 'Chapter 4: Follow the decision through the handoff. Figure 4.1 has four lanes. The read-only agent prepares evidence, a reviewer accepts the pack version, the operational owner confirms the fact if needed, the action authoriser approves the specific action, and the operational owner verifies and records the outcome.'),
      sample('human-ai', 208, 'Chapter 12: A simplified valuation of the pilot, then the value realisation ladder. More generated work may support more accepted work, accepted work may improve the service, and an improved service may justify an economic commitment. Each step needs its own evidence.'),
      sample('human-ai', 209, 'Chapter 12: From generated activity to an economic decision. Figure 12.1 climbs from generated activity to an accepted result, a service effect and an economic decision, with new evidence needed at each step.'),
      sample('human-ai', 246, 'Epilogue: What the person outside the team can see. A customer seeking cash encounters an available machine or another journey to find one.'),
      sample('human-ai', 247, 'The Practical Toolkit. Start with the decision someone needs to make: choose useful work, bound the delegation, order work and handoffs, protect capacity and people, judge evidence and trust, recover and restart, or make the next commitment.'),
    ],
  },
  'agile-1': {
    ...comic, depth: 4.4, cloth: '#13181f', endpaper: '#f2b51d',
    label: 'Volume 1', title: 'Agile at Work',
    front: 'agile-v1-front.webp', small: 'books/agile-1-front-small.webp', spine: 'agile-v1-spine.webp', back: 'agile-v1-back.webp',
    link: { href: 'https://agile.amrelharony.com/book', text: 'Meet the team' },
    pages: [
      { title: 'Agile at Work', sub: '26 Stories About Working Better Together', by: true },
      { head: 'One workplace in Cairo', big: 'You’ll recognise them. You may recognise yourself.',
        text: ['Approvals travel in circles. Dinosaur marks everything priority one. Scope Creep Cat has just one tiny change.'] },
      { head: 'The stories', from: 1, list: ['Everything Is Priority One', 'Just One Tiny Change', 'We Needed It Yesterday', 'Another Alignment Call',
        'Waiting for Approval', 'One Moment!', 'Nobody Owns It', 'All Clear!', '47 Features. Still Thirsty.', 'Our Biggest Queue Yet!',
        'One Size Fits... Who?', 'But You Were Closed!', 'The Pass That Wouldn’t Let Him Pass'] },
      { head: 'The stories', from: 14, list: ['Just for Today', 'Not Quite Ready', 'Can We Skip the Test?', 'The Remote Rescue', 'Who Caused This?',
        'We’ll Fix It Next Meeting', 'Where Did the Data Go?', 'Still Relevant?', 'But We Agreed!', 'Just Add More People',
        'We Paid for the Whole Day', 'Ninety Per Cent Done', 'Any Questions?'] },
      { head: 'Read. Reflect. Pass it on.', big: 'Discuss one story at each retrospective, then try one small improvement.',
        text: ['Has your daily standup turned into a status report? Start with one comic and let the team find the habit it wants to change.'] },
    ],
  },
  'agile-2': {
    ...comic, depth: 4.4, cloth: '#1d3a5c', endpaper: '#7fb4d8', accent: '#1f5f94',
    label: 'Volume 2', total: 64, title: 'Who Invited AI to the Standup?', spineText: 'AGILE AT WORK   ·   WHO INVITED AI TO THE STANDUP?   ·   2',
    front: 'books/agile-2-front.webp', small: 'books/agile-2-front-small.webp', back: 'books/agile-2-back.webp',
    peek: 'books/agile-2/3-small.webp',
    link: { href: '/books#team-exercise', text: 'Try the team exercise' },
    pages: [
      sample('agile-2', 3, 'Cairo, 8:59 AM. A robot face smiles from a laptop at the head of an empty meeting table. Any questions? Amr: Who invited the AI assistant to our standup? Assistant: I did. You asked me to invite everyone who worked on the sprint. Amr: Fair enough. Where is everyone else?'),
      sample('agile-2', 4, 'Contents. 1. The Bot-to-Bot Standup. 2. The Short Version. 3. Lost in Three Summaries. 4. Just Here to Listen. 5. The Bot Heard Friday. 6. Just Add Sparkles. 7. The Wrong Customer. 8. Three Perfect Files. 9. Four Hundred Yeses. 10. A Personal Touch. 11. Amal, Now in English. 12. Retired, Still Answering. 13. An Open-Book Test.'),
      sample('agile-2', 5, 'Contents, after the break. 14. A Second Opinion. 15. Human in the Loop. 16. Read-Only, More or Less. 17. Green in Thirty Seconds. 18. Closed for Lunch. 19. No, Thank You. 20. The Price of a Space. 21. The Ballad of Sir Select. 22. The Invisible Copilot. 23. The Loyalty Discount. 24. Under the Desk. 25. All Quiet in Production. 26. Over a Cup of Ahwa. Then What would you do? and Read. Reflect. Pass it on.'),
      sample('agile-2', 6, 'Episode 1, The Bot-to-Bot Standup. Raccoon: Let’s send our AI assistants to standup today. Meeting bot: All three assistants present. Any blockers? Meeting bot: Standup complete in forty seconds. Summary sent.'),
      sample('agile-2', 7, 'Amr: We just got fifteen minutes of our morning back! Monkey: I read the summary. You’ll love what I did. I booked forty-five minutes to go over it together! The lesson: Post routine updates before standup. Use the time together to decide how to tackle anything blocking the sprint goal. Ask your squad: What did we decide at yesterday’s standup that we couldn’t decide in a message?'),
      sample('agile-2', 14, 'Episode 5, The Bot Heard Friday. Raccoon: Our new AI turns meeting promises into deadlines. Camel: Inshallah, we could explore the redesign next quarter. Let’s see. Meeting bot: Six tickets created. All due this Friday.'),
      sample('agile-2', 15, 'Camel: I said we might explore it. Where did Friday come from? Raccoon: I’ve switched it off. I’ll cancel all six. Camel: By Friday, inshallah? The lesson: Let the assistant draft action items privately. Ask each owner to confirm the work and date before creating a ticket. Ask your squad: Which dates in our last meeting notes did the owners actually agree to?'),
      sample('agile-2', 26, 'Episode 11, Amal, Now in English. Parrot: Amal wants the app in English. Leave her name alone. Raccoon: Easy. I told the AI to translate every word on the screen. Beaver: Every word? That box under the photo is her name.'),
      sample('agile-2', 27, 'Raccoon: Oh. Amal means hope in Arabic. Now the app calls her Hope. Amal, on the phone: I changed my language. I’m still Amal. Parrot: To get her name back, she has to request a name change. The lesson: Tell the translator which fields to leave alone. Test a few customer profiles to make sure names survive the switch. Ask your squad: Which fields in our app should stay exactly the same in every language?'),
      sample('agile-2', 56, 'Episode 26, Over a Cup of Ahwa. Ox: Three days. Nineteen theories from the AI. Checkout still fails. Turtle: Here, have some coffee. Walk me through one payment. Ox: The bank takes three seconds to reply. We wait for two.'),
      sample('agile-2', 57, 'Ox: Oh. We’ve already hung up when the bank calls back. I fixed the timing. The test passed before the coffee got cold! AI assistant: Hypothesis twenty. Have you tried changing banks? The lesson: When the guesses start repeating, draw the sequence with a colleague. Turn the first mismatch you spot into a test. Ask your squad: Which stubborn problem could we walk through together over a cup of coffee?'),
    ],
  },
};

// The page as plain text, for screen readers.
export function pageText(page) {
  if (page.image) return `Page ${page.number}. ${page.about}`;
  if (page.title) return `${page.title}. ${page.sub}. Amr Elharony.`;
  return [page.head, page.big, ...(page.text || []), ...(page.list || []).map((t, i) => page.from ? `${page.from + i}. ${t}` : t)]
    .filter(Boolean).join(' ');
}

const SERIF = '"Source Serif 4", Georgia, serif', SANS = 'Inter, system-ui, sans-serif';

// Returns the y position below the last line. Pass draw = false to measure.
function flow(c, text, x, y, width, size, leading, draw = true) {
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? line + ' ' + word : word;
    if (line && c.measureText(next).width > width) { if (draw) c.fillText(line, x, y); y += size * leading; line = word; }
    else line = next;
  }
  if (draw) c.fillText(line, x, y);
  return y + size * leading;
}

// number is the page's place in the preview, odd pages lie on the right.
// image is the loaded sample page, if there is one.
export function paintPage(c, w, h, book, page, number, image) {
  const right = number % 2 === 1, u = Math.min(w, h * .8) / 100;
  c.fillStyle = page.image ? '#fffefb' : '#fffdf6'; c.fillRect(0, 0, w, h);
  // Shade towards the gutter, so the flat page reads as a curved one.
  const shade = c.createLinearGradient(right ? 0 : w, 0, right ? w * .2 : w * .8, 0);
  shade.addColorStop(0, '#5b46242e'); shade.addColorStop(.35, '#5b46240f'); shade.addColorStop(1, '#5b462400');
  c.fillStyle = shade; c.fillRect(0, 0, w, h);
  if (page.image) {
    if (!image) return;
    c.globalCompositeOperation = 'multiply'; // Prints the white page onto the paper.
    c.imageSmoothingQuality = 'high';
    c.drawImage(image, 0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
    return;
  }
  c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  const x = u * (right ? 13 : 10), width = w - u * 23;

  if (page.title) {
    c.fillStyle = book.accent; c.fillRect(x, h * .2, u * 12, u * .9);
    c.fillStyle = book.ink;
    c.font = `600 ${u * 10.5}px ${SERIF}`;
    let y = flow(c, page.title, x, h * .2 + u * 15, width, u * 10.5, 1.08);
    c.font = `400 ${u * 4.6}px ${SANS}`;
    c.globalAlpha = .8; flow(c, page.sub, x, y + u * 1, width, u * 4.6, 1.42); c.globalAlpha = 1;
    c.font = `600 ${u * 4.4}px ${SANS}`;
    c.fillText('Amr Elharony', x, h - u * 13);
    return;
  }
  let y = u * 17;
  c.fillStyle = book.accent;
  c.font = `700 ${u * 3.7}px ${SANS}`;
  c.fillText(page.head, x, y);
  c.fillRect(x, y + u * 2.6, u * 9, u * .55);
  y += u * 13;
  c.fillStyle = book.ink;
  if (page.big) {
    c.font = `600 ${u * 7.6}px ${SERIF}`;
    y = flow(c, page.big, x, y + u * 2, width, u * 7.6, 1.16) + u * 2.5;
  }
  c.font = `400 ${u * 4.5}px ${SANS}`;
  for (const text of page.text || []) y = flow(c, text, x, y, width, u * 4.5, 1.5) + u * 2.4;
  if (page.list) {
    // Fit the list to the page, whatever its length.
    const room = h - u * 14 - y, indent = page.from ? u * 8.5 : u * 5;
    let size = u * 4.9;
    const measure = s => {
      c.font = `${page.from ? 500 : 400} ${s}px ${SANS}`;
      return page.list.reduce((t, item) => flow(c, item, 0, t, width - indent, s, 1.28, false) + s * .55, 0);
    };
    while (measure(size) > room && size > u * 2.6) size *= .96;
    page.list.forEach((item, i) => {
      c.fillStyle = book.accent;
      c.fillText(page.from ? String(page.from + i) : '•', x, y);
      c.fillStyle = book.ink;
      y = flow(c, item, x + indent, y, width - indent, size, 1.28) + size * .55;
    });
  }
  c.fillStyle = book.ink; c.globalAlpha = .6;
  c.font = `500 ${u * 2.8}px ${SANS}`;
  c.textAlign = right ? 'right' : 'left';
  c.fillText('Website preview', right ? w - u * 10 : u * 10, h - u * 6);
  c.globalAlpha = 1;
}
