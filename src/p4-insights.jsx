import { mediaUrl } from './runtime.js';
import React, { useState, useEffect, useRef } from 'react';
import { ArrowRight, Download, Upload } from 'lucide-react';
import { family, quality } from './p4-stats.mjs';
import pixelmatch from './vendor/pixelmatch.js';
import './p4-insights.css';

const text = (v) =>
  v === undefined || v === null
    ? ''
    : typeof v === 'object'
      ? JSON.stringify(v)
      : String(v);
const auto = (r) => r?.op === 'autonomous';
const getSteps = (r) => r?.details || r?.steps || [];
const fault = (r) =>
  getSteps(r).findIndex((x) =>
    ['failed', '失败', '有问题', '受阻', 'blocked'].includes(x.status),
  );
const focusStep = (r) =>
  fault(r) >= 0 ? fault(r) : Math.max(0, getSteps(r).length - 1);
const shot = (step, after = true) =>
  after ? step?.after || step?.screenshot : step?.before;
const safeSource = (s) =>
  typeof s === 'string' &&
  /^\/api\/(dsh-file|acceptance\/browser-evidence)\//.test(s) &&
  !s.includes('..');
const readData = (file) =>
  new Promise((resolve, reject) => {
    const f = new FileReader();
    f.onload = () => resolve(f.result.split(',')[1]);
    f.onerror = () => reject(new Error('结果包无法读取'));
    f.readAsDataURL(file);
  });

function PixelDiff({ left, right }) {
  const ref = useRef();
  const [msg, set] = useState('正在比较截图');
  useEffect(() => {
    let live = true;
    const load = async (src) => {
      const im = new Image();
      im.src = mediaUrl(src);
      await im.decode();
      return im;
    };
    set('正在比较截图');
    const canvas = ref.current;
    canvas.width = 1;
    canvas.height = 1;
    canvas.hidden = true;
    Promise.all([load(left), load(right)])
      .then(([a, b]) => {
        if (!live) return;
        const w = a.naturalWidth,
          h = a.naturalHeight;
        if (w !== b.naturalWidth || h !== b.naturalHeight)
          return set('两张图尺寸不同，请用并排视图核对。');
        if (!w || !h || w * h > 8500000)
          return set('截图尺寸不适合逐像素比对，请用并排视图。');
        canvas.width = w;
        canvas.height = h;
        canvas.hidden = false;
        const c = canvas.getContext('2d', { willReadFrequently: true });
        const layer = (im) => {
          c.drawImage(im, 0, 0);
          return c.getImageData(0, 0, w, h);
        };
        const x = layer(a),
          y = layer(b),
          output = c.createImageData(w, h);
        const n = pixelmatch(x.data, y.data, output.data, w, h, {
          threshold: 0.1,
          alpha: 0.32,
          diffColor: [222, 45, 66],
        });
        c.putImageData(output, 0, 0);
        set(
          n
            ? '红色标出 ' +
                n.toLocaleString() +
                ' 个差异像素（' +
                ((100 * n) / w / h).toFixed(3) +
                '%）。动态内容也会产生差异。'
            : '在当前阈值下未检出像素差异。请同时核对断言。',
        );
      })
      .catch(() => {
        if (live) set('读取截图失败，请检查证据文件是否还在。');
      });
    return () => {
      live = false;
    };
  }, [left, right]);
  return (
    <div className="i-diff">
      <p>{msg}</p>
      <canvas ref={ref} aria-label="像素差异图" />
    </div>
  );
}

function Pair({ left, right, names }) {
  const [diff, D] = useState(false);
  const both = safeSource(left) && safeSource(right);
  return (
    <>
      <div className="i-row">
        <b>截图对比</b>
        <i />
        {both && (
          <button onClick={() => D(!diff)}>
            {diff ? '并排查看' : '标出像素差异'}
          </button>
        )}
      </div>
      {both && diff ? (
        <PixelDiff left={left} right={right} />
      ) : (
        <div className="i-pair">
          {[left, right].map((url, i) => (
            <figure key={i}>
              <figcaption>{names[i]}</figcaption>
              {safeSource(url) ? (
                <a href={mediaUrl(url)} target="_blank" rel="noreferrer">
                  <img src={mediaUrl(url)} alt={names[i]} />
                </a>
              ) : (
                <p>未留存该截图</p>
              )}
            </figure>
          ))}
        </div>
      )}
    </>
  );
}

export function createInsights({
  use,
  B,
  Sel,
  Dialog,
  Query,
  api,
  date,
  runState,
  saveFile,
}) {
  function P4Stability({ env = '', range = 7 }) {
    const { list, M, nav, ws } = use(),
      [e, E] = useState(env),
      [days, T] = useState(String(Number(range) || 0)),
      [q, Q] = useState(''),
      [filter, F] = useState('全部'),
      [open, O] = useState('');
    const stats = quality(list('run'), e, days);
    const opts = ['全部', '重复失败', '结果波动', '含受阻'];
    const match = (x, k) =>
      [true, !!x.repeat, x.mixed, !!x.blocked][opts.indexOf(k)];
    const rows = stats.filter(
      (x) =>
        match(x, filter) &&
        [x.last.name, x.last.datasetName, x.reason?.label, x.last.id]
          .join(' ')
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    );
    const clear = () => M(null);
    return (
      <Dialog wide title="稳定性分析" sub="测试报告" close={clear}>
        <div className="p4i">
          <div className="i-row">
            <Query v={q} on={Q} placeholder="搜索用例、数据组或失败步骤" />
            <i />
            <Sel
              label="统计范围"
              value={days}
              on={T}
              options={[7, 14, 30, 0].map((n) => ({
                id: String(n),
                name: n ? '近 ' + n + ' 天' : '全部时间',
              }))}
            />
            <Sel empty="全部环境" value={e} on={E} options={list('env')} />
          </div>
          <div className="i-tabs">
            {opts.map((k) => (
              <button key={k} aria-pressed={filter === k} onClick={() => F(k)}>
                {k} <span>{stats.filter((x) => match(x, k)).length}</span>
              </button>
            ))}
          </div>
          <div className="i-list">
            <table>
              <thead>
                <tr>
                  {[
                    '用例 / 失败步骤',
                    '已判定',
                    '通过率',
                    '失败',
                    '受阻',
                    '最近结果',
                    '操作',
                  ].map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => {
                  const r = x.last;
                  return (
                    <React.Fragment key={r.id}>
                      <tr>
                        <td>
                          <b>{r.name}</b>
                          <small>
                            {[
                              r.environment,
                              r.loginName,
                              r.datasetName,
                              r.mode,
                              'v' + (r.version || 1),
                            ]
                              .filter(Boolean)
                              .join(' / ')}
                          </small>
                          {x.reason && (
                            <small className="i-failed">
                              {x.reason.label}　失败 {x.reason.count} 次
                            </small>
                          )}
                        </td>
                        <td>{x.failed + x.passed}</td>
                        <td>{x.rate}</td>
                        <td>{x.failed}</td>
                        <td>{x.blocked}</td>
                        <td>
                          {runState(r.status)}
                          {x.mixed && <small>有波动</small>}
                        </td>
                        <td>
                          <B link onClick={() => O(open === r.id ? '' : r.id)}>
                            {open === r.id ? '收起' : '查看记录'}
                          </B>
                        </td>
                      </tr>
                      {open === r.id && (
                        <tr>
                          <td colSpan={7}>
                            <div className="i-sublist">
                              {x.items.map((run) => (
                                <div key={run.id} className="i-row">
                                  <span>{date(run.date)}</span>
                                  <b>{runState(run.status)}</b>
                                  <span>{run.failedStep || run.note}</span>
                                  <i />
                                  <B
                                    link
                                    onClick={() =>
                                      nav('自动化用例', run.id, ws, {
                                        tab: 'replay',
                                      })
                                    }
                                  >
                                    查看报告
                                  </B>
                                  <B
                                    link
                                    onClick={() =>
                                      M(<P4Compare current={run} />)
                                    }
                                  >
                                    复测对比
                                  </B>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
            {!rows.length && (
              <p className="i-empty">该范围暂无匹配的回放记录</p>
            )}
          </div>
          <p className="i-hint">
            同一版用例按环境版本、身份、回放方式和数据组分别统计。临时覆盖参数与旧库记录单列。重复失败指同一步骤失败至少两次，波动指有成功也有失败。受阻单列。
          </p>
        </div>
      </Dialog>
    );
  }
  function P4CI() {
    const { M, list, ws, refresh, nav } = use();
    const [tab, T] = useState('导出工程'),
      [kind, K] = useState('suite'),
      [id, I] = useState(''),
      [file, U] = useState(),
      [pending, P] = useState(false),
      [error, E] = useState(''),
      [receipt, R] = useState(null);
    const busy = useRef(false);
    const options = list(kind)
      .filter((x) => !x.draft)
      .map((x) => ({ ...x, name: x.name + '　v' + x.rev }));
    const choice = options.find((x) => x.id === id),
      item = choice || options[0];
    const close = () => {
      if (!busy.current) M(null);
    };
    const importMode = tab === '回传结果';
    const run = async () => {
      if (busy.current) return;
      busy.current = true;
      P(true);
      E('');
      R(null);
      try {
        if (!importMode) {
          const res = await api(ws, {
            op: 'ciExport',
            id: item.id,
            rev: item.rev,
          });
          const raw = atob(res.base64);
          saveFile(
            res.name,
            Uint8Array.from(raw, (v) => v.charCodeAt(0)),
          );
          R({ exported: true, count: res.count });
        } else {
          if (
            !file ||
            file.size > 20000000 ||
            !file.name.toLowerCase().endsWith('.zip')
          )
            throw Error('请选择不超过 20 MB 的 ZIP 结果包。');
          const res = await api(ws, {
            op: 'ciImport',
            base64: await readData(file),
          });
          await refresh();
          R(res);
        }
      } catch (err) {
        E(err.message);
      } finally {
        busy.current = false;
        P(false);
      }
    };
    return (
      <Dialog
        title="CI 工程与结果"
        sub="测试报告"
        close={close}
        foot={
          <>
            <B disabled={pending} onClick={close}>
              关闭
            </B>
            <B
              primary
              disabled={pending || (importMode ? !file : !item)}
              onClick={run}
            >
              {importMode ? <Upload /> : <Download />}
              {pending ? '处理中…' : importMode ? '导入结果包' : '下载工程'}
            </B>
          </>
        }
      >
        <section className="p4i">
          <div className="i-tabs">
            {['导出工程', '回传结果'].map((t) => (
              <button
                key={t}
                disabled={pending}
                aria-pressed={tab === t}
                onClick={() => {
                  T(t);
                  E('');
                  R(null);
                  U(null);
                }}
              >
                {t}
              </button>
            ))}
          </div>
          {importMode ? (
            <>
              <label className="field">
                选择 CI 运行生成的 dsh-results.zip
                <input
                  type="file"
                  accept=".zip"
                  disabled={pending}
                  onChange={(e) => {
                    U(e.target.files[0]);
                    E('');
                    R(null);
                  }}
                />
              </label>
              <p>
                仅导入可信环境的结果。回传会写入当前项目的执行历史，重复导入同一批次不会重复计数。
              </p>
            </>
          ) : (
            <>
              <label className="field">
                导出范围
                <Sel
                  label="导出范围"
                  disabled={pending}
                  options={[
                    { id: 'suite', name: '测试套件' },
                    { id: 'script', name: '自动化用例' },
                  ]}
                  value={kind}
                  on={(k) => {
                    K(k);
                    I('');
                    E('');
                    R(null);
                  }}
                />
              </label>
              <label className="field">
                选择版本
                <Sel
                  label="选择版本"
                  disabled={pending}
                  options={options}
                  empty={!item ? '暂无可用记录' : undefined}
                  value={item?.id}
                  on={(v) => {
                    I(v);
                    R(null);
                    E('');
                  }}
                />
              </label>
              <p>
                仅支持无需登录的本地
                HTML。导出前请检查用例和测试数据是否已脱敏。工程不含原型和登录状态。
              </p>
              <p>
                解压后按照 README
                配置浏览器，在工程目录执行以下命令，替换为本机原型路径。
              </p>
              <pre>node run.mjs "/本地路径/shop.html"</pre>
            </>
          )}
          {error && (
            <p role="alert" className="i-failed">
              {error}
            </p>
          )}
          {receipt && (
            <div role="status" className="i-notice">
              {receipt.exported ? (
                '工程已生成，请在下载目录中查看。'
              ) : (
                <>
                  <b>{receipt.duplicate ? '已回传过该批次' : '回传完成'}</b>
                  <p>
                    通过 {receipt.passed}　失败 {receipt.failed}　受阻{' '}
                    {receipt.blocked}
                  </p>
                  <B
                    link
                    onClick={() =>
                      receipt.suiteId
                        ? nav('测试套件', receipt.ids[0], ws, { tab: 'batch' })
                        : nav('自动化用例', receipt.ids[0], ws, {
                            tab: 'replay',
                          })
                    }
                  >
                    查看报告 <ArrowRight />
                  </B>
                </>
              )}
            </div>
          )}
        </section>
      </Dialog>
    );
  }

  const resultOf = (r, id) =>
    auto(r) ? r.results?.find((x) => x.id === id) || r.results?.[0] : r;
  const statusOf = (x) => runState(x.status);
  const activeStep = (s) => s?.step || s?.label || s?.action || '步骤未记录';
  function P4Compare({ current, resultId, index }) {
    const { list, ws, history, M, nav } = use();
    const [item, set] = useState(
      current.details || current.results ? current : null,
    );
    const [rid, pick] = useState(resultId || current.results?.[0]?.id || '');
    const [compare, C] = useState(''),
      [past, change] = useState(null),
      [err, E] = useState('');
    const [idx, I] = useState(index || undefined),
      [other, J] = useState(null),
      [mode, V] = useState('历史对比');
    useEffect(() => {
      if (item) return;
      let live = true;
      history(current)
        .then(([v]) => {
          if (live) set(v);
        })
        .catch((e) => live && E(e.message));
      return () => {
        live = false;
      };
    }, [current.id]);
    const r = item || current,
      source = resultOf(r, rid) || r;
    const matchRun = (prev) => {
      if (
        prev.op !== 'autonomous' ||
        prev.env !== r.env ||
        (prev.login || '') !== (r.login || '')
      )
        return false;
      return prev.scenarioStates?.some(
        (s) =>
          (source.previous && s.id === source.previous) ||
          (source.point && s.point === source.point) ||
          (!source.point &&
            !s.point &&
            s.name === source.name &&
            r.name === prev.name),
      );
    };
    const runs = list('run');
    const options = (
      auto(r)
        ? runs
            .filter(matchRun)
            .sort((a, b) => new Date(b.date) - new Date(a.date))
        : family(runs, r)
    ).filter(
      (x) =>
        x.id !== r.id &&
        x.status !== '执行中' &&
        new Date(x.date) < new Date(r.date),
    );
    const prior =
      options.find((x) => x.id === compare) ||
      options.find((x) => x.id === (r.retryOf || r.retry)) ||
      options[0];
    useEffect(() => {
      let live = true;
      change(null);
      J(null);
      if (!prior || !item) return;
      E('');
      history(prior)
        .then(([x]) => {
          if (live) change(x);
        })
        .catch((e) => live && E(e.message));
      return () => {
        live = false;
      };
    }, [prior?.id, item?.id, rid]);
    const baseline = prior && past?.id === prior.id ? past : null;
    const leftItem = auto(baseline)
      ? baseline.results.find((s) => source.previous && s.id === source.previous) ||
        baseline.results.find((s) =>
          source.point
            ? s.point === source.point
            : !s.point && s.name === source.name,
        )
      : baseline;
    const steps = getSteps(source),
      selected = idx ?? focusStep(source),
      cur = steps[selected];
    const before = getSteps(leftItem);
    const matching = before.findIndex(
      (x) =>
        x.action === cur?.action &&
        x.target &&
        x.target === cur.target &&
        x.phase === cur.phase,
    );
    const position =
      other ??
      (fault(leftItem) >= 0
        ? fault(leftItem)
        : matching >= 0
          ? matching
          : focusStep(leftItem));
    const old = before[position];
    const local = mode === '操作前后' || !prior;
    const opts = (lst) =>
      lst.map((step, i) => ({
        id: String(i),
        name: String(i + 1).padStart(2, '0') + '　' + activeStep(step),
      }));
    const close = () => M(null);
    const showRun = (x) =>
      auto(x)
        ? nav('探索测试', x.id, ws, { tab: 'history', report: 1 })
        : nav('自动化用例', x.id, ws, { tab: 'replay' });
    const field = (a, b) => text(a) === text(b);
    const different =
      baseline && cur && old && !field(cur.expected ?? source.expect, old.expected ?? leftItem.expect);
    const evidence = (v, record, step, num, on, all) => (
      <div className="i-column">
        <b>
          {date(record.date)}　{statusOf(v)}
        </b>
        <small>
          {[
            record.environment,
            record.loginName,
            record.datasetName,
            record.version && 'v' + record.version,
          ]
            .filter(Boolean)
            .join(' / ')}
        </small>
        {all.length > 0 && (
          <Sel
            label={record.id === r.id ? '本次步骤' : '历史步骤'}
            value={String(num)}
            options={opts(all)}
            on={(v) => on(Number(v))}
          />
        )}
        <p>预期　{text(step?.expected ?? v.expect) || '未记录'}</p>
        <p>
          实际　{text(step?.actual ?? v.actual) ||
            step?.message ||
            v.note ||
            '未记录'}
        </p>
      </div>
    );
    return (
      <Dialog
        title="复测对比"
        sub={r.name}
        wide
        close={close}
        foot={
          <>
            {prior && (
              <B link onClick={() => showRun(prior)}>
                打开历史报告
              </B>
            )}
            <B onClick={() => showRun(r)}>本次报告</B>
            {item && (
              <B
                primary
                onClick={() =>
                  M(
                    <P4Note
                      run={item}
                      resultId={source.id}
                      prior={!local ? baseline : null}
                    />,
                  )
                }
              >
                保存到知识库
              </B>
            )}
          </>
        }
      >
        <div className="p4i">
          {err && (
            <p role="alert" className="i-failed">
              {err}
            </p>
          )}
          {item && (
            <>
              {auto(r) && (
                <label className="field">
                  测试场景
                  <Sel
                    label="测试场景"
                    options={r.results}
                    value={source.id}
                    on={(v) => {
                      pick(v);
                      I(null);
                      C('');
                      J(null);
                    }}
                  />
                </label>
              )}
              <div className="i-row">
                <div className="i-tabs">
                  <button
                    aria-pressed={!local}
                    disabled={!prior}
                    onClick={() => V('历史对比')}
                  >
                    历史对比
                  </button>
                  <button aria-pressed={local} onClick={() => V('操作前后')}>
                    操作前后
                  </button>
                </div>
                <i />
                {!local && (
                  <Sel
                    label="历史回放"
                    options={options.map((x) => ({
                      id: x.id,
                      name:
                        date(x.date) +
                        '　' +
                        statusOf(x) +
                        (x.version ? '　v' + x.version : ''),
                    }))}
                    value={prior.id}
                    on={(v) => {
                      C(v);
                      J(null);
                    }}
                  />
                )}
              </div>
              {!prior && (
                <p className="i-hint">
                  未找到同一环境、身份和数据组的更早记录，当前仅对比本次操作前后。
                </p>
              )}
              {local ? (
                <>
                  {evidence(source, r, cur, selected, I, steps)}
                  <Pair
                    left={shot(cur, false)}
                    right={shot(cur)}
                    names={['操作前', '操作后']}
                  />
                </>
              ) : leftItem ? (
                <>
                  <div className="i-pair">
                    {evidence(leftItem, baseline, old, position, J, before)}
                    {evidence(source, r, cur, selected, I, steps)}
                  </div>
                  <p className="i-notice">
                    {baseline.id === (r.retryOf || r.retry)
                      ? '定向复测'
                      : '同一场景历史记录'}
                    　{statusOf(leftItem)} → {statusOf(source)}。
                    {different ? '两次断言预期不同，请复核判定条件。' : ''}
                    {baseline.version !== r.version ? '用例版本已变化。' : ''}
                    {baseline.envRev !== r.envRev ? '环境版本已变化。' : ''}
                    {r.parameterNames?.length || baseline.parameterNames?.length
                      ? '存在临时参数，请核实输入。'
                      : ''}
                    结果变化需要结合修改内容确认。
                  </p>
                  <Pair
                    left={shot(old)}
                    right={shot(cur)}
                    names={['历史步骤', '本次步骤']}
                  />
                </>
              ) : (
                <p>正在读取历史证据…</p>
              )}
            </>
          )}
        </div>
      </Dialog>
    );
  }

  function P4Note({ run, resultId, prior }) {
    const { list, call, nav, M, ws, busy } = use();
    const [rid, R] = useState(resultId || run.results?.[0]?.id || '');
    const source = resultOf(run, rid);
    const [cat, K] = useState(
      source.status === '通过' ? '测试实践' : '问题处理',
    );
    const [name, N] = useState(source.name);
    const compose = (x) => {
      const step = getSteps(x)[focusStep(x)];
      return [
        '执行环境　' + (run.environment || '未记录'),
        '执行时间　' + date(run.date),
        '执行结果　' + statusOf(x),
        prior && '对照记录　' + date(prior.date) + '　' + statusOf(prior),
        step && '核对步骤　' + activeStep(step),
        (step?.expected != null || x.expect) &&
          '预期　' + text(step?.expected ?? x.expect),
        (step?.actual != null || x.actual) &&
          '实际　' + text(step?.actual ?? x.actual),
        x.note || step?.message,
      ]
        .filter(Boolean)
        .join('\n')
        .slice(0, 7500);
    };
    const [note, T] = useState(compose(source));
    const existing = list('knowledge').find(
      (x) =>
        x.reportId === run.id &&
        x.category === cat &&
        (x.resultId || '') === (auto(run) ? rid : ''),
    );
    const view = (id) => nav('知识库', id, ws);
    const close = () => M(null);
    return (
      <Dialog
        title="保存到知识库"
        sub={run.name}
        close={close}
        foot={
          <>
            <B onClick={close}>取消</B>
            {existing ? (
              <B primary onClick={() => view(existing.id)}>
                查看已有记录
              </B>
            ) : (
              <B
                primary
                disabled={busy || !name.trim() || !note.trim()}
                onClick={() =>
                  call(
                    {
                      op: 'reportKnowledge',
                      category: cat,
                      runId: run.id,
                      resultId: auto(run) ? rid : '',
                      name,
                      text: note,
                    },
                    (r) => view(r.id),
                  )
                }
              >
                保存并查看
              </B>
            )}
          </>
        }
      >
        <div className="p4i">
          {auto(run) && (
            <label className="field">
              测试场景
              <Sel
                label="测试场景"
                options={run.results}
                value={rid}
                on={(id) => {
                  const x = resultOf(run, id);
                  R(id);
                  N(x.name);
                  T(compose(x));
                  K(x.status === '通过' ? '测试实践' : '问题处理');
                }}
              />
            </label>
          )}
          <label className="field">
            归入目录
            <Sel
              label="归入目录"
              value={cat}
              on={K}
              options={['问题处理', '测试实践']}
            />
          </label>
          {existing ? (
            <p className="i-notice">
              该执行在此目录已有记录，可直接打开并编辑。
            </p>
          ) : (
            <>
              <label className="field">
                标题
                <input
                  value={name}
                  maxLength={160}
                  onChange={(e) => N(e.target.value)}
                />
              </label>
              <label className="field">
                复核说明
                <textarea
                  rows={9}
                  maxLength={8000}
                  value={note}
                  onChange={(e) => T(e.target.value)}
                />
              </label>
              <p className="i-hint">
                保存前请检查脱敏内容。记录会关联原报告，不复制截图、登录状态或网络请求。
              </p>
            </>
          )}
        </div>
      </Dialog>
    );
  }
  function P4Network({ rows = [] }) {
    const [query, Q] = useState(''),
      [fail, F] = useState(false);
    const data = rows
      .map((x) => (Array.isArray(x) ? x : [x.method, x.url, x.status, x.ms]))
      .filter(
        (x) =>
          (!fail || Number(x[2]) >= 400 || Number(x[2]) === 0) &&
          x.join(' ').toLowerCase().includes(query.toLowerCase()),
      );
    if (!rows.length) return <p>无网络记录</p>;
    return (
      <div className="p4i">
        <div className="i-row">
          <Query v={query} on={Q} placeholder="搜索请求路径、状态码或方法" />
          <i />
          <label>
            <input
              type="checkbox"
              checked={fail}
              onChange={(e) => F(e.target.checked)}
            />{' '}
            只看异常
          </label>
        </div>
        <div className="i-list">
          <table>
            <thead>
              <tr>
                <th>方法</th>
                <th>请求路径</th>
                <th>状态码</th>
                <th>耗时</th>
              </tr>
            </thead>
            <tbody>
              {data.map(([method, path, status, time], i) => (
                <tr key={i}>
                  <td>{method}</td>
                  <td>{path}</td>
                  <td
                    className={
                      Number(status) >= 400 || !Number(status) ? 'i-failed' : ''
                    }
                  >
                    {status || '请求未完成'}
                  </td>
                  <td>{time == null ? '—' : time + ' ms'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.length && <p className="i-empty">没有匹配请求</p>}
        </div>
      </div>
    );
  }
  return { P4Stability, P4CI, P4Compare, P4Note, P4Network };
}
