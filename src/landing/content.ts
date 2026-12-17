/* Landing page copy in English and Bangla. It follows the L1 and L2 landing frames on the Assay v2 Figma page.
   Bangla needs a native read before launch. The setup prompt stays in English so any LLM reads the commands the same way. */

export type Locale = 'en' | 'bn';

export const SETUP_PROMPT = `Help our bank’s IT team install and validate LoanAssay from https://github.com/tanzir71/loanassay. Follow the current README.md and OPERATIONS.md. Use local commands, keep records and models on our server and never request passwords, QR seeds, customer files or keys in chat.
1. Check our OS, Docker Compose, free space, network and backup plan. Inspect existing installations first. Preserve every existing .env, volume, key and database. Use a separate project and port for training if needed.
2. Clone main and enter loanassay. For a new site copy .env.example to .env and set PUBLIC_URL, BANK_NAME and SITE_NAME locally. Start with docker compose up -d --build. Wait for docker compose ps and GET /api/info to show a healthy workspace. Keep the loopback binding or configure the bank’s HTTPS reverse proxy.
3. On a fresh isolated training installation use docker compose exec workspace python -m server.init --sample. For a new bank use the documented two-admin initializer instead. Have each user enrol their own authenticator locally. Check independent approvals.
4. Begin without any connectors or model server. Run docker compose exec workspace python -m server.doctor for an isolated import, reconciliation, audit and restore test. Use Manual sync → Get template and Bulk upload in training. Import three fictional applications with unique IDs, names, products, amounts and branches. Map columns, correct errors and verify the case count. Confirm that reimporting does not duplicate records.
5. Check the CMSME checklist, CIB thresholds and referral rules. Review a case as maker and checker, export the queue CSV and review JSON, reconcile by ID and inspect the audit log. Keep shadow mode on. Document how to repeat this manual sync during an outage.
6. Test the enabled modules with samples. Verify the backup and restore procedure in isolation. Only configure an internal model or LOS if specifically requested. Report the working URL, test results, remaining gaps and owners. Use synthetic data until bank validation.`;


type RetailCopy = {
  num: string; title: string; lead: string;
  phones: { src: string; alt: string }[];
  points: { title: string; body: string }[];
  checksTitle: string; checksMeta: string;
  checks: { title: string; detail: string; tone: 'pass' | 'warn' }[];
  note: string;
};

type Section = {num:string;title:string;lead:string}
export type Fact = [string,string]
const invoice = {
 heading:'Extracted fields', summary:'6 fields · 1 to review', auditTitle:'Audit trail', caption:'invoice · scanned PDF · 3 pages',
 fields:[
 ['Supplier','Meghna Agro Ltd','p.1 · 99%'],['Invoice no.','INV-2026-0417','p.1 · 99%'],['Invoice date','12 Nov 2026','p.1 · 98%'],['Total','৳ 4,86,200','p.1 · sums match'],['Supplier BIN','000123456-0101','p.1 · register?'],['Payment due','30 days','p.2 · 96%']],
 audit:[['10:02','Read 3 pages, 6 fields found'],['10:02','Line items add up to the total'],['10:05','BIN sent for a register check'],['10:11','Approved by R. Ahmed, checker']],
 chips:['Invoices','Loan applications','KYC forms','NID','TIN certificates','Trade licences','Bank statements'], serverMeta:'on-prem · air-gap · LOS sync'
}
const pack={
 phone:'Bank loan · SME', company:'Meghna Agro Ltd', button:'Export intake pack', items:[['Trade licence','2 pages · 99%'],['NID · both owners','4 pages · 97%'],['TIN certificate','1 page · 99%'],['Bank statement · 12 mo','5 pages · 96%'],['Rental deed','2 pages · 98%'],['Audited accounts','Needed before upload']],
 links:[['share sheet · USB','no internet'],['drop on intake','hashes checked']],heading:'Intake pack',sealed:'Sealed on the phone',
 files:[['PDF','loan-pack.pdf','14 pages · contents page'],['JSON','manifest.json','fields, hashes, checklist']],
 manifest:[['checklist','bank_loan_sme v3'],['pages','14'],['ocr','bn + en · 0.97 avg'],['sha256','per page · 9f3a…c21e'],['captured','17 Dec 2026 · 10:41']],
 newCase:'LoanAssay · new case',matched:'7 of 8 documents matched',missing:'Audited accounts missing',stats:[['Pages','14'],['Hashes','all match'],['Captured by','Branch 12 · officer']]
}
const aml={
 policy:'AML policy · v4 · 38 pages',clause:'Cash deposits above ৳10 lakh need a source-of-funds note on file.',sections:['§ 3.1','§ 4.2','§ 5.4','§ 6.0'],
 course:'AML basics',number:'Question 3 of 8',question:'A customer deposits ৳12 lakh in cash. What must the officer record?',answers:['Nothing, it is under the limit','A source-of-funds note','Only the customer’s NID'],source:'From policy § 4.2 · approved by Compliance',
 completion:'Completion by branch',due:'AML basics · due 31 Dec',count:'of 214 staff',units:{Motijheel:96,Gulshan:88,Chattogram:72,Sylhet:54},
 award:'Certificate',titleOnCard:'AML basics 2026',person:'Nusrat Jahan',position:'Officer · Gulshan',score:'Passed 9 of 10',valid:'Valid to Dec 2027'
}

export type Copy = {
 addOn:string;
 intake: Section & typeof invoice & {server:string; privacy:string;reads:string};
 capture: Section & typeof pack & {facts:Fact[]};
 training:Section & typeof aml & {footnote:string};

  nav: { how: string; retail:string; solutions:string; industries:string; evidence: string; screens: string; setup: string; roadmap: string; github: string; lang: string };
  eyebrow: string; title: string; lead: string; ctaPrimary: string; ctaSecondary: string; chips: string[];
  docsLabel: string; docs: { en: string; bn: string }[];
  problem: { num: string; title: string; lead: string; cards: { title: string; body: string; tag: string }[] };
  how: { num: string; title: string; steps: { title: string; body: string }[] };
  retail:RetailCopy;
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
const phoneShots = ['R3-get-app-and-export', 'R4-upload-export', 'R6-offer'].map((n) => `${base}screens/${n}.png`);
/* Mock UI text inside the file-check card stays in English in both locales, like the other mock data on this page. */
const retailChecks: RetailCopy['checks'] = [
  { title: 'Matches the Bengal Ledger CSV format', detail: 'Expected columns and date format · 1,486 rows', tone: 'pass' },
  { title: 'Covers the 12 months asked for', detail: '1 Jan to 31 Dec 2026', tone: 'pass' },
  { title: 'Salary matches the bank statement', detail: '6 of 6 overlapping months within 1%', tone: 'pass' },
  { title: 'Fewer SMS in August', detail: 'SMS on 14 of 31 days · phone change, or messages deleted', tone: 'warn' },
];
export const REPO_URL = 'https://github.com/tanzir71/loanassay';

export const copy: Record<Locale, Copy> = {
  en: {
    addOn:'Add-on',
    intake:{...invoice,num:'06 · Document intake',title:'Any bank file in. Checked, structured data out.',lead:'Invoices, KYC packs and loan forms become fields your LOS can use. Every value points to its page, and a named reviewer signs it off.',server:'Runs on your server',privacy:'No document leaves the bank.',reads:'Reads at launch'},
    capture:{...pack,num:'07 · Branch capture · with Rosid',title:'Scan at the branch. No signal needed.',lead:'Rosid, our offline Android scanner, walks staff through the loan checklist and hands LoanAssay one sealed intake pack.',facts:[['Bangla and English OCR on the phone','Uncertain words are flagged for the officer, not guessed.'],['Each page hashed at capture','LoanAssay rejects a pack whose pages changed after the scan.'],['Gaps caught at the counter','The checklist shows what is missing before the customer leaves.']]},
    training:{...aml,num:'08 · Policy training',title:'Turn a policy PDF into a quiz every branch finishes.',lead:'Upload the AML or credit policy. Staff take short quizzes in Bangla or English, managers see who has finished, and each pass issues a certificate.',footnote:'Each question cites its clause. Compliance approves every quiz before staff see it.'},
    nav: { how: 'How it works',retail:'Retail loans',solutions:'Solutions',industries:'Industries', evidence: 'Evidence', screens: 'Screens', setup: 'Set up', roadmap: 'Roadmap', github: 'View on GitHub', lang: 'বাংলা' },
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
    retail: { num: '03 · Small retail loans', title: 'Small personal and wedding loans, checked against how money actually moves.',
      lead: 'For a personal, wedding or other small loan, applicants open a link the bank sends, add NID, a selfie and a salary statement, and can upload a CSV from Bengal Ledger, an offline app that turns bank and wallet SMS into a ledger. LoanAssay checks the file against the statement before an officer confirms the offer.',
      phones: [{ src: phoneShots[0], alt: 'Get Bengal Ledger and export a CSV' }, { src: phoneShots[1], alt: 'Check the file before sending' }, { src: phoneShots[2], alt: 'The offer' }],
      points: [
        { title: 'Sent by link', body: 'Opens in the phone browser as a web app. Nothing to install from the bank.' },
        { title: 'The applicant’s own export', body: 'Bengal Ledger works offline. The applicant picks the months and uploads the CSV.' },
        { title: 'Checked, not trusted', body: 'Format, months covered, statement match, signs of editing and reuse.' },
        { title: 'An officer confirms', body: 'The score suggests an offer. A named officer decides.' } ],
      checksTitle: 'Can we rely on this file?', checksMeta: '7 checks · 6 pass · 1 to review', checks: retailChecks,
      note: 'Concept in design. Skipping the file keeps the documents-only path.' },
    models: { num: '04 · Where the models fit', title: 'Models read and explain. Code, issuers and a named person decide.', stats: [
      { value: '97.43', body: 'OmniDocBench score of PaddleOCR-VL-1.8, a 0.9B open model. Gemini 3 Pro scores 92.91.' },
      { value: '0.71', body: 'Best AUC any general multimodal LLM reached at spotting edited receipts. Most sat near 0.5.' },
      { value: '0.10–0.34', body: 'Mean pixel-F1 of 14 tamper detectors run zero-shot on documents.' } ],
      summaryTitle: 'Case summary', summaryMeta: 'on-prem model · uncited lines are dropped', lines: [
      { text: 'Audited turnover of ৳ 5.8 crore is 2.6× the credits across both statements and 4.8× the income on the NBR return.', ev: 'E-12  E-14' },
      { text: 'The Dhaleshwari statement does not reconcile between 15 and 18 November, and a later revision rewrote page 2.', ev: 'E-03' },
      { text: 'The account opened 9 days before the application; ৳ 38 lakh arrived 3 days before the statement end date.', ev: 'E-07' } ],
      summaryFoot: 'A second approver signs before anything syncs to the LOS' },
    screens: { num: '05 · The workbench', title: 'Every screen a credit team needs, from first sign-in to the LOS sync.', lead: 'Drop files on any screen. Every connected step has a manual entry and a bulk upload, so a broken sync never stops a case.', items: [
      { src: shots[0], title: 'Case workspace', body: 'Documents, authenticity and CIB for one applicant, with every signal tied to its evidence.' },
      { src: shots[1], title: 'Your own dashboard', body: 'Each role picks its metrics: approval rate, risk mix, turnaround, dead letters.' },
      { src: shots[2], title: 'Users and access', body: 'Create users by hand, set branch scope and approval limits. A second admin signs off.' },
      { src: shots[3], title: 'Field mapping', body: 'Map spreadsheet columns, PDF fields or LOS sync fields once and save it as a template.' } ] },
    setup: { num: '09 · Set it up with your LLM', title: 'Paste one prompt into the assistant your IT team already uses.', lead: 'It walks them through the install on your own server, one step at a time, and never suggests an offshore API.', steps: [
      { title: 'Server', body: 'Linux or Windows Server with Docker, RAM, disk and network' }, { title: 'Install', body: 'Clone, copy the .env, docker compose up' },
      { title: 'First admin', body: 'Two-person approval for users and roles' }, { title: 'Connect', body: 'LOS or CRM connector and the field mapping' },
      { title: 'Thresholds', body: 'CMSME checklist, CIB classes and the committee score' }, { title: 'Shadow mode', body: 'Three sample cases, nothing written back' },
      { title: 'Hand-off', body: 'What is left and who in the bank owns it' } ], copy: 'Copy prompt', copied: 'Copied' },
    roadmap: { num: '10 · Roadmap', title: 'Start in shadow mode. Earn the right to decide.', phases: [
      { phase: 'Phase 0', title: 'Groundwork', body: 'Design partner, issuer fingerprints for the top 10 banks, a frozen golden set.' },
      { phase: 'Phase 1', title: 'Shadow pilot', body: 'One product at one bank. No decision authority. Every case becomes a label.' },
      { phase: 'Phase 2', title: 'Decision support', body: 'Human sign-off, Bangla pack, Salesforce and Dataverse, maker-checker.' },
      { phase: 'Phase 3', title: 'Network', body: 'Shared fingerprint registry, CIB and bureau APIs, HA and air-gap kits.' } ] },
    cta: { title: 'Run it beside your current process.', body: 'We are looking for one bank or NBFI to pilot in shadow mode, and contributors who know Bangla OCR, PDF internals or LOS integrations.' },
    footer: { licence: 'Apache-2.0 · Design preview, not production software', mock: 'Mock data. Bank and business names are fictional.', credit: 'Designed by Tanzir Rahman · tanziro.com', storybook: 'Component library' },
  },
  bn: {
    addOn:'অ্যাড-অন',
    intake:{...invoice,num:'০৬ · ডকুমেন্ট গ্রহণ',title:'যেকোনো ব্যাংক ফাইল দিন, পান যাচাই করা ও সাজানো তথ্য।',lead:'ইনভয়েস, KYC প্যাক আর ঋণের ফর্ম হয়ে যায় এমন ফিল্ড, যা আপনার LOS সরাসরি ব্যবহার করতে পারে। প্রতিটি মান তার পৃষ্ঠা দেখায়, আর একজন নির্দিষ্ট রিভিউয়ার তা অনুমোদন করেন।',server:'আপনার সার্ভারেই চলে',privacy:'কোনো ডকুমেন্ট ব্যাংকের বাইরে যায় না।',reads:'শুরুতেই পড়তে পারে'},
    capture:{...pack,num:'০৭ · শাখায় স্ক্যান · Rosid দিয়ে',title:'শাখাতেই স্ক্যান করুন। নেটওয়ার্ক লাগবে না।',lead:'Rosid, আমাদের অফলাইন অ্যান্ড্রয়েড স্ক্যানার, কর্মীদের ঋণের চেকলিস্ট ধরে এগিয়ে নেয় এবং LoanAssay-কে একটি সিল করা ইনটেক প্যাক দেয়।',facts:[['ফোনেই বাংলা ও ইংরেজি OCR।','অনিশ্চিত শব্দ অফিসারকে দেখানো হয়, আন্দাজ করা হয় না।'],['স্ক্যানের সময়ই প্রতিটি পৃষ্ঠার হ্যাশ।','স্ক্যানের পরে পৃষ্ঠা বদলালে LoanAssay প্যাকটি ফেরত দেয়।'],['কাউন্টারেই ঘাটতি ধরা পড়ে।','গ্রাহক যাওয়ার আগেই চেকলিস্ট দেখায় কী বাকি আছে।']]},
    training:{...aml,num:'০৮ · নীতিমালা প্রশিক্ষণ',title:'নীতিমালার PDF থেকে কুইজ, যা প্রতিটি শাখা শেষ করে।',lead:'AML বা ঋণ নীতিমালা আপলোড করুন। কর্মীরা বাংলা বা ইংরেজিতে ছোট কুইজ দেন, ব্যবস্থাপকেরা দেখেন কে শেষ করেছেন, আর প্রতিটি পাসে একটি সনদ তৈরি হয়।',footnote:'প্রতিটি প্রশ্নে তার ধারা উল্লেখ থাকে। কর্মীদের কাছে যাওয়ার আগে কমপ্লায়েন্স প্রতিটি কুইজ অনুমোদন করে।'},
    nav: { how: 'যেভাবে কাজ করে',retail:'খুচরা ঋণ',solutions:'সমাধান',industries:'শিল্পখাত', evidence: 'প্রমাণ', screens: 'স্ক্রিন', setup: 'সেটআপ', roadmap: 'রোডম্যাপ', github: 'GitHub-এ দেখুন', lang: 'English' },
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
    retail: { num: '০৩ · ছোট খুচরা ঋণ', title: 'ব্যক্তিগত বা বিয়ের মতো ছোট ঋণ, টাকা আসলে কীভাবে চলে তার সঙ্গে মিলিয়ে যাচাই।',
      lead: 'ব্যক্তিগত, বিয়ে বা অন্য ছোট ঋণের জন্য আবেদনকারী ব্যাংকের পাঠানো লিংক খোলেন, এনআইডি, সেলফি আর বেতনের স্টেটমেন্ট দেন, চাইলে Bengal Ledger থেকে একটি CSV আপলোড করেন। Bengal Ledger একটি অফলাইন অ্যাপ, যা ব্যাংক ও ওয়ালেটের এসএমএস থেকে হিসাবের খাতা বানায়। অফিসার অফার নিশ্চিত করার আগে LoanAssay ফাইলটি স্টেটমেন্টের সঙ্গে মিলিয়ে দেখে।',
      phones: [{ src: phoneShots[0], alt: 'Bengal Ledger নিয়ে CSV এক্সপোর্ট' }, { src: phoneShots[1], alt: 'পাঠানোর আগে ফাইল যাচাই' }, { src: phoneShots[2], alt: 'অফার' }],
      points: [
        { title: 'লিংকে পাঠানো', body: 'ফোনের ব্রাউজারে ওয়েব অ্যাপ হিসেবে খোলে। ব্যাংকের কিছু ইনস্টল করতে হয় না।' },
        { title: 'আবেদনকারীর নিজের এক্সপোর্ট', body: 'Bengal Ledger অফলাইনে চলে। আবেদনকারী মাস বেছে নিয়ে CSV আপলোড করেন।' },
        { title: 'বিশ্বাস নয়, যাচাই', body: 'ফরম্যাট, কত মাস, স্টেটমেন্টের সঙ্গে মিল, সম্পাদনার চিহ্ন আর আগে ব্যবহার হয়েছে কি না।' },
        { title: 'অফিসার নিশ্চিত করেন', body: 'স্কোর একটি অফার প্রস্তাব করে। সিদ্ধান্ত নেন নির্দিষ্ট একজন অফিসার।' } ],
      checksTitle: 'এই ফাইলের ওপর কি ভরসা করা যায়?', checksMeta: '7 checks · 6 pass · 1 to review', checks: retailChecks,
      note: 'ডিজাইন পর্যায়ের ধারণা। ফাইল না দিলেও শুধু নথি দিয়ে আবেদন করা যায়।' },
    models: { num: '০৪ · মডেলের ভূমিকা কোথায়', title: 'মডেল পড়ে ও ব্যাখ্যা করে। সিদ্ধান্ত নেয় কোড, ইস্যুকারী আর নির্দিষ্ট একজন মানুষ।', stats: [
      { value: '97.43', body: 'PaddleOCR-VL-1.8-এর OmniDocBench স্কোর, ০.৯B-এর একটি ওপেন মডেল। Gemini 3 Pro-এর স্কোর ৯২.৯১।' },
      { value: '0.71', body: 'সম্পাদিত রসিদ ধরতে কোনো সাধারণ মাল্টিমোডাল LLM-এর সর্বোচ্চ AUC। বেশিরভাগই ০.৫-এর কাছে।' },
      { value: '0.10–0.34', body: 'নথিতে সরাসরি চালানো ১৪টি টেম্পার ডিটেক্টরের গড় পিক্সেল-F1।' } ],
      summaryTitle: 'কেসের সারাংশ', summaryMeta: 'নিজস্ব সার্ভারের মডেল · সূত্রহীন লাইন বাদ যায়', lines: [
      { text: 'নিরীক্ষিত টার্নওভার ৳ ৫.৮ কোটি, যা দুই স্টেটমেন্টের মোট জমার ২.৬ গুণ এবং এনবিআর রিটার্নের আয়ের ৪.৮ গুণ।', ev: 'E-12  E-14' },
      { text: 'ধলেশ্বরী স্টেটমেন্টে ১৫ থেকে ১৮ নভেম্বরের হিসাব মেলে না, আর পরের একটি সংশোধনে পাতা ২ নতুন করে লেখা হয়েছে।', ev: 'E-03' },
      { text: 'আবেদনের ৯ দিন আগে অ্যাকাউন্ট খোলা; স্টেটমেন্ট শেষ হওয়ার ৩ দিন আগে ৳ ৩৮ লাখ জমা।', ev: 'E-07' } ],
      summaryFoot: 'LOS-এ কিছু সিঙ্ক হওয়ার আগে দ্বিতীয় একজন অনুমোদন দেন' },
    screens: { num: '০৫ · ওয়ার্কবেঞ্চ', title: 'প্রথম সাইন-ইন থেকে LOS সিঙ্ক পর্যন্ত, ক্রেডিট টিমের দরকারি প্রতিটি স্ক্রিন।', lead: 'যেকোনো স্ক্রিনে ফাইল টেনে ছাড়ুন। প্রতিটি সংযুক্ত ধাপে হাতে এন্ট্রি আর একসঙ্গে আপলোডের ব্যবস্থা আছে, তাই সিঙ্ক বন্ধ হলেও কেস থামে না।', items: [
      { src: shots[0], title: 'কেস ওয়ার্কস্পেস', body: 'একজন আবেদনকারীর নথি, সত্যতা আর সিআইবি, প্রতিটি সংকেত তার প্রমাণের সঙ্গে যুক্ত।' },
      { src: shots[1], title: 'নিজের ড্যাশবোর্ড', body: 'প্রতিটি ভূমিকা নিজের মেট্রিক বেছে নেয়: অনুমোদনের হার, ঝুঁকির মিশ্রণ, সময়, আটকে থাকা বার্তা।' },
      { src: shots[2], title: 'ব্যবহারকারী ও অ্যাক্সেস', body: 'হাতে ব্যবহারকারী তৈরি করুন, শাখার পরিসর আর অনুমোদনের সীমা ঠিক করুন। দ্বিতীয় একজন অ্যাডমিন অনুমোদন দেন।' },
      { src: shots[3], title: 'ফিল্ড ম্যাপিং', body: 'স্প্রেডশিটের কলাম, পিডিএফের ফিল্ড বা LOS সিঙ্কের ফিল্ড একবার ম্যাপ করে টেমপ্লেট হিসেবে রাখুন।' } ] },
    setup: { num: '০৯ · আপনার LLM দিয়ে সেটআপ', title: 'আপনার আইটি টিম যে অ্যাসিস্ট্যান্ট ব্যবহার করে, তাতে একটি প্রম্পট পেস্ট করুন।', lead: 'এটি ধাপে ধাপে আপনার নিজস্ব সার্ভারে ইনস্টল করায়, আর কখনো বিদেশি এপিআই প্রস্তাব করে না। প্রম্পটটি ইংরেজিতে, যাতে যেকোনো LLM বুঝতে পারে।', steps: [
      { title: 'সার্ভার', body: 'Docker-সহ Linux বা Windows Server, র‍্যাম, ডিস্ক ও নেটওয়ার্ক' }, { title: 'ইনস্টল', body: 'ক্লোন, .env কপি, docker compose up' },
      { title: 'প্রথম অ্যাডমিন', body: 'ব্যবহারকারী ও ভূমিকার জন্য দুইজনের অনুমোদন' }, { title: 'সংযোগ', body: 'LOS বা CRM কানেক্টর আর ফিল্ড ম্যাপিং' },
      { title: 'সীমা', body: 'সিএমএসএমই চেকলিস্ট, সিআইবি শ্রেণি আর কমিটির স্কোর' }, { title: 'শ্যাডো মোড', body: 'তিনটি নমুনা কেস, কিছুই ফেরত লেখা হয় না' },
      { title: 'হস্তান্তর', body: 'কী বাকি আছে আর ব্যাংকে কে দায়িত্বে' } ], copy: 'প্রম্পট কপি করুন', copied: 'কপি হয়েছে' },
    roadmap: { num: '১০ · রোডম্যাপ', title: 'শ্যাডো মোডে শুরু করুন। সিদ্ধান্তের অধিকার অর্জন করুন।', phases: [
      { phase: 'ধাপ ০', title: 'প্রস্তুতি', body: 'ডিজাইন পার্টনার, শীর্ষ ১০ ব্যাংকের ইস্যুকারী ফিঙ্গারপ্রিন্ট, একটি স্থির গোল্ডেন সেট।' },
      { phase: 'ধাপ ১', title: 'শ্যাডো পাইলট', body: 'এক ব্যাংকে এক পণ্য। সিদ্ধান্তের কোনো ক্ষমতা নেই। প্রতিটি কেস একটি লেবেল হয়।' },
      { phase: 'ধাপ ২', title: 'সিদ্ধান্ত সহায়তা', body: 'মানুষের অনুমোদন, বাংলা প্যাক, Salesforce ও Dataverse, মেকার-চেকার।' },
      { phase: 'ধাপ ৩', title: 'নেটওয়ার্ক', body: 'যৌথ ফিঙ্গারপ্রিন্ট রেজিস্ট্রি, সিআইবি ও ব্যুরো এপিআই, HA ও এয়ার-গ্যাপ কিট।' } ] },
    cta: { title: 'আপনার বর্তমান প্রক্রিয়ার পাশাপাশি চালান।', body: 'শ্যাডো মোডে পাইলট করার জন্য আমরা একটি ব্যাংক বা এনবিএফআই খুঁজছি, আর এমন অবদানকারী যারা বাংলা ওসিআর, পিডিএফের ভেতরের কাঠামো বা LOS ইন্টিগ্রেশন জানেন।' },
    footer: { licence: 'Apache-2.0 · ডিজাইন প্রিভিউ, প্রোডাকশন সফটওয়্যার নয়', mock: 'নমুনা ডেটা। ব্যাংক ও ব্যবসার নামগুলো কাল্পনিক।', credit: 'ডিজাইন: তানজির রহমান · tanziro.com', storybook: 'কম্পোনেন্ট লাইব্রেরি' },
  },
};
