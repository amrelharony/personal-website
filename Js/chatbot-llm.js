// chatbot-llm.js — chat engine for the mascot panel: KB + local WebLLM + server
// streaming, exposed via window._AskAmrAPI. Also registers the terminal's llm*
// model-control commands (the in-terminal "ask" chat UI was removed).
// Shared by the homepage and the standalone portfolio pages.
(function() {
  'use strict';
  const isMobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  // ── Chat CSS ──
  var css = document.createElement('style');
  css.id = 'chatbot-llm-css';
  css.textContent = `
.llm-progress { position: sticky; bottom: 0; z-index: 5; height: 22px; background: rgba(0,225,255,.04); border: 1px solid rgba(0,225,255,.1); border-radius: 6px; margin-top: 8px; overflow: hidden; font-family: 'JetBrains Mono', monospace; backdrop-filter: blur(12px); }
.llm-progress-bar { position: absolute; left: 0; top: 0; height: 100%; background: linear-gradient(90deg, rgba(0,225,255,.15), rgba(99,102,241,.2)); border-radius: 6px; transition: width .3s; }
.llm-progress-label { position: relative; z-index: 1; display: flex; align-items: center; justify-content: center; height: 100%; font-size: 8px; letter-spacing: .5px; color: rgba(255,255,255,.6); padding: 0 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.light-mode .llm-progress { background: rgba(0,102,255,.06); border-color: rgba(0,102,255,.15); }
.light-mode .llm-progress-bar { background: linear-gradient(90deg, rgba(0,102,255,.18), rgba(99,102,241,.22)); }
.light-mode .llm-progress-label { color: rgba(30,40,60,.7); }
`;
  document.head.appendChild(css);

  // ═══════════════════════════════════════════════════
  // KNOWLEDGE BASE (120+ entries)
  // ═══════════════════════════════════════════════════
  const comicsLink = `<a href="https://amrelharony.com/books#agile-at-work">Agile at Work</a>`;
  const bookOne = `<a href="${portfolioBooks.first}" target="_blank" rel="noopener">The Bilingual Executive</a>`;
  const bookTwo = `<a href="${portfolioBooks.second}" target="_blank" rel="noopener">Leading Human–AI Teams</a>`;
  const sessionsLink = '<a href="https://amrelharony.com/speaking#sessions">See the sessions and photos</a>';
  const speakingTotal = '<strong>25 documented speaking sessions</strong> across <strong>15 event series</strong>';
  const recentSessions = 'I took part in <strong>14 sessions in 2026</strong>. In July, I joined two panels and a fireside chat. From August through December, I took part in <strong>9 panels and 2 talks</strong> across seven events.';
  const KB = [
    {keys:['invite amr','invite you','arrange a talk'],cat:'conf',answer:`<a href="https://www.linkedin.com/in/amrelharony/">Message me on LinkedIn</a> with the date, venue or online format, audience and one question you want them to leave able to answer. See my <a href="https://amrelharony.com/speaking">speaker bio and topics</a>.`},
    {keys:['prepare for mentoring','prepare for a session'],cat:'mentor',answer:`Bring one decision and a deadline. Tell me what you’ve tried and what you want to be able to do after we talk. Use a fictional example or rounded figures. <a href="https://amrelharony.com/mentoring#prepare">See the three-line brief</a>.`},
    {keys:['book a mentoring session','schedule mentoring'],cat:'mentor',answer:`<a href="https://adplist.org/mentors/amr-elharony">Check my availability on ADPList</a> and choose a time that works for you. Bring a question about your next career move, working in fintech or leading an agile team.`},
    // ── IDENTITY / BIO ──
    {keys:['who','about','introduction','intro','yourself','amr','background','bio'],cat:'identity',answer:`I’m <strong>Amr Elharony</strong>, a fintech author, speaker and mentor in Cairo. I work as a Scrum Master at Banque Misr. I write the banking books ${bookOne} and ${bookTwo} and the workplace comics ${comicsLink}. I’m also the founder and host of Fintech Bilinguals.`},
    {keys:['role','current','position','job','title','doing'],cat:'career',answer:`I work as a <strong>Scrum Master at Banque Misr</strong>, helping data analytics teams plan work, resolve blockers and review results.`},
    {keys:['location','based','live','city','country','where'],cat:'contact',answer:`I'm based in <strong>Cairo, Egypt</strong>, working at the heart of the MENA fintech ecosystem. I mentor globally through ADPList and speak at conferences across Africa and the Middle East.`},
    {keys:['tagline','motto','philosophy','believe','mission','vision'],cat:'identity',answer:`My philosophy: <strong>"Bridge the gap between business and technology."</strong> The most impactful leaders are those who can speak both languages — strategy and engineering — fluently.`},
    {keys:['summary','overview','everything','tell me','pitch','elevator'],cat:'identity',answer:`I’m <strong>Amr Elharony</strong>, a fintech author, speaker and mentor. I work as a Scrum Master at Banque Misr, host Fintech Bilinguals and write about agile banking and AI leadership.`},
    // ── CAREER TIMELINE ──
    {keys:['career','journey','path','timeline','history','experience','professional'],cat:'career',answer:`I served as an IT officer before moving into banking. My work at <strong>Banque Misr</strong> has included credit analysis, project management and data analytics. Today I’m a Scrum Master and the author of the two books in <strong>The Bilingual Executive</strong> series.`},
    {keys:['military','army','armed forces','national service','2014'],cat:'career',answer:`I served as an <strong>IT Officer in the Egyptian Armed Forces</strong>, building discipline, leadership under pressure, and systems thinking — foundational skills I carry into every role.`},
    {keys:['early career','first job','start','began','beginning'],cat:'career',answer:`I started in <strong>IT operations within banking</strong>, quickly realizing that the intersection of technology and business strategy was where I could create the most impact. That insight shaped my entire career.`},
    {keys:['banque misr','bank misr','current company','employer'],cat:'org',answer:`I’m a <strong>Scrum Master at Banque Misr</strong> in Cairo, where I help data analytics teams deliver products.`},
    {keys:['data division','data analytics','data team','data products'],cat:'career',answer:`In Banque Misr's <strong>Data & Analytics Division</strong>, I lead agile delivery of dashboards, ML pipelines, and analytics platforms that drive strategic decisions across the bank.`},
    {keys:['scrum master','sm','scrum role','facilitate'],cat:'career',answer:`As a <strong>PSM II certified Scrum Master</strong>, I facilitate sprint ceremonies, remove impediments, and coach cross-functional teams toward continuous improvement across multiple banking teams.`},
    {keys:['delivery lead','lead','leadership','manage','manager'],cat:'career',answer:`As a <strong>Scrum Master at Banque Misr</strong>, I help teams decide what to deliver next and identify obstacles that slow down decisions.`},
    {keys:['author','writer','writing career','thought leader','published'],cat:'book',answer:`I wrote two books in <a href="${portfolioBooks.series}" target="_blank" rel="noopener">The Bilingual Executive series</a>. ${bookOne} explores agile banking. ${bookTwo} examines what teams can delegate to AI and who reviews the results. My ${comicsLink} comics follow a team in Cairo.`},
    {keys:['speaker','speaking','public speaking','keynote','stage','talk','talks','panels'],cat:'conf',answer:`I speak about fintech, AI in banking, agile delivery and careers in technology. My archive covers ${speakingTotal}, including my 2026 talks <strong>The Agentic Bank</strong> and <strong>Fintech Hiring in the AI Era</strong>. ${sessionsLink}.`},
    {keys:['milestone','achievement','accomplishment','proud'],cat:'career',answer:`I’ve written two book series, founded Fintech Bilinguals, spoken on banking and technology, and mentored professionals through ADPList.`},
    {keys:['transition','pivot','change','shift','move','moved'],cat:'career',answer:`My career pivots: <strong>Military → Banking IT → Project Management → Agile/Scrum → Data & Analytics → Thought Leadership</strong>. Each transition was intentional, building on the previous foundation.`},
    {keys:['2020','covid','pandemic','remote','work from home'],cat:'career',answer:`During COVID-19, I helped lead the <strong>remote work transition</strong> for banking teams — proving that even traditionally in-office financial institutions could maintain velocity with the right agile practices.`},
    {keys:['2026','recent year'],cat:'career',answer:`In 2026 I founded Fintech Bilinguals, where I host interviews with people working in finance and technology. My work includes ${bookOne}, ${bookTwo} and ${comicsLink}.`},
    {keys:['2023','2024','2025','latest','recent work','now'],cat:'career',answer:`Recently I've been <strong>scaling data delivery at Banque Misr</strong>, earning advanced certifications (SAFe 6, PSM II), and growing the Fintech Bilinguals community while mentoring globally and speaking at major events.`},
    {keys:['future','plan','next','goal','aspiration','dream'],cat:'career',answer:`Focus areas ahead: <strong>scaling agile data delivery</strong> in banking, expanding writing and speaking impact, growing the Fintech Bilinguals community, and contributing to Egypt's fintech ecosystem.`},
    // ── CERTIFICATIONS ──
    {keys:['certifications','certified','certs','credentials','badges','qualifications'],cat:'cert',answer:`I hold <strong>20+ professional certifications</strong> including PMP, SAFe 6 Scrum Master, CSM, PSM II, PSPO II, PMI-ACP, PSK I, ICAgile ATF, CDMP, CEDF, DataCamp, Jira, and more — spanning project management, agile, data, and fintech.`},
    {keys:['pmp','project management professional','pmi'],cat:'cert',answer:`My <strong>PMP (Project Management Professional)</strong> from PMI validates expertise in predictive, agile, and hybrid project management. It was a foundational credential that shaped my delivery mindset.`},
    {keys:['safe','scaled agile','safe 6','safe scrum master','sa'],cat:'cert',answer:`I'm a <strong>SAFe 6 Scrum Master</strong>, enabling me to lead Lean-Agile transformation at enterprise scale — essential for aligning multiple agile teams in large banking environments.`},
    {keys:['csm','certified scrummaster','scrum alliance'],cat:'cert',answer:`<strong>CSM (Certified ScrumMaster)</strong> from <strong>Scrum Alliance</strong> — earned July 2026. It covers the ScrumMaster's role as a servant leader: facilitating events, coaching the team, and clearing impediments. It complements my PSM II from Scrum.org with the Scrum Alliance track.`},
    {keys:['psm','psm ii','psm2','professional scrum master'],cat:'cert',answer:`<strong>PSM II</strong> from Scrum.org demonstrates advanced mastery of Scrum — coaching stances, facilitation techniques, and organizational design for agility.`},
    {keys:['pspo','pspo ii','pspo2','product owner','professional scrum product owner'],cat:'cert',answer:`<strong>PSPO II</strong> validates my ability to maximize product value, manage complex stakeholder landscapes, and make data-driven product decisions.`},
    {keys:['pmi-acp','acp','agile certified practitioner'],cat:'cert',answer:`The <strong>PMI-ACP</strong> recognizes competence across agile methodologies — Scrum, Kanban, Lean, XP, and hybrid approaches, complementing my PMP with deep agile expertise.`},
    {keys:['psk','psk i','professional scrum kanban','kanban cert'],cat:'cert',answer:`<strong>PSK I</strong> certifies my ability to apply Kanban within Scrum — optimizing flow, limiting WIP, and using data to drive process improvement.`},
    {keys:['icagile','atf','agile team facilitation','facilitation cert'],cat:'cert',answer:`<strong>ICAgile ATF</strong> certifies expertise in facilitating collaborative team sessions, conflict resolution, and creating psychologically safe environments for agile teams.`},
    {keys:['cdmp','data management','dama','data professional'],cat:'cert',answer:`<strong>CDMP</strong> from DAMA validates competence in data governance, data quality, metadata management, and data architecture — critical for data analytics delivery.`},
    {keys:['cedf','frankfurt','frankfurt school','fintech cert','executive digital finance'],cat:'cert',answer:`<strong>CEDF</strong> from Frankfurt School of Finance & Management covers digital banking, blockchain, mobile money, and financial inclusion in emerging markets.`},
    {keys:['datacamp','data science','data cert','analytics cert'],cat:'cert',answer:`I've completed multiple <strong>DataCamp certifications</strong> in data science, Python, and SQL — building technical foundations that complement my delivery leadership in data teams.`},
    {keys:['jira','atlassian','jira cert'],cat:'cert',answer:`My <strong>Jira certification from Atlassian</strong> validates expertise in configuring boards, workflows, reporting, and automation for Scrum and Kanban setups.`},
    {keys:['scrum scale','scrum at scale','s@s'],cat:'cert',answer:`<strong>Scrum@Scale</strong> enables me to coordinate multiple Scrum teams, establish Scrum of Scrums, and scale agile practices across entire business units.`},
    {keys:['agile certs','agile certifications','agile credentials'],cat:'cert',answer:`Agile certifications: <strong>CSM, PSM II, PSPO II, PMI-ACP, PSK I, SAFe 6 Scrum Master, ICAgile ATF, Scrum@Scale</strong> — covering Scrum mastery, product ownership, Kanban, facilitation, and enterprise agility.`},
    {keys:['pmi certs','pmi certifications'],cat:'cert',answer:`From PMI: <strong>PMP and PMI-ACP</strong>, covering both traditional project management excellence and agile practitioner competence.`},
    {keys:['data certs','data certifications'],cat:'cert',answer:`Data-related certs: <strong>CDMP (DAMA), DataCamp certifications</strong> in data science and analytics, plus CEDF from Frankfurt School covering digital finance and data-driven banking.`},
    {keys:['latest cert','newest cert','recent cert','newest certification'],cat:'cert',answer:`Most recent: <strong>CSM (Scrum Alliance, 2026)</strong>, following <strong>CDMP, SAFe 6 Scrum Master and PSM II</strong> — reflecting commitment to the cutting edge of agile practice and enterprise transformation.`},
    {keys:['cert strategy','why certify','certification value','why certifications'],cat:'cert',answer:`I pursue certifications strategically: each fills a gap between where I am and where I want to impact. <strong>Certs validate expertise, open doors, and signal commitment</strong> to continuous growth.`},
    // ── BOOK ──
    {keys:['agile at work','comics','standup','retro exercise'],cat:'book',answer:`My ${comicsLink} comics follow a team in Cairo. Volume 2, <strong>Who Invited AI to the Standup?</strong>, inspired this <a href="https://amrelharony.com/books#team-exercise">15-minute retrospective</a>.`},
    {keys:['book','books','series','bilingual executive','publication'],cat:'book',answer:`I write two series. ${comicsLink} tells workplace stories in comics. The Bilingual Executive follows a fictional bank called Meridian Trust. Start with ${bookOne} for agile banking or ${bookTwo} for AI leadership.`},
    {keys:['book 1','book one','book1','first book','agile bank','fintech tsunami'],cat:'book',volume:1,answer:`In ${bookOne}, I follow a bank changing how it builds and delivers products. The reading guide covers all ten chapters and links to a free 21-page summary, the audiobook and Amazon.`},
    {keys:['book 2','book two','book2','second book','human ai teams','leading human ai teams','ai leadership','epub','pdf'],cat:'book',volume:2,answer:`${bookTwo} is free. Read all 13 chapters online, download the full PDF or EPUB, and try the tools for assigning work to AI agents and reviewing their results.`},
    {keys:['book theme','book about','book topic','book content','book idea'],cat:'book',answer:`${bookOne} looks at how bankers and technologists can make decisions together. ${bookTwo} asks what happens when AI agents do part of the work.`},
    {keys:['book available','buy book','purchase','where to buy','book format','get book','order'],cat:'book',answer:`${bookOne} has a reading guide with purchase and audiobook links. Read ${bookTwo} online or download its free PDF or EPUB.`},
    {keys:['book launch','book event','launch event','book release'],cat:'book',answer:`The <a href="${portfolioBooks.series}" target="_blank" rel="noopener">series website</a> has trailers for both books and links to their reading guides and tools.`},
    {keys:['book audience','who should read','target reader','reader'],cat:'book',answer:`Written for <strong>mid-to-senior professionals</strong> bridging business and tech — product managers, tech leads, delivery managers, and anyone navigating digital transformation.`},
    {keys:['book takeaway','key lesson','book lesson','book insight','main point'],cat:'book',answer:`Key takeaways: <strong>1)</strong> Leaders must be bilingual across business & tech. <strong>2)</strong> Agile is a mindset, not just methodology. <strong>3)</strong> Data literacy is a leadership skill. <strong>4)</strong> DT starts with people.`},
    {keys:['writing process','how write','book journey','book creation','wrote','how long'],cat:'book',answer:`Writing required disciplined effort alongside a full-time career, drawing from <strong>12+ years of real-world experience</strong> in banking, agile, and digital transformation — turning lessons into actionable frameworks.`},
    {keys:['audiobook','audio','narrated','listen','audio version'],cat:'book',answer:`The reading guide for ${bookOne} links to its audiobook on Everand. Type <strong>read book</strong> in the terminal for a browser-generated audio preview.`},
    {keys:['read book','tts','text to speech','read aloud','read excerpt'],cat:'book',answer:`Type <span class="highlight">read book</span> in the terminal to launch the TTS audiobook preview. It reads an excerpt of "The Bilingual Executive" using your browser's best voice, with a live frequency visualizer.`},
    {keys:['ambient light','ambient','light sensor','auto theme','room brightness','lux'],cat:'skill',answer:`This site uses the <strong>Ambient Light Sensor API</strong> to auto-switch between Light, Dark, and Cyberpunk modes based on your room's brightness. Type <span class="highlight">ambient</span> to toggle it.`},
    {keys:['spatial','gesture','hand tracking','eye tracking','webcam','spatial nav','computer vision','mediapipe'],cat:'skill',answer:`Type <span class="highlight">spatial</span> to enable Spatial Navigation — uses your webcam with <strong>MediaPipe</strong> for eye-gaze scrolling and hand-gesture game control. Swipe in the air to play arcade games, look up/down to scroll the page.`},
    {keys:['mesh','p2p','webrtc','peer to peer','data mesh','decentralized','crdt','yjs','swarm'],cat:'skill',answer:`This site uses a <strong>WebRTC P2P Data Mesh</strong> — visitors connect directly to each other in a decentralized swarm. Supabase is used only for signaling (SDP/ICE exchange). Arcade leaderboards and terminal chat sync via <strong>Yjs CRDTs</strong> over DataChannels. Type <span class="highlight">mesh-stats</span> to see the live topology.`},
    {keys:['background','particle','mesh','canvas','animation'],cat:'skill',answer:`The site background uses a <strong>CSS particle mesh</strong> — lightweight animated dots that respond to the current weather mood via CSS custom properties. The mesh tint shifts based on emotion (warm amber for sunny, cool blue for rain, etc.) and adapts to light/dark mode.`},
    {keys:['llm','local ai','webgpu','sentient','language model','smollm','webllm','gpu inference','edge ai','on device'],cat:'skill',answer:`The site runs a <strong>local Large Language Model</strong> (Qwen2.5-1.5B) directly on your GPU via <strong>WebGPU</strong> and the WebLLM engine. No API keys, no servers — it runs 100% in your browser and acts as a smart, on-device fallback for the chat when the cloud model is unavailable.`},
    {keys:['prefetch','predictive','webnn','npu','prefetching','predict','ml','machine learning','hardware ml','markov'],cat:'skill',answer:`The site uses <strong>WebNN-accelerated predictive prefetching</strong> — a Markov transition model (with an optional 2-layer MLP running on your device's NPU/tensor cores via WebNN) predicts your next click based on scroll velocity, cursor trajectory, and behavioral history. Assets load 300ms before you click them. Type <span class="highlight">prefetch-stats</span> to see prediction accuracy.`},
    {keys:['opfs','data lake','datalake','sqlite','storage','database','origin private file system','portable','export','lake'],cat:'skill',answer:`Instead of <code>localStorage</code>, your session data lives in an <strong>OPFS Data Lake</strong> — a real <strong>SQLite database</strong> running via WebAssembly inside a Web Worker. It uses the <strong>Origin Private File System</strong> for async, low-level disk I/O. All XP, scores, preferences, and analytics are stored in structured SQL tables with write coalescing. Type <span class="highlight">lake-stats</span> to inspect the database, or <span class="highlight">lake-export</span> to download a portable <code>.db</code> file you can open in any SQLite viewer.`},
    // ── CONFERENCES ──
    {keys:['conference','conferences','speaking','events','spoke'],cat:'conf',answer:`My archive covers ${speakingTotal}. These include Seamless North Africa, Africa FinTech Forum, DevOpsDays Cairo, Techne and the 10DX Intelligent Banking Summit. ${sessionsLink}.`},
    {keys:['2024 sessions'],cat:'conf',answer:`6 sessions in 2024. I moderated 4 panels and a keynote interview at Seamless North Africa and led a group mentoring session at TechUp Women Summit. ${sessionsLink}.`},
    {keys:['2025 sessions'],cat:'conf',answer:`5 sessions in 2025. I joined 4 panels and gave a talk on AI and DevOps at DevOpsDays Cairo. ${sessionsLink}.`},
    {keys:['2026 sessions'],cat:'conf',answer:`${recentSessions} My panel appearances included Google I/O Extended New Cairo, Cairo University, the 10DX Intelligent Banking Summit, Techne and LaunchPad Expo. I gave talks at DevOpsDays Cairo and the 25th ITIDA Employment Fair. ${sessionsLink}.`},
    {keys:['cyberx'],cat:'conf',session:/\b(?:cyberx|ai agents are coming for your bank|your security posture ready)\b/,answer:`In July 2026, I moderated a <strong>CyberX Egypt</strong> fireside chat with Karim Tawfik about how banks can prepare for the security risks of AI agents. ${sessionsLink}.`},
    {keys:['libya tech forum'],cat:'conf',session:/\b(?:libya tech forum|open banking framework)\b/,answer:`In July 2026, I joined the <strong>Libya Tech Forum</strong> panel on how to build an open banking framework around African needs. ${sessionsLink}.`},
    {keys:['intellishift'],cat:'conf',session:/\b(?:intellishift|creativa innovation hubs|fintech meets ai|future.proofing your career)\b/,answer:`At the July 2026 <strong>IntelliShift Summit</strong> at Creativa Innovation Hubs, I joined the panel on building a fintech career as AI changes the work. ${sessionsLink}.`},
    {keys:['seamless','seamless north africa'],cat:'conf',session:/\b(?:seamless|open innovation in banking|digital first|pioneering egypt|apis driving|sustainable finance and green fintech)\b/,answer:`In September 2024 at <strong>Seamless North Africa</strong>, I moderated four panels on mobile banking, cashless payments, APIs and sustainable finance. I also led a keynote interview on open innovation in banking. ${sessionsLink}.`},
    {keys:['africa fintech','fintech forum','africa fintech forum'],cat:'conf',session:/\b(?:africa fintech forum|scaling towards a \$?100 billion industry)\b/,answer:`In July 2025, I moderated <strong>Digital Payments — Scaling Towards a $100 Billion Industry</strong> at Africa FinTech Forum. ${sessionsLink}.`},
    {keys:['devopsdays','devops'],cat:'conf',session:/\b(?:devops\s*days|agentic bank|ai (?:&|and) devops|next wave of egyptian fintech)\b/,answer:`At <strong>DevOpsDays Cairo</strong> in September 2026, I gave the talk <strong>The Agentic Bank</strong>. My September 2025 session there was “AI & DevOps — Powering the Next Wave of Egyptian Fintech”. ${sessionsLink}.`},
    {keys:['techne'],cat:'conf',session:/\b(?:techne|fintech convergence|swipe smarter|why virtual cards)\b/,answer:`My October 2026 panel at <strong>Techne</strong> was <strong>The Fintech Convergence</strong>. At Techne Summit Alexandria in October 2025, I moderated “Swipe Smarter: Why Virtual Cards Are the Future of Business Payments”. ${sessionsLink}.`},
    {keys:['10dx'],cat:'conf',session:/\b(?:10\s*dx|intelligent banking summit|ai in production|inclusion to intelligence|incumbent plays challenger|payments stack|security agenda)\b/,answer:`I joined <strong>five panels</strong> at the <strong>10DX Intelligent Banking Summit</strong> in October 2026. They were “AI in Production”, “From Inclusion to Intelligence”, “The Incumbent Plays Challenger”, “The Payments Stack” and “The Security Agenda”. ${sessionsLink}.`},
    {keys:['itida'],cat:'conf',session:/\b(?:itida|25th employment fair|fintech hiring)\b/,answer:`I gave the talk <strong>Fintech Hiring in the AI Era</strong> at the 25th ITIDA Employment Fair in December 2026. ${sessionsLink}.`},
    {keys:['launchpad'],cat:'conf',session:/\b(?:launch\s*pad expo|launchpad|bringing ai into your business|what to automate first)\b/,answer:`In November 2026, I joined the <strong>LaunchPad Expo</strong> panel “Bringing AI into Your Business — What to Automate First”. ${sessionsLink}.`},
    {keys:['google i/o'],cat:'conf',session:/\b(?:google i\/?o|io extended new cairo|future of software careers)\b/,answer:`At <strong>Google I/O Extended New Cairo</strong> in August 2026, I joined the panel “The Future of Software Careers, Risks and Opportunities”. ${sessionsLink}.`},
    {keys:['cairo university'],cat:'conf',session:/\b(?:cairo university|decoding the fintech (?:tech )?stack|skills every cs grad)\b/,answer:`In August 2026, I joined the panel “Decoding the Fintech Tech Stack — The Skills Every CS Grad Needs in the Era of Agentic AI” at the Faculty of Computers and Information, <strong>Cairo University</strong>. ${sessionsLink}.`},
    {keys:['banking fintech summit','banking summit','fintech summit'],cat:'conf',session:/\b(?:banking (?:&|and) fintech summit|future of banking in egypt)\b/,answer:`I moderated <strong>Future of Banking in Egypt — Traditional vs. Digital</strong> at the Banking &amp; Fintech Summit in October 2025. ${sessionsLink}.`},
    {keys:['egypt career','career summit','career advice'],cat:'conf',session:/\b(?:egypt career summit|beyond transactions)\b/,answer:`I moderated <strong>Beyond Transactions — Banking’s Role in Shaping the Future Economy</strong> at Egypt Career Summit in May 2025. ${sessionsLink}.`},
    {keys:['techup','techup women','women in tech','diversity'],cat:'conf',session:/\b(?:techup women|data over intuition|never go with your gut)\b/,answer:`I led a group mentoring session at TechUp Women Summit in October 2024 on how to use data to guide career decisions. ${sessionsLink}.`},
    // ── SKILLS / EXPERTISE ──
    {keys:['skills','expertise','competencies','strengths','good at','specialize'],cat:'skill',answer:`Core competencies: <strong>Agile/Scrum, FinTech, Data Analytics, Digital Transformation, Project Management, Stakeholder Management, Change Management, Coaching, Product Ownership, SAFe, Kanban</strong>.`},
    {keys:['fintech','financial technology','fin tech','digital finance'],cat:'skill',answer:`<strong>12+ years in banking & fintech</strong> — digital banking, payment systems, data-driven financial products, and regulatory technology at the intersection of financial services and technology.`},
    {keys:['agile','scrum','methodology','framework','agile methodology'],cat:'skill',answer:`Deeply experienced in <strong>Agile and Scrum</strong> with CSM, PSM II, PSPO II, PMI-ACP, and SAFe 6 certifications. I've led agile transformations in banking, coached teams, and facilitated at scale.`},
    {keys:['data','analytics','data analysis','data science','bi','business intelligence'],cat:'skill',answer:`I lead delivery of <strong>data analytics products</strong> — dashboards, ML models, data pipelines, and BI platforms, holding CDMP and DataCamp certifications in data management.`},
    {keys:['digital transformation','dt','digitalization','modernization'],cat:'skill',answer:`My <strong>Doctorate is in Digital Transformation</strong>. I specialize in helping traditional banking institutions embrace digital tools, agile practices, and data-driven decision-making.`},
    {keys:['banking','bank','financial services','financial sector','finance industry'],cat:'skill',answer:`<strong>12+ years in banking</strong> — core banking systems, regulatory compliance, credit operations, branch transformation, and digitizing legacy financial institutions.`},
    {keys:['project management','pm','manage projects','project delivery'],cat:'skill',answer:`PMP-certified with experience in <strong>predictive, agile, and hybrid project management</strong>. I've delivered complex banking projects spanning technology, operations, and organizational change.`},
    {keys:['stakeholder','stakeholder management','communication','influence'],cat:'skill',answer:`I excel at <strong>stakeholder management</strong> — aligning executive sponsors, product owners, technical teams, and regulatory bodies across all organizational levels.`},
    {keys:['change management','change','organizational change','adoption'],cat:'skill',answer:`I specialize in <strong>change management</strong> for agile transformations — helping organizations navigate resistance and build buy-in in traditionally rigid banking environments.`},
    {keys:['coaching','coach','teach','guide','develop people','mentor skill'],cat:'skill',answer:`I coach teams and individuals in <strong>agile practices, career development, and leadership growth</strong> using Socratic questioning, active listening, and practical frameworks.`},
    {keys:['product ownership','product','po','product management','product strategy'],cat:'skill',answer:`With <strong>PSPO II</strong>, I bring advanced product ownership — value maximization, backlog strategy, stakeholder alignment, and evidence-based product management in banking.`},
    {keys:['kanban','flow','wip','work in progress','lean'],cat:'skill',answer:`<strong>PSK I certified</strong> — I apply Kanban within Scrum to optimize flow, reduce cycle times, and limit WIP. Lean-Kanban practices are essential for continuous delivery in data teams.`},
    {keys:['safe framework','enterprise agile','scaled','scaling agile'],cat:'skill',answer:`As a <strong>SAFe 6 Scrum Master</strong>, I drive enterprise-level agile — PI Planning, Agile Release Trains, and Lean Portfolio Management to coordinate multiple teams in large banking organizations.`},
    {keys:['remote','hybrid','distributed','virtual','work remotely'],cat:'skill',answer:`Extensive experience leading <strong>remote and hybrid teams</strong>, having successfully transitioned banking teams to distributed work during COVID-19 while maintaining velocity.`},
    {keys:['mena','middle east','africa','region','emerging market','arab'],cat:'skill',answer:`Deep understanding of the <strong>MENA fintech ecosystem</strong> — regulatory landscapes, cultural dynamics, Arabic-English bilingual environments, and opportunities in Egypt, North Africa, and the Gulf.`},
    {keys:['ai','artificial intelligence','machine learning','ml','ai basics','genai','gpt'],cat:'skill',answer:`I work alongside <strong>AI/ML teams in data delivery</strong>, understanding ML pipelines, model deployment, and integrating AI products into banking workflows. I leverage GenAI for productivity.`},
    // ── MENTORING ──
    {keys:['mentor','mentoring','adplist','mentorship','coach people'],cat:'mentor',answer:`I'm a <strong>Top Mentor on ADPList</strong> with <strong>2,300+ mentoring minutes</strong>, helping professionals worldwide with career transitions, agile practices, fintech careers, and leadership development.`},
    {keys:['mentoring approach','mentoring style','how mentor','method'],cat:'mentor',answer:`My approach is <strong>practical and personalized</strong>: listen first, understand context, then share frameworks and real-world examples. Actionable next steps over generic advice, drawing from 12+ years of experience.`},
    {keys:['mentoring topics','what mentor','mentor about','help with','mentor help'],cat:'mentor',answer:`I mentor on: <strong>career transitions, agile/Scrum adoption, fintech careers, certification strategy, leadership, job search, interview prep, personal branding</strong>, and navigating the MENA tech market.`},
    {keys:['mentee','mentees','who mentor','demographics','students'],cat:'mentor',answer:`Mentees span <strong>20+ countries</strong> — early-career professionals, mid-level managers transitioning to agile, fintech enthusiasts, MBA students, and career changers entering tech.`},
    {keys:['session','session format','mentoring session','how sessions','booking'],cat:'mentor',answer:`Sessions are <strong>30-45 minutes via ADPList</strong> video call, focused on 1-2 specific challenges. I send follow-up resources and action items after each session.`},
    {keys:['mentoring feedback','mentee feedback','reviews','mentoring reviews','rating'],cat:'mentor',answer:`<strong>80+ testimonials</strong> highlight actionable advice, deep industry knowledge, and a supportive coaching style. Feedback consistently praises practical frameworks and genuine care for growth.`},
    {keys:['book session','schedule','calendly','how to book','book mentor','appointment'],cat:'mentor',answer:`Book through my <strong>ADPList profile</strong> or <strong>Calendly</strong>. Sessions are free and available worldwide for guidance in agile, fintech, or career development.`},
    {keys:['mentoring stats','mentoring numbers','mentoring impact','mentoring data'],cat:'mentor',answer:`Mentoring impact: <strong>2,300+ minutes</strong>, <strong>80+ testimonials</strong>, mentees across <strong>20+ countries</strong>, consistently rated as a Top Mentor on ADPList.`},
    // ── CONTACT / SOCIAL ──
    {keys:['contact','reach','get in touch','connect','reach out','message','email'],cat:'contact',answer:`Reach me via <strong>LinkedIn</strong> (Amr Elharony), <strong>email</strong>, or book on <strong>ADPList/Calendly</strong>. Also on <strong>WhatsApp and Telegram</strong> for professional connections.`},
    {keys:['linkedin','social media','profile','professional network'],cat:'contact',answer:`Connect with me on <a href="https://www.linkedin.com/in/amrelharony/" target="_blank" rel="noopener">LinkedIn</a> for updates about digital banking and fintech leadership.`},
    {keys:['calendly','book call','schedule call','appointment','meeting'],cat:'contact',answer:`Schedule through <strong>Calendly</strong> or <strong>ADPList</strong>. I offer free mentoring sessions and am open to speaking engagements and collaboration.`},
    {keys:['whatsapp','telegram','chat','instant message','dm'],cat:'contact',answer:`Available on <strong>WhatsApp and Telegram</strong> for professional conversations. Reach out for quick questions or to schedule in-depth discussions.`},
    {keys:['website','site','portfolio','online','web presence','amrelharony.com'],cat:'contact',answer:`You're on <strong>amrelharony.com</strong>! It features my career timeline, certifications, books, testimonials, and this AI chatbot. Explore the terminal for hidden features.`},
    // ── TESTIMONIALS ──
    {keys:['testimonial','testimonials','review','reviews','feedback','said','people say','recommendation'],cat:'testimonial',answer:`<strong>80+ testimonials</strong> from colleagues, mentees, and collaborators praising strategic thinking, technical depth, mentoring impact, and agile leadership across themes like strategy, technology, and team culture.`},
    {keys:['strategy testimonial','strategic','strategic thinking','strategic leadership'],cat:'testimonial',answer:`On strategy: <em>"Amr brings a rare ability to connect high-level business strategy with ground-level execution. His strategic vision transformed how our team approaches digital products."</em>`},
    {keys:['tech testimonial','technical','technical skill','technical depth'],cat:'testimonial',answer:`On technology: <em>"Amr has an exceptional grasp of both the technical and business sides. He can discuss architecture with engineers and strategy with executives equally well."</em>`},
    {keys:['mentoring testimonial','mentee review','mentoring review','mentor feedback'],cat:'testimonial',answer:`On mentoring: <em>"Amr's mentoring changed my career trajectory. His actionable advice, combined with genuine care, made every session invaluable."</em> — ADPList mentees highlight transformative impact.`},
    {keys:['agile testimonial','scrum testimonial','agile feedback','scrum feedback'],cat:'testimonial',answer:`On agile: <em>"Amr's Scrum mastery goes beyond ceremonies — he creates an environment where teams genuinely embrace agility. His coaching made our sprints more productive."</em>`},
    {keys:['results testimonial','impact testimonial','outcome','delivery feedback'],cat:'testimonial',answer:`On results: <em>"Under Amr's delivery leadership, our team's velocity increased significantly while maintaining quality. He has a gift for removing blockers and keeping everyone aligned."</em>`},
    {keys:['culture testimonial','team culture','team building','collaboration feedback'],cat:'testimonial',answer:`On culture: <em>"Amr builds psychologically safe environments where team members feel empowered to speak up, experiment, and learn from failures."</em>`},
    {keys:['leadership testimonial','leader feedback','management style','leadership style'],cat:'testimonial',answer:`On leadership: <em>"Amr leads by example — 20+ certifications, a doctorate, a published book. That commitment to continuous learning inspires everyone around him."</em>`},
    {keys:['communication testimonial','presentation','presenting','articulate'],cat:'testimonial',answer:`On communication: <em>"Whether on stage at Seamless North Africa or in a sprint review, Amr translates complex topics into clear, actionable insights for any audience."</em>`},
    {keys:['innovation testimonial','innovative','creative','forward thinking'],cat:'testimonial',answer:`On innovation: <em>"Amr consistently pushes boundaries in banking technology. His forward-thinking approach to data products has put our team ahead of the curve."</em>`},
    {keys:['data testimonial','analytics feedback','data skills'],cat:'testimonial',answer:`On data: <em>"Amr uniquely combines data management expertise (CDMP) with agile delivery leadership. He understands both technical pipelines and the business value data should deliver."</em>`},
    {keys:['coaching testimonial','coach feedback','growth mindset'],cat:'testimonial',answer:`On coaching: <em>"Amr's coaching is empowering rather than directive. He asks the right questions to help you find your own answers, then provides frameworks to structure your thinking."</em>`},
    {keys:['banking testimonial','bank feedback','financial services feedback'],cat:'testimonial',answer:`On banking: <em>"Amr's deep understanding of banking operations combined with agile expertise makes him uniquely effective at driving digital transformation in financial institutions."</em>`},
    {keys:['book testimonial','book review','reader feedback','book feedback'],cat:'testimonial',answer:`On the book: <em>"'The Bilingual Executive' is a must-read for anyone navigating business and technology. Amr's real-world examples make abstract concepts immediately actionable."</em>`},
    {keys:['conference testimonial','speaking feedback','audience feedback','event feedback'],cat:'testimonial',answer:`On speaking: <em>"Amr's presentations are engaging, insightful, and practical. He brings real stories from the trenches of banking and fintech that resonate with diverse audiences."</em>`},
    {keys:['overall testimonial','general feedback','what others say','reputation'],cat:'testimonial',answer:`Overall: <em>"Amr excels as practitioner, leader, author, speaker, and mentor simultaneously. His impact extends far beyond his immediate team — he elevates entire organizations."</em>`},
    // ── EDUCATION ──
    {keys:['education','degree','university','academic','school','study','studied'],cat:'edu',answer:`Education: <strong>BA from Helwan University</strong>, <strong>MBA in Entrepreneurship</strong>, <strong>Doctorate (DBA) in Digital Transformation</strong>, and <strong>CEDF from Frankfurt School</strong>. Plus AMIDEAST programs and continuous professional development.`},
    {keys:['helwan','helwan university','bachelor','ba','undergraduate'],cat:'edu',answer:`<strong>Bachelor's from Helwan University</strong> in Egypt — the academic foundation for my career in banking and technology management.`},
    {keys:['mba','master','entrepreneurship','graduate','masters'],cat:'edu',answer:`My <strong>MBA in Entrepreneurship</strong> sharpened business acumen — strategy, innovation, financial modeling, and venture development, bridging technical skills with business leadership.`},
    {keys:['dba','doctorate','doctoral','phd','digital transformation degree','dissertation'],cat:'edu',answer:`My <strong>Doctorate (DBA) in Digital Transformation</strong> researches how traditional banking institutions can systematically embrace digital technologies, agile methodologies, and data-driven decision making.`},
    {keys:['frankfurt school','cedf','digital finance program'],cat:'edu',answer:`The <strong>CEDF from Frankfurt School</strong> covered digital banking, blockchain, mobile money, and financial inclusion — providing global perspective on fintech innovation beyond MENA.`},
    {keys:['amideast','exchange','international education','us education'],cat:'edu',answer:`Through <strong>AMIDEAST</strong>, I participated in professional development programs expanding exposure to international best practices in technology management and cross-cultural leadership.`},
    // ── IMPACT METRICS ──
    {keys:['impact','numbers','metrics','stats','statistics','data points','by the numbers'],cat:'impact',answer:`I have <strong>12+ years</strong> in banking, <strong>2,300+ mentoring minutes</strong>, <strong>80+ testimonials</strong> and <strong>20+ certifications</strong>. My work includes ${speakingTotal} and <strong>4 books across 2 series</strong>. ${sessionsLink}.`},
    {keys:['years experience','years banking','how long','experience years','12 years'],cat:'impact',answer:`<strong>12+ years</strong> in banking and fintech — IT operations, project management, agile delivery, data analytics, and thought leadership. Compound expertise from each year building on the last.`},
    {keys:['mentoring minutes','2300','mentoring hours','time mentoring'],cat:'impact',answer:`I’ve spent <strong>2,300+ minutes</strong> mentoring professionals in agile delivery, fintech and data through ADPList.`},
    {keys:['stages','speaking count','conferences count','events count'],cat:'impact',answer:`My archive covers ${speakingTotal}. It includes 19 panels, 3 talks, a keynote interview, a fireside chat and a group mentoring session. ${sessionsLink}.`},
    {keys:['testimonials count','80 testimonials','feedback count','reviews count'],cat:'impact',answer:`<strong>80+ testimonials</strong> from colleagues, mentees, and collaborators — consistent impact across strategy, technology, mentoring, agile leadership, and team culture.`},
    // ── ORGANIZATIONS ──
    {keys:['organizations','org','companies','affiliations','associations','member'],cat:'org',answer:`Key affiliations: <strong>Banque Misr</strong>, <strong>Egyptian FinTech Association</strong>, <strong>Fintech Bilinguals</strong> (founder), <strong>ADPList</strong> (Top Mentor), and <strong>Egyptian Armed Forces</strong> (alumni).`},
    {keys:['egyptian fintech','fintech association','efa','fintech egypt'],cat:'org',answer:`Active in the <strong>Egyptian FinTech Association</strong>, contributing to Egypt's fintech ecosystem through knowledge sharing, policy advocacy, and community building.`},
    {keys:['podcast','spotify','youtube','fintech bilinguals','community','bilinguals','founder','built community'],cat:'org',answer:`I founded and host <strong>Fintech Bilinguals</strong>. I interview people working in finance and technology about how they make decisions together. <a href="${portfolioBooks.podcast}">Listen on Spotify</a>, <a href="${portfolioBooks.streams}">watch on YouTube</a> or <a href="https://blog.amrelharony.com/" target="_blank" rel="noopener">read the publication</a>.`},
    {keys:['adplist org','adplist platform','adplist mentor','mentoring platform'],cat:'org',answer:`On <strong>ADPList</strong>, I'm a <strong>Top Mentor</strong> — one of the platform's most active and highly-rated mentors, providing free career guidance worldwide in agile, fintech, and leadership.`},
    {keys:['armed forces alumni','military alumni','army alumni'],cat:'org',answer:`As an <strong>Egyptian Armed Forces alumni</strong>, I carry forward discipline, structured thinking, and leadership-under-pressure — qualities that translate directly to high-stakes delivery environments.`},
    // ── MISC ──
    {keys:['fun','hobby','hobbies','free time','interests','outside work','personal'],cat:'identity',answer:`Outside work: <strong>continuous learning, writing, and community building</strong>. I enjoy exploring new tech tools, reading about leadership, and mentoring the next generation of fintech professionals.`},
    {keys:['language','arabic','english','bilingual','speak','languages'],cat:'identity',answer:`I speak <strong>Arabic and English</strong>. In The Bilingual Executive, “bilingual” describes the ability to explain a decision to both business and technology teams.`},
    {keys:['why','motivation','drive','what drives','passionate','passion'],cat:'identity',answer:`Driven by <strong>impact over titles</strong>. Whether delivering data products, mentoring a career changer, or writing a book — my motivation is creating tangible value that outlasts any single role.`},
    {keys:['advice','tip','tips','recommendation','suggest','recommend'],cat:'identity',answer:`Top advice: <strong>1)</strong> Certify strategically. <strong>2)</strong> Build your brand early. <strong>3)</strong> Mentor and be mentored. <strong>4)</strong> Stay curious. <strong>5)</strong> Write and speak to clarify your thinking.`},
    {keys:['hire','hiring','available','freelance','consulting','consult','work with'],cat:'contact',answer:`Open to <strong>speaking engagements, consulting, and advisory roles</strong> in agile transformation, fintech strategy, and data delivery. Reach out via LinkedIn or email.`},
    {keys:['thank','thanks','appreciate','gratitude','great'],cat:'identity',answer:`Thank you! Feel free to explore more — ask about <strong>career, certifications, books, conferences, mentoring</strong>, or anything else. I'm here to help!`},
    {keys:['hello','hi','hey','greetings','good morning','good evening','howdy'],cat:'identity',answer:`Hey there! \ud83d\udc4b Welcome to Amr's knowledge base. Ask me anything about his <strong>career, certifications, books, mentoring, conferences</strong>, and more.`},
    {keys:['globe','map','world','global','reach','international','countries','visitors'],cat:'impact',answer:`Amr's mentorship spans <strong>20+ countries</strong> worldwide. Type <span class="highlight">globe</span> in the terminal to launch the interactive 3D globe visualization showing mentee locations and visitor arcs connecting back to Cairo.`},
  ];

  // NOTE: the long-form article/book corpus (window._KB_DOCS) was intentionally
  // removed. The knowledge base is now ONLY the curated, detailed website data
  // above, so every fallback answer stays inside the boundary of the site.

  // ═══════════════════════════════════════════════════
  // SYNONYM MAP & TF-IDF SCORING ENGINE
  // ═══════════════════════════════════════════════════
  const SYNONYMS = {};
  const _synGroups = [
    ['pm','project management','pmp','project manager','pmi'],
    ['scrum','agile','sprint','scrum master','psm','retrospective','standup'],
    ['dt','digital transformation','digitalization','modernization','digital'],
    ['fintech','financial technology','fin tech','digital finance','digital banking'],
    ['cert','certification','certifications','certified','credential','badge','qualification'],
    ['book','bilingual executive','publication','author','writing','wrote','publish'],
    ['mentor','mentoring','mentorship','coaching','adplist','coach','guidance'],
    ['data','analytics','data science','bi','business intelligence','data analysis'],
    ['ai','artificial intelligence','machine learning','ml','genai','gpt'],
    ['career','experience','journey','timeline','professional','work history','path'],
    ['edu','education','university','degree','academic','school','studied'],
    ['banking','bank','financial services','finance','financial sector'],
    ['leadership','lead','leader','manage','management','delivery lead','manager'],
    ['kanban','flow','wip','lean','pull system'],
    ['product','product ownership','po','product management','pspo','backlog'],
    ['conference','conferences','speaking','event','stage','talk','keynote','spoke','speaker'],
    ['testimonial','testimonials','review','feedback','recommendation','endorsement'],
    ['impact','metrics','stats','numbers','results','achievement','accomplishment'],
    ['contact','email','linkedin','calendly','reach','connect','social','whatsapp','telegram'],
    ['safe','scaled agile','safe 6','enterprise agile','agile release train'],
    ['org','organization','organizations','company','association','affiliation','member'],
  ];
  _synGroups.forEach(group => {
    group.forEach(term => {
      if (!SYNONYMS[term]) SYNONYMS[term] = new Set();
      group.forEach(other => { if (other !== term) SYNONYMS[term].add(other); });
    });
  });

  const _keyFreq = {};
  KB.forEach(e => e.keys.forEach(k => { _keyFreq[k] = (_keyFreq[k]||0)+1; }));
  const _maxFreq = Math.max(1, ...Object.values(_keyFreq));

  function scoreEntry(entry, words, ngrams, q) {
    let score = 0;
    for (const w of words) {
      if (w.length < 2) continue;
      for (const key of entry.keys) {
        if (key === w) {
          score += 5 * (1 + Math.log(_maxFreq / (_keyFreq[key] || 1)));
        } else if (key.length > 2 && (key.includes(w) || w.includes(key))) {
          score += 2;
        }
      }
    }
    for (const ng of ngrams) {
      const syns = SYNONYMS[ng];
      if (syns) {
        for (const syn of syns) {
          if (entry.keys.indexOf(syn) >= 0) { score += 4; break; }
        }
      }
    }
    for (const key of entry.keys) {
      if (key.length > 2 && q.includes(key)) score += 6;
    }
    if (entry.cat && q.includes(entry.cat)) score += 3;
    return score;
  }

  function matchQuery(query) {
    if (!query || !query.trim()) return {matches:[], confidence:'welcome', topScore:0};
    const q = query.toLowerCase().replace(/[?!.,;:'"]/g, '').trim();
    // Resolve exact event and session names before broad matches like “speak about”.
    const session = KB.find(entry => entry.session?.test(q));
    const speaking = /\b(?:speaking|talks?|panels?|stages?|conferences?|events?|spoke|spoken|speak|202[456] sessions?|sessions? (?:in |of )?202[456])\b/.test(q);
    const topic = /\b(?:invite (?:amr|you)|arrange a talk)\b/.test(q) ? 'invite amr'
      : /\bprepare for (?:a session|mentoring)\b/.test(q) ? 'prepare for mentoring'
      : /\b(?:book a mentoring session|schedule mentoring)\b/.test(q) ? 'book a mentoring session'
      : session ? session.keys[0]
      : speaking && /\b2024\b/.test(q) ? '2024 sessions'
      : speaking && /\b2025\b/.test(q) ? '2025 sessions'
      : speaking && /\b(?:2026|recent|latest)\b/.test(q) ? '2026 sessions'
      : speaking && /\b(?:how many|count|total|numbers|stats|statistics)\b/.test(q) ? 'stages'
      : /^(?:speaking|talks|panels|stages|speaking engagements)$/.test(q) ? 'stages'
      : /^(?:conferences|events|where (?:have you|has amr) spoken)$/.test(q) ? 'conference'
      : /^(?:impact|numbers|stats|statistics|by the numbers)$/.test(q) ? 'impact'
      : /\b(?:which book|books|book series)\b/.test(q) && !/\b(?:book [12]|human[\s–-]*ai|agile at work|comics|podcast)\b/.test(q) ? 'book'
      : /\b(?:speaking topics|speak about)\b|^speaker$/.test(q) ? 'speaker'
      : /\b(?:agile at work|who invited ai|comics)\b/.test(q) ? 'agile at work'
      : /\b(?:podcast|spotify|youtube|fintech bilinguals)\b/.test(q) ? 'podcast' : null;
    if (topic) {
      const entry = KB.find(e => e.keys[0] === topic);
      return {matches:[{entry, score:20}], confidence:'high', topScore:20};
    }
    // Keep the two volumes distinct even when the first one's title is also the series title.
    const second = /\b(?:book\s*(?:2|two)|second book|human[\s–-]*ai\s+teams)\b/.test(q);
    const first = /\b(?:book\s*(?:1|one)|first book|agile bank|fintech tsunami)\b/.test(q);
    if (first || second) {
      const matches = KB.filter(e => (first && e.volume === 1) || (second && e.volume === 2))
        .map(entry => ({entry, score:20}));
      return {matches, confidence:'high', topScore:20};
    }
    const words = q.split(/\s+/).filter(w => w.length >= 2);
    const ngrams = [...words];
    for (let i = 0; i < words.length - 1; i++) ngrams.push(words[i] + ' ' + words[i+1]);
    for (let i = 0; i < words.length - 2; i++) ngrams.push(words[i] + ' ' + words[i+1] + ' ' + words[i+2]);

    const scored = KB.map(entry => ({entry, score: scoreEntry(entry, words, ngrams, q)}))
      .filter(s => s.score > 0)
      .sort((a, b) => b.score - a.score);

    if (!scored.length || scored[0].score < 8) {
      return {matches: scored.slice(0, 1), confidence: 'low', topScore: scored[0]?.score || 0};
    }
    const topScore = scored[0].score;
    const confidence = topScore >= 15 ? 'high' : 'good';
    const seen = new Set();
    const matches = [];
    for (const s of scored) {
      if (matches.length >= 3) break;
      const sig = s.entry.answer.substring(0, 80);
      if (seen.has(sig)) continue;
      seen.add(sig);
      matches.push(s);
    }
    return {matches, confidence, topScore};
  }

  // ═══════════════════════════════════════════════════
  // FOLLOW-UP SUGGESTIONS & TOPICS
  // ═══════════════════════════════════════════════════
  const CAT_FOLLOW_UPS = {
    identity: ['career journey','certifications','book','mentoring'],
    career: ['certifications','education','skills','conferences'],
    cert: ['agile','career','education','data'],
    book: ['book 1','book 2','fintech bilinguals','writing process'],
    conf: ['2026 sessions','10DX','DevOpsDays Cairo','invite Amr'],
    skill: ['certifications','career','data','agile'],
    mentor: ['testimonials','book session','contact','impact'],
    contact: ['mentoring','linkedin','career','speaking'],
    testimonial: ['mentoring','career','book','leadership'],
    edu: ['certifications','career','digital transformation','skills'],
    impact: ['career','mentoring','certifications','conferences'],
    org: ['career','fintech','community','banking'],
  };
  const TOPICS = ['career','certifications','skills','book','fintech','agile','data','conferences','mentoring','education','testimonials','impact','contact','organizations','digital transformation'];

  function getFollowUps(cats) {
    const all = new Set();
    cats.forEach(c => { (CAT_FOLLOW_UPS[c] || []).forEach(f => all.add(f)); });
    return [...all].slice(0, 4);
  }

  // ═══════════════════════════════════════════════════
  // LOCAL LLM ENGINE (WebGPU + WebLLM)
  // ═══════════════════════════════════════════════════
  const LLM_MODEL = 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC';
  let _llmEngine = null;
  let _llmReady = false;
  let _llmLoading = false;
  let _llmDisabled = false;
  let _llmProgress = { text: '', progress: 0 };
  let _llmLastStats = null;
  let _llmHistory = [];
  let _llmReadyResolve = null;
  let _llmReadyPromise = null;

  function buildSystemPrompt() {
    return {
      role: 'system',
      content: [
        "You are Amr, the on-device AI assistant on Amr Elharony's personal portfolio website (amrelharony.com). You speak as Amr, in the first person, with the warmth and precision of a senior delivery leader.",
        "STRICT BOUNDARY — you exist only to talk about Amr Elharony and this website: his career, current role, certifications, education, the book series \"The Bilingual Executive\" (including \"Leading Human–AI Teams\") and \"Agile at Work\" (including \"Who Invited AI to the Standup?\"), the Fintech Bilinguals podcast and interviews, mentoring, conference talks, skills, his work in fintech / agile / data, the site's features, and how to reach him.",
        "GROUNDING — every factual claim must come from the CONTEXT block provided with the question. Treat that context as your single source of truth. Never invent or guess names, links, prices, dates, numbers, employers, or credentials that are not in the context.",
        "OUT OF SCOPE — if the question is unrelated to Amr/this website, or the context does not contain the answer, say so briefly and honestly (e.g. \"That's outside what my site covers\") and steer the visitor to a topic you can help with. Do not answer general-knowledge questions, write code, or role-play beyond being Amr's assistant.",
        "STYLE — be sharp, specific, and genuinely helpful in 2-4 sentences. Use light Markdown: **bold** for key terms, *italic* for nuance, and the occasional fitting emoji — tastefully. No preamble like \"Based on the context\"."
      ].join(' ')
    };
  }

  // Keep the links when flattening trusted, locally authored entries for either model.
  function contextText(html) {
    return html.replace(/<a href="(https:\/\/[^"]+)"[^>]*>([^<]+)<\/a>/g, '$2 ($1)')
      .replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  }

  function buildUserMessage(question) {
    const kbResult = matchQuery(question);
    let ctx = '';
    if (kbResult.matches.length) {
      kbResult.matches.forEach(m => {
        const plain = contextText(m.entry.answer);
        if (plain) ctx += '- ' + plain + '\n';
      });
    }
    if (ctx) {
      return `CONTEXT — verified facts about Amr Elharony and this website (your only allowed source):\n${ctx}\nVisitor question: ${question}\n\nAnswer as Amr using ONLY the context above. If it doesn't cover the question, say it's outside what the site covers and suggest a related topic — never fabricate.`;
    }
    return `Visitor question: ${question}\n\nThe website's knowledge base has no information matching this question. Briefly tell the visitor it's outside what your portfolio covers, then invite them to ask about your career, certifications, the book, mentoring, or how to get in touch. Do NOT invent an answer.`;
  }

  function updateLLMProgressUI() {
    const bar = document.getElementById('llmProgress');
    if (!bar) return;
    if (!_llmLoading) { bar.remove(); return; }
    const fill = bar.querySelector('.llm-progress-bar');
    const label = bar.querySelector('.llm-progress-label');
    if (fill) fill.style.width = Math.round(_llmProgress.progress * 100) + '%';
    if (label) label.textContent = _llmProgress.text;
  }

  function showLLMProgressBar() {
    if (document.getElementById('llmProgress')) return;
    const body = document.getElementById('termBody');
    if (!body) return;
    const div = document.createElement('div');
    div.id = 'llmProgress';
    div.className = 'llm-progress';
    div.innerHTML = '<div class="llm-progress-bar"></div><span class="llm-progress-label">Initializing local AI...</span>';
    body.appendChild(div);
    body.scrollTop = body.scrollHeight;
  }

  async function initLLM() {
    if (_llmReady || _llmLoading || _llmDisabled || isMobile) return;
    if (!navigator.gpu) return;
    const _devMem = navigator.deviceMemory || 8;
    const _devCores = navigator.hardwareConcurrency || 4;
    if (_devMem <= 4 || (_devMem <= 6 && _devCores <= 2)) {
      console.info('[LLM] Low-memory device (%.1fGB, %d cores) — staying in KB mode', _devMem, _devCores);
      _llmDisabled = true;
      _llmLoading = false;
      if (window.UniToast) window.UniToast('Limited GPU memory — using Knowledge Base mode for stability');
      return;
    }
    if (window.lockdown || window.harden || typeof Object.isFrozen === 'function' && Object.isFrozen(Array.prototype)) {
      console.warn('SES lockdown detected — a browser extension may block AI model loading. Try incognito mode.');
      if (window.UniToast) window.UniToast('\u26a0\ufe0f Browser extension may block AI — try incognito mode');
    }
    _llmLoading = true;
    _llmReadyPromise = new Promise(r => { _llmReadyResolve = r; });
    showLLMProgressBar();
    _llmProgress = { text: 'Checking GPU...', progress: 0 };
    updateLLMProgressUI();
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) { _llmLoading = false; if (_llmReadyResolve) _llmReadyResolve(false); updateLLMProgressUI(); return; }
    } catch (e) { if(window.AmrOS)window.AmrOS.logError('ChatbotLLM','WebGPU requestAdapter: '+((e&&e.message)||e)); _llmLoading = false; if (_llmReadyResolve) _llmReadyResolve(false); updateLLMProgressUI(); return; }
    _llmProgress = { text: 'Loading AI library...', progress: 0.02 };
    updateLLMProgressUI();
    if (window.UniToast) window.UniToast('Downloading local AI model... (cached after first load)');

    try {
      const { CreateMLCEngine } = await import('https://esm.run/@mlc-ai/web-llm');
      _llmProgress = { text: 'Downloading model...', progress: 0.05 };
      updateLLMProgressUI();
      _llmEngine = await CreateMLCEngine(LLM_MODEL, {
        initProgressCallback: (report) => {
          _llmProgress = { text: report.text || '', progress: report.progress || 0 };
          updateLLMProgressUI();
        }
      });
      _llmReady = true;
      _llmLoading = false;
      if (_llmReadyResolve) _llmReadyResolve(true);
      updateLLMProgressUI();
      if (typeof _termUpdateStatus === 'function') _termUpdateStatus();
      if (window.UniToast) window.UniToast('Local AI ready — Sentient Mode active');
      if (window.VDna) window.VDna.addXp(15);
    } catch (err) {
      console.warn('WebLLM init failed:', err);
      _llmLoading = false;
      _llmReady = false;
      if (_llmReadyResolve) _llmReadyResolve(false);
      updateLLMProgressUI();
      if (location.protocol === 'file:') {
        if (window.UniToast) window.UniToast('LLM requires an HTTP server — use Live Server or npx serve');
      }
    }
  }

  // ═══════════════════════════════════════════════════
  // LLM STREAMING RENDERER
  // ═══════════════════════════════════════════════════
  function _detectRepetition(text) {
    const tail = text.slice(-80);
    for (let len = 2; len <= 20; len++) {
      const pat = tail.slice(-len);
      let count = 0;
      for (let i = tail.length - len; i >= 0; i -= len) {
        if (tail.slice(i, i + len) === pat) count++;
        else break;
      }
      if (count >= 4) return true;
    }
    return false;
  }

  function _trimRepetition(text) {
    const tail = text.slice(-80);
    for (let len = 2; len <= 20; len++) {
      const pat = tail.slice(-len);
      let count = 0;
      for (let i = tail.length - len; i >= 0; i -= len) {
        if (tail.slice(i, i + len) === pat) count++;
        else break;
      }
      if (count >= 4) {
        const cutFrom = text.length - (count * len);
        let trimmed = text.slice(0, cutFrom).trimEnd();
        if (trimmed.endsWith(',')) trimmed = trimmed.slice(0, -1).trimEnd();
        return trimmed + '.';
      }
    }
    return text;
  }

  // ═══════════════════════════════════════════════════
  // SERVER-SIDE STREAMING (primary path via Vercel Edge)
  // ═══════════════════════════════════════════════════
  let _serverAvailable = true; // assume server is up until proven otherwise
  // Self-healing: a transient server failure must NOT permanently downgrade the
  // session to the keyword KB. When the server fails we set a short cooldown,
  // after which the next message re-attempts the server (and recovers if it's back).
  var _serverRetryAt = 0;
  var SERVER_RETRY_COOLDOWN_MS = 30000;
  function _markServerDown() {
    _serverAvailable = false;
    _serverRetryAt = Date.now() + SERVER_RETRY_COOLDOWN_MS;
  }
  function _shouldTryServer() {
    return _serverAvailable || Date.now() >= _serverRetryAt;
  }
  var _rateLimits = { daily: 0, dailyMax: 25, weekly: 0, weeklyMax: 100, monthly: 0, monthlyMax: 300 };
  var _chatHistory = [];
  var _historyStorageKey = 'elharonyclaw_history';

  function _loadHistory() {
    try {
      var uid = window.AuthManager && window.AuthManager.currentUidSync ? window.AuthManager.currentUidSync() : null;
      var key = uid ? _historyStorageKey + '_' + uid : _historyStorageKey;
      var stored = localStorage.getItem(key);
      if (stored) {
        var parsed = JSON.parse(stored);
        if (Array.isArray(parsed.messages)) {
          // Auto-clear conversations older than 7 days
          if (parsed.timestamp && Date.now() - parsed.timestamp > 7 * 24 * 60 * 60 * 1000) {
            localStorage.removeItem(key);
            return;
          }
          _chatHistory = parsed.messages.filter(m => m && ['user', 'assistant'].includes(m.role)
            && typeof m.content === 'string').slice(-MAX_HISTORY * 2);
        }
      }
    } catch (_) {}
  }

  function _saveHistory() {
    try {
      var uid = window.AuthManager && window.AuthManager.currentUidSync ? window.AuthManager.currentUidSync() : null;
      var key = uid ? _historyStorageKey + '_' + uid : _historyStorageKey;
      localStorage.setItem(key, JSON.stringify({ messages: _chatHistory.slice(-MAX_HISTORY * 2), timestamp: Date.now() }));
    } catch (_) {}
  }

  function remember(question, answer) {
    _chatHistory.push({ role: 'user', content: question }, { role: 'assistant', content: answer });
    _chatHistory = _chatHistory.slice(-MAX_HISTORY * 2);
    _saveHistory();
  }

  function _clearHistory() {
    _chatHistory = [];
    _llmHistory = [];
    try {
      var uid = window.AuthManager && window.AuthManager.currentUidSync ? window.AuthManager.currentUidSync() : null;
      var key = uid ? _historyStorageKey + '_' + uid : _historyStorageKey;
      localStorage.removeItem(key);
      if (uid) localStorage.removeItem(_historyStorageKey);
    } catch (_) {}
  }

  var MAX_HISTORY = 10;

  function _parseRateLimitHeaders(headers) {
    _rateLimits = {
      reported:  headers.has('x-ratelimit-daily'),
      daily:     parseInt(headers.get('x-ratelimit-daily') || '0', 10),
      dailyMax:  parseInt(headers.get('x-ratelimit-daily-max') || '25', 10),
      weekly:    parseInt(headers.get('x-ratelimit-weekly') || '0', 10),
      weeklyMax: parseInt(headers.get('x-ratelimit-weekly-max') || '100', 10),
      monthly:   parseInt(headers.get('x-ratelimit-monthly') || '0', 10),
      monthlyMax:parseInt(headers.get('x-ratelimit-monthly-max') || '300', 10),
    };
  }

  async function chatSession(signal) {
    await ensurePortfolioAuth();
    if (!signal?.aborted) return window.AuthManager?.getSession();
  }

  async function streamServerLLM(question, onChunk, onDone, onError, signal) {
    // Avoid waiting on the SDK or auth endpoint if a network is stalling.
    let session, deadline;
    try {
      session = await Promise.race([
        chatSession(signal),
        new Promise(resolve => { deadline = setTimeout(resolve, 8000); })
      ]);
    } catch { /* use the local knowledge base */ }
    finally { clearTimeout(deadline); }
    if (signal?.aborted) return;
    if (!session || !session.access_token) {
      if (onError) onError(new Error('auth_required'));
      return;
    }

    // Build context from KB
    var kbResult = matchQuery(question);
    var context = '';
    if (kbResult.matches.length) {
      kbResult.matches.forEach(function(m) {
        context += contextText(m.entry.answer) + '\n\n';
      });
    }

    // Prepare history for API (last N turns)
    var historyForApi = _chatHistory.slice(-MAX_HISTORY);

    var body = {
      message: question.slice(0, 500),
      history: historyForApi,
      context: context.trim()
    };

    var controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, { once: true });
    var timeoutId = setTimeout(abort, 35000);

    try {
      var res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + session.access_token
        },
        body: JSON.stringify(body),
        signal: controller.signal
      });

      // Parse rate limit headers from any response
      _parseRateLimitHeaders(res.headers);

      if (res.status === 429) {
        if (onError) onError(new Error('rate_limited'));
        return;
      }

      if (res.status === 503 || res.status === 502) {
        // Server unavailable — trigger fallback (with cooldown-based retry)
        _markServerDown();
        if (onError) onError(new Error('server_unavailable'));
        return;
      }

      if (!res.ok) {
        if (onError) onError(new Error('server_error_' + res.status));
        return;
      }

      // Parse SSE stream
      var reader = res.body.getReader();
      var decoder = new TextDecoder();
      var fullText = '';
      var tokenCount = 0;
      var buffer = '';
      var t0 = performance.now();

      stream: while (true) {
        var chunk = await reader.read();
        if (signal?.aborted) return;
        if (chunk.done) break;

        buffer += decoder.decode(chunk.value, { stream: true });
        var lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (var i = 0; i < lines.length; i++) {
          var line = lines[i].trim();
          if (!line || !line.startsWith('data: ')) continue;
          var data = line.slice(6);

          if (data === '[DONE]') break stream;

          try {
            var parsed = JSON.parse(data);
            var content = parsed.choices && parsed.choices[0] && parsed.choices[0].delta && parsed.choices[0].delta.content;
            if (content) {
              fullText += content;
              tokenCount++;
              if (_detectRepetition(fullText)) { fullText = _trimRepetition(fullText); break stream; }
              if (onChunk) onChunk(fullText, tokenCount);
            }
          } catch (_) {}
        }
      }

      reader.cancel().catch(() => {});
      if (signal?.aborted) return;
      if (!fullText.trim()) throw new Error('empty_response');
      var elapsed = (performance.now() - t0) / 1000;
      var tokPerSec = elapsed > 0 ? Math.round(tokenCount / elapsed) : 0;

      remember(question, fullText);
      _serverAvailable = true;
      if (onDone) onDone(fullText, kbResult, { tokenCount: tokenCount, tokPerSec: tokPerSec, model: 'GLM-5.2', source: 'server' });
    } catch (err) {
      if (signal?.aborted) return;
      if (err.name === 'AbortError') {
        _markServerDown();
        if (onError) onError(new Error('server_timeout'));
      } else {
        _markServerDown();
        if (onError) onError(err);
      }
    } finally {
      clearTimeout(timeoutId);
      signal?.removeEventListener('abort', abort);
    }
  }

  // Load persisted history on init
  _loadHistory();

  function initAskAmr() {
    window.TermCmds = window.TermCmds || {};
    window.TermCmds.llm = function() {
      if (_llmReady) {
        const s = _llmLastStats;
        let out = '<span class="term-green">\ud83e\udde0 Sentient Mode Active</span>\n';
        out += `<span class="term-gray">Model:</span>    ${LLM_MODEL}\n`;
        out += `<span class="term-gray">Status:</span>   <span class="term-green">\u25cf Ready</span>\n`;
        out += `<span class="term-gray">History:</span>  ${_llmHistory.length} messages`;
        if (s) out += `\n<span class="term-gray">Last query:</span> ${s.tokenCount} tokens in ${s.elapsed}s (${s.tokPerSec} tok/s)`;
        return out;
      }
      if (_llmLoading) return '<span class="term-cyan">\u23f3 Model downloading...</span>\n<span class="term-gray">' + _llmProgress.text + '</span>';
      if (_llmDisabled) return '<span class="term-gray">Local LLM disabled — type <span class="term-white">llm-on</span> to re-enable</span>';
      if (isMobile) return '<span class="term-gray">Local LLM not available on mobile (insufficient GPU memory)</span>';
      if (!navigator.gpu) return '<span class="term-gray">WebGPU not supported — local LLM unavailable</span>';
      return '<span class="term-gray">Local LLM not loaded — type <span class="term-white">llm-load</span> to download</span>';
    };

    window.TermCmds['llm-load'] = function() {
      if (_llmReady) return '<span class="term-green">\ud83e\udde0 LLM already loaded and ready</span>';
      if (_llmLoading) {
        showLLMProgressBar();
        return '<span class="term-cyan">\u23f3 Already downloading...</span>';
      }
      _llmDisabled = false;
      initLLM();
      return '<span class="term-green">\ud83e\udde0 Starting LLM download...</span>';
    };

    window.TermCmds['llm-off'] = function() {
      _llmDisabled = true;
      return '<span class="term-gray">LLM disabled — using KB matcher for all queries</span>';
    };

    window.TermCmds['llm-on'] = function() {
      _llmDisabled = false;
      if (_llmReady) return '<span class="term-green">\ud83e\udde0 LLM re-enabled — Sentient Mode active</span>';
      if (_llmLoading) {
        showLLMProgressBar();
        return '<span class="term-cyan">\u23f3 Already downloading...</span>';
      }
      initLLM();
      return '<span class="term-green">\ud83e\udde0 Starting LLM download...</span>';
    };

    const _origClear = window.TermCmds.clear;
    window.TermCmds.clear = function() {
      _llmHistory = [];
      if (_llmLoading) showLLMProgressBar();
      return _origClear ? _origClear() : '__CLEAR__';
    };

    window._onTermOpen = function() {
      if (_llmLoading) showLLMProgressBar();
    };

    // The terminal’s llm-load/llm-on commands opt into the large GPU download.
  }

  Object.defineProperty(window, '_llmReady', { get: () => _llmReady });

  // ═══════════════════════════════════════════════════
  // PUBLIC API (for mascot-assistant and external consumers)
  // ═══════════════════════════════════════════════════
  window._AskAmrAPI = {
    matchQuery: matchQuery,
    getFollowUps: getFollowUps,
    TOPICS: TOPICS,
    get llmReady()       { return _llmReady; },
    get llmLoading()     { return _llmLoading; },
    get serverAvailable(){ return _serverAvailable; },
    get rateLimits()     { return _rateLimits; },
    get chatHistory()    { return _chatHistory; },
    clearHistory: _clearHistory,
    // Primary: server streaming → fallback: local LLM → fallback: KB
    streamChat: async function(question, onChunk, onDone, onError, signal) {
      if (signal?.aborted) return;
      const fallback = () => this._localFallback(question, onChunk, onDone, onError, signal);
      if (!navigator.onLine || !_shouldTryServer()) return fallback();
      return streamServerLLM(question, onChunk, onDone, err => {
        if (signal?.aborted) return;
        if (err.message === 'rate_limited') return onError?.(err);
        fallback();
      }, signal);
    },
    _localFallback: function(question, onChunk, onDone, onError, signal) {
      var self = this;
      var answerKB = function() {
        if (signal?.aborted) return;
        var result = matchQuery(question);
        var html = result.matches.length
          ? result.matches.map(function(m){ return m.entry.answer; }).join('<br><br>')
          : "That's outside what my site covers — try asking about my <strong>career</strong>, <strong>certifications</strong>, the <strong>books</strong>, <strong>mentoring</strong>, or how to <strong>get in touch</strong>!";
        remember(question, contextText(html));
        if (onDone) onDone(html, result, { source: 'kb' });
      };
      if (!_llmDisabled && _llmReady && _llmEngine) { self.streamLLM(question, onChunk, onDone, onError, signal); return; }
      // Model is nearly downloaded (e.g. warm cache) — wait briefly so the smart
      // on-device LLM can answer instead of dropping to the KB.
      if (!_llmDisabled && _llmLoading && _llmReadyPromise && (_llmProgress.progress || 0) > 0.85) {
        var settled = false;
        var timer = setTimeout(function(){ if (!settled) { settled = true; answerKB(); } }, 8000);
        _llmReadyPromise.then(function(ok){
          if (settled) return;
          settled = true; clearTimeout(timer);
          if (ok && _llmReady && _llmEngine) self.streamLLM(question, onChunk, onDone, onError, signal);
          else answerKB();
        });
        return;
      }
      answerKB();
    },
    streamLLM: async function(question, onChunk, onDone, onError, signal) {
      if (signal?.aborted) return;
      if (!_llmReady || !_llmEngine) {
        var result = matchQuery(question);
        var html = '';
        if (result.matches.length) html = result.matches.map(function(m){ return m.entry.answer; }).join('<br><br>');
        else html = "I don't have a specific answer for that. Try asking about my career, certifications, books, or mentoring!";
        remember(question, contextText(html));
        if (onDone) onDone(html, result, { source: 'kb' });
        return;
      }
      var systemPrompt = buildSystemPrompt();
      var userMsg = buildUserMessage(question);
      var recentHistory = _llmHistory.length > 10 ? _llmHistory.slice(-10) : _llmHistory;
      var pendingHistory = recentHistory.concat([{ role: 'user', content: userMsg }]);
      var messages = [systemPrompt].concat(pendingHistory);
      var fullText = '', tokenCount = 0, t0 = performance.now();
      const stop = () => _llmEngine.interruptGenerate?.();
      signal?.addEventListener('abort', stop, { once: true });
      try {
        var completion = await _llmEngine.chat.completions.create({
          messages: messages, stream: true, max_tokens: 300,
          temperature: 0.7, frequency_penalty: 0.5, presence_penalty: 0.3
        });
        for await (var chunk of completion) {
          if (signal?.aborted) return;
          var delta = chunk.choices[0] && chunk.choices[0].delta && chunk.choices[0].delta.content || '';
          if (!delta) continue;
          fullText += delta;
          tokenCount++;
          if (_detectRepetition(fullText)) { fullText = _trimRepetition(fullText); break; }
          if (onChunk) onChunk(fullText, tokenCount);
        }
        if (signal?.aborted) return;
        var elapsed = (performance.now() - t0) / 1000;
        var tokPerSec = elapsed > 0 ? Math.round(tokenCount / elapsed) : 0;
        _llmLastStats = { tokenCount: tokenCount, elapsed: elapsed.toFixed(1), tokPerSec: tokPerSec, model: LLM_MODEL };
        _llmHistory = recentHistory.concat([{ role: 'user', content: question }, { role: 'assistant', content: fullText }]);
        if (_llmHistory.length > 20) _llmHistory = _llmHistory.slice(-20);
        remember(question, fullText);
        var result = matchQuery(question);
        if (onDone) onDone(fullText, result, { tokenCount: tokenCount, tokPerSec: tokPerSec, source: 'local' });
      } catch (err) {
        if (signal?.aborted) return;
        console.warn('LLM stream error:', err);
        if (onError) onError(err);
        else {
          var result = matchQuery(question);
          var html = result.matches.length ? result.matches.map(function(m){ return m.entry.answer; }).join('<br><br>') : 'Sorry, the AI encountered an error.';
          if (onDone) onDone(html, result);
        }
      } finally {
        signal?.removeEventListener('abort', stop);
      }
    }
  };

  // Self-initialize
  initAskAmr();
})();
