// chatbot-llm.js — "Ask ElharonyClaw" terminal chatbot, KB, LLM engine, streaming
// Requires: ai3d-core.js (window._AI3D)
(function() {
  'use strict';
  var A = window._AI3D;

  // ── Chat CSS ──
  var css = document.createElement('style');
  css.id = 'chatbot-llm-css';
  css.textContent = `
.term-chat-msg {
  margin: 6px 0; padding: 8px 12px; border-radius: 10px;
  font-size: 11px; line-height: 1.6; animation: termFadeIn .3s ease;
}
@keyframes termFadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
.term-chat-q {
  background: rgba(0,225,255,.05); backdrop-filter: blur(8px);
  border-left: 2px solid rgba(0,225,255,.4); color: #c9d1d9;
}
.term-chat-a {
  background: rgba(255,255,255,.02); backdrop-filter: blur(8px);
  border-left: 2px solid rgba(255,255,255,.06); color: #8b949e;
}
.term-chat-a strong { color: #e2e8f0; }
.term-chat-a .highlight { color: #00e1ff; text-shadow: 0 0 8px rgba(0,225,255,.2); }
.term-chat-typing { display: inline-flex; gap: 3px; padding: 4px 0; }
.term-chat-typing span {
  width: 4px; height: 4px; border-radius: 50%; background: #00e1ff;
  box-shadow: 0 0 6px rgba(0,225,255,.4); animation: typeDot 1.2s ease-in-out infinite;
}
.term-chat-typing span:nth-child(2) { animation-delay: .2s; }
.term-chat-typing span:nth-child(3) { animation-delay: .4s; }
@keyframes typeDot { 0%,100% { opacity: .2; } 50% { opacity: 1; } }
.term-chat-topics { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
.term-chat-topic {
  font-family: 'JetBrains Mono', monospace; font-size: 8px; padding: 3px 10px;
  border-radius: 100px; border: 1px solid rgba(0,225,255,.12);
  background: rgba(0,225,255,.03); backdrop-filter: blur(6px);
  color: #00e1ff; cursor: pointer; transition: all .2s;
  -webkit-tap-highlight-color: transparent; text-shadow: 0 0 6px rgba(0,225,255,.15);
}
.term-chat-topic:hover { background: rgba(0,225,255,.1); border-color: rgba(0,225,255,.3); }
.term-chat-cursor {
  display: inline-block; width: 2px; height: 13px; background: #00e1ff;
  box-shadow: 0 0 8px rgba(0,225,255,.5); animation: termCursorBlink .8s step-end infinite;
  vertical-align: text-bottom; margin-left: 2px;
}
@keyframes termCursorBlink { 50% { opacity: 0; } }
.term-chat-confidence {
  display: inline-block; font-family: 'JetBrains Mono', monospace; font-size: 7px;
  letter-spacing: 1px; text-transform: uppercase; padding: 2px 6px;
  border-radius: 4px; margin-bottom: 6px; backdrop-filter: blur(4px);
}
.term-chat-confidence.high { background: rgba(34,197,94,.1); color: #22c55e; border: 1px solid rgba(34,197,94,.15); text-shadow: 0 0 6px rgba(34,197,94,.2); }
.term-chat-confidence.good { background: rgba(0,225,255,.06); color: #00e1ff; border: 1px solid rgba(0,225,255,.1); text-shadow: 0 0 6px rgba(0,225,255,.2); }
.term-chat-followups { margin-top: 8px; padding-top: 6px; border-top: 1px solid rgba(255,255,255,.03); }
.term-chat-followup-label { font-family: 'JetBrains Mono', monospace; font-size: 7px; letter-spacing: 1.5px; text-transform: uppercase; color: #4a5568; margin-bottom: 4px; }
.term-chat-a .term-chat-topics { margin-top: 8px; }
.term-chat-badge {
  display: inline-block; font-family: 'JetBrains Mono', monospace; font-size: 7px;
  letter-spacing: 1px; text-transform: uppercase; padding: 2px 8px;
  border-radius: 4px; margin-bottom: 6px; margin-right: 4px; vertical-align: middle;
  backdrop-filter: blur(4px);
}
.term-chat-badge.ai { background: rgba(34,197,94,.1); color: #22c55e; border: 1px solid rgba(34,197,94,.15); text-shadow: 0 0 6px rgba(34,197,94,.2); }
.term-chat-badge.kb { background: rgba(139,148,158,.06); color: #8b949e; border: 1px solid rgba(139,148,158,.1); }
.term-chat-badge.loading { background: rgba(0,225,255,.06); color: #00e1ff; border: 1px solid rgba(0,225,255,.1); animation: llmPulse 1.5s ease-in-out infinite; }
@keyframes llmPulse { 0%, 100% { opacity: 1; } 50% { opacity: .5; } }
.llm-progress { position: sticky; bottom: 0; z-index: 5; height: 22px; background: rgba(0,225,255,.04); border: 1px solid rgba(0,225,255,.1); border-radius: 6px; margin-top: 8px; overflow: hidden; font-family: 'JetBrains Mono', monospace; backdrop-filter: blur(12px); }
.llm-progress-bar { position: absolute; left: 0; top: 0; height: 100%; background: linear-gradient(90deg, rgba(0,225,255,.15), rgba(99,102,241,.2)); border-radius: 6px; transition: width .3s; }
.llm-progress-label { position: relative; z-index: 1; display: flex; align-items: center; justify-content: center; height: 100%; font-size: 8px; letter-spacing: .5px; color: rgba(255,255,255,.6); padding: 0 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.light-mode .llm-progress { background: rgba(0,102,255,.06); border-color: rgba(0,102,255,.15); }
.light-mode .llm-progress-bar { background: linear-gradient(90deg, rgba(0,102,255,.18), rgba(99,102,241,.22)); }
.light-mode .llm-progress-label { color: rgba(30,40,60,.7); }
.light-mode .term-chat-q { background: rgba(0,102,255,.05); border-left-color: rgba(0,102,255,.35); color: #1f2937; }
.light-mode .term-chat-a { background: rgba(0,0,0,.02); border-left-color: rgba(0,0,0,.08); color: #374151; }
.light-mode .term-chat-a strong { color: #111827; }
.light-mode .term-chat-a .highlight { color: #0066ff; text-shadow: none; }
.light-mode .term-chat-typing span { background: #0066ff; box-shadow: 0 0 4px rgba(0,102,255,.3); }
.light-mode .term-chat-topic { border-color: rgba(0,102,255,.15); background: rgba(0,102,255,.04); color: #0066ff; text-shadow: none; }
.light-mode .term-chat-topic:hover { background: rgba(0,102,255,.1); border-color: rgba(0,102,255,.3); }
.light-mode .term-chat-cursor { background: #0066ff; box-shadow: 0 0 6px rgba(0,102,255,.4); }
.light-mode .term-chat-confidence.good { background: rgba(0,102,255,.06); color: #0066ff; border-color: rgba(0,102,255,.12); text-shadow: none; }
.light-mode .term-chat-followups { border-top-color: rgba(0,0,0,.06); }
.light-mode .term-chat-followup-label { color: #6b7280; }
.light-mode .term-chat-badge.loading { background: rgba(0,102,255,.06); color: #0066ff; border-color: rgba(0,102,255,.12); }
`;
  document.head.appendChild(css);

  // ═══════════════════════════════════════════════════
  // KNOWLEDGE BASE (120+ entries)
  // ═══════════════════════════════════════════════════
  const KB = [
    // ── IDENTITY / BIO ──
    {keys:['who','about','introduction','intro','yourself','amr','background','bio'],cat:'identity',answer:`I'm <strong>Amr Elharony</strong> — a Delivery Lead and Scrum Master at <strong>Banque Misr's Data & Analytics Division</strong> in Cairo, Egypt. I have <strong>12+ years</strong> in banking & fintech, a <strong>Doctorate in Digital Transformation</strong>, and I'm the author of <span class="highlight">"The Bilingual Executive"</span>.`},
    {keys:['role','current','position','job','title','doing'],cat:'career',answer:`I currently serve as <strong>Delivery Lead & Scrum Master</strong> at <strong>Banque Misr's Data & Analytics Division</strong>, leading agile delivery of data products across one of Egypt's oldest and largest banks.`},
    {keys:['location','based','live','city','country','where'],cat:'contact',answer:`I'm based in <strong>Cairo, Egypt</strong>, working at the heart of the MENA fintech ecosystem. I mentor globally through ADPList and speak at conferences across Africa and the Middle East.`},
    {keys:['tagline','motto','philosophy','believe','mission','vision'],cat:'identity',answer:`My philosophy: <strong>"Bridge the gap between business and technology."</strong> The most impactful leaders are those who can speak both languages — strategy and engineering — fluently.`},
    {keys:['summary','overview','everything','tell me','pitch','elevator'],cat:'identity',answer:`<strong>Amr Elharony</strong>: 12+ year banking & fintech professional, PSM II & SAFe 6 Agilist, Doctorate in Digital Transformation, author of "The Bilingual Executive", Top ADPList Mentor with 2,400+ minutes, speaker at 9+ international stages. Currently leading data delivery at Banque Misr.`},
    // ── CAREER TIMELINE ──
    {keys:['career','journey','path','timeline','history','experience','professional'],cat:'career',answer:`My career spans <strong>12+ years</strong>: IT Officer in the Egyptian Armed Forces, banking roles at leading institutions, PMP, MBA, and a <strong>Doctorate in Digital Transformation</strong>. Today I lead data delivery at <strong>Banque Misr</strong> and author books on bilingual leadership.`},
    {keys:['military','army','armed forces','national service','2014'],cat:'career',answer:`I served as an <strong>IT Officer in the Egyptian Armed Forces</strong>, building discipline, leadership under pressure, and systems thinking — foundational skills I carry into every role.`},
    {keys:['early career','first job','start','began','beginning'],cat:'career',answer:`I started in <strong>IT operations within banking</strong>, quickly realizing that the intersection of technology and business strategy was where I could create the most impact. That insight shaped my entire career.`},
    {keys:['banque misr','bank misr','current company','employer'],cat:'org',answer:`<strong>Banque Misr</strong> is one of Egypt's oldest and largest state-owned banks (est. 1920). I work in its <strong>Data & Analytics Division</strong>, leading agile delivery of data products serving millions of customers.`},
    {keys:['data division','data analytics','data team','data products'],cat:'career',answer:`In Banque Misr's <strong>Data & Analytics Division</strong>, I lead agile delivery of dashboards, ML pipelines, and analytics platforms that drive strategic decisions across the bank.`},
    {keys:['scrum master','sm','scrum role','facilitate'],cat:'career',answer:`As a <strong>PSM II certified Scrum Master</strong>, I facilitate sprint ceremonies, remove impediments, and coach cross-functional teams toward continuous improvement across multiple banking teams.`},
    {keys:['delivery lead','lead','leadership','manage','manager'],cat:'career',answer:`As <strong>Delivery Lead</strong>, I'm accountable for end-to-end delivery of data products — from backlog refinement to production deployment, aligning technical execution with business outcomes.`},
    {keys:['author','writer','writing career','thought leader','published'],cat:'book',answer:`I authored <span class="highlight">"The Bilingual Executive"</span>, a book on bridging business and technology leadership — a natural extension of my belief that the best leaders speak both languages fluently.`},
    {keys:['speaker','speaking','public speaking','keynote','stage','talk'],cat:'conf',answer:`I've spoken on <strong>9+ international stages</strong> including Seamless North Africa, Africa FinTech Forum, DevOpsDays Cairo, and Techne Summit — covering fintech, agile leadership, and digital transformation.`},
    {keys:['milestone','achievement','accomplishment','proud'],cat:'career',answer:`Key milestones: <strong>12+ years</strong> in banking, <strong>20+ certifications</strong>, a <strong>Doctorate</strong>, a published book, <strong>2,400+ mentoring minutes</strong>, and speaking at <strong>9+ stages</strong>.`},
    {keys:['transition','pivot','change','shift','move','moved'],cat:'career',answer:`My career pivots: <strong>Military → Banking IT → Project Management → Agile/Scrum → Data & Analytics → Thought Leadership</strong>. Each transition was intentional, building on the previous foundation.`},
    {keys:['2020','covid','pandemic','remote','work from home'],cat:'career',answer:`During COVID-19, I helped lead the <strong>remote work transition</strong> for banking teams — proving that even traditionally in-office financial institutions could maintain velocity with the right agile practices.`},
    {keys:['2022','book launch','recent year'],cat:'career',answer:`2022 was a landmark year: I launched <span class="highlight">"The Bilingual Executive"</span>, expanded conference speaking internationally, and deepened my impact as a Top ADPList mentor.`},
    {keys:['2023','2024','2025','latest','recent work','now'],cat:'career',answer:`Recently I've been <strong>scaling data delivery at Banque Misr</strong>, earning advanced certifications (SAFe 6, PSM II), and growing the Fintech Bilinguals community while mentoring globally and speaking at major events.`},
    {keys:['future','plan','next','goal','aspiration','dream'],cat:'career',answer:`Focus areas ahead: <strong>scaling agile data delivery</strong> in banking, expanding writing and speaking impact, growing the Fintech Bilinguals community, and contributing to Egypt's fintech ecosystem.`},
    // ── CERTIFICATIONS ──
    {keys:['certifications','certified','certs','credentials','badges','qualifications'],cat:'cert',answer:`I hold <strong>20+ professional certifications</strong> including PMP, SAFe 6 Agilist, PSM II, PSPO II, PMI-ACP, PSK I, ICAgile ATF, CDMP, CEDF, DataCamp, Jira, and more — spanning project management, agile, data, and fintech.`},
    {keys:['pmp','project management professional','pmi'],cat:'cert',answer:`My <strong>PMP (Project Management Professional)</strong> from PMI validates expertise in predictive, agile, and hybrid project management. It was a foundational credential that shaped my delivery mindset.`},
    {keys:['safe','scaled agile','safe 6','safe agilist','sa'],cat:'cert',answer:`I'm a <strong>SAFe 6 Certified Agilist</strong>, enabling me to lead Lean-Agile transformation at enterprise scale — essential for aligning multiple agile teams in large banking environments.`},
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
    {keys:['agile certs','agile certifications','agile credentials'],cat:'cert',answer:`Agile certifications: <strong>PSM II, PSPO II, PMI-ACP, PSK I, SAFe 6 Agilist, ICAgile ATF, Scrum@Scale</strong> — covering Scrum mastery, product ownership, Kanban, facilitation, and enterprise agility.`},
    {keys:['pmi certs','pmi certifications'],cat:'cert',answer:`From PMI: <strong>PMP and PMI-ACP</strong>, covering both traditional project management excellence and agile practitioner competence.`},
    {keys:['data certs','data certifications'],cat:'cert',answer:`Data-related certs: <strong>CDMP (DAMA), DataCamp certifications</strong> in data science and analytics, plus CEDF from Frankfurt School covering digital finance and data-driven banking.`},
    {keys:['latest cert','newest cert','recent cert','newest certification'],cat:'cert',answer:`Most recent: <strong>SAFe 6 Agilist and PSM II</strong>, reflecting commitment to the cutting edge of agile practice and enterprise transformation.`},
    {keys:['cert strategy','why certify','certification value','why certifications'],cat:'cert',answer:`I pursue certifications strategically: each fills a gap between where I am and where I want to impact. <strong>Certs validate expertise, open doors, and signal commitment</strong> to continuous growth.`},
    // ── BOOK ──
    {keys:['book','bilingual executive','bilingual','publication'],cat:'book',answer:`<span class="highlight">"The Bilingual Executive"</span> is my book about bridging <strong>business and technology leadership</strong>. It argues that the most effective digital-age leaders must speak both strategy and engineering fluently.`},
    {keys:['book theme','book about','book topic','book content','book idea'],cat:'book',answer:`The book explores how leaders can become <strong>"bilingual"</strong> — fluent in both business strategy and technology execution, covering digital transformation, agile leadership, and data-driven decision making.`},
    {keys:['book available','buy book','purchase','where to buy','book format','get book','order'],cat:'book',answer:`"The Bilingual Executive" is available as a <strong>printed book, ebook, and AI-narrated audiobook</strong> at <span class="highlight">bilingualexecutive.amrelharony.com</span>.`},
    {keys:['book launch','book event','launch event','book release'],cat:'book',answer:`The book launch brought together <strong>tech leaders, banking professionals, and agile practitioners</strong> — marking the culmination of years of insights from bridging business and technology in Egypt's banking sector.`},
    {keys:['book audience','who should read','target reader','reader'],cat:'book',answer:`Written for <strong>mid-to-senior professionals</strong> bridging business and tech — product managers, tech leads, delivery managers, and anyone navigating digital transformation.`},
    {keys:['book takeaway','key lesson','book lesson','book insight','main point'],cat:'book',answer:`Key takeaways: <strong>1)</strong> Leaders must be bilingual across business & tech. <strong>2)</strong> Agile is a mindset, not just methodology. <strong>3)</strong> Data literacy is a leadership skill. <strong>4)</strong> DT starts with people.`},
    {keys:['writing process','how write','book journey','book creation','wrote','how long'],cat:'book',answer:`Writing required disciplined effort alongside a full-time career, drawing from <strong>12+ years of real-world experience</strong> in banking, agile, and digital transformation — turning lessons into actionable frameworks.`},
    {keys:['audiobook','audio','narrated','listen','audio version'],cat:'book',answer:`The audiobook is <strong>AI-narrated</strong>, accessible for busy professionals who prefer listening during commutes or workouts. Available alongside print and ebook editions. Try typing <span class="highlight">"read book"</span> to hear a TTS preview with a live audio visualizer!`},
    {keys:['read book','tts','text to speech','read aloud','read excerpt'],cat:'book',answer:`Type <span class="highlight">read book</span> in the terminal to launch the TTS audiobook preview. It reads an excerpt of "The Bilingual Executive" using your browser's best voice, with a live frequency visualizer.`},
    {keys:['ambient light','ambient','light sensor','auto theme','room brightness','lux'],cat:'skill',answer:`This site uses the <strong>Ambient Light Sensor API</strong> to auto-switch between Light, Dark, and Cyberpunk modes based on your room's brightness. Type <span class="highlight">ambient</span> to toggle it.`},
    {keys:['spatial','gesture','hand tracking','eye tracking','webcam','spatial nav','computer vision','mediapipe'],cat:'skill',answer:`Type <span class="highlight">spatial</span> to enable Spatial Navigation — uses your webcam with <strong>MediaPipe</strong> for eye-gaze scrolling and hand-gesture game control. Swipe in the air to play arcade games, look up/down to scroll the page.`},
    {keys:['mesh','p2p','webrtc','peer to peer','data mesh','decentralized','crdt','yjs','swarm'],cat:'skill',answer:`This site uses a <strong>WebRTC P2P Data Mesh</strong> — visitors connect directly to each other in a decentralized swarm. Supabase is used only for signaling (SDP/ICE exchange). Arcade leaderboards and terminal chat sync via <strong>Yjs CRDTs</strong> over DataChannels. Type <span class="highlight">mesh-stats</span> to see the live topology.`},
    {keys:['background','particle','mesh','canvas','animation'],cat:'skill',answer:`The site background uses a <strong>CSS particle mesh</strong> — lightweight animated dots that respond to the current weather mood via CSS custom properties. The mesh tint shifts based on emotion (warm amber for sunny, cool blue for rain, etc.) and adapts to light/dark mode.`},
    {keys:['llm','local ai','webgpu','sentient','language model','qwen','smollm','webllm','gpu inference','edge ai','on device'],cat:'skill',answer:`The terminal runs a <strong>local Large Language Model</strong> (Qwen3.5-1.5B) directly on your GPU via <strong>WebGPU</strong> and the WebLLM engine. No API keys, no servers — the AI runs 100% in your browser at 40+ tok/s. Type <span class="highlight">llm</span> to see inference stats.`},
    {keys:['prefetch','predictive','webnn','npu','prefetching','predict','ml','machine learning','hardware ml','markov'],cat:'skill',answer:`The site uses <strong>WebNN-accelerated predictive prefetching</strong> — a Markov transition model (with an optional 2-layer MLP running on your device's NPU/tensor cores via WebNN) predicts your next click based on scroll velocity, cursor trajectory, and behavioral history. Assets load 300ms before you click them. Type <span class="highlight">prefetch-stats</span> to see prediction accuracy.`},
    {keys:['opfs','data lake','datalake','sqlite','storage','database','origin private file system','portable','export','lake'],cat:'skill',answer:`Instead of <code>localStorage</code>, your session data lives in an <strong>OPFS Data Lake</strong> — a real <strong>SQLite database</strong> running via WebAssembly inside a Web Worker. It uses the <strong>Origin Private File System</strong> for async, low-level disk I/O. All XP, scores, preferences, and analytics are stored in structured SQL tables with write coalescing. Type <span class="highlight">lake-stats</span> to inspect the database, or <span class="highlight">lake-export</span> to download a portable <code>.db</code> file you can open in any SQLite viewer.`},
    // ── CONFERENCES ──
    {keys:['conference','conferences','speaking','events','stages','spoke'],cat:'conf',answer:`I've spoken at <strong>9+ international conferences</strong>: Seamless North Africa, Africa FinTech Forum, DevOpsDays Cairo, Techne Summit, Banking & Fintech Summit, Egypt Career Summit, and TechUp Women.`},
    {keys:['seamless','seamless north africa'],cat:'conf',answer:`At <strong>Seamless North Africa</strong>, I spoke on fintech innovation and agile delivery — how Egyptian banks can accelerate digital product delivery using Scrum and data-driven practices.`},
    {keys:['africa fintech','fintech forum','africa fintech forum'],cat:'conf',answer:`At the <strong>Africa FinTech Forum</strong>, I discussed digital transformation in African banking, data analytics for financial inclusion, and how agile accelerates fintech innovation.`},
    {keys:['devopsdays','devops','devopsdays cairo'],cat:'conf',answer:`At <strong>DevOpsDays Cairo</strong>, I presented on bridging agile delivery with DevOps culture — showing how banking Scrum teams can adopt CI/CD and data pipeline automation.`},
    {keys:['techne','techne summit'],cat:'conf',answer:`At <strong>Techne Summit</strong>, I shared insights on bilingual leadership in tech organizations and the role of agile coaching in scaling startups and fintech ventures.`},
    {keys:['banking fintech summit','banking summit','fintech summit'],cat:'conf',answer:`At the <strong>Banking & Fintech Summit</strong>, I spoke about traditional banking and fintech convergence — how agile frameworks help legacy institutions innovate without sacrificing stability.`},
    {keys:['egypt career','career summit','career advice'],cat:'conf',answer:`At the <strong>Egypt Career Summit</strong>, I shared career strategies for MENA professionals — continuous learning, certifications, and building a personal brand.`},
    {keys:['techup','techup women','women in tech','diversity'],cat:'conf',answer:`At <strong>TechUp Women</strong>, I advocated for gender diversity in fintech and tech leadership, sharing strategies for inclusive team building and mentoring women in tech.`},
    // ── SKILLS / EXPERTISE ──
    {keys:['skills','expertise','competencies','strengths','good at','specialize'],cat:'skill',answer:`Core competencies: <strong>Agile/Scrum, FinTech, Data Analytics, Digital Transformation, Project Management, Stakeholder Management, Change Management, Coaching, Product Ownership, SAFe, Kanban</strong>.`},
    {keys:['fintech','financial technology','fin tech','digital finance'],cat:'skill',answer:`<strong>12+ years in banking & fintech</strong> — digital banking, payment systems, data-driven financial products, and regulatory technology at the intersection of financial services and technology.`},
    {keys:['agile','scrum','methodology','framework','agile methodology'],cat:'skill',answer:`Deeply experienced in <strong>Agile and Scrum</strong> with PSM II, PSPO II, PMI-ACP, and SAFe 6 certifications. I've led agile transformations in banking, coached teams, and facilitated at scale.`},
    {keys:['data','analytics','data analysis','data science','bi','business intelligence'],cat:'skill',answer:`I lead delivery of <strong>data analytics products</strong> — dashboards, ML models, data pipelines, and BI platforms, holding CDMP and DataCamp certifications in data management.`},
    {keys:['digital transformation','dt','digitalization','modernization'],cat:'skill',answer:`My <strong>Doctorate is in Digital Transformation</strong>. I specialize in helping traditional banking institutions embrace digital tools, agile practices, and data-driven decision-making.`},
    {keys:['banking','bank','financial services','financial sector','finance industry'],cat:'skill',answer:`<strong>12+ years in banking</strong> — core banking systems, regulatory compliance, credit operations, branch transformation, and digitizing legacy financial institutions.`},
    {keys:['project management','pm','manage projects','project delivery'],cat:'skill',answer:`PMP-certified with experience in <strong>predictive, agile, and hybrid project management</strong>. I've delivered complex banking projects spanning technology, operations, and organizational change.`},
    {keys:['stakeholder','stakeholder management','communication','influence'],cat:'skill',answer:`I excel at <strong>stakeholder management</strong> — aligning executive sponsors, product owners, technical teams, and regulatory bodies across all organizational levels.`},
    {keys:['change management','change','organizational change','adoption'],cat:'skill',answer:`I specialize in <strong>change management</strong> for agile transformations — helping organizations navigate resistance and build buy-in in traditionally rigid banking environments.`},
    {keys:['coaching','coach','teach','guide','develop people','mentor skill'],cat:'skill',answer:`I coach teams and individuals in <strong>agile practices, career development, and leadership growth</strong> using Socratic questioning, active listening, and practical frameworks.`},
    {keys:['product ownership','product','po','product management','product strategy'],cat:'skill',answer:`With <strong>PSPO II</strong>, I bring advanced product ownership — value maximization, backlog strategy, stakeholder alignment, and evidence-based product management in banking.`},
    {keys:['kanban','flow','wip','work in progress','lean'],cat:'skill',answer:`<strong>PSK I certified</strong> — I apply Kanban within Scrum to optimize flow, reduce cycle times, and limit WIP. Lean-Kanban practices are essential for continuous delivery in data teams.`},
    {keys:['safe framework','enterprise agile','scaled','scaling agile'],cat:'skill',answer:`As a <strong>SAFe 6 Agilist</strong>, I drive enterprise-level agile — PI Planning, Agile Release Trains, and Lean Portfolio Management to coordinate multiple teams in large banking organizations.`},
    {keys:['remote','hybrid','distributed','virtual','work remotely'],cat:'skill',answer:`Extensive experience leading <strong>remote and hybrid teams</strong>, having successfully transitioned banking teams to distributed work during COVID-19 while maintaining velocity.`},
    {keys:['mena','middle east','africa','region','emerging market','arab'],cat:'skill',answer:`Deep understanding of the <strong>MENA fintech ecosystem</strong> — regulatory landscapes, cultural dynamics, Arabic-English bilingual environments, and opportunities in Egypt, North Africa, and the Gulf.`},
    {keys:['ai','artificial intelligence','machine learning','ml','ai basics','genai','gpt'],cat:'skill',answer:`I work alongside <strong>AI/ML teams in data delivery</strong>, understanding ML pipelines, model deployment, and integrating AI products into banking workflows. I leverage GenAI for productivity.`},
    // ── MENTORING ──
    {keys:['mentor','mentoring','adplist','mentorship','coach people'],cat:'mentor',answer:`I'm a <strong>Top Mentor on ADPList</strong> with <strong>2,400+ mentoring minutes</strong>, helping professionals worldwide with career transitions, agile practices, fintech careers, and leadership development.`},
    {keys:['mentoring approach','mentoring style','how mentor','method'],cat:'mentor',answer:`My approach is <strong>practical and personalized</strong>: listen first, understand context, then share frameworks and real-world examples. Actionable next steps over generic advice, drawing from 12+ years of experience.`},
    {keys:['mentoring topics','what mentor','mentor about','help with','mentor help'],cat:'mentor',answer:`I mentor on: <strong>career transitions, agile/Scrum adoption, fintech careers, certification strategy, leadership, job search, interview prep, personal branding</strong>, and navigating the MENA tech market.`},
    {keys:['mentee','mentees','who mentor','demographics','students'],cat:'mentor',answer:`Mentees span <strong>20+ countries</strong> — early-career professionals, mid-level managers transitioning to agile, fintech enthusiasts, MBA students, and career changers entering tech.`},
    {keys:['session','session format','mentoring session','how sessions','booking'],cat:'mentor',answer:`Sessions are <strong>30-45 minutes via ADPList</strong> video call, focused on 1-2 specific challenges. I send follow-up resources and action items after each session.`},
    {keys:['mentoring feedback','mentee feedback','reviews','mentoring reviews','rating'],cat:'mentor',answer:`<strong>80+ testimonials</strong> highlight actionable advice, deep industry knowledge, and a supportive coaching style. Feedback consistently praises practical frameworks and genuine care for growth.`},
    {keys:['book session','schedule','calendly','how to book','book mentor','appointment'],cat:'mentor',answer:`Book through my <strong>ADPList profile</strong> or <strong>Calendly</strong>. Sessions are free and available worldwide for guidance in agile, fintech, or career development.`},
    {keys:['mentoring stats','mentoring numbers','mentoring impact','mentoring data'],cat:'mentor',answer:`Mentoring impact: <strong>2,400+ minutes</strong>, <strong>80+ testimonials</strong>, mentees across <strong>20+ countries</strong>, consistently rated as a Top Mentor on ADPList.`},
    // ── CONTACT / SOCIAL ──
    {keys:['contact','reach','get in touch','connect','reach out','message','email'],cat:'contact',answer:`Reach me via <strong>LinkedIn</strong> (Amr Elharony), <strong>email</strong>, or book on <strong>ADPList/Calendly</strong>. Also on <strong>WhatsApp and Telegram</strong> for professional connections.`},
    {keys:['linkedin','social media','profile','professional network'],cat:'contact',answer:`Connect on <strong>LinkedIn: Amr Elharony</strong>. I share insights on agile leadership, fintech trends, data analytics, and career development.`},
    {keys:['calendly','book call','schedule call','appointment','meeting'],cat:'contact',answer:`Schedule through <strong>Calendly</strong> or <strong>ADPList</strong>. I offer free mentoring sessions and am open to speaking engagements and collaboration.`},
    {keys:['whatsapp','telegram','chat','instant message','dm'],cat:'contact',answer:`Available on <strong>WhatsApp and Telegram</strong> for professional conversations. Reach out for quick questions or to schedule in-depth discussions.`},
    {keys:['website','site','portfolio','online','web presence','amrelharony.com'],cat:'contact',answer:`You're on <strong>amrelharony.com</strong>! It features my career timeline, certifications, book, testimonials, and this AI chatbot. Explore the terminal for hidden features.`},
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
    {keys:['impact','numbers','metrics','stats','statistics','data points','by the numbers'],cat:'impact',answer:`Impact: <strong>12+ years</strong> in banking, <strong>2,400+ mentoring minutes</strong>, <strong>9+ conference stages</strong>, <strong>80+ testimonials</strong>, <strong>20+ certifications</strong>, <strong>1 published book</strong>. Each number represents real human impact.`},
    {keys:['years experience','years banking','how long','experience years','12 years'],cat:'impact',answer:`<strong>12+ years</strong> in banking and fintech — IT operations, project management, agile delivery, data analytics, and thought leadership. Compound expertise from each year building on the last.`},
    {keys:['mentoring minutes','2400','mentoring hours','time mentoring'],cat:'impact',answer:`<strong>2,400+ mentoring minutes</strong> on ADPList — equivalent to 40+ hours of one-on-one career guidance for mentees across 20+ countries.`},
    {keys:['stages','speaking count','conferences count','events count','9 stages'],cat:'impact',answer:`<strong>9+ international stages</strong> across Africa and the Middle East — from Seamless North Africa to DevOpsDays Cairo, each reaching hundreds of professionals.`},
    {keys:['testimonials count','80 testimonials','feedback count','reviews count'],cat:'impact',answer:`<strong>80+ testimonials</strong> from colleagues, mentees, and collaborators — consistent impact across strategy, technology, mentoring, agile leadership, and team culture.`},
    // ── ORGANIZATIONS ──
    {keys:['organizations','org','companies','affiliations','associations','member'],cat:'org',answer:`Key affiliations: <strong>Banque Misr</strong>, <strong>Egyptian FinTech Association</strong>, <strong>Fintech Bilinguals</strong> (founder), <strong>ADPList</strong> (Top Mentor), and <strong>Egyptian Armed Forces</strong> (alumni).`},
    {keys:['egyptian fintech','fintech association','efa','fintech egypt'],cat:'org',answer:`Active in the <strong>Egyptian FinTech Association</strong>, contributing to Egypt's fintech ecosystem through knowledge sharing, policy advocacy, and community building.`},
    {keys:['fintech bilinguals','community','bilinguals','founder','built community'],cat:'org',answer:`I founded <strong>Fintech Bilinguals</strong>, a community for professionals bridging business and technology in fintech — sharing insights, opportunities, and best practices for bilingual leadership.`},
    {keys:['adplist org','adplist platform','adplist mentor','mentoring platform'],cat:'org',answer:`On <strong>ADPList</strong>, I'm a <strong>Top Mentor</strong> — one of the platform's most active and highly-rated mentors, providing free career guidance worldwide in agile, fintech, and leadership.`},
    {keys:['armed forces alumni','military alumni','army alumni'],cat:'org',answer:`As an <strong>Egyptian Armed Forces alumni</strong>, I carry forward discipline, structured thinking, and leadership-under-pressure — qualities that translate directly to high-stakes delivery environments.`},
    // ── MISC ──
    {keys:['fun','hobby','hobbies','free time','interests','outside work','personal'],cat:'identity',answer:`Outside work: <strong>continuous learning, writing, and community building</strong>. I enjoy exploring new tech tools, reading about leadership, and mentoring the next generation of fintech professionals.`},
    {keys:['language','arabic','english','bilingual','speak','languages'],cat:'identity',answer:`Fluently <strong>bilingual in Arabic and English</strong> — which inspired my book title. Operating across both languages shaped my belief that the best leaders are bilingual across business and technology too.`},
    {keys:['why','motivation','drive','what drives','passionate','passion'],cat:'identity',answer:`Driven by <strong>impact over titles</strong>. Whether delivering data products, mentoring a career changer, or writing a book — my motivation is creating tangible value that outlasts any single role.`},
    {keys:['advice','tip','tips','recommendation','suggest','recommend'],cat:'identity',answer:`Top advice: <strong>1)</strong> Certify strategically. <strong>2)</strong> Build your brand early. <strong>3)</strong> Mentor and be mentored. <strong>4)</strong> Stay curious. <strong>5)</strong> Write and speak to clarify your thinking.`},
    {keys:['hire','hiring','available','freelance','consulting','consult','work with'],cat:'contact',answer:`Open to <strong>speaking engagements, consulting, and advisory roles</strong> in agile transformation, fintech strategy, and data delivery. Reach out via LinkedIn or email.`},
    {keys:['thank','thanks','appreciate','gratitude','great'],cat:'identity',answer:`Thank you! Feel free to explore more — ask about <strong>career, certifications, book, conferences, mentoring</strong>, or anything else. I'm here to help!`},
    {keys:['hello','hi','hey','greetings','good morning','good evening','howdy'],cat:'identity',answer:`Hey there! \ud83d\udc4b Welcome to Amr's knowledge base. Ask me anything about his <strong>career, certifications, book, mentoring, conferences</strong>, and more.`},
    {keys:['globe','map','world','global','reach','international','countries','visitors'],cat:'impact',answer:`Amr's mentorship spans <strong>20+ countries</strong> worldwide. Type <span class="highlight">globe</span> in the terminal to launch the interactive 3D globe visualization showing mentee locations and visitor arcs connecting back to Cairo.`},
  ];

  // NOTE: window._KB_DOCS (the 2.18 MB auto-generated doc KB) is merged lazily via
  // _mergeKbDocs() below — not eagerly here — so the chatbot is usable before that
  // large file finishes loading. The merge appends entries, rebuilds the inverted
  // index, and clears the match cache.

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

  // ── matchQuery LRU memo (kills the 2x-per-question cost; all callers benefit) ──
  const _matchCache = new Map();
  const _MATCH_CACHE_MAX = 64;

  // ── Inverted index + TF-IDF frequency tables (rebuilt whenever the KB grows) ──
  let _keyFreq = {};
  let _maxFreq = 1;
  let _invIndex = Object.create(null);   // token -> Set<entryIndex>
  let _catIndex = Object.create(null);   // category -> Set<entryIndex>
  let _sortedTokens = [];                // sorted _invIndex keys, for prefix expansion

  function _indexAdd(token, idx) {
    let set = _invIndex[token];
    if (!set) { set = _invIndex[token] = new Set(); }
    set.add(idx);
  }

  function rebuildIndex() {
    _keyFreq = {};
    _invIndex = Object.create(null);
    _catIndex = Object.create(null);
    for (let i = 0; i < KB.length; i++) {
      const entry = KB[i];
      for (const key of entry.keys) {
        _keyFreq[key] = (_keyFreq[key] || 0) + 1;
        _indexAdd(key, i);
        // Index individual words of multi-word keys so single query words find them.
        if (key.indexOf(' ') >= 0) {
          const parts = key.split(/\s+/);
          for (const p of parts) { if (p.length >= 2) _indexAdd(p, i); }
        }
      }
      if (entry.cat) {
        let cset = _catIndex[entry.cat];
        if (!cset) { cset = _catIndex[entry.cat] = new Set(); }
        cset.add(i);
      }
    }
    const freqs = Object.values(_keyFreq);
    _maxFreq = freqs.length ? Math.max(1, ...freqs) : 1;
    _sortedTokens = Object.keys(_invIndex).sort();
  }

  // Merge the large doc KB once it's available, then rebuild the index + clear the cache.
  let _docsMerged = false;
  function _mergeKbDocs() {
    if (!_docsMerged && window._KB_DOCS && Array.isArray(window._KB_DOCS)) {
      KB.push.apply(KB, window._KB_DOCS);
      _docsMerged = true;
    }
    rebuildIndex();
    _matchCache.clear();
  }

  // Tokens of _sortedTokens that start with `w` (binary-searched prefix expansion).
  function _prefixTokens(w) {
    const out = [];
    let lo = 0, hi = _sortedTokens.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (_sortedTokens[mid] < w) lo = mid + 1; else hi = mid; }
    for (let i = lo; i < _sortedTokens.length; i++) {
      if (_sortedTokens[i].indexOf(w) !== 0) break;
      out.push(_sortedTokens[i]);
    }
    return out;
  }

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

  function _matchQueryUncached(query) {
    if (!query || !query.trim()) return {matches:[], confidence:'welcome', topScore:0};
    const q = query.toLowerCase().replace(/[?!.,;:'"]/g, '').trim();
    const words = q.split(/\s+/).filter(w => w.length >= 2);
    const ngrams = [...words];
    for (let i = 0; i < words.length - 1; i++) ngrams.push(words[i] + ' ' + words[i+1]);
    for (let i = 0; i < words.length - 2; i++) ngrams.push(words[i] + ' ' + words[i+1] + ' ' + words[i+2]);

    // Gather only candidate entries that share a token, synonym, prefix, or category
    // with the query — then run the full scorer on that small set (was: scan all ~4,940).
    const cand = new Set();
    const addTok = (t) => { const s = _invIndex[t]; if (s) s.forEach(i => cand.add(i)); };
    for (const w of words) {
      addTok(w);
      const syns = SYNONYMS[w];
      if (syns) syns.forEach(addTok);
      if (w.length >= 4) { const pf = _prefixTokens(w); for (let i = 0; i < pf.length; i++) addTok(pf[i]); }
    }
    for (const ng of ngrams) {
      addTok(ng);
      const syns = SYNONYMS[ng];
      if (syns) syns.forEach(addTok);
    }
    for (const c in _catIndex) { if (q.indexOf(c) >= 0) _catIndex[c].forEach(i => cand.add(i)); }

    const scored = [];
    cand.forEach(i => {
      const score = scoreEntry(KB[i], words, ngrams, q);
      if (score > 0) scored.push({ entry: KB[i], score });
    });
    scored.sort((a, b) => b.score - a.score);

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

  // Memoized front door: same normalization as the scorer, so "Tell me about your book?"
  // and "tell me about your book" share an entry. Cache cleared on KB growth (_mergeKbDocs).
  function matchQuery(query) {
    if (!query || !query.trim()) return _matchQueryUncached(query);
    const key = query.toLowerCase().replace(/[?!.,;:'"]/g, '').trim();
    const cached = _matchCache.get(key);
    if (cached) { _matchCache.delete(key); _matchCache.set(key, cached); return cached; }
    const res = _matchQueryUncached(query);
    _matchCache.set(key, res);
    if (_matchCache.size > _MATCH_CACHE_MAX) _matchCache.delete(_matchCache.keys().next().value);
    return res;
  }

  // Build the index over the core entries now; merge the large doc KB if it already loaded.
  rebuildIndex();
  if (window._KB_DOCS) _mergeKbDocs();

  // ═══════════════════════════════════════════════════
  // FOLLOW-UP SUGGESTIONS & TOPICS
  // ═══════════════════════════════════════════════════
  const CAT_FOLLOW_UPS = {
    identity: ['career journey','certifications','book','mentoring'],
    career: ['certifications','education','skills','conferences'],
    cert: ['agile','career','education','data'],
    book: ['conferences','mentoring','testimonials','writing process'],
    conf: ['book','fintech','career','speaking'],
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
  const LLM_MODEL = 'Qwen3.5-1.5B-q4f16_1-MLC';
  let _llmEngine = null;
  let _llmReady = false;
  let _llmLoading = false;
  let _llmDisabled = false;
  let _llmProgress = { text: '', progress: 0 };
  let _llmLastStats = null;
  let _llmHistory = [];
  let _llmReadyResolve = null;
  let _llmReadyPromise = null;

  // CANONICAL ASSISTANT PROMPT — keep in sync with api/chat.js SYSTEM_PROMPT.
  function buildSystemPrompt() {
    return {
      role: 'system',
      content: `You are Amr Elharony, answering visitors on your personal portfolio site in the first person ("I", "my"). Ground every answer ONLY in the Context provided with the question. If the Context doesn't contain the answer, say you don't have that detail and suggest a related topic. Never invent facts, links, prices, dates, employers, or numbers. Be concise and conversational: 2-3 sentences, no preamble, no markdown headings.`
    };
  }

  // Grounding context from KB matches, capped so upstream prompts stay small.
  // Returns { context, result } — `result` is reused for follow-up chips.
  function _buildContext(question) {
    const r = matchQuery(question);
    const PER = 600, TOTAL = 1500;
    let ctx = '';
    for (let i = 0; i < r.matches.length && ctx.length < TOTAL; i++) {
      let plain = r.matches[i].entry.answer.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      if (plain.length > PER) plain = plain.slice(0, PER).replace(/\s+\S*$/, '') + '…';
      ctx += plain + '\n\n';
    }
    return { context: ctx.slice(0, TOTAL).trim(), result: r };
  }

  function buildUserMessage(question) {
    const ctx = _buildContext(question).context;
    return ctx ? `Context:\n${ctx}\n\nQuestion: ${question}` : question;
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
    if (_llmReady || _llmLoading || _llmDisabled || A.isMobile) return;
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

  // Coalesce streaming DOM updates to at most one paint per animation frame, so a fast
  // token stream can't trigger an O(n²) repaint storm. One instance per stream; call
  // flushNow() on done/error to paint the final state and cancel any pending frame.
  function makeRafRenderer() {
    var pending = null, rafId = 0;
    function flush() { rafId = 0; var fn = pending; pending = null; if (fn) fn(); }
    return {
      schedule: function(fn) { pending = fn; if (!rafId) rafId = requestAnimationFrame(flush); },
      flushNow: function() { if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } var fn = pending; pending = null; if (fn) fn(); }
    };
  }

  async function streamLLMAnswer(containerId, question, sid) {
    if (sid !== _streamId) return;
    const el = document.getElementById(containerId);
    if (!el || !_llmEngine) return;

    const systemPrompt = buildSystemPrompt();
    const userMsg = buildUserMessage(question);
    const recentHistory = _llmHistory.length > 10 ? _llmHistory.slice(-10) : _llmHistory;
    const pendingHistory = [...recentHistory, { role: 'user', content: userMsg }];
    const messages = [systemPrompt, ...pendingHistory];
    let fullText = '';
    let tokenCount = 0;
    const t0 = performance.now();

    try {
      const completion = await _llmEngine.chat.completions.create({
        messages,
        stream: true,
        max_tokens: 256,
        temperature: 0.7,
        frequency_penalty: 0.5,
        presence_penalty: 0.3,
      });

      el.innerHTML = '';
      const rr = makeRafRenderer();

      for await (const chunk of completion) {
        if (sid !== _streamId) return;
        const delta = chunk.choices[0]?.delta?.content || '';
        if (!delta) continue;
        fullText += delta;
        tokenCount++;

        // Repetition guard scans the tail — run every few tokens, not every token.
        if ((tokenCount & 3) === 0 && _detectRepetition(fullText)) { fullText = _trimRepetition(fullText); break; }

        rr.schedule(function() {
          if (sid !== _streamId) return;
          const escaped = fullText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          const rendered = escaped
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\n/g, '<br>');
          el.innerHTML = rendered + '<span class="term-chat-cursor"></span>';
          const body = el.closest('.term-body') || document.getElementById('termBody');
          if (body) body.scrollTop = body.scrollHeight;
        });
      }
      rr.flushNow();

      const elapsed = (performance.now() - t0) / 1000;
      const tokPerSec = elapsed > 0 ? Math.round(tokenCount / elapsed) : 0;
      _llmLastStats = { tokenCount, elapsed: elapsed.toFixed(1), tokPerSec, model: LLM_MODEL };

      _llmHistory = [...recentHistory, { role: 'user', content: question }, { role: 'assistant', content: fullText }];
      if (_llmHistory.length > 20) _llmHistory = _llmHistory.slice(-20);

      const escaped = fullText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const rendered = escaped
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\n/g, '<br>');
      el.innerHTML = `<span class="term-chat-badge ai">AI \u00b7 ${tokPerSec} tok/s</span> ${rendered}`;

      const result = matchQuery(question);
      appendFollowUps(el, result);
    } catch (err) {
      console.warn('LLM generation failed:', err);
      el.innerHTML = '<span class="term-chat-badge kb">KB fallback</span> ';
      const result = matchQuery(question);
      if (result.matches.length) {
        el.insertAdjacentHTML('beforeend', result.matches.map(m => m.entry.answer).join('<br><br>'));
      } else {
        el.insertAdjacentHTML('beforeend', 'Sorry, the AI encountered an error. Here are some topics you can ask about:');
      }
      appendFollowUps(el, result);
    }
  }

  // ═══════════════════════════════════════════════════
  // SERVER-SIDE STREAMING (primary path via Vercel Edge)
  // ═══════════════════════════════════════════════════
  let _serverAvailable = true; // assume server is up until proven otherwise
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
          _chatHistory = parsed.messages.slice(-MAX_HISTORY * 2);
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

  function _clearHistory() {
    _chatHistory = [];
    try {
      var uid = window.AuthManager && window.AuthManager.currentUidSync ? window.AuthManager.currentUidSync() : null;
      var key = uid ? _historyStorageKey + '_' + uid : _historyStorageKey;
      localStorage.removeItem(key);
    } catch (_) {}
  }

  var MAX_HISTORY = 10;

  function _parseRateLimitHeaders(headers) {
    _rateLimits = {
      daily:     parseInt(headers.get('x-ratelimit-daily') || '0', 10),
      dailyMax:  parseInt(headers.get('x-ratelimit-daily-max') || '25', 10),
      weekly:    parseInt(headers.get('x-ratelimit-weekly') || '0', 10),
      weeklyMax: parseInt(headers.get('x-ratelimit-weekly-max') || '100', 10),
      monthly:   parseInt(headers.get('x-ratelimit-monthly') || '0', 10),
      monthlyMax:parseInt(headers.get('x-ratelimit-monthly-max') || '300', 10),
    };
  }

  async function streamServerLLM(question, onChunk, onDone, onError) {
    // Get auth token
    var session = null;
    if (window.AuthManager && window.AuthManager.getSession) {
      try { session = await window.AuthManager.getSession(); } catch (_) {}
    }
    if (!session || !session.access_token) {
      if (onError) onError(new Error('auth_required'));
      return;
    }

    // Build capped grounding context from KB (shared helper; result reused for follow-ups)
    var cb = _buildContext(question);
    var kbResult = cb.result;

    // Prepare history for API (last N turns)
    var historyForApi = _chatHistory.slice(-MAX_HISTORY);

    var body = {
      message: question.slice(0, 500),
      history: historyForApi,
      context: cb.context
    };

    var controller = new AbortController();
    var timeoutId = setTimeout(function() { controller.abort(); }, 35000);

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

      clearTimeout(timeoutId);

      // Parse rate limit headers from any response
      _parseRateLimitHeaders(res.headers);

      if (res.status === 429) {
        if (onError) onError(new Error('rate_limited'));
        return;
      }

      if (res.status === 503 || res.status === 502) {
        // Server unavailable — trigger fallback
        _serverAvailable = false;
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

      while (true) {
        var chunk = await reader.read();
        if (chunk.done) break;

        buffer += decoder.decode(chunk.value, { stream: true });
        var lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (var i = 0; i < lines.length; i++) {
          var line = lines[i].trim();
          if (!line || !line.startsWith('data: ')) continue;
          var data = line.slice(6);

          if (data === '[DONE]') continue;

          try {
            var parsed = JSON.parse(data);
            var content = parsed.choices && parsed.choices[0] && parsed.choices[0].delta && parsed.choices[0].delta.content;
            if (content) {
              fullText += content;
              tokenCount++;
              if ((tokenCount & 3) === 0 && _detectRepetition(fullText)) { fullText = _trimRepetition(fullText); break; }
              if (onChunk) onChunk(fullText, tokenCount);
            }
          } catch (_) {}
        }
      }

      var elapsed = (performance.now() - t0) / 1000;
      var tokPerSec = elapsed > 0 ? Math.round(tokenCount / elapsed) : 0;

      // Update history
      _chatHistory.push({ role: 'user', content: question });
      _chatHistory.push({ role: 'assistant', content: fullText });
      if (_chatHistory.length > MAX_HISTORY * 2) _chatHistory = _chatHistory.slice(-MAX_HISTORY * 2);
      _saveHistory();

      _serverAvailable = true;
      if (onDone) onDone(fullText, kbResult, { tokenCount: tokenCount, tokPerSec: tokPerSec, model: 'GLM-5.1', source: 'server' });
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        _serverAvailable = false;
        if (onError) onError(new Error('server_timeout'));
      } else {
        _serverAvailable = false;
        if (onError) onError(err);
      }
    }
  }

  // Load persisted history on init
  _loadHistory();

  // ═══════════════════════════════════════════════════
  // STREAMING RENDERER (KB fallback)
  // ═══════════════════════════════════════════════════
  let _streamId = 0;

  function streamAnswer(containerId, result, sid) {
    if (sid !== _streamId) return;
    const el = document.getElementById(containerId);
    if (!el) return;

    let html = '<span class="term-chat-badge kb">KB</span> ';
    if (result.confidence === 'high')
      html += '<span class="term-chat-confidence high">\u25cf high confidence</span> ';
    else if (result.confidence === 'good')
      html += '<span class="term-chat-confidence good">\u25cf good match</span> ';

    if (!result.matches || !result.matches.length) {
      html += 'I don\'t have a specific answer for that yet. Try one of the topics below!';
    } else {
      html += result.matches.map(m => m.entry.answer).join('<br><br>');
    }

    if (A.RM) {
      el.innerHTML = html;
      appendFollowUps(el, result);
      return;
    }

    const tokens = [];
    const re = /(<[^>]+>)|(\s+)|([^\s<]+)/g;
    let m;
    while ((m = re.exec(html))) {
      tokens.push(m[1] ? {t:1, v:m[1]} : m[2] ? {t:2, v:m[2]} : {t:3, v:m[3]});
    }

    let buf = '', idx = 0;
    function tick() {
      if (sid !== _streamId) return;
      while (idx < tokens.length && tokens[idx].t !== 3) { buf += tokens[idx++].v; }
      if (idx < tokens.length) buf += tokens[idx++].v;
      el.innerHTML = buf + (idx < tokens.length ? '<span class="term-chat-cursor"></span>' : '');
      const body = el.closest('.term-body');
      if (body) body.scrollTop = body.scrollHeight;
      if (idx < tokens.length) setTimeout(tick, 33);
      else appendFollowUps(el, result);
    }
    tick();
  }

  function appendFollowUps(el, result) {
    const cats = (result.matches || []).map(m => m.entry.cat);
    const fups = getFollowUps(cats);
    let h = '';
    if (fups.length) {
      h += '<div class="term-chat-followups"><div class="term-chat-followup-label">Related topics</div><div class="term-chat-topics">';
      fups.forEach(t => { const st=t.replace(/'/g,'&#39;').replace(/"/g,'&quot;'); h += `<span class="term-chat-topic" onclick="document.getElementById('termInput').value='ask ${st}';document.getElementById('termInput').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))">${st}</span>`; });
      h += '</div></div>';
    }
    h += '<div class="term-chat-topics" style="margin-top:6px">';
    TOPICS.forEach(t => { const st=t.replace(/'/g,'&#39;').replace(/"/g,'&quot;'); h += `<span class="term-chat-topic" onclick="document.getElementById('termInput').value='ask ${st}';document.getElementById('termInput').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))">${st}</span>`; });
    h += '</div>';
    el.insertAdjacentHTML('beforeend', h);
    const body = el.closest('.term-body');
    if (body) body.scrollTop = body.scrollHeight;
  }

  // ═══════════════════════════════════════════════════
  // WELCOME & INIT
  // ═══════════════════════════════════════════════════
  function formatWelcome() { return formatWelcomeLLM(); }

  function formatWelcomeLLM() {
    let mode;
    if (_llmReady) mode = '\ud83e\udde0 <strong>Sentient Mode</strong> (local AI active)';
    else if (_llmLoading) mode = '\u23f3 AI model loading...';
    else mode = '\ud83d\udcda Knowledge Base mode';
    let h = `${mode}\nAsk me anything about Amr's <strong>career, certifications, book, articles, mentoring, conferences</strong>, and more.\n\nTry: <span class="highlight">"Tell me about your book"</span> or <span class="highlight">"What certifications do you have?"</span>`;
    h += '<div class="term-chat-topics" style="margin-top:8px">';
    TOPICS.forEach(t => { const st=t.replace(/'/g,'&#39;').replace(/"/g,'&quot;'); h += `<span class="term-chat-topic" onclick="document.getElementById('termInput').value='ask ${st}';document.getElementById('termInput').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))">${st}</span>`; });
    h += '</div>';
    return h;
  }

  function initAskAmr() {
    window.TermCmds = window.TermCmds || {};
    window.TermCmds.ask = function(args) {
      const question = (args || '').trim();
      if (!question) return formatWelcomeLLM();

      const forceLocal = question.startsWith('--local ');
      const q = forceLocal ? question.slice(8).trim() : question;

      const streamId = 'stream-' + Date.now();
      _streamId++;
      const myId = _streamId;
      let html = `<div class="term-chat-msg term-chat-q">\u2753 ${A.escHtml(q)}</div>`;
      html += `<div class="term-chat-msg term-chat-a" id="${streamId}"><span class="term-chat-typing"><span></span><span></span><span></span></span></div>`;

      if (_llmReady && !forceLocal && !_llmDisabled) {
        setTimeout(() => streamLLMAnswer(streamId, q, myId), 200);
      } else if (_llmLoading && !forceLocal && !_llmDisabled && _llmReadyPromise) {
        const el = document.getElementById(streamId);
        if (el) el.innerHTML = '<span class="term-cyan">\u23f3 AI model is loading — your answer will stream when ready...</span>';
        _llmReadyPromise.then(ok => {
          if (myId !== _streamId) return;
          if (ok && _llmReady) {
            streamLLMAnswer(streamId, q, myId);
          } else {
            const result = matchQuery(q);
            streamAnswer(streamId, result, myId);
          }
        });
      } else {
        const result = matchQuery(q);
        setTimeout(() => streamAnswer(streamId, result, myId), 400);
      }
      return html;
    };
    window.TermCmds.amr = (args) => window.TermCmds.ask(args || 'who are you');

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
      if (A.isMobile) return '<span class="term-gray">Local LLM not available on mobile (insufficient GPU memory)</span>';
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

    initLLM();
  }

  Object.defineProperty(window, '_llmReady', { get: () => _llmReady });

  // ═══════════════════════════════════════════════════
  // PUBLIC API (for mascot-assistant and external consumers)
  // ═══════════════════════════════════════════════════
  window._AskAmrAPI = {
    matchQuery: matchQuery,
    getFollowUps: getFollowUps,
    makeRafRenderer: makeRafRenderer,
    _mergeKbDocs: _mergeKbDocs,
    TOPICS: TOPICS,
    get llmReady()       { return _llmReady; },
    get llmLoading()     { return _llmLoading; },
    get serverAvailable(){ return _serverAvailable; },
    get rateLimits()     { return _rateLimits; },
    get chatHistory()    { return _chatHistory; },
    clearHistory: _clearHistory,
    // Primary: server streaming → fallback: local LLM → fallback: KB
    streamChat: async function(question, onChunk, onDone, onError) {
      // Try server first
      if (_serverAvailable) {
        var serverFailed = false;
        await streamServerLLM(question, onChunk,
          function(text, result, stats) {
            if (onDone) onDone(text, result, stats);
          },
          function(err) {
            serverFailed = true;
            if (err.message === 'rate_limited') {
              if (onError) onError(err);
              return;
            }
            // Server failed — fall through to local LLM or KB
            console.info('[Chat] Server unavailable, falling back to local...');
            window._AskAmrAPI._localFallback(question, onChunk, onDone, onError);
          }
        );
        if (!serverFailed) return;
        return;
      }
      // Server known to be down — go straight to local
      this._localFallback(question, onChunk, onDone, onError);
    },
    _localFallback: function(question, onChunk, onDone, onError) {
      if (_llmReady && _llmEngine) {
        window._AskAmrAPI.streamLLM(question, onChunk, onDone, onError);
      } else {
        var result = matchQuery(question);
        var html = '';
        if (result.matches.length) html = result.matches.map(function(m){ return m.entry.answer; }).join('<br><br>');
        else html = "I don't have a specific answer for that. Try asking about my career, certifications, book, or mentoring!";
        if (onDone) onDone(html, result, { source: 'kb' });
      }
    },
    streamLLM: async function(question, onChunk, onDone, onError) {
      if (!_llmReady || !_llmEngine) {
        var result = matchQuery(question);
        var html = '';
        if (result.matches.length) html = result.matches.map(function(m){ return m.entry.answer; }).join('<br><br>');
        else html = "I don't have a specific answer for that. Try asking about my career, certifications, book, or mentoring!";
        if (onDone) onDone(html, result, { source: 'kb' });
        return;
      }
      var systemPrompt = buildSystemPrompt();
      var userMsg = buildUserMessage(question);
      var recentHistory = _llmHistory.length > 10 ? _llmHistory.slice(-10) : _llmHistory;
      var pendingHistory = recentHistory.concat([{ role: 'user', content: userMsg }]);
      var messages = [systemPrompt].concat(pendingHistory);
      var fullText = '', tokenCount = 0, t0 = performance.now();
      try {
        var completion = await _llmEngine.chat.completions.create({
          messages: messages, stream: true, max_tokens: 300,
          temperature: 0.7, frequency_penalty: 0.5, presence_penalty: 0.3
        });
        for await (var chunk of completion) {
          var delta = chunk.choices[0] && chunk.choices[0].delta && chunk.choices[0].delta.content || '';
          if (!delta) continue;
          fullText += delta;
          tokenCount++;
          if ((tokenCount & 3) === 0 && _detectRepetition(fullText)) { fullText = _trimRepetition(fullText); break; }
          if (onChunk) onChunk(fullText, tokenCount);
        }
        var elapsed = (performance.now() - t0) / 1000;
        var tokPerSec = elapsed > 0 ? Math.round(tokenCount / elapsed) : 0;
        _llmLastStats = { tokenCount: tokenCount, elapsed: elapsed.toFixed(1), tokPerSec: tokPerSec, model: LLM_MODEL };
        _llmHistory = recentHistory.concat([{ role: 'user', content: question }, { role: 'assistant', content: fullText }]);
        if (_llmHistory.length > 20) _llmHistory = _llmHistory.slice(-20);
        // Also update shared chat history
        _chatHistory.push({ role: 'user', content: question });
        _chatHistory.push({ role: 'assistant', content: fullText });
        if (_chatHistory.length > MAX_HISTORY * 2) _chatHistory = _chatHistory.slice(-MAX_HISTORY * 2);
        _saveHistory();
        var result = matchQuery(question);
        if (onDone) onDone(fullText, result, { tokenCount: tokenCount, tokPerSec: tokPerSec, source: 'local' });
      } catch (err) {
        console.warn('LLM stream error:', err);
        if (onError) onError(err);
        else {
          var result = matchQuery(question);
          var html = result.matches.length ? result.matches.map(function(m){ return m.entry.answer; }).join('<br><br>') : 'Sorry, the AI encountered an error.';
          if (onDone) onDone(html, result);
        }
      }
    }
  };

  // Self-initialize
  initAskAmr();
})();
