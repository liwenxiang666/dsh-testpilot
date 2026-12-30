import assert from 'node:assert/strict';
import { quality, family } from '../src/p4-stats.mjs';
const now = new Date('2026-12-11T12:00:00+08:00');
const record = {
  op: 'run',
  env: 'qa',
  script: 'script',
  version: 1,
  login: 'A',
  envRev: 2,
  datasetName: '作者',
  status: '有问题',
  failedStep: '应提示作者必填',
  failedPhase: 'test',
  failedAction: 'text',
  date: now.toISOString(),
};
const variants = [
  {},
  {},
  { status: '无法执行' },
  { status: '通过' },
  { version: 2 },
  { datasetName: '作者2' },
  { login: 'B' },
  { mode: 'CI 回传' },
  { flowVersion: 1 },
  { envRev: 3 },
  { parameterNames: ['shop'] },
  { op: 'record' },
  { caseRecord: true },
  { env: 'other' },
  { date: '2026-11-12' },
];
const rows = variants.map((r, id) => ({ ...record, id, ...r }));
const groups = quality(rows, 'qa', 7, now);
assert.equal(groups.length, 8);
const summary = groups[0];
assert.equal(summary.repeat.count, 2);
assert.equal(summary.mixed, true);
assert.equal(summary.rate, '33.3%');
assert.equal(summary.blocked, 1);
assert.equal(quality([{ ...record, status: '无法执行' }], '', 0)[0].rate, '—');
assert.equal(
  quality([record, { ...record, failedPhase: 'cleanup' }], '', 0)[0].repeat,
  null,
);
assert.equal(
  family(rows, record).some(
    (x) => x.login !== 'A' || x.env !== 'qa' || x.datasetName !== '作者',
  ),
  false,
);
console.log(
  'PASS regression grouping, dataset isolation, parameter overrides, blocked and unfinished samples',
);
