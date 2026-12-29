/* What Amr answers in the chat, see Js/mascot-assistant.js. Every answer stands here and is shown word for word.
 *
 *   ask      the question on its button
 *   answer   what he says. \n starts a new line, and lines that start with • or 1. become a list. **Two stars** make words bold
 *   links    the buttons below the answer: [words, address]. An address that starts with / is a page of this site
 *   pose     what he does while he answers, a reaction from Assets/amr-natural/parts.json. Of several he takes the first one whose
 *            pictures are there and sharp enough. 'a>b' is one after the other
 *
 * To change an answer, change its words. A new question also needs a place in one of the topics below.
 * `npm run check` tells you when a link, a reaction or the number of sessions is wrong. */
window.AmrAnswers = (() => {
  'use strict';
  const books = portfolioBooks, linkedin = 'https://www.linkedin.com/in/amrelharony/';
  const adplist = 'https://adplist.org/mentors/amr-elharony', calendly = 'https://calendly.com/amrmelharony/30min';

  const questions = {
    // ---------------------------------------------------------------- about him
    who: {
      ask: 'Who is Amr Elharony?', pose: 'me',
      answer: 'I’m **Amr Elharony**, a fintech author, speaker and mentor in Cairo. I work as a Scrum Master at Banque Misr. As of December 2026, I have **12+ years in banking**, including internships, and **2,300+ mentoring minutes** on ADPList.\nI write The Bilingual Executive and Agile at Work, and I host the Fintech Bilinguals podcast.',
      links: [['See my career', '/#secJourney'], ['LinkedIn', linkedin]],
    },
    work: {
      ask: 'What do you do at Banque Misr?', pose: ['moves-the-card', 'sticky'],
      answer: 'I’m a **Scrum Master** for the bank’s data analytics teams. I work between the technical teams and the business, and turn strategic goals into work a team can act on.',
      links: [['See my career', '/#secJourney']],
    },
    career: {
      ask: 'What was your path into banking and tech?', pose: ['puts-up-a-flag', 'proud'],
      answer: 'I studied international economics and served as a technology officer in the Egyptian Armed Forces.\nAt **Banque Misr** I’ve worked in business banking, SME credit, project management and data analysis. Today I help the data analytics teams deliver.',
      links: [['See every step', '/#secJourney']],
    },
    education: {
      ask: 'What did you study?', pose: ['the-doctors-cap', 'hips'],
      answer: 'I have three degrees from Helwan University: a **BA** in International Economics, an **MBA** in Entrepreneurship and a **doctorate (DBA)** in Digital Transformation.\nI’m also a Certified Expert in Digital Finance from the Frankfurt School of Finance & Management.',
      links: [['See my certificates', '/#secCerts']],
    },
    certificates: {
      ask: 'Which certifications do you hold?', pose: ['hangs-it-straight', 'medal'],
      answer: 'More than 20. They include:\n• **Project management:** PMP\n• **Agile and Scrum:** PMI-ACP, PSM II, PSPO II, PSK I, CSM and SAFe 6 Scrum Master\n• **Facilitation:** ICAgile Agile Team Facilitation\n• **Data and finance:** data management (CDMP), DataCamp Data Analyst and digital finance (CEDF)',
      links: [['See all certificates', '/#secCerts']],
    },
    cv: {
      ask: 'Can I download your CV?', pose: 'present',
      answer: 'Of course, here it is as a PDF.',
      links: [['Download my CV (PDF)', '/Assets/Amr_Elharony_Resume.pdf'], ['LinkedIn', linkedin]],
    },

    // ---------------------------------------------------------------- books
    books: {
      ask: 'Which book should I start with?', pose: ['this-one-is-for-you', 'books'],
      answer: 'It depends on what you’re facing:\n• Customers wait weeks for a decision that takes minutes: **The Bilingual Executive**\n• Your team is handing work to AI: **Leading Human–AI Teams**\n• Your daily standup has become a status report: **Agile at Work**, a comic',
      links: [['See all four books', '/books']],
    },
    first: {
      ask: 'What is The Bilingual Executive about?', pose: ['takes-a-book-from-the-shelf', 'read'],
      answer: 'It’s set in Meridian Trust, a fictional bank. You follow a loan application through the teams, data and approvals that decide its fate, and see **what makes customers wait**.\nThe reading guide covers all 10 chapters, and there’s a free 21-page summary.',
      links: [['Open the reading guide', books.first], ['Free summary (PDF)', 'https://bilingualexecutive.amrelharony.com/assets/book_summary.pdf']],
    },
    ebook: {
      ask: 'How can I read Leading Human–AI Teams for free?', pose: 'catch',
      answer: 'Read **all 13 chapters** online, or download the whole book as a PDF or EPUB.',
      links: [['PDF', books.second + 'leading-human-ai-teams.pdf'], ['EPUB', books.second + 'leading-human-ai-teams.epub'], ['Read online', books.second]],
    },
    comics: {
      ask: 'What is Agile at Work about?', pose: ['laughs-out-loud', 'joke'],
      answer: 'It’s a comic about a team in Cairo, with **26 stories in each volume**. Pick a familiar moment and ask your colleagues what they would do next.\nIn Volume 2 an AI assistant joins the team. It can write a convincing summary of the meeting. But who checks that everyone actually agreed?',
      links: [['See both volumes', '/books#agile-at-work'], ['Try the 15-minute exercise', '/books#team-exercise']],
    },
    volume2: {
      ask: 'What happens in Agile at Work, Volume 2?', pose: 'doubt',
      answer: 'It’s called **Who Invited AI to the Standup?** An AI assistant joins the team and can write a convincing summary of the meeting. It says Friday’s release is a done deal. But **who actually agreed to it?**\nThe book has 26 stories.',
      links: [['View on Amazon', 'https://www.amazon.com/dp/B0HXZ32QM4'], ['Try the 15-minute exercise', '/books#team-exercise'], ['See both volumes', '/books#agile-at-work']],
    },

    // ---------------------------------------------------------------- podcast and writing
    podcast: {
      ask: 'Where can I hear Fintech Bilinguals?', pose: ['you-are-on-air', 'headphones'],
      answer: 'On **Spotify** and **YouTube**. I talk with the people who build and run financial services about how bankers and engineers make decisions together.',
      links: [['Spotify', books.podcast], ['YouTube', books.streams]],
    },
    community: {
      ask: 'What is Fintech Bilinguals?', pose: 'joined',
      answer: 'A Cairo community for people in **banking and technology**. I founded it in 2026 and host its podcast. You can also read its articles and follow it on LinkedIn.',
      links: [['Read the articles', 'https://fintechbilinguals.amrelharony.com/'], ['Follow on LinkedIn', 'https://eg.linkedin.com/company/fintech-bilinguals']],
    },
    writing: {
      ask: 'Where can I read your newsletters?', pose: ['off-goes-the-letter', 'mail'],
      answer: 'I write three newsletters on LinkedIn: **LevelUp Your Leadership**, **LevelUp Your Tech** and **LevelUp Your Business**.',
      links: [['See the newsletters', '/#secNewsletters']],
    },

    // ---------------------------------------------------------------- talks
    topics: {
      ask: 'What do you speak about?', pose: ['walks-on-stage', 'microphone'],
      answer: 'About **fintech, AI in banking, agile delivery** and **careers in technology**.\nI start with a decision a team has to make. Then we look at what it means for customers, risk and delivery.',
      links: [['Questions for your audience', '/speaking#topics']],
    },
    sessions: {
      ask: 'Where have you spoken?', pose: 'photo',
      answer: 'In **25 sessions across 15 event series**, including Seamless North Africa, Africa FinTech Forum, DevOpsDays Cairo, Techne Summit and the 10DX Intelligent Banking Summit.\nThat makes 19 panels, 3 talks and 3 conversations.',
      links: [['See the sessions and photos', '/speaking#sessions']],
    },
    recent: {
      ask: 'What did you speak about in 2026?', pose: ['takes-the-panel-chair>talks-on-the-panel>takes-the-panel-chair-back', 'lecture'],
      answer: 'I took part in **14 sessions in 2026**. Two of them were talks: The Agentic Bank at DevOpsDays Cairo, and Fintech Hiring in the AI Era at the ITIDA Employment Fair.\nThe others covered AI in production, payments, security, open banking and careers.',
      links: [['See the 2026 sessions', '/speaking#sessions-2026']],
    },
    invite: {
      ask: 'How can I invite you to speak?', pose: ['handshake', 'meet'],
      answer: 'Draft an email on the Speaking page or send me a LinkedIn message with:\n1. the date, and the place or online format\n2. who will be in the room\n3. one question you want them to be able to answer when they leave',
      links: [['Message me on LinkedIn', linkedin], ['Draft an invitation', '/speaking#invite']],
    },
    kit: {
      ask: 'Where can I find your bio and photo?', pose: 'after-you',
      answer: 'In my **speaker kit**. It has short introductions in English and Arabic, a full biography, a headshot and exercises for your audience.',
      links: [['Open the speaker kit', '/speaker-kit']],
    },
    agents: {
      ask: 'Where should an AI agent stop?', pose: ['the-wind-up-robot>a-hand-says-stop', 'stop'],
      answer: '**Before anything reaches the customer.** In my fictional case, the same payment appears twice. The agent may compare the two entries and draft a comparison.\nA person decides whether they are related and what to tell the customer. Sending a reply, closing the case and changing a balance stay outside the pilot.',
      links: [['Try the banking case', '/agentic-banking#example'], ['Calculate review time', '/agentic-banking#review-time']],
    },

    // ---------------------------------------------------------------- mentoring
    skills: {
      ask: 'What can you mentor me on?', pose: ['have-a-seat>listens-at-eye-level', 'folded'],
      answer: 'Bring one decision you’re finding difficult. For example:\n• choosing a **first role in fintech**\n• changing the way a **data team** works\n• deciding what your team should **delegate to AI**',
      links: [['See the session ideas', '/mentoring#session-ideas']],
    },
    prepare: {
      ask: 'How should I prepare for mentoring?', pose: ['three-points', 'count'],
      answer: 'Finish these three lines and bring them along:\n1. I need to decide between … and … by …\n2. I’ve already tried … and observed …\n3. After our conversation, I want to be able to …\nPlease leave out client names and internal documents.',
      links: [['See the brief', '/mentoring#prepare']],
    },
    mentoring: {
      ask: 'How can I book a mentoring session?', pose: 'watch',
      answer: 'For career mentoring, see available sessions and lengths on **ADPList**. To discuss one team decision, book a free 30-minute strategy call on **Calendly**.',
      links: [['ADPList', adplist], ['Calendly', calendly]],
    },
    interview: {
      ask: 'How do I explain my experience in an interview?', pose: 'good-luck',
      answer: 'Choose **one project**. Describe the customer’s problem, one decision you made and how you knew it helped.\nThen compare that story with the description of a job you’d like. We can work on how you tell it.',
      links: [['Try the interview exercise', '/mentoring#fintech-careers'], ['Book a session', adplist]],
    },

    // ---------------------------------------------------------------- contact
    contact: {
      ask: 'How can I reach you?', pose: ['gives-you-his-card', 'call'],
      answer: 'Send me a message on **LinkedIn**. If it’s about a talk, include the date, the place and who will be in the room. For mentoring, you can book a time directly.',
      links: [['Message me on LinkedIn', linkedin], ['Invite me to speak', '/speaking#invite'], ['Book a session', adplist]],
    },
  };

  // The buttons at the bottom of the chat. Each opens with its first question and offers the others afterwards.
  const topics = [
    { name: 'About', icon: 'user', questions: ['who', 'career', 'work', 'education', 'certificates', 'cv'] },
    { name: 'Books', icon: 'book', questions: ['books', 'first', 'ebook', 'comics', 'volume2'] },
    { name: 'Podcast', icon: 'radio', questions: ['podcast', 'community', 'writing'] },
    { name: 'Talks', icon: 'microphone', questions: ['topics', 'sessions', 'recent', 'invite', 'kit', 'agents'] },
    { name: 'Mentoring', icon: 'calendar', questions: ['skills', 'prepare', 'mentoring', 'interview'] },
    { name: 'Contact', icon: 'mail', questions: ['contact', 'invite', 'mentoring', 'cv'] },
  ];

  // How he greets on a page, and the three questions he begins with there.
  const pages = {
    '': ['What would you like to know?', ['who', 'books', 'mentoring']],
    '/books': ['Let’s find your next read.', ['books', 'ebook', 'comics']],
    '/agile-at-work-vol-2': ['Reading with your team?', ['volume2', 'comics', 'agents']],
    '/speaking': ['Planning a talk or panel?', ['topics', 'invite', 'sessions']],
    '/mentoring': ['Let’s plan your next career move.', ['skills', 'prepare', 'mentoring']],
    '/speaker-kit': ['Preparing an event?', ['kit', 'invite', 'topics']],
    '/agentic-banking': ['Bringing AI agents into a bank?', ['agents', 'recent', 'ebook']],
  };

  // What comes first for somebody who has just looked at one of these sections, see TOPICS in Js/amr-mind.js.
  const liked = {
    me: ['who'], books: ['books', 'ebook'], comics: ['comics'], podcast: ['podcast'], talks: ['topics', 'invite'], career: ['career', 'work'],
    skills: ['certificates', 'work'], certificates: ['certificates', 'education'], praise: ['mentoring', 'skills'], writing: ['writing', 'community'],
    mentoring: ['mentoring', 'prepare'], review: ['agents'], pilot: ['agents'], kit: ['kit', 'invite'],
  };

  return Object.freeze({ questions, topics, pages, liked });
})();
