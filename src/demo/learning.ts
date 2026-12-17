import type { School } from '../app/Training';
import { maker, checker, now } from './portfolio';
type Course = School['quizzes'][number];
type Completion = {
  feedback: { source: unknown; correct: number }[];
  score: number;
  passed: boolean;
  code: string;
};
type Assignment = {
  id: string;
  quiz: string;
  type: 'person' | 'role' | 'unit';
  target: string;
  due: string;
  passMark: number;
  notice?: number;
};
const members = [
  { person: maker, role: 'Maker', name: 'Demo Maker', unit: 'Gulshan' },
  { person: checker, role: 'Checker', name: 'Demo Checker', unit: 'Motijheel' },
];
const title = 'Sample · Independent review';
function sample(): Course {
  const source = { id: '1.2', text: 'A different checker must sign the reviewed file.', page: 1 };
  return {
    id: 'approved',
    policy: 'policy',
    title,
    owner: maker,
    revision: 3,
    status: 'approved',
    version: 1,
    questions: [
      {
        clause: '1.2',
        question: 'Who signs after a maker changes a value?',
        options: ['The same maker', 'A different checker', 'The applicant', 'Any visitor'],
        correct: 1,
        source,
        quote: 'A different checker',
        bn: {
          question: 'মেকার তথ্য পরিবর্তন করলে কে স্বাক্ষর করবেন?',
          options: ['একই মেকার', 'অন্য একজন চেকার', 'আবেদনকারী', 'যেকোনো দর্শনার্থী'],
        },
      },
    ],
  };
}
function initial() {
  const quiz = sample();
  const policy = {
    id: 'policy',
    title,
    owner: maker,
    pages: ['SAMPLE POLICY · Staff practice only. 1.2 A different checker must sign the reviewed file.'],
    clauses: [quiz.questions[0].source!],
  };
  return {
    quizzes: [quiz],
    policies: [policy] as School['policies'],
    assignments: [
      {
        id: 'course',
        quiz: quiz.id,
        type: 'person',
        target: maker,
        passMark: 80,
        due: new Date(Date.now() + 1209600000).toISOString().slice(0, 10),
      },
    ] as Assignment[],
    results: [] as (Completion & {
      id: string;
      person: string;
      title: string;
      version: number;
      issued: number;
    })[],
  };
}
let store = initial();
export const resetTraining = () => {
  store = initial();
};
export function trainingDemo(path: string, body: unknown, person: string) {
  const [, resource, id, action] = path.split('/');
  const { quizzes, assignments, results, policies } = store;
  const input = body as Course & Assignment & { acceptBangla: boolean; answers: number[] };
  const assigned = assignments.flatMap((a) => {
    const q = quizzes.find((q) => q.id === a.quiz)!;
    if (q.status !== 'approved') return [];
    return members
      .filter((m) => m[a.type] === a.target)
      .map((m) => ({
        ...a,
        ...m,
        version: q.version,
        title: q.title,
        questions: q.questions,
        passed: results.some((t) => t.id === a.id && t.person === m.person && t.passed),
      }));
  });
  const mine = assigned.filter((r) => r.person === person);
  if (!resource)
    return {
      policies,
      quizzes: quizzes.filter((q) => person === maker || q.status !== 'draft'),
      mine,
      certificates: results.filter((t) => t.person === person && t.passed),
      people: members,
      completion: assigned,
    };
  if (resource === 'certificates') {
    const c = results.find((r) => r.code === id && r.passed);
    if (!c) throw Error('Unknown sample certificate');
    return {
      ...c,
      name: 'Demo ' + (c.person === maker ? 'Maker' : 'Checker'),
      valid: true,
      validTo: c.issued + 31536000,
    };
  }
  if (resource === 'attempt') {
    const course = mine.find((a) => a.id === id)!;
    const feedback = course.questions.map((t) => ({ source: t.source, correct: t.correct }));
    const score = Math.floor(
      (feedback.filter((t, i) => t.correct === input.answers[i]).length * 100) / feedback.length,
    );
    const record = {
      person,
      id,
      score,
      title: course.title,
      version: course.version,
      issued: now(),
      feedback,
      passed: score >= course.passMark,
      code: score >= course.passMark ? 'SAMPLE-' + (results.length + 1) : '',
    };
    results.push(record);
    return record;
  }
  if (resource === 'remind') {
    for (const a of assignments) a.notice = now();
    return {};
  }
  if (resource === 'export') {
    const rows =
      id === 'attempts'
        ? results.map((r) => [r.person, r.score, r.passed])
        : assigned.map((r) => [r.person, r.unit, r.passed]);
    return [['Person', id === 'attempts' ? 'Score' : 'Unit', 'Passed'], ...rows]
      .map((row) => row.join(','))
      .join('\n');
  }
  if (resource === 'assign') {
    assignments.push({ ...input, id: 'course' + assignments.length });
    return {};
  }
  if (resource === 'policies') {
    if (
      !Array.isArray(body) ||
      !body.length ||
      !body.every(
        (c) => typeof c?.id === 'string' && typeof c?.text === 'string' && Number.isInteger(c?.page),
      )
    )
      throw Error('Check clause fields');
    policies[0].clauses = body;
    return policies[0];
  }
  if (resource === 'sample' || (resource === 'quizzes' && !id)) {
    const old = quizzes.find((q) => q.id === input.id && q.status === 'draft');
    const q = old || {
      ...sample(),
      id: 'practice' + quizzes.length,
      status: 'draft',
      version: quizzes.length + 1,
    };
    if (input.questions)
      q.questions = input.questions.map((t) => ({
        ...t,
        source: policies[0].clauses.find((c) => c.id === t.clause),
      }));
    if (!old) quizzes.unshift(q);
    return q;
  }
  if (resource === 'quizzes') {
    const q = quizzes.find((q) => q.id === id)!;
    if (action === 'return' && !input.note) throw Error('Add a note');
    if (action === 'approve' && !input.acceptBangla) q.questions.forEach((t) => (t.bn = null));
    q.status = (
      { submit: 'in_review', approve: 'approved', retire: 'retired', return: 'draft' } as Record<
        string,
        string
      >
    )[action];
    q.note = input.note;
    return q;
  }
  throw Error('Unknown sample quiz');
}
