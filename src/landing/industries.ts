import type { Fact } from './content';

export type Industry = 'document-intake' | 'policy-training' | 'brand-voice';
export type Team = { name: string; title: string; body: string; sample: string[]; tags: string[] };
type Heading = { num: string; title: string; lead: string };
export type IndustryPageContent = {
  slug: Industry;
  label: string;
  eyebrow: string;
  title: string;
  lead: string;
  badges: string[];
  tile: { sample: string[]; team: string; body: string };
  first: Heading;
  teams: Team[];
  second: Heading;
  steps: Fact[];
  third: Heading;
  facts: Fact[];
  cta: Fact;
};
export const industries: IndustryPageContent[] = [
  {
    slug: 'document-intake',
    label: 'Document intake',
    eyebrow: 'Document intake · finance, legal, healthcare, operations',
    title: 'Every invoice, contract and form, read and checked.',
    lead: 'LoanAssay turns the documents your team retypes into fields your systems can use. Each value links to its page, a named reviewer signs it off, and it all runs on your own servers.',
    badges: ['On your servers', 'Page-linked fields', 'Reviewer sign-off'],
    tile: {
      sample: ['Invoice', 'Contract', 'Claim form'],
      team: 'Finance, legal, healthcare and operations',
      body: 'Invoices, contracts and forms, read into checked fields.',
    },
    first: {
      num: '01 · By team',
      title: 'One intake for four kinds of team.',
      lead: 'Pick the documents your team handles today. The same engine reads them, checks them and records who approved each value.',
    },
    teams: [
      {
        name: 'Finance',
        title: 'Invoices and receipts',
        body: 'Match totals to line items and purchase orders before they reach your ERP.',
        sample: ['invoice-0417.pdf', 'receipt-cafe.jpg', 'po-2291.pdf'],
        tags: ['Supplier', 'Total', 'VAT', 'Due date'],
      },
      {
        name: 'Legal',
        title: 'Contracts and amendments',
        body: 'Pull parties, dates, renewal terms and caps into your contract register.',
        sample: ['msa-harbor.pdf', 'nda-v3.docx', 'amendment-2.pdf'],
        tags: ['Parties', 'Term', 'Renewal', 'Cap'],
      },
      {
        name: 'Healthcare',
        title: 'Referrals and claim forms',
        body: 'Read patient forms on site, so records stay inside your network.',
        sample: ['referral-1182.pdf', 'claim-form.pdf', 'lab-request.jpg'],
        tags: ['Patient ID', 'Provider', 'Procedure', 'Date'],
      },
      {
        name: 'Operations',
        title: 'Delivery notes and orders',
        body: 'Check what arrived against what was ordered, line by line.',
        sample: ['dn-5512.pdf', 'po-5512.pdf', 'grn-week50.xlsx'],
        tags: ['Order no.', 'Items', 'Quantity', 'Received'],
      },
    ],
    second: {
      num: '02 · How it works',
      title: 'Drop files in. Get checked fields out.',
      lead: 'Each value shows the page it came from and how sure the reader is. Anything unsure goes to a person before it reaches your system.',
    },
    steps: [
      ['1 · Drop', 'A folder, an inbox or a scan'],
      ['2 · Read and check', 'Fields with their source page'],
      ['3 · Sign off', 'A named person approves'],
    ],
    third: {
      num: '03 · Deployment',
      title: 'Runs where your data already lives.',
      lead: 'Install it in your data centre or private cloud. Documents are read on your own machines and are not sent to an outside AI service.',
    },
    facts: [
      ['On-prem or private cloud', 'Works without internet access once it is installed.'],
      ['Every change recorded', 'Who read, edited and approved each value, with the time.'],
      ['Fits your systems', 'Send fields out as CSV, JSON or through an API.'],
    ],
    cta: [
      'Try it on a week of your own documents.',
      'Pick one document type. We run it beside your current process and measure accuracy on a labelled sample before anyone relies on it.',
    ],
  },
  {
    slug: 'policy-training',
    label: 'Policy training',
    eyebrow: 'Policy training · HR and compliance',
    title: 'Turn any policy into training people finish.',
    lead: 'Upload a policy PDF. LoanAssay writes short quizzes from its clauses, Compliance approves them, staff take them in Bangla or English, and each pass issues a certificate.',
    badges: ['Every question cites its clause', 'Bangla and English', 'Certificate on pass'],
    tile: {
      sample: ['Quiz', 'Certificate', 'Completion'],
      team: 'HR and compliance',
      body: 'Any policy becomes a short course with a quiz and a record.',
    },
    first: {
      num: '01 · Courses',
      title: 'Any policy your staff must know.',
      lead: 'Upload the PDF you train on today. Each question is written from one clause and cites it, and Compliance approves the quiz before anyone sees it.',
    },
    teams: [
      {
        name: 'HR',
        title: 'Code of conduct',
        body: 'Gifts, conflicts of interest and how to speak up.',
        sample: ['code-of-conduct.pdf · § 3.1', 'Gifts above a set value must be declared.'],
        tags: ['10 questions · 12 min'],
      },
      {
        name: 'Compliance',
        title: 'Anti-bribery',
        body: 'What counts as a bribe, and who to tell.',
        sample: ['anti-bribery.pdf · § 4.2', 'Facilitation payments are not allowed.'],
        tags: ['8 questions · 10 min'],
      },
      {
        name: 'IT and security',
        title: 'Data protection',
        body: 'Customer data, passwords and phishing.',
        sample: ['data-protection.pdf · § 3.4', 'Customer lists stay on approved drives.'],
        tags: ['8 questions · 10 min'],
      },
      {
        name: 'Operations',
        title: 'Health and safety',
        body: 'Site rules, incident reports and first aid.',
        sample: ['site-safety.pdf · § 5.2', 'Report any injury within 24 hours.'],
        tags: ['12 questions · 15 min'],
      },
    ],
    second: {
      num: '02 · Who sees what',
      title: 'Staff learn, managers follow up, Compliance has the proof.',
      lead: 'Each person sees only their part. Reminders go to the people who have not finished, and the record is ready when the auditor asks.',
    },
    steps: [
      ['Staff', 'Short quizzes on any phone'],
      ['Managers', 'Who has finished, by team'],
      ['Compliance', 'A record for the auditor'],
    ],
    third: {
      num: '03 · Built for regulated teams',
      title: 'Your policy, your servers, your record.',
      lead: 'Quizzes come from your own documents, not from the open internet. Answers and certificates stay in your systems.',
    },
    facts: [
      ['Every question cites its clause', 'Staff and auditors can see exactly where an answer comes from.'],
      ['Bangla and English', 'Each quiz is offered in both, with the same questions.'],
      ['Runs on your servers', 'Install it on-prem or in your private cloud.'],
    ],
    cta: [
      'Start with one policy.',
      'Upload the policy you train on today. Compliance reviews the draft quiz, then staff get a link on their phone.',
    ],
  },
  {
    slug: 'brand-voice',
    label: 'Brand voice',
    eyebrow: 'Brand voice · marketing and publishing',
    title: 'Write in your voice. Publish what an editor approved.',
    lead: 'LoanAssay drafts posts, emails and articles from your brief and your style guide. It flags words you never use and claims that need a source, and nothing leaves until a named editor approves it.',
    badges: ['Your style guide', 'Claims flagged', 'Editor approval'],
    tile: {
      sample: ['Draft', 'Voice check', 'Approval'],
      team: 'Marketing and publishing',
      body: 'Drafts in your voice, checked, and approved by an editor.',
    },
    first: {
      num: '01 · Who it is for',
      title: 'For teams that publish every week.',
      lead: 'Load your style guide once. Every draft is checked against it before a person reads it, so editors spend their time on ideas, not on fixing words.',
    },
    teams: [
      {
        name: 'Marketing',
        title: 'Campaign posts and emails',
        body: 'One brief becomes a post for each channel, in your voice.',
        sample: ['LinkedIn · 180 words', 'Email · subject and 120 words', 'Facebook · 60 words'],
        tags: ['Words we avoid', 'Claims', 'Length'],
      },
      {
        name: 'Publishing',
        title: 'Articles and newsletters',
        body: 'Drafts follow your house style before an editor reads them.',
        sample: ['Article · 900 words', 'Newsletter · 4 items', 'Headline · 3 options'],
        tags: ['House style', 'Headlines', 'Links'],
      },
      {
        name: 'Agencies',
        title: 'A voice for each client',
        body: 'Each client gets its own style guide, so voices never mix.',
        sample: ['Client A · guide v3', 'Client B · guide v1', 'Client C · guide v2'],
        tags: ['Per-client voice', 'Tone'],
      },
      {
        name: 'Communications',
        title: 'Press releases and statements',
        body: 'Facts and quotes are checked against sources you have approved.',
        sample: ['Press release · 1 page', 'Quote · needs sign-off', 'Statement · 2 paragraphs'],
        tags: ['Quotes', 'Facts', 'Legal words'],
      },
    ],
    second: {
      num: '02 · How approvals work',
      title: 'From brief to approved copy in four steps.',
      lead: 'Writers stay in charge of the words. LoanAssay drafts and checks, and a named editor decides what goes out.',
    },
    steps: [
      ['1 · Brief', 'Say what you need'],
      ['2 · Draft', 'Written in your voice'],
      ['3 · Check', 'Against your rules'],
      ['4 · Approve', 'A named editor signs off'],
    ],
    third: {
      num: '03 · You stay in control',
      title: 'Nothing goes out on its own.',
      lead: 'LoanAssay exports approved text. Your team still posts it, so a draft can never reach the public without a person.',
    },
    facts: [
      [
        'Your style guide stays private',
        'It runs on your own servers, and your guide is not used to train anyone else’s model.',
      ],
      ['Every edit recorded', 'See who drafted, changed and approved each line.'],
      ['Editors decide', 'Drafts wait until a named editor approves them.'],
    ],
    cta: [
      'Bring one brief and your style guide.',
      'Try a week of drafts beside your current process. Your editors decide what is good enough to publish.',
    ],
  },
];
