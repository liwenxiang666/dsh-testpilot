// The coverage index is the server's authoritative list of usable point ↔ script links.
// Keep the current report sort order across pages, but never mix execution identities.
export function regressionPlan(rows, data) {
  const byId = new Map(data.rows.map((r) => [r.id, r]));
  const coverage = new Map(
    (Array.isArray(data.coverage) ? data.coverage : []).map((row) => [
      row.id,
      row,
    ]),
  );
  const stale = new Set(data.stale);
  const seen = new Set();
  const groups = new Map();
  const entries = rows.map((row) => {
    const point = row.p;
    const link = point && coverage.get(point.id);
    const scripts = [];
    if (link && link.state !== '待复核' && !stale.has(point.id)) {
      for (const id of new Set(link.scripts || [])) {
        const s = byId.get(id);
        if (!s || s.kind !== 'script' || s.draft || !s.rev || stale.has(id)) continue;
        const env = byId.get(s.env);
        const login = byId.get(s.login);
        if (
          env?.kind !== 'env' ||
          stale.has(s.env) ||
          stale.has(s.login) ||
          (s.login && (login?.kind !== 'login' || login.env !== s.env))
        )
          continue;
        scripts.push(s);
        if (seen.has(id)) continue;
        seen.add(id);
        const key = JSON.stringify([env.id, login?.id]);
        if (!groups.has(key)) groups.set(key, { key, env, login, scripts: [] });
        groups.get(key).scripts.push(s);
      }
    }
    return { row, scripts, state: link?.state || row.state };
  });
  return { entries, groups: [...groups.values()], count: seen.size };
}

// At the reference scale a 76px row takes 57px. Long labels wrap and the
// connectors follow their real widths instead of crossing adjoining rows.
export function pointTree(points, name) {
  const ctx = document.createElement('canvas').getContext('2d');
  const family = getComputedStyle(document.documentElement).fontFamily;
  function label(value, size, min, max, padding, line, height) {
    ctx.font = size + 'px ' + family;
    const width = Math.min(
      max,
      Math.max(min, Math.ceil(ctx.measureText(value).width + padding)),
    );
    const lines = Math.max(
      1,
      Math.ceil(ctx.measureText(value).width / (width - padding)),
    );
    return { width, height: height + (lines - 1) * line };
  }
  const root = label(name, 24, 160, 456, 66, 28, 60);
  const byName = new Map();
  for (const p of points) {
    const key = p.scenario || p.module;
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(p);
  }
  const left = root.width + 76;
  let width = left + 16;
  let y = 10;
  const groups = [];
  for (const [title, items] of byName) {
    const box = label(title, 16, 144, 270, 52, 22, 44);
    const x = left + box.width + 36;
    const top = y;
    const leaves = items.map((item) => {
      const leaf = label(item.name, 16, 166, 560, 24, 21, 58);
      width = Math.max(width, x + leaf.width + 42);
      const result = { item, ...leaf, x, y };
      y += leaf.height + 18;
      return result;
    });
    y = Math.max(y, top + box.height + 10);
    const cy = (top + y - 18) / 2;
    groups.push({ title, x: left, cy, ...box, leaves });
    y += 34;
  }
  return { root, groups, width, height: Math.max(y - 24, root.height + 32) };
}
