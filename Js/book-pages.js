// What each 3D book looks like and what its preview pages say. The words come
// from this site, the printed back covers and the books' own public pages.
const exec = { cloth: '#142644', endpaper: '#2f8a84', ink: '#14294a', accent: '#0b7a70' };
const comic = { ratio: 1, ink: '#1b1f24', accent: '#b5481f' };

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
    label: 'Book 02', title: 'Leading Human–AI Teams', spineText: 'LEADING HUMAN–AI TEAMS   ·   AMR ELHARONY',
    front: 'books/human-ai-front.webp', small: 'books/human-ai-front-small.webp',
    link: { href: 'https://bilingualexecutive.amrelharony.com/human-ai/', text: 'Read all 13 chapters free' },
    pages: [
      { title: 'Leading Human–AI Teams', sub: 'A Practical Playbook for Banking and Transformation Leaders', by: true },
      { head: 'Start here if…', big: 'Your team is delegating work to AI.',
        text: ['Follow a banking investigation from the instructions an agent receives to the evidence a reviewer needs before taking action.'] },
      { head: 'Chapters', from: 1, list: ['From Assistants to Agents', 'The Velocity Trap Returns', 'Selecting Work for AI Agents',
        'Who Decides When Agents Act?', 'Turning Business Intent into Delegated Work', 'Enforcing the Boundaries of Autonomy',
        'Prioritising Work and Coordinating Handoffs'] },
      { head: 'Chapters', from: 8, list: ['Protecting Human Capacity, Judgment and Skills', 'Evidence for Acceptance and Readiness',
        'Trust in Practice: Putting FACTS to Work', 'When Agents Fail', 'From Velocity to Value', 'Your First 90 Days of Human–AI Leadership'] },
      { head: 'Try it with your team', big: 'Who can approve an outcome?',
        text: ['Write down who can accept a result, who can stop the process and who covers an absence.', 'Then compare your answers with chapter 4.'] },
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
    label: 'Volume 2', title: 'Who Invited AI to the Standup?', spineText: 'AGILE AT WORK   ·   WHO INVITED AI TO THE STANDUP?   ·   2',
    front: 'books/agile-2-front.webp', small: 'books/agile-2-front-small.webp',
    link: { href: '/books#team-exercise', text: 'Try the team exercise' },
    pages: [
      { title: 'Who Invited AI to the Standup?', sub: 'Agile at Work, Volume 2', by: true },
      { head: 'A new teammate', big: 'An AI assistant joins the team.',
        text: ['It can write a convincing summary of the meeting. Who checks that everyone actually agreed?'] },
      { head: 'A team exercise · 3 minutes', big: '“We agreed to release on Friday.”',
        text: ['Imagine an AI note says so. Each person writes down what they remember agreeing to.'] },
      { head: 'Then · 7 minutes', big: 'Compare the answers.', text: ['Which words turned a suggestion into a commitment? Who needs to weigh in?'] },
      { head: 'Finally · 5 minutes', big: 'Rewrite the note together.', text: ['Name one person to confirm the decision before the team shares it.'] },
    ],
  },
};

// The page as plain text, for screen readers.
export function pageText(page) {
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
export function paintPage(c, w, h, book, page, number) {
  const right = number % 2 === 1, u = Math.min(w, h * .8) / 100;
  c.fillStyle = '#fffdf6'; c.fillRect(0, 0, w, h);
  // Shade towards the gutter, so the flat page reads as a curved one.
  const shade = c.createLinearGradient(right ? 0 : w, 0, right ? w * .2 : w * .8, 0);
  shade.addColorStop(0, '#5b46242e'); shade.addColorStop(.35, '#5b46240f'); shade.addColorStop(1, '#5b462400');
  c.fillStyle = shade; c.fillRect(0, 0, w, h);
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
