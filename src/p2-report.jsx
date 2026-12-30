import { mediaUrl } from './runtime.js';
import { confirmAction } from './p5-session.js';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Compass,
  FileCheck2,
  Maximize,
  Minimize,
  X,
} from 'lucide-react';

export function createReportViews({
  P4Compare,
  P4Note,
  api,
  use,
  saveFile,
  date,
  types,
  runState,
  B,
  Table,
  Dialog,
  Sel,
  AutoProgress,
}) {
  // One report is one autonomous run. Never fill old evidence from a mutable task.
  const arNumber = (n) => String(n).padStart(2, '0');
  function arTime(value) {
    const date = new Date(value);
    return !value || !Number.isFinite(+date)
      ? '—'
      : date.toLocaleString('sv-SE').slice(5, 19).replace('-', '/');
  }
  function arDuration(ms) {
    return ms == null ? '—' : (Number(ms) / 1000).toFixed(2) + ' 秒';
  }
  function arText(value) {
    return value == null || value === ''
      ? ''
      : typeof value === 'object'
        ? JSON.stringify(value)
        : String(value);
  }
  function arActual(row) {
    if (['无法执行', '未执行'].includes(row.status) && row.note)
      return row.note;
    return (
      arText(row.actual) ||
      row.note ||
      (row.status === '执行中'
        ? '正在执行'
        : row.status === '未执行'
          ? '未执行，未记录原因'
          : '未记录实际结果')
    );
  }
  function arCount(rows, status) {
    return rows.filter((x) => x.status === status).length;
  }
  function arOutcome(report) {
    const total = report.total ?? report.results.length;
    const passed = arCount(report.results, '通过');
    const failed = arCount(report.results, '有问题');
    const pending = Math.max(total - passed - failed, 0);
    return {
      total,
      passed,
      failed,
      pending,
      allPassed: total > 0 && passed === total && !failed,
    };
  }
  function arSummary(report) {
    const { total, passed, failed, pending } = arOutcome(report);
    const issues = report.results.filter((x) => x.status !== '通过');
    return [
      passed + ' / ' + total + ' 项通过',
      failed ? failed + ' 项未通过' : '',
      pending ? pending + ' 项待验证' : '',
      ...(issues.length ? issues : report.results).map(
        (x) => x.name + '（' + x.status + '）' + arActual(x),
      ),
    ]
      .filter(Boolean)
      .join('　');
  }
  function arShots(step) {
    return [...new Set([step.after, step.before].filter(Boolean))];
  }
  function arSteps(report) {
    const steps = [];
    for (const result of report.results) {
      (result.steps || []).forEach((step, index) => {
        steps.push({
          ...step,
          result,
          number: steps.length + 1,
          local: index + 1,
          title: step.label || step.target || step.action || result.name,
          assertion:
            step.assertion ||
            !!step.expected ||
            /assert|断言/.test(step.action),
        });
      });
    }
    return steps;
  }
  function useArDetail(run) {
    const { d } = use();
    const [report, show] = useState(null);
    const [error, fail] = useState('');
    const [retry, reload] = useState(0);
    useEffect(() => {
      let closed = false;
      fail('');
      api(d.ws, { op: 'autonomousDetail', id: run.id })
        .then((data) => {
          if (!closed) show({ ...data, results: data.results || [] });
        })
        .catch((e) => {
          if (!closed) fail(e.message || '读取报告失败');
        });
      return () => {
        closed = true;
      };
    }, [d.ws, run.id, run.rev, run.done, run.stage, run.status, retry]);
    return {
      report: report?.id === run.id ? report : null,
      error,
      retry: () => reload((n) => n + 1),
    };
  }
  function ArLoading({ error, retry }) {
    return (
      <div className="ar-message" role="status">
        {error || '正在读取测试报告…'}{' '}
        {error && <B onClick={retry}>重新加载</B>}
      </div>
    );
  }
  function ArBadge({ status, point = false }) {
    const text = point
      ? { 通过: '验证通过', 有问题: '验证失败', 无法执行: '无法执行' }[status]
      : '';
    return (
      <span className="ar-badge" data-status={status}>
        {text || runState(status)}
      </span>
    );
  }
  function ArPair({ expect, actual, process = false }) {
    const suffix = process ? '（执行器）' : '';
    return (
      <div className="ar-pair">
        <div>
          <span>预期结果{suffix}</span>
          {arText(expect) || '未记录预期'}
        </div>
        <div>
          <span>实际结果{suffix}</span>
          {actual}
        </div>
      </div>
    );
  }
  function ArDialog({ className, label, close, children }) {
    const ref = useRef();
    useEffect(() => {
      const node = ref.current;
      node.showModal();
      return () => node.close();
    }, []);
    return (
      <dialog
        ref={ref}
        className={className}
        aria-label={label}
        onCancel={(e) => {
          e.preventDefault();
          e.stopPropagation();
          close();
        }}
        onClick={(e) => {
          if (e.target === ref.current) close();
        }}
      >
        {children}
      </dialog>
    );
  }
  function ArShot({ src, title, mode = 'result', label = '操作后' }) {
    const [large, zoom] = useState(false);
    const [failed, fail] = useState('');
    if (!src) return null;
    if (
      !/^\/api\/dsh-file\/[a-zA-Z0-9_/-]+\.(?:png|jpe?g|webp)$/.test(src) ||
      failed === src
    )
      return (
        <div className="ar-message" role="status">
          截图无法读取
        </div>
      );
    return (
      <>
        <B
          className={'ar-shot ar-' + mode + '-shot'}
          aria-label={'放大' + label + '截图'}
          onClick={() => zoom(true)}
        >
          {mode === 'step' && (
            <span>
              {label}
              <i />
              点击放大
            </span>
          )}
          <img src={mediaUrl(src)} alt={title + ' ' + label} onError={() => fail(src)} />
          {mode === 'proof' && <span>{label} · 点击放大</span>}
        </B>
        {large && (
          <ArDialog
            className="ar-viewer"
            label="查看截图"
            close={() => zoom(false)}
          >
            <B aria-label="关闭截图" onClick={() => zoom(false)}>
              <X />
            </B>
            <img
              src={mediaUrl(src)}
              alt={title + ' ' + label}
              onClick={() => zoom(false)}
            />
          </ArDialog>
        )}
      </>
    );
  }
  function ArNetwork({ rows = [] }) {
    if (!rows.length)
      return <div className="ar-message">没有记录到网络请求</div>;
    return (
      <Table heads={['时间', '方法', '请求地址', '状态', '耗时']}>
        {rows.map((n, i) => (
          <tr key={i}>
            <td>{arTime(n.at)}</td>
            <td>{n.method}</td>
            <td>{n.url}</td>
            <td
              className={
                n.blocked || n.business || n.status >= 400 ? 'ar-failed' : ''
              }
            >
              {n.blocked
                ? '已拦截'
                : [n.status || '未响应', n.business]
                    .filter(Boolean)
                    .join(' · ')}
            </td>
            <td>{arDuration(n.ms)}</td>
          </tr>
        ))}
      </Table>
    );
  }
  function ArRequestEvidence({ step, report }) {
    const network =
      step.network ||
      report.network?.filter(
        (x) => x.result === step.result.id && x.step === step.local,
      ) ||
      [];
    return network.length > 0 ? (
      <details>
        <summary>网络证据（{network.length}）</summary>
        <ArNetwork rows={network} />
      </details>
    ) : null;
  }
  function ArDetails({ step }) {
    return (
      <dl className="ar-dl">
        <dt>动作</dt>
        <dd>
          {step.assertion
            ? '测试点断言'
            : types[step.action] || step.action || '未记录'}
        </dd>
        <dt>操作前地址</dt>
        <dd>{step.beforeUrl || '未记录'}</dd>
        <dt>操作后地址</dt>
        <dd>{step.url || step.afterUrl || '未记录'}</dd>
        {step.target && (
          <>
            <dt>目标</dt>
            <dd>{step.target}</dd>
          </>
        )}
        {step.note && (
          <>
            <dt>说明</dt>
            <dd>{step.note}</dd>
          </>
        )}
      </dl>
    );
  }
  function ArProofStep({ step, report }) {
    return (
      <div className="ar-proof-step">
        <div className="ar-row">
          <b>步骤 {step.local}</b>
          <span>
            {step.assertion ? '测试点断言' : types[step.action] || step.action}
          </span>
          <i />
          {arTime(step.at)}
        </div>
        <div className="ar-proof-actual">
          <span>实际</span>
          {arActual(step)}
        </div>
        <ArShot
          title={step.title}
          mode="proof"
          src={step.after || step.before}
          label={step.after && step.after !== step.before ? '操作后' : '操作前'}
        />
        <details>
          <summary>技术详情</summary>
          <ArDetails step={step} />
          <ArRequestEvidence step={step} report={report} />
          {step.before !== step.after && step.after && (
            <ArShot
              title={step.title}
              mode="proof"
              src={step.before}
              label="操作前"
            />
          )}
        </details>
      </div>
    );
  }
  function ArEvidence({ report, rows, selected, pick, close }) {
    const [full, enlarge] = useState(false);
    const [active, set] = useState(0);
    const index = rows.findIndex((x) => x.id === selected.id);
    const steps = arSteps(report).filter((x) => x.result.id === selected.id);
    const current = steps[active] || steps[0];
    const assertions = steps.filter((s) => s.assertion);
    const count = new Set(
      steps.flatMap(arShots).concat(selected.screenshot).filter(Boolean),
    ).size;
    const move = (n) => {
      pick(rows[index + n].id);
      set(0);
    };
    return (
      <ArDialog
        className={'ar-evidence' + (full ? ' ar-max' : '')}
        label="测试点详情"
        close={close}
      >
        <div className="ar-proof-shell">
          <header>
            <Compass />
            <div>
              <h2>{selected.name}</h2>
              <small>测试点详情 / {selected.module || report.name}</small>
            </div>
            <i />
            <ArBadge status={selected.status} point />
            <B
              link
              aria-label={full ? '退出全屏' : '全屏'}
              onClick={() => enlarge(!full)}
            >
              {full ? <Minimize /> : <Maximize />}
            </B>
            <B link aria-label="关闭窗口" onClick={close}>
              <X />
            </B>
          </header>
          <div className="ar-proof-body" key={selected.id}>
            <div className="ar-row">
              业务断言
              <span>
                {selected.source ||
                  (selected.point ? '测试点登记' : '自主测试')}
              </span>
              <i />
              {arTime(selected.at || steps[0]?.at || report.date)}
            </div>
            <div className="ar-proof-pair">
              <div>
                <b>明确预期</b>
                <span>{arText(selected.expect) || '未记录预期'}</span>
              </div>
              <div>
                <b>实际结果</b>
                <span>{arActual(selected)}</span>
              </div>
            </div>
            <details>
              <summary>业务依据与条件核对（{assertions.length}）</summary>
              {selected.point && (
                <div>
                  关联测试点　{selected.point}
                  {selected.pointRev && ' / v' + selected.pointRev}
                </div>
              )}
              {selected.precondition && (
                <p>前置条件　{selected.precondition}</p>
              )}
              {selected.intent && <p>业务场景　{selected.intent}</p>}
              {assertions.map((s) => (
                <ArPair
                  key={s.number}
                  expect={s.expected}
                  actual={arActual(s)}
                />
              ))}
              {!assertions.length && (
                <div className="ar-message">
                  {selected.note || '未记录独立断言'}
                </div>
              )}
            </details>
            <div className="ar-row ar-proof-heading">
              <b>步骤与截图</b>
              {steps.length} 步 · {count} 张截图
            </div>
            {!current ? (
              selected.screenshot ? (
                <ArShot
                  src={selected.screenshot}
                  title={selected.name}
                  mode="proof"
                />
              ) : (
                <div className="ar-message">
                  {selected.note || '没有执行步骤及截图'}
                </div>
              )
            ) : (
              <div className="ar-proof-grid">
                <div>
                  {steps.map((step) => (
                    <B
                      key={step.number}
                      aria-selected={current === step}
                      onClick={() => set(step.local - 1)}
                    >
                      <span>{arNumber(step.local)}</span>
                      <span>{step.title}</span>
                      <span data-status={step.status}>
                        {runState(step.status)}
                      </span>
                    </B>
                  ))}
                </div>
                <ArProofStep
                  key={current.number}
                  step={current}
                  report={report}
                />
              </div>
            )}
          </div>
          <footer>
            <B disabled={index <= 0} onClick={() => move(-1)}>
              <ChevronRight style={{ transform: 'rotate(180deg)' }} />
              上一项
            </B>
            <span>
              {index + 1} / {rows.length}
            </span>
            <B disabled={index >= rows.length - 1} onClick={() => move(1)}>
              下一项
              <ChevronRight />
            </B>
            <i />
            <B onClick={close}>关闭详情</B>
          </footer>
        </div>
      </ArDialog>
    );
  }

  function ArProcess({ report, steps, number, pick }) {
    const [q, query] = useState('');
    const [filter, set] = useState('');
    const rows = steps.filter(
      (s) =>
        (!filter || s.status === filter) &&
        [s.title, s.action, s.url, s.target]
          .join(' ')
          .toLowerCase()
          .includes(q.toLowerCase().trim()),
    );
    const current = rows.find((s) => s.number === number) || rows[0];
    const box = useRef();
    useEffect(() => {
      const el = box.current?.querySelector('[aria-selected="true"]');
      if (!el) return;
      const view = box.current.getBoundingClientRect(),
        rect = el.getBoundingClientRect();
      if (rect.top < view.top) box.current.scrollTop -= view.top - rect.top;
      if (rect.bottom > view.bottom)
        box.current.scrollTop += rect.bottom - view.bottom;
    }, [current?.number]);
    return (
      <div className="ar-process">
        <div className="ar-card ar-process-list">
          <div className="ar-row">
            <b>执行步骤</b>
            <i />
            {rows.length} 步
          </div>
          <input
            type="search"
            aria-label="搜索步骤"
            placeholder="搜索步骤名称、动作或页面地址"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
          <Sel
            value={filter}
            on={set}
            empty="全部步骤"
            options={[...new Set(steps.map((x) => x.status))]}
          />
          <div className="ar-steps" ref={box}>
            {rows.map((s) => (
              <B
                key={s.number}
                aria-selected={s === current}
                onClick={() => pick(s.number)}
              >
                <code>{arNumber(s.number)}</code>
                <div>
                  <b>{s.title}</b>
                  <div className="ar-row">
                    <ArBadge status={s.status} />
                    测试步骤<span>{arShots(s).length} 张截图</span>
                  </div>
                </div>
              </B>
            ))}
          </div>
        </div>
        <div className="ar-card ar-process-step" key={current?.number}>
          {!current ? (
            <div className="ar-message">
              {steps.length ? '没有匹配的步骤' : report.note || '没有执行步骤'}
            </div>
          ) : (
            <>
              <div className="ar-row">
                步骤 {arNumber(current.number)} · 测试步骤
                <i />
                <ArBadge status={current.status} />
              </div>
              <b>{current.title}</b>
              <div className="ar-step-time">
                {current.id || current.result.id + '_' + current.local} ·{' '}
                {arTime(current.at)} · 耗时 {arDuration(current.ms)}
              </div>
              {current.assertion ? (
                <ArPair
                  process
                  expect={current.expected}
                  actual={arActual(current)}
                />
              ) : (
                <div className="ar-step-actual">
                  实际结果 · {arActual(current)}
                </div>
              )}
              <ArShot
                title={current.title}
                mode="step"
                src={current.after || current.before}
                label={
                  current.after && current.after !== current.before
                    ? '操作后'
                    : '操作前'
                }
              />
              <details>
                <summary>CLI 操作与验证证据</summary>
                <div>
                  {current.result.name}　{arActual(current.result)}
                </div>
                <ArRequestEvidence step={current} report={report} />
                {current.after && current.before !== current.after && (
                  <ArShot
                    title={current.title}
                    mode="step"
                    src={current.before}
                    label="操作前"
                  />
                )}
              </details>
              <details open>
                <summary>{current.assertion ? '断言详情' : '步骤详情'}</summary>
                <ArDetails step={current} />
              </details>
              {(current.assertion || current.output) && (
                <details>
                  <summary>本步输出</summary>
                  <div>{arText(current.output) || arActual(current)}</div>
                </details>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  function ArMetrics({ report }) {
    const { total, passed, failed, pending } = arOutcome(report);
    return (
      <div className="ar-card ar-metrics">
        {[
          ['测试点', total],
          ['通过', passed],
          ['未通过', failed],
          ['待验证', pending],
        ].map(([k, v]) => (
          <div key={k}>
            {k}
            <b>{v}</b>
          </div>
        ))}
        <div>
          <b>测试总结</b>
          <div>{arSummary(report)}</div>
        </div>
      </div>
    );
  }
  function ArScenario({ report, selected, steps, proof, showStep }) {
    const { call, nav, busy } = use();
    const last = steps.filter((s) => s.result.id === selected.id).at(-1);
    const reason =
      report.status === '执行中'
        ? '请等待执行结束'
        : selected.draftable
          ? ''
          : '当前场景缺少可复用的步骤或断言';
    return (
      <div className="ar-card ar-scenario" key={selected.id}>
        <div className="ar-row">
          <b>{selected.name}</b>
          <i />
          <ArBadge point status={selected.status} />
        </div>
        <div className="ar-describe">
          {[
            selected.module,
            report.retry ? '复验测试点' : '初始测试点',
            (selected.attempts ?? (last ? 1 : 0)) + ' 次尝试',
          ]
            .filter(Boolean)
            .join(' · ')}
        </div>
        <ArPair expect={selected.expect} actual={arActual(selected)} />
        {selected.status !== '通过' &&
          selected.note &&
          selected.note !== arActual(selected) && <p>{selected.note}</p>}
        <div className="ar-buttons">
          <B onClick={proof}>查看证据</B>
          {last && (
            <B onClick={() => showStep(last.number)}>查看第 {last.number} 步</B>
          )}
          <B
            title={reason}
            disabled={busy || !!reason}
            onClick={() =>
              call(
                { op: 'autonomousDraft', id: report.id, result: selected.id },
                (script) => nav('自动化用例', script.id),
              )
            }
          >
            <FileCheck2 />
            转为自动化用例
          </B>
        </div>
        <ArShot
          title={selected.name}
          src={selected.screenshot || last?.after}
        />
      </div>
    );
  }
  function ArResults({ report, steps, picked, pick, showStep }) {
    const [summary, view] = useState(false);
    const [filter, set] = useState('');
    const [q, query] = useState('');
    const [table, mode] = useState(false);
    const [evidence, proof] = useState(false);
    const all = report.results;
    const rows = all.filter(
      (x) =>
        (!filter || x.status === filter) &&
        [x.name, x.expect, arActual(x), x.module]
          .join(' ')
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    );
    const selected = rows.find((x) => x.id === picked) || rows[0];
    const filters = ['', ...new Set(all.map((x) => x.status))];
    const done = all.filter(
      (x) => !['未执行', '执行中'].includes(x.status),
    ).length;
    return (
      <>
        <div className="ar-switch">
          <B aria-selected={!summary} onClick={() => view(false)}>
            测试点结果 · {all.length}
          </B>
          <B aria-selected={summary} onClick={() => view(true)}>
            测试总结
          </B>
        </div>
        {summary ? (
          <div className="ar-card ar-summary">
            <b>测试总结</b>
            <p>{report.note}</p>
            {arSummary(report)
              .split('　')
              .map((s, i) => (
                <div key={i}>{s}</div>
              ))}
          </div>
        ) : (
          <>
            <ArMetrics report={report} />
            <details className="ar-path">
              <summary>业务路径 · {all.length} 个计划场景</summary>
              <div>
                {all.map((r, i) => (
                  <B
                    link
                    key={r.id}
                    onClick={() => {
                      pick(r.id);
                      mode(false);
                      query('');
                      set('');
                    }}
                  >
                    {arNumber(i + 1)}　{r.name}
                  </B>
                ))}
              </div>
            </details>
            <div className="ar-processed">
              已处理 / 总数　　{report.retry ? '复验测试点' : '初始测试点'}{' '}
              <b>
                {done} / {all.length}
              </b>
            </div>
            <div className="ar-controls">
              {filters.map((f) => (
                <B
                  key={f}
                  data-status={f}
                  aria-selected={filter === f}
                  onClick={() => set(f)}
                >
                  {f || '全部'}
                  <b>{f ? arCount(all, f) : all.length}</b>
                </B>
              ))}
              <i />
              <input
                type="search"
                aria-label="搜索场景"
                placeholder="搜索场景、预期或实际结果"
                value={q}
                onChange={(e) => query(e.target.value)}
              />
              <B onClick={() => mode(!table)}>
                {table ? '分栏查看' : '表格查看'}
              </B>
            </div>
            {!rows.length ? (
              <div className="ar-card ar-message">
                {all.length ? '没有匹配的场景' : report.note || '未生成测试点'}
              </div>
            ) : table ? (
              <div className="ar-card">
                <Table
                  heads={['测试点', '预期结果', '实际结果', '状态', '操作']}
                >
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <B
                          link
                          onClick={() => {
                            pick(row.id);
                            mode(false);
                          }}
                        >
                          {row.name}
                        </B>
                      </td>
                      <td>{arText(row.expect)}</td>
                      <td>{arActual(row)}</td>
                      <td>
                        <ArBadge status={row.status} point />
                      </td>
                      <td>
                        <B
                          link
                          onClick={() => {
                            pick(row.id);
                            proof(true);
                          }}
                        >
                          查看证据
                        </B>
                      </td>
                    </tr>
                  ))}
                </Table>
              </div>
            ) : (
              <div className="ar-results">
                <div className="ar-card ar-result-list">
                  {rows.map((row) => (
                    <B
                      key={row.id}
                      aria-selected={row === selected}
                      onClick={() => pick(row.id)}
                    >
                      <span>{arNumber(all.indexOf(row) + 1)}</span>
                      <span>{row.name}</span>
                      <ArBadge status={row.status} point />
                    </B>
                  ))}
                </div>
                <ArScenario
                  report={report}
                  selected={selected}
                  steps={steps}
                  proof={() => proof(true)}
                  showStep={showStep}
                />
              </div>
            )}
            {evidence && selected && (
              <ArEvidence
                report={report}
                rows={rows}
                selected={selected}
                pick={pick}
                close={() => proof(false)}
              />
            )}
          </>
        )}
      </>
    );
  }
  function ArFindings({ report, pick }) {
    const issues = report.results.filter((r) => r.status !== '通过');
    return (
      <div className="ar-card ar-summary">
        <div className="ar-row">
          <b>发现与缺陷</b>
          {issues.length} 项<i />
          {arCount(issues, '有问题')} 项未通过
        </div>
        {issues.length ? (
          <Table heads={['场景', '状态', '预期结果', '实际结果与原因', '操作']}>
            {issues.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td>
                  <ArBadge point status={r.status} />
                </td>
                <td>{r.expect}</td>
                <td>
                  {arActual(r)} {r.note !== arActual(r) && r.note}
                </td>
                <td>
                  <B link onClick={() => pick(r.id)}>
                    查看测试点
                  </B>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <div className="ar-message">
            {report.results.length
              ? '本轮没有未通过或待验证的测试点'
              : '没有可供分析的测试点'}
          </div>
        )}
      </div>
    );
  }
  function ArAnalysis({ report }) {
    const network = report.network || [];
    const events = report.events || [];
    const modules = new Map();
    for (const r of report.results) {
      const k = r.module || '未分组';
      if (!modules.has(k)) modules.set(k, []);
      modules.get(k).push(r);
    }
    return (
      <div className="ar-analysis">
        <ArMetrics report={report} />
        <div className="ar-card ar-summary">
          <b>模块覆盖</b>
          <Table heads={['模块', '测试点', '通过', '未通过', '待验证']}>
            {Array.from(modules, ([name, results]) => {
              const { total, passed, failed, pending } = arOutcome({ results });
              return (
                <tr key={name}>
                  <td>{name}</td>
                  <td>{total}</td>
                  <td>{passed}</td>
                  <td>{failed}</td>
                  <td>{pending}</td>
                </tr>
              );
            })}
          </Table>
        </div>
        <div className="ar-card ar-summary">
          <div className="ar-row">
            <b>网络证据</b>
            {network.length} 条请求
            <i />
            {network.filter((x) => x.status >= 400 || x.business).length}{' '}
            条错误响应　
            {network.filter((x) => x.blocked).length} 条已拦截
          </div>
          <ArNetwork rows={network} />
        </div>
        <details className="ar-card ar-summary">
          <summary>运行记录（{events.length}）</summary>
          {events.map((e, i) => (
            <p key={i}>
              {arTime(e.at)}　{e.stage}　{e.note}
            </p>
          ))}
        </details>
      </div>
    );
  }

  function arRetry(report, range, context) {
    const { call, nav, d } = context;
    return call({ op: 'autonomous', retry: report.id, range }, ({ token }) =>
      nav('探索测试', '', d.ws, { tab: 'history', token }),
    );
  }
  function AutoRetry({ run }) {
    const context = use();
    const { report, error, retry } = useArDetail(run);
    const [selection, set] = useState(null);
    const rows = report?.results || [];
    const all = rows.map((r) => r.id);
    const others = rows.filter((r) => r.status !== '通过').map((r) => r.id);
    const ids = selection ?? (others.length ? others : all);
    const close = () => context.M(null);
    return (
      <Dialog
        title="选择复验范围"
        sub={run.name}
        close={close}
        foot={
          <>
            <B onClick={close}>取消</B>
            <B
              primary
              disabled={
                !report ||
                !!error ||
                !ids.length ||
                context.busy ||
                !!context.d.active
              }
              onClick={() => arRetry(report, ids, context)}
            >
              开始复验（{ids.length}）
            </B>
          </>
        }
      >
        {!report ? (
          <ArLoading error={error} retry={retry} />
        ) : (
          <>
            <div className="ar-row ar-retry">
              <B onClick={() => set(all)}>全部测试点</B>
              <B onClick={() => set(others)}>未通过和待验证</B>
              <B onClick={() => set([])}>清空</B>
              <i />
              已选 {ids.length} / {all.length}
            </div>
            {rows.map((r) => (
              <label key={r.id} className="ar-row ar-retry-row">
                <input
                  type="checkbox"
                  checked={ids.includes(r.id)}
                  onChange={(e) =>
                    set(
                      e.target.checked
                        ? [...ids, r.id]
                        : ids.filter((id) => id !== r.id),
                    )
                  }
                />
                {r.name}
                <i />
                <ArBadge point status={r.status} />
              </label>
            ))}
            {!rows.length && (
              <div className="ar-message">没有可复验的测试点</div>
            )}
          </>
        )}
      </Dialog>
    );
  }
  // Markdown is portable, all test output is quoted as data, including text from tested pages.
  function arDownload(report) {
    const { total, passed, failed, pending } = arOutcome(report);
    const text = (value) =>
      arText(value)
        .replace(/[\r\n]+/g, ' ')
        .replace(/[\x60*_<>!#\[\]\\]/g, '\\$&');
    const lines = [
      '# 自主测试报告',
      '',
      text(report.name),
      '',
      text(report.goal),
      '',
      [
        report.environment,
        report.loginName,
        date(report.date),
        arDuration(report.ms),
      ]
        .filter(Boolean)
        .map(text)
        .join(' / '),
      '',
      '共 ' +
        total +
        ' 项，' +
        passed +
        ' 项通过，' +
        failed +
        ' 项未通过，' +
        pending +
        ' 项待验证。',
      '',
    ];
    for (const r of report.results) {
      lines.push(
        '## ' + text(r.name) + '（' + text(r.status) + '）',
        '',
        '- 预期结果　' + text(r.expect),
        '- 实际结果　' + text(arActual(r)),
      );
      if (r.note && r.note !== arActual(r))
        lines.push('- 说明　' + text(r.note));
      for (const [i, s] of (r.steps || []).entries()) {
        lines.push(
          '- 第 ' +
            (i + 1) +
            ' 步　' +
            [s.label, s.status, s.expected, arActual(s)]
              .filter(Boolean)
              .map(text)
              .join(' / '),
        );
      }
      lines.push('');
    }
    lines.push(
      '## 网络证据',
      '',
      ...(report.network || []).map(
        (n) =>
          '- ' +
          [
            n.method,
            n.url,
            n.blocked
              ? '已拦截'
              : [n.status, n.business].filter(Boolean).join(' · '),
            arDuration(n.ms),
          ]
            .map(text)
            .join(' '),
      ),
    );
    saveFile('自主测试报告-' + report.id + '.md', lines.join('\n'));
  }
  function AutonomousReport({ run }) {
    const context = use();
    const { d, M, nav, call, busy } = context;
    const { report, error, retry } = useArDetail(run);
    const [tab, view] = useState('测试结果');
    const [picked, pick] = useState(() => new URLSearchParams(location.hash.split('?')[1]).get('result') || '');
    const [number, step] = useState(1);
    const [open, details] = useState(false);
    const [menu, more] = useState(false);
    const back = () => nav('探索测试', '', d.ws, { tab: 'history' });
    const backButton = (
      <B className="link ar-back" onClick={back}>
        <ArrowLeft />
        返回自主测试
      </B>
    );
    if (!report)
      return (
        <div className="ar-report">
          {backButton}
          <ArLoading error={error} retry={retry} />
        </div>
      );
    const { total, allPassed } = arOutcome(report);
    const running =
      (!!d.active && d.active === report.token) || report.status === '执行中';
    const steps = arSteps(report);
    const disabled = busy || !!d.active || running || !total;
    const status =
      allPassed && !running && report.status === '通过'
        ? total + ' 项场景全部通过'
        : report.status;
    const title = report.environment || report.env;
    const task = () => nav('探索测试', '', d.ws, { task: report.explore });
    return (
      <div className="ar-report">
        {backButton}
        <div className="ar-top">
          <h1>自主测试报告</h1>
          <div className="ar-buttons">
            <B
              disabled={disabled}
              onClick={() => M(<AutoRetry run={report} />)}
            >
              选择复验范围
            </B>
            <B
              className="ar-repeat"
              disabled={disabled}
              onClick={() =>
                arRetry(
                  report,
                  report.results.map((x) => x.id),
                  context,
                )
              }
            >
              再次测试
            </B>
            <B onClick={() => arDownload(report)}>下载报告</B>
            <div
              className="ar-more"
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) more(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') more(false);
              }}
            >
              <B aria-expanded={menu} onClick={() => more(!menu)}>
                更多
                <ChevronDown />
              </B>
              {menu && (
                <div>
                  <B
                    link
                    onClick={() => {
                      more(false);
                      view('测试分析');
                    }}
                  >
                    查看网络证据
                  </B>
                  {report.results.length>0 && !running && <>
                    <B link onClick={()=>{more(false);M(<P4Compare current={report} resultId={picked}/>);}}>复测对比</B>
                    <B link onClick={()=>{more(false);M(<P4Note run={report} resultId={picked}/>);}}>保存到知识库</B>
                  </>}
                  <B
                    link
                    disabled={running || busy}
                    onClick={async () => {
                      more(false);
                      if (await confirmAction('确认删除本次自主测试报告？'))
                        call({ op: 'autonomousDelete', id: report.id }, back);
                    }}
                  >
                    删除报告
                  </B>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="ar-row ar-title">
          <b>{report.name}</b>
          <span data-status={report.status}>
            {allPassed && !running && report.status === '通过' && (
              <CheckCircle />
            )}
            {status}
          </span>
        </div>
        <div className="ar-row ar-meta">
          {title && <span>{title}</span>}
          {(report.loginName || report.role) && (
            <span>{report.loginName || report.role}</span>
          )}
          <span>{arTime(report.date)} 开始</span>
          <span>{report.status === '执行中' ? '计时中' : '耗时 ' + arDuration(report.ms)}</span>
          <B link aria-expanded={open} onClick={() => details(!open)}>
            运行详情
            <ChevronDown />
          </B>
          {report.explore && (
            <B link onClick={task}>
              查看所属任务
            </B>
          )}
        </div>
        <div
          className={'ar-goal' + (open ? ' ar-expanded' : '')}
          title={report.goal}
        >
          目标 · {report.goal || report.name}
        </div>
        {open && (
          <div className="ar-card ar-summary">
            <dl className="ar-dl">
              <dt>运行编号</dt>
              <dd>{report.id}</dd>
              <dt>角色</dt>
              <dd>{report.role || '未指定'}</dd>
              <dt>执行状态</dt>
              <dd>
                {report.status}　{report.stage}
              </dd>
              <dt>执行说明</dt>
              <dd>{report.note || '—'}</dd>
            </dl>
            {report.videoError && <p>{report.videoError}</p>}
            {/^\/api\/dsh-file\/[a-zA-Z0-9_/-]+\.webm$/.test(report.video) && (
              <details>
                <summary>脱敏步骤回放</summary>
                <video src={mediaUrl(report.video)} controls preload="none" />
              </details>
            )}
          </div>
        )}
        {running && <AutoProgress token={report.token} />}
        {error && <ArLoading error={error} retry={retry} />}
        <div className="ar-tabs">
          {['测试结果', '执行过程', '发现与缺陷', '测试分析'].map((t, i) => (
            <B key={t} aria-selected={tab === t} onClick={() => view(t)}>
              {t}
              {i === 1 && <span>{steps.length}</span>}
            </B>
          ))}
        </div>
        {tab === '测试结果' && (
          <ArResults
            report={report}
            steps={steps}
            picked={picked}
            pick={pick}
            showStep={(n) => {
              step(n);
              view('执行过程');
            }}
          />
        )}
        {tab === '执行过程' && (
          <ArProcess
            report={report}
            steps={steps}
            number={number}
            pick={step}
          />
        )}
        {tab === '发现与缺陷' && (
          <ArFindings
            report={report}
            pick={(id) => {
              pick(id);
              view('测试结果');
            }}
          />
        )}
        {tab === '测试分析' && <ArAnalysis report={report} />}
      </div>
    );
  }

  return { AutoRetry, AutonomousReport };
}
