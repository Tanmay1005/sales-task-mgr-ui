/**
 * Demo seed script — populates the DB with realistic sales data.
 * Run: npx tsx scripts/seed-demo.ts
 *
 * Idempotent: clears and re-seeds on each run.
 */

import { getDb } from '../lib/db/connection';
import { v4 as uuidv4 } from 'uuid';

const db = getDb();

// ── Helpers ──

function daysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// ── Seed Data ──

const SELLERS = [
  { name: 'Arnold Britto' },
  { name: 'Shwetha Vincy' },
  { name: 'Gautam Kotwal' },
  { name: 'Prerana' },
];

const ACCOUNT_NAMES = [
  'Acme Corp', 'GlobalTech Solutions', 'Summit Industries', 'Meridian Healthcare',
  'Apex Manufacturing', 'Pinnacle Financial', 'Horizon Media Group', 'Atlas Logistics',
  'Vanguard Consulting', 'NovaBridge Systems', 'Stellar Dynamics', 'CrestView Partners',
];

const STAGES = [
  'Prospecting', 'Qualification', 'Needs Analysis', 'Value Proposition',
  'Id. Decision Makers', 'Perception Analysis', 'Proposal/Price Quote',
  'Negotiation/Review', 'Closed Won', 'Closed Lost',
];

const LEAD_SOURCES = ['Web', 'Partner Referral', 'Phone Inquiry', 'Trade Show', 'Email Campaign'];
const OPP_TYPES = ['New Business', 'Existing Business - Upgrade', 'Existing Business - Renewal'];

const TASK_TITLES = [
  'Send pricing proposal to CFO', 'Schedule product demo', 'Follow up on contract terms',
  'Prepare ROI presentation', 'Review technical requirements', 'Set up pilot account',
  'Send case study materials', 'Confirm budget allocation', 'Coordinate with legal team',
  'Send NDA for review', 'Demo customization walkthrough', 'Update CRM opportunity stage',
  'Schedule executive sponsor call', 'Send competitive comparison sheet', 'Finalize SOW document',
  'Arrange reference customer call', 'Submit procurement paperwork', 'Complete security questionnaire',
  'Present quarterly business review', 'Draft renewal proposal',
];

// ── Clear existing data ──

console.log('Clearing existing data...');
db.exec('PRAGMA foreign_keys = OFF');
db.exec('DELETE FROM import_log');
db.exec('DELETE FROM tasks');
db.exec('DELETE FROM opportunities');
db.exec('DELETE FROM accounts');
db.exec('DELETE FROM sellers');
db.exec('PRAGMA foreign_keys = ON');

// ── Seed sellers ──

const sellerIds: string[] = [];
const insertSeller = db.prepare(
  'INSERT INTO sellers (id, name, name_normalized, email) VALUES (?, ?, ?, ?)'
);

for (const s of SELLERS) {
  const id = uuidv4();
  sellerIds.push(id);
  insertSeller.run(id, s.name, s.name.trim().toLowerCase(), `${s.name.split(' ')[0].toLowerCase()}@company.com`);
}
console.log(`Seeded ${SELLERS.length} sellers`);

// ── Seed accounts (3 per seller) ──

const accountIds: { id: string; sellerId: string }[] = [];
const insertAccount = db.prepare(
  'INSERT INTO accounts (id, name, seller_id) VALUES (?, ?, ?)'
);

let accountIdx = 0;
for (const sellerId of sellerIds) {
  for (let i = 0; i < 3; i++) {
    const id = uuidv4();
    accountIds.push({ id, sellerId });
    insertAccount.run(id, ACCOUNT_NAMES[accountIdx], sellerId);
    accountIdx++;
  }
}
console.log(`Seeded ${accountIds.length} accounts`);

// ── Seed opportunities (2-4 per account, ~35 total) ──

const oppIds: { id: string; accountId: string; sellerId: string }[] = [];
const insertOpp = db.prepare(`
  INSERT INTO opportunities (id, name, deal_size, account_id, stage, close_date, probability, lead_source, type, age, created_date, renewal)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const OPP_NAMES_BY_ACCOUNT: Record<string, string[]> = {};
for (const acc of accountIds) {
  const accName = ACCOUNT_NAMES[accountIds.indexOf(acc)];
  const count = randomBetween(2, 4);
  const oppNames = [
    `${accName} — Enterprise License`,
    `${accName} — Platform Upgrade`,
    `${accName} — Support Contract`,
    `${accName} — Data Migration`,
  ];
  OPP_NAMES_BY_ACCOUNT[acc.id] = oppNames;

  for (let i = 0; i < count; i++) {
    const id = uuidv4();
    const stage = randomItem(STAGES);
    const isClosed = stage.startsWith('Closed');
    const dealSize = randomBetween(5, 500) * 1000;
    const probability = isClosed
      ? (stage === 'Closed Won' ? 1.0 : 0.0)
      : parseFloat((Math.random() * 0.8 + 0.1).toFixed(2));
    const closeDate = isClosed
      ? daysFromNow(randomBetween(-14, -1))
      : daysFromNow(randomBetween(1, 90));
    const age = randomBetween(5, 120);
    const createdDate = daysFromNow(-age);

    oppIds.push({ id, accountId: acc.id, sellerId: acc.sellerId });
    insertOpp.run(
      id, oppNames[i], dealSize, acc.id, stage, closeDate, probability,
      randomItem(LEAD_SOURCES), randomItem(OPP_TYPES), age, createdDate,
      stage.includes('Renewal') ? 1 : 0,
    );
  }
}
console.log(`Seeded ${oppIds.length} opportunities`);

// ── Seed tasks (60 total, distributed across opportunities) ──

const insertTask = db.prepare(`
  INSERT INTO tasks (id, title, due_date, status, opportunity_id)
  VALUES (?, ?, ?, ?, ?)
`);

let taskCount = 0;
const statuses: Array<'open' | 'in_progress' | 'completed'> = ['open', 'in_progress', 'completed'];

// Distribution targets: 10 overdue, 15 due this week, 10 in_progress, 25 completed
const taskBatches = [
  // Overdue tasks (past due, open status)
  ...Array.from({ length: 10 }, () => ({
    dueOffset: randomBetween(-14, -1),
    status: 'open' as const,
  })),
  // Due this week (open)
  ...Array.from({ length: 15 }, () => ({
    dueOffset: randomBetween(0, 6),
    status: 'open' as const,
  })),
  // In progress (future due)
  ...Array.from({ length: 10 }, () => ({
    dueOffset: randomBetween(1, 30),
    status: 'in_progress' as const,
  })),
  // Completed (past due)
  ...Array.from({ length: 25 }, () => ({
    dueOffset: randomBetween(-30, -1),
    status: 'completed' as const,
  })),
];

const usedTitlesPerOpp = new Map<string, Set<string>>();

for (const batch of taskBatches) {
  const opp = randomItem(oppIds);

  if (!usedTitlesPerOpp.has(opp.id)) usedTitlesPerOpp.set(opp.id, new Set());
  const used = usedTitlesPerOpp.get(opp.id)!;

  // Pick a title not yet used for this opportunity
  let title = randomItem(TASK_TITLES);
  let attempts = 0;
  while (used.has(title) && attempts < 20) {
    title = randomItem(TASK_TITLES);
    attempts++;
  }
  if (used.has(title)) title = `${title} (${taskCount})`; // fallback: make unique
  used.add(title);

  insertTask.run(uuidv4(), title, daysFromNow(batch.dueOffset), batch.status, opp.id);
  taskCount++;
}

console.log(`Seeded ${taskCount} tasks`);
console.log('\nDone! Database seeded with demo data.');
console.log('  4 sellers, 12 accounts, ' + oppIds.length + ' opportunities, ' + taskCount + ' tasks');
