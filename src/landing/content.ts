/* Landing page copy in English and Bangla. It follows the L1 and L2 landing frames on the Assay v2 Figma page.
   Bangla needs a native read before launch. The setup prompt stays in English so any LLM reads the commands the same way. */

export type Locale = 'en' | 'bn';

export const SETUP_PROMPT = `You are helping a bank's IT team install LoanAssay, an open-source tool that checks SME loan documents before credit review.
Work step by step and wait for my answer after each step.

1. Ask me which server we are using (Linux with Docker, or Windows Server with Docker Desktop), how much RAM and disk it has, and whether it can reach the internet.
2. Give me the commands to clone https://github.com/tanzir71/loanassay, copy .env.example to .env and start it with docker compose up -d. Keep every model and every file on this server; do not suggest any offshore API.
3. Help me create the first admin account and switch on two-person approval for user and role changes.
4. Ask which loan origination system or CRM we use (REST, SFTP batch, Salesforce, Dataverse, Twenty or CSV only). Walk me through the connector and the field mapping screen, and tell me which LoanAssay fields are required.
5. Help me set the CMSME checklist, the CIB thresholds (UC, SMA, SS, DF, BL) and the authenticity score below which a case goes to the credit committee.
6. Keep the workspace in shadow mode so nothing is written back to the LOS. Tell me how to run a test pull with three sample applications and how to read the audit log.
7. At the end, list what is still not set up and who in the bank should do it.`;


type Copy = {
  nav: { how: string; evidence: string; screens: string; setup: string; roadmap: string; github: string; lang: string };
  eyebrow: string; title: string; lead: string; ctaPrimary: string; ctaSecondary: string; chips: string[];
  docsLabel: string; docs: { en: string; bn: string }[];
  problem: { num: string; title: string; lead: string; cards: { title: string; body: string; tag: string }[] };
  how: { num: string; title: string; steps: { title: string; body: string }[] };
  models: { num: string; title: string; stats: { value: string; body: string }[]; summaryTitle: string; summaryMeta: string; lines: { text: string; ev: string }[]; summaryFoot: string };
  screens: { num: string; title: string; lead: string; items: { src: string; title: string; body: string }[] };
  setup: { num: string; title: string; lead: string; steps: { title: string; body: string }[]; copy: string; copied: string };
  roadmap: { num: string; title: string; phases: { phase: string; title: string; body: string }[] };
  cta: { title: string; body: string };
  footer: { licence: string; mock: string; credit: string; storybook: string };
};

const docs = [
  { en: 'Trade licence', bn: 'ট্রেড লাইসেন্স' }, { en: 'e-TIN and return', bn: 'ই-টিআইএন' }, { en: 'NID', bn: 'জাতীয় পরিচয়পত্র' },
  { en: 'Bank statements', bn: 'ব্যাংক স্টেটমেন্ট' }, { en: 'Audited accounts · DVS', bn: 'নিরীক্ষিত হিসাব' }, { en: 'CIB report', bn: 'সিআইবি রিপোর্ট' }, { en: 'Land papers', bn: 'জমির কাগজপত্র' },
];
const base = import.meta.env.BASE_URL;
const shots = ['D1-cases-queue', 'D4-customize-metrics', 'A2-team-add-user', 'M1-bulk-upload-field-mapping'].map((n) => `${base}screens/${n}.png`);
export const REPO_URL = 'https://github.com/tanzir71/loanassay';

export const copy: Record<Locale, Copy> = {
  en: {
    nav: { how: 'How it works', evidence: 'Evidence', screens: 'Screens', setup: 'Set up', roadmap: 'Roadmap', github: 'View on GitHub', lang: 'বাংলা' },
    eyebrow: 'Open source · Apache 2.0 · runs in your data centre',
    title: 'Catch the edited statement before it becomes a loan.',
    lead: "LoanAssay checks SME loan files on your bank's own servers. It sets each document against the others and against its issuer, then shows the credit officer the evidence and a risk grade they can explain.",
    ctaPrimary: 'Set it up with your LLM', ctaSecondary: 'Try the sample case',
    chips: ['On-prem models', 'Bangla + English', 'Syncs to your LOS'],
    docsLabel: 'Reads the files Bangladeshi lenders already ask for', docs,
    problem: { num: '01 · The problem', title: 'A pixel check alone would have passed the costliest frauds.', lead: 'Recent cases in Bangladesh ran on forged contracts, mismatched audited accounts and statements printed by insiders. Each needs a different defence.', cards: [
      { title: 'Edited files', body: 'Changed balances, swapped names, a page re-saved in a desktop editor. File structure, fonts and arithmetic give them away.', tag: 'structure · content · pixel' },
      { title: 'Forged at the source', body: 'Licences and certificates where issuing is weak. LoanAssay checks with the issuer: QR codes, RJSC signatures, ICAB DVS codes.', tag: 'provenance · issuer check' },
      { title: 'Genuine paper, false facts', body: "Statements printed by bank staff straight from core banking. Only the other documents and the account's behaviour disagree.", tag: 'cross-document · behaviour' } ] },
    how: { num: '02 · How a file moves', title: 'Eight steps, one server, every step logged.', steps: [
      { title: 'Scan', body: 'Virus scan, file type, hidden-text sanitiser' }, { title: 'Classify', body: 'Statement, licence, TIN, CIB, NID or land paper' },
      { title: 'Read', body: 'Text layer first; a small vision model for scans' }, { title: 'Check', body: 'Balances, dates, fonts, revisions, templates' },
      { title: 'Verify', body: "QR, signatures, DVS code, the bank's NID gateway" }, { title: 'Score', body: 'Glass-box model with hard overrides' },
      { title: 'Review', body: 'A named officer confirms or dismisses each signal' }, { title: 'Sync', body: 'Outbox to the LOS after a second approver' } ] },
    models: { num: '03 · Where the models fit', title: 'Models read and explain. Code, issuers and a named person decide.', stats: [
      { value: '97.43', body: 'OmniDocBench score of PaddleOCR-VL-1.8, a 0.9B open model. Gemini 3 Pro scores 92.91.' },
      { value: '0.71', body: 'Best AUC any general multimodal LLM reached at spotting edited receipts. Most sat near 0.5.' },
      { value: '0.10–0.34', body: 'Mean pixel-F1 of 14 tamper detectors run zero-shot on documents.' } ],
      summaryTitle: 'Case summary', summaryMeta: 'on-prem model · uncited lines are dropped', lines: [
      { text: 'Audited turnover of ৳ 5.8 crore is 2.6× the credits across both statements and 4.8× the income on the NBR return.', ev: 'E-12  E-14' },
      { text: 'The Dhaleshwari statement does not reconcile between 15 and 18 November, and a later revision rewrote page 2.', ev: 'E-03' },
      { text: 'The account opened 9 days before the application; ৳ 38 lakh arrived 3 days before the statement end date.', ev: 'E-07' } ],
      summaryFoot: 'A second approver signs before anything syncs to the LOS' },
    screens: { num: '04 · The workbench', title: 'Every screen a credit team needs, from first sign-in to the LOS sync.', lead: 'Drop files on any screen. Every connected step has a manual entry and a bulk upload, so a broken sync never stops a case.', items: [
      { src: shots[0], title: 'Case workspace', body: 'Documents, authenticity and CIB for one applicant, with every signal tied to its evidence.' },
      { src: shots[1], title: 'Your own dashboard', body: 'Each role picks its metrics: approval rate, risk mix, turnaround, dead letters.' },
      { src: shots[2], title: 'Users and access', body: 'Create users by hand, set branch scope and approval limits. A second admin signs off.' },
      { src: shots[3], title: 'Field mapping', body: 'Map spreadsheet columns, PDF fields or LOS sync fields once and save it as a template.' } ] },
    setup: { num: '05 · Set it up with your LLM', title: 'Paste one prompt into the assistant your IT team already uses.', lead: 'It walks them through the install on your own server, one step at a time, and never suggests an offshore API.', steps: [
      { title: 'Server', body: 'Linux or Windows Server with Docker, RAM, disk and network' }, { title: 'Install', body: 'Clone, copy the .env, docker compose up' },
      { title: 'First admin', body: 'Two-person approval for users and roles' }, { title: 'Connect', body: 'LOS or CRM connector and the field mapping' },
      { title: 'Thresholds', body: 'CMSME checklist, CIB classes and the committee score' }, { title: 'Shadow mode', body: 'Three sample cases, nothing written back' },
      { title: 'Hand-off', body: 'What is left and who in the bank owns it' } ], copy: 'Copy prompt', copied: 'Copied' },
    roadmap: { num: '06 · Roadmap', title: 'Start in shadow mode. Earn the right to decide.', phases: [
      { phase: 'Phase 0', title: 'Groundwork', body: 'Design partner, issuer fingerprints for the top 10 banks, a frozen golden set.' },
      { phase: 'Phase 1', title: 'Shadow pilot', body: 'One product at one bank. No decision authority. Every case becomes a label.' },
      { phase: 'Phase 2', title: 'Decision support', body: 'Human sign-off, Bangla pack, Salesforce and Dataverse, maker-checker.' },
      { phase: 'Phase 3', title: 'Network', body: 'Shared fingerprint registry, CIB and bureau APIs, HA and air-gap kits.' } ] },
    cta: { title: 'Run it beside your current process.', body: 'We are looking for one bank or NBFI to pilot in shadow mode, and contributors who know Bangla OCR, PDF internals or LOS integrations.' },
    footer: { licence: 'Apache-2.0 · Design preview, not production software', mock: 'Mock data. Bank and business names are fictional.', credit: 'Designed by Tanzir Rahman · tanziro.com', storybook: 'Component library' },
  },
  bn: {
    nav: { how: 'যেভাবে কাজ করে', evidence: 'প্রমাণ', screens: 'স্ক্রিন', setup: 'সেটআপ', roadmap: 'রোডম্যাপ', github: 'GitHub-এ দেখুন', lang: 'English' },
    eyebrow: 'ওপেন সোর্স · Apache 2.0 · আপনার ডেটা সেন্টারেই চলে',
    title: 'ঋণ হওয়ার আগেই ধরুন সম্পাদিত স্টেটমেন্ট।',
    lead: 'LoanAssay আপনার ব্যাংকের নিজস্ব সার্ভারে এসএমই ঋণের ফাইল যাচাই করে। প্রতিটি নথিকে অন্য নথি ও তার ইস্যুকারীর সঙ্গে মিলিয়ে দেখে, তারপর ক্রেডিট অফিসারকে প্রমাণসহ একটি ঝুঁকি গ্রেড দেখায়।',
    ctaPrimary: 'আপনার LLM দিয়ে সেটআপ করুন', ctaSecondary: 'নমুনা কেস দেখুন',
    chips: ['নিজস্ব সার্ভারে মডেল', 'বাংলা + ইংরেজি', 'আপনার LOS-এ সিঙ্ক হয়'],
    docsLabel: 'বাংলাদেশের ঋণদাতারা যে নথি চান, সেগুলোই পড়ে', docs,
    problem: { num: '০১ · সমস্যা', title: 'শুধু পিক্সেল যাচাই করলে সবচেয়ে ব্যয়বহুল জালিয়াতিগুলোও পার পেয়ে যেত।', lead: 'সাম্প্রতিক ঘটনাগুলোতে ছিল জাল চুক্তি, অমিল নিরীক্ষিত হিসাব আর ভেতরের লোকের ছাপানো স্টেটমেন্ট। প্রতিটির জন্য আলাদা প্রতিরোধ দরকার।', cards: [
      { title: 'সম্পাদিত ফাইল', body: 'ব্যালান্স বদলানো, নাম পাল্টানো, ডেস্কটপ এডিটরে আবার সেভ করা পাতা। ফাইলের গঠন, ফন্ট আর হিসাবই এগুলো ধরিয়ে দেয়।', tag: 'গঠন · বিষয়বস্তু · পিক্সেল' },
      { title: 'উৎসেই জাল', body: 'যেখানে ইস্যু প্রক্রিয়া দুর্বল, সেখানকার লাইসেন্স ও সনদ। LoanAssay ইস্যুকারীর সঙ্গে মিলিয়ে দেখে: কিউআর কোড, আরজেএসসি স্বাক্ষর, আইসিএবি ডিভিএস কোড।', tag: 'উৎস · ইস্যুকারী যাচাই' },
      { title: 'আসল কাগজ, মিথ্যা তথ্য', body: 'কোর ব্যাংকিং থেকে সরাসরি ব্যাংক কর্মীর ছাপানো স্টেটমেন্ট। শুধু অন্য নথি আর অ্যাকাউন্টের লেনদেনের ধরনই অমিল দেখায়।', tag: 'নথি মিলিয়ে · লেনদেনের ধরন' } ] },
    how: { num: '০২ · একটি ফাইল যেভাবে এগোয়', title: 'আট ধাপ, এক সার্ভার, প্রতিটি ধাপের লগ থাকে।', steps: [
      { title: 'স্ক্যান', body: 'ভাইরাস স্ক্যান, ফাইলের ধরন, লুকানো লেখা পরিষ্কার' }, { title: 'শ্রেণিকরণ', body: 'স্টেটমেন্ট, লাইসেন্স, টিআইএন, সিআইবি, এনআইডি বা জমির কাগজ' },
      { title: 'পড়া', body: 'আগে টেক্সট লেয়ার; স্ক্যানের জন্য ছোট ভিশন মডেল' }, { title: 'যাচাই', body: 'ব্যালান্স, তারিখ, ফন্ট, সংশোধন, টেমপ্লেট' },
      { title: 'নিশ্চিতকরণ', body: 'কিউআর, স্বাক্ষর, ডিভিএস কোড, ব্যাংকের এনআইডি গেটওয়ে' }, { title: 'স্কোর', body: 'স্বচ্ছ মডেল, কঠোর নিয়মসহ' },
      { title: 'পর্যালোচনা', body: 'নির্দিষ্ট একজন অফিসার প্রতিটি সংকেত নিশ্চিত বা বাতিল করেন' }, { title: 'সিঙ্ক', body: 'দ্বিতীয় অনুমোদনের পর LOS-এ আউটবক্স' } ] },
    models: { num: '০৩ · মডেলের ভূমিকা কোথায়', title: 'মডেল পড়ে ও ব্যাখ্যা করে। সিদ্ধান্ত নেয় কোড, ইস্যুকারী আর নির্দিষ্ট একজন মানুষ।', stats: [
      { value: '97.43', body: 'PaddleOCR-VL-1.8-এর OmniDocBench স্কোর, ০.৯B-এর একটি ওপেন মডেল। Gemini 3 Pro-এর স্কোর ৯২.৯১।' },
      { value: '0.71', body: 'সম্পাদিত রসিদ ধরতে কোনো সাধারণ মাল্টিমোডাল LLM-এর সর্বোচ্চ AUC। বেশিরভাগই ০.৫-এর কাছে।' },
      { value: '0.10–0.34', body: 'নথিতে সরাসরি চালানো ১৪টি টেম্পার ডিটেক্টরের গড় পিক্সেল-F1।' } ],
      summaryTitle: 'কেসের সারাংশ', summaryMeta: 'নিজস্ব সার্ভারের মডেল · সূত্রহীন লাইন বাদ যায়', lines: [
      { text: 'নিরীক্ষিত টার্নওভার ৳ ৫.৮ কোটি, যা দুই স্টেটমেন্টের মোট জমার ২.৬ গুণ এবং এনবিআর রিটার্নের আয়ের ৪.৮ গুণ।', ev: 'E-12  E-14' },
      { text: 'ধলেশ্বরী স্টেটমেন্টে ১৫ থেকে ১৮ নভেম্বরের হিসাব মেলে না, আর পরের একটি সংশোধনে পাতা ২ নতুন করে লেখা হয়েছে।', ev: 'E-03' },
      { text: 'আবেদনের ৯ দিন আগে অ্যাকাউন্ট খোলা; স্টেটমেন্ট শেষ হওয়ার ৩ দিন আগে ৳ ৩৮ লাখ জমা।', ev: 'E-07' } ],
      summaryFoot: 'LOS-এ কিছু সিঙ্ক হওয়ার আগে দ্বিতীয় একজন অনুমোদন দেন' },
    screens: { num: '০৪ · ওয়ার্কবেঞ্চ', title: 'প্রথম সাইন-ইন থেকে LOS সিঙ্ক পর্যন্ত, ক্রেডিট টিমের দরকারি প্রতিটি স্ক্রিন।', lead: 'যেকোনো স্ক্রিনে ফাইল টেনে ছাড়ুন। প্রতিটি সংযুক্ত ধাপে হাতে এন্ট্রি আর একসঙ্গে আপলোডের ব্যবস্থা আছে, তাই সিঙ্ক বন্ধ হলেও কেস থামে না।', items: [
      { src: shots[0], title: 'কেস ওয়ার্কস্পেস', body: 'একজন আবেদনকারীর নথি, সত্যতা আর সিআইবি, প্রতিটি সংকেত তার প্রমাণের সঙ্গে যুক্ত।' },
      { src: shots[1], title: 'নিজের ড্যাশবোর্ড', body: 'প্রতিটি ভূমিকা নিজের মেট্রিক বেছে নেয়: অনুমোদনের হার, ঝুঁকির মিশ্রণ, সময়, আটকে থাকা বার্তা।' },
      { src: shots[2], title: 'ব্যবহারকারী ও অ্যাক্সেস', body: 'হাতে ব্যবহারকারী তৈরি করুন, শাখার পরিসর আর অনুমোদনের সীমা ঠিক করুন। দ্বিতীয় একজন অ্যাডমিন অনুমোদন দেন।' },
      { src: shots[3], title: 'ফিল্ড ম্যাপিং', body: 'স্প্রেডশিটের কলাম, পিডিএফের ফিল্ড বা LOS সিঙ্কের ফিল্ড একবার ম্যাপ করে টেমপ্লেট হিসেবে রাখুন।' } ] },
    setup: { num: '০৫ · আপনার LLM দিয়ে সেটআপ', title: 'আপনার আইটি টিম যে অ্যাসিস্ট্যান্ট ব্যবহার করে, তাতে একটি প্রম্পট পেস্ট করুন।', lead: 'এটি ধাপে ধাপে আপনার নিজস্ব সার্ভারে ইনস্টল করায়, আর কখনো বিদেশি এপিআই প্রস্তাব করে না। প্রম্পটটি ইংরেজিতে, যাতে যেকোনো LLM বুঝতে পারে।', steps: [
      { title: 'সার্ভার', body: 'Docker-সহ Linux বা Windows Server, র‍্যাম, ডিস্ক ও নেটওয়ার্ক' }, { title: 'ইনস্টল', body: 'ক্লোন, .env কপি, docker compose up' },
      { title: 'প্রথম অ্যাডমিন', body: 'ব্যবহারকারী ও ভূমিকার জন্য দুইজনের অনুমোদন' }, { title: 'সংযোগ', body: 'LOS বা CRM কানেক্টর আর ফিল্ড ম্যাপিং' },
      { title: 'সীমা', body: 'সিএমএসএমই চেকলিস্ট, সিআইবি শ্রেণি আর কমিটির স্কোর' }, { title: 'শ্যাডো মোড', body: 'তিনটি নমুনা কেস, কিছুই ফেরত লেখা হয় না' },
      { title: 'হস্তান্তর', body: 'কী বাকি আছে আর ব্যাংকে কে দায়িত্বে' } ], copy: 'প্রম্পট কপি করুন', copied: 'কপি হয়েছে' },
    roadmap: { num: '০৬ · রোডম্যাপ', title: 'শ্যাডো মোডে শুরু করুন। সিদ্ধান্তের অধিকার অর্জন করুন।', phases: [
      { phase: 'ধাপ ০', title: 'প্রস্তুতি', body: 'ডিজাইন পার্টনার, শীর্ষ ১০ ব্যাংকের ইস্যুকারী ফিঙ্গারপ্রিন্ট, একটি স্থির গোল্ডেন সেট।' },
      { phase: 'ধাপ ১', title: 'শ্যাডো পাইলট', body: 'এক ব্যাংকে এক পণ্য। সিদ্ধান্তের কোনো ক্ষমতা নেই। প্রতিটি কেস একটি লেবেল হয়।' },
      { phase: 'ধাপ ২', title: 'সিদ্ধান্ত সহায়তা', body: 'মানুষের অনুমোদন, বাংলা প্যাক, Salesforce ও Dataverse, মেকার-চেকার।' },
      { phase: 'ধাপ ৩', title: 'নেটওয়ার্ক', body: 'যৌথ ফিঙ্গারপ্রিন্ট রেজিস্ট্রি, সিআইবি ও ব্যুরো এপিআই, HA ও এয়ার-গ্যাপ কিট।' } ] },
    cta: { title: 'আপনার বর্তমান প্রক্রিয়ার পাশাপাশি চালান।', body: 'শ্যাডো মোডে পাইলট করার জন্য আমরা একটি ব্যাংক বা এনবিএফআই খুঁজছি, আর এমন অবদানকারী যারা বাংলা ওসিআর, পিডিএফের ভেতরের কাঠামো বা LOS ইন্টিগ্রেশন জানেন।' },
    footer: { licence: 'Apache-2.0 · ডিজাইন প্রিভিউ, প্রোডাকশন সফটওয়্যার নয়', mock: 'নমুনা ডেটা। ব্যাংক ও ব্যবসার নামগুলো কাল্পনিক।', credit: 'ডিজাইন: তানজির রহমান · tanziro.com', storybook: 'কম্পোনেন্ট লাইব্রেরি' },
  },
};
