// Separate history (may span revisions) from stability (must be comparable).
export const replay = (r) =>
  !!r.script && (!r.op || r.op === 'run') && !r.caseRecord;
export const judged = (v) => ['通过', '失败', '有问题'].includes(v);
const when = (r) => +new Date(r.date);
export const historyKey = (r) =>
  JSON.stringify([
    r.script,
    r.env || r.environment,
    r.login || r.loginName || '',
    r.datasetName || (r.datasetIndex ?? null),
  ]);
export function family(rows, r) {
  const key = historyKey(r);
  return rows
    .filter((i) => replay(i) && historyKey(i) === key && i.status !== '执行中')
    .sort((a, b) => when(b) - when(a));
}
export function quality(rows, env, days, now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (+days > 0) start.setDate(start.getDate() - Number(days) + 1);
  const groups = new Map();
  for (const r of rows) {
    if (
      !replay(r) ||
      (env && env !== r.env) ||
      (+days > 0 && !(when(r) >= +start && when(r) <= +now)) ||
      r.status === '执行中'
    )
      continue;
    // Never treat a deliberate revision, a new environment or an override as the same experiment.
    const params = r.parameterNames?.length || r.legacy;
    const id = JSON.stringify([
      historyKey(r),
      r.version,
      r.envRev,
      r.mode,
      r.flowId,
      r.flowVersion,
      r.browser,
      r.visible || false,
      params ? r.id : '',
    ]);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(r);
  }
  return [...groups.values()]
    .map((items) => {
      items.sort((a, b) => when(b) - when(a));
      const decided = items.filter((x) => judged(x.status));
      const failed = decided.filter((x) => x.status !== '通过');
      const blocked = items.filter((x) =>
        ['无法执行', '受阻'].includes(x.status),
      ).length;
      const reasons = new Map();
      for (const x of failed) {
        if (!x.failedStep) continue;
        const k = JSON.stringify([x.failedAction, x.failedPhase, x.failedStep]);
        reasons.set(k, {
          count: (reasons.get(k)?.count || 0) + 1,
          label: x.failedStep,
        });
      }
      const reason = [...reasons.values()].sort((a, b) => b.count - a.count)[0];
      const passed = decided.length - failed.length;
      const mixed = !!(passed && failed.length);
      return {
        last: items[0],
        items,
        failed: failed.length,
        blocked,
        passed,
        mixed,
        repeat: reason?.count > 1 ? reason : null,
        reason,
        rate: decided.length
          ? Number(((100 * passed) / decided.length).toFixed(1)) + '%'
          : '—',
      };
    })
    .sort(
      (a, b) =>
        (b.repeat?.count || 0) - (a.repeat?.count || 0) ||
        +b.mixed - +a.mixed ||
        b.failed - a.failed ||
        when(b.last) - when(a.last),
    );
}
