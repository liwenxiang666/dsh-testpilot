import { confirmAction } from './p5-session.js';
import React, {
  useEffect,
  useState,
  useRef,
  createContext,
  useContext,
} from 'react';
import { createRoot } from 'react-dom/client';
import {
  LayoutGrid,
  History,
  ListChecks,
  CircleHelp,
  ChevronRight,
  PanelLeft,
  SkipForward,
  FileCheck,
  createLucideIcon,
  FileCode,
  FileCheck2,
  ScanEye,
  CheckCheck,
  CirclePause,
  ClipboardList,
  UserRoundCheck,
  FileSearch,
  ShieldCheck,
  CalendarCheck,
  BookOpen,
  FileText,
  NotebookText,
  Folder,
  Network,
  Settings2,
  Layers,
  Terminal,
  Monitor,
  Files,
  ChartNoAxesCombined,
  ClipboardCheck,
  Compass,
  Workflow,
  FileChartColumn,
  ChevronDown,
  Plus,
  Search,
  RefreshCw,
  Upload,
  MessageSquareText,
  Play,
  CheckCircle,
  TriangleAlert,
  Timer,
  RotateCw,
  ArrowLeft,
  GitBranch,
  Maximize,
  Minimize,
  SquareStack,
  Target,
  Info,
  Sparkles,
  Check,
  BetweenHorizontalStart,
  FolderClosed,
  X,
  Download,
  ArrowRight,
  GripVertical,
  ListFilter,
} from 'lucide-react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { UserRound as KBUser, Filter as KBFilter } from 'lucide-react';
import {
  Canvas as KMCanvas,
  Handle as KMHandle,
  Position as KMPosition,
  Background as KMBackground,
  MiniMap as KMMiniMap,
} from './vendor/xyflow.js';
import { buildKnowledgeFlow } from './knowledge-flow.js';
import './vendor/xyflow.css';
import './knowledge-p1.css';
import './doc-p1.css';
import './desk.css';
import './desk-reference.css';
import './sessions.css';
import './shell.css';
import './project-overview.css';
import './review-queue.css';
import './point-p1.css';
import './source-p1.css';
import './project-p1.css';
import './web-overview.css';
import './p2-session.css';
import './p2-tasks.css';
import './p2-report.css';
import {
  Clock3 as CaseClock,
  Trash2 as CaseTrash,
  Disc as CaseRecord,
  ChevronLeft as CaseLeft,
} from 'lucide-react';
import './p3-cases.css';
import './p3-editor.css';
import './p3-suites.css';
import './p4-coverage.css';
import './p4-reports.css';
import { createInsights } from './p4-insights.jsx';
import { createReportViews } from './p2-report.jsx';
import { apiRoot, mediaUrl, session, provider, chooseProvider, modelLabel, postHeaders } from './runtime.js';
import './testpilot.css';
function RichText({ text }) {
  const html = React.useMemo(
    () =>
      DOMPurify.sanitize(marked.parse(text || ''), {
        RETURN_DOM_FRAGMENT: true,
        ALLOWED_TAGS: [
          'a',
          'p',
          'br',
          'pre',
          'code',
          'h1',
          'h2',
          'h3',
          'h4',
          'h5',
          'ul',
          'ol',
          'li',
          'b',
          'strong',
          'em',
          'i',
          'table',
          'thead',
          'th',
          'td',
          'tr',
          'tbody',
          'blockquote',
          'hr',
          'del',
        ],
        ALLOWED_ATTR: ['href'],
      }),
    [text],
  );
  const root = useRef();
  useEffect(() => {
    const safe = html.cloneNode(true);
    for (const link of safe.querySelectorAll('a')) {
      if (/^https?:\/\//i.test(link.getAttribute('href') || '')) {
        link.rel = 'noopener noreferrer';
        link.target = '_blank';
      } else link.replaceWith(...link.childNodes);
    }
    root.current.replaceChildren(safe);
  }, [html]);
  return <div className="prose" ref={root} />;
}
const management = [
  ['WORKSPACE  工作区', ['项目概览', LayoutGrid]],
  ['CATALOG  项目资料', ['项目文档', FileText], ['知识库', BookOpen]],
  [
    'SOURCE  源码分析',
    ['源码与版本', GitBranch],
    ['业务分析', Search],
    ['变更影响', GitBranch],
    ['回归清单', ListChecks],
  ],
  ['DESIGN  测试设计', ['功能需求', Layers], ['测试点', ListChecks]],
  [
    'REVIEW  人工审批',
    ['需求审批', FileText],
    ['测试点审批', Check],
    ['变更复核', History],
  ],
];
const WebIdentity = createLucideIcon('WebIdentity', [
  ['path', { d: 'M12 2 21 6v5c0 5-4 8-9 11-5-3-9-6-9-11V6Z', key: 'shield' }],
  ['circle', { cx: 12, cy: 10, r: 2.4, key: 'head' }],
  ['path', { d: 'M8 16a4 4 0 0 1 8 0', key: 'body' }],
]);
const WebCoverage = createLucideIcon('WebCoverage', [
  ['path', { d: 'M3 21h18M5 16v-5m7 5V3m7 13V8', key: 'bars' }],
]);
const web = [
  ['', ['测试概览', LayoutGrid]],
  [
    '测试准备',
    ['环境配置', Monitor],
    ['登录状态', WebIdentity],
    ['公共流程', Workflow],
  ],
  [
    '测试执行',
    ['探索测试', Compass],
    ['自动化用例', FileCheck],
    ['测试套件', Layers],
    ['逐步调试', SkipForward],
  ],
  ['结果分析', ['测试报告', FileText], ['覆盖率分析', WebCoverage]],
];

const C = createContext(),
  use = () => useContext(C);
function useUnsavedChanges(dirty) {
  const { unsaved } = use();
  React.useLayoutEffect(() => {
    unsaved.current = dirty;
    if (!dirty) return;
    const prompt = (event) => {
      if (!unsaved.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', prompt);
    return () => {
      unsaved.current = false;
      window.removeEventListener('beforeunload', prompt);
    };
  }, [dirty, unsaved]);
  return () => { unsaved.current = false; };
}

function useChatScope(scope) {
  const { chatScope } = use();
  React.useLayoutEffect(() => {
    chatScope.current = scope;
    return () => { if (chatScope.current === scope) chatScope.current = {}; };
  });
}
const date = (x) =>
  x
    ? new Date(x).toLocaleString('sv-SE').slice(0, 16).replaceAll('-', '/')
    : '—';
const short = (x) => x?.slice(0, 12),
  code = (x) =>
    (({ script: 'CAS', point: 'PT', doc: 'DOC', run: 'RUN', req: 'REQ' })[
      x.kind
    ] || 'ID') +
    '_' +
    short(x.id);

const find = (arr, k) => arr.find((x) => x.id === k);
const isBad = (x) => ['有问题', '无法执行', '失败', '受阻'].includes(x.status);
const types = {
  click: '点击',
  fill: '输入',
  press: '按键',
  select: '选择',
  reload: '刷新',
  text: '文本相等',
  contains: '包含文本',
  count: '数量',
  value: '输入值',
  attribute: '属性',
  visible: '可见',
  hidden: '隐藏',
  disabled: '禁用',
  enabled: '启用',
};
const runState = (s) =>
  ({ 有问题: '失败', 无法执行: '受阻' })[s] || s || '未执行';
function Tag({ children: x }) {
  return (
    <span className="tag" data-x={x}>
      {x}
    </span>
  );
}
function B({ children, onClick, primary, link, disabled, title, ...rest }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={primary ? 'primary' : link ? 'link' : ''}
      {...rest}
    >
      {children}
    </button>
  );
}
function Sel({ value, on, options, label, empty, disabled }) {
  return (
    <select
      disabled={disabled}
      aria-label={label || empty}
      value={value ?? ''}
      onChange={(e) => on(e.target.value)}
    >
      {empty && <option value="">{empty}</option>}
      {options.map((x) =>
        typeof x === 'string' ? (
          <option key={x}>{x}</option>
        ) : (
          <option key={x.id} value={x.id}>
            {x.name}
          </option>
        ),
      )}
    </select>
  );
}
function Query({ v, on, placeholder = '搜索名称' }) {
  return (
    <label className="query">
      <Search />
      <input
        value={v}
        aria-label={placeholder}
        onChange={(e) => on(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}
function Table({ heads, children, empty = '暂无数据' }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {heads.map((v, i) => (
              <th key={i}>{v}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {children?.length === 0 ? (
            <tr>
              <td colSpan={heads.length} className="blank">
                {empty}
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  );
}
function Dialog({ title, sub, close, children, foot, wide = false }) {
  const { msg, busy } = use();
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      data-dialog={title}
      ref={ref}
      className={wide ? 'wide' : title === '录制登录状态' ? 'loginBox' : ''}
      onCancel={(e) => {
        e.preventDefault();
        const light = ref.current.querySelector('.light');
        if (light) return light.click();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section className="dialog">
        <header>
          <div>
            <small>{sub}</small>
            <h2>{title}</h2>
          </div>
          <B aria-label="关闭窗口" onClick={close}>
            <X />
          </B>
        </header>
        <div className="inside">{children}</div>
        <footer>
          <em>{msg || (busy ? '处理中…' : '')}</em>
          {foot || <B onClick={close}>关闭</B>}
        </footer>
      </section>
    </dialog>
  );
}
function Header({ title, sub, eng, children }) {
  return (
    <header className="heading">
      <div>
        {eng && (
          <strong className="eng">
            {/^[A-Z]/.test(eng) ? 'TESTPILOT　/　' : ''}
            {eng}
          </strong>
        )}
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="line">{children}</div>
    </header>
  );
}
function Tabs({ v, on, names }) {
  return (
    <div className="tabs">
      {names.map((x, i) => (
        <button key={i} aria-selected={v === i} onClick={() => on(i)}>
          {x}
        </button>
      ))}
    </div>
  );
}
function Pager({ rows, n, set, size = 10, resize }) {
  let last = Math.max(0, Math.ceil(rows.length / size) - 1);
  useEffect(() => {
    if (n > last) set(last);
  }, [n, last, set]);
  return (
    <footer>
      <span>
        共 {rows.length} 条 · 第 {n + 1} / {last + 1} 页
      </span>
      <i />
      每页{' '}
      <Sel
        label="每页条数"
        options={['10', '20', '50']}
        value={String(size)}
        on={(v) => {
          resize(Number(v));
          set(0);
        }}
      />{' '}
      条
      <B disabled={!n} onClick={() => set(n - 1)}>
        上一页
      </B>
      <B disabled={n >= last} onClick={() => set(n + 1)}>
        下一页
      </B>
    </footer>
  );
}
function Stats({ cards, group = false }) {
  return (
    <div
      className={'cards ' + (group ? 'group' : '')}
      style={{ '--cols': cards.length === 5 ? 3 : cards.length }}
    >
      {cards.map(([name, value, desc, I, action], i) => (
        <button key={name} disabled={!action} onClick={action}>
          <span>{I && <I />}</span>
          <div>
            {name}
            <b>{value}</b>
            {desc && <small>{desc}</small>}
          </div>
        </button>
      ))}
    </div>
  );
}
async function api(ws, body, hist, snapshot) {
  const r = await fetch(
    apiRoot + '/dsh?' +
      new URLSearchParams({
        ws,
        ...(snapshot ? { snapshot } : {}),
        ...(hist ? { history: hist } : {}),
      }),
    body
      ? {
          method: 'POST',
          headers: postHeaders(),
          body: JSON.stringify({ ws, ...body }),
        }
      : {},
  ).catch(() => {
    throw Error(body && body.op !== 'context'
      ? '连接中断，请先刷新核对操作结果再重试。'
      : '无法连接本机测试服务，请检查服务后重试。');
  });
  const d = await r.json().catch(() => {
    throw Error('测试服务响应异常（HTTP ' + r.status + '），请稍后重试。');
  });
  if (!r.ok) throw Error(d.error || '测试服务请求失败（HTTP ' + r.status + '）');
  return d;
}
function saveFile(name, data) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const aliases = {
  auto: '自动化用例',
  reports: '测试报告',
  settings: '环境配置',
  overview: '测试概览',
  suites: '测试套件',
  cases: '自动化用例',
  sources: '项目文档',
  points: '测试点',
  impact: '变更影响',
  retest: '回归清单',
};
const param = new URLSearchParams(location.search);
const cwd = param.get('cwd') || '';
const embedded = window.parent !== window;
// Both panels are remounted by Harness. Keep only an explicit manual
// selection, scoped to this tab, conversation AND directory. A deep link or
// "仅本次打开" must never overwrite the project's permanent association.
const panelChoice = embedded && session ? 'testpilot.choice.' + JSON.stringify([session, cwd]) : '';
const host = window.location.origin;
const webPages = new Set(web.flatMap(([, ...g]) => g.map(([n]) => n)));
const names = {
  知识库: '项目知识库',
  功能需求: '模块需求',
  源码与版本: '源码管理',
  业务分析: '需求分析',
  变更影响: '版本分析',
  探索测试: '自主测试',
};
const labelOf = (p) => names[p] || p;
function route() {
  const args = new URLSearchParams(location.hash.split('?')[1]);
  const raw =
    args.get('page') ||
    aliases[args.get('section')] ||
    (param.get('space') === 'web' ? '测试概览' : '项目概览');
  const page =
    raw === '公共流程与状态'
      ? '公共流程'
      : Object.keys(names).find((n) => names[n] === raw) || raw;
  return {
    ...Object.fromEntries(args),
    page,
    ws:
      args.get('ws') ||
      args.get('id') ||
      param.get('ws') ||
      (!embedded && !cwd ? localStorage.getItem('testpilot.current') : '') ||
      '',
    key: args.get('key') || '',
    snapshot: args.get('snapshot') || '',
  };
}
function App() {
  const unsaved = useRef(false), chatScope = useRef({});
  const position = () => ({ hash: location.hash, index: window.navigation?.currentEntry?.index });
  const committed = useRef(position()), confirming = useRef(false);
  const watch = useRef(null),
    serial = useRef(0);
  const [r, set] = useState(route),
    [d, show] = useState(),
    [loadError, failLoad] = useState(''),
    [loadAttempt, retryLoad] = useState(0),
    [fold, Fold] = useState(false),
    [hide, H] = useState({}),
    [modal, setDialog] = useState(),
    [msg, tell] = useState(''),
    [busy, lock] = useState(false),
    [context, setContext] = useState(null),
    [native, live] = useState(null);
  const M = (next) => {
    if (next) tell('');
    setDialog(next);
  };
  const ws = r.ws || d?.ws || '',
    page = r.page,
    isWeb = webPages.has(page),
    frozen = !!r.snapshot;
  async function mayLeave() {
    if (confirming.current) return false;
    if (!unsaved.current) return true;
    confirming.current = true;
    try {
      const discard = await confirmAction('还有未保存的修改，确认离开当前编辑页？', '放弃修改');
      if (discard) unsaved.current = false;
      return discard;
    } finally {
      confirming.current = false;
    }
  }
  const nav = async (page, key = '', w = ws, args = {}, remember = false) => {
    if (page === '公共流程与状态') page = '公共流程';
    const hash =
      '/acceptance?' +
      new URLSearchParams({
        ws: w,
        page,
        key,
        ...(w === ws && frozen && !webPages.has(page)
          ? { snapshot: r.snapshot }
          : {}),
        ...args,
      });
    if (location.hash === '#' + hash) return M(null);
    if (unsaved.current && !(await mayLeave())) return;
    if (remember && panelChoice && w) sessionStorage.setItem(panelChoice, w);
    M(null);
    location.hash = hash;
  };
  const refresh = async (w = ws) => {
    const tick = ++serial.current;
    let data;
    if (!w && (embedded || cwd)) {
      const ctx = await api('', { op: 'context', cwd });
      if (tick !== serial.current) return;
      const last = panelChoice ? sessionStorage.getItem(panelChoice)
        : !cwd && !session && sessionStorage.getItem('testpilot.tab');
      if ((panelChoice || !ctx.ws) && last && ctx.spaces.some((x) => x.id === last)) w = last;
      else w = ctx.ws;
      // New DSH sessions already have a cwd. Only auto-open the unbound,
      // empty default project. Never select someone else's data by accident.
      const only = ctx.spaces.length === 1 && ctx.spaces[0];
      if (!w && only && !only.path && only.name === '默认工作区') {
        data = await api(only.id, null, null, r.snapshot);
        if (tick !== serial.current) return;
        if (!data.rows.length) w = only.id;
      }
      setContext({ ...ctx, ws: w });
      if (!w) return;
    }
    data ??= await api(w, null, null, r.snapshot);
    if (tick !== serial.current || r.snapshot !== route().snapshot) return;
    if (!data.spaces.some((a) => a.id === data.ws) && data.spaces.length)
      return nav(page, '', data.spaces[0].id, { snapshot: '' });
    if (!route().ws || route().ws === w) {
      show(data);
      if (embedded && !cwd && !session)
        sessionStorage.setItem('testpilot.tab', data.ws);
      if (!embedded && !cwd) localStorage.setItem('testpilot.current', data.ws);
    }
  };
  const call = async (body, cb) => {
    if (
      frozen &&
      ![
        'context',
        'catalog',
        'bind',
        'space',
        'sourceFile',
        'sourceDiff',
      ].includes(body.op)
    ) {
      tell('已保存的项目版本为只读，请先切换到当前工作版');
      return;
    }
    const target = location.hash;
    lock(true);
    try {
      const x = await api(ws, body);
      if (location.hash !== target) return;
      if (x.token) watch.current = x.token;
      // The operation already succeeded. A failed readback must not leave
      // submitted forms pending or make callers repeat the write.
      const refreshed = await refresh().then(() => true, () => false);
      if (location.hash === target) {
        cb?.(x);
        if (!refreshed) tell('操作已完成，但页面刷新失败。请刷新查看，无需重复提交。');
      }
      return x;
    } catch (e) {
      tell(e.message);
    } finally {
      lock(false);
    }
  };
  useEffect(() => {
    const f = async () => {
      if (committed.current.hash === location.hash || confirming.current) return;
      if (unsaved.current) {
        const discard = await mayLeave();
        if (committed.current.hash === location.hash) return;
        if (!discard) {
          const delta = committed.current.index - position().index;
          if (Number.isInteger(delta) && delta) window.history.go(delta);
          else window.history.replaceState(window.history.state, '', location.pathname + location.search + committed.current.hash);
          return;
        }
        unsaved.current = false;
      }
      committed.current = position();
      const next = route();
      if (next.ws !== ws || next.snapshot !== r.snapshot) {
        show(null);
        watch.current = null;
        tell('');
      }
      set(next);
      M(null);
    };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, [ws, r.snapshot]);
  useEffect(() => {
    let current = true;
    failLoad('');
    refresh(r.ws).catch((e) => {
      if (current) failLoad(e.message);
    });
    return () => { current = false; };
  }, [r.ws, r.snapshot, loadAttempt]);
  useEffect(() => {
    if (!d || d.ws !== ws || frozen) return;
    const t = setInterval(
      () => refresh().catch((e) => tell(e.message)),
      d.active ? 1100 : 6500,
    );
    return () => clearInterval(t);
  }, [d?.active, ws, r.snapshot, page]);
  useEffect(() => {
    const onEvent = (e) => {
      if (e.origin !== host || e.source !== window.parent) return;
      const v = e.data;
      if (v?.type === 'dsh-native-progress' && session && v.session === session)
        live(v);
      if (v?.type === 'dsh-chat-error') tell(v.message || '无法打开对话');
    };
    window.addEventListener('message', onEvent);
    return () => window.removeEventListener('message', onEvent);
  }, []);
  useEffect(() => {
    if (!d || !watch.current || d.active) return;
    const j = d.tasks?.find((x) => x.token === watch.current);
    const rows = d.rows.filter((x) => x.token === watch.current);
    if (!rows.length && !j) return;
    watch.current = null;
    const failed = rows.find(isBad);
    tell(
      j?.note ||
        (j?.op === 'analyze'
          ? j.status + '，新增 ' + j.count + ' 条草稿'
          : failed
            ? failed.name + ' · ' + failed.note
            : rows[0]?.op === 'capture'
              ? rows[0].note || '录制结束，请查看对应资产'
              : '本次执行' +
                (j?.status || '已结束') +
                '，共 ' +
                rows.length +
                ' 条记录'),
    );
  }, [d]);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => tell(''), 6500);
    return () => clearTimeout(t);
  }, [msg]);
  useEffect(() => {
    const f = (e) => {
      e.preventDefault();
      tell(e.reason?.message || '操作失败');
    };
    window.addEventListener('unhandledrejection', f);
    return () => window.removeEventListener('unhandledrejection', f);
  }, []);
  if (!r.ws && context && !context.ws && !d)
    return <ChooseProject spaces={context.spaces} nav={nav} page={page} />;
  if (!d || d.ws !== ws)
    return (
      <div className="connect" role="status">
        {loadError || '正在读取工作区…'}
        {loadError && <B onClick={() => retryLoad((n) => n + 1)}>重试</B>}
        {loadError && frozen && (
          <B
            onClick={() =>
              nav(isWeb ? '测试概览' : '项目概览', '', r.ws, { snapshot: '' })
            }
          >
            返回当前工作版
          </B>
        )}
      </div>
    );
  const list = (k) => d.rows.filter((x) => x.kind === k);
  const item = find(d.rows, r.key),
    curr = find(d.spaces, ws);
  const edit = (item, title, fields, done) =>
    M(<Editor {...{ item, title, fields, done }} />);
  const history = async (x) =>
    (await api(ws, null, x.id)).filter((a) => !frozen || a.rev <= x.rev);
  const archive = async (x, done) => {
    if (await confirmAction('移除“' + x.name + '”？历史版本仍会保留。'))
      call({ op: 'archive', id: x.id }, () => {
        M(null);
        done?.();
      });
  };
  const change = (w) => {
    if (w === '+') return M(<NewSpace />);
    if (w === 'chat') return openChat();
    if (w === 'plan') return openChat({ plan: true });
    if (w === 'replay') return openChat({ replay: true });
    if (w === 'runtime') return M(<TestPilotSettings />);
    if (w === 'settings') return M(<BindProject />);
    nav(isWeb ? '测试概览' : '项目概览', '', w, { snapshot: '' }, true);
  };
  const picker = (
    <Sel
      label="切换工作区"
      value={ws}
      options={[
        ...d.spaces,
        { name: '新建工作区', id: '+' },
        { name: '工作区设置', id: 'settings' },
        { name: 'TestPilot 设置', id: 'runtime' },
        ...(!isWeb ? [{ name: '打开对话', id: 'chat' }] : []),
        ...(embedded && page === '探索测试' && !r.report && !['history','groups'].includes(r.tab)
          ? [{ name: '在对话中拟定测试计划', id: 'plan' }] : []),
        ...(embedded && ['自动化用例', '测试套件'].includes(page) && !['batch','replay'].includes(r.tab)
          ? [{ name: '在对话中回放本地用例或套件', id: 'replay' }] : []),
      ]}
      on={change}
    />
  );
  const versions = () => M(<Versions />);
  function openChat(options = {}) {
    if (unsaved.current) return tell('请先保存当前修改，再打开对话');
    // Send stable references only. Never serialize forms, sessions or source bodies.
    const scope = chatScope.current;
    const byId = new Map(d.rows.map((x) => [x.id, x]));
    const ids = [...new Set((scope.ids || []).filter((k) => byId.has(k)))];
    const target = byId.get(options.suite) || item || byId.get(r.sid || r.point || r.task) ||
      (ids.length === 1 ? byId.get(ids[0]) : null);
    const env = scope.env || target?.env || r.env;
    const token = scope.token || r.token;
    const init = {
      open: 'dsh-chat', ws, project: curr.name, path: curr.path,
      snapshot: r.snapshot, page: labelOf(page),
      key: target?.id, kind: target?.kind, rev: scope.rev || target?.rev,
      ids, env: byId.get(env)?.kind === 'env' ? env : undefined,
      token: token || undefined, task: options.task || scope.task,
      module: scope.module || r.module || target?.module,
      status: scope.status, range: scope.range, day: scope.day,
      tab: scope.tab || r.tab, visible: scope.visible, total: scope.total,
    };
    if (scope.token && page === '测试套件') {
      // Batch links can be opened with either a member ID or a batch token.
      delete init.key;
      delete init.rev;
      delete init.kind;
    } else if (target?.kind === 'run') delete init.token;
    if (options.plan === true) {
      if (!scope.goal && !ids.length) return tell('请先填写自主测试目标或选择正式测试点');
      init.plan = [init.env && '环境 ID ' + init.env,
        ids.length && '测试点 ID ' + ids.join('、'), scope.goal].filter(Boolean).join('。');
      if (/(?:密码|验证码|口令|密钥|password|token|cookie|secret|authorization|api[_-]?key)\s*[:=：]|Bearer\s+\S+/i.test(init.plan))
        return tell('请从测试目标中移除敏感信息，再拟定测试计划');
      if (init.plan.length > 2500) return tell('测试计划过长，请缩小测试范围');
    }
    if (options.replay === true) {
      if (!target || !['script','suite'].includes(target.kind) || target.draft || ids.length > 1)
        return tell('请先打开一个正式用例或套件，或在目录中选中一条用例');
      if (!/^\/.*\.html?$/i.test(byId.get(target.env)?.url || '') || target.login)
        return tell('对话回放仅支持无需登录的本地 HTML，请在页面中执行其他环境');
      init.replay = true;
    }
    if (!embedded) {
      M(<Dialog title="打开对话" close={() => M(null)} foot={
          <B primary onClick={() => window.open(host, '_blank', 'noopener,noreferrer')}>打开 DSH</B>
        }><p>在 DSH 的「{isWeb ? 'Web 自动化测试' : '项目测试管理'}」中打开此页面，可将当前选择带入对话。</p></Dialog>);
      return;
    }
    window.parent.postMessage(init, host);
  }
  const version = (n) => nav(page, '', ws, { snapshot: n });
  const component =
    {
      项目文档: Docs,
      知识库: Knowledge,
      经验沉淀: Knowledge,
      功能需求: Requirements,
      测试点: Points,
      源码与版本: Source,
      业务分析: AnalysisTasks,
      变更影响: Source,
      回归清单: Source,
      环境配置: Environment,
      公共流程: Shared,
      登录状态: Shared,
      自动化用例: Cases,
      测试套件: Suites,
      测试概览: Dashboard,
      测试报告: Dashboard,
      探索测试: Explore,
      覆盖率分析: Coverage,
      项目设置与数据: Settings,
      需求审批: ReviewQueue,
      测试点审批: ReviewQueue,
      变更复核: ReviewQueue,
      逐步调试: DebugStep,
    }[page] || Project;
  const Icon = isWeb ? CalendarCheck : BookOpen;
  const counts = {
    环境配置: 'env',
    登录状态: 'login',
    公共流程: 'flow',
    测试套件: 'suite',
  };
  const job = d.tasks?.find((x) => x.token === d.active);
  const progress =
    native &&
    context?.ws === ws &&
    !['finished', 'interrupted'].includes(native.phase)
      ? native
      : null;
  return (
    <C.Provider
      value={{
        unsaved,
        currentRoute: r,
        chatScope,
        msg,
        ws,
        page,
        curr,
        d,
        list,
        item,
        nav,
        call,
        refresh: () => refresh(),
        M,
        edit,
        archive,
        history,
        tell,
        busy,
        versions,
        openChat,
        native: context?.ws === ws && !frozen ? native : null,
        version,
      }}
    >
      <div
        className={
          'shell p0 ' +
          (fold ? 'fold ' : '') +
          (isWeb ? 'web ' : '') +
          (page === '测试报告' ? 'report' : '')
        }
      >
        <aside data-section={page}>
          <header>
            <span>
              <Icon />
            </span>
            {!fold && <b>{isWeb ? 'Web 自动化' : '项目测试管理'}</b>}
            <button
              aria-label="切换侧栏"
              title={fold ? '展开侧栏' : '收起侧栏'}
              onClick={() => Fold(!fold)}
            >
              {isWeb ? <PanelLeft /> : fold ? '»' : '«'}
            </button>
          </header>
          <nav>
            {(isWeb ? web : management).map(([label, ...items]) => (
              <div key={label}>
                {label && !fold && (
                  <button
                    className="section"
                    aria-expanded={!hide[label]}
                    onClick={() => H({ ...hide, [label]: !hide[label] })}
                  >
                    {label}
                    <i />
                    <ChevronDown />
                  </button>
                )}
                {(!hide[label] || fold) &&
                  items.map(([name, I]) => (
                    <button
                      key={name}
                      aria-label={labelOf(name)}
                      title={labelOf(name)}
                      aria-current={
                        page === name ||
                        (name === '知识库' && page === '经验沉淀')
                      }
                      onClick={() =>
                        nav(name, name === '测试点' ? 'overview' : '')
                      }
                    >
                      <I />
                      {!fold && labelOf(name)}
                      {!fold && counts[name] && (
                        <small>{list(counts[name]).length}</small>
                      )}
                    </button>
                  ))}
              </div>
            ))}
          </nav>
        </aside>
        <main key={JSON.stringify(r)}>
          <div className="crumb">
            <B link onClick={() => M(<TestPilotSettings />)} title="浏览器和 AI 设置">TestPilot</B>
            <span>/</span>
            <B link onClick={() => nav(isWeb ? '测试概览' : '项目概览')}>
              {isWeb ? 'Web 自动化测试' : '项目测试管理'}
            </B>
            <span>/</span>
            {item ? (
              <>
                <B link onClick={() => nav(page)}>
                  {labelOf(page)}
                </B>
                <span>/</span>
                <b>
                  {page === '探索测试' && r.report ? '自主测试报告'
                    : r.tab==='batch' ? '批次报告'
                    : r.tab==='replay' ? '回放报告'
                    : page==='自动化用例' && item.kind==='script' ? '用例详情' : item.name}
                </b>
              </>
            ) : (
              <b>{labelOf(page)}</b>
            )}
            <i />
            {isWeb && (
              <>
                <B onClick={openChat}>
                  <MessageSquareText />
                  打开对话
                </B>
                <span>工作区</span>
              </>
            )}
            {picker}
            {!isWeb && (
              <>
                <span className="vlabel">项目版本</span>
                <Sel
                  value={r.snapshot}
                  label="切换项目版本"
                  on={version}
                  options={[
                    { id: '', name: '当前工作版' },
                    ...d.versions.map((v) => ({
                      id: v.number,
                      name: '#' + v.number + ' ' + v.name,
                    })),
                  ]}
                />
                <B onClick={versions}>查看 / 保存</B>
              </>
            )}
          </div>
          <article data-page={page}>
            {frozen && (
              <div className="notice">
                只读快照 #{r.snapshot}　{d.snapshot.name}
                <i />
                <B onClick={() => version('')}>返回当前工作版</B>
              </div>
            )}
            {progress && (
              <div className="notice">
                {progress.title}　{progress.done || 0} / {progress.total || 0}
                <i />
                <B onClick={openChat}>查看对话</B>
              </div>
            )}
            {d.active && (
              <div className="notice" role="status">
                <b>{job?.status || d.sessionJob?.action || '执行中'}</b>
                <span>{job?.current || d.sessionJob?.name || job?.name}</span>
                {job && (
                  <>
                    <progress max={job.total} value={job.done} />
                    {job.done} / {job.total}　{job.stage}
                  </>
                )}
                <i />
                {job &&
                  !job.handoff &&
                  job.op !== 'capture' &&
                  job.status !== '停止中' && (
                    <B
                      disabled={busy}
                      onClick={() =>
                        call({
                          op: 'tasks',
                          action: job.status === '执行中' ? 'pause' : 'resume',
                          token: job.token,
                        })
                      }
                    >
                      {job.status === '执行中' ? '暂停' : '恢复'}
                    </B>
                  )}
                <B
                  disabled={busy || job?.status === '停止中'}
                  onClick={() => call({ op: 'stop', id: d.active })}
                >
                  停止执行
                </B>
              </div>
            )}
            {!frozen && !r.key && ['项目概览', '测试概览'].includes(page) && !d.rows.length ? (
              <Welcome key={ws} />
            ) : (
              <>
                {!frozen && !r.key && ['项目概览', '测试概览'].includes(page) &&
                  list('env').some((env) => env.demo === 'testpilot-shop-v1') && <DemoGuide />}
                {React.createElement(component, { key: ws })}
              </>
            )}
          </article>
        </main>
      </div>
      {modal}
      {(msg || busy) && (
        <div className="toast" role="status">
          {msg || '处理中…'}
        </div>
      )}
    </C.Provider>
  );
}

function DemoButton({ nav, page, fail }) {
  const [loading, setLoading] = useState(false);
  async function openDemo() {
    if (loading) return;
    setLoading(true);
    fail('');
    try {
      const result = await api('', { op: 'demo' });
      if (!result.ws) throw Error('演示工作区未创建，请重试');
      await nav(webPages.has(page) ? '测试概览' : '项目概览', '', result.ws, { snapshot: '' }, true);
    } catch (error) {
      fail(error.message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <B disabled={loading} onClick={openDemo}>
      <Play />{loading ? '正在打开…' : '打开商城演示'}
    </B>
  );
}
function TestPilotRuntime() {
  const [preferred, setPreferred] = useState(provider);
  const [status, setStatus] = useState(null);
  const [request, check] = useState({ install: false });
  useEffect(() => {
    let ignore = false, timer;
    async function read(install) {
      try {
        const response = await fetch(apiRoot + '/runtime' + (install ? '/install' : ''),
          install ? { method: 'POST', headers: postHeaders(), body: '{}' } :
            { cache: 'no-store', headers: { 'X-TestPilot-Session': session } });
        const data = await response.json();
        if (!response.ok) throw Error(data.error || data.detail || '浏览器环境检查失败');
        if (ignore) return;
        if (install) return read(false);
        setStatus(data);
        if (data.installing) timer = setTimeout(() => read(false), 2000);
      } catch (e) {
        if (!ignore) setStatus({ error: e.message || '无法连接 TestPilot' });
      }
    }
    read(request.install);
    return () => { ignore = true; clearTimeout(timer); };
  }, [request]);
  function load(install) {
    setStatus(null);
    check({ install });
  }
  const pending = status?.installing || (!status && request.install);
  const ready = status?.browser === true;
  return (
    <div className="tp-runtime">
      <div className="tp-setting">
        <Monitor />
        <div>
          <h4>浏览器环境
            {ready && <span><CheckCircle /> 已就绪</span>}
          </h4>
          <p role="status">{pending ? '正在安装 Chromium，完成后自动更新。'
            : !status ? '正在检查本机浏览器…'
            : status.error || status.detail || (ready ? (status.browserName || 'Chromium') + ' · 默认在后台执行'
              : '尚未检测到可用浏览器，请先安装 Chromium。')}</p>
        </div>
        {!ready && status && !status.error && !pending && (
          <B onClick={() => load(true)}><Download /> 安装浏览器</B>
        )}
        <B title="重新检查浏览器环境" aria-label="重新检查浏览器环境" disabled={!status || pending} onClick={() => load(false)}><RefreshCw /></B>
      </div>
      <div className="tp-setting">
        <Sparkles />
        <div>
          <h4>AI 模型</h4>
          <p>{preferred === 'codex'
            ? '使用本机已登录的 Codex，消耗对应账号额度。'
            : '跟随当前 DSH 会话' + (status?.model ? ' · ' + status.model : '') + '。仅在调用 AI 时使用模型额度。'}</p>
        </div>
        <Sel
          label="AI 模型"
          value={preferred}
          options={[{ id: 'dsh', name: 'DSH 当前模型' }, { id: 'codex', name: '本机 Codex' }]}
          on={(v) => { chooseProvider(v); setPreferred(v); }}
        />
      </div>
    </div>
  );
}
function TestPilotSettings() {
  const { M, nav, page, tell } = use();
  return (
    <Dialog title="TestPilot 设置" close={() => M(null)}
      foot={<><DemoButton nav={nav} page={page} fail={tell} /><B primary onClick={() => M(null)}>完成</B></>}>
      <TestPilotRuntime />
    </Dialog>
  );
}
function Welcome() {
  const { nav, page, curr, tell, M } = use();
  const web = webPages.has(page);
  return (
    <div className="tp-start">
      <div className="tp-heading">
        <span><Layers /> {curr.name}</span>
        <h1>TestPilot 测试工作台</h1>
        <p>{web ? '配置测试站点或本地 HTML，即可录制、执行并查看报告。' :
          '导入项目文档，拆分需求和测试点，再进入 Web 自动化测试。'}</p>
      </div>
      <div className="tp-launch">
        <B primary onClick={() => web ? nav('环境配置', 'new') : nav('项目文档')}>
          {web ? <><Plus /> 新建环境</> : <><Upload /> 导入项目文档</>}
        </B>
        <DemoButton nav={nav} page={page} fail={tell} />
        <B link onClick={() => M(<NewSpace />)}><Plus /> 新建工作区</B>
      </div>
      <p>商城演示使用独立工作区和虚构数据，可在本机完成测试，无需登录或调用模型。</p>
      <TestPilotRuntime />
    </div>
  );
}
function DemoGuide() {
  const { nav, M } = use();
  return (
    <div className="tp-guide">
      <div>
        <b>云朵商城 · 本地演示</b>
        <p>进入测试套件，执行「商城冒烟」，再到测试报告查看断言和截图。</p>
      </div>
      <B link onClick={() => M(<TestPilotSettings />)}>检查环境</B>
      <B onClick={() => nav('项目文档')}>项目文档</B>
      <B onClick={() => nav('测试点', 'overview')}>测试点</B>
      <B primary onClick={() => nav('测试套件')}><Play />测试套件</B>
      <B onClick={() => nav('测试报告')}>测试报告</B>
    </div>
  );
}

function ChooseProject({ spaces, nav, page }) {
  const [value, set] = useState(''),
    [error, fail] = useState(''),
    [name, N] = useState(cwd.split('/').at(-1) || '');
  const project = find(spaces, value),
    fresh = value === '+';
  async function bind() {
    try {
      const a = fresh
        ? await api('', { op: 'space', name, path: cwd })
        : await api(value, { op: 'bind', path: cwd });
      nav(page, '', a.id || value);
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <div className={'shell p0 ' + (webPages.has(page) ? 'web' : '')}>
      <aside>
        <header>
          <span>
            <BookOpen />
          </span>
          <b>{webPages.has(page) ? 'Web 自动化' : '项目测试管理'}</b>
        </header>
        <nav>
          <div>
            <button aria-current="true">
              <LayoutGrid />
              工作区
            </button>
          </div>
        </nav>
      </aside>
      <main>
        <div className="crumb">TestPilot　/　选择工作区</div>
        <article>
          <section className="pick-project">
            <h2>选择工作区</h2>
            <p>
              {cwd
                ? '当前对话目录尚未关联测试项目。'
                : '当前没有选中的项目对话，请选择本次使用的测试项目。'}
            </p>
            {cwd && <code>{cwd}</code>}
            <label className="field">
              项目
              <Sel
                label="选择测试项目"
                empty="请选择工作区"
                options={[...spaces, { id: '+', name: '新建工作区' }]}
                value={value}
                on={set}
              />
            </label>
            {fresh && (
              <label className="field">
                项目名称
                <input value={name} onChange={(e) => N(e.target.value)} />
              </label>
            )}
            {project?.path && <small>已关联 {project.path}</small>}
            {error && <em>{error}</em>}
            <div className="line">
              <DemoButton nav={nav} page={page} fail={fail} />
              <i />
              {!fresh && (
                <B disabled={!project} onClick={() => nav(page, '', value)}>
                  仅本次打开
                </B>
              )}
              {(fresh || (cwd && !project?.path)) && (
                <B
                  primary
                  disabled={fresh ? !name.trim() : !project}
                  onClick={bind}
                >
                  {fresh ? '创建并打开' : '关联当前目录并打开'}
                </B>
              )}
            </div>
          </section>
        </article>
      </main>
    </div>
  );
}
function BindProject() {
  const { curr, M, call, busy, tell } = use();
  const [path, set] = useState(curr.path || cwd);
  return (
    <Dialog
      title="工作区设置"
      close={() => M(null)}
      foot={
        <>
          <B onClick={() => M(null)}>取消</B>
          <B
            primary
            disabled={busy || !path.trim() || path === curr.path}
            onClick={() =>
              call({ op: 'bind', path: path.trim() }, () => {
                M(null);
                tell('工作区目录已更新');
              })
            }
          >
            保存
          </B>
        </>
      }
    >
      <b>{curr.name}</b>
      <label className="field">
        关联对话目录
        <input
          value={path}
          onChange={(e) => set(e.target.value)}
          placeholder="工作区绝对路径"
        />
      </label>
      {cwd && (
        <B link onClick={() => set(cwd)}>
          使用当前对话目录
        </B>
      )}
      <p>重新进入插件时，会自动选择与对话目录匹配的项目。</p>
    </Dialog>
  );
}
function Versions() {
  const { M, d, curr, version, call, busy } = use();
  const [name, N] = useState('');
  return (
    <Dialog
      title="项目版本"
      sub={curr.name}
      wide
      close={() => M(null)}
      foot={<B onClick={() => M(null)}>关闭</B>}
    >
      {!route().snapshot ? (
        <div className="bar">
          <input
            aria-label="版本名称"
            placeholder="输入版本名称"
            value={name}
            onChange={(e) => N(e.target.value)}
            maxLength={100}
          />
          <B
            primary
            disabled={!name.trim() || busy}
            onClick={() =>
              call({ op: 'publish', name }, (v) => {
                M(null);
                version(v.number);
              })
            }
          >
            保存版本
          </B>
        </div>
      ) : (
        <B
          onClick={() => {
            M(null);
            version('');
          }}
        >
          返回当前工作版
        </B>
      )}
      <p>
        保存项目文档、知识、需求、测试点和脚本等资料的修订版本。历史快照只读，不保存登录凭据。
      </p>
      <Table
        heads={['快照', '名称', '资料数', '保存时间', '']}
        empty="尚未保存项目版本"
      >
        {d.versions.map((v) => (
          <tr key={v.number}>
            <td>#{v.number}</td>
            <td>{v.name}</td>
            <td>{v.count}</td>
            <td>{date(v.created)}</td>
            <td>
              <B
                link
                onClick={() => {
                  M(null);
                  version(v.number);
                }}
              >
                查看
              </B>
            </td>
          </tr>
        ))}
      </Table>
    </Dialog>
  );
}
const pointExpect = (p) => p.expect || p.derivedExpect || p.text || '';
const pointLevel = (p) =>
  p.review === '待审批' ? '草稿' : p.review === '退回' ? '退回' : '正式';
const pointFields = ['可验证', '探索线索', '待澄清'];
const pointChannels = ['Web', '小程序', 'H5', '接口'];
const pointRanks = ['P0', 'P1', 'P2', 'P3'];
function PointEditor({ initial, done }) {
  const { list, M, call, busy, d } = use();
  const titleInput = useRef();
  useEffect(() => {
    titleInput.current?.focus();
    titleInput.current?.select();
  }, []);
  const [x, X] = useState({
    priority: 'P1',
    state: '可验证',
    review: initial.id ? initial.review : '待审批',
    ...initial,
    expect: pointExpect(initial),
  });
  const patch = (k, v) => X({ ...x, [k]: v });
  const inputs = (k, label, t, required = false) => (
    <label className="field">
      {label}
      {Array.isArray(t) ? (
        <Sel empty="请选择" value={x[k]} options={t} on={(v) => patch(k, v)} />
      ) : (
        React.createElement(t || 'input', {
          required,
          ref: k === 'name' ? titleInput : undefined,
          value: x[k] || '',
          onChange: (e) => patch(k, e.target.value),
        })
      )}
    </label>
  );
  const req = find(list('req'), x.req);
  const save = () =>
    call(
      {
        op: 'save',
        item: {
          ...x,
          text: x.expect,
          name: x.name.trim(),
          state: x.expect.trim() ? x.state : '待澄清',
        },
      },
      (v) => {
        M(null);
        done?.(v);
      },
    );
  return (
    <Dialog
      title={initial.id ? '编辑测试点' : '新增测试点'}
      close={() => M(null)}
      foot={
        <>
          <B onClick={() => M(null)}>取消</B>
          <B
            primary
            disabled={!x.name?.trim() || busy || !!route().snapshot}
            onClick={save}
          >
            保存
          </B>
        </>
      }
    >
      <div className="pt-editor">
        {inputs('name', '测试点', 'input', true)}
        <div className="pt-fields">
          {inputs('module', '所属模块')}
          {inputs('scenario', '场景分支')}
        </div>
        <div className="pt-fields">
          {inputs('priority', '优先级', pointRanks)}
          {inputs('state', '设计状态', pointFields)}
        </div>
        <div className="pt-fields">
          {inputs('platform', '适用端', [
            ...new Set([...pointChannels, x.platform].filter(Boolean)),
          ])}
          {inputs(
            'req',
            '关联需求',
            list('req').filter(
              (r) => r.id === x.req || !r.review || r.review === '已采纳',
            ),
          )}
        </div>
        {req && (
          <small>
            来源版本 v{req.rev}　
            {d.stale.includes(req.id) ? '待复核' : req.name}
          </small>
        )}
        {inputs('precondition', '前置条件', 'textarea')}
        {inputs('intent', '操作意图', 'textarea')}
        {inputs('expect', '业务预期', 'textarea')}
        {inputs('basis', '需求依据', 'textarea')}
        {!x.expect?.trim() && <small>未填写业务预期时将保存为待澄清。</small>}
      </div>
    </Dialog>
  );
}
function PointDetail({ x, review, reviewing = false, edit, decide, eligible }) {
  const { M, d, busy, list, nav } = use();
  const req = find(list('req'), x.req);
  const [show, S] = useState(reviewing);
  const frozen = !!route().snapshot,
    stale = d.stale.includes(x.id);
  const pending = ['待审批', '退回'].includes(x.review);
  const expectations =
    x.expectations?.length &&
    x.expectations.every((e) => e?.platform && e.expect)
      ? x.expectations
      : [
          {
            platform: x.platform || '未记录',
            expect: pointExpect(x),
            basis: x.basis,
          },
        ];
  return (
    <Dialog
      title="测试点详情"
      close={() => M(null)}
      foot={
        <>
          <B onClick={() => M(null)}>关闭</B>
          {!frozen && !review && autoPointReady(x, d) && (
            <B onClick={() => nav('探索测试', '', d.ws, { point: x.id })}>
              自主测试
            </B>
          )}
          {!frozen &&
            (!review ? (
              <B primary onClick={edit}>
                编辑测试点
              </B>
            ) : (
              pending &&
              (!show ? (
                <B primary onClick={() => S(true)}>
                  <FileCheck />
                  审核测试点
                </B>
              ) : (
                <>
                  <B disabled={busy} onClick={() => decide([x], '退回')}>
                    退回
                  </B>
                  <B
                    disabled={!eligible(x) || busy}
                    primary
                    onClick={() => decide([x], '已采纳')}
                  >
                    采纳
                  </B>
                </>
              ))
            ))}
        </>
      }
    >
      <div className="pt-detail">
        <div className="line">
          <Tag>
            {stale
              ? '待复核'
              : pending
                ? x.review === '退回'
                  ? '退回'
                  : '待审核'
                : '正式'}
          </Tag>
          <span>
            {x.diffType || x.origin || ''}　{pending ? '草稿修订' : '修订'}{' '}
            {x.rev}
          </span>
          <Layers />
          <span>{x.module || '未分配模块'}</span>
          <b>{x.priority}</b>
        </div>
        <h2>{x.name}</h2>
        <dl>
          <dt>前置条件</dt>
          <dd>{x.precondition || '未记录'}</dd>
          <dt>操作意图</dt>
          <dd>{x.intent || '未记录'}</dd>
        </dl>
        <h3>
          <ListChecks />
          各端预期与依据
        </h3>
        {expectations.map((e, i) => (
          <div className="pt-expect" key={i}>
            <b>{e.platform}</b>
            <div>
              {e.expect || '待澄清'}
              <small>{e.basis || x.basis || req?.name || '未关联依据'}</small>
            </div>
          </div>
        ))}
        {stale && <p>依据已变更，请先完成变更复核。</p>}
        <details>
          <summary>测试点信息与来源</summary>
          <dl>
            <dt>测试点编号</dt>
            <dd>{x.id}</dd>
            <dt>场景分支</dt>
            <dd>{x.scenario || '模块直属'}</dd>
            <dt>关联需求</dt>
            <dd>
              {req?.name || x.ref || '未关联'} {x.reqRev ? 'v' + x.reqRev : ''}{' '}
              {req?.id}
            </dd>
            {req && (
              <>
                <dt>当前依据</dt>
                <dd>
                  v{req.rev}　{req.text}
                </dd>
              </>
            )}
            <dt>资料来源</dt>
            <dd>
              {[x.sourceFile, x.location, x.sourceCase]
                .filter(Boolean)
                .join('　') ||
                x.analysisToken ||
                x.origin ||
                '未记录'}
            </dd>
            {(x.doc || req?.doc) && (
              <>
                <dt>来源文档</dt>
                <dd>
                  <B
                    link
                    onClick={() => {
                      M(null);
                      nav('项目文档', x.doc || req.doc, d.ws, {
                        line: x.line || req?.line || 1,
                        revision: x.docRev || req?.docRev || '',
                      });
                    }}
                  >
                    {find(list('doc'), x.doc || req.doc)?.name || '查看文档'}　
                    {(x.docRev || req?.docRev) &&
                      'v' + (x.docRev || req.docRev)}
                    　{x.location}
                  </B>
                </dd>
              </>
            )}
            {(x.source || req?.source) && (
              <>
                <dt>源码版本</dt>
                <dd>
                  <B
                    link
                    onClick={() => {
                      M(null);
                      nav('源码与版本', x.source || req.source);
                    }}
                  >
                    {x.location || req?.location || '查看源码'}　
                    {(x.sourceRev || req?.sourceRev) &&
                      'v' + (x.sourceRev || req.sourceRev)}
                  </B>
                </dd>
              </>
            )}
            {x.data && (
              <>
                <dt>测试数据</dt>
                <dd>{x.data}</dd>
              </>
            )}
          </dl>
        </details>
      </div>
    </Dialog>
  );
}
function PointImporter() {
  const { d, list, M, call, tell, nav, busy } = use();
  const [file, F] = useState(null),
    [module, U] = useState(''),
    [req, R] = useState(''),
    [preview, P] = useState([]),
    [ids, I] = useState([]),
    [error, E] = useState(''),
    [reading, W] = useState(false);
  const reset = () => {
    P([]);
    I([]);
    E('');
  };
  const load = async (e) => {
    const f = e.target.files?.[0];
    F(null);
    reset();
    if (!f) return;
    if (f.size > 10485760) return E('单个文件不能超过 10 MB');
    W(true);
    try {
      const content = await new Promise((ok, fail) => {
        const reader = new FileReader();
        reader.onload = () => ok(String(reader.result).split(',')[1]);
        reader.onerror = fail;
        reader.readAsDataURL(f);
      });
      const src = { name: f.name, content };
      F(src);
      await read(src);
    } catch {
      E('文件读取失败，请重新选择');
    } finally {
      W(false);
    }
  };
  const read = async (src) =>
    call({ op: 'pointImport', ...src, module, req }, (r) => {
      P(r.items);
      I(r.items.filter((x) => !x.duplicate).map((x) => x.index));
    });
  const commit = () =>
    call(
      { op: 'pointImport', ...file, module, req, selected: ids, confirm: true },
      (r) => {
        M(null);
        nav('测试点审批', '', d.ws, { pending: '1' });
        tell('已导入 ' + r.count + ' 条待审批测试点');
      },
    );
  const valid = preview.filter((x) => !x.duplicate),
    chosen = new Set(ids);
  return (
    <Dialog
      title="导入存量用例"
      wide
      close={() => M(null)}
      foot={
        <>
          <B onClick={() => M(null)}>取消</B>
          {preview.length ? (
            <B
              primary
              disabled={busy || !ids.length || reading}
              onClick={commit}
            >
              导入所选（{ids.length}）
            </B>
          ) : (
            <B
              primary
              disabled={busy || reading || !file}
              onClick={() => read(file)}
            >
              预览
            </B>
          )}
        </>
      }
    >
      <div className="pt-import">
        <div className="line">
          <span>支持 Excel（.xlsx）、CSV 和 XMind，单次最多 1500 条。</span>
          <i />
          <B
            link
            onClick={() =>
              saveFile(
                '测试点导入模板.csv',
                '\uFEFF用例编号,用例标题,所属模块,场景分支,适用端,优先级,前置条件,操作意图,预期结果,需求依据,需求ID\r\n',
              )
            }
          >
            下载模板
          </B>
        </div>
        <div className="pt-fields">
          <label className="field">
            空缺模块归入
            <input
              value={module}
              onChange={(e) => {
                reset();
                U(e.target.value);
              }}
              disabled={reading || busy}
              placeholder="未分配模块"
            />
          </label>
          <label className="field">
            统一关联需求
            <Sel
              value={req}
              on={(v) => {
                reset();
                R(v);
              }}
              disabled={reading || busy}
              empty="按文件中的需求编号或名称匹配"
              options={list('req').filter(
                (x) => !x.review || x.review === '已采纳',
              )}
            />
          </label>
        </div>
        <label className="field">
          选择文件
          <input
            type="file"
            disabled={reading || busy}
            accept=".xlsx,.csv,.xmind"
            onChange={load}
          />
        </label>
        <p>
          CSV、Excel 含“用例标题”或“测试点”列。XMind
          按模块、分支和末级主题读取。没有预期的条目先标为待澄清。确认后进入测试点审批。
        </p>
        {error && <em>{error}</em>}
        {!!preview.length && (
          <>
            <div className="line">
              <B
                link
                onClick={() =>
                  I(
                    valid.length === ids.length
                      ? []
                      : valid.map((x) => x.index),
                  )
                }
              >
                {valid.length === ids.length ? '取消全选' : '全选'}
              </B>
              可导入 {valid.length} 条，重复 {preview.length - valid.length}{' '}
              条，未关联需求 {valid.filter((x) => !x.req).length} 条
            </div>
            <Table
              heads={[
                '选择',
                '标题 / 来源',
                '模块',
                '预期结果',
                '关联需求',
                '状态',
              ]}
            >
              {preview.map((x) => (
                <tr key={x.index}>
                  <td>
                    <input
                      type="checkbox"
                      checked={chosen.has(x.index)}
                      disabled={x.duplicate}
                      onChange={() => I(toggle(ids, x.index))}
                    />
                  </td>
                  <td>
                    {x.name}
                    <small>{x.location}</small>
                  </td>
                  <td>{x.module}</td>
                  <td>{x.expect || '—'}</td>
                  <td>
                    {x.req ? find(list('req'), x.req)?.name : '未匹配'}
                    {x.req && d.stale.includes(x.req) && (
                      <small className="pt-origin">
                        依据已变更，需先复核关联需求
                      </small>
                    )}
                  </td>
                  <td>{x.duplicate ? '已重复' : x.state}</td>
                </tr>
              ))}
            </Table>
          </>
        )}
      </div>
    </Dialog>
  );
}
function PointBatch({ form }) {
  const { list, M, call, nav, busy, tell } = use();
  const [rank, R] = useState(''),
    [channel, C] = useState('');
  const [q, Q] = useState(''),
    [module, F] = useState(''),
    [ids, P] = useState([]);
  const points = list('point'),
    rows = points.filter(
      (x) =>
        (!module || x.module === module) &&
        [x.name, x.scenario, x.id].join(' ').includes(q),
    );
  const selected = rows.filter((x) => ids.includes(x.id));
  const batch = async () => {
    const patch = {
      ...(rank ? { priority: rank } : {}),
      ...(channel ? { platform: channel } : {}),
    };
    if (
      !await confirmAction(
        '将所选 ' +
          selected.length +
          ' 条的' +
          [rank && '优先级', channel && '适用端'].filter(Boolean).join('、') +
          '统一更新并送审？关联用例可能需要重新复核。',
      )
    )
      return;
    call(
      {
        op: 'pointImport',
        mode: 'batch',
        patch,
        refs: Object.fromEntries(selected.map((x) => [x.id, x.rev])),
      },
      (r) => {
        M(null);
        nav('测试点审批');
        tell('已更新 ' + r.count + ' 条待审批测试点');
      },
    );
  };
  const save = () =>
    call(
      { op: 'pointImport', mode: 'export', ids: selected.map((x) => x.id) },
      (r) =>
        saveFile(
          (module || '全部测试点') + '.xmind',
          Uint8Array.from(atob(r.content), (c) => c.charCodeAt(0)),
        ),
    );
  return (
    <Dialog
      wide
      title="批量管理与 XMind"
      close={() => M(null)}
      foot={
        <>
          <B onClick={() => M(null)}>关闭</B>
          <B onClick={() => nav('测试点审批', '', undefined, { module })}>
            批量审批
          </B>
          <B primary disabled={!selected.length || busy} onClick={save}>
            导出 XMind（{selected.length}）
          </B>
        </>
      }
    >
      <div className="pt-import">
        <div className="line">
          <Query v={q} on={Q} placeholder="搜索测试点" />
          <Sel
            empty="全部模块"
            options={[...new Set(points.map((x) => x.module).filter(Boolean))]}
            value={module}
            on={F}
          />
          <i />
          <B onClick={() => form({ kind: 'point', module })}>新增测试点</B>
          <B onClick={() => M(<AnalyzePoints />)}>AI 分析测试点</B>
        </div>
        <div className="line">
          <B
            link
            onClick={() =>
              P(selected.length === rows.length ? [] : rows.map((x) => x.id))
            }
          >
            {selected.length === rows.length ? '取消全选' : '全选'}
          </B>
          共 {rows.length} 条<i />
          <Sel empty="不改优先级" options={pointRanks} value={rank} on={R} />
          <Sel
            empty="不改适用端"
            options={pointChannels}
            value={channel}
            on={C}
          />
          <B
            disabled={!selected.length || busy || (!rank && !channel)}
            onClick={batch}
          >
            批量更新
          </B>
        </div>
        <Table
          heads={['选择', '测试点', '所属模块', '场景分支', '版本', '操作']}
        >
          {rows.map((x) => (
            <tr key={x.id}>
              <td>
                <input
                  type="checkbox"
                  checked={ids.includes(x.id)}
                  onChange={() => P(toggle(ids, x.id))}
                />
              </td>
              <td>{x.name}</td>
              <td>{x.module}</td>
              <td>{x.scenario}</td>
              <td>{pointLevel(x)}</td>
              <td>
                <B link onClick={() => form(x)}>
                  编辑
                </B>
              </td>
            </tr>
          ))}
        </Table>
      </div>
    </Dialog>
  );
}
function ReviewQueue() {
  const { page, d, list, M, call, edit, busy, nav, refresh } = use();
  const isPoint = page === '测试点审批';
  const recheck = page === '变更复核',
    isReq = page === '需求审批';
  const [q, Q] = useState(''),
    [picked, P] = useState([]),
    [status, S] = useState(
      recheck || (isPoint && !route().pending) ? '' : '待处理',
    ),
    [module, F] = useState(route().module || ''),
    [platform, T] = useState('');

  const [delta, D] = useState(''),
    [size, Z] = useState(20),
    [index, I] = useState(0),
    [jump, J] = useState('');
  const frozen = !!route().snapshot;
  const stale = new Set(d.stale || []);
  const byId = new Map(d.rows.map((x) => [x.id, x]));
  const upstream = (x) =>
    x.kind === 'script'
      ? [...new Set([x.point, ...(x.points || [])].filter(Boolean))]
      : Array.from(new Set([x.req, x.doc, x.source].filter(Boolean)));
  const canReview = (x) =>
    upstream(x).every((id) => byId.has(id) && !stale.has(id));
  const pending = (x) => ['待审批', '退回'].includes(x.review);
  const eligible = (x) =>
    pending(x) && x.verifiedQuote !== false && !stale.has(x.id) && canReview(x);
  const pool = recheck
    ? d.rows.filter((x) => stale.has(x.id) && x.kind !== 'entry')
    : isReq
      ? [...list('req'), ...list('relation')]
      : list('point').sort(
          (a, b) =>
            Number(pending(b)) - Number(pending(a)) ||
            (b.updated || '').localeCompare(a.updated || ''),
        );
  const moduleOptions = () => [...requirementIndex(d, list).modules.values()];
  const change = (x) =>
    x.diffType || (x.review === '待审批' && x.rev === 1 ? '新增' : '未记录');
  const modules = [
    ...new Set(pool.flatMap((x) => [x.module, x.from, x.to]).filter(Boolean)),
  ];
  const diffs = [...new Set(pool.map(change))];
  const rows = pool.filter(
    (x) =>
      (!status ||
        (status === '待处理'
          ? pending(x)
          : (x.review || '已采纳') === status)) &&
      (!module || [x.module, x.from, x.to].includes(module)) &&
      (!delta || delta === change(x)) &&
      (!platform || (x.platform || '未记录') === platform) &&
      [
        x.name,
        x.from,
        x.to,
        x.text,
        x.id,
        x.scenario,
        x.intent,
        x.basis,
        x.expect,
        x.task,
        x.taskId,
        x.analysisToken,
        ...upstream(x).map((id) => byId.get(id)?.name),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const last = Math.max(0, Math.ceil(rows.length / size) - 1);
  const visible = rows.slice(index * size, (index + 1) * size);
  const available = rows.filter(eligible);
  const key = (x) => x.id + '@' + x.rev;
  const selections = available.filter((r) => picked.includes(key(r)));
  useChatScope({ ids: selections.map((x) => x.id), module, status });
  const selectedAll =
    !!available.length && selections.length === available.length;
  useEffect(() => {
    Q(route().filter || '');
    S(
      recheck || (isPoint && !route().pending) || route().filter
        ? ''
        : '待处理',
    );
    T('');
    F(route().module || '');
    D('');
    P([]);
    I(0);
  }, [page]);
  useEffect(() => {
    I(0);
    P([]);
    J('');
  }, [q, status, module, platform, delta, size]);
  useEffect(() => {
    if (index > last) I(last);
  }, [last, index]);
  const decide = async (items, action) => {
    if (
      action === '丢弃' &&
      !await confirmAction('丢弃所选草稿？仍可从已保存的版本查看历史内容。')
    )
      return;
    call(
      {
        op: 'review',
        action,
        refs: Object.fromEntries(items.map((x) => [x.id, x.rev])),
      },
      () => {
        P([]);
        M(null);
      },
    );
  };
  const info = (x) => {
    if (!recheck && x.kind === 'relation')
      return M(<RelationReview ids={[x.id]} modules={moduleOptions()} />);
    if (isPoint)
      return M(
        <PointDetail x={x} review decide={decide} eligible={eligible} />,
      );
    const parents = upstream(x)
      .map((id) => byId.get(id))
      .filter(Boolean);
    M(
      <Dialog
        wide
        title={
          x.kind === 'relation'
            ? '关系详情'
            : x.kind === 'point'
              ? '测试点详情'
              : x.kind === 'script'
                ? '用例详情'
                : '需求详情'
        }
        sub={x.module}
        close={() => M(null)}
        foot={
          <>
            <B onClick={() => M(null)}>关闭</B>
            {recheck ? (
              <B
                disabled={busy || frozen || !canReview(x)}
                primary
                onClick={() => decide([x], '已复核')}
              >
                确认当前依据
              </B>
            ) : (
              x.review !== '已采纳' &&
              x.review && (
                <B
                  primary
                  disabled={busy || frozen || !eligible(x)}
                  onClick={() => decide([x], '已采纳')}
                >
                  采纳
                </B>
              )
            )}
          </>
        }
      >
        <Tag>{recheck ? '待复核' : x.review || '已采纳'}</Tag>
        <h3>{x.name}</h3>
        {x.scenario && <p>场景　{x.scenario}</p>}
        <p>{x.kind === 'req' ? '需求内容' : '业务预期'}</p>
        <pre>{x.text || x.expect}</pre>
        {x.basis && <p>需求依据　{x.basis}</p>}
        {x.doc && (
          <B
            link
            onClick={() => {
              M(null);
              nav('项目文档', x.doc, d.ws, {
                line: x.line || 1,
                revision: x.docRev || '',
              });
            }}
          >
            查看来源文档　v{x.docRev || 1}　{x.location}
          </B>
        )}
        {x.source && (
          <EvidenceLink x={x}>
            查看源码　v{x.sourceRev || 1}　{x.location}
          </EvidenceLink>
        )}
        {x.verifiedQuote === false && (
          <p role="alert">
            没有匹配原文。请编辑需求依据，填写所选版本中完整连续的原文后再采纳。
          </p>
        )}
        {stale.has(x.id) && !recheck && <p>依据已变更，请先完成变更复核。</p>}
        {parents.length ? (
          parents.map((parent) => (
            <div key={parent.id}>
              <b>
                来源　{parent.name}　v{parent.rev}
              </b>
              <pre>{parent.text}</pre>
              {d.stale.includes(parent.id) && (
                <em>先复核上游依据，再确认当前条目。</em>
              )}
            </div>
          ))
        ) : (
          <p>尚未关联来源</p>
        )}
      </Dialog>,
    );
  };
  const form = (x) =>
    x.kind === 'relation'
      ? M(
          <RelationForm
            initial={{ ...x, basis: x.basis || x.text }}
            modules={moduleOptions()}
          />,
        )
      : x.kind === 'point'
        ? M(<PointEditor initial={x} />)
        : edit(x, x.kind === 'req' ? '需求草稿' : '测试点草稿', [
            ['name', '名称'],
            ['module', '模块'],
            ['text', '业务规则和预期', 'area'],
            ['basis', '需求依据（引用原文）', 'area'],
            x.kind === 'req'
              ? ['doc', '来源文档', list('doc')]
              : ['req', '关联需求', list('req')],
          ]);

  return (
    <div className={'project-library rq' + (isPoint ? ' pt-rq' : '')}>
      <header className="project-title">
        <h1>{page}</h1>
        <div className="line">
          {isReq && (
            <B
              disabled={frozen}
              onClick={() => form({ kind: 'req', review: '待审批' })}
            >
              新建需求草稿
            </B>
          )}
          {!recheck && (
            <>
              <B
                disabled={frozen || !available.length}
                onClick={() => P(selectedAll ? [] : available.map(key))}
              >
                {selectedAll ? '取消全选' : '全选'}
              </B>
              <B
                disabled={frozen || busy || !selections.length}
                onClick={() => decide(selections, '已采纳')}
              >
                {isPoint ? '批量采纳' : '采纳所选'}
              </B>
            </>
          )}
        </div>
      </header>
      <section>
        <div className="bar">
          <Query
            v={q}
            on={Q}
            placeholder={isReq ? '搜索草稿或来源任务' : '搜索测试点或操作意图'}
          />
          <Sel empty="全部模块" value={module} on={F} options={modules} />
          {!isReq && (
            <Sel
              empty="全部适用端"
              value={platform}
              on={T}
              options={[...new Set(pool.map((x) => x.platform || '未记录'))]}
            />
          )}
          {!recheck && (
            <Sel
              empty="全部状态"
              value={status}
              on={S}
              options={['待处理', '待审批', '退回', '已采纳']}
            />
          )}
          {isReq && (
            <Sel empty="所有差异" value={delta} on={D} options={diffs} />
          )}
          <B onClick={refresh}>刷新</B>
        </div>
        <Table
          heads={
            isPoint
              ? [
                  '选择',
                  '测试点',
                  '所属模块',
                  '操作意图',
                  '各端预期',
                  '状态',
                  '操作',
                ]
              : [
                  ...(!recheck ? ['选择'] : []),
                  recheck ? '名称' : '草稿标题',
                  '对象',
                  '所属模块',
                  recheck ? '关联来源' : '差异类型',
                  '状态',
                  '操作',
                ]
          }
          empty={'没有符合条件的' + page + '记录'}
        >
          {visible.map((x) => {
            const state =
              recheck || stale.has(x.id) ? '待复核' : x.review || '已采纳';
            return (
              <tr key={x.id}>
                {!recheck && (
                  <td>
                    <input
                      type="checkbox"
                      aria-label={x.name}
                      checked={selections.includes(x)}
                      disabled={frozen || !eligible(x)}
                      onChange={(e) =>
                        P(
                          e.target.checked
                            ? [...picked, key(x)]
                            : picked.filter((k) => k !== key(x)),
                        )
                      }
                    />
                  </td>
                )}
                <td>
                  <B className="link rq-name" onClick={() => info(x)}>
                    {x.name}
                  </B>
                </td>
                {isPoint ? (
                  <>
                    <td>{x.module || '—'}</td>
                    <td>
                      <div className="pt-cut">{x.intent || '—'}</div>
                    </td>
                    <td>
                      <div className="pt-cut">
                        {x.platform}　{pointExpect(x)}
                      </div>
                    </td>
                  </>
                ) : (
                  <>
                    {' '}
                    <td>
                      {
                        {
                          req: '需求',
                          relation: '模块关系',
                          point: '测试点',
                          script: '用例',
                        }[x.kind]
                      }
                    </td>
                    <td>{x.module || '—'}</td>
                    <td>
                      {recheck
                        ? upstream(x)
                            .map((id) => byId.get(id)?.name || '来源已移除')
                            .join('、') || '—'
                        : change(x)}
                    </td>
                  </>
                )}{' '}
                <td>
                  <span className="rq-status" data-state={state}>
                    {state}
                  </span>
                </td>
                <td>
                  <div className="rq-actions">
                    {isPoint && pending(x) && (
                      <B link onClick={() => info(x)}>
                        查看
                      </B>
                    )}
                    {recheck && (
                      <B link onClick={() => info(x)}>
                        复核
                      </B>
                    )}
                    <B
                      link
                      disabled={frozen}
                      onClick={() =>
                        x.kind === 'script' ? nav('自动化用例', x.id) : form(x)
                      }
                    >
                      编辑
                    </B>
                    {!recheck && pending(x) && (
                      <>
                        {stale.has(x.id) ? (
                          <B link onClick={() => nav('变更复核')}>
                            复核
                          </B>
                        ) : (
                          <B
                            className="link rq-adopt"
                            disabled={frozen || busy || !eligible(x)}
                            onClick={() =>
                              isPoint
                                ? M(
                                    <PointDetail
                                      x={x}
                                      review
                                      reviewing
                                      decide={decide}
                                      eligible={eligible}
                                    />,
                                  )
                                : decide([x], '已采纳')
                            }
                          >
                            {isPoint ? '审核' : '采纳'}
                          </B>
                        )}
                        {!isPoint && x.review !== '退回' && (
                          <B
                            link
                            disabled={frozen || busy}
                            onClick={() => decide([x], '退回')}
                          >
                            退回
                          </B>
                        )}
                        <B
                          className="link rq-drop"
                          disabled={frozen || busy}
                          onClick={() => decide([x], '丢弃')}
                        >
                          丢弃
                        </B>
                      </>
                    )}
                    {!recheck && !pending(x) && (
                      <B link onClick={() => info(x)}>
                        查看
                      </B>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
        <footer>
          共 {rows.length} 条
          <Sel
            label="每页条数"
            value={size}
            on={(v) => Z(+v)}
            options={[10, 20, 50].map((n) => ({ id: n, name: n + ' 条/页' }))}
          />
          <i />
          <B disabled={!index} onClick={() => I(index - 1)}>
            上一页
          </B>
          {index + 1} / {last + 1}
          <B disabled={index >= last} onClick={() => I(index + 1)}>
            下一页
          </B>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (+jump > 0 && +jump <= last + 1) {
                I(+jump - 1);
                J('');
              }
            }}
          >
            <input
              aria-label="页码"
              inputMode="numeric"
              value={jump}
              onChange={(e) => J(e.target.value.replace(/\D/g, ''))}
              placeholder="页码"
            />
            <button disabled={!+jump || +jump > last + 1}>跳转</button>
          </form>
        </footer>
      </section>
    </div>
  );
}

function EvidenceLink({ x, children }) {
  const { nav, d, call, M, list } = use();
  const path = x.path || x.location?.replace(/:\d+$/, '');
  const line = +x.line || 1;
  if (!x.doc && !(x.source && path)) return null;
  const open = () => {
    if (x.doc)
      return nav('项目文档', x.doc, d.ws, { line, revision: x.docRev || '' });
    const s = list('source').find((a) => a.id === x.source);
    if (!s || (x.sourceRev && s.rev !== x.sourceRev && !s.frozen))
      return M(
        <Dialog title="无法定位该版本" close={() => M(null)}>
          原始快照已变更或归档，请在源码与版本中核对。
        </Dialog>,
      );
    call({ op: 'sourceFile', id: x.source, path }, (r) =>
      M(
        <Dialog
          wide
          title={path}
          sub={s.name + ' · 第 ' + line + ' 行'}
          close={() => M(null)}
        >
          <pre className="p1-code">
            {r.text
              .split('\n')
              .slice(Math.max(0, line - 21), line + 20)
              .map((s, i) => {
                const n = Math.max(1, line - 20) + i;
                return (
                  <div key={n} className={n === line ? 'lit' : ''}>
                    <b>{n}　</b>
                    {s}
                  </div>
                );
              })}
          </pre>
        </Dialog>,
      ),
    );
  };
  return (
    <B link title={x.location} onClick={open}>
      {children || x.location || '查看依据'}
    </B>
  );
}
function EntryOverview({ j, entries, complete }) {
  const [query, Q] = useState(''),
    [mod, U] = useState(''),
    [side, S] = useState(''),
    [status, F] = useState(''),
    [n, N] = useState(0),
    [size, Z] = useState(10);
  const kinds = {
    api: '后端接口',
    page: '前端页面',
    client: '前端请求',
    doc: '需求文档',
    service: '业务服务',
  };
  const group = (key) =>
    [...new Set(entries.map((x) => x[key]).filter(Boolean))].map((k) => [
      k,
      entries.filter((x) => x[key] === k).length,
    ]);
  const state = (i) =>
    complete || i < (j.processed || 0) ? '已分析' : '待分析';
  const rows = entries
    .map((x, i) => ({ ...x, status: state(i) }))
    .filter(
      (x) =>
        (!mod || mod === x.module) &&
        (!side || x.platform === side) &&
        (!status || status === x.status) &&
        [x.name, x.route, x.path, x.symbol, x.module]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
  const done = entries.filter((x, i) => state(i) === '已分析').length;
  const donut = (pairs, val, caption, colors) => {
    let n = 0;
    const gradient = pairs
      .map(([k, v], i) => {
        const start = n;
        n += (100 * v) / (entries.length || 1);
        return colors[i] + ' ' + start + '% ' + n + '%';
      })
      .join(', ');
    return (
      <div className="an-graphic">
        <div
          className="an-donut"
          style={{
            background: gradient
              ? 'conic-gradient(' + gradient + ')'
              : undefined,
          }}
        >
          <div>
            {val}
            <small>{caption}</small>
          </div>
        </div>
        <div>
          {pairs.map(([k, v], i) => (
            <div key={k} className="line">
              <em style={{ background: colors[i] }} />
              {k}
              <i />
              <b>{v}</b>
            </div>
          ))}
        </div>
      </div>
    );
  };
  return (
    <>
      <div className="an-overview">
        <div>
          <b>分析进度</b>
          {donut(
            [
              ['已分析', done],
              ['待分析', entries.length - done],
            ],
            Math.round((done * 100) / (entries.length || 1)) + '%',
            '入口进度',
            ['#06ab8c', '#e6ebf2'],
          )}
        </div>
        <div>
          <b>入口类型分布</b>
          {donut(
            group('kind').map(([k, v]) => [kinds[k] || k, v]),
            entries.length,
            '个入口',
            ['#2447df', '#19b2a8', '#7554d8', '#e9a532', '#36a1f2', '#a5b5c7'],
          )}
        </div>
        <div>
          <b>业务端分布</b>
          <SideBars entries={entries} />
        </div>
      </div>
      <div className="an-entries">
        <div className="line">
          <b>入口明细　{rows.length}</b>
          {(j.scope || j.autoScope) && (
            <small className="an-scope" title={j.scope || j.autoScope}>
              {j.autoScope ? '自动筛选' : '指定范围'}　{j.scope || j.autoScope}
            </small>
          )}
          <i />
          <Query
            placeholder="搜索入口、代码位置或模块"
            v={query}
            on={(q) => {
              Q(q);
              N(0);
            }}
          />
          {[
            ['全部业务端', group('platform').map((x) => x[0]), side, S],
            ['全部模块', group('module').map((x) => x[0]), mod, U],
            ['全部状态', ['已分析', '待分析'], status, F],
          ].map(([label, opts, v, f]) => (
            <Sel
              key={label}
              empty={label}
              options={opts}
              value={v}
              on={(x) => {
                f(x);
                N(0);
              }}
            />
          ))}
        </div>
        <Table heads={['入口', '业务端', '业务模块', '源码位置', '状态']}>
          {rows.slice(n * size, (n + 1) * size).map((x) => (
            <tr key={x.ref}>
              <td>
                <Tag>{x.method || kinds[x.kind] || x.kind}</Tag>　
                <EvidenceLink x={x}>
                  {x.route || x.symbol || x.name}
                </EvidenceLink>
              </td>
              <td>{x.platform}</td>
              <td>{x.module}</td>
              <td>
                <EvidenceLink x={x} />
              </td>
              <td>
                <Tag>{x.status}</Tag>
              </td>
            </tr>
          ))}
        </Table>
        <Pager rows={rows} n={n} set={N} size={size} resize={Z} />
      </div>
    </>
  );
}
function SideBars({ entries }) {
  const sides = [...new Set(entries.map((x) => x.platform || '其他'))]
    .map((k) => [k, entries.filter((x) => (x.platform || '其他') === k).length])
    .sort((a, b) => b[1] - a[1]);
  return (
    <div className="an-bars">
      {sides.map(([name, count]) => (
        <div key={name}>
          {name}
          <progress max={sides[0][1]} value={count} />
          <b>{count}</b>
        </div>
      ))}
    </div>
  );
}
function AnalysisReport({ j, entries, pool, recent, go, detail }) {
  const [v, V] = useState(0);
  const { nav, d } = use();
  const items = j.report?.items || [],
    notes = items.filter(
      (x) => !['概述', '完整性', '准确性', '关联性'].includes(x.type),
    ),
    summary = items.find((x) => x.type === '概述');
  const num = (k) => entries.filter((e) => e.kind === k).length;
  const metrics = [
    ['业务模块', pool.length],
    ['业务功能', recent.length],
    ['业务场景', recent.filter((x) => x.scenario).length],
    ['前端页面', num('page')],
    ['后端接口', num('api')],
    ['其他来源', entries.length - num('api') - num('page')],
  ];
  const download = () =>
    saveFile(
      j.name + '-需求分析.md',
      [
        '# ' + j.name,
        date(j.updated),
        ...metrics.map(([a, b]) => '- ' + a + '　' + b),
        ...items.map((r) => '## ' + r.type + ' · ' + r.name + '\n\n' + r.text),
        ...(j.excluded || []),
        ...recent.map(
          (r) =>
            '### ' +
            r.module +
            ' · ' +
            r.name +
            '\n\n' +
            [
              r.text,
              r.scenario,
              r.precondition,
              r.intent,
              r.expect,
              r.state,
              r.location,
              r.basis,
            ]
              .filter(Boolean)
              .join('\n\n'),
        ),
      ].join('\n\n'),
    );
  if (!j.report)
    return (
      <section className="at-empty">
        <h3>尚未生成分析报告</h3>
        <p>{j.note || j.stage}</p>
      </section>
    );
  return (
    <>
      <div className="line an-export">
        <Tag>已完成</Tag>
        <small>生成于 {date(j.updated)}</small>
        <B link onClick={() => go(1)}>
          查看使用的入口 ›
        </B>
        <i />
        <B onClick={download}>导出报告</B>
      </div>
      <Tabs names={['报告概览', '分析结论']} v={v} on={V} />
      {!v ? (
        <>
          <section className="an-card">
            <div className="line">
              <h3>项目概览</h3>
              <i />
              <B link onClick={() => V(1)}>
                查看分析结论 ›
              </B>
            </div>
            <p>{summary?.text || j.name}</p>
            <div className="an-metrics">
              {metrics.map(([k, n], i) => {
                const Icon = [
                  Layers,
                  LayoutGrid,
                  Workflow,
                  Monitor,
                  FileCode,
                  Files,
                ][i];
                return (
                  <div key={k}>
                    <Icon />
                    <div>
                      <small>{k}</small>
                      <b>{n}</b>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          <section className="an-card">
            <div className="line">
              <h3>业务端分布</h3>
              <i />
              <small>已分析 {entries.length} 个入口</small>
            </div>
            <SideBars entries={entries} />
          </section>
          <section className="an-modules">
            <div className="line">
              <h3>业务模块分布</h3>
              <i />
              <B link onClick={() => go(0)}>
                全部 {pool.length} 个模块 ›
              </B>
            </div>
            <Table
              heads={[
                '业务模块',
                '业务端',
                '已分析入口',
                '核心功能',
                '场景数',
                '操作',
              ]}
            >
              {pool.map((x) => (
                <tr key={x.id}>
                  <td>{x.name}</td>
                  <td>
                    {[...new Set(x.entries.map((e) => e.platform))].join(
                      '、',
                    ) || '—'}
                  </td>
                  <td>
                    {x.entries.length}{' '}
                    <progress
                      max={Math.max(...pool.map((a) => a.entries.length), 1)}
                      value={x.entries.length}
                    />
                  </td>
                  <td>{x.text || x.rows[0]?.text}</td>
                  <td>{x.rows.filter((a) => a.scenario).length}</td>
                  <td>
                    <B link onClick={() => detail(x.id)}>
                      查看详情
                    </B>
                  </td>
                </tr>
              ))}
            </Table>
          </section>
        </>
      ) : (
        <>
          <section className="an-card">
            <div className="line">
              <h3>分析结论</h3>
              <i />
              <Tag>已复核</Tag>
            </div>
            <p>{summary?.text}</p>
            <details>
              <summary>查看完整分析报告</summary>
              {(j.excluded || []).map((x) => (
                <p key={x}>{x}</p>
              ))}
              {items.map((x, i) => (
                <p key={i}>
                  <b>{x.name}　</b>
                  {x.text}
                </p>
              ))}
            </details>
          </section>
          <div className="an-checks">
            {['完整性', '准确性', '关联性'].map((k, i) => {
              const Icon = [FileCheck, ShieldCheck, Network][i];
              const a = items.filter((x) => x.type === k);
              return (
                <section key={k}>
                  <div className="line">
                    <Icon />
                    <b>{k}</b>
                    <i />
                    <Tag>{a.length ? '已复核' : '待确认'}</Tag>
                  </div>
                  {a.map((x, i) => (
                    <p key={i}>{x.text}</p>
                  ))}
                </section>
              );
            })}
          </div>
          <section className="an-card">
            <div className="line">
              <h3>待确认事项　{notes.length}</h3>
              <i />
              <B
                link
                onClick={() => nav('需求审批', '', d.ws, { filter: j.token })}
              >
                查看审批
              </B>
            </div>
            {notes.map((x, i) => (
              <p key={i}>
                <b>{x.name}　</b>
                {x.text}
              </p>
            ))}
            <small>
              {j.report.unverified} 条规则未匹配原文，{j.report.relations}{' '}
              条上下游关系有原文依据。
            </small>
          </section>
        </>
      )}
    </>
  );
}
function AnalysisLog({ j, log, duration, stats }) {
  const [scale, S] = useState('按次');
  const [order, R] = useState(true);
  const usage = j.usage || [];
  const measured = usage.filter((u) => Number.isFinite(u.input_tokens));
  const last = usage.at(-1);
  const sum = (k) => measured.reduce((s, u) => s + (Number(u[k]) || 0), 0);
  const fmt = (n) => n.toLocaleString('zh-CN');
  const pad = (n) => String(n).padStart(2, '0');
  const groups = {};
  measured.forEach((u, i) => {
    const key =
      scale === '按次'
        ? String(i + 1)
        : date(u.at).slice(0, scale === '按天' ? 10 : 16);
    const g = (groups[key] ??= {
      key,
      input: 0,
      output: 0,
      stage: scale === '按次' ? u.stage : '',
    });
    g.input += u.input_tokens;
    g.output += Number(u.output_tokens) || 0;
  });
  const cols = Object.values(groups);
  const peak = Math.max(1, ...cols.map((g) => g.input + g.output));
  const time = [
    Math.floor(duration / 3600),
    Math.floor(duration / 60) % 60,
    duration % 60,
  ]
    .map(pad)
    .join(':');
  const events = order ? [...log].reverse() : log;
  return (
    <>
      <section className="at-loghead">
        <h3>
          <Sparkles /> TestPilot　<small>{[last?.provider, last?.model, last?.skill].filter(Boolean).join(' · ') || '暂无模型记录'}</small>
        </h3>
        {stats([
          ['模型调用', usage.length || '—'],
          ['分析批次', j.batches || j.total],
          ['生成条目', j.count],
          ['累计用时', time],
        ])}
        <div className="an-foot">
          {measured.length
            ? '模型返回 ' +
              measured.length +
              ' 次用量，合计 ' +
              fmt(sum('input_tokens') + sum('output_tokens')) +
              ' Tokens'
            : '当前任务没有模型用量记录。'}
        </div>
      </section>
      <div className="at-columns">
        <section>
          <div className="line">
            <h3>Token 用量</h3>
            <i />
            <Sel
              label="时间分组"
              value={scale}
              on={S}
              options={['按次', '按分钟', '按天']}
            />
          </div>
          {cols.length ? (
            <>
              <div className="at-chart">
                {cols.map((g) => (
                  <div
                    key={g.key}
                    title={[
                      g.key,
                      g.stage,
                      '输入 ' + fmt(g.input),
                      '输出 ' + fmt(g.output),
                    ].join('　')}
                    style={{
                      height: (100 * (g.input + g.output)) / peak + '%',
                    }}
                  >
                    <em
                      style={{
                        height:
                          (100 * g.output) / Math.max(1, g.input + g.output) +
                          '%',
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="line">
                <small>
                  ■ 输入　{fmt(sum('input_tokens'))}　
                  <span>■ 输出　{fmt(sum('output_tokens'))}</span>
                </small>
                <i />
                <small>
                  合计 {fmt(sum('input_tokens') + sum('output_tokens'))}
                </small>
              </div>
            </>
          ) : (
            <div className="at-empty">暂无用量数据</div>
          )}
        </section>
        <section>
          <div className="line">
            <h3>
              关键事件　<small>{log.length}</small>
            </h3>
            <i />
            <B link onClick={() => R(!order)}>
              {order ? '最新在前' : '最早在前'}
            </B>
          </div>
          {events.map((e, i) => (
            <div className="line" key={i}>
              <small>{new Date(e.at).toLocaleTimeString('zh-CN')}</small>
              <em
                className={
                  'an-event ' + (e.status === '已结束' ? 'finished' : '')
                }
              />
              <b>{e.stage || e.status}</b>
              <span title={e.current}>
                {e.stage ? e.current : ''}
                {e.processed && e.stage === '分批分析'
                  ? ' · ' + e.processed + ' 个入口'
                  : ''}
              </span>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
function AnalysisTasks() {
  const { M, call, list, d, nav, openChat, refresh } = use();
  const [tab, A] = useState(0),
    [q, Q] = useState(''),
    [f, F] = useState(''),
    [token, T] = useState(''),
    [view, V] = useState(0),
    [selected, P] = useState('');
  const jobs = d.tasks.filter(
    (j) => j.op === 'analyze' && (!f || j.sources?.some((x) => x.kind === f)),
  );
  const j = jobs.find((j) => j.token === token) || jobs[0];
  useChatScope({ task: j?.token, ids: [selected] });
  const sources = list('doc').filter((a) => a.text && !a.archived);
  const launch = (source = '') =>
    M(
      <SelectSources
        docs={sources}
        source={source}
        done={(x) => {
          M(null);
          A(0);
          F('');
          T(x.token);
          reset();
        }}
      />,
    );
  const start = () => launch();
  const r = route();
  useEffect(() => {
    if (r.source && r.key && !r.snapshot) launch(r.key);
  }, [r.key, r.source]);
  const recent = d.rows.filter(
    (x) =>
      j &&
      ['req', 'point'].includes(x.kind) &&
      (j.links?.includes(x.id) || x.analysisToken === j.token),
  );
  const inputs = j?.sources || [],
    events = j?.events || [],
    entries = j?.entries || inputs,
    planned = j?.modules || [];
  const modules = [
    ...new Set([
      ...planned.map((x) => x.name),
      ...recent.map((x) => x.module || '未分组'),
    ]),
  ];
  const [size, Z] = useState(10),
    [n, N] = useState(0);
  const pool = modules.map((name) => {
    const plan = planned.find((m) => m.name === name);
    const refs = plan?.refs?.match(/E\d+/g) || [];
    const rows = recent.filter((x) => (x.module || '未分组') === name);
    const rel = entries.filter(
      (e) =>
        e.module === name ||
        refs.includes(e.ref) ||
        rows.some((x) => x.ref === e.ref),
    );
    return {
      id: name,
      name,
      text: plan?.text,
      entries: rel,
      processed: rel.filter((e) => entries.indexOf(e) < (j?.processed || 0))
        .length,
      rows,
    };
  });
  const data = (
    view === 0
      ? pool
      : view === 1
        ? inputs
        : view === 2
          ? recent
          : recent.filter((x) => x.review !== '待审批')
  ).filter((x) => x.name.includes(q));
  const focus = data.find((x) => x.id === selected) || data[0];
  const details =
    view === 0
      ? focus?.rows
      : view === 1
        ? recent.filter((x) => [x.doc, x.req].includes(focus?.id))
        : focus
          ? [focus]
          : [];
  const duration = j
    ? Math.max(
        0,
        Math.round((Date.parse(j.updated) - Date.parse(j.created)) / 1000),
      )
    : 0;
  const complete = j?.status === '已结束';
  const phases = j?.project
    ? ['识别入口', '规划模块', '分批分析', '跨模块复核', '生成报告']
    : ['读取材料', '提取规则', '拆分条目', '保存草稿', '生成报告'];
  const step = complete
    ? 5
    : j?.project
      ? j.phase || 0
      : j?.stage === '保存草稿'
        ? 3
        : 1;
  const reset = () => {
    N(0);
    V(0);
    Q('');
    P('');
  };
  const count = (k) => recent.filter((x) => x.kind === k).length;
  const review = (x) =>
    nav(x.kind === 'point' ? '测试点审批' : '需求审批', '', d.ws, {
      module: x.module || '',
      filter: x.id,
    });
  const show = (x) =>
    M(
      <Dialog
        title={x.name}
        sub={x.module}
        close={() => M(null)}
        foot={
          <>
            <B onClick={() => M(null)}>关闭</B>
            <B primary onClick={() => review(x)}>
              查看审批
            </B>
          </>
        }
      >
        <p>{x.text}</p>
        <p>
          {x.state}　{x.review}
        </p>
      </Dialog>,
    );
  const stats = (pairs) => (
    <div className="at-stats">
      {pairs.map(([n, v]) => (
        <div key={n}>
          {n}
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  );
  const log = events.length
    ? events
    : [
        { at: j?.created, status: '开始分析' },
        { at: j?.updated, status: j?.status },
      ];
  const work = (
    <section className="at-work">
      <Tabs
        names={[
          '任务计划　' + modules.length,
          '入口概览　' + entries.length,
          '本次成果　' + recent.length,
          '复核结果',
        ]}
        v={view}
        on={(i) => {
          N(0);
          V(i);
          Q('');
          P('');
        }}
      />
      {view === 1 && j?.project ? (
        <EntryOverview
          key={j.token}
          j={j}
          entries={entries}
          complete={complete}
        />
      ) : (
        <div className="at-split">
          <div>
            <div className="line">
              <b>全部　{data.length}</b>
              <small>{j?.status}</small>
              <i />
              <Query
                v={q}
                on={(x) => {
                  Q(x);
                  N(0);
                }}
                placeholder={view ? '搜索标题' : '搜索模块'}
              />
            </div>
            <Table
              heads={
                view
                  ? ['名称', '类型', '状态', '版本']
                  : ['业务模块', '状态', '已分析入口', '功能', '场景']
              }
              empty={j?.done ? '当前没有符合条件的条目' : '等待分析完成'}
            >
              {data.slice(n * size, (n + 1) * size).map((x) => (
                <tr
                  key={x.id}
                  aria-selected={focus?.id === x.id}
                  onClick={() => P(x.id)}
                >
                  <td>
                    <B link onClick={() => P(x.id)}>
                      {x.name}
                    </B>
                  </td>
                  {view ? (
                    <>
                      <td>
                        {
                          { doc: '项目文档', req: '需求', point: '测试点' }[
                            x.kind
                          ]
                        }
                      </td>
                      <td>{x.review || '材料'}</td>
                      <td>v{x.rev}</td>
                    </>
                  ) : (
                    <>
                      <td>
                        <Tag>{complete ? '已完成' : j.status}</Tag>
                      </td>
                      <td>
                        <progress
                          max={x.entries.length || 1}
                          value={complete ? x.entries.length : x.processed}
                        />{' '}
                        {complete ? x.entries.length : x.processed}/
                        {x.entries.length}
                      </td>
                      <td>{x.rows.filter((a) => a.kind === 'req').length}</td>
                      <td>
                        {
                          x.rows.filter((a) => a.kind === 'point' || a.scenario)
                            .length
                        }
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </Table>
            <Pager rows={data} n={n} set={N} size={size} resize={Z} />
          </div>
          <div className="at-detail">
            <h3>{focus?.name || '分析进度'}</h3>
            <small>{focus?.text || j?.current}</small>
            {view === 0 && focus ? (
              <>
                <div className="line">
                  入口进度
                  <i />
                  {complete ? focus.entries.length : focus.processed} /{' '}
                  {focus.entries.length}
                </div>
                <progress
                  max={focus.entries.length || 1}
                  value={complete ? focus.entries.length : focus.processed}
                />
                <p>
                  {j?.note ||
                    j?.stage ||
                    (complete
                      ? '模块分析已完成　' + focus.rows.length + ' 个功能'
                      : j?.status)}
                </p>
                <div className="line">
                  <b>相关入口</b>
                  <i />
                  <B link onClick={() => V(1)}>
                    查看全部 ›
                  </B>
                </div>
                {focus.entries.map((x) => (
                  <div key={x.ref || x.id} className="line">
                    <Tag>{x.method || x.platform || x.kind}</Tag>
                    <EvidenceLink x={x}>{x.route || x.name}</EvidenceLink>
                  </div>
                ))}
              </>
            ) : null}
            {details?.map((x) => (
              <div key={x.id} className="line">
                <B link onClick={() => show(x)}>
                  {x.name}
                </B>
                <i />
                <Tag>{x.review}</Tag>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
  return (
    <div className="analysis-task">
      <Header title="需求分析">
        <B disabled={!!d.active || !!r.snapshot} onClick={start}>
          <FileText />
          从文档分析需求
        </B>
        <B disabled={!!d.active || !!r.snapshot} onClick={() => launch('*')}>
          <Sparkles />
          从源码分析需求
        </B>
      </Header>
      <div className="p0-tabs">
        <Tabs
          names={['分析任务　' + jobs.length, '运行记录', '分析报告']}
          v={tab}
          on={A}
        />
        <i />
        <Sel
          empty="全部材料"
          value={f}
          on={(v) => {
            F(v);
            T('');
            reset();
          }}
          options={[
            { id: 'doc', name: '项目文档' },
            { id: 'source', name: '源码快照' },
            { id: 'req', name: '模块需求' },
          ]}
        />
        <Sel
          label="选择分析任务"
          value={j?.token}
          empty={jobs.length ? undefined : '暂无任务'}
          options={jobs.map((t) => ({
            id: t.token,
            name: t.name + ' · ' + date(t.created),
          }))}
          on={(v) => {
            T(v);
            reset();
          }}
        />
        <B onClick={refresh}>
          <RefreshCw />
          刷新
        </B>
      </div>
      {!j ? (
        <section className="at-empty">
          <FileSearch />
          <h3>{['暂无分析任务', '暂无运行记录', '暂无分析报告'][tab]}</h3>
          <p>
            {d.snapshot.name
              ? '当前查看的是只读项目版本。'
              : f
                ? '此类材料还没有分析记录。'
                : sources.length
                  ? '选择已导入的文档，提取模块需求并生成待审批草稿。'
                  : '导入项目资料后，可以从文档提取需求。'}
          </p>
          {!d.snapshot.name && (
            <B onClick={f ? () => F('') : start}>
              {f
                ? '查看全部材料'
                : sources.length
                  ? '选择文档'
                  : '导入项目资料'}
            </B>
          )}
        </section>
      ) : (
        <>
          <div className="at-context line">
            <Layers />
            <strong>{j.name}</strong>
            <Tag>{j.status}</Tag>
            <small>用时 {duration} 秒</small>
            <i />
            <B link onClick={() => openChat({ task: j.token })}>
              <MessageSquareText />
              查看对话
            </B>
            {['执行异常', '已中断'].includes(j.status) && (
              <B
                onClick={() =>
                  call({ op: 'tasks', action: 'resume', token: j.token })
                }
              >
                恢复
              </B>
            )}
            {recent.length > 0 && (
              <B
                onClick={() =>
                  nav(
                    recent[0].kind === 'point' ? '测试点审批' : '需求审批',
                    '',
                    d.ws,
                    { filter: j.token },
                  )
                }
              >
                查看审批
              </B>
            )}
            {j.project && (
              <>
                <B onClick={() => nav('项目文档', 'import')}>补充资料</B>
                <B onClick={() => nav('知识库', '', d.ws, { view: 'graph' })}>
                  查看模块图谱
                </B>
                <B
                  disabled={
                    !entries.some(
                      (x) => x.route && ['client', 'api'].includes(x.kind),
                    )
                  }
                  onClick={() =>
                    saveFile(
                      j.name + '-接口.md',
                      [
                        '# 接口文档',
                        ...entries
                          .filter(
                            (x) =>
                              x.route && ['client', 'api'].includes(x.kind),
                          )
                          .map(
                            (x) =>
                              '## ' +
                              (x.method || '') +
                              ' ' +
                              x.route +
                              '\n\n' +
                              x.module +
                              ' · ' +
                              x.location,
                          ),
                      ].join('\n\n'),
                    )
                  }
                >
                  生成接口文档
                </B>
              </>
            )}
          </div>
          {j.note && <p role="alert">{j.note}</p>}
          {tab === 0 ? (
            <>
              {view !== 1 && (
                <section className="at-summary">
                  <div className="at-phase">
                    {phases.map((x, i) => (
                      <React.Fragment key={x}>
                        {i > 0 && <i />}
                        <span className={i < step ? 'done' : ''}>
                          {i < step ? <CheckCircle /> : <Timer />}
                          {x}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                  <div className="line">
                    <div>
                      <h3>
                        {j.note ||
                          j.stage ||
                          (complete ? '分析报告已生成' : j.status)}
                      </h3>
                      <small>
                        已保存 {j.count} 条分析结果，可在分析报告中查看详情。
                      </small>
                    </div>
                    <i />
                    {stats([
                      [
                        j.project ? '已分析入口' : '已分析材料',
                        j.project
                          ? (j.processed || 0) + ' / ' + entries.length
                          : j.done + ' / ' + j.total,
                      ],
                      ['业务模块', modules.length],
                      ['已提取功能', count('req')],
                      [
                        '业务场景',
                        recent.filter((x) => x.scenario || x.kind === 'point')
                          .length,
                      ],
                    ])}
                  </div>
                </section>
              )}
              {work}
            </>
          ) : tab === 1 ? (
            <AnalysisLog j={j} log={log} duration={duration} stats={stats} />
          ) : j.project ? (
            <AnalysisReport
              key={j.token}
              j={j}
              entries={entries}
              pool={pool}
              recent={recent}
              go={(v) => {
                reset();
                V(v);
                A(0);
              }}
              detail={(id) => {
                reset();
                P(id);
                N(Math.floor(pool.findIndex((x) => x.id === id) / size));
                A(0);
              }}
            />
          ) : (
            <>
              <section className="at-loghead">
                <h3>分析报告</h3>
                {stats([
                  ['本轮生成', j.count],
                  [
                    '待审批',
                    recent.filter((x) => x.review === '待审批').length,
                  ],
                  [
                    '已采纳',
                    recent.filter((x) => x.review === '已采纳').length,
                  ],
                  ['退回', recent.filter((x) => x.review === '退回').length],
                ])}
              </section>
              <section className="p0Table">
                <Table
                  heads={['模块', '条目', '来源', '状态', '操作']}
                  empty="尚无可查看的分析结果"
                >
                  {recent.map((x) => (
                    <tr key={x.id}>
                      <td>{x.module}</td>
                      <td>
                        <B link onClick={() => show(x)}>
                          {x.name}
                        </B>
                      </td>
                      <td>
                        {inputs.find((a) => [x.req, x.doc].includes(a.id))
                          ?.name || '—'}
                      </td>
                      <td>
                        <Tag>{x.review}</Tag>
                      </td>
                      <td>
                        <B link onClick={() => review(x)}>
                          查看审批
                        </B>
                      </td>
                    </tr>
                  ))}
                </Table>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
function SelectSources({ docs, source, done }) {
  const { M, nav, call, list, busy } = use();
  const [ids, P] = useState(source && source !== '*' ? [source] : []),
    [scope, S] = useState('');
  const code = list('source').filter(
    (x) => !x.archived && x.files && Object.keys(x.files).length,
  );
  const choices = source ? [...code, ...docs] : [...docs, ...code];

  return (
    <Dialog
      title={source ? '从源码分析需求' : '从文档分析需求'}
      sub={'可同时勾选文档和前后端快照，交由' + modelLabel() + '分批分析'}
      close={() => M(null)}
      foot={
        choices.length ? (
          <B
            primary
            disabled={!ids.length || busy}
            onClick={() =>
              call({ op: 'analyze', project: true, scope, ids }, done)
            }
          >
            开始分析
          </B>
        ) : (
          <B onClick={() => nav('项目文档', 'import')}>导入项目资料</B>
        )
      }
    >
      {choices.map((x) => (
        <label className="line" key={x.id}>
          <input
            type="checkbox"
            checked={ids.includes(x.id)}
            onChange={() =>
              P(
                ids.includes(x.id)
                  ? ids.filter((i) => i !== x.id)
                  : [...ids, x.id],
              )
            }
          />
          <Tag>{x.kind === 'source' ? '源码' : '文档'}</Tag>
          {x.kind === 'source'
            ? [sourceName(x), x.side, x.name].filter(Boolean).join(' · ')
            : x.name + '　v' + x.rev}
        </label>
      ))}
      <div className="an-source">
        {code.some((x) => ids.includes(x.id)) && (
          <label>
            源码分析范围
            <input
              placeholder="模块、路径或接口关键词，多个用逗号分隔"
              value={scope}
              onChange={(e) => S(e.target.value)}
            />
            <small>
              选中文档时可留空，由 AI 为大型仓库提取关键词。每份快照最多匹配 300
              个入口。
            </small>
          </label>
        )}
        <div className="line">
          <B link onClick={() => nav('项目文档', 'import')}>
            导入文档
          </B>
          <B link onClick={() => nav('源码与版本')}>
            添加源码
          </B>
        </div>
      </div>
    </Dialog>
  );
}
function DebugStep() {
  const { list, call, d, busy, nav, M } = use();
  const envs = list('env').filter((x) => x.url?.startsWith('/'));
  const scripts = list('script').filter((x) => x.steps?.length && find(envs, x.env));
  const initial = find(scripts, route().script) || scripts[0];
  const [id, S] = useState(initial?.id || ''),
    [step, N] = useState(Math.max(0, Number(route().until || 1) - 1)),
    [dataset, D] = useState(0);
  const script = find(scripts, id);
  const env = script?.env || '';
  const runs = list('run')
    .filter((x) => x.op === 'debug' && x.script === id)
    .reverse().sort(newestExecution);
  const active = busy || !!d.active;
  const debug = (i) => {
    N(i);
    call({
      op: 'debug',
      ids: [id],
      env,
      envRev: find(envs, env)?.rev,
      versions: { [id]: script.rev },
      until: i + 1,
      ...(script.datasets?.length ? { datasetIndex: dataset } : {}),
    });
  };
  return (
    <div className="p3-debug">
      <Header
        title="逐步调试"
        sub="每次从本地原型首页执行至所选步骤。调试记录单独保存。"
      >
        <B disabled={!script} onClick={() => nav('自动化用例', id)}>
          编辑用例
        </B>
      </Header>
      {!scripts.length ? (
        <div className="p3-box">
          暂无可调试的步骤。{' '}
          <B link onClick={() => nav('自动化用例')}>
            打开自动化用例
          </B>
        </div>
      ) : (
        <>
          <div className="p3-box">
            <div className="line">
              <Sel
                label="调试用例"
                value={id}
                on={(v) => {
                  S(v);
                  N(0);
                  D(0);
                }}
                options={scripts}
              />
              <Sel
                label="本地调试环境"
                empty="选择本地原型"
                value={env}
                disabled
                options={envs}
              />
              {!!script?.datasets?.length && (
                <Sel
                  label="调试数据集"
                  value={dataset}
                  options={script.datasets.map((r, i) => ({
                    id: i,
                    name: r.name,
                  }))}
                  on={(v) => D(+v)}
                />
              )}
              <B
                primary
                disabled={active || !env || !script?.steps[step]}
                onClick={() => debug(step)}
              >
                <Play />
                从头执行至所选步骤
              </B>
              <B
                disabled={active || !env || !script?.steps[step + 1]}
                onClick={() => debug(step + 1)}
              >
                调试下一步
              </B>
            </div>
            {!envs.length && <p>请先在环境配置中添加本地 HTML 原型。</p>}
            <Table heads={['选择', '步骤', '操作', '目标', '业务预期']}>
              {script?.steps.map((s, i) => (
                <tr key={i} onClick={() => N(i)} aria-selected={i === step}>
                  <td>
                    <input
                      type="radio"
                      aria-label={'调试至步骤 ' + (i + 1)}
                      checked={i === step}
                      onChange={() => N(i)}
                    />
                  </td>
                  <td>
                    {p3Num(i)}　{s.label}
                  </td>
                  <td>{p3Actions[s.action]}</td>
                  <td>{s.target}</td>
                  <td>
                    {script.expectations?.find((e) => e.id === s.expectationId)
                      ?.text || '—'}
                  </td>
                </tr>
              ))}
            </Table>
          </div>
          <div className="p3-box">
            <h3>调试记录</h3>
            {!runs.length && <p>暂无调试记录</p>}
            {runs.map((r) => (
              <div className="line" key={r.id}>
                <Tag>{r.status}</Tag>
                {date(r.updated)}　{r.note}
                <i />
                <B link onClick={() => M(<Result run={r} />)}>
                  查看详情
                </B>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function NewSpace() {
  const { M, nav, busy, call, page } = use(),
    [n, N] = useState('');
  return (
    <Dialog
      title="新建工作区"
      close={() => M(null)}
      foot={
        <B
          primary
          disabled={!n || busy}
          onClick={() =>
            call({ op: 'space', name: n }, (x) =>
              nav(
                web.some((g) => g.slice(1).some((a) => a[0] === page))
                  ? '测试概览'
                  : '项目概览',
                '',
                x.id,
                { snapshot: '' },
                true,
              ),
            )
          }
        >
          新建
        </B>
      }
    >
      <input
        placeholder="工作区名称"
        value={n}
        onChange={(e) => N(e.target.value)}
      />
    </Dialog>
  );
}
function Editor({ item, title, fields, done }) {
  const { call, M, busy } = use(),
    [x, X] = useState(item),
    [error, E] = useState('');
  const save = async () => {
    const y = await call({ op: 'save', item: x }, (v) => {
      M(null);
      done?.(v);
    });
    if (!y) E('保存失败，请检查必填项或刷新后重试');
  };
  return (
    <Dialog
      title={title}
      close={() => M(null)}
      foot={
        <>
          <em>{error}</em>
          <B onClick={() => M(null)}>取消</B>
          <B primary disabled={busy || !x.name} onClick={save}>
            保存
          </B>
        </>
      }
    >
      {fields.map(([k, l, t]) => (
        <label className="field" key={k}>
          {l}
          {Array.isArray(t) ? (
            <Sel
              empty="请选择"
              value={x[k]}
              on={(v) => X({ ...x, [k]: v })}
              options={t}
            />
          ) : (
            React.createElement(t === 'area' ? 'textarea' : 'input', {
              value: x[k] || '',
              onChange: (e) => X({ ...x, [k]: e.target.value }),
            })
          )}
        </label>
      ))}
    </Dialog>
  );
}
function requirementIndex(d, list) {
  const retained = (x) => x.review !== '丢弃';
  const formal = (x) => !x.review || x.review === '已采纳';
  const pending = (x) => x.review === '待审批';
  const reqs = list('req').filter(retained);
  const points = list('point').filter(retained);
  const stale = new Set(d.stale || []);
  const changed = (x) => stale.has(x.id);
  const covered = new Set(
    points.filter((x) => formal(x) && !changed(x)).map((x) => x.req),
  );
  // Imported projects may only have module names on their test points.
  const modules = new Map();
  const linkedModule = new Map();
  const group = (label) => {
    const name = label || '未分配模块';
    if (!modules.has(name))
      modules.set(name, { name, reqs: [], points: [], affected: 0 });
    return modules.get(name);
  };
  for (const point of points) {
    const row = group(point.module);
    row.points.push(point);
    if (changed(point)) row.affected++;
    if (point.req && point.module && !linkedModule.has(point.req))
      linkedModule.set(point.req, point.module);
  }
  for (const req of reqs) {
    const row = group(req.module || linkedModule.get(req.id));
    if (formal(req)) row.reqs.push(req);
  }
  const moduleOf = (x) => x.module || linkedModule.get(x.id) || '未分配模块';
  return { reqs, points, modules, moduleOf, changed, formal, pending, covered };
}
function Project() {
  const { d, ws, list, curr, nav, versions, busy, call } = use();
  const sources = list('doc').filter(
    (doc) => !doc.archived && doc.text?.trim(),
  );
  const blocked = route().snapshot
    ? '历史快照只读'
    : busy || d.active
      ? '请等待当前任务结束'
      : !sources.length
        ? '请先导入具有正文的文档'
        : sources.length > 100
          ? '单次最多分析 100 份文档，请在需求分析中分批选择'
          : '';
  const rebuild = async () => {
    if (
      !await confirmAction(
        '重新分析当前工作版中的 ' +
          sources.length +
          ' 份有正文的文档？会使用' + modelLabel() + '的额度。保留原件、历史版本和正式条目，新增需求进入待审批草稿。',
      )
    )
      return;
    call(
      { op: 'analyze', project: true, ids: sources.map((doc) => doc.id) },
      () => nav('业务分析'),
    );
  };
  const { reqs, points, modules, changed, formal, pending, covered } =
    requirementIndex(d, list);
  const bySize = [...modules.values()].sort(
    (a, b) => b.points.length - a.points.length,
  );
  const cards = [
    [
      '项目文档',
      list('doc').filter((x) => !x.archived).length,
      '文件与原型',
      FileText,
      () => nav('项目文档'),
    ],
    ['功能模块', modules.size, '含待审核模块', Layers, () => nav('功能需求')],
    [
      '测试点',
      points.length,
      '正式与草稿',
      ListChecks,
      () => nav('测试点', 'overview'),
    ],
    [
      '待复核测试点',
      points.filter(changed).length,
      '关联依据变更',
      History,
      () => nav('变更复核'),
    ],
  ];
  const tasks = [
    [
      '需求草稿待审核',
      reqs.filter(pending).length,
      FileText,
      () => nav('需求审批'),
    ],
    [
      '测试点草稿待审核',
      points.filter(pending).length,
      ListChecks,
      () => nav('测试点审批'),
    ],
    [
      '待确认业务问题',
      reqs.filter((x) => x.state === '待澄清').length,
      CircleHelp,
      () => nav('功能需求', '', ws, { filter: '待澄清' }),
    ],
    [
      '正式条款缺少覆盖',
      reqs.filter((x) => formal(x) && !covered.has(x.id)).length,
      Layers,
      () => nav('功能需求', '', ws, { filter: '缺少覆盖' }),
    ],
  ];
  const actions = {
    doc: '保存来源',
    source: '保存来源',
    req: '更新需求',
    point: '更新测试点',
    knowledge: '更新知识',
    impact: '完成版本分析',
  };
  const recent = d.rows
    .filter((x) => actions[x.kind] && x.updated)
    .reverse()
    .sort((a, b) => Date.parse(b.updated) - Date.parse(a.updated))
    .slice(0, 6);
  return (
    <div className="project-summary">
      <header className="project-title">
        <div>
          <h1>项目概览</h1>
          <div className="project-snapshot">
            <span>{curr.name}</span>
            <B link onClick={versions}>
              {d.snapshot?.number
                ? '当前快照 #' + d.snapshot.number
                : '当前工作版'}
            </B>
            <span>最近发布 {docStamp(d.snapshot?.created)}</span>
          </div>
        </div>
        <div className="line">
          <B
            disabled={!!blocked}
            title={blocked || '重新分析当前项目文档'}
            onClick={rebuild}
          >
            整项目重建
          </B>
          <B
            disabled={!!route().snapshot}
            onClick={() => nav('项目文档', 'import')}
          >
            <Plus />
            导入项目资料
          </B>
        </div>
      </header>
      <div className="project-tiles">
        {cards.map(([name, count, hint, Icon, go]) => (
          <B key={name} onClick={go}>
            <span>
              <Icon />
            </span>
            {name}
            <strong>{count}</strong>
            <small>{hint}</small>
          </B>
        ))}
      </div>
      <div className="project-columns">
        <section className="project-tasks">
          <header>
            <h3>待办事项</h3>
          </header>
          {tasks.map(([name, count, Icon, go]) => (
            <B key={name} onClick={go}>
              <Icon />
              {name}
              <i />
              <span>{count} 项</span>
              <ChevronRight />
            </B>
          ))}
        </section>
        <section className="project-events">
          <header>
            <h3>最近动态</h3>
          </header>
          {recent.length ? (
            <ol>
              {recent.map((x) => (
                <li key={x.id}>
                  <div title={x.name}>
                    {actions[x.kind]}“{x.name}” V{x.rev}
                  </div>
                  <time dateTime={x.updated}>{docStamp(x.updated)}</time>
                </li>
              ))}
            </ol>
          ) : (
            <p>暂无动态</p>
          )}
        </section>
      </div>
      <section className="project-modules">
        <header>
          <h3>模块覆盖情况</h3>
          <B link onClick={() => nav('功能需求')}>
            查看模块需求
            <ArrowRight />
          </B>
        </header>
        <Table
          heads={[
            '功能模块',
            '正式需求条款',
            '已覆盖条款',
            '测试点（含草稿）',
            '待复核测试点',
            '当前需求版本',
          ]}
          empty="导入项目资料后，在此查看模块覆盖情况"
        >
          {bySize.map(({ name, reqs, points, affected }) => (
            <tr key={name}>
              <td>
                <B
                  link
                  onClick={() => nav('功能需求', '', ws, { module: name })}
                >
                  {name}
                </B>
              </td>
              <td>{reqs.length}</td>
              <td>
                {reqs.filter((x) => covered.has(x.id)).length} / {reqs.length}
              </td>
              <td>
                {points.length ? (
                  <B
                    link
                    onClick={() =>
                      nav('测试点', points[0].module || 'overview')
                    }
                  >
                    {points.length}
                  </B>
                ) : (
                  0
                )}
              </td>
              <td>
                <B
                  link
                  onClick={() => nav('变更复核', '', ws, { module: name })}
                >
                  {affected}
                </B>
              </td>
              <td>
                {[...new Set(reqs.map((x) => 'v' + x.rev))].join('、') || '—'}
              </td>
            </tr>
          ))}
        </Table>
      </section>
    </div>
  );
}

function Settings() {
  const { curr, ws, d, M, nav } = use();
  return (
    <>
      <Header title="项目设置与数据" sub={curr.name}>
        <B onClick={() => M(<NewSpace />)}>新建工作区</B>
      </Header>
      <section>
        <h3>工作区数据</h3>
        <p>{ws}</p>
        <B
          onClick={() =>
            saveFile(curr.name + '.json', JSON.stringify(d.rows, null, 2))
          }
        >
          导出项目资料
        </B>
      </section>
    </>
  );
}
const docFile = (file) => apiRoot + '/dsh-file/' + file;
const docImages = ['png', 'jpg', 'jpeg'];
function FileVersion({ doc }) {
  const { busy, call, M } = use();
  const [file, choose] = useState(),
    [note, set] = useState(''),
    [reading, load] = useState(false),
    [error, warn] = useState('');
  const submit = async () => {
    if (!file || busy || reading) return;
    if (file.size > 20971520 || !file.size) {
      warn('请上传非空文件，单个文件不超过 20 MB。');
      return;
    }
    load(true);
    try {
      const content = await readDoc(file);
      if (content == null) {
        warn('无法读取文件');
        return;
      }
      await call(
        {
          op: 'import',
          id: doc.id,
          rev: doc.rev,
          name: file.name,
          note: note.trim(),
          content,
        },
        () => M(null),
      );
    } finally {
      load(false);
    }
  };
  return (
    <Dialog
      title="上传新版本"
      sub={doc.name + '  /  V' + doc.rev}
      close={() => M(null)}
      foot={
        <>
          <B onClick={() => M(null)}>取消</B>
          <B primary disabled={busy || reading || !file} onClick={submit}>
            上传
          </B>
        </>
      }
    >
      <label className="field">
        选择文件
        <input
          type="file"
          accept=".md,.txt,.sql,.pdf,.docx,.png,.jpg,.jpeg"
          onChange={(e) => {
            warn('');
            choose(e.target.files[0]);
          }}
        />
      </label>
      <label className="field">
        版本说明
        <textarea
          value={note}
          onChange={(e) => set(e.target.value)}
          placeholder="说明本次更新内容"
        />
      </label>
      {error && <em>{error}</em>}
      <p>上传后保留旧版正文和原件，已关联的需求需复核来源。</p>
    </Dialog>
  );
}
function readDoc(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reader.onabort = () => resolve(null);
    reader.readAsDataURL(file);
  });
}
function PDFOriginal({ doc }) {
  const [failed, fail] = useState(false);
  const src = docFile(doc.file);
  if (!doc.pages || doc.pages > 500 || failed)
    return <iframe title="PDF 原件" src={src + '#toolbar=0&view=FitH'} />;
  return (
    <div className="doc-pages">
      {Array.from({ length: doc.pages }, (_, i) => (
        <img
          key={i}
          loading={i ? 'lazy' : 'eager'}
          src={src + '/page-' + (i + 1) + '.png'}
          alt={'第 ' + (i + 1) + ' 页'}
          onError={() => fail(true)}
        />
      ))}
    </div>
  );
}
function DocumentBody({ doc }) {
  const format = doc.format?.toLowerCase();
  if (doc.file && format === 'pdf') return <PDFOriginal doc={doc} />;
  if (doc.file && docImages.includes(format))
    return <img alt={doc.name} src={docFile(doc.file)} />;
  const pieces = (doc.text || '暂无解析正文').split(
    /!\[[^\]]*\]\(plugin-media:\/\/([a-f0-9]{64})\)/g,
  );
  return (
    <div className="doc-page">
      {pieces.map((text, i) => {
        if (i % 2 === 0) return text ? <RichText key={i} text={text} /> : null;
        const image = doc.media?.find((x) => x.sha256 === text);
        return image ? (
          <img
            key={i}
            alt={image.name}
            src={docFile(image.file)}
            loading="lazy"
          />
        ) : (
          <p key={i}>附图未提取，请重新解析原件。</p>
        );
      })}
    </div>
  );
}
function TextSource({ doc, line }) {
  const area = useRef();
  const target = useRef();
  const text = doc.text || '';
  const [page, navigate] = useState(0);
  // Only create DOM nodes for a window of source lines in very large documents.
  const lines = React.useMemo(() => text.split(/\r?\n/), [text]),
    chunk = 500;
  const maxPage = Math.floor((lines.length - 1) / chunk);
  const initial =
    line && line <= lines.length ? Math.floor((line - 1) / chunk) : 0;
  useEffect(() => navigate(initial), [initial]);
  useEffect(() => {
    const panel = area.current,
      row = target.current;
    if (row) row.scrollIntoView({ block: 'center' });
    else panel.scrollTop = 0;
  }, [page, line]);
  return (
    <>
      {line > lines.length && <p>原文中没有第 {line} 行，请核对来源版本。</p>}
      {maxPage > 0 && (
        <div className="line">
          <B disabled={!page} onClick={() => navigate(page - 1)}>
            上一段
          </B>
          {page + 1} / {maxPage + 1}
          <B disabled={page >= maxPage} onClick={() => navigate(page + 1)}>
            下一段
          </B>
          {line > 0 && line <= lines.length && (
            <B link onClick={() => navigate(initial)}>
              定位第 {line} 行
            </B>
          )}
        </div>
      )}
      <pre className="doc-source" ref={area}>
        {text
          ? lines.slice(page * chunk, (page + 1) * chunk).map((v, i) => {
              const n = page * chunk + i + 1;
              return (
                <span
                  key={n}
                  ref={n === line ? target : null}
                  data-line={n}
                  aria-current={n === line ? 'location' : undefined}
                >
                  {v || ' '}
                </span>
              );
            })
          : '暂无解析正文'}
      </pre>
    </>
  );
}
function DocMedia({ doc }) {
  const { M } = use();
  return (
    <div className="doc-figures">
      {(doc.media || []).map((img, i) => {
        const title =
          (img.page ? '第 ' + img.page + ' 页 · ' : '') + '附图 ' + (i + 1);
        return (
          <B
            key={img.file}
            onClick={() =>
              M(
                <Dialog
                  title={title}
                  close={() => M(null)}
                  wide
                  foot={
                    <a href={docFile(img.file)} download={img.name}>
                      下载附图
                    </a>
                  }
                >
                  <img
                    className="doc-light"
                    alt={title}
                    src={docFile(img.file)}
                  />
                </Dialog>,
              )
            }
          >
            <img loading="lazy" src={docFile(img.file)} alt={title} />
            <span>{title}</span>
          </B>
        );
      })}
    </div>
  );
}
function DocumentRead({ current, form }) {
  const { nav, ws, refresh, call, history, M, busy, archive } = use();
  const { snapshot, revision, line } = route();
  const lineNo = Number(line) || 0;
  const [tab, A] = useState(lineNo ? 1 : 0),
    [previous, V] = useState();
  const frozen = !!(snapshot || revision);
  useEffect(() => {
    let active = true;
    if (revision)
      history(current)
        .then((rows) => {
          if (active)
            V(
              rows.find(
                (x) =>
                  x.kind === 'doc' && !x.deleted && String(x.rev) === revision,
              ) || null,
            );
        })
        .catch(() => {
          if (active) V(null);
        });
    return () => {
      active = false;
    };
  }, [revision, current.id]);
  const item = revision ? previous : current;
  const src = docFile(item?.file);
  const pdf = item?.file && item.format?.toLowerCase() === 'pdf';
  const back = () => nav('项目文档');
  if (!item)
    return (
      <section>
        <B onClick={back}>返回列表</B>
        <p>
          {item === null
            ? '该历史版本不存在或不在当前快照中。'
            : '正在读取历史版本…'}
        </p>
      </section>
    );
  const media = item.media || [];
  async function split() {
    await call({ op: 'analyze', project: true, ids: [item.id] }, () =>
      nav('业务分析'),
    );
  }
  return (
    <>
      <div className="detailPath">
        项目文档　/　{revision ? '历史版本 · 只读' : '详情'}
      </div>
      <Header
        title={item.name}
        sub={
          <>
            <code>{code(item)}</code>　<Tag>{item.status}</Tag>　
            {item.module || '项目级'}　 修订 v{item.rev}
          </>
        }
      >
        <B onClick={back}>返回列表</B>
        {revision ? (
          current.deleted ? (
            <Tag>原文档已移除</Tag>
          ) : (
            <B onClick={() => nav('项目文档', current.id)}>查看当前版本</B>
          )
        ) : (
          <>
            <B onClick={() => nav('知识库', item.id)}>在知识库中查看</B>
            <B
              disabled={frozen || !item.text?.trim() || busy || item.archived}
              onClick={split}
            >
              从本文档整理需求
            </B>
            <B onClick={() => refresh()}>
              <RefreshCw />
              刷新
            </B>
          </>
        )}
        <B
          onClick={async () => {
            const versions = await history(current);
            M(
              <Dialog title="修订记录" close={() => M(null)}>
                {versions.map((v) => (
                  <details key={v.rev}>
                    <summary>
                      v{v.rev}　{date(v.updated)}　{v.note}
                    </summary>
                    <B
                      link
                      onClick={() =>
                        nav('项目文档', item.id, ws, { revision: v.rev })
                      }
                    >
                      查看该版本
                    </B>
                    <pre>{v.text}</pre>
                  </details>
                ))}
              </Dialog>,
            );
          }}
        >
          修订记录
        </B>
        {!frozen && (
          <>
            <B onClick={() => archive(item, back)}>删除</B>
            <B disabled={item.archived} onClick={() => form(item)}>
              编辑
            </B>
            <B
              primary
              disabled={item.archived || busy}
              onClick={() => M(<FileVersion doc={item} />)}
            >
              上传新版本
            </B>
          </>
        )}
      </Header>
      <section className="preview doc-p1">
        <header>
          <h3>文档预览</h3>
          {!item.file ? (
            <B
              link
              onClick={() => saveFile(item.name + '.md', item.text || '')}
            >
              下载正文
            </B>
          ) : (
            <a href={src} download={item.name}>
              下载原件
            </a>
          )}
        </header>
        <Tabs
          names={[
            '原件预览',
            '解析正文',
            ...(media.length ? ['附图（' + media.length + '）'] : []),
          ]}
          v={tab}
          on={A}
        />
        <header className="original">
          <div>
            <b>{item.name}</b>
            <small>
              {item.format?.toUpperCase() || '文本'}
              {' · '}
              {item.text?.trim().length || 0} 字　{media.length} 张附图
            </small>
          </div>
          <div className="line">
            {pdf && (
              <B onClick={() => window.open(src, '_blank', 'noopener')}>
                PDF 阅读器
              </B>
            )}
            {!frozen && (
              <B
                disabled={
                  item.archived ||
                  !item.text?.trim() ||
                  item.status === '已校对原文'
                }
                onClick={() =>
                  call({ op: 'save', item: { ...item, status: '已校对原文' } })
                }
              >
                确认校对
              </B>
            )}
          </div>
        </header>
        {(item.mediaWarnings || []).map((message, i) => (
          <p key={i}>{message}</p>
        ))}
        {tab === 1 ? (
          <TextSource doc={item} line={lineNo} />
        ) : tab === 2 && media.length ? (
          <DocMedia doc={item} />
        ) : (
          <DocumentBody doc={item} />
        )}
      </section>
    </>
  );
}
function Docs() {
  const { list, nav, edit, item } = use();
  const form = (x) =>
    edit(
      x,
      x.id ? '编辑文档' : '新建文档',
      [
        ['name', '文档标题'],
        ['module', '所属模块'],
        ['note', '版本说明'],
        ['text', '正文', 'area'],
      ],
      () => {
        if (route().key === 'import') nav('项目文档');
      },
    );
  const { line, revision, key, snapshot } = route();
  const current =
    item?.kind === 'doc'
      ? item
      : !item && key && revision && !snapshot
        ? { id: key, deleted: true }
        : null;
  return current ? (
    <DocumentRead
      key={[current.id, line, revision, snapshot].join('/')}
      current={current}
      form={form}
    />
  ) : (
    <DocumentLibrary docs={list('doc')} form={form} />
  );
}
const docStamp = (value) =>
  value ? new Date(value).toLocaleString('sv-SE').replaceAll('-', '/') : '—';
function DocumentLibrary({ docs, form }) {
  const { nav, call, M, refresh, history, busy, tell, ws } = use();
  const frozen = !!route().snapshot;
  const images = useRef(),
    files = useRef();
  const [q, Q] = useState(''),
    [format, F] = useState(''),
    [versions, V] = useState('');
  const [archived, setArchived] = useState(false);
  const [size, resize] = useState(10),
    [page, goto] = useState(0);
  const [jump, setJump] = useState(''),
    [selected, choose] = useState([]);
  const [menu, openMenu] = useState(null);
  const closeImport = () => nav('项目文档');
  useChatScope({ ids: selected });
  const isImport = route().key === 'import';
  const ext = (x) => (x.format || '文本').toUpperCase();
  const image = (x) => ['JPG', 'PNG', 'JPEG'].includes(ext(x));
  const source = (x) => apiRoot + '/dsh-file/' + x.file;
  const active = docs.filter((x) => !x.archived).length;
  const filtered = docs
    .filter(
      (x) =>
        Boolean(x.archived) === archived &&
        (!format || format === ext(x)) &&
        (!versions || (versions === '单版本' ? x.rev === 1 : x.rev > 1)) &&
        [x.name, x.text, x.id]
          .join(' ')
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .reverse()
    .sort((a, b) => Date.parse(b.updated) - Date.parse(a.updated));
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  useEffect(() => {
    goto(0);
    choose([]);
    setJump('');
  }, [q, format, versions, archived, size]);
  useEffect(() => {
    if (page >= pages) goto(pages - 1);
  }, [page, pages]);
  useEffect(() => {
    if (!menu) return;
    function dismiss(e) {
      if (e.type === 'keydown' && e.key !== 'Escape') return;
      if (e.type === 'pointerdown' && e.target.closest('.doc-menu,.doc-more'))
        return;
      openMenu(null);
    }
    window.addEventListener('pointerdown', dismiss);
    window.addEventListener('keydown', dismiss);
    window.addEventListener('scroll', dismiss, true);
    return () => {
      window.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('keydown', dismiss);
      window.removeEventListener('scroll', dismiss, true);
    };
  }, [menu]);
  const editable = (x) => !frozen && !x.archived && x.file && !image(x);
  const checked = filtered.filter(
    (x) => selected.includes(x.id) && editable(x),
  );
  const parse = async (rows) => {
    if (!rows.length || busy) return;
    const result = await call({
      op: 'reparse',
      refs: Object.fromEntries(rows.map((x) => [x.id, x.rev])),
    });
    if (result) {
      choose([]);
      tell('已解析 ' + result.count + ' 份资料');
    }
  };
  async function upload(e) {
    const batch = Array.from(e.target.files);
    e.target.value = '';
    let added = 0;
    for (const f of batch) {
      if (f.size > 20971520) return tell(f.name + ' 超过 20 MB');
      const content = await readDoc(f);
      if (content == null) return tell('无法读取文件 ' + f.name);
      const result = await call({ op: 'import', name: f.name, content });
      if (!result) return;
      added += result.count ?? 1;
    }
    if (!added) return;
    if (isImport) closeImport();
    setArchived(false);
    Q('');
    F('');
    V('');
    goto(0);
    tell('已导入 ' + added + ' 份项目资料');
  }
  const preview = (x) =>
    M(
      <Dialog wide title={x.name} close={() => M(null)}>
        <div className="doc-original" aria-label={x.name}>
          <DocumentBody doc={x} />
          <div className="doc-actions">
            {x.file && (
              <a href={source(x)} download={x.name}>
                下载原件
              </a>
            )}
            <B onClick={() => nav('项目文档', x.id)}>查看详情</B>
          </div>
        </div>
      </Dialog>,
    );
  const revisions = async (x) => {
    const records = await history(x);
    M(
      <Dialog title="查看版本" sub={x.name} close={() => M(null)}>
        {records.map((v) => (
          <details key={v.rev}>
            <summary>
              V{v.rev}　{date(v.updated)}　{v.note}
            </summary>
            {v.file && (
              <a href={source(v)} download={v.name}>
                下载原件
              </a>
            )}
            <B
              link
              onClick={() => nav('项目文档', x.id, ws, { revision: v.rev })}
            >
              查看该版本
            </B>
            <pre>{v.text}</pre>
          </details>
        ))}
      </Dialog>,
    );
  };
  const uploadButtons = (
    <div className="line">
      <B disabled={busy || frozen} onClick={() => images.current.click()}>
        上传原型图组
      </B>
      <B disabled={busy || frozen} onClick={() => files.current.click()}>
        <Plus />
        上传文档
      </B>
    </div>
  );
  return (
    <div className="project-library">
      <header className="project-title">
        <h1>项目文档</h1>
        {uploadButtons}
      </header>
      <input
        hidden
        ref={files}
        type="file"
        multiple
        accept=".md,.docx,.pdf,.sql,.txt,.zip"
        onChange={upload}
      />
      <input
        hidden
        ref={images}
        type="file"
        multiple
        accept=".png,.jpg,.jpeg,.zip"
        onChange={upload}
      />
      {isImport && !frozen && (
        <Dialog
          title="导入项目资料"
          close={closeImport}
          foot={<B onClick={closeImport}>取消</B>}
        >
          <p>
            支持 Word（DOCX）、PDF、Markdown、TXT、SQL、PNG、JPG 和
            ZIP。单个文件不超过 20 MB。
          </p>
          {uploadButtons}
          <B
            link
            onClick={() => form({ kind: 'doc', status: '草稿', format: 'md' })}
          >
            新建文档
          </B>
        </Dialog>
      )}
      <section className="doc-library">
        <header>
          <B aria-selected={!archived} onClick={() => setArchived(false)}>
            当前文档 <span>{active}</span>
          </B>
          <B aria-selected={archived} onClick={() => setArchived(true)}>
            已归档
          </B>
        </header>
        <div className="bar">
          <Query v={q} on={Q} placeholder="搜索文档名称或文件名" />
          <Sel
            empty="全部格式"
            options={[...new Set(docs.map(ext))]}
            value={format}
            on={F}
          />
          <Sel
            empty="全部版本数量"
            options={['单版本', '多版本']}
            value={versions}
            on={V}
          />
          <i />
          {!archived && (
            <B
              disabled={busy || !checked.length}
              onClick={() => parse(checked)}
            >
              解析所选资料（{checked.length}）
            </B>
          )}
          <B link aria-label="刷新" onClick={() => refresh()}>
            <RefreshCw />
          </B>
        </div>
        <Table
          heads={[
            '选择',
            '文档名称',
            '当前版本',
            '版本说明',
            '解析状态',
            '版本上传时间',
            '操作',
          ]}
        >
          {filtered.slice(page * size, (page + 1) * size).map((x) => (
            <tr key={x.id}>
              <td>
                <input
                  aria-label={'选择' + x.name}
                  type="checkbox"
                  checked={checked.includes(x)}
                  title={
                    editable(x)
                      ? '选择解析'
                      : '仅可重新解析包含原件的当前文本类文档'
                  }
                  disabled={!editable(x)}
                  onChange={(e) =>
                    choose(
                      e.target.checked
                        ? [...selected, x.id]
                        : selected.filter((i) => i !== x.id),
                    )
                  }
                />
              </td>
              <td>
                <div className="doc-name">
                  <span>
                    <FileText />
                  </span>
                  <div>
                    <B link onClick={() => preview(x)}>
                      {x.name}
                    </B>
                    <small>
                      {image(x) ? '原型图' : '项目文档'}{' '}
                      <span className="doc-separator" aria-hidden="true" />{' '}
                      {ext(x)}
                      {x.media?.length ? '　' + x.media.length + ' 张附图' : ''}
                    </small>
                  </div>
                </div>
              </td>
              <td>
                <B link onClick={() => revisions(x)}>
                  <History />V{x.rev}
                </B>
                <small>共 {x.rev} 版</small>
              </td>
              <td>{x.note || '—'}</td>
              <td>
                <Tag>{image(x) ? '原型图' : x.text ? '已解析' : '未解析'}</Tag>
              </td>
              <td>{docStamp(x.updated)}</td>
              <td>
                <B link onClick={() => revisions(x)}>
                  查看版本
                </B>
                {!archived && (
                  <B
                    link
                    disabled={busy || !editable(x)}
                    onClick={() => parse([x])}
                  >
                    解析
                  </B>
                )}
                <B
                  className="link doc-more"
                  aria-expanded={menu?.item.id === x.id}
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    openMenu(
                      menu?.item.id === x.id
                        ? null
                        : {
                            item: x,
                            top:
                              r.bottom + 212 > innerHeight
                                ? Math.max(8, r.top - 205)
                                : r.bottom + 6,
                            right: innerWidth - r.right,
                          },
                    );
                  }}
                >
                  更多
                  <ChevronDown />
                </B>
              </td>
            </tr>
          ))}
        </Table>
        {menu && (
          <div
            className="doc-menu"
            style={{ top: menu.top, right: menu.right }}
            onClick={() => openMenu(null)}
          >
            <B onClick={() => nav('项目文档', menu.item.id)}>查看详情</B>
            <B onClick={() => preview(menu.item)}>预览</B>
            {!archived && !frozen && (
              <>
                <B onClick={() => form(menu.item)}>编辑</B>
                <B
                  disabled={busy}
                  onClick={() => M(<FileVersion doc={menu.item} />)}
                >
                  上传新版本
                </B>
              </>
            )}
            {!archived && !frozen && (
              <B
                onClick={() =>
                  form({ kind: 'doc', status: '草稿', format: 'md' })
                }
              >
                新建文档
              </B>
            )}
            <B
              disabled={frozen}
              onClick={() =>
                call({
                  op: 'save',
                  item: { ...menu.item, archived: !archived },
                })
              }
            >
              {archived ? '恢复' : '归档'}
            </B>
          </div>
        )}
        <footer>
          共 {filtered.length} 条<i />
          <Sel
            label="每页条数"
            options={[10, 20, 50].map((n) => ({ id: n, name: n + ' 条/页' }))}
            value={size}
            on={(n) => resize(+n)}
          />
          <B disabled={!page} onClick={() => goto(page - 1)}>
            上一页
          </B>
          {page + 1} / {pages}
          <B disabled={page + 1 >= pages} onClick={() => goto(page + 1)}>
            下一页
          </B>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (+jump >= 1 && +jump <= pages) {
                goto(+jump - 1);
                setJump('');
              }
            }}
          >
            <input
              aria-label="页码"
              inputMode="numeric"
              value={jump}
              placeholder="页码"
              onChange={(e) => setJump(e.target.value.replace(/\D/g, ''))}
            />
            <button disabled={!+jump || +jump > pages}>跳转</button>
          </form>
        </footer>
      </section>
    </div>
  );
}
function ArticleContent({ text }) {
  const area = useRef();
  const [headings, setHeadings] = useState([]);
  useEffect(
    () => setHeadings([...area.current.querySelectorAll('h1,h2,h3,h4')]),
    [text],
  );
  return (
    <div ref={area}>
      {headings.length > 0 && (
        <details>
          <summary>本文目录</summary>
          {headings.map((h, i) => (
            <p key={i}>
              <B link onClick={() => h.scrollIntoView({ block: 'start' })}>
                {h.textContent}
              </B>
            </p>
          ))}
        </details>
      )}
      <RichText text={text} />
    </div>
  );
}
const projectFolders = [
  '项目资料',
  '功能模块',
  '角色与规则',
  '入口与接口',
  '业务决策',
  '经验沉淀',
];
const experienceFolders = ['测试实践', '接口测试经验', '问题处理', '约束说明'];
const knowledgeMapTypes = {
  module: ({ data }) => {
    const { nav, ws } = use();
    return (
      <div
        className={
          'km-node' +
          (data.draft ? ' drafted' : '') +
          (data.focus ? ' current' : '')
        }
      >
        <KMHandle type="target" position={KMPosition.Left} />
        <KBIcon side={data.side} />
        <div>
          <b title={data.name}>{data.name}</b>
          <small>
            {data.draft ? '草稿' : '正式'}　{data.side} / {data.platform}
          </small>
        </div>
        <KMHandle type="source" position={KMPosition.Right} />
        {data.focus && (
          <B
            link
            onClick={(e) => {
              e.stopPropagation();
              nav('功能需求', '', ws, { module: data.name });
            }}
          >
            查看模块需求 ↗
          </B>
        )}
      </div>
    );
  },
  caption: ({ data }) => <div className="km-caption">{data.name}</div>,
};
function KBIcon({ side }) {
  const admin = side === '管理后台';
  return (
    <span className={'km-icon' + (admin ? ' admin' : '')}>
      {admin ? <ShieldCheck /> : side === '用户前台' ? <KBUser /> : <Layers />}
    </span>
  );
}
function RelationForm({ initial, modules }) {
  const { M, call, busy, list } = use();
  const [x, set] = useState(initial);
  const patch = (v) => set((a) => ({ ...a, ...v }));
  const sources = [...list('doc'), ...list('source')];
  const valid =
    x.from && x.to && x.from !== x.to && x.name?.trim() && x.basis?.trim();
  return (
    <Dialog
      title={initial.id ? '编辑关系' : '新建关系'}
      close={() => M(null)}
      foot={
        <>
          <B onClick={() => M(null)}>取消</B>
          <B
            primary
            disabled={busy || !valid}
            onClick={() =>
              call(
                {
                  op: 'save',
                  item: {
                    ...x,
                    kind: 'relation',
                    review: '待审批',
                    text: x.basis.trim(),
                    name: x.name.trim(),
                  },
                },
                () => M(null),
              )
            }
          >
            提交审核
          </B>
        </>
      }
    >
      <div className="pair">
        {['from', 'to'].map((k, i) => (
          <label className="field" key={k}>
            {i ? '下游模块' : '上游模块'}
            <Sel
              label={i ? '下游模块' : '上游模块'}
              empty="请选择"
              value={x[k]}
              options={modules.map((a) => a.name)}
              on={(v) => patch({ [k]: v })}
            />
          </label>
        ))}
      </div>
      {x.from && x.from === x.to && <em>请选择不同的上下游模块。</em>}
      <label className="field">
        关系名称
        <input
          value={x.name || ''}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </label>
      <label className="field">
        资料来源
        <Sel
          empty="手动提供依据"
          options={sources}
          value={x.doc || x.source}
          on={(v) => {
            const source = find(sources, v);
            patch({
              doc: source?.kind === 'doc' ? v : '',
              source: source?.kind === 'source' ? v : '',
              docRev: source?.kind === 'doc' ? source.rev : undefined,
              sourceRev: source?.kind === 'source' ? source.rev : undefined,
            });
          }}
        />
      </label>
      <label className="field">
        关联依据
        <textarea
          value={x.basis || ''}
          onChange={(e) => patch({ basis: e.target.value })}
          placeholder="填写文档章节、业务规则或源码位置"
        />
      </label>
    </Dialog>
  );
}
function RelationReview({ ids, modules }) {
  const { M, busy, call, list, nav, d } = use();
  const [state, S] = useState(ids ? '' : '待审批');
  const edges = list('relation').filter(
    (x) =>
      (!ids || ids.includes(x.id)) &&
      (!state ||
        x.review === state ||
        (state === '待审批' && d.stale.includes(x.id))),
  );
  const frozen = !!route().snapshot;
  const apply = async (x, action) => {
    if (action === '丢弃' && !await confirmAction('丢弃这条关系？')) return;
    call({ op: 'review', action, refs: { [x.id]: x.rev } });
  };
  return (
    <Dialog wide title={ids ? '关系详情' : '关系审核'} close={() => M(null)}>
      <Sel
        empty="全部关系"
        label="审核状态"
        value={state}
        options={['待审批', '已采纳', '退回']}
        on={S}
      />
      {!edges.length && <p>暂无符合条件的关系</p>}
      {edges.map((x) => {
        const source = find(d.rows, x.doc || x.source);
        return (
          <div className="kb-review" key={x.id}>
            <div className="line">
              <b>
                {x.from} → {x.to}
              </b>
              <i />
              <Tag>{x.review}</Tag>
            </div>
            <h3>{x.name}</h3>
            <p>{x.basis || x.text}</p>
            {source && (
              <B
                link
                onClick={() =>
                  nav(x.doc ? '项目文档' : '源码与版本', source.id)
                }
              >
                {source.name}　v{x.docRev || x.sourceRev || source.rev}
              </B>
            )}
            <div className="line">
              <i />
              <B
                disabled={busy || frozen}
                onClick={() =>
                  M(
                    <RelationForm
                      initial={{ ...x, basis: x.basis || x.text }}
                      modules={modules}
                    />,
                  )
                }
              >
                编辑
              </B>
              {d.stale.includes(x.id) && (
                <B disabled={busy || frozen} onClick={() => apply(x, '已复核')}>
                  已复核
                </B>
              )}
              {x.review !== '已采纳' && (
                <>
                  <B disabled={busy || frozen} onClick={() => apply(x, '丢弃')}>
                    丢弃
                  </B>
                  {x.review === '待审批' && (
                    <B
                      disabled={busy || frozen}
                      onClick={() => apply(x, '退回')}
                    >
                      退回
                    </B>
                  )}
                  <B
                    primary
                    disabled={
                      busy ||
                      frozen ||
                      d.stale.includes(x.id) ||
                      !String(x.basis || x.text || '').trim()
                    }
                    onClick={() => apply(x, '已采纳')}
                  >
                    采纳
                  </B>
                </>
              )}
            </div>
          </div>
        );
      })}
    </Dialog>
  );
}
function KnowledgeGraph({ modules, relations, focus, setFocus, choose }) {
  const { d, nav, M, ws } = use();
  const [q, Q] = useState(''),
    [side, F] = useState(''),
    [state, S] = useState(''),
    [draft, D] = useState(true),
    [full, Z] = useState(false),
    [zoom, A] = useState(100),
    [mini, H] = useState(true),
    [menu, U] = useState(false);
  const api = useRef(null),
    box = useRef(null);
  const active = modules.find((x) => x.name === focus);
  const matches = (x) =>
    !q ||
    [x.name, ...x.reqs.map((r) => r.name), ...x.points.map((r) => r.name)]
      .join(' ')
      .toLowerCase()
      .includes(q.toLowerCase());
  const allowed = modules.filter(
    (x) =>
      x.name === focus ||
      ((!side || x.side === side || x.platform === side) &&
        matches(x) &&
        (draft || !x.draft)),
  );
  const visibleNames = new Set(allowed.map((x) => x.name));
  const edges = relations.filter(
    (x) =>
      visibleNames.has(x.from) &&
      visibleNames.has(x.to) &&
      (!active || x.from === focus || x.to === focus) &&
      x.review !== '退回' &&
      (draft || (!x.stale && x.review === '已采纳')) &&
      (!state || state === (x.stale ? '待审批' : x.review)),
  );
  const linked = new Set(edges.flatMap((x) => [x.from, x.to]));
  const display = allowed.filter((x) =>
    active
      ? x.name === focus || linked.has(x.name)
      : !state || linked.has(x.name),
  );
  const key = JSON.stringify([
    focus,
    display.map((x) => [x.name, x.draft, x.side, x.platform]),
    edges.map((x) => [x.id, x.rev]),
  ]);
  const graph = React.useMemo(
    () =>
      buildKnowledgeFlow(
        display.map(({ name, side, platform, draft }) => ({
          name,
          side,
          platform,
          draft,
        })),
        edges,
        active?.name,
      ),
    [key],
  );
  const padding = active
    ? { top: '10%', bottom: '16%', left: '7.65%', right: '7.65%' }
    : 0.09;
  const fit = () =>
    api.current?.fitView({ padding, maxZoom: 1.12, duration: 180 });
  useEffect(() => {
    const obs = new ResizeObserver(() => fit());
    if (box.current) obs.observe(box.current);
    const e = (event) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
        Z(false);
        U(false);
      }
    };
    window.addEventListener('keydown', e);
    return () => {
      obs.disconnect();
      window.removeEventListener('keydown', e);
    };
  }, [active?.name]);
  const revisit = (name) => {
    Q('');
    F('');
    S('');
    setFocus(name);
  };
  const names = [
    ...new Set(modules.flatMap((x) => [x.side, x.platform]).filter(Boolean)),
  ];
  const details = (ids) => M(<RelationReview ids={ids} modules={modules} />);
  const goReq = () => nav('功能需求', '', ws, { module: focus });
  return (
    <div className={'km-graph' + (full ? ' fullscreen' : '')}>
      <div className="km-bar">
        <Sel
          label="查看范围"
          options={['全局模块', '聚焦模块']}
          value={active ? '聚焦模块' : '全局模块'}
          on={(v) =>
            v === '全局模块' ? revisit('') : revisit(display[0]?.name || '')
          }
        />
        <Query v={q} on={Q} placeholder="搜索模块或功能" />
        <Sel empty="全部业务端" options={names} value={side} on={F} />
        <Sel
          empty="全部关系"
          options={[
            { id: '已采纳', name: '已发布' },
            { id: '待审批', name: '待审核' },
          ]}
          value={state}
          on={(v) => {
            S(v);
            if (v === '待审批') D(true);
          }}
        />
        <label>
          <input
            type="checkbox"
            checked={draft}
            onChange={(e) => {
              D(e.target.checked);
              if (!e.target.checked && state === '待审批') S('');
            }}
          />
          包含草稿
        </label>
        <i />
        {active ? (
          <B link onClick={() => revisit('')}>
            <ArrowLeft />
            返回全局
          </B>
        ) : (
          <span>
            {display.length} 个模块　 {edges.length} 条关系　{' '}
            {display.length - linked.size} 个独立模块
          </span>
        )}
        <div className="km-extra">
          <B title="图谱选项" onClick={() => U(!menu)}>
            ···
          </B>
          {menu && (
            <div className="km-menu">
              <B
                onClick={() => {
                  H(!mini);
                  U(false);
                }}
              >
                {mini ? '隐藏' : '显示'}缩略图
              </B>
              <B
                onClick={() => {
                  U(false);
                  details(undefined);
                }}
              >
                关系审核
              </B>
              <B
                onClick={() => {
                  U(false);
                  D(true);
                  revisit('');
                }}
              >
                重置筛选
              </B>
            </div>
          )}
        </div>
      </div>
      <div className="km-body">
        <div className="km-screen">
          <div className="km-canvas" ref={box}>
            {graph.nodes.length ? (
              <KMCanvas
                key={key}
                nodes={graph.nodes}
                edges={graph.edges}
                nodeTypes={knowledgeMapTypes}
                onInit={(flow) => {
                  api.current = flow;
                  A(Math.round(flow.getZoom() * 100));
                }}
                onMove={(_, v) => A(Math.round(v.zoom * 100))}
                onNodeClick={(_, n) => {
                  if (n.type === 'module') revisit(n.data.name);
                }}
                onEdgeClick={(_, e) => details(e.data.items.map((x) => x.id))}
                fitView
                fitViewOptions={{ padding, maxZoom: 1.12 }}
                minZoom={0.06}
                maxZoom={2.4}
                nodesConnectable={false}
                nodesDraggable={false}
                deleteKeyCode={null}
              >
                <KMBackground gap={18} size={1.1} color="#dbe2ee" />
                {mini && (
                  <KMMiniMap
                    pannable
                    zoomable
                    nodeColor={(n) => (n.data.focus ? '#1546c4' : '#b0bee0')}
                    maskColor="rgba(228,235,251,0.36)"
                    style={{ width: 136, height: 88 }}
                  />
                )}
              </KMCanvas>
            ) : (
              <p>
                {modules.length
                  ? '没有符合筛选条件的模块'
                  : '导入项目资料并分析需求后，可在这里查看业务模块。'}
              </p>
            )}
          </div>
          <div className="km-foot">
            <KBIcon side="用户前台" />
            用户前台
            <KBIcon side="管理后台" />
            管理后台<span>已发布</span>
            <span>待审核</span>
            <i />
            <div>
              <B link title="缩小" onClick={() => api.current?.zoomOut()}>
                −
              </B>
              <B link title="原始大小" onClick={() => api.current?.zoomTo(1)}>
                {zoom}%
              </B>
              <B link title="放大" onClick={() => api.current?.zoomIn()}>
                ＋
              </B>
              <B link onClick={fit}>
                <Target />
                适应画布
              </B>
              <B link onClick={() => Z(!full)}>
                {full ? <Minimize /> : <Maximize />}
                {full ? '退出全屏' : '全屏'}
              </B>
            </div>
          </div>
        </div>
        {active && (
          <div className="km-detail">
            <div className="line">
              <b>模块详情</b>
              <i />
              <B link title="关闭详情" onClick={() => revisit('')}>
                <X />
              </B>
            </div>
            <h2>
              {active.name}
              <i />
              <Tag>{active.draft ? '待审核' : '已发布'}</Tag>
            </h2>
            <small>
              {active.side} / {active.platform}
            </small>
            <strong>说明</strong>
            <p>{active.text || '尚未补充模块说明。'}</p>
            {active.reqs.map((x) => (
              <B link key={x.id} onClick={goReq}>
                {x.name} ↗
              </B>
            ))}
            <B link onClick={() => choose(active)}>
              在知识目录中查看 ↗
            </B>
            <details>
              <summary>测试点　{active.points.length}</summary>
              {active.points.map((x) => (
                <p key={x.id}>{x.name}</p>
              ))}
              <B link onClick={() => nav('测试点', active.name)}>
                查看模块测试点 ↗
              </B>
            </details>
            {edges.length > 0 && (
              <details>
                <summary>关联依据　{edges.length}</summary>
                {edges.map((x) => (
                  <B link key={x.id} onClick={() => details([x.id])}>
                    {x.from} → {x.to}
                  </B>
                ))}
              </details>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
function Knowledge() {
  const { list, edit, page, call, nav, refresh, history, M, d, archive, ws } =
    use();
  const [showMap, setMap] = useState(route().view === 'graph'),
    [focus, setFocus] = useState(route().module || '');
  const [showMenu, menu] = useState(false),
    [options, H] = useState(false);
  useChatScope({ module: focus || (route().key.startsWith('module:') ? route().key.slice(7) : '') });
  const frozen = !!route().snapshot;
  const docs = list('doc').map((x) => ({ ...x, category: '项目资料' })),
    entries = list('entry').map((x) => ({ ...x, category: '入口与接口' }));
  const experiences = list('knowledge').map((x) => ({
    ...x,
    category:
      x.category === '接口测试' ? '接口测试经验' : x.category || '测试实践',
  }));
  const relations = list('relation').map((x) => ({
    ...x,
    stale: d.stale.includes(x.id),
  }));
  const idx = requirementIndex(d, list);
  const groups = new Set(
    [
      ...idx.modules.keys(),
      ...entries.map((x) => x.module),
      ...experiences.filter((x) => x.module).map((x) => x.module),
      ...relations
        .filter((x) => x.review !== '退回')
        .flatMap((x) => [x.from, x.to]),
    ].filter(Boolean),
  );
  const modules = [...groups].map((name) => {
    const reqs = idx.reqs.filter((r) => idx.moduleOf(r) === name);
    const points = idx.modules.get(name)?.points || [];
    const entry = entries.filter((r) => r.module === name);
    const article = experiences.find(
      (r) => r.module === name && r.category === '功能模块',
    );
    const assets = [article, ...reqs, ...points, ...entry].filter(Boolean);
    const sideOf = (x) => x.client || x.side || x.platform;
    const ends = [...new Set(assets.map(sideOf).filter(Boolean))];
    const side = ends.some((t) => /后台|管理|admin/i.test(t))
      ? '管理后台'
      : ends.some((t) => /前台|用户端|小程序|H5|移动端/i.test(t))
        ? '用户前台'
        : '未标注业务端';
    const platform = ends.some((t) => /小程序/.test(t))
      ? '小程序'
      : ends.some((t) => /后台|前台|admin|Web/i.test(t))
        ? 'Web 端'
        : ends[0] || '未标注';
    const recent = assets
      .slice()
      .sort((a, b) => (b.updated || '').localeCompare(a.updated || ''))[0];
    return {
      id: 'module:' + name,
      name,
      kind: 'module',
      category: '功能模块',
      module: name,
      article,
      reqs,
      entry,
      points,
      platform,
      side,
      rev: article?.rev || recent?.rev,
      updated: recent?.updated,
      text: article?.text || reqs[0]?.text || entry[0]?.text || '',
      draft: !assets.some((x) => idx.formal(x) && !idx.changed(x)),
      archived: article?.archived,
    };
  });
  const common = experiences.filter(
    (x) => x.category !== '功能模块' || !x.module,
  );
  const categories = [
    ...new Set([
      ...experienceFolders,
      ...common
        .map((x) => x.category)
        .filter((k) => !projectFolders.includes(k)),
    ]),
  ];
  const items =
    page === '经验沉淀' ? common : [...docs, ...modules, ...entries, ...common];
  const findArticle = (id) =>
    id &&
    (find(items, id) ||
      modules.find(
        (x) => x.article?.id === id || x.reqs.some((r) => r.id === id),
      ));
  const seed =
    findArticle(route().key) ||
    findArticle('module:' + route().module) ||
    modules.find((x) => x.reqs.length && x.name !== '未分配模块') ||
    modules[0] ||
    items[0];
  const [id, I] = useState(seed?.id),
    [prev, P] = useState(''),
    [q, Q] = useState(''),
    [status, S] = useState(''),
    [dir, D] = useState(''),
    [open, O] = useState(
      () =>
        new Set([
          '项目资料',
          '功能模块',
          seed?.category,
          seed?.side,
          seed?.platform,
          '经验沉淀',
        ]),
    );
  const current = findArticle(id);
  const choose = (x) => {
    if (!x) return;
    if (current?.id !== x.id) P(current?.id || prev);
    I(x.id);
    setMap(false);
    D('');
    Q('');
    S('');
    O(
      (a) =>
        new Set([
          ...a,
          x.category,
          x.side,
          x.platform,
          ...(categories.includes(x.category) ? ['经验沉淀'] : []),
        ]),
    );
  };
  const graph = (name) => {
    setFocus(name);
    setMap(true);
    menu(false);
  };
  const source =
    current?.kind === 'module'
      ? current.article ||
        current.reqs[0] ||
        current.points[0] ||
        current.entry[0]
      : current;
  const matching = items.filter(
    (x) =>
      (!dir || x.category === dir) &&
      (!status || (x.archived ? '已归档' : '使用中') === status) &&
      [
        x.name,
        x.text,
        x.id,
        x.module,
        x.path,
        x.category,
        ...(x.reqs || []).flatMap((r) => [r.name, r.text]),
        ...(x.points || []).map((p) => p.name),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const form = (x) => {
    menu(false);
    const module = x.category === '功能模块';
    edit(
      x,
      '知识条目',
      [
        ['name', '标题'],
        ...(module
          ? []
          : [['category', '目录', [...categories, '角色与规则', '业务决策']]]),
        ['text', '内容', 'area'],
      ],
      (v) => {
        P(current?.id);
        I(module ? 'module:' + x.module : v.id);
        D('');
        Q('');
        S('');
        O((a) => new Set([...a, v.category, '经验沉淀']));
      },
    );
  };
  const versions = async () => {
    if (!source) return;
    const versions = await history(source);
    M(
      <Dialog title="资料更新说明" close={() => M(null)}>
        {versions.map((v) => (
          <details key={v.rev}>
            <summary>
              v{v.rev}　{date(v.updated)}　{v.name}
            </summary>
            <p>{v.text}</p>
          </details>
        ))}
      </Dialog>,
    );
  };
  const getEntries = (k) => matching.filter((x) => x.category === k);
  const leaf = (x) => (
    <button
      key={x.id}
      title={x.name}
      aria-selected={x.id === current?.id}
      onClick={() => choose(x)}
    >
      <FileText />
      {x.name}
      {x.archived ? '　已归档' : ''}
    </button>
  );
  const folder = (name, rows, children, Icon = FolderClosed) => {
    const expanded = open.has(name) || (!!q && !!rows.length);
    return (
      <details key={name} open={expanded}>
        <summary
          onClick={(e) => {
            e.preventDefault();
            const a = new Set(open);
            if (expanded) a.delete(name);
            else a.add(name);
            O(a);
          }}
        >
          <ChevronRight />
          <Icon />
          {name}
          <i />
          {rows.length || ''}
        </summary>
        <div>{children || rows.map(leaf)}</div>
      </details>
    );
  };
  const moduleTree = () => {
    const pool = getEntries('功能模块');
    return folder(
      '功能模块',
      pool,
      [...new Set(pool.map((x) => x.side))].map((side) => {
        const subgroup = pool.filter((x) => x.side === side);
        return folder(
          side,
          subgroup,
          [...new Set(subgroup.map((x) => x.platform))].map((p) =>
            folder(
              p,
              subgroup.filter((x) => x.platform === p),
            ),
          ),
        );
      }),
      Layers,
    );
  };
  const these = current?.module;
  const readReq = () => nav('功能需求', '', ws, { module: these });
  const readPts = () => nav('测试点', these);
  const isModule = current?.kind === 'module';
  const pending = relations.filter((x) => x.review === '待审批' || x.stale);
  const sourcePage = (x) =>
    nav(x.kind === 'doc' ? '项目文档' : '源码与版本', x.id);
  const articles = matching.filter((x) => categories.includes(x.category));
  return (
    <div className={'knowledge-p1' + (showMap ? ' graph-view' : '')}>
      <Header title="项目知识库">
        {showMap ? (
          <>
            <B onClick={() => M(<RelationReview modules={modules} />)}>
              <ListChecks />
              待审核 {pending.length}
            </B>
            <B
              disabled={frozen || modules.length < 2}
              onClick={() =>
                M(<RelationForm initial={{ from: focus }} modules={modules} />)
              }
            >
              <Plus />
              新建关系
            </B>
          </>
        ) : (
          <>
            <B onClick={refresh}>
              <RefreshCw />
              刷新
            </B>
            <div className="km-extra">
              <B
                className="kb-light"
                disabled={frozen}
                onClick={() => menu(!showMenu)}
              >
                <Plus />
                新建知识
                <ChevronDown />
              </B>
              {showMenu && (
                <div className="km-menu">
                  {['角色与规则', '业务决策', '测试实践'].map((k) => (
                    <B
                      key={k}
                      onClick={() => form({ kind: 'knowledge', category: k })}
                    >
                      {k === '测试实践' ? '新建经验' : k}
                    </B>
                  ))}
                  <B onClick={() => nav('项目文档', 'import')}>导入项目资料</B>
                </div>
              )}
            </div>
          </>
        )}
      </Header>
      <Tabs
        names={[
          <>
            <BookOpen />
            知识目录
          </>,
          <>
            <Network />
            图谱
          </>,
        ]}
        v={showMap ? 1 : 0}
        on={(i) => {
          if (i) graph('');
          else setMap(false);
          menu(false);
        }}
      />
      {showMap ? (
        <KnowledgeGraph {...{ modules, relations, focus, setFocus, choose }} />
      ) : (
        <div className="kb-columns">
          <section className="kb-nav">
            <div className="kb-search">
              <Query
                v={q}
                on={(v) => {
                  Q(v);
                  if (v) I('');
                }}
                placeholder="搜索目录或知识内容"
              />
              <B link title="搜索设置" onClick={() => H(!options)}>
                <KBFilter />
              </B>
            </div>
            {options && (
              <div className="kb-settings">
                <Sel
                  empty="全部目录"
                  options={[...projectFolders.slice(0, 5), ...categories]}
                  value={dir}
                  on={(v) => {
                    I('');
                    D(v);
                  }}
                />
                <Sel
                  empty="全部状态"
                  options={['使用中', '已归档']}
                  value={status}
                  on={(v) => {
                    I('');
                    S(v);
                  }}
                />
              </div>
            )}
            <div className="catalog">
              {page !== '经验沉淀' && (
                <>
                  {folder('项目资料', getEntries('项目资料'))}
                  {moduleTree()}
                  {folder(
                    '角色与规则',
                    getEntries('角色与规则'),
                    null,
                    BookOpen,
                  )}
                  {folder(
                    '入口与接口',
                    getEntries('入口与接口'),
                    null,
                    Terminal,
                  )}
                  {folder('业务决策', getEntries('业务决策'), null, ListChecks)}
                </>
              )}
              {folder(
                '经验沉淀',
                articles,
                categories
                  .filter((k) => getEntries(k).length)
                  .map((k) => folder(k, getEntries(k))),
                Layers,
              )}
            </div>
          </section>
          <section className="reading" key={id}>
            {!current ? (
              <>
                <h2>{dir || '目录文章'}</h2>
                {matching.length === 0 && <p>没有匹配的文章</p>}
                {matching.map((x) => (
                  <p key={x.id}>
                    <B link onClick={() => choose(x)}>
                      {x.name}
                    </B>
                    　{x.category}
                  </p>
                ))}
              </>
            ) : (
              <>
                <div className="kb-crumb">
                  <B link onClick={() => I('')}>
                    {categories.includes(current.category)
                      ? '经验沉淀'
                      : current.category}
                  </B>
                  {isModule && (
                    <>
                      <span>/</span>
                      {current.side}
                      <span>/</span>
                      {current.platform}
                    </>
                  )}
                  <span>/</span>
                  {current.name}
                  <i />
                  {prev && (
                    <B link onClick={() => choose(findArticle(prev))}>
                      返回上一篇
                    </B>
                  )}
                </div>
                <div className="kb-head">
                  <h1>{current.name}</h1>
                  <i />
                  {isModule ? (
                    <>
                      <B onClick={() => graph(these)}>在图谱中查看</B>
                      <B
                        disabled={frozen}
                        className="kb-light"
                        onClick={() =>
                          form(
                            current.article || {
                              kind: 'knowledge',
                              name: current.name,
                              category: '功能模块',
                              module: these,
                              text: current.text,
                            },
                          )
                        }
                      >
                        编辑文章
                      </B>
                      <B onClick={readReq}>管理模块需求</B>
                      <B
                        disabled={!current.article || frozen}
                        title="删除当前模块的自定义文章，保留模块需求及测试点"
                        onClick={() => archive(current.article)}
                      >
                        删除
                      </B>
                    </>
                  ) : current.kind === 'knowledge' ? (
                    <>
                      {current.reportId && (
                        <B disabled={!find(list('run'), current.reportId)} onClick={() =>
                          current.resultId ? nav('探索测试',current.reportId,ws,{tab:'history',report:1,result:current.resultId})
                          : nav('自动化用例',current.reportId,ws,{tab:'replay'})}>
                          查看来源报告
                        </B>
                      )}
                      <B disabled={frozen} onClick={() => form(current)}>
                        编辑经验
                      </B>
                      <B
                        disabled={frozen}
                        onClick={() =>
                          call({
                            op: 'save',
                            item: { ...current, archived: !current.archived },
                          })
                        }
                      >
                        {current.archived ? '恢复经验' : '归档经验'}
                      </B>
                    </>
                  ) : current.kind === 'doc' ? (
                    <B onClick={() => sourcePage(current)}>查看来源</B>
                  ) : (
                    current.source && (
                      <B
                        onClick={() =>
                          sourcePage({ kind: 'source', id: current.source })
                        }
                      >
                        查看来源
                      </B>
                    )
                  )}
                </div>
                <div className="kb-meta">
                  <Tag>
                    {current.archived
                      ? '已归档'
                      : current.draft
                        ? '草稿'
                        : '正式'}
                    {current.rev ? ' · R' + current.rev : ''}
                  </Tag>
                  <code>{current.article?.id || current.id}</code>
                  {current.updated ? '更新于 ' + date(current.updated) : ''}
                </div>
                {isModule ? (
                  <>
                    <div className="kb-strip">
                      <FileText />
                      正式条款 <b>{current.reqs.filter(idx.formal).length}</b>
                      <CircleHelp />
                      待确认{' '}
                      <b>
                        {
                          current.reqs.filter(
                            (x) => !idx.formal(x) || x.state === '待澄清',
                          ).length
                        }
                      </b>
                      <ListChecks />
                      测试点 <b>{current.points.length}</b>
                      <i />
                      <B link onClick={readPts}>
                        查看模块测试点
                      </B>
                    </div>
                    <h3>模块说明</h3>
                    <p>{current.text || '尚未补充模块说明。'}</p>
                    <h3>模块需求正文</h3>
                    {!current.reqs.length && <p>尚未关联模块需求</p>}
                    {current.reqs.map((x, i) => (
                      <div className="kb-rule" key={x.id}>
                        <b>
                          <span>{String(i + 1).padStart(2, '0')}</span>
                          {x.name}
                        </b>
                        {x.review && x.review !== '已采纳' && (
                          <Tag>{x.review}</Tag>
                        )}
                        <p>
                          {x.text}{' '}
                          {x.doc && (
                            <B
                              link
                              title="查看来源"
                              onClick={() =>
                                sourcePage({ kind: 'doc', id: x.doc })
                              }
                            >
                              [{x.docRev || 1}]
                            </B>
                          )}
                        </p>
                      </div>
                    ))}
                    <h3>关联条目</h3>
                    {current.entry.map((x) => (
                      <p key={x.id}>
                        <B link onClick={() => choose(x)}>
                          {x.name}
                        </B>
                      </p>
                    ))}
                    {relations
                      .filter((x) => [x.from, x.to].includes(these))
                      .map((r) => (
                        <p key={r.id}>
                          <B
                            link
                            onClick={() =>
                              M(
                                <RelationReview
                                  ids={[r.id]}
                                  modules={modules}
                                />,
                              )
                            }
                          >
                            {r.from} → {r.to}　{r.name}
                          </B>
                          　<Tag>{r.review}</Tag>
                        </p>
                      ))}
                    {current.points.map((p) => (
                      <p key={p.id}>
                        <B link onClick={readPts}>
                          {p.name}
                        </B>
                      </p>
                    ))}
                  </>
                ) : (
                  <>
                    {current.path && (
                      <p>
                        <code>{current.path}</code>
                      </p>
                    )}
                    <ArticleContent text={current.text || ''} />
                  </>
                )}
                <div className="kb-end">
                  <B link onClick={() => I('')}>
                    返回目录文章
                  </B>
                  <B link disabled={!source} onClick={versions}>
                    <Info />
                    资料更新说明
                  </B>
                  <B link onClick={() => nav('功能需求')}>
                    需求整理记录
                  </B>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
function AnalyzePoints({ initial }) {
  const { list, d, M, busy, call, nav, tell } = use();
  const [id, I] = useState(initial || '');
  const reqs = list('req').filter(
    (x) =>
      (!x.review || x.review === '已采纳') &&
      !x.archived &&
      !d.stale?.includes(x.id),
  );
  const [extra, More] = useState([]);
  const ids = [...new Set([id, ...extra])].filter(
    (k) => k && reqs.some((x) => x.id === k),
  );
  const req = find(reqs, id),
    doc = find(list('doc'), req?.doc);
  async function analyze() {
    await call({ op: 'analyze', ids }, () => nav('业务分析'));
  }
  return (
    <Dialog
      title="AI 分析测试点"
      sub="测试设计"
      close={() => M(null)}
      foot={
        reqs.length ? (
          <B primary disabled={!req || busy} onClick={analyze}>
            开始分析
          </B>
        ) : (
          <B primary onClick={() => nav('功能需求')}>
            新建需求
          </B>
        )
      }
    >
      <label className="field">
        功能需求
        <Sel empty="选择要分析的需求" options={reqs} value={id} on={I} />
      </label>
      <p>{req?.text}</p>
      {reqs.length > 1 && (
        <details>
          <summary>同时分析其他已采纳需求（共选中 {ids.length} 条）</summary>
          {reqs
            .filter((x) => x.id !== id)
            .map((x) => (
              <label className="line" key={x.id}>
                <input
                  type="checkbox"
                  checked={extra.includes(x.id)}
                  onChange={(e) =>
                    More(
                      e.target.checked
                        ? [...extra, x.id]
                        : extra.filter((k) => k !== x.id),
                    )
                  }
                />
                {x.name}
              </label>
            ))}
        </details>
      )}
      {doc && (
        <small>
          依据　{doc.name} · v{doc.rev}
        </small>
      )}
    </Dialog>
  );
}
function Requirements() {
  const { d, list, edit, nav, M, busy } = use();
  const frozen = !!route().snapshot;
  const query = new URLSearchParams(location.hash.split('?')[1]);
  const [q, Q] = useState('');
  const [filter, chooseFilter] = useState(query.get('filter') || '');
  const [module, chooseModule] = useState(query.get('module') || '');
  const { reqs, modules, moduleOf, changed, formal, pending, covered } =
    requirementIndex(d, list);
  const docs = list('doc');
  const inspect = (x) =>
    M(
      <Dialog
        title={x.name}
        sub={[moduleOf(x), x.platform, x.priority, x.state]
          .filter(Boolean)
          .join('　')}
        close={() => M(null)}
        foot={
          <>
            <B onClick={() => M(null)}>关闭</B>
            {formal(x) ? (
              <B
                primary
                disabled={busy || frozen || changed(x)}
                onClick={() => M(<AnalyzePoints initial={x.id} />)}
              >
                AI 分析测试点
              </B>
            ) : (
              <B
                primary
                onClick={() => nav('需求审批', '', d.ws, { filter: x.id })}
              >
                查看审批
              </B>
            )}
          </>
        }
      >
        {[
          ['业务规则', x.text],
          ['适用角色', x.role],
          ['业务场景', x.scenario],
          ['前置条件', x.precondition],
          ['关键操作', x.intent],
          ['预期结果', x.expect],
          ['需求依据', x.basis],
        ]
          .filter(([, v]) => v)
          .map(([label, v]) => (
            <p key={label}>
              <b>{label}</b>　{v}
            </p>
          ))}
        <EvidenceLink x={x} />
        {x.verifiedQuote === false && <p>未匹配原文，需人工核对依据。</p>}
        {list('point')
          .filter((pt) => pt.req === x.id && pt.review !== '丢弃')
          .map((pt) => (
            <div className="line" key={pt.id}>
              <B
                link
                onClick={() => nav('测试点审批', '', d.ws, { filter: pt.id })}
              >
                {pt.name}
              </B>
              <Tag>{pt.review || '正式'}</Tag>
            </div>
          ))}
      </Dialog>,
    );
  const form = (x) =>
    edit(x, '模块需求', [
      ['name', '需求名称'],
      ['module', '所属模块'],
      [
        'doc',
        '来源文档',
        docs.filter((doc) => !doc.archived || doc.id === x.doc),
      ],
      ['text', '业务规则和预期', 'area'],
      ['basis', '需求依据（引用原文）', 'area'],
      ['role', '适用角色'],
      ['scenario', '业务场景'],
      ['precondition', '前置条件'],
      ['intent', '关键操作'],
      ['expect', '预期结果'],
      ['priority', '优先级', ['P0', 'P1', 'P2', 'P3']],
      ['platform', '业务端'],
      ['state', '状态', ['已明确', '待澄清']],
    ]);
  const rows = reqs.filter((x) => {
    if (module && moduleOf(x) !== module) return false;
    if (
      ![x.name, x.text, x.id, x.role, x.basis, x.scenario, x.expect]
        .join(' ')
        .includes(q)
    )
      return false;
    if (filter === '缺少覆盖') return formal(x) && !covered.has(x.id);
    if (filter === '待澄清') return x.state === '待澄清';
    if (filter === '待复核') return changed(x);
    if (filter === '正式') return formal(x);
    return !filter || x.review === filter;
  });
  return (
    <div className="project-library">
      <header className="project-title">
        <h1>模块需求</h1>
        <div className="line">
          <B onClick={() => nav('需求审批')}>
            需求审批（{reqs.filter(pending).length}）
          </B>
          <B
            disabled={frozen}
            onClick={() =>
              form({
                kind: 'req',
                state: '已明确',
                module: module === '未分配模块' ? '' : module,
                review: '待审批',
              })
            }
          >
            <Plus />
            新建需求
          </B>
        </div>
      </header>
      <section>
        <div className="bar">
          <Query v={q} on={Q} placeholder="搜索需求名称、编号或规则" />
          <Sel
            empty="全部模块"
            options={[...modules.keys()]}
            value={module}
            on={chooseModule}
          />
          <Sel
            empty="全部状态"
            options={['正式', '待审批', '退回', '待澄清', '待复核', '缺少覆盖']}
            value={filter}
            on={chooseFilter}
          />
          <i />
          <span>共 {rows.length} 条</span>
          <B
            link
            onClick={() => {
              Q('');
              chooseModule('');
              chooseFilter('');
              nav('功能需求');
            }}
          >
            重置
          </B>
        </div>
        <Table
          heads={['需求 / 业务规则', '所属模块', '来源依据', '状态', '操作']}
        >
          {rows.map((x) => {
            const doc = find(docs, x.doc);
            return (
              <tr key={x.id}>
                <td>
                  <B link onClick={() => inspect(x)}>
                    {x.name}
                  </B>
                  <small>{x.text}</small>
                </td>
                <td>{moduleOf(x)}</td>
                <td>
                  {doc ? (
                    <EvidenceLink x={x}>{doc.name}</EvidenceLink>
                  ) : x.source ? (
                    <EvidenceLink x={x} />
                  ) : (
                    '—'
                  )}
                </td>
                <td>
                  <Tag>{formal(x) ? '正式' : x.review}</Tag>
                  {changed(x) && <small>待复核</small>}
                  {x.state === '待澄清' && <small>待澄清</small>}
                  {formal(x) && !covered.has(x.id) && <small>缺少覆盖</small>}
                </td>
                <td>
                  <B link disabled={frozen} onClick={() => form(x)}>
                    编辑
                  </B>
                  {!formal(x) ? (
                    <B
                      link
                      onClick={() =>
                        nav('需求审批', '', d.ws, { filter: x.id })
                      }
                    >
                      审核
                    </B>
                  ) : changed(x) ? (
                    <B link onClick={() => nav('变更复核')}>
                      复核
                    </B>
                  ) : (
                    <B
                      link
                      disabled={busy || frozen}
                      onClick={() => M(<AnalyzePoints initial={x.id} />)}
                    >
                      AI 分析测试点
                    </B>
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      </section>
    </div>
  );
}

const palette = [
  '#e36461',
  '#e362c5',
  '#8244f5',
  '#e74153',
  '#ff7627',
  '#f39a16',
  '#53a12c',
  '#3295ba',
  '#4167e1',
];
import { pointTree, regressionPlan } from './p5-project.mjs';

const darkBranches = ['#8994af', '#85a2f2', '#444ca3', '#d4f1fa', '#f5ab91', '#e59bc6', '#8789e8'];
function MapView({ points, name, form, select, selected }) {
  const [pos, P] = useState({ x: 64, y: 0, z: 0.75 }),
    [full, F] = useState(false),
    drag = useRef(),
    box = useRef(),
    [dir, D] = useState('向右展开'),
    [theme, T] = useState('深色');
  const { root, groups, width, height } = React.useMemo(
    () => pointTree(points, name),
    [points, name],
  );
  const frozen = !!route().snapshot;
  const night = theme === '深色' ||
    (theme === '跟随系统' && matchMedia('(prefers-color-scheme: dark)').matches);
  const colors = night ? darkBranches : palette;
  const flip = dir === '向左展开';
  const anchor = (x, w) => (flip ? width - x - w : x);
  const initialX = (z) => flip ? box.current.clientWidth - width * z - 64 : 64;
  React.useLayoutEffect(() => {
    P((prev) => ({
      ...prev,
      x: initialX(prev.z),
      y: (box.current.clientHeight - height * prev.z) / 2,
    }));
  }, [height, width, full, flip]);
  const fit = (whole) => {
    const w = box.current.clientWidth, h = box.current.clientHeight;
    const z = Math.min((w - 36) / width, whole ? (h - 36) / height : 1, 1);
    P({
      x: (w - width * z) / 2,
      y: whole ? (h - height * z) / 2 : 15,
      z,
    });
  };
  const zoom = (z, x = box.current.clientWidth / 2, y = box.current.clientHeight / 2) => {
    const min = Math.min(0.1, (box.current.clientHeight - 36) / height);
    z = Math.max(min, Math.min(z, 2.5));
    P({
      x: x - ((x - pos.x) * z) / pos.z,
      y: y - ((y - pos.y) * z) / pos.z,
      z,
    });
  };
  const create = (scenario) =>
    !frozen && form({ kind: 'point', scenario, state: '可验证' });
  useEffect(() => {
    const el = box.current;
    const wheel = (e) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoom(
        pos.z * Math.exp(-e.deltaY * 0.0016),
        e.clientX - rect.x,
        e.clientY - rect.y,
      );
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [pos]);
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]'))
        F(false);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <div
      className={
        'map ' +
        (night ? 'pt-night ' : '') +
        (full ? 'maximum' : '')
      }
    >
      <div className="bar">
        <B onClick={() => fit(true)}>查看全图</B>
        <B onClick={() => fit(false)}>适合阅读</B>
        <B onClick={() => zoom(pos.z - 0.1)}>−</B>
        {pos.z < 0.01 ? '<1' : Math.round(pos.z * 100)}%
        <B onClick={() => zoom(pos.z + 0.1)}>＋</B>
        <i />
        <B disabled={!selected || frozen} onClick={() => form(selected)}>
          编辑详情
        </B>
        <Sel
          options={['深色', '浅色', '跟随系统', '单色']}
          value={theme}
          on={T}
        />
        <Sel options={['向右展开', '向左展开']} value={dir} on={D} />
        <B onClick={() => F(!full)}>
          {full ? <Minimize /> : <Maximize />}
          {full ? '退出全屏' : '全屏查看'}
        </B>
      </div>
      <p>
        双击节点或按 F2 改标题，点节点旁的 + 或按 Enter
        新增。滚轮缩放，拖动空白处平移。
      </p>
      <div
        className="canvas"
        ref={box}
        onPointerDown={(e) => {
          if (e.target.closest('button')) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = [e.clientX - pos.x, e.clientY - pos.y];
        }}
        onPointerMove={(e) => {
          if (drag.current)
            P({
              ...pos,
              x: e.clientX - drag.current[0],
              y: e.clientY - drag.current[1],
            });
        }}
        onLostPointerCapture={() => (drag.current = null)}
      >
        <div
          style={{
            transform:
              'translate(' + pos.x + 'px,' + pos.y + 'px) scale(' + pos.z + ')',
            transformOrigin: '0 0',
            position: 'absolute', width, height,
          }}
        >
          <b
            className="rootnode"
            title={name}
            style={{ ...root, left: anchor(0, root.width), top: (height - root.height) / 2 }}
          >
            {name}
          </b>
          <button
            className="rootPlus"
            aria-label="新增分支"
            disabled={frozen}
            style={{ left: anchor(root.width + 6, 34), top: height / 2 - 17 }}
            onClick={() => form({ kind: 'point', state: '可验证' })}
          >
            <Plus />
          </button>
          {groups.map((g, i) => {
            const end = g.x + g.width;
            const branch = theme === '单色' ? '#7281ac' : colors[i % colors.length];
            const junction = root.width * 0.68 + (i % 3 - 1) * 6;
            return (
              <div key={g.title} style={{ '--branch': branch }}>
                <svg
                  aria-hidden="true"
                  style={{
                    position: 'absolute', width, height,
                    transform: flip ? 'scaleX(-1)' : '',
                  }}
                >
                  <path strokeWidth="3" d={`M${junction} ${height / 2} C${junction} ${g.cy} ${junction + 48} ${g.cy} ${g.x} ${g.cy}`} />
                  {g.leaves.map(({ item, x, y, width, height }) => (
                    <path
                      key={item.id}
                      d={`M${end - 4} ${g.cy} C${end + 13} ${g.cy} ${x - 23} ${y + height} ${x} ${y + height} H${x + width}`}
                    />
                  ))}
                </svg>
                <button
                  type="button"
                  className="node"
                  title={g.title}
                  disabled={frozen}
                  style={{ left: anchor(g.x, g.width), top: g.cy - g.height / 2, width: g.width, height: g.height }}
                  onClick={() => create(g.title)}
                >
                  {g.title}
                </button>
                {g.leaves.map(({ item: p, x, y, width: w, height: h }) => (
                  <div className="pt-twig" key={p.id}
                    style={{ left: anchor(x, w + 40), top: y, width: w + 40, height: h }}>
                    <button
                      className="leaf"
                      style={{ left: flip ? 40 : 0, width: w, height: h }}
                      aria-pressed={selected === p}
                      onClick={() => select(p.id)}
                      onDoubleClick={() => !frozen && form(p)}
                      onKeyDown={(e) => {
                        if (e.key === 'F2' && !frozen) {
                          e.preventDefault();
                          form(p);
                        }
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          create(g.title);
                        }
                      }}
                    >
                      {p.name}
                      <small>
                        <span>{pointLevel(p)}</span>
                        {p.state}
                      </small>
                    </button>
                    {!frozen && (
                      <button
                        className="rootPlus pt-add"
                        title="同一场景新增测试点"
                        aria-label={'新增同场景测试点 ' + p.name}
                        style={{ left: flip ? 0 : w + 6, top: h / 2 - 17 }}
                        onClick={() => create(g.title)}
                      >
                        <Plus />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
function PointOverview({ form, states }) {
  const { list, d, nav, M, refresh } = use();
  const [q, Q] = useState(''),
    [filter, F] = useState(''),
    [page, P] = useState(0),
    [size, Z] = useState(10);
  const { modules, points } = requirementIndex(d, list);
  const rows = Array.from(
    modules.values(),
    ({ name, points, reqs, affected }, i) => {
      const counts = states.map(
        (s) => points.filter((p) => (p.state || '可验证') === s).length,
      );
      return {
        name,
        counts,
        total: points.length,
        id: 'MOD_' + String(i + 1).padStart(6, '0'),
        req: reqs[0]?.id,
        affected,
        progress: counts[0]
          ? '有可验证点'
          : points.length
            ? '仅有线索或待澄清点'
            : '尚未设计',
      };
    },
  );
  const design = rows.filter((r) => r.total).sort((a, b) => b.total - a.total);
  const verify = design.filter((r) => r.counts[0]).length;
  const lacking = rows.length - design.length;
  const axis = Math.ceil((design[0]?.total || 1) / 5);
  const labels = ['有可验证点', '仅有线索或待澄清点', '尚未设计'];
  const pct = (n) => (rows.length ? (n / rows.length) * 100 : 0);
  const subset = rows
    .filter(
      (r) =>
        (filter === '已设计' ? r.total : !filter || r.progress === filter) &&
        (r.name + ' ' + r.id).toLowerCase().includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => Number(!!a.total) - Number(!!b.total));
  const pick = (f) => {
    Q('');
    F(f);
    P(0);
  };
  const detail = (row) => nav('测试点', row.name);
  const frozen = !!route().snapshot;
  return (
    <div className="po">
      <Header
        title="测试点"
        sub="查看各功能模块的设计进度，定位尚未开始的模块。"
      >
        <B primary disabled={frozen} onClick={() => M(<PointImporter />)}>
          导入存量用例
        </B>
        <B disabled={frozen} onClick={() => M(<PointBatch form={form} />)}>
          批量管理与 XMind
        </B>
        <B onClick={refresh}>
          <RefreshCw />
          刷新
        </B>
      </Header>
      <div className="po-stats">
        {[
          ['功能模块', rows.length, '纳入当前项目', Folder, ''],
          [
            '已设计模块',
            design.length,
            '至少有 1 个未废弃测试点',
            Check,
            '已设计',
          ],
          ['尚未设计', lacking, '等待开始设计', Target, '尚未设计'],
          [
            '测试点总数',
            points.length,
            '其中 ' +
              rows.reduce((sum, r) => sum + r.counts[0], 0) +
              ' 个可验证',
            Network,
            '已设计',
          ],
        ].map(([name, n, note, Icon, f]) => (
          <button key={name} onClick={() => pick(f)}>
            <Icon />
            <strong>{name}</strong>
            <div>
              <b>{n}</b>个
            </div>
            <small>{note}</small>
          </button>
        ))}
      </div>
      <div className="po-charts">
        <section>
          <h2>模块设计进度</h2>
          <small>按模块当前已保存的测试点分类</small>
          <div className="po-dist">
            <button
              className="po-ring"
              style={{
                background:
                  'conic-gradient(#5564d9 ' +
                  pct(verify) +
                  '%, #93a6f4 0 ' +
                  pct(design.length) +
                  '%, #dfe5ef 0)',
              }}
              onClick={() => pick('已设计')}
            >
              <span>
                <b>{Math.round(pct(design.length))}%</b>
                <small>
                  {design.length} / {rows.length} 个已设计
                </small>
              </span>
            </button>
            <div>
              {labels.map((label, i) => (
                <button key={label} onClick={() => pick(label)}>
                  <em />
                  {label}
                  <i />
                  <strong>
                    {[verify, design.length - verify, lacking][i]}
                  </strong>
                  个
                </button>
              ))}
            </div>
          </div>
          <div className="po-note">
            <Info />
            已有探索线索或待澄清点的模块，计为已开始设计。
          </div>
        </section>
        <section>
          <div className="po-key">
            {states.map((s) => (
              <span key={s}>
                <em />
                {s}
              </span>
            ))}
          </div>
          <h2>各模块测试点构成</h2>
          <small>按测试点数量排序</small>
          <div className="po-bars">
            {design.length === 0 && <small>暂无已设计模块</small>}
            {design.slice(0, 8).map((r) => (
              <button
                title={
                  r.name +
                  '　' +
                  states.map((s, i) => s + ' ' + r.counts[i]).join('，')
                }
                key={r.name}
                onClick={() => detail(r)}
              >
                <span>{r.name}</span>
                <div>
                  {r.counts.map((n, i) => (
                    <em key={i} style={{ width: (n * 20) / axis + '%' }} />
                  ))}
                  <small>{r.total} 项</small>
                </div>
              </button>
            ))}
            {!!design.length && (
              <div className="po-scale">
                {[0, 1, 2, 3, 4, 5].map((n) => (
                  <span key={n}>{n * axis}</span>
                ))}
              </div>
            )}
          </div>
          <B link disabled={!design.length} onClick={() => pick('已设计')}>
            查看全部已设计模块
          </B>
          <div className="po-note">
            <Info />
            尚未设计的 {lacking} 个模块可在下方查看。
          </div>
        </section>
      </div>
      <section className="po-list">
        <div className="bar">
          <div>
            <h2>功能模块</h2>
            <small>优先展示尚未设计的模块</small>
          </div>
          <i />
          <Query
            placeholder="搜索模块"
            v={q}
            on={(v) => {
              Q(v);
              P(0);
            }}
          />
          <Sel
            value={filter}
            options={['已设计', ...labels]}
            empty="全部设计进度"
            on={(v) => {
              F(v);
              P(0);
            }}
          />
        </div>
        <Table
          heads={['功能模块', '设计进度', '测试点', ...states, '操作']}
          empty={
            filter || q
              ? '无匹配模块'
              : '暂无模块，请先录入模块需求或新增测试点'
          }
        >
          {subset.slice(page * size, (page + 1) * size).map((r) => (
            <tr key={r.name}>
              <td>
                <button onClick={() => detail(r)}>
                  <Folder />
                  <span>
                    {r.name}
                    <small>{r.id}</small>
                  </span>
                </button>
              </td>
              <td>
                <span className={'po-pill' + (r.total ? ' started' : '')}>
                  {r.progress}
                </span>
                {r.affected > 0 && <small>{r.affected} 个待复核</small>}
              </td>
              <td>
                <b>{r.total}</b>
              </td>
              {r.counts.map((n, i) => (
                <td key={i}>{n}</td>
              ))}
              <td>
                <B link onClick={() => detail(r)}>
                  {r.total || frozen ? '查看详情' : '开始设计'}
                  <ChevronRight />
                </B>
              </td>
            </tr>
          ))}
        </Table>
        <Pager rows={subset} n={page} set={P} size={size} resize={Z} />
      </section>
    </div>
  );
}
function Points() {
  const { d, list, nav, edit, archive, call, busy, refresh, M, tell } = use(),
    [branch, changeBranch] = useState(''),
    [draft, setDraft] = useState(''),
    [selected, select] = useState(''),
    mod = route().key,
    [q, Q] = useState(''),
    [ver, V] = useState(''),
    [type, T] = useState(''),
    [state, S] = useState(''),
    [tab, A] = useState(0);
  const index = requirementIndex(d, list);
  const all = index.points.map((p) => ({
      ...p,
      module: p.module || '未分配模块',
      state: p.state || '可验证',
    })),
    modules = Array.from(index.modules.keys()),
    module = modules.includes(mod) ? mod : modules[0],
    states = ['可验证', '探索线索', '待澄清'];
  const scoped = all.filter((p) => p.module === module);
  const scenarios = [...new Set(scoped.map((p) => p.scenario).filter(Boolean))];
  const selectedPoint = find(scoped, selected);
  useChatScope({ ids: selectedPoint ? [selected] : [], module: mod === 'overview' ? '' : module, status: state });
  const pts = all.filter(
    (p) =>
      p.module === module &&
      (!branch || p.scenario === branch) &&
      [p.name, p.text, p.id, p.intent, p.expect, p.basis, code(p)]
        .join(' ')
        .includes(q) &&
      (!ver || pointLevel(p) === ver) &&
      (!state || p.state === state) &&
      (!type || (p.platform || 'Web') === type),
  );
  const form = (x) =>
    M(
      <PointEditor
        initial={x}
        done={(v) => {
          const target = v.module || '未分配模块';
          if (target !== mod) nav('测试点', target);
          if (branch !== v.scenario) changeBranch('');
          if (q && ![v.name, v.text, v.id, v.intent, v.expect, v.basis, code(v)].join(' ').includes(q)) Q('');
          if (ver && pointLevel(v) !== ver) V('');
          if (state && v.state !== state) S('');
          if (type && (v.platform || 'Web') !== type) T('');
          select(v.id);
        }}
      />,
    );
  return (
    <>
      {mod === 'overview' || !mod ? (
        <PointOverview form={form} states={states} />
      ) : (
        <div className="pt-module">
          <div className="line pt-back">
            {' '}
            <B link onClick={() => nav('测试点', 'overview')}>
              <ArrowLeft />
              测试点总览
            </B>
            <span>/</span>
            {module}
          </div>
          <Header
            title={module || '测试点'}
            sub="按场景分支管理本模块的测试点。"
          >
            <B onClick={refresh}>
              <RefreshCw />
              刷新
            </B>
            <B onClick={() => nav('测试点审批', '', d.ws, { module })}>
              测试点审批（{scoped.filter((p) => p.review === '待审批').length}）
            </B>
            <B
              onClick={() =>
                M(
                  <AnalyzePoints
                    initial={index.modules.get(module)?.reqs[0]?.id}
                  />,
                )
              }
            >
              <Sparkles /> AI 分析测试点
            </B>
          </Header>
          <small className="modcode">
            MOD_{String(modules.indexOf(module) + 1).padStart(6, '0')}
          </small>
          <Stats
            cards={['测试点', ...states].map((s, i) => [
              s,
              all.filter((x) => x.module === module && (!i || s === x.state))
                .length,
              '',
              [Network, Check, Sparkles, Info][i],
              () => S(i ? s : ''),
            ])}
          />
          <section className="pointpanel">
            <div className="bar">
              <div className="segments">
                <button aria-selected={!tab} onClick={() => A(0)}>
                  表格
                </button>
                <button aria-selected={!!tab} onClick={() => A(1)}>
                  思维导图
                </button>
              </div>
              <i />
              <Query placeholder="搜索测试点、编号或预期" v={q} on={Q} />
              <Sel
                empty="全部验证端"
                value={type}
                on={T}
                options={[
                  ...new Set([
                    ...pointChannels,
                    ...scoped.map((p) => p.platform).filter(Boolean),
                  ]),
                ]}
              />
              <Sel
                empty="全部版本"
                value={ver}
                on={V}
                options={['正式', '草稿', '退回']}
              />
              <Sel empty="全部设计状态" value={state} on={S} options={states} />
            </div>
            <div className="split">
              <div className="tree">
                <small>场景分支</small>
                <button
                  aria-selected={!branch}
                  onClick={() => {
                    changeBranch('');
                    select('');
                  }}
                >
                  <Layers />
                  <span>全部场景</span>
                  <b>{scoped.length}</b>
                </button>
                {scenarios.map((m) => (
                  <button
                    title={m}
                    key={m}
                    aria-selected={branch === m}
                    onClick={() => {
                      changeBranch(m);
                      select('');
                    }}
                  >
                    <GitBranch />
                    <span>{m}</span>
                    <b>{scoped.filter((x) => x.scenario === m).length}</b>
                  </button>
                ))}
              </div>
              {tab ? (
                <MapView
                  key={module + branch}
                  points={pts}
                  name={branch || module}
                  form={(x) => form({ scenario: branch, ...x, module })}
                  select={select}
                  selected={pts.includes(selectedPoint) ? selectedPoint : null}
                />
              ) : (
                <div>
                  <form
                    className="quick"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (busy || !draft.trim()) return;
                      let item = {
                        kind: 'point',
                        state: '待澄清',
                        review: '待审批',
                        name: draft.trim(),
                        module,
                        scenario: branch,
                      };
                      if (!module) return form(item);
                      call({ op: 'save', item }, (v) => {
                        setDraft('');
                        V('');
                        select(v.id);
                        S('');
                        Q('');
                        T('');
                        tell('已添加测试点');
                      });
                    }}
                  >
                    <label>
                      <Plus />
                      <input
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        placeholder="输入测试点标题"
                      />
                    </label>
                    <small>
                      {branch || '模块直属'}　<kbd>Enter</kbd> 保存草稿
                    </small>
                  </form>
                  <Table
                    heads={[
                      '测试点',
                      '场景分支',
                      '优先级',
                      '适用端',
                      '设计状态',
                    ]}
                  >
                    {pts.map((p, j) => (
                      <tr
                        key={p.id}
                        aria-selected={selected === p.id}
                        onClick={() => select(p.id)}
                      >
                        <td>
                          <B
                            link
                            onClick={() =>
                              M(<PointDetail x={p} edit={() => form(p)} />)
                            }
                          >
                            {p.name}
                          </B>
                          <small title={p.text}>{code(p)}</small>
                        </td>
                        <td>
                          <B
                            link
                            onClick={() => changeBranch(p.scenario || '')}
                          >
                            {p.scenario || '模块直属'}
                          </B>
                        </td>
                        <td>
                          <Tag>
                            {p.priority ||
                              list('script').find((x) => x.point === p.id)
                                ?.priority ||
                              '—'}
                          </Tag>
                        </td>
                        <td>{p.platform || 'Web'}</td>
                        <td>
                          <Tag>{p.state}</Tag>
                          <span className="pt-state" data-level={pointLevel(p)}>
                            {pointLevel(p)}
                          </span>
                          {p.reqRev &&
                            find(list('req'), p.req)?.rev > p.reqRev && (
                              <small className="stale">依据已变更</small>
                            )}
                          <details className="rowMenu">
                            <summary>更多操作</summary>
                            <div>
                              <B link onClick={() => form(p)}>
                                编辑
                              </B>
                              <B link onClick={() => archive(p)}>
                                删除
                              </B>
                              <B
                                link
                                disabled={
                                  busy ||
                                  pointLevel(p) !== '正式' ||
                                  d.stale.includes(p.id)
                                }
                                onClick={() =>
                                  call(
                                    {
                                      op: 'save',
                                      item: {
                                        kind: 'script',
                                        name: p.name,
                                        module: p.module,
                                        origin: '模块测试点',
                                        point: p.id,
                                        expect: pointExpect(p),
                                        draft: true,
                                        steps: [],
                                      },
                                    },
                                    (v) => nav('自动化用例', v.id),
                                  )
                                }
                              >
                                设计用例
                              </B>
                            </div>
                          </details>
                        </td>
                      </tr>
                    ))}
                  </Table>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}

const sourceName = (s) => s.repo || (s.path || s.name).split('/').at(-1);
const sourceKey = (s) =>
  [s.path, s.sourceType || 'directory', s.branch].join('|');
const sourceMode = (s) =>
  s.sourceType === 'git'
    ? 'Git 仓库'
    : s.sourceType === 'zip'
      ? '手动上传'
      : '本地目录';
const sourceStamp = (s) =>
  s ? new Date(s).toLocaleString('sv-SE').replaceAll('-', '/') : '—';
function SourceForm({ initial, git = false }) {
  const { call, M, busy, tell, list } = use();
  const [type, Y] = useState(
      initial?.sourceType || (git ? 'git' : 'directory'),
    ),
    [path, P] = useState(initial?.path || ''),
    [repo, R] = useState(initial ? sourceName(initial) : ''),
    [version, N] = useState(''),
    [branch, Bn] = useState(initial?.branch || 'HEAD'),
    [side, S] = useState(initial?.side || '前端'),
    [file, F] = useState(),
    [check, C] = useState(),
    [progress, W] = useState(false);
  const inspect = async () => {
    const result = await call({ op: 'sourceInspect', path });
    if (!result) return;
    C(result);
    R(repo || result.repo);
    Bn(result.branch || 'HEAD');
  };
  const save = async () => {
    W(true);
    try {
      const content =
        type === 'zip'
          ? await new Promise((resolve, reject) => {
              let reader = new FileReader();
              reader.onerror = () => reject(new Error('文件读取失败'));
              reader.onload = () => resolve(reader.result.split(',')[1]);
              reader.readAsDataURL(file);
            })
          : undefined;
      const a = await call({
        op: 'sourceSave',
        sourceType: type,
        path,
        side,
        repo,
        name: version,
        branch,
        content,
      });
      if (a) {
        M(null);
        tell('已保存 ' + a.name + '，识别 ' + a.entryCount + ' 个入口');
      }
    } catch (err) {
      tell(err.message);
    } finally {
      W(false);
    }
  };
  return (
    <Dialog
      title={initial ? '保存版本' : git ? '绑定 Git 仓库' : '上传源码'}
      close={() => M(null)}
      foot={
        <>
          <B onClick={() => M(null)}>取消</B>
          <B
            primary
            disabled={
              progress ||
              busy ||
              !version.trim() ||
              (type === 'zip' ? !file || !repo.trim() : !path.trim())
            }
            onClick={save}
          >
            {progress ? '正在索引…' : '保存版本'}
          </B>
        </>
      }
    >
      {!initial && !git && (
        <Tabs
          names={['本地目录', 'ZIP 压缩包']}
          v={type === 'zip' ? 1 : 0}
          on={(i) => Y(i ? 'zip' : 'directory')}
        />
      )}
      {type === 'zip' ? (
        <label className="field">
          源码压缩包
          <input
            type="file"
            accept=".zip"
            onChange={(e) => {
              const f = e.target.files[0];
              if (!f || f.size > 20000000) {
                F(null);
                return tell('请选择 20 MB 以内的 ZIP 文件');
              }
              F(f);
              if (!repo) R(f.name.replace(/\.zip$/i, ''));
            }}
          />
        </label>
      ) : (
        <>
          <label className="field">
            {git ? 'Git 仓库本地目录' : '源码目录绝对路径'}
            <input
              value={path}
              readOnly={!!initial}
              placeholder="请输入项目目录的绝对路径"
              onChange={(e) => {
                P(e.target.value);
                C(null);
              }}
            />
          </label>
          {!initial && (
            <div className="line">
              <i />
              <B onClick={inspect} disabled={!path || busy}>
                检查目录
              </B>
            </div>
          )}
          {check && (
            <p>
              {check.commit
                ? check.branch + ' / ' + check.commit.slice(0, 12)
                : '普通本地目录'}
            </p>
          )}
          {type === 'git' && (
            <label className="field">
              分支、标签或提交号
              <input
                value={branch}
                onChange={(e) => Bn(e.target.value)}
                list="srcRefs"
              />
              <datalist id="srcRefs">
                {check?.branches.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </datalist>
            </label>
          )}
        </>
      )}
      <label className="field">
        源码名称
        <input
          value={repo}
          onChange={(e) => R(e.target.value)}
          placeholder="默认取目录名称"
        />
      </label>
      <div className="pair">
        <label className="field">
          版本名称
          <input
            value={version}
            onChange={(e) => N(e.target.value)}
            placeholder={
              'V' + (list('source').filter((a) => a.path === path).length + 1)
            }
          />
        </label>
        <label className="field">
          所属端
          <Sel
            options={['前端', '后端', '小程序', 'H5', '其他']}
            value={side}
            on={S}
          />
        </label>
      </div>
      <small>
        {type === 'git'
          ? '仅读取本地 Git 引用及已提交文件，不切换分支。'
          : '保存当前内容的只读快照。'}
        排除构建产物、凭据文件与超过 3 MB 的文件。
      </small>
    </Dialog>
  );
}
function SourceVersions({ versions, create, analyze, initialId }) {
  const { M, ws, nav } = use();
  const [id, T] = useState(initialId || versions[0].id),
    [q, Q] = useState(''),
    [code, C] = useState(),
    [name, N] = useState('');
  const x = find(versions, id);
  const current = useRef(0);
  const read = async (p) => {
    N(p);
    const n = ++current.current;
    C('正在读取…');
    try {
      const a = await api(ws, { op: 'sourceFile', id, path: p });
      if (current.current === n) C(a.text);
    } catch (e) {
      if (current.current === n) C(e.message);
    }
  };
  const rows = Object.keys(x.files).filter((p) =>
    p.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <Dialog
      wide
      title="版本记录"
      sub={sourceName(x)}
      close={() => M(null)}
      foot={
        <>
          <B onClick={() => create(x)}>保存版本</B>
          <B onClick={() => nav('变更影响', '', ws, { target: id })}>
            版本分析
          </B>
          <B primary onClick={() => analyze(x)}>
            分析需求
          </B>
        </>
      }
    >
      <div className="line">
        <Sel
          label="版本记录"
          options={versions}
          value={id}
          on={(v) => {
            current.current++;
            C(null);
            T(v);
          }}
        />
        <Query v={q} on={Q} placeholder="搜索文件路径" />
        <i />共 {rows.length} 个文件
      </div>
      <p>
        {x.path}　{x.commit?.slice(0, 12)}　{sourceStamp(x.updated)}
      </p>
      {code != null ? (
        <>
          <B link onClick={() => C(null)}>
            返回文件目录
          </B>
          　{name}
          <pre className="sc-preview">{code}</pre>
        </>
      ) : (
        <div className="sc-files">
          {rows.slice(0, 300).map((f) => (
            <B link key={f} onClick={() => read(f)}>
              {f}
            </B>
          ))}
          {rows.length > 300 && (
            <small>仅显示前 300 个匹配文件，请搜索缩小范围</small>
          )}
          {!rows.length && '未发现匹配文件'}
        </div>
      )}
    </Dialog>
  );
}
function SourceRepos() {
  const { list, M, nav, call, busy, ws, refresh, tell } = use();
  const all = list('source').slice().reverse();
  const [tab, A] = useState(0),
    [q, Q] = useState(''),
    [mode, Y] = useState(''),
    [status, S] = useState(''),
    [checked, C] = useState({}),
    [time, U] = useState(''),
    [n, N] = useState(0),
    [size, Z] = useState(10),
    [jump, J] = useState('');
  const groups = new Map();
  all.forEach((x) =>
    groups.set(sourceKey(x), [...(groups.get(sourceKey(x)) || []), x]),
  );
  const versions = [...groups.values()].map((arr) => arr[0]),
    active = versions.filter((x) => !x.archived);
  const state = (x) =>
    x.sourceType !== 'git'
      ? sourceMode(x)
      : !(x.id in checked)
        ? '尚未检查'
        : !checked[x.id]
          ? '连接失败'
          : checked[x.id] === x.commit
            ? '已同步'
            : '有更新';
  const rows = versions.filter(
    (x) =>
      !!x.archived === !!tab &&
      (!mode || sourceMode(x) === mode) &&
      (!status || state(x) === status) &&
      groups
        .get(sourceKey(x))
        .some((v) =>
          [sourceName(v), v.name, v.commit, v.path]
            .join(' ')
            .toLowerCase()
            .includes(q.toLowerCase()),
        ),
  );
  const create = (x) =>
    M(<SourceForm initial={x} git={x?.sourceType === 'git'} />);
  const analyze = (x) => nav('业务分析', x.id, ws, { source: 1 });
  const open = (x) =>
    M(
      <SourceVersions
        initialId={x.id}
        versions={groups.get(sourceKey(x))}
        create={create}
        analyze={analyze}
      />,
    );
  const initialKey = route().key;
  useEffect(() => {
    const item = find(all, initialKey);
    if (item) open(item);
  }, [initialKey]);
  const check = async () => {
    const a = await call({
      op: 'sourceCheck',
      ids: active.filter((x) => x.sourceType === 'git').map((x) => x.id),
    });
    if (a) {
      C(a);
      U(sourceStamp(new Date()));
      tell('已核对本地分支提交，未请求远程仓库');
    }
  };
  const max = Math.max(1, Math.ceil(rows.length / size));
  useEffect(() => N(0), [tab, q, mode, status, size]);
  useEffect(() => {
    if (n >= max) N(max - 1);
  }, [max, n]);
  const more = (x) =>
    M(
      <Dialog title={sourceName(x)} sub="源码管理" close={() => M(null)}>
        <div className="sc-actions">
          <B onClick={() => create(x)}>
            {x.sourceType === 'git'
              ? '同步本地分支'
              : x.sourceType === 'zip'
                ? '上传版本'
                : '目录快照'}
          </B>
          <B onClick={() => nav('变更影响', '', ws, { target: x.id })}>
            版本分析
          </B>
          <B
            disabled={busy}
            onClick={() =>
              call(
                {
                  op: 'sourceArchive',
                  id: x.id,
                  rev: x.rev,
                  archived: !x.archived,
                },
                () => M(null),
              )
            }
          >
            {x.archived ? '恢复来源' : '归档来源'}
          </B>
        </div>
      </Dialog>,
    );
  return (
    <div className="project-summary sc">
      <div className="line project-title">
        <h1>源码管理</h1>
        <i />
        <B onClick={() => M(<SourceForm git />)}>
          <GitBranch />
          绑定 Git 仓库
        </B>
        <B onClick={() => create()}>
          <Upload />
          上传源码
        </B>
        <B
          disabled={busy || !active.some((x) => x.sourceType === 'git')}
          onClick={check}
        >
          <RefreshCw />
          检查全部更新
        </B>
      </div>
      <section className="sc-lib">
        <div className="line sc-tabs">
          <Tabs
            names={[
              <>
                当前来源 <span>{active.length}</span>
              </>,
              '已归档',
            ]}
            v={tab}
            on={A}
          />
          <i />
          <small>
            <History /> 上次检查　{time || '尚未检查'}
          </small>
        </div>
        <div className="bar sc-filter">
          <Query v={q} on={Q} placeholder="搜索源码名称、版本号或提交号" />
          <Sel
            empty="全部接入方式"
            value={mode}
            on={Y}
            options={['Git 仓库', '本地目录', '手动上传']}
          />
          <Sel
            empty="全部同步状态"
            value={status}
            on={S}
            options={[
              '有更新',
              '连接失败',
              '已同步',
              '尚未检查',
              '手动上传',
              '本地目录',
            ]}
          />
          <i />
          <B link onClick={() => S('有更新')}>
            有更新　{active.filter((x) => state(x) === '有更新').length}
          </B>
          <B link onClick={() => S('连接失败')}>
            连接失败　{active.filter((x) => state(x) === '连接失败').length}
          </B>
          <B link aria-label="刷新" onClick={refresh}>
            <RefreshCw />
          </B>
        </div>
        <Table
          heads={[
            '源码名称',
            '分支',
            '本地版本',
            '远程提交',
            '同步状态',
            '本地更新时间',
            '操作',
          ]}
        >
          {rows.slice(n * size, n * size + size).map((x) => (
            <tr key={x.id}>
              <td>
                <div className="line">
                  <span className="sc-icon">
                    {x.sourceType === 'git' ? <GitBranch /> : <Layers />}
                  </span>
                  <div>
                    <B link onClick={() => open(x)}>
                      {sourceName(x)}
                    </B>
                    <small>{sourceMode(x)}</small>
                  </div>
                </div>
              </td>
              <td>{x.branch || '—'}</td>
              <td>
                <B link onClick={() => open(x)} title={x.commit}>
                  {x.name}
                </B>
              </td>
              <td title="仅读取本地 Git，不联网拉取">
                {x.branch?.startsWith('origin/')
                  ? checked[x.id]?.slice(0, 10) || x.commit.slice(0, 10)
                  : '—'}
              </td>
              <td>
                <span className={'sc-state s' + state(x)}>{state(x)}</span>
              </td>
              <td>{sourceStamp(x.updated)}</td>
              <td>
                <div className="line">
                  <B link onClick={() => open(x)}>
                    查看版本
                  </B>
                  <B link onClick={() => analyze(x)}>
                    分析需求
                  </B>
                  <B link onClick={() => more(x)}>
                    更多 <ChevronDown />
                  </B>
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <footer className="line">
          <span>共 {rows.length} 条</span>
          <i />
          <Sel
            label="每页条数"
            value={String(size)}
            on={(v) => Z(+v)}
            options={['10', '20', '50'].map((id) => ({
              id,
              name: id + ' 条/页',
            }))}
          />
          <B disabled={!n} onClick={() => N(n - 1)}>
            上一页
          </B>
          {n + 1} / {max}
          <B disabled={n + 1 >= max} onClick={() => N(n + 1)}>
            下一页
          </B>
          <input
            aria-label="页码"
            placeholder="页码"
            value={jump}
            onChange={(e) => J(e.target.value.replace(/\D/g, ''))}
          />
          <B disabled={+jump < 1 || +jump > max} onClick={() => N(+jump - 1)}>
            跳转
          </B>
        </footer>
      </section>
    </div>
  );
}
const scDiffType = (a, b, p) =>
  !a.files[p]
    ? '新增'
    : !b.files[p]
      ? '删除'
      : a.files[p] !== b.files[p]
        ? '修改'
        : '未改动';
function SourceFileDiff({ old, target, initial, checked, onCheck }) {
  const { ws } = use();
  const [name, N] = useState(initial || ''),
    [q, Q] = useState(''),
    [kind, K] = useState(''),
    [only, O] = useState(true),
    [wrap, W] = useState(true),
    [mode, Y] = useState('并排'),
    [expand, E] = useState(false),
    [full, F] = useState(false),
    [lines, L] = useState(),
    [error, Bad] = useState(''),
    [hunk, H] = useState(0),
    [tree, Z] = useState(false),
    [collapsed, collapse] = useState(false),
    [hidden, hide] = useState(false),
    [sync, setSync] = useState(true);
  const paths = React.useMemo(
    () =>
      [...new Set([...Object.keys(old.files), ...Object.keys(target.files)])]
        .sort()
        .map((path) => ({ path, type: scDiffType(old, target, path) })),
    [old, target],
  );
  const changed = paths.filter((x) => x.type !== '未改动');
  const group = paths.filter(
    (x) =>
      (!only || x.type !== '未改动') &&
      (!kind || x.type === kind) &&
      x.path.toLowerCase().includes(q.toLowerCase()),
  );
  const ix = Math.max(
      0,
      group.findIndex((x) => x.path === name),
    ),
    file = group[ix],
    path = file?.path;
  const container = useRef();
  useEffect(() => {
    let active = true;
    L(null);
    Bad('');
    H(0);
    E(false);
    if (path)
      api(ws, { op: 'sourceDiff', base: old.id, target: target.id, path })
        .then((r) => {
          if (active) L(r.lines);
        })
        .catch((e) => {
          if (active) Bad(e.message);
        });
    return () => {
      active = false;
    };
  }, [path, old.id, target.id, ws]);
  useEffect(() => {
    if (!full) return;
    const handler = (e) => {
      if (e.key === 'Escape') F(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [full]);
  const rows = lines || [],
    start = rows
      .map((x, i) =>
        x.kind !== 'equal' && (!i || rows[i - 1].kind === 'equal') ? i : -1,
      )
      .filter((i) => i >= 0);
  function move(index) {
    if (!start.length) return;
    const i = (index + start.length) % start.length;
    H(i);
    container.current
      ?.querySelectorAll('[data-line="' + start[i] + '"]')
      .forEach((el) => el.scrollIntoView({ block: 'center' }));
  }
  const cells = [];
  for (let i = 0; i < rows.length; ) {
    if (!expand && rows[i].kind === 'equal' && start.length) {
      let end = i + 1;
      while (end < rows.length && rows[end].kind === 'equal') end++;
      if (end - i > 9) {
        if (i) for (let j = i; j < i + 4; j++) cells.push(j);
        const gap = end - i - (i ? 4 : 0) - (end < rows.length ? 4 : 0);
        cells.push({ gap, at: i });
        for (let j = end - 4; j < end && end < rows.length; j++) cells.push(j);
        i = end;
        continue;
      }
    }
    cells.push(i++);
  }
  function renderCode(side) {
    return cells.map((i) =>
      typeof i === 'object' ? (
        <B key={'g' + i.at} onClick={() => E(true)}>
          展开未变更代码（剩余 {i.gap} 行）
        </B>
      ) : (
        <React.Fragment key={i}>
          {start.includes(i) && (
            <div className="sc-hunk">
              差异块 {start.indexOf(i) + 1} / {start.length}
            </div>
          )}
          <div data-line={i} className="sc-coderow">
            {side ? (
              col(rows[i], side)
            ) : (
              <>
                {col(rows[i], 'a')}
                {(mode === '并排' || rows[i].kind !== 'equal') &&
                  col(rows[i], 'b')}
              </>
            )}
          </div>
        </React.Fragment>
      ),
    );
  }
  const col = (r, side) => (
    <div
      key={side}
      className={'sc-codecell ' + (r.kind === 'equal' ? '' : side)}
    >
      <span>{r[side === 'a' ? 'left' : 'right']}</span>
      <code>
        {r.kind !== 'equal' && r[side === 'a' ? 'left' : 'right']
          ? side === 'a'
            ? '− '
            : '+ '
          : '  '}
        {r[side]}
      </code>
    </div>
  );
  const treeRows = (items, level = 0) => {
    const result = [],
      folders = new Map();
    items.forEach((x) => {
      const bits = x.path.split('/');
      if (bits.length <= level + 1) result.push(x);
      else {
        const part = bits[level];
        if (!folders.has(part)) folders.set(part, []);
        folders.get(part).push(x);
      }
    });
    return (
      <>
        {[...folders].map(([dir, children]) => (
          <details open={!collapsed} key={dir}>
            <summary>
              <Folder />
              {dir}
              <i />
              {children.length}
            </summary>
            {treeRows(children, level + 1)}
          </details>
        ))}
        {result.map((x) => (
          <B
            key={x.path}
            title={x.path}
            aria-current={x.path === path}
            onClick={() => N(x.path)}
          >
            <FileText />
            {x.path.split('/').at(-1)}
            <i />
            <span data-state={x.type}>
              {{ 新增: 'A', 删除: 'D', 修改: 'M' }[x.type]}
            </span>
          </B>
        ))}
      </>
    );
  };
  return (
    <div className={'sc-diff' + (full ? ' sc-full' : '')}>
      <div className="line sc-options">
        <Sel
          label="变更范围"
          value={kind}
          empty="排除环境与缓存等"
          on={K}
          options={['新增', '修改', '删除']}
        />
        <span>
          显示 <b>{group.length}</b> / {changed.length} 个变更
        </span>
        {['修改', '新增', '删除'].map((t) => (
          <B key={t} link onClick={() => K(kind === t ? '' : t)}>
            <span data-state={t}>{{ 新增: 'A', 删除: 'D', 修改: 'M' }[t]}</span>
            {t} {changed.filter((x) => x.type === t).length}
          </B>
        ))}
        <i />
        <B link onClick={() => Z(!tree)}>
          <CircleHelp />
          查看排除范围
        </B>
      </div>
      {tree && (
        <p>
          仅显示已收录的源码。未纳入凭据、依赖、构建产物、隐藏目录与超限文件。敏感行已隐藏。
        </p>
      )}
      <div className="sc-columns" data-hidden={hidden}>
        <section className="sc-tree" hidden={hidden}>
          <div className="line">
            <Folder />
            <h3>文件目录</h3>
            <i />
            <B
              link
              aria-label={collapsed ? '展开目录' : '收起目录'}
              title={collapsed ? '展开目录' : '收起目录'}
              onClick={() => collapse(!collapsed)}
            >
              {collapsed ? <ChevronRight /> : <ChevronDown />}
            </B>
            <B
              link
              title="隐藏目录"
              aria-label="隐藏目录"
              onClick={() => hide(true)}
            >
              <PanelLeft />
            </B>
          </div>
          <Query v={q} on={Q} placeholder="搜索文件名或路径" />
          <div className="line">
            <label>
              <input type="checkbox" checked={only} onChange={() => O(!only)} />{' '}
              仅显示变更
            </label>
            <i />
            <Sel
              label="文件类型"
              value={kind}
              on={K}
              empty="全部类型"
              options={['新增', '修改', '删除']}
            />
          </div>
          <div className="sc-directories" key={q + kind + only}>
            {treeRows(group.slice(0, 500))}
            {group.length > 500 && (
              <small>已展示前 500 项，请搜索缩小范围</small>
            )}
          </div>
        </section>
        <section className="sc-editor">
          <div className="line">
            {hidden && (
              <B
                link
                title="显示目录"
                aria-label="显示目录"
                onClick={() => hide(false)}
              >
                <PanelLeft />
              </B>
            )}
            <FileText />
            <strong title={path}>{path || '无匹配文件'}</strong>
            <i />
            {file && <span data-state={file.type}>{file.type}</span>}
            <strong className="sc-green">
              +{rows.filter((x) => x.kind !== 'equal' && x.right).length}
            </strong>
            <strong className="sc-red">
              −{rows.filter((x) => x.kind !== 'equal' && x.left).length}
            </strong>
            <Sel
              label="对比模式"
              value={mode}
              on={Y}
              options={['并排', '单列']}
            />
            <B link aria-pressed={wrap} onClick={() => W(!wrap)}>
              自动换行
            </B>
            <span>
              差异 {start.length ? hunk + 1 : 0} / {start.length}
            </span>
            <B
              link
              aria-label="上个差异"
              disabled={!start.length}
              onClick={() => move(hunk - 1)}
            >
              ∧
            </B>
            <B
              link
              aria-label="下个差异"
              disabled={!start.length}
              onClick={() => move(hunk + 1)}
            >
              ∨
            </B>
            <B onClick={() => F(!full)}>
              {full ? <Minimize /> : <Maximize />}
              {full ? '退出全屏' : '全屏'}
            </B>
          </div>
          <div className="sc-versions">
            {[old, target].map((s, i) => (
              <span key={i}>
                {i ? '目标' : '基线'}　<b>{s.name}</b>
                <i />
                {(s.commit || s.files[path] || '').slice(0, 12)}
              </span>
            ))}
          </div>
          <div
            className={
              'sc-lines ' +
              (wrap ? 'wrap ' : '') +
              (mode === '单列' ? 'single' : '')
            }
            ref={container}
          >
            {error ||
              (!path ? (
                '未发现文件差异'
              ) : !lines ? (
                '加载文件中…'
              ) : !sync && mode === '并排' ? (
                <div className="sc-separate">
                  <div>{renderCode('a')}</div>
                  <div>{renderCode('b')}</div>
                </div>
              ) : (
                renderCode()
              ))}
          </div>
          <div className="line sc-check">
            <details>
              <summary>
                核对记录 · {checked.includes(path) ? '已核对' : '未核对'}
              </summary>
              <p>
                {path || '无匹配文件'}　{checked.length} / {changed.length}{' '}
                个文件已核对
              </p>
            </details>
            <i />
            <B
              link
              disabled={
                !path ||
                !lines ||
                file?.type === '未改动' ||
                checked.includes(path)
              }
              onClick={() => onCheck(path)}
            >
              {checked.includes(path) ? '已核对' : '标为已核对'}
            </B>
          </div>
          <div className="line">
            {mode === '并排' && (
              <B link aria-pressed={sync} onClick={() => setSync(!sync)}>
                ↕ {sync ? '同步滚动' : '独立滚动'}
              </B>
            )}
            <i />
            <small>UTF-8</small>
            <i />
            <B link disabled={!ix} onClick={() => N(group[ix - 1].path)}>
              上一个文件
            </B>
            <B
              link
              disabled={ix >= group.length - 1}
              onClick={() => N(group[ix + 1].path)}
            >
              下一个文件
            </B>
          </div>
        </section>
      </div>
    </div>
  );
}
function SourceCompare({ all, targetId, baseId }) {
  const { M, nav, ws, call, busy } = use(),
    [target, T] = useState(targetId || all[0]?.id || ''),
    [base, Bs] = useState(baseId || ''),
    [ai, A] = useState(false);
  const a = find(all, base),
    z = find(all, target);
  const choices = all.map((x) => ({
    id: x.id,
    name: sourceName(x) + ' / ' + x.name + ' ' + (x.commit || '').slice(0, 8),
  }));
  const hint =
    !a || !z || base === target
      ? '选择两个不同的版本'
      : a.path !== z.path
        ? '请选择同一源码目录的两个版本'
        : !Object.keys({ ...a.files, ...z.files }).some(
              (x) => a.files[x] !== z.files[x],
            )
          ? '两个版本没有文件变化'
          : '';
  return (
    <Dialog
      title="新建版本分析"
      close={() => M(null)}
      foot={
        <>
          <B onClick={() => M(null)}>取消</B>
          <B
            primary
            disabled={busy || !!hint}
            onClick={() =>
              call({ op: 'sourceAnalyze', base, target, ai }, (x) =>
                nav('变更影响', x.id),
              )
            }
          >
            开始分析
          </B>
        </>
      }
    >
      <div className="bar sc-actions">
        <label className="field">
          基线版本
          <Sel
            label="基线版本"
            empty="选择版本"
            value={base}
            on={Bs}
            options={choices}
          />
        </label>
        <label className="field">
          目标版本
          <Sel
            label="目标版本"
            empty="选择版本"
            value={target}
            on={T}
            options={choices}
          />
        </label>
      </div>
      <label className="option">
        <input
          type="checkbox"
          checked={ai}
          onChange={(e) => A(e.target.checked)}
        />
        同步分析业务影响
      </label>
      <p>
        {hint ||
          (ai
            ? '将前 60 份文件的局部差异与测试点标题交给已配置的模型。'
            : '先在本地比较源码，确认后可继续分析业务影响。')}
      </p>
      {!all.length && (
        <B link onClick={() => nav('源码与版本')}>
          先添加源码
        </B>
      )}
    </Dialog>
  );
}
function RegressionEdit({ item, row, index, done }) {
  const { M, list, call, busy } = use(),
    [x, X] = useState({ priority: '中', ...row });
  const patch = (k, v) => X({ ...x, [k]: v });
  return (
    <Dialog
      title={row ? '编辑回归项' : '新增回归项'}
      close={() => M(null)}
      foot={
        <>
          <B onClick={() => M(null)}>取消</B>
          <B
            primary
            disabled={!x.name?.trim() || busy}
            onClick={() =>
              call(
                {
                  op: 'sourceUpdate',
                  id: item.id,
                  rev: item.rev,
                  index,
                  fields: x,
                },
                (a) => {
                  M(null);
                  done(a);
                },
              )
            }
          >
            保存
          </B>
        </>
      }
    >
      <label className="field">
        场景名称
        <input
          value={x.name || ''}
          onChange={(e) => patch('name', e.target.value)}
        />
      </label>
      <div className="pair">
        <label className="field">
          业务模块
          <input
            value={x.module || ''}
            onChange={(e) => patch('module', e.target.value)}
          />
        </label>
        <label className="field">
          优先级
          <Sel
            options={['高', '中', '低']}
            value={x.priority}
            on={(v) => patch('priority', v)}
          />
        </label>
      </div>
      <label className="field">
        关联正式测试点
        <Sel
          empty="未关联"
          value={x.point}
          options={list('point').filter(
            (p) => !p.review || p.review === '已采纳',
          )}
          on={(v) => patch('point', v)}
        />
      </label>
      {[
        ['text', '变更依据'],
        ['precondition', '前置条件'],
        ['intent', '操作意图'],
        ['expect', '业务预期'],
        ['question', '待确认问题'],
      ].map(([k, n]) => (
        <label className="field" key={k}>
          {n}
          <textarea
            style={{ minHeight: 58 }}
            value={x[k] || ''}
            onChange={(e) => patch(k, e.target.value)}
          />
        </label>
      ))}
    </Dialog>
  );
}
function RegressionPoint({ row, item }) {
  const { M, list, busy, call, nav, ws } = use();
  const [x, X] = useState({
    name: row.name,
    module: row.module || '',
    precondition: row.precondition || '',
    intent: row.intent || '',
    expect: row.expect || '',
    platform: 'Web',
    priority: row.priority || '中',
    basis: [item.name, row.path, row.text].filter(Boolean).join('\n'),
    req: '',
  });
  const patch = (k, v) => X({ ...x, [k]: v });
  return (
    <Dialog
      title="补充测试点"
      sub="回归清单"
      close={() => M(null)}
      foot={
        <>
          <B onClick={() => M(null)}>取消</B>
          <B
            primary
            disabled={
              busy || !x.name.trim() || !x.intent.trim() || !x.expect.trim()
            }
            onClick={() =>
              call(
                {
                  op: 'save',
                  item: {
                    ...x,
                    kind: 'point',
                    text: x.intent + '，预期' + x.expect,
                    review: '待审批',
                    state: '可验证',
                    impact: item.id,
                    impactRow: row.id,
                    sourceVersion: item.target,
                  },
                },
                () => nav('测试点审批', '', ws, { module: x.module }),
              )
            }
          >
            提交审批
          </B>
        </>
      }
    >
      <label className="field">
        关联需求
        <Sel
          empty="暂未关联"
          value={x.req}
          on={(v) => patch('req', v)}
          options={list('req').filter(
            (r) => !r.review || r.review === '已采纳',
          )}
        />
      </label>
      {[
        ['name', '名称'],
        ['module', '业务模块'],
        ['precondition', '前置条件'],
        ['intent', '操作意图'],
        ['expect', '业务预期'],
        ['basis', '需求依据'],
      ].map(([k, n]) => (
        <label className="field" key={k}>
          {n}
          <textarea
            style={{ minHeight: 56 }}
            value={x[k]}
            onChange={(e) => patch(k, e.target.value)}
          />
        </label>
      ))}
      <div className="pair">
        <Sel
          label="优先级"
          options={['高', '中', '低']}
          value={x.priority}
          on={(v) => patch('priority', v)}
        />
        <Sel
          label="适用端"
          options={['Web', '小程序', 'H5', '接口']}
          value={x.platform}
          on={(v) => patch('platform', v)}
        />
      </div>
    </Dialog>
  );
}
function Source() {
  const { page, item } = use();
  return page === '源码与版本' ? (
    <SourceRepos />
  ) : (
    <SourceReview key={[page, item?.id, route().target].join('|')} />
  );
}
function RegressionMatches({ plan, report, target, onPoint }) {
  const { M, nav, ws, d } = use();
  const frozen = !!route().snapshot;
  const [selection, pick] = useState(plan.groups[0]?.key || '');
  const group = plan.groups.find((g) => g.key === selection);
  const byId = new Map(d.rows.map((r) => [r.id, r]));
  const outdated = group && (
    byId.get(report.id)?.rev !== report.rev ||
    [group.env, group.login, ...group.scripts]
      .filter(Boolean)
      .some((r) => byId.get(r.id)?.rev !== r.rev || d.stale.includes(r.id))
  );
  const prepare = () => nav('测试套件', '', ws, {
    tab: 'edit',
    fromImpact: report.id,
    suiteName: '回归 ' + target.name,
    regressionEnv: group.env.id,
    regressionEnvRev: group.env.rev,
    regressionLogin: group.login?.id || '',
    regressionRevs: JSON.stringify(Object.fromEntries(group.scripts.map((s) => [s.id, s.rev]))),
    ids: group.scripts.map((s) => s.id).join(','),
  });
  return (
    <Dialog
      title="匹配依据"
      sub={report.name}
      wide
      close={() => M(null)}
      foot={
        <>
          <B onClick={() => M(null)}>关闭</B>
          {!frozen && group && (
            <B primary disabled={outdated} onClick={prepare}>
              编辑回归套件（{group.scripts.length}）
            </B>
          )}
        </>
      }
    >
      <p>{report.scope}</p>
      <p>当前筛选共 {plan.entries.length} 个回归项，匹配 {plan.count} 条正式用例。草稿、待复核和缺少执行环境的用例不参与组套。</p>
      {group && !frozen && (
        <label className="field">
          测试环境和登录状态
          <Sel
            label="测试环境和登录状态"
            options={plan.groups.map(({ key, env, login, scripts }) => ({
              id: key,
              name: [env.name, login?.name || '不复用登录态', scripts.length + ' 条用例'].join(' / '),
            }))}
            value={selection}
            on={pick}
          />
        </label>
      )}
      {outdated && <p role="alert">测试资料已变更，请关闭后重新查看匹配依据。</p>}
      <Table heads={['回归场景', '测试点', '当前环境的可用脚本']}>
        {plan.entries.map(({ row, scripts, state }) => {
          const chosen = scripts.filter((s) => group?.scripts.includes(s));
          return (
            <tr key={row.index}>
              <td>{row.name}</td>
              <td>{row.p ? <B link onClick={() => onPoint(row.p)}>{row.p.name}</B> : row.state}</td>
              <td>{chosen.length ? chosen.map((s) => (
                <div key={s.id}>{s.name}　v{s.rev}</div>
              )) : scripts.length ? '其他环境或登录状态' : state === '待复核' ? '待复核' : '暂无可用脚本'}</td>
            </tr>
          );
        })}
      </Table>
    </Dialog>
  );
}

function SourceReview() {
  const { page, item, list, d, ws, call, busy, nav, refresh, M, archive } =
    use();
  const sources = list('source').slice().reverse(),
    reports = list('impact')
      .filter((a) => a.target)
      .slice()
      .reverse();
  const reg = page === '回归清单',
    report =
      item?.kind === 'impact'
        ? item
        : reports.find((a) => a.base) || reports[0],
    old = find(sources, report?.base),
    target = find(sources, report?.target);
  const [tab, A] = useState(0),
    [fold, F] = useState(false),
    [words, W] = useState(''),
    [idx, I] = useState(0),
    [path, P] = useState(''),
    [module, U] = useState(''),
    [priority, H] = useState(''),
    [delta, D] = useState(''),
    [sort, Z] = useState(true),
    [expanded, E] = useState({}),
    [n, N] = useState(0),
    [size, resize] = useState(10);
  const open = (r) => {
    A(r);
    W('');
    I(0);
    U('');
    H('');
    D('');
    F(!reg && r === 2);
    N(0);
  };
  useEffect(() => N(0), [words, priority, module, delta, tab]);
  useEffect(() => {
    if (route().target && !reg)
      M(<SourceCompare all={sources} targetId={route().target} />);
  }, []);
  const ready = !!(report && old && target);
  const files = ready
    ? Object.keys({ ...old.files, ...target.files }).filter(
        (p) => old.files[p] !== target.files[p],
      )
    : [];
  const checked = report?.checked || [];
  const points = list('point'),
    formal = points.filter(
      (x) => (x.review || '已采纳') === '已采纳' && !d.stale.includes(x.id),
    );
  const rows = (report?.report || []).map((r, index) => {
    const linked = points.find(
      (x) =>
        x.impact === report.id &&
        x.impactRow === r.id &&
        r.id &&
        x.review !== '退回',
    );
    const p = find(formal, r.point) || find(formal, linked?.id);
    const state = p
      ? '已关联测试点'
      : r.pending || linked || r.point
        ? '待确认'
        : '覆盖缺口';
    return {
      ...r,
      index,
      p,
      linked,
      state,
      name: r.name || p?.name || '历史回归建议',
      module: r.module || p?.module || '未指定模块',
      priority: r.priority || '中',
    };
  });
  const linkedScript = (point) => {
    const links = list('script').filter(
      (s) => !d.stale.includes(s.id) &&
        [s.point, ...(s.points || [])].includes(point.id),
    );
    return links.find((s) => !s.draft) || links[0];
  };
  const showPoint = (x) =>
    M(<PointDetail x={x} edit={() => M(<PointEditor initial={x} />)} />);
  const openScript = (point) => {
    const existing = linkedScript(point);
    if (existing) return nav('自动化用例', existing.id);
    call(
      {
        op: 'save',
        item: {
          kind: 'script',
          name: point.name,
          module: point.module,
          origin: '模块测试点',
          point: point.id,
          expect: pointExpect(point),
          draft: true,
          steps: [],
        },
      },
      (v) => nav('自动化用例', v.id),
    );
  };
  const parts = reg
    ? [
        rows,
        ...['覆盖缺口', '待确认', '已关联测试点'].map((t) =>
          rows.filter((x) => x.state === t),
        ),
      ]
    : [
        rows.filter((x) => x.path || x.delta),
        rows.filter((x) => x.text && !x.pending),
        files,
        rows.filter((x) => x.question),
      ];
  const labels = reg
    ? ['全部', '覆盖缺口', '待确认', '已关联测试点']
    : ['功能变化', '业务影响', '文件差异', '待确认问题'];
  const top = reg
    ? ['回归项', '覆盖缺口', '待确认', '已关联测试点']
    : ['功能变化', '业务影响', '回归场景', '待确认问题'];
  const cards = reg ? parts : [parts[0], parts[1], rows, parts[3]];
  const current =
    !reg && tab === 2
      ? []
      : parts[tab].filter(
          (r) =>
            (!priority || r.priority === priority) &&
            (!module || r.module === module) &&
            (!delta || r.delta === delta) &&
            [r.name, r.module, r.text, r.path, r.p?.name]
              .join(' ')
              .toLowerCase()
              .includes(words.toLowerCase()),
        );
  if (reg)
    current.sort(
      (a, b) =>
        ('高中低'.indexOf(a.priority) - '高中低'.indexOf(b.priority)) *
        (sort ? 1 : -1),
    );
  const visible = current.slice(n * size, (n + 1) * size),
    row = visible.find((x) => x.index === idx) || visible[0];
  const compare = () =>
    M(<SourceCompare all={sources} targetId={target?.id} />);
  const edit = (r) =>
    M(
      <RegressionEdit
        item={report}
        row={r}
        index={r?.index}
        done={() => open(0)}
      />,
    );
  const jump = (f) => {
    P(f);
    open(2);
  };
  const analyze = () =>
    M(
      <Dialog
        title={reg ? '生成回归建议' : '分析业务影响'}
        close={() => M(null)}
        foot={
          <>
            <B onClick={() => M(null)}>取消</B>
            <B
              primary
              disabled={busy}
              onClick={() =>
                call(
                  {
                    op: 'sourceAnalyze',
                    base: old.id,
                    target: target.id,
                    replace: report.id,
                    rev: report.rev,
                    ai: true,
                  },
                  () => {
                    M(null);
                    open(0);
                  },
                )
              }
            >
              开始分析
            </B>
          </>
        }
      >
        将前 60
        份文件的局部差异与测试点标题交给已配置的模型。重新整理分析建议，保留手动维护的回归项与原版分析记录。
      </Dialog>,
    );
  const plan = reg && ready ? regressionPlan(current, d) : null;
  const evidence = () => M(reg ? (
    <RegressionMatches plan={plan} report={report} target={target} onPoint={showPoint} />
  ) : (
    <Dialog title="核对记录" close={() => M(null)}>
      <p>{report.scope}</p>
      <p>已核对 {checked.length} / {files.length} 个文件。</p>
      {checked.map((f) => <p key={f}>{f}</p>)}
    </Dialog>
  ));
  const overview = (
    <section className="sc-summary">
      <div>
        {cards.map((a, i) => {
          const Icon = (
            reg
              ? [ClipboardCheck, Target, CircleHelp, Check]
              : [Layers, Network, ListChecks, CircleHelp]
          )[i];
          return (
            <B
              link
              key={i}
              onClick={() => {
                if (!reg && i === 2) return nav('回归清单', report.id);
                open(i);
              }}
            >
              <span>
                <Icon />
              </span>
              <div>
                {top[i]}
                <div>
                  <strong>{a.length}</strong>
                  {reg || i === 2
                    ? '高优先级 ' + a.filter((x) => x.priority === '高').length
                    : i === 0
                      ? '新增 ' + a.filter((x) => x.delta === '新增').length
                      : i === 1
                        ? '条影响路径'
                        : '项待核实'}
                </div>
              </div>
            </B>
          );
        })}
      </div>
      <div className="line">
        <Info />
        {reg
          ? '快照含 ' +
            formal.length +
            ' 条正式测试点。覆盖状态反映测试点匹配情况，不代表测试执行结果。'
          : files.length +
            ' 个变更文件，已逐项核对 ' +
            checked.length +
            ' 个，未逐项登记 ' +
            (files.length - checked.length) +
            ' 个。'}
        <i />
        {plan?.count > 0 && !route().snapshot && (
          <B link onClick={evidence}>
            生成回归套件（{plan.count}）
          </B>
        )}
        <B link onClick={evidence}>
          {reg ? '查看匹配依据' : '查看核对记录'}
          <ChevronRight />
        </B>
      </div>
    </section>
  );
  return (
    <div className="project-summary sc">
      <div className="line project-title">
        <h1>{labelOf(page)}</h1>
        <i />
        <B disabled={!ready || busy} onClick={analyze}>
          {reg ? <Sparkles /> : <Play />}
          {reg ? '生成回归建议' : '分析业务影响'}
        </B>
        <B onClick={reg && ready ? () => edit() : compare}>
          <Plus />
          {reg && ready ? '新增回归项' : '新建版本分析'}
        </B>
      </div>
      <div className="line sc-scope">
        <GitBranch />
        <Sel
          label="版本分析记录"
          value={report?.id}
          empty={!report ? '选择分析记录' : undefined}
          options={reports.map((r) => ({
            id: r.id,
            name: r.name + ' · ' + date(r.updated),
          }))}
          on={(id) => nav(page, id)}
        />
        <B link aria-label="刷新" onClick={refresh}>
          <RefreshCw />
        </B>
        <Sel
          label="变更范围"
          value={delta}
          empty="新增功能 · 全部变更"
          options={['新增', '修改', '删除', '补充']}
          on={D}
        />
        <i />
        {report && (
          <>
            <small>比较于 {sourceStamp(report.updated)}</small>
            <B link onClick={() => archive(report, () => nav(page))}>
              删除
            </B>
          </>
        )}
      </div>
      {!ready && report ? (
        <section className="sc-detail">
          <h2>{report.name}</h2>
          <p>{report.scope}</p>
          <p>
            历史记录未保存完整的两个版本。可保留此报告，另选两个快照进行比较。
          </p>
          {(report.report || []).map((r, i) => (
            <p key={i}>
              {r.name || find(points, r.point)?.name}　{r.text}
            </p>
          ))}
          <B onClick={compare}>新建版本分析</B>
        </section>
      ) : !ready ? (
        <section className="empty">
          <GitBranch />
          <h3>选择两个不同的版本</h3>
          <p>请先在源码管理中保存两个版本，再选择基线与目标进行比较。</p>
          <div className="line">
            <B onClick={() => nav('源码与版本')}>源码管理</B>
            <B disabled={sources.length < 2} onClick={compare}>
              新建版本分析
            </B>
          </div>
        </section>
      ) : (
        <>
          {!fold && overview}
          <div className="line sc-tabs">
            <Tabs
              names={labels.map((l, i) => l + ' ' + parts[i].length)}
              v={tab}
              on={open}
            />
            <i />
            {fold && (
              <>
                <B link onClick={evidence}>
                  查看核对记录
                </B>
                <B link onClick={() => F(false)}>
                  <ChevronDown />
                  展开分析概览
                </B>
              </>
            )}
          </div>
          {!reg && tab === 2 ? (
            <SourceFileDiff
              old={old}
              target={target}
              initial={path}
              checked={checked}
              onCheck={(f) =>
                call({
                  op: 'sourceUpdate',
                  id: report.id,
                  rev: report.rev,
                  check: f,
                })
              }
            />
          ) : (
            <div className={'sc-body ' + (reg ? 'reg' : '')}>
              <section>
                <div className="line sc-quick">
                  <Query
                    v={words}
                    on={W}
                    placeholder={
                      reg ? '搜索场景、模块或测试点' : '搜索功能、接口或文件'
                    }
                  />
                  {reg ? (
                    <>
                      <Sel
                        empty="全部优先级"
                        options={['高', '中', '低']}
                        value={priority}
                        on={H}
                      />
                      <Sel
                        empty="全部模块"
                        options={[...new Set(rows.map((r) => r.module))]}
                        value={module}
                        on={U}
                      />
                      <B link onClick={() => Z(!sort)}>
                        优先级 {sort ? '↓' : '↑'}
                      </B>
                    </>
                  ) : (
                    <Sel
                      label="变化类型"
                      empty="全部类型"
                      value={delta}
                      on={D}
                      options={['新增', '修改', '删除', '补充']}
                    />
                  )}
                </div>
                <Table
                  heads={
                    reg
                      ? ['优先级', '业务范围', '需要验证的场景', '覆盖状态', '']
                      : ['功能名称', '影响', '场景']
                  }
                >
                  {visible.map((r) => (
                    <tr
                      key={r.index}
                      aria-selected={row?.index === r.index}
                      onClick={() => I(r.index)}
                    >
                      {reg ? (
                        <>
                          <td>
                            <span data-state={r.priority}>{r.priority}</span>
                          </td>
                          <td>{r.module}</td>
                          <td>
                            <B link onClick={() => I(r.index)}>
                              {r.name}
                            </B>
                          </td>
                          <td>
                            <span className={'sc-state s' + r.state}>
                              {r.state}
                            </span>
                          </td>
                          <td>
                            <ChevronRight />
                          </td>
                        </>
                      ) : (
                        <>
                          <td>
                            <div className="line">
                              <span data-state={r.delta}>
                                {r.delta || '待确认'}
                              </span>
                              <B link onClick={() => I(r.index)}>
                                {r.name}
                              </B>
                            </div>
                          </td>
                          <td>{r.pending ? 0 : 1}</td>
                          <td>{r.p ? 1 : 0}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </Table>
                <Pager
                  rows={current}
                  n={n}
                  set={N}
                  size={size}
                  resize={resize}
                />
              </section>
              <section className="sc-detail">
                {!row ? (
                  <p>当前没有符合条件的条目。</p>
                ) : (
                  <>
                    <div className="line">
                      <h2>{row.name}</h2>
                      <i />
                      {reg ? (
                        <>
                          <B link onClick={() => edit(row)}>
                            编辑
                          </B>
                          <B
                            link
                            onClick={async () => {
                              if (await confirmAction('删除此回归项？'))
                                call({
                                  op: 'sourceUpdate',
                                  id: report.id,
                                  rev: report.rev,
                                  index: row.index,
                                  remove: true,
                                });
                            }}
                          >
                            删除
                          </B>
                        </>
                      ) : (
                        <span data-state={row.delta}>{row.delta}</span>
                      )}
                    </div>
                    {reg ? (
                      <>
                        <div className="line">
                          <span data-state={row.priority}>
                            {row.priority}优先级
                          </span>
                          <span data-state={row.state}>{row.state}</span>
                          {row.module}
                        </div>
                        <h4>
                          {row.p
                            ? '匹配依据'
                            : row.linked
                              ? '待确认原因'
                              : '缺口原因'}
                        </h4>
                        <p>
                          {row.text || row.path}{' '}
                          {row.p?.name || row.question || '尚无关联测试点。'}
                        </p>
                        {row.p ? (
                          <>
                            <B onClick={() => showPoint(row.p)}>
                              查看测试点
                            </B>{' '}
                            <B
                              disabled={busy}
                              onClick={() => openScript(row.p)}
                            >
                              {linkedScript(row.p)
                                ? '查看 Web 用例'
                                : '设计 Web 用例'}
                            </B>
                          </>
                        ) : row.linked ? (
                          <B
                            onClick={() =>
                              nav(
                                d.stale.includes(row.linked.id)
                                  ? '变更复核'
                                  : '测试点审批',
                              )
                            }
                          >
                            查看审批
                          </B>
                        ) : (
                          <B
                            disabled={!row.id}
                            onClick={() =>
                              M(<RegressionPoint row={row} item={report} />)
                            }
                          >
                            <Plus />
                            补充测试点
                          </B>
                        )}
                        {[
                          ['前置条件', row.precondition],
                          ['操作意图', row.intent],
                          ['业务预期', row.expect],
                        ].map(([h, t]) => (
                          <React.Fragment key={h}>
                            <h4>{h}</h4>
                            <p>{t || '待补充'}</p>
                          </React.Fragment>
                        ))}
                        <B link onClick={() => nav('变更影响', report.id)}>
                          查看版本分析
                        </B>
                      </>
                    ) : (
                      <>
                        <details>
                          <summary>
                            适用条件与实现路径 · {row.path ? '1' : '0'}{' '}
                            个关联文件
                          </summary>
                          <p>{row.path || '暂无已核对文件'}</p>
                        </details>
                        {tab === 1 && (
                          <>
                            <h4>业务影响</h4>
                            <p>{row.text}</p>
                          </>
                        )}
                        {tab === 3 && (
                          <>
                            <h4>待确认问题</h4>
                            <p>{row.question}</p>
                          </>
                        )}
                        <h4>版本行为对比</h4>
                        {[
                          ['基线', row.before],
                          ['目标', row.after],
                        ].map(([label, v]) => (
                          <div className="sc-change" key={label}>
                            <b>{label}</b>
                            <div>
                              <p
                                className={
                                  expanded[row.index + label] ? '' : 'clamp'
                                }
                              >
                                {v || '待确认'}
                              </p>
                              {v?.length > 95 && (
                                <B
                                  link
                                  onClick={() =>
                                    E({
                                      ...expanded,
                                      [row.index + label]:
                                        !expanded[row.index + label],
                                    })
                                  }
                                >
                                  {expanded[row.index + label]
                                    ? '收起'
                                    : '展开全文'}
                                </B>
                              )}
                            </div>
                          </div>
                        ))}
                        <div className="line">
                          <h4>代码依据</h4>
                          <i />
                          <B link onClick={() => jump(row.path)}>
                            查看全部 {files.length} 个文件
                          </B>
                        </div>
                        {row.path && (
                          <B onClick={() => jump(row.path)}>
                            <FileText />
                            {row.path.split('/').at(-1)}
                          </B>
                        )}
                        <B link onClick={() => nav('回归清单', report.id)}>
                          查看回归清单
                        </B>
                      </>
                    )}
                  </>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Vars({ rows = [], on, typed = false, add = '添加变量' }) {
  return (
    <>
      {rows.map((x, i) => (
        <div className="line vars" key={i}>
          {(typed ? ['key', 'type', 'value'] : ['key', 'value']).map((f, j) => {
            const change = (t) =>
              on(rows.map((v, n) => (n === i ? { ...v, [f]: t } : v)));
            return (
              <label key={f}>
                {typed ? '数据 ' + (i + 1) + ' ' : ''}
                {{ key: '名称', type: '类型', value: '值' }[f]}
                {f === 'type' ? (
                  <Sel
                    value={x.type || '文本'}
                    options={['文本', '数字', '布尔']}
                    on={change}
                  />
                ) : (
                  <input
                    type={
                      f === 'value' && x.type === '数字' ? 'number' : 'text'
                    }
                    value={x[f]}
                    onChange={(e) => change(e.target.value)}
                  />
                )}
                {typed && f === 'key' && (
                  <small>
                    <code>{'${input.' + (x.key || '名称') + '}'}</code>
                  </small>
                )}
              </label>
            );
          })}
          <B onClick={() => on(rows.filter((_, n) => n !== i))}>删除</B>
        </div>
      ))}
      <B onClick={() => on([...rows, { key: '', value: '' }])}>
        <Plus />
        {add}
      </B>
    </>
  );
}
function Environment() {
  const { item, list, call, nav, archive, busy, M, tell } = use(),
    [x, X] = useState({
      name: '',
      url: '',
      kind: 'env',
      variables: [],
      ...item,
    }),
    [q, Q] = useState(''),
    [tab, A] = useState(0),
    [size, resize] = useState(10),
    [n, N] = useState(0);
  const [extra] = useState(
    () =>
      route().key !== 'new' &&
      new URLSearchParams(location.hash.split('?')[1]).get('append') === '1',
  );
  useEffect(() => {
    if (item && extra) {
      X((x) => ({ ...x, variables: [...x.variables, { key: '', value: '' }] }));
      requestAnimationFrame(() =>
        document
          .querySelector('.editpage .vars:nth-last-of-type(1) input')
          ?.focus(),
      );
    }
  }, [extra, item?.id]);
  const file = useRef(),
    rows = list('env').filter((x) =>
      [x.name, x.url, x.text]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    );
  const load = async (e) => {
    try {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 1024 * 1024) throw Error('环境文件需小于 1 MB');
      const data = JSON.parse(await file.text());
      if (
        !Array.isArray(data.variables) ||
        typeof data.name !== 'string' ||
        typeof data.url !== 'string' ||
        !data.variables.every(
          (v) =>
            v &&
            typeof v.key === 'string' &&
            publicField(v.key) &&
            ['string', 'boolean', 'number'].includes(typeof v.value),
        )
      )
        throw Error('请检查环境名称、地址及普通测试数据');
      await call(
        {
          op: 'save',
          item: {
            kind: 'env',
            name: data.name,
            url: data.url,
            text: typeof data.text === 'string' ? data.text : '',
            variables: data.variables.map(({ key, type, value }) => ({
              key,
              type: ['数字', '布尔'].includes(type) ? type : '文本',
              value: String(value),
            })),
          },
        },
        () => {
          Q('');
          N(0);
          tell('环境导入成功');
        },
      );
    } catch (err) {
      tell(
        err instanceof SyntaxError ? '文件内容不是有效的 JSON' : err.message,
      );
    } finally {
      e.target.value = '';
    }
  };
  if (item || route().key === 'new')
    return (
      <div className="editpage">
        <Header
          title={x.name || '新建环境'}
          eng={'测试环境 · v' + (x.rev || 1)}
        >
          <B onClick={() => nav('环境配置')}>
            <ArrowLeft />
            返回环境列表
          </B>
        </Header>
        <Tabs names={['站点与数据', '环境详情与文件']} v={tab} on={A} />
        {tab ? (
          <section>
            <pre>{x.url}</pre>
            <B
              onClick={() =>
                saveFile(
                  'environment.json',
                  JSON.stringify(
                    {
                      name: x.name,
                      url: x.url,
                      text: x.text,
                      variables: x.variables,
                    },
                    null,
                    2,
                  ),
                )
              }
            >
              导出环境
            </B>{' '}
            {item && (
              <B onClick={() => archive(item, () => nav('环境配置'))}>
                删除环境
              </B>
            )}
          </section>
        ) : (
          <>
            <div className="pair">
              <label>
                名称
                <input
                  value={x.name}
                  onChange={(e) => X({ ...x, name: e.target.value })}
                />
              </label>
              <label>
                站点地址
                <input
                  placeholder="https://example.com 或本地 HTML 绝对路径"
                  value={x.url}
                  onChange={(e) => X({ ...x, url: e.target.value })}
                />
              </label>
            </div>
            <label className="field">
              说明
              <textarea
                rows={3}
                value={x.text || ''}
                onChange={(e) => X({ ...x, text: e.target.value })}
              />
            </label>
            <h3>环境测试数据</h3>
            <p>
              步骤中使用 {'${input.名称}'} 引用，回放输入参数优先。
              <br />
              仅填写普通测试数据，登录凭证通过登录状态录制。
            </p>
            <Vars
              typed
              rows={x.variables}
              on={(v) => X({ ...x, variables: v })}
            />
          </>
        )}
        <footer>
          <B
            primary
            disabled={!x.name || !x.url || busy}
            onClick={() => call({ op: 'save', item: x }, () => nav('环境配置'))}
          >
            保存环境
          </B>
        </footer>
      </div>
    );
  return (
    <div className="wo p2-environments">
      <Header title="环境配置">
        <B primary onClick={() => nav('环境配置', 'new')}>
          <Plus />
          新建环境
        </B>
      </Header>
      <section className="casepanel">
        <header>
          <h3>环境列表 · {list('env').length}</h3>
          <B onClick={() => file.current.click()}>文件导入</B>
          <input type="file" ref={file} hidden onChange={load} accept=".json" />
        </header>
        <div className="bar">
          <Query
            v={q}
            on={(v) => {
              Q(v);
              N(0);
            }}
            placeholder="搜索测试环境"
          />
          <B onClick={() => Q('')}>重置筛选</B>
        </div>
        <Table heads={['环境名称', '基础地址', '测试数据', '操作']}>
          {rows.slice(n * size, (n + 1) * size).map((x) => (
            <tr key={x.id}>
              <td>
                <B link onClick={() => nav('环境配置', x.id)}>
                  {x.name}
                </B>
              </td>
              <td>{x.url}</td>
              <td>{x.variables?.length || 0} 项</td>
              <td>
                <B link onClick={() => nav('环境配置', x.id)}>
                  编辑
                </B>
                <B
                  link
                  onClick={() => {
                    nav('环境配置', x.id, undefined, { append: '1' });
                  }}
                >
                  添加数据
                </B>
              </td>
            </tr>
          ))}
        </Table>
        <Pager rows={rows} n={n} set={N} size={size} resize={resize} />
      </section>
      <section>
        <h3>环境资源</h3>
        <p>
          <B onClick={() => M(<LoginDialog record />)}>录制登录状态</B>
          <B onClick={() => nav('登录状态')}>登录状态</B>{' '}
          <B onClick={() => nav('公共流程')}>公共流程</B>
        </p>
      </section>
    </div>
  );
}
function Capture({ point, flow = false, manual = false, addFlow }) {
  const { list, call, M, nav, busy, tell, d } = use(),
    envs = list('env'),
    [login, L] = useState(''),
    [name, N] = useState(point?.name || ''),
    [env, E] = useState(point?.env || envs[0]?.id || ''),
    [goal, G] = useState(point?.expect || ''),
    [ai, A] = useState(!manual),
    [ready, T] = useState('');
  const eligible = list('point').filter((p) => autoPointReady(p, d));
  const [selected, choose] = useState(find(eligible, point?.point)?.id || '');
  const activeGoal =
    selected && !flow ? autoExpectation(find(eligible, selected) || {}) : goal;
  const remote = siteEnvs(list).some((x) => x.id === env);
  const accounts = list('login')
    .filter((x) => x.env === env && usable(x) && !x.occupied)
    .map((x) => ({ ...x, name: [x.name, x.role].filter(Boolean).join(' · ') }));
  const unavailable = remote && !find(accounts, login);
  useEffect(() => T(''), [env, login, goal, name, ai, selected]);
  const prepare = () => {
    if (!env) return T('请先在环境配置中添加对应站点');
    if (unavailable) return T('请选择当前环境可复用的登录状态');
    if (!name.trim()) return T('请填写任务名称');
    if (ai && !activeGoal.trim()) return T('请填写操作与预期');
    if (remote) {
      return call(
        { op: 'sessionPrepare', item: find(list('login'), login) },
        (r) => T('已配置环境和任务。' + r.message),
      );
    }
    T('已配置环境和任务');
  };
  const start = async () =>
    call(
      {
        op: ai ? (flow ? 'generate' : 'autonomous') : 'capture',
        env,
        name,
        goal: activeGoal,
        visible: !ai,

        ttl: 5,
        ...(flow
          ? { asFlow: true }
          : {
              caseRecord: true,
              record: ai && !remote,
              ids: ai && selected ? [selected] : [],
            }),
        login: remote ? login : '',

        point: selected,
      },
      () => {
        M(null);
        if (!ai) tell('请在录制浏览器中完成操作，完成后可在这里查看记录');
        if (!flow) nav('自动化用例', '', d.ws, { tab: 'record' });
      },
    );
  return (
    <Dialog
      title={
        flow ? (ai ? 'AI 录制' : '手动录制') : ai ? 'AI 录制生成' : '手动录制'
      }
      sub={flow ? '公共流程' : '自动化用例'}
      close={() => M(null)}
      foot={
        <>
          {flow && !ai && (
            <B link onClick={addFlow}>
              新建公共流程
            </B>
          )}
          <B onClick={() => M(null)}>取消</B>
          <B disabled={busy} onClick={prepare}>
            检查准备情况
          </B>
          <B
            primary
            disabled={
              busy ||
              !!d.active ||
              !name.trim() ||
              unavailable ||
              !env ||
              (ai && !activeGoal.trim())
            }
            onClick={start}
          >
            {ai ? '开始生成' : '打开录制浏览器'}
          </B>
        </>
      }
    >
      <div className="segments">
        <button aria-selected={ai} onClick={() => A(true)}>
          AI 录制
        </button>
        <button aria-selected={!ai} onClick={() => A(false)}>
          手动录制
        </button>
      </div>
      {!flow && ai && (
        <label className="field">
          关联测试点
          <Sel
            label="关联测试点"
            empty="直接输入业务目标"
            value={selected}
            options={eligible}
            on={(id) => {
              choose(id);
              const p = find(eligible, id);
              N(p?.name || '');
              G(p ? autoExpectation(p) : '');
            }}
          />
        </label>
      )}
      <label className="field">
        任务名称
        <input value={name} onChange={(e) => N(e.target.value)} />
      </label>
      <label className="field">
        运行环境
        <Sel
          empty="选择测试环境"
          options={envs}
          value={env}
          on={(v) => {
            E(v);
            L('');
            T('');
          }}
        />
      </label>
      {!envs.length && (
        <B link onClick={() => nav('环境配置', 'new')}>
          请先添加测试环境
        </B>
      )}
      {remote && (
        <>
          <label className="field">
            登录状态
            <Sel
              label="登录状态"
              empty="选择登录状态"
              options={accounts}
              value={login}
              on={L}
            />
          </label>
          {!accounts.length && (
            <B link onClick={() => nav('登录状态')}>
              请先录制或检查该环境的登录状态
            </B>
          )}
          <p>
            {ai && !flow
              ? '仅在授权测试站执行只读操作。'
              : ai
                ? '测试站仅支持当前页可见性断言。请列出登录后应显示的菜单或标题原文，不要填写敏感信息。'
                : '点选当前页菜单、标题或表头以录制只读断言。完成后点击右上角「完成录制」。'}
          </p>
        </>
      )}
      <p role="status">{ready}</p>{' '}
      {ai ? (
        <label className="field">
          业务操作与预期
          <textarea
            value={activeGoal}
            readOnly={!!selected && !flow}
            maxLength={flow && remote ? 600 : 2500}
            placeholder={
              remote && flow
                ? '如 登录后可见“系统管理”“工作台”'
                : '例如，搜索蓝牙耳机，检查结果中的商品名称'
            }
            onChange={(e) => G(e.target.value)}
          />
        </label>
      ) : (
        !remote && (
          <div className="notice">
            在新窗口中录制操作。可从顶部选择检查方式，再点页面元素添加断言。点“完成录制”后在
            {flow ? '公共流程' : '历史草稿'}中补充断言。
          </div>
        )
      )}
    </Dialog>
  );
}
const factorTypes = [
  '账号密码',
  '图形验证码',
  '短信验证码',
  '动态口令',
  '扫码确认',
];
const siteEnvs = (list) => list('env').filter((x) => /^https?:/.test(x.url));
const usable = (x) => x.health === '检查通过' && x.expires > Date.now();
const sessionStatus = (x) =>
  x.expires && x.expires <= Date.now() ? '已过期' : x.health || '未录制';
function FactorEditor({ initial, done }) {
  const { list, M, busy, call } = use(),
    sites = siteEnvs(list);
  const [x, set] = useState(
    initial || {
      env: sites[0]?.id || '',
      type: factorTypes[0],
      name: '',
      enabled: true,
    },
  );
  const linked = list('login').filter((y) => y.factors?.includes(x.id));
  const patch = (kv) => set({ ...x, ...kv });
  const close = () => M(null);
  return (
    <Dialog
      title={x.id ? '编辑认证因子' : '新建认证因子'}
      sub="登录状态"
      close={close}
      foot={
        <>
          <B onClick={close}>取消</B>
          <B
            primary
            disabled={!x.name.trim() || !x.env || busy}
            onClick={() =>
              call({ op: 'factorSave', item: x }, () => {
                close();
                done();
              })
            }
          >
            保存因子
          </B>
        </>
      }
    >
      <label className="field">
        因子名称
        <input
          autoFocus
          maxLength={60}
          value={x.name}
          onChange={(e) => patch({ name: e.target.value })}
          placeholder="如 后台图形验证码"
        />
      </label>
      <div className="pair">
        <label>
          测试环境
          <Sel
            disabled={!!linked.length}
            value={x.env}
            options={sites}
            on={(env) => patch({ env })}
          />
        </label>
        <label>
          认证类型
          <Sel
            disabled={!!linked.length}
            value={x.type}
            options={factorTypes}
            on={(type) => patch({ type })}
          />
        </label>
      </div>
      <label>
        <input
          type="checkbox"
          disabled={!!linked.length}
          checked={x.enabled}
          onChange={(e) => patch({ enabled: e.target.checked })}
        />{' '}
        启用因子
      </label>
      <p>
        录制登录状态时会提示完成该项验证。只保存验证方式，请在测试站输入实际凭证。
      </p>
      {!sites.length && <p>请先在环境配置添加后台测试站。</p>}
      {!!linked.length && (
        <p>
          已关联 {linked.map((l) => l.name).join('、')}
          。解除关联后可停用或更换类型。
        </p>
      )}
    </Dialog>
  );
}
const isLoginCheck = (f, env) =>
  !f.deleted &&
  (!f.env || f.env === env) &&
  !f.flow &&
  !f.login &&
  f.steps?.length &&
  f.steps.every((s) =>
    [
      'visible',
      'hidden',
      'enabled',
      'disabled',
      'count',
      'text',
      'contains',
    ].includes(s.action),
  );

function PinnedLoginFlow({ flow, revision }) {
  const { history, M, nav } = use();
  const [record, setRecord] = useState(), [error, fail] = useState('');
  useEffect(() => {
    let active = true;
    history(flow).then((rows) => {
      if (!active) return;
      const pinned = rows.find((v) => v.rev === revision && !v.deleted);
      if (pinned) setRecord(pinned);
      else fail('找不到登录配置引用的公共流程版本。');
    }).catch((e) => { if (active) fail(e.message); });
    return () => { active = false; };
  }, [flow.id, revision]);
  const close = () => M(null);
  return (
    <Dialog
      wide
      title={record?.name || flow.name}
      sub={'登录配置引用 · v' + revision + '（只读）'}
      close={close}
      foot={<>
        <B onClick={close}>关闭</B>
        <B onClick={() => nav('公共流程', flow.id)}>打开当前版本 v{flow.rev}</B>
      </>}
    >
      {record ? (
        <Table heads={['步骤', '断言', '定位方式', '目标元素', '预期值']}>
          {record.steps.map((s, i) => (
            <tr key={i}>
              <td>{p3Num(i)}　{s.label}</td>
              <td>{p3Actions[s.action] || s.action}</td>
              <td>{s.strategy || 'CSS'} {s.role}</td>
              <td>{s.target}</td>
              <td>{p3HasValue(s) ? s.value : '—'}</td>
            </tr>
          ))}
        </Table>
      ) : <p role="status">{error || '正在读取固定版本…'}</p>}
    </Dialog>
  );
}
function FlowReferences({ flow, items, openLogin }) {
  const { history, M } = use();
  const [versions, V] = useState([]),
    [error, F] = useState('');
  useEffect(() => {
    let active = true;
    history(flow)
      .then((rows) => {
        if (active) V(rows.filter((x) => !x.deleted && x.steps?.length));
      })
      .catch((e) => {
        if (active) F(e.message);
      });
    return () => {
      active = false;
    };
  }, [flow.id]);
  const close = () => M(null);
  return (
    <Dialog
      wide
      title={flow.name}
      sub={'引用关系 · 当前版本 v' + flow.rev}
      close={close}
    >
      <Table heads={['引用来源', '类型', '已引用版本', '切换到版本', '操作']}>
        {items.map((x) => (
          <FlowPin key={x.id} {...{ flow, x, versions, openLogin, close }} />
        ))}
      </Table>
      <p role="status">
        {error || '固定版本后，公共流程的新版本不会自动替换此处的步骤。'}
      </p>
    </Dialog>
  );
}
function FlowPin({ flow, x, versions, openLogin, close }) {
  const { call, nav, busy, d } = use();
  const task = x.kind === 'exploration',
    login = x.kind === 'login',
    key = login ? 'loginFlowRev' : 'flowRev';
  const [selected, S] = useState(x[key] || flow.rev);
  const possible = versions.filter((v) =>
    login
      ? isLoginCheck(v, x.env)
      : (task ? v.env === x.env : !v.env || v.env === x.env) &&
        (!v.login || v.login === x.login) &&
        (!task || !v.login || x.logins?.length === 1),
  );
  const apply = async () => {
    if (
      login &&
      x.expires &&
      x[key] !== undefined &&
      !await confirmAction('切换验证版本后需要重新录制登录状态，继续吗？')
    )
      return;
    call(
      {
        op: login ? 'loginSave' : 'save',
        item: { ...x, [key]: Number(selected) },
      },
      close,
    );
  };
  return (
    <tr>
      <td>
        <B
          link
          onClick={() =>
            login
              ? openLogin(x)
              : task
                ? nav('探索测试', '', d.ws, { task: x.id })
                : nav('自动化用例', x.id)
          }
        >
          {x.name}
        </B>
      </td>
      <td>
        {login
          ? '登录配置'
          : task
            ? '自主测试'
            : x.draft
              ? '用例草稿'
              : '自动化用例'}
      </td>
      <td>{x[key] ? 'v' + x[key] : '跟随最新'}</td>
      <td>
        <Sel
          label={x.name + ' 引用版本'}
          value={selected}
          on={S}
          options={possible.map((v) => ({
            id: v.rev,
            name: 'v' + v.rev + ' · ' + v.steps.length + ' 步',
          }))}
        />
      </td>
      <td>
        <B
          link
          disabled={
            !!d.active ||
            busy ||
            Number(selected) === x[key] ||
            !possible.some((v) => v.rev === Number(selected))
          }
          onClick={apply}
        >
          固定版本
        </B>
      </td>
    </tr>
  );
}

const publicField = (key) =>
  /^[\w.\p{Script=Han}-]{1,64}$/u.test(key) &&
  !/password|token|secret|authorization|cookie|sign(?:ature)?$|passwd|credential|api[-_]?key|验证码|口令|密码|密钥/i.test(
    key,
  );
function queryInputs(route, parameters = []) {
  const names = new Map();
  const add = (key, type = '文本') => {
    if (publicField(key)) names.set(key, { key, type, value: '' });
  };
  for (const match of route.matchAll(/\{([\w.-]+)\}|\/:([\w.-]+)/g))
    add(match[1] || match[2]);
  for (const field of parameters) {
    if (!field?.name || !['path', 'query'].includes(field.in)) continue;
    const t = field.schema?.type || field.type;
    if (['array', 'object'].includes(t)) continue;
    add(
      field.name,
      t === 'boolean'
        ? '布尔'
        : ['integer', 'number'].includes(t)
          ? '数字'
          : '文本',
    );
  }
  return [...names.values()];
}
function CatalogPrep() {
  const { list, M, call, nav, busy, d, tell } = use();
  const sources = list('entry').filter(
    (e) =>
      ['client', 'api'].includes(e.entryKind) &&
      e.route &&
      /^get$/i.test(e.method),
  );
  const builtin = [...new Set(sources.map((e) => e.route.split('?')[0]))].map(
    (route) => ({
      id: route,
      name: 'GET ' + route,
      fields: queryInputs(route),
    }),
  );
  const [extra, Z] = useState([]),
    [env, E] = useState(list('env')[0]?.id || ''),
    [route, R] = useState(''),
    [inputs, I] = useState([]),
    [error, F] = useState('');
  const catalog = [
    ...extra,
    ...builtin.filter((item) => !extra.some((e) => e.id === item.id)),
  ];
  const current = find(list('env'), env);
  const keys = inputs.map((i) => i.key.trim());
  const issue = !inputs.length
    ? '请添加需要复用的测试数据'
    : keys.some((k) => !publicField(k))
      ? '名称只能填写普通业务字段'
      : new Set(keys).size !== keys.length ||
          current?.variables?.some((v) => keys.includes(v.key.trim()))
        ? '同名数据已存在，请改用其他名称'
        : inputs.some((i) => !i.value.trim())
          ? '请填写测试值'
          : inputs.some(
                (i) =>
                  i.type === '布尔' && !['true', 'false'].includes(i.value),
              )
            ? '布尔值请填写 true 或 false'
            : '';
  const choose = (id, items = catalog) => {
    R(id);
    I(find(items, id)?.fields || []);
    F('');
  };
  const load = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 5 * 1024 * 1024) throw Error('文件需小于 5 MB');
      const obj = JSON.parse(await file.text());
      const items = Object.entries(obj.paths || {})
        .filter(([k, x]) => k.startsWith('/') && x?.get)
        .map(([k, x]) => ({
          id: k,
          name: 'GET ' + k,
          fields: queryInputs(k, [
            ...(x.parameters || []),
            ...(x.get.parameters || []),
          ]),
        }));
      if (!items.length) throw Error('未找到 GET 接口');
      Z(items);
      choose(items[0].id, items);
    } catch (err) {
      F(
        '请检查 OpenAPI JSON 文件。' +
          (err instanceof SyntaxError ? '文件格式错误' : err.message),
      );
    }
  };
  const close = () => M(null);
  const save = () => {
    call(
      {
        op: 'save',
        item: {
          ...current,
          variables: [
            ...(current.variables || []),
            ...inputs.map((v) => ({ ...v, key: v.key.trim() })),
          ],
        },
      },
      () => {
        close();
        tell('已向' + current.name + '添加 ' + inputs.length + ' 项测试数据');
      },
    );
  };
  return (
    <Dialog
      wide
      title="从接口目录准备数据"
      sub="复用维护"
      close={close}
      foot={
        <>
          <B onClick={close}>取消</B>
          {current ? (
            <B
              primary
              disabled={busy || !!d.active || !route || !!issue}
              onClick={save}
            >
              添加到环境
            </B>
          ) : (
            <B primary onClick={() => nav('环境配置', 'new')}>
              新建环境
            </B>
          )}
        </>
      }
    >
      <div className="p2-catalog">
        <div className="pair">
          <label>
            测试环境
            <Sel label="目标环境" value={env} options={list('env')} on={E} />
          </label>
          <label>
            查询接口
            <Sel
              label="查询接口"
              empty="请选择 GET 接口"
              options={catalog}
              value={route}
              on={choose}
            />
          </label>
        </div>
        <label className="field">
          导入 OpenAPI 文件
          <input type="file" accept=".json" onChange={load} />
        </label>
        <p>
          从项目接口目录或 OpenAPI JSON
          读取路径和查询参数名称。请使用脱敏测试值，仅保存到本地环境，不请求业务接口。
        </p>
        {error && <p role="alert">{error}</p>}
        {!catalog.length && (
          <p>目录暂无查询接口，可导入文件或在项目测试管理中分析源码。</p>
        )}
        {route && (
          <>
            <Vars typed rows={inputs} on={I} />
            <p role="status">
              {issue || '将新增 ' + inputs.length + ' 项，已有数据保持不变。'}
            </p>
          </>
        )}
      </div>
    </Dialog>
  );
}

function LoginSettings({ x, patch }) {
  const { list } = use();
  const factors = list('factor').filter((f) => f.enabled && f.env === x.env);
  const flows = list('flow')
    .filter((f) => isLoginCheck(f, x.env))
    .map((f) => ({ ...f, name: f.name + ' · v' + f.rev }));
  const current = find(list('flow'), x.loginFlow);
  if (
    current &&
    x.loginFlowRev &&
    (current.rev !== x.loginFlowRev || !find(flows, x.loginFlow))
  ) {
    flows.unshift({
      id: current.id + '@' + x.loginFlowRev,
      name: current.name + ' · v' + x.loginFlowRev + '（已固定）',
    });
  }
  const fixed = flows.find((v) => v.id === x.loginFlow + '@' + x.loginFlowRev);
  return (
    <div className="sessionSettings">
      <div className="pair">
        <label>
          业务角色
          <input
            maxLength={60}
            placeholder="如 运营人员"
            value={x.role || ''}
            onChange={(e) => patch({ role: e.target.value })}
          />
        </label>
        <label>
          复用时长（分钟）
          <input
            type="number"
            min={5}
            max={480}
            value={x.minutes ?? 60}
            onChange={(e) => patch({ minutes: Number(e.target.value) })}
          />
        </label>
      </div>
      <b>认证因子</b>
      <div className="factorOptions">
        {factors.length ? (
          factors.map((f) => (
            <label key={f.id}>
              <input
                type="checkbox"
                checked={!!x.factors?.includes(f.id)}
                onChange={() =>
                  patch({ factors: toggle(x.factors || [], f.id) })
                }
              />{' '}
              {f.name} <small>{f.type}</small>
            </label>
          ))
        ) : (
          <small>
            该环境暂无启用的认证因子，可先录制或在认证因子页签中新建。
          </small>
        )}
      </div>
      <label className="field">
        登录成功校验文字
        <input
          maxLength={32}
          placeholder="可选，填写登录后始终可见的固定菜单文字"
          value={x.marker || ''}
          onChange={(e) => patch({ marker: e.target.value })}
        />
      </label>
      <label className="field">
        公共流程
        <Sel
          empty="仅检查后台导航和用户信息"
          value={fixed?.id || x.loginFlow}
          on={(loginFlow) =>
            patch({ loginFlow, loginFlowRev: find(flows, loginFlow)?.rev })
          }
          options={flows}
        />
        <small>
          固定所选版本，仅在登录后运行当前环境或不限环境的只读断言。
        </small>
      </label>
      <label>
        <input
          type="checkbox"
          checked={!!x.renew}
          onChange={(e) => patch({ renew: e.target.checked })}
        />{' '}
        启用自动续登
      </label>
      <small>
        本机服务在复用截止前复查会话。仅在测试站仍认可会话时延长本机复用时间。失效后需要重新登录。
      </small>
    </div>
  );
}
function LoginDialog({ initial, record = false, done }) {
  const { M, call, busy, list, d } = use(),
    sites = siteEnvs(list);
  const [x, set] = useState(
    initial || {
      name: record ? '新的登录状态' : '',
      account: '',
      env: sites[0]?.id || '',
      minutes: 60,
      factors: [],
    },
  );
  const [assist, J] = useState(false),
    [ttl, Y] = useState(8),
    [ready, T] = useState('');
  const patch = (fields) => {
    T('');
    set({ ...x, ...fields });
  };
  const close = () => M(null);
  const error = !sites.some((e) => e.id === x.env)
    ? '请先配置后台测试站'
    : !x.name.trim()
      ? '请填写名称'
      : !x.account?.trim()
        ? '请填写账号标识'
        : x.minutes < 5 || x.minutes > 480
          ? '复用时长应为 5 到 480 分钟'
          : ttl < 1 || ttl > 15
            ? '超时时长应为 1 到 15 分钟'
            : '';
  const save = async () => {
    if (error) return T(error);
    if (
      !record &&
      initial?.expires &&
      [
        'account',
        'minutes',
        'loginFlow',
        'loginFlowRev',
        'factors',
        'marker',
        ...(initial.role ? ['role'] : []),
      ].some((k) => JSON.stringify(initial[k]) !== JSON.stringify(x[k])) &&
      !await confirmAction('调整账号、角色或验证条件将清除当前会话，需要重新登录。继续吗？')
    )
      return;
    call(
      {
        op: record ? 'sessionStart' : 'loginSave',
        item: x,
        record,
        ttl,
        assist,
      },
      () => {
        close();
        done?.();
      },
    );
  };
  return (
    <Dialog
      title={record ? '录制登录状态' : x.id ? '编辑登录配置' : '新建登录配置'}
      sub="登录状态"
      close={close}
      foot={
        <>
          <B onClick={close}>取消</B>
          {record && (
            <B
              disabled={busy}
              onClick={() =>
                error
                  ? T(error)
                  : call({ op: 'sessionPrepare', item: x }, (r) => T(r.message))
              }
            >
              检查准备情况
            </B>
          )}
          <B primary disabled={!!d.active || busy || !x.env} onClick={save}>
            {record ? '打开录制浏览器' : '保存配置'}
          </B>
        </>
      }
    >
      {record && (
        <div className="notice recordMode">
          <b>录制方式</b>
          <label>
            <input type="radio" checked={!assist} onChange={() => J(false)} />{' '}
            手动录制
          </label>
          <label>
            <input type="radio" checked={assist} onChange={() => J(true)} /> AI
            自动录制
          </label>
        </div>
      )}
      <label className="field">
        {record ? '任务名称' : '配置名称'}
        <input
          autoComplete="off"
          maxLength={60}
          value={x.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </label>
      {record && <div className="sessionDivider">运行环境</div>}
      <label className="field">
        测试环境
        <Sel
          value={x.env}
          options={sites}
          disabled={!!x.id}
          on={(env) =>
            patch({ env, factors: [], loginFlow: '', loginFlowRev: undefined })
          }
        />
      </label>
      <label className="field">
        账号标识
        <input
          autoComplete="off"
          maxLength={60}
          value={x.account || ''}
          onChange={(e) => patch({ account: e.target.value })}
        />
        <small>
          填写测试账号的别名。同一环境的相同账号共用占用锁。请勿填写密码。
        </small>
      </label>
      {ready && <p role="status">{ready}</p>}
      {record ? (
        <>
          <div className="notice">
            {assist
              ? '在测试站自行登录。AI 仅接收页面状态信号，识别成功后自动验证，也可手动完成。'
              : '在浏览器点击“开始录制”，完成登录后可选择仅登录后可见的菜单文字作为成功检查，再点击“完成录制”。系统会检查后台导航和用户信息。'}{' '}
            独立窗口验证通过后保存登录状态。
          </div>
          <details className="params">
            <summary>参数覆盖与运行预算</summary>
            <label className="field">
              录制超时（分钟）
              <input
                type="number"
                min={1}
                max={15}
                value={ttl}
                onChange={(e) => Y(+e.target.value)}
              />
            </label>
            <LoginSettings x={x} patch={patch} />
          </details>
          <div className="notice">
            账号、密码和验证码只在测试站填写。录制时不记录输入内容和登录画面。后续回放仅在所选环境复用会话。
          </div>
        </>
      ) : (
        <LoginSettings x={x} patch={patch} />
      )}
    </Dialog>
  );
}
const localHtmlEnvs = (list) =>
  list('env').filter(
    (x) =>
      x.url &&
      !/^(?:https?:|\/\/)/i.test(x.url.trim()) &&
      /\.html?$/i.test(x.url.trim()),
  );
function VerifyFlow({ item }) {
  const { list, call, M, nav, busy, d } = use();
  const remote = siteEnvs(list).some((x) => x.id === item.env);
  const options = item.env
    ? list('env').filter((x) => x.id === item.env)
    : localHtmlEnvs(list);
  const [env, E] = useState(options[0]?.id || ''),
    [login, L] = useState(item.login || '');
  const auth = list('login')
    .filter((x) => x.env === env && usable(x) && !x.occupied)
    .map((x) => ({ ...x, name: [x.name, x.role].filter(Boolean).join(' · ') }));
  const readOnly =
    !item.flow &&
    !item.cleanup?.length &&
    item.steps.every((s) =>
      [
        'visible',
        'hidden',
        'text',
        'contains',
        'enabled',
        'disabled',
        'count',
        'attribute',
        'value',
      ].includes(s.action),
    );
  const close = () => M(null);
  return (
    <Dialog
      title="运行验证"
      sub={item.name + ' · v' + item.rev}
      close={close}
      foot={
        <>
          <B onClick={close}>取消</B>
          {options.length ? (
            <B
              primary
              disabled={
                !env ||
                busy ||
                !!d.active ||
                (remote && (!readOnly || !find(auth, login)))
              }
              onClick={() =>
                call(
                  {
                    op: 'verifyFlow',
                    flowRev: item.rev,
                    env,
                    login: remote ? login : '',
                    ids: [item.id],
                  },
                  close,
                )
              }
            >
              开始验证
            </B>
          ) : (
            <B primary onClick={() => nav('环境配置', 'new')}>
              新建环境
            </B>
          )}
        </>
      }
    >
      <label className="field">
        测试环境
        <Sel
          label="验证环境"
          empty="选择验证环境"
          value={env}
          options={options}
          on={E}
        />
      </label>
      {remote ? (
        <>
          <label className="field">
            登录状态
            <Sel
              empty="选择登录状态"
              label="登录状态"
              options={auth}
              value={login}
              on={L}
            />
          </label>
          {!auth.length && (
            <B link onClick={() => nav('登录状态')}>
              请先录制或检查该环境的登录状态
            </B>
          )}
          <p>
            {readOnly
              ? '验证当前版本的 ' + item.steps.length + ' 个只读断言。'
              : '测试站仅可验证包含只读断言的流程。'}
          </p>
        </>
      ) : (
        <p>
          {options.length
            ? '只验证当前版本的 ' + item.steps.length + ' 个步骤，限本地 HTML。'
            : '请先在环境配置中添加本地 HTML。'}
        </p>
      )}
    </Dialog>
  );
}
function FlowLibrary({ addFlow, usage, referenced }) {
  const { list, nav, M, call, busy, d } = use();
  const [q, Q] = useState(''),
    [env, E] = useState(''),
    [status, S] = useState(''),
    [n, N] = useState(0),
    [size, resize] = useState(10);
  const locked = !!d.active || busy;
  const options = localHtmlEnvs(list),
    envs = list('env'),
    logins = list('login');
  const tabs = ['全部', '验证通过', '尚未验证', '验证中', '验证异常'];
  const plans = list('flow');
  const versions = new Map(plans.map((x) => [x.id, x.rev]));
  const latest = new Map();
  for (const r of list('run')) {
    if (r.op !== 'verifyFlow' || r.version !== versions.get(r.script)) continue;
    const prev = latest.get(r.script);
    if (!prev || new Date(r.date) >= new Date(prev.date))
      latest.set(r.script, r);
  }
  const flows = plans.map((x) => {
    const result = latest.get(x.id);
    const state = !result
      ? '尚未验证'
      : result.status === '通过'
        ? '验证通过'
        : result.status === '执行中'
          ? '验证中'
          : '验证异常';
    return { x, result, state, refs: referenced(x).length };
  });
  const matches = flows.filter(
    ({ x, state }) =>
      (!env || x.env === env) &&
      (!status || status === state) &&
      [x.name, x.text, x.description, x.id, code(x)]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const choose = (value) => {
    S(value);
    N(0);
  };
  const verify = (x) => {
    if (!find(options, x.env)) return M(<VerifyFlow item={x} />);
    call({ op: 'verifyFlow', flowRev: x.rev, env: x.env, ids: [x.id] });
  };
  return (
    <div className="wo flow-library">
      <Header title="公共流程">
        <B
          disabled={locked}
          onClick={() => M(<Capture flow manual addFlow={addFlow} />)}
        >
          <ClipboardCheck />
          手动录制
        </B>
        <B
          disabled={locked}
          onClick={() => M(<Capture flow addFlow={addFlow} />)}
        >
          <Play />
          AI 录制
        </B>
      </Header>
      <section>
        <Tabs
          v={status ? tabs.indexOf(status) : 0}
          on={(i) => choose(i ? tabs[i] : '')}
          names={tabs.map((label, i) => (
            <>
              {label}
              <span>
                {i
                  ? flows.filter((f) => f.state === label).length
                  : flows.length}
              </span>
            </>
          ))}
        />
        <div className="bar">
          <input
            type="search"
            aria-label="搜索流程"
            placeholder="搜索流程名称、说明或编号"
            value={q}
            onChange={(e) => {
              Q(e.target.value);
              N(0);
            }}
          />
          <Sel
            empty="全部测试环境"
            options={envs}
            value={env}
            on={(value) => {
              E(value);
              N(0);
            }}
          />
          <Sel
            empty="全部状态"
            options={tabs.slice(1)}
            value={status}
            on={choose}
          />
        </div>
        <Table
          heads={[
            '流程名称',
            '环境 / 登录状态',
            '步骤',
            '被引用',
            '验证状态',
            '操作',
          ]}
          empty={flows.length ? '没有匹配的记录' : '暂无公共流程'}
        >
          {matches
            .slice(n * size, n * size + size)
            .map(({ x, refs, state, result }) => (
              <tr key={x.id}>
                <td>
                  <B link title={x.name} onClick={() => nav('公共流程', x.id)}>
                    {x.name}
                  </B>
                  <small>v{x.rev}</small>
                </td>
                <td>
                  <div
                    title={[
                      find(envs, x.env)?.name || '不限环境',
                      find(logins, x.login)?.name || '无需登录',
                    ].join(' / ')}
                  >
                    {find(envs, x.env)?.name ||
                      (x.env ? '环境已移除' : '不限环境')}
                    <small>
                      {find(logins, x.login)?.name ||
                        (x.login ? '登录已移除' : '无需登录')}
                    </small>
                  </div>
                </td>
                <td>{x.steps?.length || 0} 步</td>
                <td>
                  {refs ? (
                    <B link onClick={() => usage(x)}>
                      {refs} 处
                    </B>
                  ) : (
                    '0 处'
                  )}
                </td>
                <td>
                  {result && state !== '验证中' ? (
                    <B
                      link
                      data-state={state}
                      title={result.note || '查看验证记录'}
                      onClick={() => M(<Result run={result} />)}
                    >
                      {state}
                    </B>
                  ) : state === '尚未验证' ? (
                    '未验证'
                  ) : (
                    state
                  )}
                </td>
                <td>
                  <B
                    link
                    disabled={locked || state === '验证中' || !x.steps?.length}
                    title={!x.steps?.length ? '请在流程中添加步骤' : undefined}
                    onClick={() => verify(x)}
                  >
                    {result ? '重新验证' : '运行验证'}
                  </B>
                </td>
              </tr>
            ))}
        </Table>
        <Pager rows={matches} n={n} set={N} size={size} resize={resize} />
      </section>
      <section className="flow-maintain">
        <h3>复用维护</h3>
        <B onClick={() => M(<CatalogPrep />)}>从接口目录准备数据</B>
      </section>
    </div>
  );
}
function Shared() {
  const { list, nav, item, archive, M, edit, call, d, busy, page } = use();
  const [tab, A] = useState(1),
    [role, Role] = useState(''),
    [q, Q] = useState(''),
    [env, E] = useState(''),
    [status, S] = useState(''),
    [n, N] = useState(0),
    [size, resize] = useState(10);
  const plans = list('flow'),
    logins = list('login'),
    factors = list('factor'),
    scripts = list('script'),
    tasks = list('exploration');
  const loginUse = (x) =>
    [...scripts, ...plans, ...tasks, ...list('suite')].some(
      (s) => s.login === x.id || s.logins?.includes(x.id),
    );
  const referenced = (f) => [
    ...[...scripts, ...tasks].filter((s) => s.flow === f.id),
    ...logins.filter((l) => l.loginFlow === f.id),
  ];
  const uses = (f) => logins.filter((l) => l.factors?.includes(f.id));
  const locked = !!d.active || busy;
  const choose = (v, state = '') => {
    if (v === 0) return nav('公共流程');
    A(v);
    Role('');
    S(state);
    E('');
    Q('');
    N(0);
  };
  const form = (initial, record = false) =>
    M(<LoginDialog initial={initial} record={record} done={() => choose(1)} />);
  const factor = (initial) =>
    M(<FactorEditor initial={initial} done={() => choose(2)} />);
  const method = (x) => x.method || (x.loginFlow ? '公共流程' : '手动录制');
  const state = (x) =>
    tab === 1 ? sessionStatus(x) : x.enabled ? '已启用' : '已停用';
  const statuses = [
    ['检查通过', '未录制', '检查失败', '已过期', '占用中'],
    ['已启用', '已停用', '已引用', '未引用'],
  ];
  const source = tab === 1 ? logins : factors;
  const rows = source.filter(
    (x) =>
      (!env || x.env === env) &&
      (!role || (tab === 1 ? x.role || '未设置角色' : x.type) === role) &&
      [x.name, x.account, x.role, x.type, code(x)]
        .join(' ')
        .toLowerCase()
        .includes(q.toLowerCase()) &&
      (!status ||
        state(x) === status ||
        (status === '占用中' && x.occupied) ||
        (tab === 2 && status === (uses(x).length ? '已引用' : '未引用'))),
  );
  const run = (x, replay = false) =>
    !x.expires || ['未录制', '已过期'].includes(sessionStatus(x))
      ? form(x, true)
      : call({ op: 'sessionStart', item: x, replay });
  const usage = (f) =>
    f.kind === 'flow'
      ? M(<FlowReferences flow={f} items={referenced(f)} openLogin={form} />)
      : M(
          <Dialog title={f.name} sub="引用关系" close={() => M(null)}>
            {uses(f).map((x) => (
              <p key={x.id}>
                <B link onClick={() => form(x)}>
                  {x.name}
                </B>
                　{x.role || '未设置角色'}
              </p>
            ))}
          </Dialog>,
        );
  const health = () =>
    M(
      <AccountHealth onRecord={(x) => form(x, true)} onEdit={(x) => form(x)} />,
    );
  const configActions = (x) => (
    <>
      <B link disabled={locked} onClick={() => form(x)}>
        编辑配置
      </B>
      <B link disabled={locked || x.occupied} onClick={() => form(x, true)}>
        重新录制
      </B>
      <B
        link
        disabled={locked}
        onClick={() =>
          form({
            name: x.name + ' 副本',
            env: x.env,
            account: '',
            role: '',
            minutes: x.minutes,
            marker: x.marker,
            factors: x.factors,
            loginFlow: x.loginFlow,
            loginFlowRev: x.loginFlowRev,
          })
        }
      >
        复制配置
      </B>
      <B
        link
        disabled={
          locked || x.occupied || !x.expires || sessionStatus(x) === '已过期'
        }
        onClick={() => run(x, true)}
      >
        回放登录并验证
      </B>
      <B
        link
        disabled={locked || !x.expires || sessionStatus(x) === '已过期'}
        onClick={() => run(x)}
      >
        检查状态
      </B>
      <B
        link
        disabled={locked || !x.expires}
        onClick={async () => {
          if (await confirmAction('清除会话后必须重新登录，保留登录配置。'))
            call({ op: 'sessionClear', item: x });
        }}
      >
        清除会话
      </B>
      <B
        link
        disabled={locked || loginUse(x)}
        title={loginUse(x) ? '已有用例、任务或流程使用，请先解除关联' : ''}
        onClick={() => archive(x)}
      >
        删除登录配置
      </B>
    </>
  );
  const refs = scripts.filter(
    (s) => s.flow && find(plans, s.flow)?.rev !== s.flowRev,
  );
  const need = logins.filter((l) => !usable(l));
  const heads = [
    [
      '名称',
      '环境 / 角色',
      '登录方式',
      '会话检查',
      '账号占用',
      '复用截止',
      '操作',
    ],
    ['名称', '测试环境', '认证类型', '状态', '登录配置', '更新时间', '操作'],
  ];
  const addFlow = () =>
    edit(
      { kind: 'flow', steps: [] },
      '新建公共流程',
      [['name', '流程名称']],
      (x) => nav('公共流程与状态', x.id),
    );
  if (item) return <StepEditor initial={item} />;
  if (page === '公共流程')
    return <FlowLibrary {...{ addFlow, usage, referenced }} />;
  return (
    <div className="wo p2-sessions">
      <Header title={page}>
        <B onClick={() => form()}>新建登录配置</B>
        {tab === 2 ? (
          <B primary onClick={() => factor()}>
            新建认证因子
          </B>
        ) : (
          <B primary disabled={locked} onClick={() => form(undefined, true)}>
            录制登录状态
          </B>
        )}
      </Header>
      <section className={'casepanel assetTable asset' + tab}>
        {page === '登录状态' && (
          <Tabs
            names={['登录状态', '认证因子'].map((v, i) => (
              <>
                {v}
                <span className="tabQty">{[logins, factors][i].length}</span>
              </>
            ))}
            v={tab - 1}
            on={(i) => choose(i + 1)}
          />
        )}
        <div className="bar">
          <Query
            v={q}
            on={(v) => {
              Q(v);
              N(0);
            }}
            placeholder={
              ['搜索名称、账号或业务角色', '搜索因子名称或认证类型'][tab - 1]
            }
          />
          <Sel
            empty="全部测试环境"
            value={env}
            options={siteEnvs(list)}
            on={(v) => {
              E(v);
              N(0);
            }}
          />
          <Sel
            empty="全部状态"
            value={status}
            options={statuses[tab - 1]}
            on={(v) => {
              S(v);
              N(0);
            }}
          />
          <Sel
            empty={tab === 1 ? '全部角色' : '全部认证类型'}
            value={role}
            options={
              tab === 1
                ? [...new Set(logins.map((x) => x.role || '未设置角色'))]
                : factorTypes
            }
            on={(v) => {
              Role(v);
              N(0);
            }}
          />
          <B onClick={() => choose(tab)}>重置筛选</B>
          <i />
          <small>
            {rows.length} / {source.length} 项
          </small>
        </div>
        <Table
          heads={heads[tab - 1]}
          empty={
            source.length
              ? '没有匹配的记录'
              : ['暂无登录配置', '暂无认证因子'][tab - 1]
          }
        >
          {rows.slice(n * size, (n + 1) * size).map((x) => (
            <tr key={x.id}>
              <td>
                <B link onClick={() => (tab === 2 ? factor(x) : form(x))}>
                  {x.name}
                </B>
                <small>
                  {x.account || code(x)} · v
                  {x.kind === 'login' ? x.configVersion || 1 : x.rev}
                </small>
              </td>
              <td>
                {find(list('env'), x.env)?.name || '公共流程'}
                {tab === 1 && <small>{x.role || '未设置角色'}</small>}
              </td>
              {tab === 1 ? (
                <>
                  <td>
                    {method(x)}
                    {x.loginFlow && (
                      <small>
                        <B link onClick={() => {
                          const flow = find(plans, x.loginFlow);
                          if (flow && x.loginFlowRev && x.loginFlowRev !== flow.rev)
                            M(<PinnedLoginFlow flow={flow} revision={x.loginFlowRev} />);
                          else nav('公共流程', x.loginFlow);
                        }}>
                          {find(plans, x.loginFlow)?.name || '校验流程'}
                          {x.loginFlowRev ? ' · v' + x.loginFlowRev : ''}
                        </B>
                      </small>
                    )}
                  </td>
                  <td title={x.note}>
                    <Tag>{state(x)}</Tag>
                    {x.note && state(x) !== '检查通过' && (
                      <small>{x.note}</small>
                    )}
                  </td>
                  <td>{x.occupied ? '占用中' : '空闲'}</td>
                  <td title={date(x.expires)}>
                    {x.expires ? date(x.expires).slice(5) : '—'}
                  </td>
                  <td>
                    <div className="assetActions">{configActions(x)}</div>
                  </td>
                </>
              ) : (
                <>
                  <td>{x.type}</td>
                  <td>
                    <Tag>{state(x)}</Tag>
                  </td>
                  <td>
                    {uses(x).length ? (
                      <B link onClick={() => usage(x)}>
                        {uses(x).length} 个引用
                      </B>
                    ) : (
                      '未引用'
                    )}
                  </td>
                  <td>{date(x.updated)}</td>
                  <td>
                    <div className="assetActions">
                      <B link onClick={() => factor(x)}>
                        编辑
                      </B>
                      <B
                        link
                        disabled={locked || !!uses(x).length}
                        title={uses(x).length ? '请先解除引用' : ''}
                        onClick={() =>
                          call({
                            op: 'factorSave',
                            item: { ...x, enabled: !x.enabled },
                          })
                        }
                      >
                        {x.enabled ? '停用' : '启用'}
                      </B>
                      <B
                        link
                        onClick={() =>
                          factor({
                            ...x,
                            id: undefined,
                            name: x.name + ' 副本',
                          })
                        }
                      >
                        复制
                      </B>
                      <B
                        link
                        disabled={locked || !!uses(x).length}
                        onClick={() => archive(x)}
                      >
                        删除
                      </B>
                    </div>
                  </td>
                </>
              )}
            </tr>
          ))}
        </Table>
        <Pager rows={rows} n={n} set={N} size={size} resize={resize} />
      </section>
      <h3>复用资产统计</h3>
      <Stats
        cards={[
          [
            '公共流程',
            plans.length,
            '已引用 ' +
              plans.filter((p) => referenced(p).length).length +
              ' · 未引用 ' +
              plans.filter((p) => !referenced(p).length).length,
            ArrowRight,
            () => choose(0),
          ],
          [
            '可复用登录态',
            logins.filter(usable).length,
            '共 ' + logins.length + ' 个账号配置',
            ArrowRight,
            () => choose(1, '检查通过'),
          ],
          [
            '待处理配置',
            need.length + refs.length,
            '登录 ' + need.length + '　流程 ' + refs.length,
            null,
            health,
          ],
          [
            '账号占用',
            new Set(
              logins.filter((l) => l.occupied).map((l) => l.env + l.account),
            ).size,
            '同一账号的多个配置共用占用锁',
            ArrowRight,
            () => choose(1, '占用中'),
          ],
        ]}
      />
      <section className="accountMaintain">
        <h3>账号维护</h3>
        <B onClick={health}>账号健康与自动续登</B>
      </section>
    </div>
  );
}
function AccountHealth({ onRecord, onEdit }) {
  const { list, M, call, d, busy, nav } = use();
  const logins = list('login');
  const recent = list('run')
    .filter(
      (r) =>
        (r.op === 'capture' && r.mode?.includes('登录')) ||
        r.mode === '检查状态',
    )
    .slice(-8)
    .reverse();
  return (
    <Dialog
      wide
      title="账号健康与自动续登"
      sub="登录状态"
      close={() => M(null)}
    >
      <Table
        heads={[
          '配置 / 账号',
          '会话检查',
          '最近检查',
          '复用截止',
          '自动续登',
          '操作',
        ]}
      >
        {logins.map((x) => (
          <tr key={x.id}>
            <td>
              {x.name}
              <small>{x.account}</small>
            </td>
            <td>
              <Tag>{sessionStatus(x)}</Tag>
              <small>{x.note}</small>
            </td>
            <td>{date(x.checkedAt)}</td>
            <td>{date(x.expires)}</td>
            <td>
              <input
                type="checkbox"
                aria-label={x.name + ' 自动续登'}
                disabled={busy || !!d.active}
                checked={!!x.renew}
                onChange={(e) =>
                  call({
                    op: 'loginSave',
                    item: { ...x, renew: e.target.checked },
                  })
                }
              />
            </td>
            <td>
              <B link disabled={!!d.active || busy} onClick={() => onEdit(x)}>
                编辑配置
              </B>
              <B link disabled={!!d.active || busy} onClick={() => onRecord(x)}>
                重新录制
              </B>
            </td>
          </tr>
        ))}
      </Table>
      <p>
        开启后，服务在复用截止前检查现有会话。测试站已退出或要求验证码时停止续登，需本人重新录制。
      </p>
      {list('script')
        .filter((s) => s.flow && find(list('flow'), s.flow)?.rev !== s.flowRev)
        .map((s) => (
          <p key={s.id}>
            <B link onClick={() => nav('自动化用例', s.id)}>
              {s.name}　公共流程待更新
            </B>
          </p>
        ))}
      <h3>最近检查</h3>
      {!recent.length && <p>暂无检查记录</p>}
      {recent.map((r) => (
        <details key={r.id}>
          <summary>
            {date(r.date)}　{r.name}　{r.status}
          </summary>
          <p>{r.note}</p>
        </details>
      ))}
    </Dialog>
  );
}
function PointLink({ x, set }) {
  const { M, list, busy, d } = use();
  const [ids, P] = useState([
    ...new Set([x.point, ...(x.points || [])].filter(Boolean)),
  ]);
  const [q, Q] = useState('');
  const pool = list('point').filter((p) => autoPointReady(p, d));
  const point = ids[0] || '';
  return (
    <Dialog
      wide
      title="关联模块测试点"
      close={() => M(null)}
      foot={
        <>
          <B onClick={() => P([])}>清空选择</B>
          <B
            primary
            disabled={busy}
            onClick={() => {
              const expectations = (x.expectations || []).filter(
                (e) => !e.point || ids.includes(e.point),
              );
              for (const id of ids) {
                const source = find(pool, id);
                if (source && !expectations.some((e) => e.point === id))
                  expectations.push({
                    id: crypto.randomUUID(),
                    point: id,
                    text: autoExpectation(source),
                  });
              }
              const steps = x.steps.map((s) =>
                s.expectationId && !find(expectations, s.expectationId)
                  ? { ...s, expectationId: undefined }
                  : s,
              );
              set({
                ...x,
                point,
                points: ids,
                expectations,
                steps,
                expect: expectations.map((e) => e.text).join('\n'),
                module: find(pool, point)?.module || x.module,
              });
              M(null);
            }}
          >
            确定
          </B>
        </>
      }
    >
      <div className="line">
        <Query v={q} on={Q} placeholder="搜索模块或测试点" />
        <i />
        已选 {ids.length} 个测试点
      </div>
      {ids
        .filter((i) => !find(pool, i))
        .map((i) => (
          <B key={i} onClick={() => P(toggle(ids, i))}>
            移除失效关联 {short(i)}
          </B>
        ))}
      {pool
        .filter((p) => [p.module, p.name, p.scenario].join(' ').includes(q))
        .map((p) => (
          <label className="option" key={p.id}>
            <input
              type="checkbox"
              checked={ids.includes(p.id)}
              onChange={() => P(toggle(ids, p.id))}
            />
            {p.module}　{p.name}
          </label>
        ))}
    </Dialog>
  );
}
const p3Num = (i) => String(i + 1).padStart(2, '0');
const p3Actions = {
  ...types,
  text: '检查文本',
  contains: '检查包含文本',
  value: '检查输入值',
  attribute: '检查属性',
  count: '检查数量',
  visible: '检查可见',
  hidden: '检查隐藏',
  disabled: '检查禁用',
  enabled: '检查启用',
};
const p3Assert = (s) =>
  [
    'text',
    'contains',
    'value',
    'attribute',
    'count',
    'visible',
    'hidden',
    'disabled',
    'enabled',
  ].includes(s.action);
const p3HasValue = (s) =>
  !['click', 'visible', 'hidden', 'disabled', 'enabled', 'reload'].includes(
    s.action,
  );
const p3Summary = (s) =>
  [p3Actions[s.action], s.value || s.target].filter(Boolean).join(' · ');
function P3Sequence({ x, field, seq, idx, select, change, openExpected }) {
  const cleanup = field === 'cleanup',
    title = cleanup ? '清理步骤' : '执行步骤',
    s = seq[idx];
  const [q, Q] = useState('');
  const viewport = useRef();
  const linked = x.expectations?.find((e) => e.id === s?.expectationId);
  function update(fields) {
    change(seq.map((v, i) => (i === idx ? { ...v, ...fields } : v)));
  }
  function reveal(n) {
    requestAnimationFrame(() => {
      const box = viewport.current,
        row = box?.querySelector('[data-step="' + n + '"]');
      if (!row) return;
      if (row.offsetTop < box.scrollTop) box.scrollTop = row.offsetTop;
      else if (
        row.offsetTop + row.offsetHeight >
        box.scrollTop + box.clientHeight
      )
        box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight;
    });
  }
  function insert(
    n,
    value = { target: '', action: 'click', label: '新增步骤', value: '' },
  ) {
    const next = [...seq];
    next.splice(n, 0, value);
    Q('');
    change(next);
    select(n);
    reveal(n);
  }
  function move(n, from = idx) {
    if (!seq[from] || !seq[n] || n === from) return;
    const a = seq.slice();
    a.splice(from, 1);
    a.splice(n, 0, seq[from]);
    change(a);
    select(n);
    reveal(n);
  }
  const shown = seq
    .map((v, i) => ({ v, i }))
    .filter(({ v, i }) =>
      [p3Num(i), v.label, v.target, p3Actions[v.action]]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    );
  const role = s?.strategy === '角色';
  return (
    <>
      <div className="p3-seq-heading">
        <b>{cleanup ? '执行后清理' : '用例步骤'}</b>
        <span>{seq.length} 个步骤</span>
      </div>
      {cleanup && (
        <small className="p3-tip">
          配置回放收尾时用于清理测试数据或恢复业务状态的步骤。
        </small>
      )}
      <div className="steps p3-steps">
        <div className="p3-rail">
          <div className="p3-rail-top">
            <b>{title}</b>
            <B onClick={() => insert(seq.length)}>
              <Plus />
              添加步骤
            </B>
          </div>
          <div className="p3-scroll" ref={viewport}>
            <div className="p3-search">
              <input
                type="search"
                value={q}
                aria-label={'搜索' + title}
                placeholder={'搜索' + title}
                onChange={(e) => Q(e.target.value)}
              />
            </div>
            {shown.map(({ v, i }) => (
              <button
                key={i}
                data-step={i}
                type="button"
                aria-selected={i === idx}
                onClick={() => select(i)}
                draggable={!q}
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/x-dsh-step', String(i));
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes('application/x-dsh-step')) {
                    e.preventDefault();
                    e.currentTarget.classList.add('drop');
                  }
                }}
                onDragLeave={(e) => e.currentTarget.classList.remove('drop')}
                onDragEnd={() =>
                  viewport.current
                    ?.querySelectorAll('.drop')
                    .forEach((el) => el.classList.remove('drop'))
                }
                onDrop={(e) => {
                  e.preventDefault();
                  e.currentTarget.classList.remove('drop');
                  const from = e.dataTransfer.getData('application/x-dsh-step');
                  if (from !== '') move(i, Number(from));
                }}
              >
                <GripVertical />
                <span>{p3Num(i)}</span>
                <b>{v.label || p3Actions[v.action]}</b>
                {p3Assert(v) && <em>断言</em>}
              </button>
            ))}
            {!shown.length && <p>{q ? '没有匹配的步骤' : '暂无步骤'}</p>}
          </div>
        </div>
        {s ? (
          <div className="p3-form">
            <div className="p3-step-head">
              <strong>步骤 {p3Num(idx)}</strong>
              <b title={s.label}>{s.label}</b>
              <div>
                <B onClick={() => insert(idx)}>前插</B>
                <B onClick={() => insert(idx + 1)}>后插</B>
                <B disabled={!idx} onClick={() => move(idx - 1)}>
                  上移
                </B>
                <B
                  disabled={idx === seq.length - 1}
                  onClick={() => move(idx + 1)}
                >
                  下移
                </B>
                <B onClick={() => insert(idx + 1, { ...s })}>复制</B>
                <B
                  onClick={() => {
                    change(seq.filter((_, i) => i !== idx));
                    select(Math.min(idx, Math.max(0, seq.length - 2)));
                  }}
                >
                  删除
                </B>
              </div>
            </div>
            <div className="p3-fields">
              <label>
                动作类型
                <Sel
                  label="动作类型"
                  value={s.action}
                  options={Object.entries(p3Actions).map(([id, name]) => ({
                    id,
                    name,
                  }))}
                  on={(action) =>
                    update({
                      action,
                      ...(!p3Assert({ action })
                        ? { expectationId: undefined }
                        : {}),
                      ...(!p3HasValue({ action }) ? { value: '' } : {}),
                    })
                  }
                />
              </label>
              <label>
                步骤名称
                <input
                  value={s.label || ''}
                  onChange={(e) => update({ label: e.target.value })}
                />
              </label>
            </div>
            {s.action !== 'reload' && (
              <div className="p3-target">
                <b>目标元素</b>
                <div className="p3-fields">
                  <label>
                    定位方式
                    <Sel
                      label="定位方式"
                      value={s.strategy || 'CSS'}
                      options={[
                        { id: 'CSS', name: 'CSS 定位' },
                        { id: '角色', name: '角色与名称' },
                        '文本',
                        '测试 ID',
                        '标签',
                        '占位符',
                        '标题',
                        'XPath',
                      ]}
                      on={(strategy) => update({ strategy })}
                    />
                  </label>
                  {role && (
                    <label>
                      定位器值
                      <input
                        value={s.role || ''}
                        placeholder="button"
                        onChange={(e) => update({ role: e.target.value })}
                      />
                    </label>
                  )}
                  <label>
                    {role ? '元素名称' : '定位器值'}
                    <input
                      value={s.target || ''}
                      onChange={(e) => update({ target: e.target.value })}
                    />
                  </label>
                </div>
              </div>
            )}
            {p3HasValue(s) && (
              <div className="p3-fields p3-value">
                {s.action === 'attribute' && (
                  <label>
                    属性名称
                    <input
                      value={s.attribute || ''}
                      onChange={(e) => update({ attribute: e.target.value })}
                    />
                  </label>
                )}
                <label>
                  {p3Assert(s)
                    ? '预期值'
                    : s.action === 'press'
                      ? '按键'
                      : '输入值'}
                  <input
                    value={s.value ?? ''}
                    onChange={(e) => update({ value: e.target.value })}
                  />
                </label>
              </div>
            )}
            <details key={idx} className="p3-adv">
              <summary>高级参数</summary>
              <div className="p3-fields">
                <label>
                  超时（毫秒）
                  <input
                    type="number"
                    min="200"
                    max="30000"
                    step="100"
                    value={s.timeout ?? 4500}
                    onChange={(e) =>
                      update({
                        timeout: e.target.value === '' ? '' : +e.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <small>使用 ${'{input.参数名}'} 引用运行配置中的测试数据。</small>
            </details>
            <div className="p3-prev">
              <strong>上一步</strong>
              <div>
                {idx
                  ? seq[idx - 1].label + ' · 完成后执行当前动作'
                  : '这是第一步'}
              </div>
            </div>
            {!cleanup && x.kind === 'script' && p3Assert(s) && (
              <div className="p3-link">
                <b>关联业务预期</b>
                <B link onClick={openExpected}>
                  {linked ? '修改关联' : '关联预期'}
                </B>
                <div>{linked?.text || '未关联'}</div>
              </div>
            )}
          </div>
        ) : (
          <div className="p3-box">
            <p>点击“添加步骤”配置{cleanup ? '清理动作' : '操作和断言'}。</p>
          </div>
        )}
      </div>
    </>
  );
}
function P3Expected({ x, X, source, focused }) {
  const [editing, set] = useState(false);
  const ex = x.expectations || [],
    asserts = x.steps.filter(p3Assert);
  const ids = new Set(asserts.map((s) => s.expectationId));
  const update = (expectations) =>
    X({
      ...x,
      expectations,
      expect: expectations.map((e) => e.text).join('\n'),
    });
  const add = () => {
    set(true);
    update([...ex, { id: crypto.randomUUID(), text: '' }]);
  };
  return (
    <div className="p3-expect">
      <div className="p3-box">
        <div className="p3-seq-heading">
          <b>来源预期与断言</b>
          <span
            className={
              ex.length && ex.every((e) => ids.has(e.id)) ? 'matched' : ''
            }
          >
            已绑定 {ex.filter((e) => ids.has(e.id)).length} / {ex.length} 项
          </span>
        </div>
        {ex.map((e, i) => (
          <details className="p3-condition" key={e.id} open>
            <summary>
              <code>{p3Num(i)}</code>
              <span>{e.text || '待填写预期'}</span>
              <em className={ids.has(e.id) ? 'matched' : ''}>
                已绑定 {asserts.filter((s) => s.expectationId === e.id).length}{' '}
                项
              </em>
              <ChevronDown />
            </summary>
            {editing && (
              <div className="line">
                <textarea
                  aria-label={'业务预期 ' + (i + 1)}
                  value={e.text}
                  onChange={(ev) =>
                    update(
                      ex.map((a) =>
                        a === e ? { ...a, text: ev.target.value } : a,
                      ),
                    )
                  }
                />
                <B
                  disabled={!!e.point}
                  title={e.point ? '在更多中修改关联测试点' : '删除预期'}
                  onClick={() => {
                    const left = ex.filter((a) => a !== e);
                    X({
                      ...x,
                      expectations: left,
                      expect: left.map((a) => a.text).join('\n'),
                      steps: x.steps.map((s) =>
                        s.expectationId === e.id
                          ? { ...s, expectationId: undefined }
                          : s,
                      ),
                    });
                  }}
                >
                  删除
                </B>
              </div>
            )}
            <small>关联脚本断言</small>
            {x.steps.map(
              (s, n) =>
                p3Assert(s) && (
                  <label key={n} className={focused === n ? 'focus' : ''}>
                    <input
                      type="checkbox"
                      checked={s.expectationId === e.id}
                      onChange={async (ev) => {
                        const checked = ev.target.checked;
                        if (
                          checked &&
                          ids.has(s.expectationId) &&
                          s.expectationId &&
                          !await confirmAction('将这条断言从原预期移到当前预期？')
                        )
                          return;
                        X({
                          ...x,
                          steps: x.steps.map((v, k) =>
                            k === n
                              ? {
                                  ...v,
                                  expectationId: checked
                                    ? e.id
                                    : undefined,
                                }
                              : v,
                          ),
                        });
                      }}
                    />
                    <div>
                      <b>{s.label}</b>
                      <small>{p3Summary(s)}</small>
                    </div>
                  </label>
                ),
            )}
            {!asserts.length && <p>请先在执行步骤中添加断言。</p>}
          </details>
        ))}
        {!ex.length && (
          <p>
            暂无业务预期。
            <B link onClick={add}>
              添加预期
            </B>
          </p>
        )}
      </div>
      <details className="p3-adv">
        <summary>查看来源快照</summary>
        {source.map((p) => {
          const current = autoExpectation(p);
          const original = ex.find((e) => e.point === p.id)?.text;
          return (
            <div key={p.id}>
              <p>{p.module} / {p.name}　{original || current}</p>
              {original && original !== current && <p>当前测试点预期　{current}</p>}
            </div>
          );
        })}
        {!source.length && <p>{x.expect || '未关联来源测试点'}</p>}
      </details>
      <div className="p3-expect-tools">
        <B link onClick={() => set(!editing)}>
          {editing ? '完成编辑' : '编辑预期'}
        </B>
        <B link onClick={add}>
          添加业务预期
        </B>
      </div>
    </div>
  );
}
function P3Config({ x, X }) {
  const { list, tell } = use();
  const datasets = x.datasets || [];
  const setRow = (n, patch) =>
    X({
      ...x,
      datasets: datasets.map((r, i) => (n === i ? { ...r, ...patch } : r)),
    });
  const flow = find(list('flow'), x.flow);
  return (
    <>
      <div className="p3-box">
        <h3>{x.kind === 'script' ? '用例信息' : '流程信息'}</h3>
        <div className="p3-fields">
          <label>
            {x.kind === 'script' ? '用例名称' : '流程名称'}
            <input
              value={x.name}
              onChange={(e) => X({ ...x, name: e.target.value })}
            />
          </label>
          <label>
            测试环境
            <Sel
              label="测试环境"
              options={list('env')}
              value={x.env}
              empty="选择环境"
              on={(env) =>
                X({ ...x, env, login: '', flow: '', flowRev: undefined })
              }
            />
          </label>
        </div>
        <div className="p3-fields">
          <label>
            登录状态
            <Sel
              options={list('login').filter((l) => l.env === x.env)}
              value={x.login}
              label="登录状态"
              empty="不复用登录态"
              on={(login) => X({ ...x, login })}
            />
          </label>
          {x.kind === 'script' && (
            <label>
              公共流程
              <Sel
                label="公共流程"
                options={list('flow').filter((f) => !f.env || f.env === x.env)}
                value={x.flow}
                empty="不引用"
                on={(flow) =>
                  X({ ...x, flow, flowRev: find(list('flow'), flow)?.rev })
                }
              />
              {flow && (
                <small>
                  已引用 v{x.flowRev || flow.rev}　
                  {!!x.flowRev && flow.rev !== x.flowRev && (
                    <B link onClick={() => X({ ...x, flowRev: flow.rev })}>
                      更新到 v{flow.rev}
                    </B>
                  )}
                </small>
              )}
            </label>
          )}
        </div>
        <label className="field">
          操作步骤
          <textarea
            value={x.text || ''}
            onChange={(e) => X({ ...x, text: e.target.value })}
          />
        </label>
      </div>
      {x.kind === 'script' && (
        <div className="p3-box">
          <div className="line">
            <h3>数据集</h3>
            <i />
            <B
              disabled={datasets.length >= 200}
              onClick={() =>
                X({
                  ...x,
                  datasets: [
                    ...datasets,
                    { name: '数据集 ' + (datasets.length + 1), params: {} },
                  ],
                })
              }
            >
              <Plus />
              添加数据集
            </B>
          </div>
          <p>
            每组数据单独回放。步骤中用 <code>{'${input.名称}'}</code>{' '}
            引用参数。执行时输入的值优先于数据集和环境变量。请勿填写凭据。
          </p>
          {datasets.map((r, n) => (
            <div key={n} className="p3-dataset">
              <div className="line">
                <b>{p3Num(n)}</b>
                <input
                  aria-label={'数据集名称 ' + (n + 1)}
                  value={r.name}
                  onChange={(e) => setRow(n, { name: e.target.value })}
                />
                <i />
                <B
                  onClick={() =>
                    X({
                      ...x,
                      datasets: [...datasets, { ...r, name: r.name + ' 副本' }],
                    })
                  }
                >
                  复制
                </B>
                <B
                  onClick={() =>
                    X({ ...x, datasets: datasets.filter((_, i) => i !== n) })
                  }
                >
                  删除数据集
                </B>
              </div>
              <Vars
                add="添加参数"
                rows={Object.entries(r.params).map(([key, value]) => ({
                  key,
                  value: String(value),
                }))}
                on={(rows) => {
                  const params = Object.fromEntries(
                    rows.map((a) => [a.key, a.value]),
                  );
                  if (Object.keys(params).length !== rows.length)
                    return tell('请填写不重复的参数名称');
                  setRow(n, { params });
                }}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
function P3Script({ x, dirty, index }) {
  const { call, nav, busy } = use();
  const [source, setSource] = useState(null);
  const file = source?.rev === x.rev && !dirty ? source : null;
  return (
    <div className="p3-box">
      <div className="line">
        <h3>Playwright 脚本</h3>
        <i />
        {!file ? (
          <B
            disabled={busy || dirty || !!x.draft}
            onClick={() =>
              call({ op: 'exportPlaywright', id: x.id, rev: x.rev }, (v) =>
                setSource({ ...v, rev: x.rev }),
              )
            }
          >
            查看脚本
          </B>
        ) : (
          <B onClick={() => saveFile(file.name, file.source)}>
            <Download />
            下载脚本
          </B>
        )}
      </div>
      <p>
        {dirty || x.draft
          ? '请保存为正式用例，再导出本地脚本。'
          : '本地 HTML 可独立回放。下载后在已安装浏览器和 Playwright 的环境执行。'}
      </p>
      {file && (
        <>
          <code>node "{file.name}"</code>
          <pre>{file.source}</pre>
        </>
      )}
      <h3>另存为公共流程</h3>
      <p>复用当前用例前 {index + 1} 步。在执行步骤中选择截止步骤。</p>
      <B
        disabled={busy || dirty || !x.steps.length}
        title={dirty ? '请先保存当前修改' : '保存公共流程'}
        onClick={() =>
          call(
            {
              op: 'save',
              item: {
                kind: 'flow',
                name: x.name,
                env: x.env,
                login: x.login,
                steps: x.steps
                  .slice(0, index + 1)
                  .map(({ expectationId, expectIds, ...s }) => s),
              },
            },
            (v) => nav('公共流程', v.id),
          )
        }
      >
        保存公共流程
      </B>
    </div>
  );
}
function StepEditor({ initial }) {
  return <P3Editor initial={initial} key={initial.id} />;
}
function P3Editor({ initial }) {
  const { nav, page, call, list, M, busy, archive, history, d, tell } = use();
  const saved = useRef(initial),
    [x, X] = useState(initial),
    [tab, A] = useState(0),
    [sub, S] = useState(0),
    [indices, I] = useState({ steps: 0, cleanup: 0 }),
    [versions, V] = useState([]),
    [focus, F] = useState(-1);
  const dirty = saved.current !== x,
    script = x.kind === 'script',
    field = sub === 1 ? 'cleanup' : 'steps',
    seq = x[field] || [],
    idx = indices[field];
  const menu = useRef();
  const set = (i) => I({ ...indices, [field]: i });
  const source = [...new Set([x.point, ...(x.points || [])])]
    .map((k) => find(list('point'), k))
    .filter(Boolean);
  const allowLeave = useUnsavedChanges(dirty);
  const back = () => nav(page, '', d.ws, x.draft && script ? { tab: 'draft' } : {});
  useChatScope({ ids: [x.id], env: x.env, rev: x.rev });
  const exportable = script && !x.draft;
  const goExpected = (n = -1) => {
    F(n);
    A(0);
    S(2);
  };
  const actions = script ? ['执行步骤', '清理步骤', '业务预期'] : ['执行步骤'];
  const state = dirty
    ? '未保存'
    : x.draft
      ? '草稿'
      : runState(
          latest(
            list('run').filter((r) => r.op !== 'debug' && r.op !== 'autonomous'),
            x,
            d.scriptResults,
          )?.status,
        );
  const save = (publish) => {
    call({ op: 'save', item: publish ? { ...x, draft: false } : x }, (v) => {
      saved.current = v;
      X(v);
      tell(publish ? '已转为正式用例' : '已保存 v' + v.rev);
      if (tab === 2) history(v).then(V);
    });
  };
  const ex =
    x.expectations ??
    (source.length
      ? source
          .map((p) => ({ id: p.id, text: autoExpectation(p), point: p.id }))
          .filter((e) => e.text)
      : x.expect
        ? [{ id: 'legacy', text: x.expect }]
        : []);
  const bind = (v) => X({ ...v, expectations: v.expectations || ex });
  useEffect(() => {
    const onPointer = (e) => {
      if (menu.current && !menu.current.contains(e.target))
        menu.current.open = false;
    };
    const onKey = (e) => {
      if (e.key === 'Escape' && menu.current) menu.current.open = false;
    };
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, []);
  return (
    <div className="p3-editor">
      <B link className="p3-back link" onClick={back}>
        <ArrowLeft />
        {script ? '返回用例列表' : '返回公共流程'}
      </B>
      <div className="p3-head">
        <div>
          <h1>{x.name}</h1>
          <span data-state={state}>{state}</span>
        </div>
        <div className="p3-actions">
          <details ref={menu}>
            <summary>
              更多
              <ChevronDown />
            </summary>
            <div onClick={() => (menu.current.open = false)}>
              <B onClick={() => A(1)}>{script ? '用例信息' : '流程信息'}</B>
              {script && (
                <>
                  <B
                    disabled={dirty || !x.steps.length}
                    title={dirty ? '请先保存步骤' : '在本地原型执行'}
                    onClick={() =>
                      nav('逐步调试', '', d.ws, {
                        script: x.id,
                        until: indices.steps + 1,
                      })
                    }
                  >
                    逐步调试
                  </B>
                  <B disabled={dirty} onClick={() => M(<Capture point={x} />)}>
                    重新生成
                  </B>
                  <B
                    onClick={() =>
                      M(
                        <PointLink
                          x={x}
                          set={(v) => {
                            X(v);
                            goExpected();
                          }}
                        />,
                      )
                    }
                  >
                    关联模块测试点
                  </B>
                  <B onClick={() => A(3)}>另存为公共流程</B>
                </>
              )}
              <B onClick={() => archive(saved.current, () => { allowLeave(); nav(page); })}>
                {script ? '删除用例' : '删除流程'}
              </B>
            </div>
          </details>
          {exportable && (
            <B
              className="p3-play"
              disabled={dirty || busy || !!d.active}
              title={dirty ? '请先保存步骤' : '执行用例'}
              onClick={() => M(<Replay rows={[x]} />)}
            >
              <Play />
              执行用例
            </B>
          )}
        </div>
      </div>
      <div className="p3-meta">
        <span>
          {x.origin || (source.length ? '模块测试点' : '手动创建')} · v{x.rev}
        </span>
        <code>{script ? 'CAS_' + x.id.slice(0, 16) : code(x)}</code>
        <span>
          更新于{' '}
          {x.updated
            ? new Date(x.updated).toLocaleString('sv-SE').replaceAll('-', '/')
            : '—'}
        </span>
      </div>
      <div className="p3-nav">
        {(script
          ? ['步骤与断言', '运行配置', '执行记录', '自动化脚本']
          : ['步骤与断言', '运行配置', '执行记录']
        ).map((name, i) => (
          <button
            key={i}
            aria-selected={i === tab}
            onClick={async () => {
              A(i);
              if (i === 2) V(await history(x));
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {tab === 0 && (
        <>
          <div className="p3-choices">
            {actions.map((label, i) => (
              <button
                key={i}
                aria-selected={sub === i}
                onClick={() => {
                  F(-1);
                  S(i);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {sub === 2 ? (
            <P3Expected
              x={{ ...x, expectations: ex }}
              X={bind}
              source={source}
              focused={focus}
            />
          ) : (
            <P3Sequence
              key={field}
              {...{ x, field, seq, idx }}
              select={set}
              change={(next) => X({ ...x, [field]: next })}
              openExpected={() => goExpected(idx)}
            />
          )}
        </>
      )}
      {tab === 1 && <P3Config x={x} X={X} />}
      {tab === 2 && (
        <div className="p3-box">
          <h3>执行记录</h3>
          {!list('run').some((a) => a.script === x.id) && <p>暂无执行记录</p>}
          {list('run')
            .filter((a) => a.script === x.id)
            .reverse()
            .sort(newestExecution)
            .map((a) => (
              <div className="line" key={a.id}>
                <Tag>{a.status}</Tag>
                {date(a.date || a.updated)}　v{a.version}　
                {a.op === 'debug' ? '逐步调试' : a.datasetName || '回放'}
                <i />
                <B link onClick={() => M(<Result run={a} />)}>
                  查看详情
                </B>
              </div>
            ))}
          <h3>历史版本</h3>
          {versions.map((v) => (
            <details key={v.rev}>
              <summary>
                v{v.rev}　{date(v.updated)}
              </summary>
              <pre>{JSON.stringify(v.steps, null, 2)}</pre>
            </details>
          ))}
        </div>
      )}
      {tab === 3 && <P3Script x={x} dirty={dirty} index={indices.steps} />}
      <footer>
        <small>
          当前版本 v{x.rev}
          {dirty ? ' · 未保存' : ''}
        </small>
        <i />
        {script && x.draft && (
          <B disabled={busy} onClick={() => save(false)}>
            保存草稿
          </B>
        )}
        <B
          primary
          disabled={busy || (x.draft && !x.steps.length)}
          onClick={() => save(script && x.draft)}
        >
          {script ? (x.draft ? '转为正式用例' : '生成脚本并保存') : '保存'}
        </B>
      </footer>
    </div>
  );
}
const checks = (x) =>
  (x.steps || []).filter(
    (s) => !['click', 'press', 'select', 'fill', 'reload'].includes(s.action),
  ).length;
const toggle = (ids, id) =>
  ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id];
const newestExecution = (a, b) =>
  (Date.parse(b.date || b.updated) || 0) - (Date.parse(a.date || a.updated) || 0);
const latest = (runs, x, results) => {
  const item = results?.[x.id];
  if (item) return { ...item, id: item.run };
  // Older workspaces without aggregated results, and public flow validations.
  return runs
    .filter(
      (r) =>
        (r.script === x.id && (r.legacy ? x.rev === 1 : r.version === x.rev)) ||
        (r.draft === x.id && x.rev === 1),
    )
    .reverse()
    .sort(newestExecution)[0];
};
function CaseShelf({ trash = false }) {
  const { list, nav, call, M, archive, busy, tell, ws } = use();
  const [q, Q] = useState(''),
    [bin, setBin] = useState(null),
    [error, fail] = useState(''),
    [n, N] = useState(0);
  useEffect(() => {
    if (!trash) return;
    let on = true;
    api(ws, { op: 'caseBin' })
      .then((r) => on && setBin(r.items))
      .catch((e) => on && fail(e.message));
    return () => {
      on = false;
    };
  }, [ws, trash]);
  const pool = trash
    ? bin || []
    : list('script')
        .filter((s) => s.draft)
        .reverse();
  const rows = pool.filter((x) =>
    (x.name + code(x) + (x.module || ''))
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  return (
    <Dialog
      wide
      title={trash ? '回收站' : '历史草稿'}
      sub="自动化用例"
      close={() => M(null)}
    >
      <section className="p3-shelf">
        <div className="line">
          <h3>
            {trash ? '已移除的用例' : '用例草稿'}（{rows.length}）
          </h3>
          <i />
          <Query
            v={q}
            on={(v) => {
              N(0);
              Q(v);
            }}
            placeholder="搜索用例名称、编号或模块"
          />
        </div>
        <Table
          heads={['用例名称', '来源', trash ? '移除时间' : '最后修改', '操作']}
          empty={error || (trash && !bin ? '正在读取回收站' : '暂无匹配用例')}
        >
          {rows.slice(10 * n, 10 * n + 10).map((x) => (
            <tr key={x.id}>
              <td>
                {x.name}
                <small>
                  {code(x)}　v{x.rev}
                </small>
              </td>
              <td>{x.origin || '手动创建'}</td>
              <td>{date(x.updated)}</td>
              <td>
                {trash ? (
                  <B
                    link
                    disabled={busy}
                    onClick={() =>
                      call({ op: 'caseRestore', id: x.id, rev: x.rev }, (s) => {
                        setBin(bin.filter((y) => y.id !== x.id));
                        M(null);
                        tell(
                          s.restoreNote ||
                            (s.draft ? '已恢复至历史草稿' : '已恢复至正式用例'),
                        );
                      })
                    }
                  >
                    恢复
                  </B>
                ) : (
                  <>
                    <B link onClick={() => nav('自动化用例', x.id)}>
                      继续编辑
                    </B>
                    <B link onClick={() => M(<Capture point={x} />)}>
                      重新录制
                    </B>
                    <B link onClick={() => archive(x)}>
                      移入回收站
                    </B>
                  </>
                )}
              </td>
            </tr>
          ))}
        </Table>
        {rows.length > 10 && <Pager rows={rows} n={n} set={N} />}
      </section>
    </Dialog>
  );
}
function CaseRecordings({ rows }) {
  const { d, list, nav, M } = use();
  const [q, Q] = useState(''),
    [n, N] = useState(0);
  const filtered = rows.filter((v) =>
    (v.name + (v.note || '')).includes(q.trim()),
  );
  return (
    <section className="p3-records">
      <AutoProgress token={d.active} />
      <div className="line">
        <h3>录制进度</h3>
        <i />
        <Query
          v={q}
          on={(v) => {
            Q(v);
            N(0);
          }}
          placeholder="搜索任务名称或结果"
        />
      </div>
      <Table
        heads={['任务名称', '录制方式', '环境', '状态', '录制结果', '操作']}
        empty="暂无录制任务"
      >
        {filtered.slice(n * 10, n * 10 + 10).map((x) => {
          const saved =
            find(list('script'), x.draft) ||
            list('script').find((a) => a.originRun === x.id);
          const auto = x.op === 'autonomous',
            job = d.tasks?.find((j) => j.token === x.token);
          const running = d.active === x.token,
            stage = running ? job?.stage : '';
          return (
            <tr key={x.id}>
              <td>
                {x.name}
                <small>{date(x.date)}</small>
              </td>
              <td>{x.op === 'capture' ? '手动录制' : 'AI 录制'}</td>
              <td>{x.environment}</td>
              <td>
                <Tag>{running ? job?.status || x.status : x.status}</Tag>
              </td>
              <td>{stage || x.note || (saved ? '已保存' : '未生成草稿')}</td>
              <td>
                {saved && (
                  <B link onClick={() => nav('自动化用例', saved.id)}>
                    {saved.draft ? '查看草稿' : '查看用例'}
                  </B>
                )}
                {auto && (
                  <B
                    link
                    onClick={() =>
                      nav('探索测试', x.id, d.ws, { tab: 'history', report: 1 })
                    }
                  >
                    查看报告
                  </B>
                )}
                {!running && !saved && (
                  <B
                    link
                    onClick={() =>
                      M(
                        <Capture
                          point={{
                            name: x.name,
                            env: x.env,
                            expect: x.goal,
                            point: x.ids?.[0],
                          }}
                          manual={x.op === 'capture'}
                        />,
                      )
                    }
                  >
                    重新录制
                  </B>
                )}
              </td>
            </tr>
          );
        })}
      </Table>
      <Pager rows={filtered} n={n} set={N} />
    </section>
  );
}
function P3Pages({ count, n, N, size, resize }) {
  const [input, set] = useState('');
  const pages = Math.max(1, Math.ceil(count / size)),
    start = Math.max(0, Math.min(n - 2, pages - 5));
  const jump = () => {
    if (input && Number.isInteger(+input)) {
      N(Math.max(0, Math.min(pages - 1, +input - 1)));
      set('');
    }
  };
  return (
    <footer className="p3-pages">
      <span>
        共 {count} 条 <b aria-hidden="true" className="page-dot" /> 第 {n + 1} / {pages} 页
      </span>
      <i />
      <label>
        每页
        <Sel
          label="每页条数"
          options={['10', '20', '50']}
          value={size}
          on={(v) => {
            resize(+v);
            N(0);
          }}
        />
        条
      </label>
      <B disabled={!n} onClick={() => N(n - 1)}>
        上一页
      </B>
      {Array.from({ length: Math.min(5, pages) }, (_, i) => i + start).map(
        (i) => (
          <B
            key={i}
            primary={i === n}
            aria-current={i === n ? 'page' : undefined}
            onClick={() => N(i)}
          >
            {i + 1}
          </B>
        ),
      )}
      <B disabled={n >= pages - 1} onClick={() => N(n + 1)}>
        下一页
      </B>
      <input
        aria-label="跳转页码"
        type="number"
        value={input}
        placeholder={String(n + 1)}
        onChange={(e) => set(e.target.value)}
        min="1"
        max={pages}
        onKeyDown={(e) => e.key === 'Enter' && jump()}
      />
      <B onClick={jump}>跳转</B>
    </footer>
  );
}
function Cases() {
  const { item, currentRoute } = use();
  if (currentRoute.tab === 'replay') return <P3ReportRoute />;
  if (item?.kind === 'script') return <StepEditor initial={item} />;
  return <CaseFolder />;
}
function CaseFolder() {
  const { list, nav, page, M, d, busy, refresh, tell, archive } = use();
  const [record, A] = useState(route().tab === 'record'),
    [q, Q] = useState(''),
    [env, E] = useState(''),
    [origin, O] = useState(''),
    [status, S] = useState(''),
    [ids, I] = useState([]),
    [size, resize] = useState(10),
    [n, N] = useState(0),
    [filter, F] = useState(''),
    [closed, C] = useState([]),
    [tree, T] = useState(''),
    [fold, H] = useState(false);
  useChatScope({ ids: record ? [] : ids, env, status });
  useEffect(() => {
    if (route().tab === 'draft') M(<CaseShelf />);
  }, []);
  const all = list('script').reverse(),
    scripts = all.filter((x) => !x.draft),
    drafts = all.length - scripts.length,
    runs = list('run');
  const records = runs
    .filter(
      (x) =>
        x.caseRecord ||
        (['generate', 'capture'].includes(x.op) && !x.savedFlow && !x.suite),
    )
    .reverse().sort(newestExecution);
  const points = new Map(list('point').map((x) => [x.id, x]));
  const modules = new Map();
  const paths = new Map();
  const group = (m, s) => {
    if (!modules.has(m)) modules.set(m, new Set());
    if (s) modules.get(m).add(s);
  };
  const locate = (x, p) => {
    const [m, ...rest] = (x.module || p?.module || '未分组').split(
      /\s*(?:\/|＞|>)\s*/,
    );
    return [m, rest.join(' / ') || x.scenario || p?.scenario || ''];
  };
  for (const pt of points.values()) if (pt.module) group(...locate(pt));
  for (const x of scripts) {
    const parts = locate(x, points.get(x.point || x.points?.[0]));
    paths.set(x.id, parts);
    group(...parts);
  }
  const byModule = (x, m, s) => {
    const [a, b] = paths.get(x.id);
    return a === m && (!s || b === s);
  };
  const byCase = new Map();
  for (const r of runs) {
    if (r.op === 'debug' || r.op === 'autonomous' || !r.script) continue;
    if (!byCase.has(r.script)) byCase.set(r.script, []);
    byCase.get(r.script).push(r);
  }
  const map = new Map(
    scripts.map((x) => [x.id, latest(byCase.get(x.id) || [], x, d.scriptResults)]),
  );
  // A legacy result can be inspected even when it cannot verify today's pins.
  const historyFor = (x) => (byCase.get(x.id) || [])
    .filter((r) => !r.caseRecord && (!r.op || r.op === 'run'))
    .sort(newestExecution)[0];
  const inspectHistory = (x, run) => {
    const reason = run.legacy || !run.version || !run.envRev
      ? '这次回放未记录完整的用例和环境版本，无法核实是否适用于当前配置。'
      : run.version !== x.rev
        ? '这次回放使用的是 v' + run.version + '，当前用例已更新到 v' + x.rev + '。'
        : run.parameterNames?.length
          ? '这次回放临时修改过参数，不能替代默认数据组的结果。'
          : '这次回放的环境、来源修订、数据组或执行方式与当前配置不匹配。';
    M(
      <Dialog
        title="历史回放"
        sub={x.name}
        close={() => M(null)}
        foot={<>
          <B onClick={() => M(null)}>关闭</B>
          <B primary onClick={() => nav(page, run.id, d.ws, { tab: 'replay' })}>查看回放</B>
        </>}
      >
        <p>当前版本　<Tag>{runState(map.get(x.id)?.status)}</Tag></p>
        <p>历史结果　<Tag>{runState(run.status)}</Tag>　{date(run.date || run.updated)}</p>
        <p>{reason} 请核对配置后重新执行。</p>
      </Dialog>,
    );
  };
  const showResult = (x, result) => {
    const open = (id) => {
      M(null);
      nav(page, id, d.ws, { tab: 'replay' });
    };
    if (!(result.evidence?.length > 1)) return open(result.id);
    const dates = new Map(runs.map((r) => [r.id, r.date]));
    M(
      <Dialog title="数据组执行结果" sub={x.name} close={() => M(null)}>
        <Table heads={['数据组', '结果', '执行时间', '操作']}>
          {result.evidence.map((e, index) => (
            <tr key={index}>
              <td>{e.dataset || '第 ' + (index + 1) + ' 组'}</td>
              <td><Tag>{e.status}</Tag></td>
              <td>{dates.get(e.run) ? date(dates.get(e.run)) : '—'}</td>
              <td>{e.run ? <B link onClick={() => open(e.run)}>查看回放</B> : '—'}</td>
            </tr>
          ))}
        </Table>
      </Dialog>,
    );
  };
  const src = (x) => x.origin || '手动创建';
  const verdict = (x) => runState(map.get(x.id)?.status);
  const match = (s, k) => s.toLowerCase().includes(k.trim().toLowerCase());
  const canFilter = (s) => {
    S(s);
    N(0);
    I([]);
  };
  const change = (fn) => (v) => {
    fn(v);
    canFilter('');
  };
  const filtered = scripts.filter(
    (x) =>
      (!filter || byModule(x, ...filter)) &&
      (!env || env === x.env) &&
      (!origin || origin === src(x)) &&
      match([x.name, code(x), src(x), ...paths.get(x.id)].join(' '), q),
  );
  const rows = filtered.filter((x) => !status || verdict(x) === status);
  const lastPage = Math.max(0, Math.ceil(rows.length / size) - 1),
    idx = Math.min(n, lastPage);
  const shown = rows.slice(idx * size, (idx + 1) * size),
    selected = rows.filter((x) => ids.includes(x.id)),
    allOn = !!shown.length && shown.every((x) => ids.includes(x.id));
  const folders = [...modules.entries()];
  const open = (a = '') => {
    change(F)(a);
  };
  const selectAll = () =>
    I(
      allOn
        ? ids.filter((id) => !shown.some((s) => s.id === id))
        : [...new Set([...ids, ...shown.map((x) => x.id)])],
    );
  const basket = selected.length > 0;
  const reset = () => {
    T('');
    Q('');
    E('');
    O('');
    C([]);
    open();
  };
  return (
    <div className="p3-cases">
      <Header title="自动化用例">
        <B onClick={() => M(<CaseShelf />)}>
          <CaseClock />
          历史草稿 <em>{drafts}</em>
        </B>
        <B onClick={() => M(<CaseShelf trash />)}>
          <CaseTrash />
          回收站
        </B>
        <B onClick={() => M(<Capture manual />)}>
          <CaseRecord />
          手动录制
        </B>
        <B onClick={() => M(<Capture />)}>
          <Sparkles />
          AI 录制生成
        </B>
      </Header>
      <div className="p3-switch" role="tablist">
        {[
          ['正式用例', scripts.length],
          ['录制进度', records.length],
        ].map(([s, num], i) => (
          <button
            key={s}
            role="tab"
            aria-selected={record === !!i}
            onClick={() => A(!!i)}
          >
            {s}
            <em>{num}</em>
          </button>
        ))}
      </div>
      {record ? (
        <CaseRecordings rows={records} />
      ) : (
        <div className={'p3-library' + (fold ? ' mini' : '')}>
          <div className="p3-branch">
            <header>
              {!fold && (
                <>
                  <b>功能模块</b>
                  <i />
                  <B
                    link
                    aria-label="刷新目录"
                    title="刷新目录"
                    onClick={() => {
                      reset();
                      refresh().catch((e) => tell(e.message));
                    }}
                  >
                    <RefreshCw />
                  </B>
                </>
              )}
              <B
                link
                aria-label={fold ? '展开目录' : '收起目录'}
                onClick={() => H(!fold)}
              >
                {fold ? <ChevronRight /> : <CaseLeft />}
              </B>
            </header>
            {!fold && (
              <>
                <input
                  aria-label="搜索模块或分支"
                  placeholder="搜索模块或分支"
                  value={tree}
                  onChange={(e) => T(e.target.value)}
                />
                <div className="p3-nodes">
                  <button aria-current={!filter} onClick={() => open()}>
                    <FileCheck />
                    全部用例
                    <i />
                    {scripts.length}
                  </button>
                  {folders
                    .filter(
                      ([m, subs]) =>
                        match(m, tree) || [...subs].some((s) => match(s, tree)),
                    )
                    .map(([m, subs]) => {
                      const isOpen = !closed.includes(m) || !!tree;
                      const total = scripts.filter((x) =>
                        byModule(x, m),
                      ).length;
                      return (
                        <React.Fragment key={m}>
                          <div className="p3-sub">
                            {!!subs.size && (
                              <button
                                aria-label={(isOpen ? '收起' : '展开') + m}
                                onClick={() => C(toggle(closed, m))}
                              >
                                {isOpen ? <ChevronDown /> : <ChevronRight />}
                              </button>
                            )}
                            <button
                              aria-current={filter[0] === m && !filter[1]}
                              onClick={() => open([m])}
                            >
                              <Folder />
                              <span>{m}</span>
                              <i />
                              {total || ''}
                            </button>
                          </div>
                          {isOpen &&
                            [...subs]
                              .filter((s) => match(m, tree) || match(s, tree))
                              .map((s) => (
                                <button
                                  key={s}
                                  className="p3-leaf"
                                  aria-current={
                                    filter[0] === m && filter[1] === s
                                  }
                                  onClick={() => open([m, s])}
                                >
                                  <Folder />
                                  <span>{s}</span>
                                  <i />
                                  {scripts.filter((x) => byModule(x, m, s))
                                    .length || ''}
                                </button>
                              ))}
                        </React.Fragment>
                      );
                    })}
                </div>
              </>
            )}
          </div>
          <div className="p3-grid">
            <div className="p3-criteria">
              <Query
                v={q}
                on={change(Q)}
                placeholder="搜索用例名称、编号或来源"
              />
              <Sel
                options={list('env')}
                value={env}
                on={change(E)}
                empty="全部环境"
              />
              <Sel
                options={[...new Set(scripts.map(src))]}
                value={origin}
                on={change(O)}
                empty="全部来源"
              />
            </div>
            <div className="p3-pills">
              {['', ...new Set(filtered.map(verdict))].map((s) => (
                <button
                  key={s}
                  aria-pressed={status === s}
                  onClick={() => canFilter(s)}
                >
                  {s && <u data-state={s} />}
                  <span>{s || '全部'}</span>
                  {
                    (s ? filtered.filter((x) => verdict(x) === s) : filtered)
                      .length
                  }
                </button>
              ))}
              {(status || q || env || origin || filter || tree) && (
                <B link onClick={reset}>
                  重置筛选
                </B>
              )}
              {basket && (
                <>
                  <i />
                  <B link onClick={() => M(<Replay rows={selected} />)}>
                    执行所选（{selected.length}）
                  </B>
                  <B
                    link
                    onClick={() =>
                      nav('测试套件', '', d.ws, {
                        tab: 'edit',
                        ids: selected.map((s) => s.id).join(','),
                      })
                    }
                  >
                    保存为套件
                  </B>
                  {selected.length === 1 && (
                    <B
                      link
                      disabled={busy}
                      onClick={() => archive(selected[0], () => I([]))}
                    >
                      移入回收站
                    </B>
                  )}
                  <B link onClick={() => I([])}>
                    取消选择
                  </B>
                </>
              )}
            </div>
            <div className="p3-lines">
              <table>
                <colgroup>
                  {[5.2, 31, 14.2, 15, 11.7, 12, 10.9].map((v) => (
                    <col key={v} style={{ width: v + '%' }} />
                  ))}
                </colgroup>
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        aria-label="选择本页"
                        checked={allOn}
                        disabled={!shown.length}
                        ref={(el) => {
                          if (el)
                            el.indeterminate =
                              !allOn && shown.some((x) => ids.includes(x.id));
                        }}
                        onChange={selectAll}
                      />
                    </th>
                    {[
                      '用例名称',
                      '来源',
                      '环境 / 登录状态',
                      '步骤 / 断言',
                      '最近回放',
                      '操作',
                    ].map((s) => (
                      <th key={s}>{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((x) => {
                    const r = map.get(x.id),
                      prior = r && !r.id && historyFor(x),
                      site = find(list('env'), x.env)?.name || '未配置',
                      login = find(list('login'), x.login)?.name,
                      arr = paths.get(x.id);
                    const detail = () => nav(page, x.id);
                    return (
                      <tr key={x.id} data-selected={ids.includes(x.id)}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={x.name}
                            checked={ids.includes(x.id)}
                            onChange={() => I(toggle(ids, x.id))}
                          />
                        </td>
                        <td title={x.name + '　v' + x.rev + '　' + code(x)}>
                          <button className="p3-text" onClick={detail}>
                            <strong>{x.name}</strong>{' '}
                            <small>
                              v{x.rev}　{code(x)}
                            </small>
                          </button>
                        </td>
                        <td title={[src(x), ...arr].join(' / ')}>
                          {src(x)} <small>{arr[1] || arr[0]}</small>
                        </td>
                        <td title={site + ' / ' + (login || '不复用登录态')}>
                          {site} {login && <small>{login}</small>}
                        </td>
                        <td>
                          {x.steps?.length || 0} 步
                          <small>{checks(x)} 项断言</small>
                        </td>
                        <td>
                          {r?.id ? (
                            <button
                              className="p3-text"
                              title={date(r.date) + '　查看回放'}
                              onClick={() => showResult(x, r)}
                            >
                              <Tag>{verdict(x)}</Tag>{' '}
                              <small>{date(r.date).slice(5)}</small>
                            </button>
                          ) : prior ? (
                            <button
                              className="p3-text"
                              title={'本版' + verdict(x) + '，查看历史回放'}
                              onClick={() => inspectHistory(x, prior)}
                            >
                              <small>本版{verdict(x)}</small>
                              <small>历史{runState(prior.status)}</small>
                            </button>
                          ) : (
                            <small>{verdict(x)}</small>
                          )}
                        </td>
                        <td>
                          <B link onClick={() => M(<Replay rows={[x]} />)}>
                            执行
                          </B>
                          <B link onClick={detail}>
                            详情
                          </B>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!rows.length && (
                <p className="blank">
                  {scripts.length ? '没有匹配的用例' : '暂无正式用例'}
                </p>
              )}
            </div>
            <P3Pages
              count={rows.length}
              n={idx}
              N={N}
              size={size}
              resize={resize}
            />
          </div>
        </div>
      )}
    </div>
  );
}
function Replay({
  rows,
  suite,
  initialLogin,
  datasetIndex,
  initialEnv,
  previous,
  retryIds,
}) {
  const { list, M, call, busy, nav, d } = use(),
    x = rows[0],
    envs = list('env'),
    env = initialEnv || suite?.env || x.env || '',
    [login, L] = useState(
      initialLogin || suite?.login ||
        (rows.every((r) => r.login === x.login) && x.env === env
          ? x.login || ''
          : ''),
    ),
    [flow, F] = useState(''),
    [showFlow, show] = useState(false),
    [vars, V] = useState([]),
    [mode, A] = useState('脚本回放'),
    [pointer, setPointer] = useState('显示指针'),
    [stop, S] = useState(false),
    [dataset, setDataset] = useState(datasetIndex ?? ''),
    [notice, T] = useState('');
  const chosen = find(envs, env),
    varsObj = Object.fromEntries(vars.map((v) => [v.key, v.value]));

  const missing = new Set(),
    fields = new Set();
  const failedOnly = suite?.retryIds?.length > 0;
  const datasets = rows.length === 1 ? x.datasets || [] : [];
  for (const row of rows) {
    const steps = [
      ...(find(list('flow'), flow || row.flow)?.steps || []),
      ...row.steps,
      ...(row.cleanup || []),
    ];
    const keys = steps.flatMap((s) =>
      [s.target, s.elementName, s.value].flatMap((value) =>
        [...String(value ?? '').matchAll(/\$\{([^}]+)\}/g)].map((a) =>
          a[1].replace(/^input\./, ''),
        ),
      ),
    );
    const values =
      dataset !== ''
        ? [datasets[Number(dataset)]]
        : row.datasets?.length
          ? row.datasets
          : [{}];
    for (const key of keys) {
      fields.add(key);
      if (
        !Object.hasOwn(varsObj, key) &&
        !chosen?.variables?.some((v) => v.key === key) &&
        !row.variables?.some((v) => v.key === key) &&
        values.some((set) => !Object.hasOwn(set?.params || {}, key))
      )
        missing.add(key);
    }
  }
  const keys = [...fields];
  const selectedLogin = find(list('login'), login);
  const remote = /^https?:/i.test(chosen?.url);
  const conflict = suite?.envRev && chosen?.rev !== suite.envRev
    ? '测试环境已变化，请确认后重新保存套件'
    : rows.some((r) => r.env !== env)
      ? '用例版本与测试环境不一致，请按环境分开执行'
      : rows.some((r) => (r.login || '') !== (x.login || ''))
        ? '用例绑定的登录状态不一致，请分开执行'
        : x.login && x.login !== login ? '请选择用例绑定的登录状态' : '';
  const blocked = remote && (
    !login ? '测试站回放需要选择有效的登录状态'
      : mode !== '脚本回放' ? '测试站暂时只支持脚本回放'
        : rows.some((r) => r.cleanup?.length) ? '测试站仅支持只读回放，请移除清理步骤'
          : ''
  );
  const warning =
    conflict || blocked || (login &&
    (!selectedLogin || selectedLogin.env !== env || !usable(selectedLogin))
      ? '登录状态不可用，请先检查或重新录制'
      : !chosen
        ? '请选择测试环境'
        : vars.some((v) => !v.key.trim())
          ? '请填写参数名称'
          : Object.keys(varsObj).length < vars.length
            ? '参数名称重复'
            : missing.size
              ? '缺少变量 ' + [...missing].join('、')
              : '');
  const check = () => T(warning || '用例和环境已配置，可开始回放。');
  useEffect(() => T(''), [vars, flow, env, login, mode, dataset]);
  const play = () =>
    warning
      ? check()
      : call(
          {
            op: 'run',
            ids: rows.map((r) => r.id),
            env,
            envRev: chosen.rev,
            params: varsObj,
            mode,
            visible: false,
            pointer: !remote && pointer === '显示指针',
            login,
            flow,
            flowRev: find(list('flow'), flow)?.rev,
            suite: suite?.name,
            suiteId: suite?.id,
            retryIds,
            suiteRev: suite?.rev,
            versions: Object.fromEntries(rows.map((row) => [row.id, row.rev])),
            ...(dataset !== '' ? { datasetIndex: Number(dataset) } : {}),
            failFast: stop,
          },
          ({ token }) => {
            M(null);
            if (suite) nav('测试套件', '', d.ws, { tab: 'batch', token });
            else nav('测试报告');
          },
        );
  const radios = (label, names, v, on, sub) => (
    <div>
      <b>{label}</b>
      <div className="segments">
        {names.map((a) => (
          <button key={a} aria-selected={a === v} onClick={() => on(a)}>
            <input type="radio" checked={a === v} readOnly />
            {a}
          </button>
        ))}
      </div>
      <small>{sub}</small>
    </div>
  );
  return (
    <Dialog
      title={suite ? '套件回放配置' : '用例回放配置'}
      sub="自动化用例"
      close={() => M(null)}
      foot={
        <>
          <B onClick={check}>检查准备情况</B>
          <i />
          <B onClick={() => M(null)}>取消</B>
          <B primary disabled={!chosen || !!conflict || busy || !!d.active} onClick={play}>
            <Play />
            开始回放
          </B>
        </>
      }
    >
      <div className="summary">
        <ClipboardCheck />
        <div>
          <b>{suite?.name || x.name}</b>
          <small>
            {rows.length > 1 ? rows.length + ' 条用例' : 'v' + x.rev}
          </small>
          {rows.reduce((s, r) => s + r.steps.length, 0)} 个步骤 ·{' '}
          {rows.reduce((s, r) => s + checks(r), 0)} 项断言
        </div>
      </div>
      {(conflict || notice) && <p role="status">{conflict || notice}</p>}
      <div className="pair">
        {radios(
          '回放方式',
          ['脚本回放', 'Agent 测试执行'],
          mode,
          A,
          mode === '脚本回放'
            ? '执行已保存的脚本，按顺序完成操作和检查。'
            : '仅本地 HTML，按业务目标重新规划。',
        )}
        {remote ? (
          <div>
            <b>后台运行</b>
            <small>使用独立浏览器，不打开桌面窗口。测试站仅保留脱敏截图。</small>
          </div>
        ) : radios(
          '后台运行 · 本地录屏',
          ['显示指针', '隐藏指针'],
          pointer,
          setPointer,
          '浏览器在后台操作，不打开桌面窗口。可在测试报告中回看。',
        )}
        <label>
          测试环境
          <Sel
            options={envs}
            value={env}
            disabled
          />
        </label>
        <label>
          登录状态
          <Sel
            options={list('login')
              .filter((r) => r.env === env)
              .map((r) => ({ ...r, name: r.name + '　' + sessionStatus(r) }))}
            value={login}
            disabled={!!x.login && x.login === login}
            on={L}
            label="登录状态"
            empty="不复用登录态"
          />
        </label>
      </div>
      <small className="clipEntry" title={chosen?.url}>
        入口地址　{chosen?.url}
      </small>

      {previous && (
        <p>
          独立复测使用原脚本版本。请检查当前环境和登录状态，按需重新填写临时参数。
        </p>
      )}
      {failedOnly && <p>仅复测上次失败或受阻的 {retryIds.length} 条执行记录。</p>}
      {!!datasets.length && !failedOnly && (
        <label className="field">
          测试数据集
          <Sel
            label="测试数据集"
            options={datasets.map((row, i) => ({
              id: String(i),
              name: row.name || '第 ' + (i + 1) + ' 行',
            }))}
            value={String(dataset)}
            on={setDataset}
            empty={'全部数据（' + datasets.length + '）'}
          />
        </label>
      )}
      <details open className="params replayParams">
        <summary>
          公共前置与输入参数　　{flow || x.flow ? 1 : 0} 个流程 · {vars.length}{' '}
          个输入参数
        </summary>
        <header>
          <b>公共前置流程</b>
          <B onClick={() => show(!showFlow)}>
            <Plus />
            引用公共流程
          </B>
        </header>
        {showFlow ? (
          <label className="field">
            本次引用
            <Sel
              empty="使用用例配置"
              options={list('flow').filter((x) => !x.env || x.env === env)}
              value={flow}
              on={F}
            />
          </label>
        ) : (
          <p>{find(list('flow'), flow || x.flow)?.name || '未引用公共流程'}</p>
        )}
        <h4>本次输入参数</h4>
        <small>
          用例共引用 {keys.length} 个参数，本次输入的值优先于环境数据。
        </small>
        <Vars rows={vars} on={V} add="添加覆盖参数" />
        {keys
          .filter((k) => !Object.hasOwn(varsObj, k))
          .map((k) => (
            <B link key={k} onClick={() => V([...vars, { key: k, value: '' }])}>
              ＋ {k}
            </B>
          ))}
      </details>
      {(rows.length > 1 || datasets.length > 1) && (
        <label>
          <input type="checkbox" checked={stop} onChange={() => S(!stop)} />
          失败后停止
        </label>
      )}
    </Dialog>
  );
}
// Store ordered IDs separately from their locked revisions. A newly saved script
// must never change the behavior of an existing batch silently.
function SuiteEditor({ suite, ids }) {
  const { M, call, busy, list, ws, nav, tell, d, currentRoute: args } = use();
  const regression = !suite && !!args.fromImpact;
  const scripts = list('script').filter((r) => !r.draft && (!regression || (
    !!r.env && r.env === args.regressionEnv &&
    (r.login || '') === (args.regressionLogin || '') &&
    !d.stale.includes(r.id)
  )));
  const envs = list('env').filter((r) => !regression || r.id === args.regressionEnv);
  const [init] = useState(() => {
    const members = suite?.ids || ids;
    let pins = null;
    if (regression) {
      try {
        pins = JSON.parse(args.regressionRevs || '{}');
      } catch { /* Missing pins are flagged as invalid below. */ }
    }
    return {
      kind: 'suite',
      name: regression ? args.suiteName || '' : '',
      description: '',
      env: (regression && args.regressionEnv) || find(scripts, members[0])?.env || envs[0]?.id || '',
      ...(regression ? { fromImpact: args.fromImpact } : {}),
      ...suite,
      ids: members,
      versions: Object.fromEntries(
        members.map((id) => [
          id,
          regression ? pins?.[id] : suite?.versions?.[id] || find(scripts, id)?.rev,
        ]),
      ),
    };
  });
  const [x, set] = useState(init);
  const [q, Q] = useState(''),
    [env, E] = useState(''),
    [hide, H] = useState(false),
    [n, N] = useState(0),
    [size, resize] = useState(6);
  const [drag, D] = useState(''),
    [over, O] = useState('');
  const [versions, V] = useState({});
  const [versionError, error] = useState('');
  // An older pin can belong to another environment than today's script.
  useEffect(() => {
    let alive = true;
    const older = init.ids.filter((id) => init.versions[id] && find(scripts, id)?.rev !== init.versions[id]);
    for (const id of older) {
      api(ws, null, id).then((rows) => {
        if (alive) V((prev) => ({ ...prev, [id]: rows.filter((r) => !r.deleted && !r.draft) }));
      }).catch((e) => { if (alive) error(e.message); });
    }
    return () => { alive = false; };
  }, [init, ws]);
  const flow = (s) =>
    s.module || find(list('point'), s.point)?.module || s.origin || '手动创建';
  const filtered = scripts.filter(
    (s) =>
      (!hide || !x.ids.includes(s.id)) &&
      (!env || s.env === env) &&
      [s.name, code(s), flow(s), s.id, s.origin]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const count = Math.ceil(filtered.length / size);
  const page = filtered.slice(size * n, size * (n + 1));
  const toAdd = page.filter((s) => !x.ids.includes(s.id));
  useEffect(() => {
    if (n >= count && n) N(Math.max(count - 1, 0));
  }, [count, n]);
  const dirty = JSON.stringify(x) !== JSON.stringify(init);
  const allowLeave = useUnsavedChanges(dirty);
  const resolve = (id) => {
    const s = find(scripts, id);
    if (!s || s.rev === x.versions[id]) return s;
    return versions[id]?.find((r) => r.rev === x.versions[id]);
  };
  const selected = x.ids.map(resolve);
  const chosen = find(envs, x.env);
  const changed = !!suite?.envRev && x.env === suite.env && chosen?.rev !== suite.envRev;
  const login = regression ? args.regressionLogin || '' : selected[0]?.login || '';
  const invalid = !chosen ? '请先选择有效的测试环境。'
    : regression && args.regressionEnvRev && Number(args.regressionEnvRev) !== chosen.rev
      ? '测试环境已更新，请返回回归清单重新选择。'
    : regression && x.ids.some((id) => find(scripts, id)?.rev !== x.versions[id])
      ? '用例版本已变化或需要复核，请返回回归清单重新选择。'
    : selected.some((s) => !s) ? versionError || '请检查固定版本是否可用，移除无效项后再保存。'
      : selected.some((s) => s.env !== x.env) ? '用例版本与执行环境不一致，请分开编排。'
        : selected.some((s) => (s.login || '') !== login) ? '登录状态不一致，请分开编排。'
          : '';
  const back = () => regression
    ? nav('回归清单', args.fromImpact, ws)
    : nav('测试套件', '', ws, suite ? { sid: suite.id } : {});
  const patch = (o) => set((v) => ({ ...v, ...o }));
  const editMembers = (next) => {
    if (next.length > 200) return tell('一个套件最多可编排 200 条用例');
    patch({
      ids: next,
      versions: Object.fromEntries(
        next.map((id) => [id, x.versions[id] || find(scripts, id)?.rev]),
      ),
    });
  };
  const move = (i, j) => {
    if (i === j || i < 0 || j < 0 || j >= x.ids.length) return;
    const next = x.ids.slice();
    next.splice(j, 0, next.splice(i, 1)[0]);
    patch({ ids: next });
  };
  const changeVersion = async (script) => {
    let items = versions[script.id];
    if (!items) {
      try {
        items = (await api(ws, null, script.id)).filter((s) => !s.draft && !s.deleted);
      } catch (e) {
        return tell(e.message);
      }
    }
    V((v) => ({ ...v, [script.id]: items }));
    M(
      <Dialog title="选择用例版本" sub={script.name} close={() => M(null)}>
        {items.map((v) => (
          <button
            type="button"
            className="p3-version-opt"
            key={v.rev}
            aria-selected={x.versions[v.id] === v.rev}
            onClick={() => {
              patch({ versions: { ...x.versions, [v.id]: v.rev } });
              M(null);
            }}
          >
            v{v.rev}　{v.name}
            <i />
            {date(v.updated)}
          </button>
        ))}
      </Dialog>,
    );
  };
  const save = async () => {
    if (changed && !await confirmAction('测试环境已更新，确认将此套件绑定到当前版本？')) return;
    call({ op: 'save', item: { ...x, name: x.name.trim(), login, envRev: chosen.rev } }, (y) => {
      allowLeave();
      nav('测试套件', '', ws, { sid: y.id });
    });
  };
  return (
    <div className="p3s p3-compile">
      <B link onClick={back}>
        <ArrowLeft />
        {regression ? '返回回归清单' : suite ? '返回套件详情' : '返回测试套件'}
      </B>
      <div className="p3s-title">
        <h1>{suite ? '编辑' : '新建'}测试套件</h1>
        {suite && <span className="p3s-ver">v{suite.rev}</span>}
        <i />
        <B
          primary
          disabled={
            busy ||
            !!invalid ||
            !x.env ||
            !x.name.trim() ||
            !x.ids.length ||
            (!dirty && !!suite?.versions && !changed)
          }
          onClick={save}
        >
          <Check />
          保存套件
        </B>
      </div>
      <div className="p3box p3-config">
        <label>
          套件名称
          <input
            value={x.name}
            placeholder="输入套件名称"
            onChange={(e) => patch({ name: e.target.value })}
          />
        </label>
        <label>
          默认执行环境
          <Sel
            value={x.env}
            options={envs}
            disabled={regression}
            empty={x.env ? '' : '选择环境'}
            on={(env) => patch({ env })}
          />
        </label>
        <label>
          套件说明
          <textarea
            rows="1"
            value={x.description || ''}
            placeholder="说明测试目的和适用范围"
            onChange={(e) => patch({ description: e.target.value })}
          />
        </label>
      </div>
      <div className="p3-compiler">
        <div className="p3box p3-pool">
          <div className="p3-cardtitle">
            可选用例<small>{filtered.length}</small>
            <i />
            <B
              disabled={!toAdd.length}
              onClick={() => editMembers([...x.ids, ...toAdd.map((s) => s.id)])}
            >
              加入本页（{toAdd.length}）
            </B>
          </div>
          <div className="p3-filters">
            <Query
              v={q}
              on={(v) => {
                Q(v);
                N(0);
              }}
              placeholder="搜索名称、编号或来源"
            />
            <Sel
              value={env}
              on={(v) => {
                E(v);
                N(0);
              }}
              options={envs}
              empty="全部环境"
            />
          </div>
          <label className="p3-hide">
            <input
              type="checkbox"
              checked={hide}
              onChange={(e) => {
                H(e.target.checked);
                N(0);
              }}
            />
            隐藏已加入的用例
          </label>
          <div className="p3-pool-rows">
            {page.map((s) => (
              <label key={s.id}>
                <input
                  type="checkbox"
                  checked={x.ids.includes(s.id)}
                  onChange={() => editMembers(toggle(x.ids, s.id))}
                />
                <span>
                  {s.name}
                  <small>
                    {find(envs, s.env)?.name || '未指定环境'} · v{s.rev} ·{' '}
                    {flow(s)}
                  </small>
                </span>
              </label>
            ))}
            {!page.length && (
              <p className="p3-blank">
                {scripts.length ? '没有匹配的用例' : '暂无正式用例'}　
                {!scripts.length && (
                  <B link onClick={() => nav('自动化用例')}>
                    前往自动化用例
                  </B>
                )}
              </p>
            )}
          </div>
          <div className="p3-pages">
            <span>共 {filtered.length} 条</span>
            <i />
            <select
              aria-label="每页条数"
              value={size}
              onChange={(e) => {
                resize(Number(e.target.value));
                N(0);
              }}
            >
              {[6, 12, 24, 50].map((k) => (
                <option key={k} value={k}>
                  每页 {k} 条
                </option>
              ))}
            </select>
            <B aria-label="上一页" disabled={!n} onClick={() => N(n - 1)}>
              <ChevronRight style={{ transform: 'rotate(180deg)' }} />
            </B>
            {Array.from(
              { length: Math.min(5, count) },
              (_, j) => Math.max(0, Math.min(n - 2, count - 5)) + j,
            ).map((j) => (
              <button
                key={j}
                aria-current={n === j ? 'page' : undefined}
                onClick={() => N(j)}
              >
                {j + 1}
              </button>
            ))}
            <B
              aria-label="下一页"
              disabled={n + 1 >= count}
              onClick={() => N(n + 1)}
            >
              <ChevronRight />
            </B>
          </div>
        </div>
        <div className="p3box p3-queue">
          <div className="p3-cardtitle">
            执行顺序<small>{x.ids.length} / 200</small>
          </div>
          <div className="p3-hint">
            <Info />
            {invalid || (changed ? '环境版本已更新，请核对后重新保存。'
              : '拖动用例或使用箭头调整顺序，保存后固定版本。')}
          </div>
          <div className="p3-order" role="list">
            {x.ids.map((id, i) => {
              const script = find(scripts, id),
                selected = versions[id]?.find((s) => s.rev === x.versions[id]);
              return (
                <div
                  key={id}
                  role="listitem"
                  draggable
                  data-over={!!drag && drag !== id && over === id}
                  onDragStart={(e) => {
                    D(id);
                    e.dataTransfer.setData('text/plain', id);
                  }}
                  onDragEnd={() => {
                    D('');
                    O('');
                  }}
                  onDragOver={(e) => {
                    if (drag) {
                      e.preventDefault();
                      O(id);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    move(x.ids.indexOf(drag), i);
                    D('');
                    O('');
                  }}
                >
                  <GripVertical />
                  <b>{String(i + 1).padStart(2, '0')}</b>
                  <span>
                    {selected?.name || script?.name || '已移除的用例'}
                    <button
                      title="切换用例版本"
                      className="link"
                      disabled={!script || regression}
                      onClick={() => changeVersion(script)}
                    >
                      固定 v{x.versions[id] || '—'}
                      {script && script.rev !== x.versions[id]
                        ? '　最新 v' + script.rev
                        : ''}
                    </button>
                  </span>
                  <B
                    aria-label="上移"
                    disabled={!i}
                    onClick={() => move(i, i - 1)}
                  >
                    <ChevronDown style={{ transform: 'rotate(180deg)' }} />
                  </B>
                  <B
                    aria-label="下移"
                    disabled={i === x.ids.length - 1}
                    onClick={() => move(i, i + 1)}
                  >
                    <ChevronDown />
                  </B>
                  <B
                    aria-label="移除"
                    onClick={() => editMembers(toggle(x.ids, id))}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                    >
                      <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 9v8m4-8v8" />
                    </svg>
                  </B>
                </div>
              );
            })}
            {!x.ids.length && (
              <p className="p3-blank">勾选左侧用例，按执行顺序加入套件</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
function GroupForm({ init }) {
  const { nav, ws } = use();
  useEffect(
    () =>
      nav('测试套件', '', ws, {
        tab: 'edit',
        sid: init?.id || '',
        ids: init?.ids?.join(',') || '',
      }),
    [],
  );
  return null;
}
function SuiteDetails({ suite }) {
  const { M, openChat, list, ws, nav, d, history, archive } = use();
  const [versions, V] = useState([suite]),
    [rev, R] = useState(suite.rev);
  const s = versions.find((x) => x.rev === rev) || suite;
  useEffect(() => {
    let live = true;
    history(suite).then((a) => {
      if (live) V(a.filter((x) => !x.deleted));
    });
    return () => {
      live = false;
    };
  }, [suite.id]);
  const plan = list('plan').find((p) => p.suite === s.id);
  const close = () => M(null);
  const batches = suiteRuns(list('run'), d.active).filter(
    (r) => r.suiteId === s.id && (!r.suiteRev || s.rev === r.suiteRev),
  );
  return (
    <Dialog
      title={s.name}
      sub="套件详情"
      close={close}
      wide
      foot={
        <>
          <B
            disabled={s.rev !== suite.rev}
            onClick={() => nav('测试套件', '', ws, { tab: 'edit', sid: s.id })}
          >
            编辑
          </B>
          <B
            disabled={s.rev !== suite.rev}
            onClick={() => M(<Schedule suite={s} />)}
          >
            配置计划
          </B>
          <B
            onClick={() =>
              saveFile(
                'suite.json',
                JSON.stringify(
                  {
                    ws,
                    op: 'run',
                    suite: s.name,
                    suiteId: s.id,
                    suiteRev: s.rev,
                    env: s.env,
                    envRev: s.envRev,
                    login: s.login,
                    ids: s.ids,
                    versions: s.versions,
                  },
                  null,
                  2,
                ),
              )
            }
          >
            导出
          </B>
          {embedded && !s.login && /^\/.*\.html?$/i.test(find(list('env'), s.env)?.url || '') && (
            <B disabled={s.rev !== suite.rev} onClick={() => openChat({ replay: true, suite: s.id })}>
              对话回放
            </B>
          )}
          <B
            disabled={plan?.enabled || s.rev !== suite.rev}
            onClick={() => archive(s, () => nav('测试套件'))}
          >
            删除
          </B>
          <i />
          <B
            primary
            disabled={!!d.active}
            onClick={() => M(<PinnedReplay suite={s} />)}
          >
            执行套件
          </B>
        </>
      }
    >
      <div className="line">
        <Sel
          label="套件版本"
          options={versions.map((v) => ({
            id: v.rev,
            name: 'v' + v.rev + '　' + date(v.updated),
          }))}
          value={s.rev}
          on={(n) => R(+n)}
        />
        {find(list('env'), s.env)?.name}　{s.ids.length} 条用例
      </div>
      {s.description && <p>{s.description}</p>}
      {!s.versions && <p>旧版套件尚未固定用例版本，编辑并保存后即可固定。</p>}
      <Table heads={['顺序', '用例名称', '使用版本', '最新版本']}>
        {s.ids.map((id, i) => {
          const item = find(list('script'), id);
          return (
            <tr key={id}>
              <td>{i + 1}</td>
              <td>
                <B link disabled={!item} onClick={() => nav('自动化用例', id)}>
                  {item?.name || '已移除'}
                </B>
              </td>
              <td>{s.versions?.[id] ? 'v' + s.versions[id] : '当前'}</td>
              <td>{item ? 'v' + item.rev : '—'}</td>
            </tr>
          );
        })}
      </Table>
      <h3>执行记录</h3>
      <Table
        heads={['开始时间', '状态', '通过 / 计划', '耗时', '操作']}
        empty="此版本尚无执行记录"
      >
        {batches.map((r) => (
          <tr key={r.id}>
            <td>{date(r.date)}</td>
            <td>{runState(r.status)}</td>
            <td>
              {r.pass} / {r.total}
            </td>
            <td>{duration(r.ms)}</td>
            <td>
              <B
                link
                onClick={() => nav('测试套件', r.id, ws, { tab: 'batch' })}
              >
                批次报告
              </B>
            </td>
          </tr>
        ))}
      </Table>
    </Dialog>
  );
}
// Resolve historical revisions before previewing input fields, not just on launch.
function PinnedReplay({ suite, run, failed }) {
  const { ws, list, M } = use();
  const [rows, show] = useState(null),
    [error, fail] = useState('');
  useEffect(() => {
    let alive = true;
    const ids = run ? [run.script] : suite.ids;
    const versions = run ? { [run.script]: run.version } : suite.versions;
    Promise.all(
      ids.map(async (id) => {
        let item = find(list('script'), id);
        if (!item) throw Error('部分用例已移除，请先检查套件。');
        const v = versions?.[id];
        if (v && item.rev !== v)
          item = (await api(ws, null, id)).find((s) => s.rev === v);
        if (!item || item.deleted || item.draft)
          throw Error('找不到固定版本的正式用例。');
        return item;
      }),
    )
      .then((items) => alive && show(items))
      .catch((e) => alive && fail(e.message));
    return () => {
      alive = false;
    };
  }, []);
  return rows ? (
    <Replay
      rows={rows}
      suite={suite}
      datasetIndex={run?.datasetIndex}
      previous={!!run || failed}
      retryIds={run ? [run.id] : suite?.retryIds}
      initialEnv={run?.env}
      initialLogin={run?.login}
    />
  ) : (
    <Dialog title="载入用例版本" close={() => M(null)}>
      {error || '正在读取执行版本…'}
    </Dialog>
  );
}
function Schedule({ suite }) {
  const { M, list, call, busy } = use(),
    prev = list('plan').find((x) => x.suite === suite.id),
    [mins, N] = useState(prev?.interval || 60);
  const remote = /^https?:/i.test(find(list('env'), suite.env)?.url);
  return (
    <Dialog
      title="执行计划"
      close={() => M(null)}
      foot={
        <>
          <B
            disabled={busy || !prev?.enabled}
            onClick={() =>
              call({ op: 'save', item: { ...prev, enabled: false } }, () =>
                M(null),
              )
            }
          >
            停用计划
          </B>
          <B
            primary
            disabled={busy || remote || !Number.isInteger(mins) || mins < 5}
            onClick={() =>
              call(
                {
                  op: 'save',
                  item: {
                    ...prev,
                    kind: 'plan',
                    name: suite.name,
                    suite: suite.id,
                    suiteRev: suite.rev,
                    interval: mins,
                    next: Date.now() / 1000 + mins * 60,
                    enabled: true,
                  },
                },
                () => M(null),
              )
            }
          >
            {prev?.enabled ? '更新计划' : '启用计划'}
          </B>
        </>
      }
    >
      <h3>
        {suite.name}　v{suite.rev}
      </h3>
      {prev?.enabled && (
        <p>
          当前计划固定 v{prev.suiteRev || suite.rev}，下次执行{' '}
          {date(prev.next * 1000)}
        </p>
      )}
      {remote ? (
        <p>仅可为本地原型设置定时执行。</p>
      ) : (
        <p>启用后固定该版本及成员顺序。升级套件后需在新版重新启用计划。</p>
      )}
      <label className="field">
        执行间隔（分钟）
        <input
          type="number"
          min="5"
          value={mins}
          onChange={(e) => N(+e.target.value)}
        />
      </label>
      仅在本机服务运行时后台执行，最短间隔 5 分钟。{prev?.error}
    </Dialog>
  );
}
function PlanPicker() {
  const { list, M } = use(),
    [id, I] = useState('');
  return (
    <Dialog
      title="添加执行计划"
      close={() => M(null)}
      foot={
        <B
          primary
          disabled={!id}
          onClick={() => M(<Schedule suite={find(list('suite'), id)} />)}
        >
          下一步
        </B>
      }
    >
      <Sel empty="选择套件" options={list('suite')} value={id} on={I} />
    </Dialog>
  );
}
import {
  Clock as P3Clock,
  Calendar as P3Calendar,
  Activity as P3Activity,
} from 'lucide-react';
function suiteRuns(rows, active) {
  const groups = new Map();
  for (const row of rows.filter((x) => x.suite)) {
    const key = row.token || row.legacy || row.id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups.values()]
    .map((members) => {
      members.sort(
        (a, b) =>
          (a.ordinal || 0) - (b.ordinal || 0) ||
          new Date(a.date) - new Date(b.date),
      );
      const head = members[0],
        total = Math.max(head.planned || 0, members.length);
      const pass = members.filter((r) => r.status === '通过').length;
      const status =
        (active && active === head.token) ||
        members.some((r) => r.status === '执行中')
          ? '执行中'
          : members.some((r) => runState(r.status) === '失败')
            ? '有问题'
            : pass === total
              ? '通过'
              : '无法执行';
      return {
        ...head,
        name: typeof head.suite === 'string' ? head.suite : '历史套件',
        total,
        pass,
        status,
        members,
        ms: members.reduce((v, r) => v + (r.ms || 0), 0),
      };
    })
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}
function Suites() {
  const { list, d, nav, currentRoute } = use();
  const { tab, sid, ids, key, token } = currentRoute;
  if (tab === 'edit') {
    const suite = find(list('suite'), sid);
    if (sid && !suite)
      return <B onClick={() => nav('测试套件')}>套件已移除，返回测试套件</B>;
    return (
      <SuiteEditor
        suite={suite}
        ids={[...new Set((ids || '').split(',').filter(Boolean))]}
      />
    );
  }
  if (tab === 'batch') {
    const group = suiteRuns(list('run'), d.active).find((g) =>
      token ? g.token === token : g.members.some((r) => r.id === key),
    );
    if (group) return <BatchReport group={group} />;
    return (
      <>
        <B link onClick={() => nav('测试套件')}>
          <ArrowLeft />
          返回测试套件
        </B>
        <p>{d.active === token ? '正在准备第一条用例…' : '暂无批次记录'}</p>
      </>
    );
  }
  return <SuiteList />;
}
function SuiteResult({ group }) {
  const { nav, ws } = use();
  useEffect(() => { nav('测试套件', group.id, ws, { tab: 'batch' }); }, []);
  return null;
}
const duration = (m) =>
  m == null
    ? '—'
    : m < 1000
      ? Math.round(m) + ' 毫秒'
      : m < 60000
        ? parseFloat((m / 1000).toFixed(2)) + ' 秒'
        : Math.floor(m / 60000) +
          ' 分 ' +
          Math.floor((m % 60000) / 1000) +
          ' 秒';
function P3RunStatus({ state, small = false }) {
  const value = runState(state);
  return (
    <span className={'p3-state' + (small ? ' mini' : '')} data-state={value}>
      {value === '通过' && !small && <Check />}
      {value}
    </span>
  );
}
function BatchReport({ group: g }) {
  const { ws, nav, M, d, list } = use();
  const { members, total, pass } = g;
  useChatScope({ token: g.token });
  const failed = members.filter((r) => runState(r.status) === '失败');
  const blocked = members.filter((r) => runState(r.status) === '受阻');
  const bad = members.filter(isBad),
    ids = [...new Set(bad.map((r) => r.script).filter(Boolean))];
  const retry = () =>
    M(
      <PinnedReplay
        failed
        suite={{
          name: g.name,
          id: g.suiteId,
          rev: g.suiteRev,
          env: g.env,
          envRev: g.envRev,
          login: g.login,
          ids,
          retryIds: bad.map(r => r.id),
          versions: Object.fromEntries(bad.map((r) => [r.script, r.version])),
        }}
      />,
    );
  const pending = total - members.length;
  const ratio = pass === total ? 100 : Math.min(99.9, Math.round((pass * 100) / total));
  const [q, Q] = useState(''),
    [filter, F] = useState('全部'),
    [extra, E] = useState(false),
    [highlight, H] = useState('');
  const slow = members
    .filter((v) => v.ms != null)
    .sort((a, b) => b.ms - a.ms)
    .slice(0, 3);
  const rows = members.filter(
    (r) =>
      (filter === '全部' || runState(r.status) === filter) &&
      [r.name, r.script, r.id, r.note, r.diagnosis, r.datasetName]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const show = (r) => {
    F('全部');
    Q('');
    H(r.id);
    requestAnimationFrame(() =>
      document
        .getElementById('member-' + r.id)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
    );
  };
  const download = () =>
    saveFile(
      '套件报告-' + g.id + '.md',
      [
        '# ' + g.name + '　' + runState(g.status),
        g.environment + '　' + date(g.date) + '　' + duration(g.ms),
        '计划 ' +
          total +
          ' 项，通过 ' +
          pass +
          ' 项，失败 ' +
          failed.length +
          ' 项，受阻 ' +
          blocked.length +
          ' 项，未启动 ' +
          pending +
          ' 项。',
        ...members.flatMap((r, i) => [
          '## ' + (i + 1) + '　' + r.name + '　v' + (r.version || '—'),
          [
            r.datasetName,
            runState(r.status),
            duration(r.ms),
            r.note,
            r.diagnosis,
          ]
            .filter(Boolean)
            .join('　'),
        ]),
      ].join('\n\n'),
    );
  return (
    <div className="p3s p3-batch">
      <B link onClick={() => nav('测试套件')}>
        <ArrowLeft />
        返回测试套件
      </B>
      <div className="p3s-title">
        <h1>{g.name}</h1>
        <span className="p3s-ver">套件　v{g.suiteRev || '—'}</span>
        <P3RunStatus state={g.status} />
        <i />
        {!!ids.length && (
          <B
            disabled={!!d.active}
            onClick={retry}
            title="重跑失败或受阻用例的全部数据行"
          >
            重跑失败项
          </B>
        )}
        <B onClick={download}>
          <Download />
          下载汇总报告
        </B>
      </div>
      <div className="p3-meta">
        <span>
          <Layers />
          {g.environment}
        </span>
        <span>
          <P3Calendar />
          {new Date(g.date).toLocaleString('sv-SE').replaceAll('-', '/')} 开始
        </span>
        <span>
          <P3Clock />
          总耗时 {duration(g.ms)}
        </span>
        <B link aria-expanded={extra} onClick={() => E(!extra)}>
          运行详情
          <ChevronDown />
        </B>
      </div>
      {extra && (
        <p>
          批次 {g.token || g.id}　{g.mode}　
          {g.visible ? '有界面模式' : '无头模式'}　{g.loginName}　未开始{' '}
          {pending} 项
        </p>
      )}
      <div className="p3-stats">
        <div className="p3box">
          <div className="p3-cardtitle">
            <P3Activity />
            执行结果
            <i />
            <small>
              已判定 {pass + failed.length} / {total} 项
            </small>
          </div>
          <div className="p3-bars">
            <div
              className="p3-ring"
              title={`通过 ${pass} 项 / 计划 ${total} 项，受阻和未执行均计入计划总数`}
              style={{
                background: 'conic-gradient(#119567 ' + ratio + '%,#eaeef5 0)',
              }}
            >
              <div>
                <b>{ratio}%</b>计划通过率
              </div>
            </div>
            <div className="p3-counts">
              {[
                ['全部', members.length, '#164fc5'],
                ['通过', pass, '#119567'],
                ['失败', failed.length, '#dd4456'],
                ['受阻', blocked.length, '#dd8a22'],
              ].map(([k, v, c]) => (
                <button
                  key={k}
                  aria-selected={filter === k}
                  onClick={() => F(k)}
                >
                  <u style={{ background: c }} />
                  {k}
                  <i />
                  <strong>{v}</strong>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="p3box">
          <div className="p3-cardtitle">
            <P3Clock />
            用例耗时
            <i />
            <small>耗时最长的 {slow.length} 项 · 点击定位</small>
          </div>
          <div className="p3-slow">
            {slow.map((r) => (
              <button key={r.id} onClick={() => show(r)}>
                <span>
                  {r.name} {r.datasetName}
                </span>
                <b>{duration(r.ms)}</b>
                <div>
                  <div
                    style={{
                      width: (100 * r.ms) / Math.max(1, slow[0].ms) + '%',
                    }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="p3box p3-members">
        <div className="p3-cardtitle">
          用例明细<small>{rows.length}</small>
          <i />
          <Query v={q} on={Q} placeholder="搜索用例、编号或错误" />
        </div>
        {pending > 0 && (
          <p>
            还有 {pending} 项
            {g.status === '执行中' ? '等待执行' : '未启动，未计入通过'}。
          </p>
        )}
        <Table
          heads={['序号', '执行用例', '浏览器', '执行结果', '耗时', '操作']}
        >
          {rows.map((r) => (
            <tr
              data-highlight={r.id === highlight}
              id={'member-' + r.id}
              key={r.id}
            >
              <td>{r.ordinal || members.indexOf(r) + 1}</td>
              <td>
                {r.name} {r.datasetName && ' / ' + r.datasetName}{' '}
                <span className="p3s-ver">v{r.version || '—'}</span>
                {isBad(r) && <small>{r.diagnosis || r.note}</small>}
              </td>
              <td>
                <span>
                  <Monitor />
                  {r.browser || 'chromium'}
                </span>
                <small>{r.viewport}</small>
              </td>
              <td>
                <P3RunStatus state={r.status} />
              </td>
              <td>{duration(r.ms)}</td>
              <td>
                <B
                  link
                  onClick={() =>
                    nav('自动化用例', r.id, ws, { tab: 'replay', batch: g.id })
                  }
                >
                  查看本条报告
                  <ChevronRight />
                </B>
              </td>
            </tr>
          ))}
        </Table>
      </div>
    </div>
  );
}
function SuiteList() {
  const { list, M, archive, nav, ws, d } = use(),
    [q, Q] = useState(''),
    [env, E] = useState(''),
    [tab, A] = useState(0);
  const [size, resize] = useState(10),
    [n, N] = useState(0),
    [status, S] = useState('');
  const [schedule, setSchedule] = useState('');
  useEffect(() => {
    const item = find(list('suite'), route().sid);
    if (item) M(<SuiteDetails suite={item} />);
  }, []);
  const batches = suiteRuns(list('run').slice().reverse(), d.active),
    suites = list('suite'),
    other = (s) =>
      batches.find((r) =>
        r.suiteId ? r.suiteId === s.id : r.suite === s.name,
      ),
    rows = suites.filter(
      (x) =>
        (x.name + code(x)).includes(q) &&
        (!env || env === x.env) &&
        (!status || runState(other(x)?.status) === status) &&
        (!schedule ||
          schedule ===
            (list('plan').some((p) => p.suite === x.id && p.enabled)
              ? '已启用'
              : '未启用')) &&
        (!tab || list('plan').some((p) => p.suite === x.id)),
    );
  return (
    <>
      <Header
        title="测试套件"
        eng="TEST SUITES"
        sub="将正式用例编排为可重复执行的测试套件。"
      >
        <B primary onClick={() => nav('测试套件', '', ws, { tab: 'edit' })}>
          <Plus />
          新建套件
        </B>
      </Header>
      <div className="notice">
        已保存 {suites.length} 个套件　
        <B
          link
          onClick={() => {
            A(tab ? 0 : 1);
            N(0);
          }}
        >
          {tab ? '查看全部套件' : '执行计划（' + list('plan').length + '）'}
        </B>
      </div>
      <section className="casepanel">
        <header>
          <h3>{tab ? '执行计划' : '套件列表'}</h3>
          <small>
            匹配 {rows.length} 个 · 共{' '}
            {rows.reduce((n, x) => n + x.ids.length, 0)} 条成员用例 ·{' '}
            {
              rows.filter((x) =>
                list('plan').some((p) => p.suite === x.id && p.enabled),
              ).length
            }{' '}
            个已启用计划
          </small>
        </header>
        <div className="bar">
          <Query
            v={q}
            on={(v) => {
              Q(v);
              N(0);
            }}
            placeholder="搜索套件名称、编号"
          />
          <Sel
            options={list('env')}
            empty="全部环境"
            value={env}
            on={(v) => {
              E(v);
              N(0);
            }}
          />
          <Sel
            value={status}
            options={['通过', '失败', '未执行', '受阻']}
            empty="全部执行状态"
            on={(v) => {
              S(v);
              N(0);
            }}
          />
          <Sel
            value={schedule}
            options={['已启用', '未启用']}
            empty="全部计划状态"
            on={(v) => {
              setSchedule(v);
              N(0);
            }}
          />
          <B
            onClick={() => {
              Q('');
              E('');
              setSchedule('');
              S('');
              N(0);
            }}
          >
            重置
          </B>
        </div>
        <Table
          heads={[
            '套件名称',
            '版本 / 更新时间',
            '测试环境',
            '成员用例',
            '最近执行',
            '引用情况',
            '操作',
          ]}
        >
          {rows.slice(n * size, (n + 1) * size).map((s) => {
            const cases = s.ids
                .map((id) => find(list('script'), id))
                .filter((x) => x && !x.draft),
              plan = list('plan').find((x) => x.suite === s.id),
              run = other(s);
            return (
              <tr key={s.id}>
                <td>
                  <B
                    link
                    onClick={() =>
                      nav('测试套件', '', ws, { tab: 'edit', sid: s.id })
                    }
                  >
                    {s.name}
                  </B>
                  <small>{code(s)}</small>
                </td>
                <td>
                  v{s.rev}
                  <small>{date(s.updated)}</small>
                </td>
                <td>{find(list('env'), s.env)?.name}</td>
                <td>
                  {cases.length}
                  {cases.length !== s.ids.length && ' / ' + s.ids.length}
                </td>
                <td>
                  {run ? (
                    <B
                      link
                      title={date(run.date)}
                      onClick={() =>
                        nav('测试套件', run.id, ws, { tab: 'batch' })
                      }
                    >
                      <Tag>{runState(run.status)}</Tag>
                    </B>
                  ) : (
                    '未执行'
                  )}
                </td>
                <td>
                  <B link onClick={() => M(<Schedule suite={s} />)}>
                    {plan?.enabled
                      ? '计划已启用' +
                        (plan.suiteRev ? ' v' + plan.suiteRev : '')
                      : plan
                        ? '计划已暂停'
                        : '暂无执行计划'}
                  </B>
                </td>
                <td>
                  <B
                    link
                    disabled={!cases.length || cases.length !== s.ids.length}
                    onClick={() => M(<PinnedReplay suite={s} />)}
                  >
                    执行套件
                  </B>
                  <B link onClick={() => M(<SuiteDetails suite={s} />)}>
                    详情
                  </B>
                </td>
              </tr>
            );
          })}
        </Table>
        <Pager rows={rows} n={n} set={N} size={size} resize={resize} />
      </section>
      <section>
        <h3>执行管理</h3>
        <B disabled={!suites.length} onClick={() => M(<PlanPicker />)}>
          ＋ 添加执行计划
        </B>
      </section>
    </>
  );
}
function Result({ run, group }) {
  const { nav, ws } = use();
  useEffect(
    () =>
      nav('自动化用例', run.id, ws, {
        tab: 'replay',
        ...(group ? { batch: group.id } : {}),
      }),
    [],
  );
  return null;
}
const p3StepName = (step) => {
  const title = step.step?.replace(/^清理\s*·\s*/, '');
  if (title && title !== step.action) return step.step;
  return (step.phase === 'cleanup' ? '清理 · ' : '') +
    [types[step.action] || step.action, step.elementName || step.target].filter(Boolean).join(' ');
};
const p3StepState = (step) =>
  ({ passed: '通过', failed: '失败', blocked: '受阻', skipped: '跳过' })[
    step.status
  ] ||
  step.status ||
  '未执行';
const p3Stage = (s) =>
  s.phase === 'cleanup'
    ? '清理步骤'
    : s.action === 'goto'
      ? '打开入口'
      : ['click', 'fill', 'press', 'select', 'reload'].includes(s.action)
        ? '操作步骤'
        : '检查断言';
function P3ReportRoute() {
  const { item, history, nav } = use();
  const [run, R] = useState(),
    [error, E] = useState('');
  useEffect(() => {
    if (item?.kind !== 'run') return;
    let live = true;
    E('');
    history(item)
      .then(([v]) => {
        if (live) v ? R(v) : E('未找到执行证据');
      })
      .catch((e) => {
        if (live) E(e.message);
      });
    return () => {
      live = false;
    };
  }, [item?.id, item?.rev]);
  if (item?.kind !== 'run' || error)
    return (
      <B onClick={() => nav('测试报告')}>
        {error || '记录不可用'}，返回执行记录
      </B>
    );
  if (run?.id !== item.id) return <p>正在读取执行证据…</p>;
  return <CaseReport key={run.id + ':' + run.rev} r={run} />;
}
function CaseReport({ r }) {
  const { d, busy, M, list, nav, call, ws } = use();
  const { batch } = route();
  const steps = r.details || [],
    pics = steps.flatMap((s) => [s.before, s.after]).filter(Boolean);
  const [idx, I] = useState(
    Math.max(
      steps.findIndex((s) => s.status === 'failed'),
      0,
    ),
  );
  const [tab, T] = useState(0),
    [movie, show] = useState(false),
    [q, Q] = useState(''),
    [phase, F] = useState(''),
    [filter, A] = useState(''),
    [search, Browse] = useState(false);
  const [notes, N] = useState([]),
    [pop, togglePop] = useState(false);
  const s = steps[idx],
    script = find(list('script'), r.draft || r.script);
  const inspect = (url) =>
    M(
      <Dialog
        title="查看原图"
        wide
        close={() => M(null)}
        foot={
          <>
            <a href={mediaUrl(url)} download>
              下载原图
            </a>
            <B onClick={() => M(null)}>关闭</B>
          </>
        }
      >
        <a href={mediaUrl(url)} target="_blank" rel="noreferrer">
          <img src={mediaUrl(url)} alt="执行截图" style={{ width: '100%' }} />
        </a>
      </Dialog>,
    );
  const expose = () =>
    call(
      {
        op: 'ai',
        task: '根据用例和失败步骤给出可能原因和复测建议，区分环境错误和产品缺陷。',
        input: {
          name: r.name,
          note: r.note,
          steps: steps.map(
            ({ step, status, action, message, expected, actual }) => ({
              step,
              status,
              action,
              message,
              expected,
              actual,
            }),
          ),
        },
        fields: ['name', 'text'],
      },
      N,
    );
  const download = () =>
    saveFile(
      '用例报告-' + r.id + '.md',
      [
        '# ' + r.name,
        [r.environment, r.datasetName, runState(r.status), duration(r.ms)]
          .filter(Boolean)
          .join('　'),
        r.note,
        r.diagnosis,
        ...steps.flatMap((x, i) => [
          '## ' + (i + 1) + '　' + x.step + '　' + p3StepState(x),
          x.expected != null ? '预期　' + x.expected : '',
          x.actual != null ? '实际　' + x.actual : '',
          x.message,
        ]),
      ]
        .filter(Boolean)
        .join('\n\n'),
    );
  const figure = (url, title) => (
    <figure key={title}>
      <figcaption>
        {title}
        <i />
        {url && (
          <>
            <B link onClick={() => inspect(url)}>
              查看原图
            </B>
            <a href={mediaUrl(url)} download aria-label={'下载' + title}>
              <Download />
            </a>
          </>
        )}
      </figcaption>
      {url ? (
        <button onClick={() => inspect(url)}>
          <img alt={title} src={mediaUrl(url)} />
        </button>
      ) : (
        <span>{r.loginName ? '登录会话未留存截图' : '本步骤没有记录截图'}</span>
      )}
    </figure>
  );
  const video = r.video ? (
    <div className="videoEvidence">
      <a download href={mediaUrl(r.video)}>
        下载录屏
      </a>
      <video src={mediaUrl(r.video)} controls preload="metadata" />
    </div>
  ) : (
    <p>本次没有录制视频。</p>
  );
  const active = useRef(),
    root = useRef();
  useEffect(() => {
    if (active.current) {
      const parent = active.current.parentNode;
      if (
        active.current.offsetTop + active.current.offsetHeight >
          parent.clientHeight ||
        active.current.offsetTop < parent.scrollTop
      )
        parent.scrollTop = Math.max(
          0,
          active.current.offsetTop - parent.clientHeight / 2 + 25,
        );
    }
  }, [idx, tab]);
  useEffect(() => {
    const holder = root.current.closest('main');
    holder.scrollTop = 0;
    const key = (e) => {
      if (e.key === 'Escape') togglePop(false);
    };
    const off = (e) => {
      if (!e.target.closest('.p3-options')) togglePop(false);
    };
    document.addEventListener('keydown', key);
    document.addEventListener('click', off);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('click', off);
    };
  }, []);
  const matches = steps
    .map((a, i) => ({ a, i }))
    .filter(
      ({ a }) =>
        (!filter || p3StepState(a) === filter) &&
        (!phase || p3Stage(a) === phase) &&
        [a.step, a.target, a.action, types[a.action]].join(' ').includes(q),
    );
  const retry = () => M(<PinnedReplay run={r} />);
  return (
    <div className="p3s p3-report" ref={root}>
      <B
        link
        onClick={() =>
          batch ? nav('测试套件', batch, ws, { tab: 'batch' }) : nav('测试报告')
        }
      >
        <ArrowLeft />
        {batch ? '返回套件结果' : '返回执行记录'}
      </B>
      <div className="p3s-title">
        <h1>用例执行报告</h1>
        <P3RunStatus state={r.status} small />
        <i />
        <B onClick={download}>下载报告</B>
        {script && !script.draft && (
          <B primary disabled={!!d.active} onClick={retry}>
            重新执行
          </B>
        )}
        <div className="p3-options">
          <B
            aria-label="更多操作"
            aria-expanded={pop}
            onClick={() => togglePop(!pop)}
          >
            …
          </B>
          {pop && (
            <div className="p3box">
              {script && (
                <B onClick={() => nav('自动化用例', script.id)}>
                  {script.draft ? '查看草稿' : '查看用例'}
                </B>
              )}
              <B
                onClick={() =>
                  saveFile(code(r) + '.json', JSON.stringify(r, null, 2))
                }
              >
                下载执行记录
              </B>
              <B onClick={() => {togglePop(false);M(<P4Compare current={r} index={idx}/>);}}>
                复测对比
              </B>
              <B onClick={() => {togglePop(false);M(<P4Note run={r}/>);}}>
                保存到知识库
              </B>
            </div>
          )}
        </div>
      </div>
      <div className="p3-run-name">
        {r.name} {r.datasetName && ' / ' + r.datasetName}{' '}
        <small>v{r.version || '—'}</small>
      </div>
      <div className="p3-meta">
        <span>{r.environment}</span>
        <span>PC 网页 · {r.browser || 'chromium'}</span>
        <span>{r.mode}</span>
        <span>{date(r.date).slice(5)}</span>
        <span>耗时 {duration(r.ms)}</span>
        {r.loginName && <span>{r.loginName}</span>}
      </div>
      {isBad(r) && (
        <div className="p3-failure">
          <b>{r.diagnosis || r.note || '请核对失败步骤'}</b>
          {r.note && r.diagnosis && <small>{r.note}</small>}
          <B onClick={expose} disabled={busy}>
            AI 分析失败原因
          </B>
          {notes.map((x, i) => (
            <p key={i}>
              {x.name}　{x.text}
            </p>
          ))}
        </div>
      )}
      <div className="p3-rtabs">
        {['步骤明细', '执行证据', '日志与配置'].map((k, i) => (
          <button key={k} aria-selected={i === tab} onClick={() => T(i)}>
            {k}
            {!i && <small>{steps.length}</small>}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <div className="p3-step-grid">
          <div className="p3box">
            <div className="p3-cardtitle">
              执行步骤<small>{steps.length} 步</small>
              <i />
              <B
                link
                aria-label="搜索步骤"
                onClick={() => {
                  Browse(!search);
                  Q('');
                  F('');
                }}
              >
                <Search />
              </B>
              <Sel
                value={filter}
                on={A}
                empty="全部状态"
                options={['通过', '失败', '受阻', '跳过']}
              />
            </div>
            {search && (
              <div className="p3-filters">
                <Query v={q} on={Q} placeholder="搜索步骤或动作" />
                <Sel
                  options={['打开入口', '操作步骤', '检查断言', '清理步骤']}
                  empty="全部阶段"
                  value={phase}
                  on={F}
                />
              </div>
            )}
            <div className="p3-step-list">
              {matches.map(({ a, i }) => (
                <button
                  ref={i === idx ? active : null}
                  key={i}
                  aria-selected={i === idx}
                  onClick={() => I(i)}
                >
                  <small>{String(i + 1).padStart(2, '0')}</small>
                  <b title={p3StepState(a)} data-state={a.status}>
                    {a.status === 'passed'
                      ? '✓'
                      : a.status === 'failed'
                        ? '×'
                        : '–'}
                  </b>
                  <span>{p3StepName(a)}</span>
                  <small>{duration(a.ms)}</small>
                </button>
              ))}
              {!matches.length && <p className="p3-blank">没有匹配步骤</p>}
            </div>
          </div>
          <div className="p3box p3-step-detail">
            {s ? (
              <>
                <div className="p3-cardtitle">
                  <small>第 {String(idx + 1).padStart(2, '0')} 步</small>
                  <b>{p3StepName(s)}</b>
                  <P3RunStatus state={p3StepState(s)} small />
                  <i />
                  <small>耗时 {duration(s.ms)}</small>
                </div>
                <div className="p3-step-body">
                  <div className="p3-tog">
                    {['录屏', '截图'].map((name, i) => (
                      <button
                        key={name}
                        aria-selected={movie === !i}
                        onClick={() => show(!i)}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                  {movie ? (
                    video
                  ) : (
                    <div className="p3-photos">
                      {figure(s.before, '操作前')}
                      {figure(s.after, '操作后')}
                    </div>
                  )}
                  <div className="p3-entry">
                    <span>操作</span>
                    <b>{types[s.action] || s.action}</b>
                    {s.target && (
                      <>
                        <span>目标元素</span>
                        <b>{s.elementName || s.target}</b>
                      </>
                    )}
                  </div>
                  <b>步骤详情</b>
                  <p>
                    {p3Stage(s) === '清理步骤' ? '清理步骤' : '用例正文'} ·{' '}
                    {s.id || s.action} · {date(s.date || r.date).slice(5)}
                  </p>
                  <dl>
                    {[
                      ['动作', s.action],
                      ['定位方式', s.strategy],
                      ['操作前地址', s.beforeURL],
                      ['操作后地址', s.afterURL],
                      ['预期', s.expected],
                      ['实际', s.actual],
                      ['说明', s.message],
                    ].map(([key, v]) =>
                      v != null && v !== '' ? (
                        <React.Fragment key={key}>
                          <dt>{key}</dt>
                          <dd>{String(v)}</dd>
                        </React.Fragment>
                      ) : null,
                    )}
                  </dl>
                </div>
              </>
            ) : (
              <p className="p3-blank">{r.note || '没有步骤记录'}</p>
            )}
          </div>
        </div>
      ) : tab === 1 ? (
        <div className="p3box p3-gallery">
          <h3>执行录像</h3>
          {video}
          <h3>截图画廊　{pics.length}</h3>
          <div className="p3-photos">
            {pics.map((p, i) => figure(p, '截图 ' + (i + 1)))}
          </div>
        </div>
      ) : (
        <div className="p3box p3-gallery">
          <h3>执行日志</h3>
          <pre>
            {steps
              .map((x) =>
                [x.step, p3StepState(x), duration(x.ms), x.message]
                  .filter(Boolean)
                  .join('　'),
              )
              .join('\n') || r.note}
          </pre>
          <h3>网络记录</h3>
          <P4Network rows={r.network || []}/>
          <h3>执行配置</h3>
          <pre>
            {JSON.stringify(
              {
                环境: r.environment,
                地址: r.address,
                登录配置: r.loginName,
                版本: r.version,
                方式: r.mode,
                套件: r.suite,
                数据集: r.datasetName,
                浏览器: r.visible ? '有界面模式' : '无头模式',
              },
              null,
              2,
            )}
          </pre>
        </div>
      )}
    </div>
  );
}
const day = (t) => date(t).slice(0, 10);
const woPalette = {
  通过: '#245dd7',
  失败: '#e66b53',
  受阻: '#e0a231',
  待确认: '#a1a9b7',
  执行中: '#53b4ae',
  未验证: '#bbc2cf',
};
const woPercent = (x, total) =>
  total ? +((100 * x) / total).toFixed(1) + '%' : '—';
function ReplayTrend({ days, daily, open }) {
  const counts = daily.map(
    (rows) =>
      rows.filter((x) => ['通过', '失败'].includes(runState(x.status))).length,
  );
  const step = Math.ceil(Math.max(1, ...counts) / 4);
  return (
    <section>
      <div className="wo-line">
        <h3>回放执行趋势</h3>
        <i />
        {['通过', '失败'].map((s) => (
          <span key={s} className="wo-key" style={{ '--dot': woPalette[s] }}>
            {s}
          </span>
        ))}
      </div>
      <small>每日回放次数</small>
      <div className="wo-days">
        {[4, 3, 2, 1, 0].map((n) => (
          <span key={n} style={{ bottom: n * 25 + '%' }}>
            {n * step}
          </span>
        ))}
        {daily.map((rows, i) => {
          const total = counts[i],
            pass = rows.filter((x) => x.status === '通过').length;
          return (
            <button
              key={i}
              disabled={!total}
              onClick={() => open(days[i])}
              title={days[i] + '　通过 ' + pass + '　失败 ' + (total - pass)}
            >
              <b
                style={{
                  height: (total * 25) / step + '%',
                  background:
                    'linear-gradient(to top, #245dd7 ' +
                    (pass * 100) / (total || 1) +
                    '%, #e66b53 0)',
                }}
              >
                {total > 0 && <em>{total}</em>}
              </b>
              {i % Math.ceil(days.length / 10) === 0 && (
                <small>{days[i].slice(5)}</small>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
function ReportTrend({ days, daily, stats, range, openDay }) {
  const [hover, focusDay] = useState(null);
  const { pass, failed, blocked, active, done } = stats;
  const rates = daily.map((rows) => {
    const judged = rows.filter((r) =>
      ['通过', '失败'].includes(runState(r.status)),
    );
    return judged.length
      ? (100 * judged.filter((r) => r.status === '通过').length) / judged.length
      : null;
  });
  const bottom = Math.max(
    0,
    Math.floor(Math.min(85, ...rates.filter((x) => x != null)) / 5) * 5,
  );
  const pos = (i) => (i * 810) / (days.length - 1);
  const segments = [];
  rates.forEach((value, i) => {
    if (value == null) return;
    if (!i || rates[i - 1] == null) segments.push([]);
    segments
      .at(-1)
      .push([pos(i), (96 * (100 - value)) / (100 - bottom), value, i]);
  });
  return (
    <section className="wo-trend">
      <div>
        <b title="通过次数除以已判定次数，受阻和执行中不计入分母">
          用例执行通过率 <Info aria-label="统计口径" />
        </b>
        <strong title="通过次数除以通过与失败的总次数">
          {done ? +((pass * 100) / done).toFixed(1) : '—'}
          {done > 0 && <span>%</span>}
        </strong>
        <div>
          {pass} 次通过 / {done} 次已判定
        </div>
        <div className="wo-line">
          {[
            ['失败', failed],
            ['受阻', blocked],
            ['执行中', active],
          ].map(([s, n]) => (
            <span className="wo-key" style={{ '--dot': woPalette[s] }} key={s}>
              {s} {n}
            </span>
          ))}
        </div>
      </div>
      <div>
        <div className="wo-line">
          <b>每日用例通过率{range === '全部时间' ? '（最近30天）' : ''}</b>
          <i />
          <small>
            {days[0].slice(5)} – {days.at(-1).slice(5)}
          </small>
        </div>
        <svg viewBox="-38 -24 877 143" preserveAspectRatio="none">
          <defs>
            <linearGradient id="wo-fade" x2="0" y2="1">
              <stop stopColor="#dce5ff" />
              <stop offset="1" stopColor="#f6f9ff" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3].map((n) => (
            <g key={n}>
              <path
                stroke="#dee2eb"
                strokeDasharray="3 2"
                d={'M0 ' + 32 * n + 'H810'}
              />
              <text x="-8" textAnchor="end" y={32 * n + 4}>
                {Math.round(100 - (n * (100 - bottom)) / 3)}%
              </text>
            </g>
          ))}
          {segments.map((seg, i) => {
            const xy = seg.map(([x, y]) => [x, y]);
            return (
              <g key={i}>
                {xy.length > 1 && (
                  <polygon
                    fill="url(#wo-fade)"
                    points={[[xy[0][0], 96], ...xy, [xy.at(-1)[0], 96]].join(
                      ' ',
                    )}
                  />
                )}
                <polyline
                  points={xy.join(' ')}
                  stroke="#254fea"
                  strokeWidth="2"
                  fill="none"
                />
                {seg.map(([x, y, v, index]) => (
                  <g
                    key={index}
                    className="p4-trend-hit"
                    role="button"
                    tabIndex={0}
                    aria-label={
                      days[index] + ' 通过率 ' + v.toFixed(1) + '% 查看当日记录'
                    }
                    onClick={() => openDay(days[index])}
                    onKeyDown={(e) => {
                      if (['Enter', ' '].includes(e.key)) {
                        e.preventDefault();
                        openDay(days[index]);
                      }
                    }}
                    onFocus={() => focusDay(index)}
                    onBlur={() => focusDay(null)}
                    onMouseEnter={() => focusDay(index)}
                    onMouseLeave={() => focusDay(null)}
                  >
                    <circle cx={x} cy={y} r="12" fill="transparent" />
                    <title>
                      {days[index]}　{v.toFixed(1)}%
                    </title>
                    <circle
                      cx={x}
                      cy={y}
                      r="3"
                      fill="white"
                      stroke="#254fea"
                      strokeWidth="1.8"
                    />
                    {(index % Math.ceil(days.length / 14) === 0 ||
                      index === days.length - 1) && (
                      <text
                        className="p4-rate"
                        x={x}
                        y={y - 10}
                        textAnchor="middle"
                      >
                        {v.toFixed(1)}%
                      </text>
                    )}
                    {hover === index && (
                      <g className="p4-trend-tip">
                        <circle
                          cx={x}
                          cy={y}
                          r="4"
                          stroke="#2f5bdd"
                          strokeWidth=".8"
                          fill="none"
                        />
                        <rect
                          x={x - 27}
                          y={y - 25}
                          rx="2"
                          width="54"
                          height="18"
                          fill="#edf3ff"
                          stroke="#cddbf7"
                        />
                        <text
                          x={x}
                          y={y - 12}
                          textAnchor="middle"
                          fill="#0e43bb"
                        >
                          {v.toFixed(1)}%
                        </text>
                      </g>
                    )}
                  </g>
                ))}
              </g>
            );
          })}
          {days.map(
            (s, i) =>
              i % Math.ceil(days.length / 10) === 0 && (
                <text key={s} x={pos(i)} textAnchor="middle" y="116">
                  {s.slice(5)}
                </text>
              ),
          )}
        </svg>
      </div>
    </section>
  );
}
function woStatistics(rows) {
  const count = (s) => rows.filter((x) => runState(x.status) === s).length;
  const pass = count('通过'),
    failed = count('失败'),
    blocked = count('受阻'),
    active = count('执行中');
  return {
    pass,
    failed,
    blocked,
    active,
    done: pass + failed,
    pct: woPercent(pass, pass + failed),
  };
}
// Report totals count genuine playbacks only. Browser recording, setup checks
// and debug attempts have separate histories and do not establish a pass.
import { Calendar as ReportCalendar, Clock as ReportClock } from 'lucide-react';
const isP4Auto = (x) =>
  x.op === 'autonomous' || x.op === 'explore' || !!x.explore;
import { replay as p4Playback } from './p4-stats.mjs';
const isP4Replay = (x) => !isP4Auto(x) && p4Playback(x);
const p4Status = (x) => runState(x.status);
const p4AutoResults = (items) => {
  const count = { 通过: 0, 失败: 0, 受阻: 0, 待确认: 0, 执行中: 0, 未验证: 0 };
  const results = new Map();
  for (const r of [...items].sort(
    (a, b) => new Date(a.date) - new Date(b.date),
  )) {
    const key = [r.env || '', r.login || r.role || ''];
    const details = r.scenarioStates || r.results;
    if (details?.length) {
      details.forEach((x, i) => {
        // Free-form goals have no project point identifier. Only collapse
        // retries of identified points in the same environment and identity.
        const id = JSON.stringify([...key, x.point || r.id + '-' + i]);
        results.set(id, p4Status(x));
      });
    } else if (r.op === 'autonomous') {
      const n = autoNumbers(r);
      count.通过 += n.passed;
      count.失败 += n.failed;
      count.受阻 += n.blocked;
      const pending = Math.min(r.skipped || 0, n.pending);
      count.未验证 += pending;
      count[r.status === '执行中' ? '执行中' : '待确认'] += n.pending - pending;
    } else {
      results.set(JSON.stringify([...key, r.script || r.id]), p4Status(r));
    }
  }
  for (const value of results.values()) {
    const status = value === '未执行' ? '未验证' : value;
    count[Object.hasOwn(count, status) ? status : '待确认']++;
  }
  return count;
};
function p4Export(rows, title) {
  const escape = (v) => {
    const text = String(v ?? '');
    return (
      '"' +
      ((/^\s*[=+@-]/.test(text) ? "'" : '') + text).replaceAll('"', '""') +
      '"'
    );
  };
  const data = [
    [
      '执行编号',
      '名称',
      '执行结果',
      '环境',
      '执行方式',
      '开始时间',
      '耗时（毫秒）',
      '通过',
      '失败',
      '受阻',
      '总计',
    ],
    ...rows.map((x) => {
      const stats = x.members
        ? woStatistics(x.members)
        : x.scenarios
          ? x.sums
          : woStatistics([x]);
      return [
        code(x),
        x.name,
        p4Status(x),
        x.environment,
        x.mode,
        date(x.date),
        x.ms,
        stats.pass,
        stats.failed,
        stats.blocked,
        x.total ?? 1,
      ];
    }),
  ];
  saveFile(
    title + '.csv',
    '\ufeff' + data.map((row) => row.map(escape).join(',')).join('\r\n'),
  );
}
function Dashboard() {
  const { page, list, M, refresh, nav, archive, d, ws, native } = use();
  const nativeReport =
    /^\/test-reports\/run-[\w-]+\/report(?:-rebuilt)?\.html$/.test(
      native?.reportUrl,
    )
      ? new URL(native.reportUrl, host).href
      : '';
  const rep = page === '测试报告';
  const args = new URLSearchParams(location.hash.split('?')[1]);
  const [env, E] = useState(args.get('env') || ''),
    [longest, prioritize] = useState(false),
    [range, P] = useState(args.get('range') || '近 7 天'),
    [q, Q] = useState(''),
    [status, S] = useState(args.get('status') || ''),
    [mode, D] = useState(''),
    [tab, A] = useState(
      ['1', '2'].includes(args.get('tab')) ? Number(args.get('tab')) : 0,
    ),
    [size, resize] = useState(10),
    [n, N] = useState(0),
    [more, F] = useState(false),
    [origin, setOrigin] = useState(''),
    [outcome, setOutcome] = useState(''),
    [asc, order] = useState(false),
    [view, V] = useState(''),
    [selectedDay, setDay] = useState(args.get('day') || '');
  const menu = useRef();
  useEffect(() => {
    const close = (e) => {
      if (menu.current && !menu.current.contains(e.target))
        menu.current.open = false;
    };
    const esc = (e) => {
      if (e.key === 'Escape' && menu.current) menu.current.open = false;
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', esc);
    };
  }, []);
  const length = { '近 7 天': 7, '近 14 天': 14, '近 30 天': 30 }[range] || 30;
  const days = Array.from({ length }, (_, i) =>
    day(Date.now() - i * 86400000),
  ).reverse();
  const all = list('run').filter(
    (x) =>
      !x.caseRecord &&
      (isP4Auto(x) || isP4Replay(x)) &&
      (range === '全部时间' || days.includes(day(x.date))) &&
      (!env || env === x.env),
  );
  const runs = all.filter(isP4Replay);
  const buckets = new Map(days.map((s) => [s, []]));
  for (const run of runs) buckets.get(day(run.date))?.push(run);
  const daily = [...buckets.values()];
  const stats = woStatistics(runs);
  const { pass, failed, blocked, active, done, pct } = stats;
  const previousDays = new Set(
    days.map((_, i) => day(Date.now() - (length + i) * 86400000)),
  );
  const previous = woStatistics(
    range === '全部时间'
      ? []
      : list('run').filter(
          (x) =>
            isP4Replay(x) &&
            (!env || env === x.env) &&
            previousDays.has(day(x.date)),
        ),
  );
  const diff =
    previous.done && done
      ? +((pass / done - previous.pass / previous.done) * 100).toFixed(1)
      : null;
  const timed = runs.filter(
    (x) => Number.isFinite(x.ms) && x.ms >= 0 && x.status !== '执行中',
  );
  const avg = timed.length
    ? timed.reduce((a, b) => a + b.ms, 0) / timed.length
    : null;
  const agents = runs.filter((x) => x.mode === 'Agent 测试执行').length;
  const scripts = list('script').filter((x) => !env || x.env === env);
  const drafts = scripts.filter((x) => x.draft).length;
  // A batch can cross midnight. When one member is in range, include its
  // full group so a successful suite cannot be reported as partially blocked.
  const batchIds = new Set(runs.filter((x) => x.suite).map((x) => x.token || x.legacy || x.id));
  const batches = suiteRuns(
    list('run').filter((x) => isP4Replay(x) && batchIds.has(x.token || x.legacy || x.id)),
    d.active,
  );
  const scenarios = all.filter(isP4Auto);
  const groups = new Map();
  for (const record of scenarios) {
    const key =
      record.op === 'autonomous' ? record.id : record.token || record.id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }
  const autonomous = Array.from(groups.values(), (items) => {
    const head = items[0];

    const modern = head.op === 'autonomous';
    const left = modern ? 0 : Math.max(0, (head.planned || 0) - items.length);
    const results = modern ? autoNumbers(head) : woStatistics(items);
    const sums = {
      pass: results.passed ?? results.pass,
      failed: results.failed,
      blocked: results.blocked,
    };
    const status = items.some((r) => r.status === '执行中')
      ? '执行中'
      : sums.blocked || left || (modern && results.pending)
        ? '受阻'
        : '已完成';
    return {
      ...head,
      name:
        head.name ||
        find(list('exploration'), head.explore)?.name ||
        '自主测试',
      mode: '自主测试',
      status,
      sums,
      left,
      total: modern ? results.total : items.length + left,
      ms: items.some((r) => Number.isFinite(r.ms))
        ? items.reduce((t, r) => t + (r.ms || 0), 0)
        : null,
      scenarios: items,
    };
  });
  const count = p4AutoResults(scenarios);
  count.未验证 += autonomous.reduce((s, x) => s + x.left, 0);
  const total = Object.values(count).reduce((a, b) => a + b, 0);
  const flags = [
    ['通过', '验证通过'],
    ['失败', '验证未通过'],
    ['受阻', '受阻'],
    ['待确认', '待确认'],
    ['执行中', '验证中'],
    ['未验证', '未验证'],
  ].map(([key, label]) => [key, label, count[key]]);
  const sourceOf = (x) =>
    x.suite
      ? '套件执行'
      : x.mode === 'CI 回传'
        ? 'CI 回传'
        : x.origin === '回放验证'
          ? '回放验证'
          : '独立执行';
  const modes = Array.from(
    new Set(
      [...runs.map((x) => x.mode), '脚本回放', 'Agent 测试执行'].filter(
        Boolean,
      ),
    ),
  );
  const tabLabels = ['用例执行', '套件执行', '自主测试报告'];
  const groupsByTab = [runs, batches, autonomous];
  const rows = (rep ? groupsByTab[tab] : [...runs, ...autonomous])
    .filter(
      (x) =>
        !rep ||
        ([x.name, code(x), x.id, x.suite, x.token, x.role, x.datasetName]
          .join(' ')
          .toLowerCase()
          .includes(q.trim().toLowerCase()) &&
          (!status || runState(x.status) === status) &&
          (!origin || (origin === 'CI 回传' ? x.mode === origin : sourceOf(x) === origin)) &&
          (!outcome || x.sums?.[outcome] > 0) &&
          (!mode || mode === x.mode) &&
          (!view || (x.visible ? '有界面模式' : '无头模式') === view) &&
          (!selectedDay || day(x.date) === selectedDay)),
    )
    .sort((a, b) =>
      longest
        ? (b.ms || 0) - (a.ms || 0)
        : (asc ? 1 : -1) * (new Date(a.date) - new Date(b.date)),
    );
  const nativeRow =
    !rep && !env && nativeReport
      ? {
          id: 'native',
          name: native.title || 'DSH 会话报告',
          mode: 'DSH 会话',
          status:
            native.phase === 'interrupted'
              ? '已中断'
              : native.phase === 'finished'
                ? '已完成'
                : '执行中',
        }
      : null;
  if (nativeRow) rows.unshift(nativeRow);
  useChatScope({
    env, status, range, day: selectedDay,
    tab: rep ? tabLabels[tab] : '测试概览',
    visible: rep ? rows.slice(n * size, (n + 1) * size).map((x) =>
      tab === 1 ? x.token : x.id) : undefined,
    total: rep ? rows.length : undefined,
  });
  useEffect(() => {
    const last = Math.max(0, Math.ceil(rows.length / size) - 1);
    if (n > last) N(last);
  }, [rows.length, size, n]);
  const change = (fn) => (v) => {
    N(0);
    fn(v);
  };
  const reset = () => {
    Q('');
    S('');
    D('');
    V('');
    setDay('');
    prioritize(false);
    setOrigin('');
    setOutcome('');
    order(false);
    F(false);
    N(0);
  };
  const report = (filter = {}) =>
    nav('测试报告', '', ws, { range, env, ...filter });
  const showRun = (x) => {
    if (x.op === 'autonomous')
      return nav('探索测试', x.id, ws, { tab: 'history', report: 1 });
    if (x.scenarios)
      return M(
        <Dialog
          title={x.name}
          sub="自主测试报告"
          close={() => M(null)}
          foot={
            find(list('exploration'), x.explore) && (
              <B onClick={() => nav('探索测试', x.explore)}>查看所属任务</B>
            )
          }
        >
          <Table heads={['测试点', '执行结果', '操作']}>
            {x.scenarios.map((row) => (
              <tr key={row.id}>
                <td>{row.name}</td>
                <td>
                  <Tag>{runState(row.status)}</Tag>
                </td>
                <td>
                  <B link onClick={() => M(<Result run={row} />)}>
                    查看报告
                  </B>
                </td>
              </tr>
            ))}
          </Table>
        </Dialog>,
      );
    if (x.members) return nav('测试套件', x.id, ws, { tab: 'batch' });
    nav('自动化用例', x.id, ws, { tab: 'replay' });
  };
  const refreshButton = (
    <B onClick={() => refresh()}>
      <RefreshCw />
      刷新
    </B>
  );
  const select = (
    <Sel empty="全部环境" options={list('env')} value={env} on={change(E)} />
  );
  const cards = rep
    ? [
        [
          '执行总数',
          runs.length,
          '',
          '用例执行次数',
          Play,
          () => {
            reset();
            A(0);
          },
        ],
        [
          '通过率',
          pct,
          '',
          diff === null
            ? '暂无上期可比数据'
            : '较上期 ' + (diff > 0 ? '+' : '') + diff + ' 个百分点',
          CheckCircle,
          () => {
            reset();
            A(0);
            S('通过');
          },
        ],
        [
          '失败/错误',
          failed,
          '',
          '点击筛选失败记录',
          TriangleAlert,
          () => {
            reset();
            A(0);
            S('失败');
          },
        ],
        [
          '平均耗时',
          duration(
            avg != null && avg >= 1000 ? Math.round(avg / 1000) * 1000 : avg,
          ),
          '',
          timed.length + ' 条有耗时记录',
          ReportClock,
          () => {
            reset();
            A(0);
            prioritize(true);
          },
        ],
        [
          '运行中',
          active,
          '',
          '按已保存的执行状态统计',
          RotateCw,
          () => {
            reset();
            A(0);
            S('执行中');
          },
        ],
      ]
    : [
        [
          '自动化用例',
          scripts.length - drafts,
          '条',
          '待生成脚本的草稿 ' + drafts + ' 条',
          ClipboardCheck,
          () => nav('自动化用例'),
        ],
        [
          '回放执行次数',
          runs.length,
          '次',
          <>
            脚本回放 {runs.length - agents}
            <i className="p4-sep" />
            AI 回放 {agents}
          </>,
          FileText,
          () => report(),
        ],
        [
          '回放通过率',
          pct,
          '',
          '通过 ' + pass + ' / 已判定 ' + done,
          ChartNoAxesCombined,
          () => report({ status: '通过' }),
        ],
        [
          '测试场景',
          total,
          '个',
          <>
            自主测试 {autonomous.length} 次<i className="p4-sep" />
            已判定 {count.通过 + count.失败} 个
          </>,
          Compass,
          () => report({ tab: 2 }),
        ],
      ];
  const records = (
    <section className="wo-records">
      {rep ? (
        <>
          <header>
            <div className="wo-tabs">
              {tabLabels.map((s, i) => (
                <B
                  key={s}
                  aria-selected={tab === i}
                  onClick={() => {
                    reset();
                    A(i);
                  }}
                >
                  {s}
                  <em>{groupsByTab[i].length}</em>
                </B>
              ))}
            </div>
            <details ref={menu} className="reportsMenu">
              <summary>
                其他报告 <ChevronDown />
              </summary>
              <div
                onClick={() => {
                  if (menu.current) menu.current.open = false;
                }}
              >
                <B
                  link
                  onClick={() =>
                    M(
                      <P4Stability
                        env={env}
                        range={range === '全部时间' ? 0 : length}
                      />,
                    )
                  }
                >
                  稳定性分析
                </B>
                <B link onClick={() => M(<P4CI />)}>
                  CI 工程与结果回传
                </B>
                <B
                  link
                  disabled={!rows.length}
                  onClick={() => p4Export(rows, tabLabels[tab])}
                >
                  导出当前筛选结果
                </B>
                <B link onClick={() => nav('测试概览')}>
                  测试概览
                </B>
                <B link onClick={() => nav('探索测试')}>
                  自主测试任务
                </B>
                <B link onClick={() => nav('覆盖率分析')}>
                  覆盖率分析
                </B>
              </div>
            </details>
          </header>
          <div className="wo-tools">
            <Query
              v={q}
              on={change(Q)}
              placeholder={
                [
                  '搜索用例名称或执行编号',
                  '搜索套件名称或执行编号',
                  '搜索任务名称、角色或编号',
                ][tab]
              }
            />
            <Sel
              empty="全部状态"
              options={
                tab === 2
                  ? ['已完成', '受阻', '执行中']
                  : ['通过', '失败', '受阻', '执行中']
              }
              value={status}
              on={change(S)}
            />
            {tab !== 2 && (
              <Sel
                empty="回放方式"
                options={modes}
                value={mode}
                on={change(D)}
              />
            )}
            <B
              onClick={() => {
                F(!more);
                V('');
                setOrigin('');
                setOutcome('');
                N(0);
              }}
            >
              <KBFilter />
              更多筛选
            </B>
            {more && (
              <Sel
                empty="浏览器模式"
                options={['无头模式', '有界面模式']}
                value={view}
                on={change(V)}
              />
            )}
            {more && tab === 0 && (
              <Sel
                empty="执行归属"
                options={['独立执行', '套件执行', '回放验证', 'CI 回传']}
                value={origin}
                on={change(setOrigin)}
              />
            )}
            {more && tab === 2 && (
              <Sel
                empty="全部场景"
                options={[
                  { id: 'failed', name: '有未通过' },
                  { id: 'blocked', name: '包含受阻' },
                  { id: 'pass', name: '有通过' },
                ]}
                value={outcome}
                on={change(setOutcome)}
              />
            )}
            {selectedDay && (
              <B onClick={change(() => setDay(''))}>
                {selectedDay}
                <X />
              </B>
            )}
            {(more || q || status || mode || selectedDay || longest || asc) && (
              <B link onClick={reset}>
                重置筛选
              </B>
            )}
          </div>
        </>
      ) : (
        <header>
          <h3>最近测试活动</h3>
          <B onClick={() => report()}>全部记录</B>
        </header>
      )}
      <Table
        heads={
          rep
            ? [
                ['用例名称', '套件名称', '任务名称'][tab],
                '执行结果',
                '执行归属',
                '测试环境',
                '回放方式',
                '浏览器模式',
                <B
                  link
                  title="按开始时间排序"
                  onClick={() => {
                    prioritize(false);
                    order(!asc);
                    N(0);
                  }}
                >
                  开始时间{' '}
                  <ChevronDown
                    style={{ transform: asc ? 'rotate(180deg)' : '' }}
                  />
                </B>,
                <B
                  link
                  title="按耗时降序"
                  onClick={() => {
                    prioritize(!longest);
                    N(0);
                  }}
                >
                  耗时{longest && <ChevronDown />}
                </B>,
                '操作',
              ]
            : ['任务名称', '执行方式', '结果', '开始时间', '操作']
        }
      >
        {rows.slice(n * size, (n + 1) * size).map((x) => (
          <tr key={x.id}>
            <td
              title={[x.name, x.datasetName, x.role, code(x)]
                .filter(Boolean)
                .join(' / ')}
            >
              <div className="wo-trim">
                {x.name}
                {x.datasetName && ' / ' + x.datasetName}
              </div>
            </td>
            {rep ? (
              <>
                <td
                  title={
                    x.sums
                      ? '通过 ' +
                        x.sums.pass +
                        ' 项，失败 ' +
                        x.sums.failed +
                        ' 项，受阻 ' +
                        x.sums.blocked +
                        ' 项，未验证 ' +
                        Math.max(
                          0,
                          x.total -
                            x.sums.pass -
                            x.sums.failed -
                            x.sums.blocked,
                        ) +
                        ' 项'
                      : runState(x.status)
                  }
                >
                  <Tag>{runState(x.status)}</Tag>
                </td>
                <td>
                  {x.members
                    ? x.pass + ' / ' + x.total + ' 通过'
                    : x.scenarios
                      ? x.sums.pass + ' / ' + x.total + ' 通过'
                      : sourceOf(x)}
                </td>
                <td title={x.environment}>
                  <div className="wo-trim">{x.environment || '—'}</div>
                </td>
                <td title={x.mode}>
                  <div className="wo-trim">
                    {x.mode === 'Agent 测试执行' ? 'AI 回放' : x.mode}
                  </div>
                </td>
                <td>{x.visible ? '有界面模式' : '无头模式'}</td>
              </>
            ) : (
              <>
                <td title={x.mode}>
                  <div className="wo-trim">
                    {x.mode === 'Agent 测试执行' ? 'AI 回放' : x.mode}
                  </div>
                </td>
                <td
                  title={
                    x.sums
                      ? '通过 ' +
                        x.sums.pass +
                        ' 项，失败 ' +
                        x.sums.failed +
                        ' 项，受阻 ' +
                        x.sums.blocked +
                        ' 项，未验证 ' +
                        Math.max(
                          0,
                          x.total -
                            x.sums.pass -
                            x.sums.failed -
                            x.sums.blocked,
                        ) +
                        ' 项'
                      : runState(x.status)
                  }
                >
                  <Tag>{runState(x.status)}</Tag>
                </td>
              </>
            )}
            <td>
              {rep && x.date
                ? new Date(x.date).toLocaleString('sv-SE').slice(5)
                : date(x.date).slice(5)}
            </td>
            {rep && <td>{duration(x.ms)}</td>}
            <td>
              {x === nativeRow ? (
                <a
                  href={nativeReport}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  查看报告
                </a>
              ) : (
                <B link onClick={() => showRun(x)}>
                  查看报告
                </B>
              )}
              {rep && !x.members && !x.scenarios && (
                <B
                  link
                  disabled={x.status === '执行中'}
                  onClick={() => archive(x)}
                >
                  删除
                </B>
              )}
            </td>
          </tr>
        ))}
      </Table>
      <P3Pages count={rows.length} n={n} N={N} size={size} resize={resize} />
    </section>
  );
  let offset = 0;
  const slices = [
    ['通过', pass],
    ['失败', failed],
    ['受阻', blocked],
    ['执行中', active],
    ['待确认', runs.length - done - blocked - active],
  ].filter(([s, n]) => n || s === '通过' || s === '失败');
  const distribution = slices
    .filter(([, n]) => n)
    .map(([state, n]) => {
      const from = offset;
      offset += n;
      return (
        woPalette[state] +
        ' ' +
        (100 * from) / runs.length +
        '% ' +
        (100 * offset) / runs.length +
        '%'
      );
    });
  return (
    <div className="wo p4-dashboard">
      <Header
        title={labelOf(page)}
        sub={
          !rep &&
          days[0].replaceAll('/', '-') +
            ' 至 ' +
            days.at(-1).replaceAll('/', '-')
        }
      >
        {rep ? (
          <>
            <div className="p4-range">
              <ReportCalendar />
              <Sel
                label="统计周期"
                options={['近 7 天', '近 14 天', '近 30 天', '全部时间']}
                value={range}
                on={change((v) => {
                  P(v);
                  setDay('');
                })}
              />
            </div>
            {select}
            {refreshButton}
          </>
        ) : (
          <>
            {refreshButton}
            {select}
            <div className="wo-range">
              {['近 7 天', '近 14 天', '近 30 天'].map((s) => (
                <B
                  key={s}
                  aria-selected={range === s}
                  onClick={change(() => P(s))}
                >
                  {s}
                </B>
              ))}
            </div>
          </>
        )}
      </Header>
      <div className="wo-cards">
        {cards.map(([title, value, unit, hint, Icon, action]) => (
          <B key={title} onClick={action}>
            <span>
              <Icon />
            </span>
            <b>{title}</b>
            {!rep && <ChevronDown />}
            <strong>
              {value} <small>{unit}</small>
            </strong>
            <small>{hint}</small>
          </B>
        ))}
      </div>
      {rep ? (
        <>
          <ReportTrend
            {...{ days, daily, stats, range }}
            openDay={(v) => {
              reset();
              A(0);
              setDay(v);
            }}
          />
          {records}
        </>
      ) : (
        <>
          <div className="wo-split">
            <ReplayTrend
              days={days}
              daily={daily}
              open={(day) => report({ day })}
            />
            <section>
              <h3>回放结果分布</h3>
              <small>各结果占全部回放的比例</small>
              <div className="wo-dist">
                <div
                  style={{
                    background: runs.length
                      ? 'conic-gradient(' + distribution.join(',') + ')'
                      : '#e9edf4',
                  }}
                >
                  <b>
                    {runs.length}
                    <small>回放总次数</small>
                  </b>
                </div>
                <div>
                  {slices.map(([s, count]) => (
                    <B
                      key={s}
                      onClick={() =>
                        report({ status: s === '待确认' ? '' : s })
                      }
                    >
                      <span
                        className="wo-key"
                        style={{ '--dot': woPalette[s] }}
                      >
                        {s}
                      </span>
                      <i />
                      {count}
                      <small>{woPercent(count, runs.length)}</small>
                    </B>
                  ))}
                </div>
              </div>
              <small className="wo-footnote">
                通过率仅统计已通过和失败的回放
              </small>
            </section>
          </div>
          <div className="wo-split">
            {records}
            <section>
              <h3>测试场景结果</h3>
              <small>按测试记录汇总各测试点的最新结果</small>
              <div className="wo-score">
                {count.通过 + count.失败} / {total} <small>已判定测试点</small>
              </div>
              <div className="wo-stack">
                {flags.map(([s, , n]) => (
                  <span
                    key={s}
                    style={{ background: woPalette[s], flexGrow: n }}
                  />
                ))}
              </div>
              <div
                className="wo-flags"
                title="同一环境、同一身份、同一测试点仅统计最新结果，独立业务目标逐项统计"
              >
                {flags.map(([s, label, n]) => (
                  <div key={s} className="wo-line">
                    <span className="wo-key" style={{ '--dot': woPalette[s] }}>
                      {label}
                    </span>
                    <i />
                    <b>{n}</b>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function VerificationRange({ rows, run }) {
  const { M, busy, d } = use(),
    [ids, set] = useState([]);
  return (
    <Dialog
      title="选择复验范围"
      sub="探索测试"
      close={() => M(null)}
      foot={
        <>
          <B onClick={() => M(null)}>取消</B>
          <B
            primary
            disabled={!ids.length || busy || !!d.active}
            onClick={async () => {
              if (await run(rows.filter((x) => ids.includes(x.id)))) M(null);
            }}
          >
            开始复验（{ids.length}）
          </B>
        </>
      }
    >
      <label>
        <input
          type="checkbox"
          onChange={(e) => set(e.target.checked ? rows.map((x) => x.id) : [])}
          checked={!!rows.length && ids.length === rows.length}
        />{' '}
        全选
      </label>
      {rows.map((x) => (
        <p key={x.id}>
          <label>
            <input
              type="checkbox"
              checked={ids.includes(x.id)}
              onChange={(e) =>
                set(
                  e.target.checked
                    ? [...ids, x.id]
                    : ids.filter((id) => id !== x.id),
                )
              }
            />{' '}
            {x.module} / {x.name}
          </label>
        </p>
      ))}
    </Dialog>
  );
}
import { Wrench as AutoWrench, AppWindow as AutoBrowser } from 'lucide-react';

function autoExpectation(x) {
  return x?.expect?.trim() || x?.derivedExpect?.trim() || '';
}
function autoPointReady(x, d) {
  return (
    (!x.review || x.review === '已采纳') &&
    (!x.state || x.state === '可验证') &&
    !d.stale.includes(x.id) &&
    !!autoExpectation(x)
  );
}
function GoalPicker({ chosen, apply }) {
  const { list, M, d } = use();
  const [ids, P] = useState(chosen),
    [q, Q] = useState(''),
    [module, F] = useState('');
  const pool = list('point').filter((x) => autoPointReady(x, d));
  const options = [...new Set(pool.map((x) => x.module).filter(Boolean))];
  const rows = pool.filter(
    (x) =>
      (!module || x.module === module) &&
      [x.name, x.text, x.scenario, autoExpectation(x), code(x)]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const all = rows.length > 0 && rows.every((x) => ids.includes(x.id));
  return (
    <Dialog
      wide
      title="从模块选测试点"
      sub="可验证 · 每次最多 50 项"
      close={() => M(null)}
      foot={
        <>
          <B onClick={() => M(null)}>取消</B>
          <B
            primary
            disabled={
              !ids.length || ids.length > 50 || ids.some((i) => !find(pool, i))
            }
            onClick={() => {
              apply(ids);
              M(null);
            }}
          >
            确定（{ids.length}）
          </B>
        </>
      }
    >
      <div className="line">
        <Query v={q} on={Q} placeholder="搜索测试点或预期" />
        <Sel empty="全部模块" options={options} value={module} on={F} />
        <B
          link
          disabled={!rows.length}
          onClick={() =>
            P(
              all
                ? ids.filter((i) => !find(rows, i))
                : [...new Set([...ids, ...rows.map((x) => x.id)])],
            )
          }
        >
          {all ? '取消全选' : '全选当前结果'}
        </B>
      </div>
      {rows.map((x) => (
        <label key={x.id} className="option p2-point">
          <input
            type="checkbox"
            checked={ids.includes(x.id)}
            onChange={() => P(toggle(ids, x.id))}
          />
          <span>
            {x.module}　<b>{x.name}</b>
            <small>{autoExpectation(x)}</small>
          </span>
        </label>
      ))}
      {!rows.length && (
        <p>没有符合条件的正式测试点。请先核对业务预期并通过审批。</p>
      )}
    </Dialog>
  );
}

function AutoProgress({ token }) {
  const { call, d, busy } = use();
  const job =
    !!token && d.active === token && d.tasks?.find((x) => x.token === token);
  const hand = job?.handoff;
  if (!hand) return null;
  const action = (action) => call({ op: 'autonomousHandoff', token, action });
  return (
    <div className="p2-handoff" role="alert">
      <div>
        <b>需要人工接管</b>
        <small>{hand.reason || '请在临时窗口中完成登录。'}</small>
      </div>
      <B disabled={busy} onClick={() => action('open')}>
        {hand.opened ? '重新打开接管窗口' : '打开接管窗口'}
      </B>
      <B disabled={busy} primary onClick={() => action('resume')}>
        完成接管，继续测试
      </B>
      <B disabled={busy} onClick={() => action('skip')}>
        跳过当前任务
      </B>
    </div>
  );
}
function AutoOptions({ options, apply, auth, env, batch }) {
  const { list, M, nav, busy, d } = use();
  const [value, set] = useState(options);
  const change = (patch) => set({ ...value, ...patch });
  const remote = /^https?:/i.test(find(list('env'), env)?.url);
  const flows = list('flow').filter(
    (x) =>
      x.env === env &&
      !x.draft &&
      !d.stale.includes(x.id) &&
      x.steps?.length &&
      (!remote ||
        x.steps.every((s) =>
          [
            'visible',
            'hidden',
            'enabled',
            'disabled',
            'count',
            'text',
            'contains',
            'value',
            'attribute',
          ].includes(s.action),
        )),
  );
  const roles = auth.filter((x) => value.logins.includes(x.id));
  const close = () => M(null);
  return (
    <Dialog
      title={batch ? '按角色验证' : '更多设置'}
      sub="自主测试"
      close={close}
      foot={
        <>
          <B onClick={close}>取消</B>
          <B
            primary
            disabled={
              busy ||
              (batch && (!roles.length || !!d.active)) ||
              (value.flow && !find(flows, value.flow)) ||
              roles.length > 6 ||
              roles.length !== value.logins.length
            }
            onClick={() =>
              apply({ ...value, flowRev: find(flows, value.flow)?.rev })
            }
          >
            {batch ? '开始测试' : '确定'}
          </B>
        </>
      }
    >
      <div className="p2-fields">
        {!batch && (
          <>
            <label>
              公共流程
              <Sel
                options={
                  value.flow && !find(flows, value.flow)
                    ? [
                        ...flows,
                        { id: value.flow, name: '流程不可用，请重新选择' },
                      ]
                    : flows
                }
                value={value.flow}
                on={(v) => change({ flow: v })}
                empty="不使用公共流程"
              />
            </label>
            <label>
              <input
                type="checkbox"
                disabled={remote}
                checked={value.record}
                onChange={(e) => change({ record: e.target.checked })}
              />{' '}
              录制测试视频（仅本地原型）
            </label>
          </>
        )}
        <div>
          <b>按角色验证</b>
          <p>
            {batch
              ? '用所选身份逐项执行勾选的任务。'
              : '勾选登录态后（最多 6 个），各身份独立运行。留空时使用任务当前的登录状态。'}
          </p>
          {auth.map((a) => (
            <label key={a.id} className="option">
              <input
                type="checkbox"
                disabled={roles.length >= 6 && !value.logins.includes(a.id)}
                checked={value.logins.includes(a.id)}
                onChange={() => change({ logins: toggle(value.logins, a.id) })}
              />
              {a.name}
              {a.role && ' · ' + a.role}
            </label>
          ))}
          {!auth.length && (
            <p>
              该环境暂无可用的登录状态。
              <B link onClick={() => nav('登录状态')}>
                管理登录状态
              </B>
            </p>
          )}
          {value.logins.length > 0 && (
            <B link onClick={() => change({ logins: [] })}>
              清空已选角色
            </B>
          )}
        </div>
        <small>
          仅执行页面查询和只读校验。遇到登录失效时，可手动接管或跳过。
        </small>
      </div>
    </Dialog>
  );
}
const autoGroupOps = (group) => ({ id: group?.id, rev: group?.rev });
function AutoGroupEdit({ group, initial = [], schedule = false }) {
  const { M, call, d, list, busy, nav } = use();
  const tasks = list('exploration').slice().reverse();
  const [ids, set] = useState(group?.ids || initial),
    [enabled, enable] = useState(group?.enabled ?? schedule),
    [name, nameIt] = useState(
      group?.name ||
        (initial.length === 1
          ? find(tasks, initial[0])?.name?.slice(0, 90)
          : '') ||
        '',
    ),
    [interval, I] = useState(group?.interval || 60),
    [limit, L] = useState(group?.limit || 1),
    [q, Q] = useState(''),
    [approved, A] = useState(false);
  const [env, E] = useState(
    find(tasks, ids[0])?.env || list('env')[0]?.id || '',
  );
  const remote = /^https?:/i.test(find(list('env'), env)?.url);
  const rows = tasks.filter(
    (x) =>
      x.env === env && [x.name, x.goal, code(x)].join(' ').includes(q.trim()),
  );
  const close = () => M(null);
  const save = () =>
    call(
      {
        op: 'autoGroupSave',
        ...autoGroupOps(group),
        ids,
        name,
        enabled,
        limit: Number(limit),
        interval: Number(interval),
        approved,
      },
      () => {
        close();
        nav('探索测试', '', d.ws, { tab: 'groups' });
      },
    );
  return (
    <Dialog
      title={group ? '编辑任务组' : schedule ? '定时测试' : '新建任务组'}
      sub="自主测试"
      wide
      close={close}
      foot={
        <>
          <B onClick={close}>取消</B>
          <B
            primary
            disabled={
              busy ||
              !name.trim() ||
              !ids.length ||
              ids.length > 20 ||
              (remote && !approved) ||
              ids.some((id) => find(tasks, id)?.env !== env)
            }
            onClick={save}
          >
            保存
          </B>
        </>
      }
    >
      <div className="p2-fields">
        <div className="p2-cols">
          <label>
            任务组名称
            <input
              value={name}
              maxLength={90}
              onChange={(e) => nameIt(e.target.value)}
            />
          </label>
          <label>
            测试环境
            <Sel
              options={list('env')}
              value={env}
              on={(v) => {
                E(v);
                set([]);
                A(false);
              }}
            />
          </label>
        </div>
        <div className="line">
          <b>已选 {ids.length} / 20 个任务</b>
          <i />
          <Query placeholder="搜索同一环境的任务" v={q} on={Q} />
        </div>
        <div className="p2-pool">
          {ids
            .filter((id) => !find(tasks, id))
            .map((id) => (
              <label key={id} className="option">
                <input
                  type="checkbox"
                  checked
                  onChange={() => set(toggle(ids, id))}
                />
                原任务已移除，请取消勾选
              </label>
            ))}
          {rows.map((x) => (
            <label key={x.id} className="option">
              <input
                type="checkbox"
                checked={ids.includes(x.id)}
                onChange={() => set(toggle(ids, x.id))}
              />
              {x.name}
            </label>
          ))}
          {!rows.length && <p>没有匹配的任务</p>}
        </div>
        <label>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => enable(e.target.checked)}
          />{' '}
          开启定时测试
        </label>
        {enabled && (
          <div className="p2-cols">
            <label>
              间隔（5 至 10080 分钟）
              <input
                type="number"
                min="5"
                max="10080"
                value={interval}
                onChange={(e) => I(e.target.value)}
              />
            </label>
            <label>
              共执行（1 至 30 次）
              <input
                type="number"
                min="1"
                max="30"
                value={limit}
                onChange={(e) => L(e.target.value)}
              />
            </label>
          </div>
        )}
        {enabled && (
          <small>
            {group?.modelProvider && <>原定时模型为{group.modelProvider === 'codex' ? '本机 Codex' : 'DSH 默认模型'}。</>}
            保存后定时测试使用{provider() === 'codex' ? '本机 Codex' : 'DSH 默认模型'}，手动执行沿用当前选择。
            <br />
            保存后重新计时并重置次数。服务运行期间，到期后在后台执行，工作区忙时顺延。定时测试不会弹出登录窗口。
          </small>
        )}
        {remote && (
          <label>
            <input
              type="checkbox"
              checked={approved}
              onChange={(e) => A(e.target.checked)}
            />{' '}
            我已确认该环境授权执行只读测试
          </label>
        )}
      </div>
    </Dialog>
  );
}

function AutoGroups({ started }) {
  const { list, call, d, busy, M, nav } = use();
  const [q, Q] = useState(''),
    [n, N] = useState(0),
    [size, Z] = useState(10);
  const groups = list('autoGroup')
    .slice()
    .reverse()
    .filter((x) => x.name.includes(q.trim()));
  return (
    <>
      <div className="bar p2-filter">
        <input
          placeholder="搜索任务组名称"
          aria-label="搜索任务组名称"
          value={q}
          onChange={(e) => {
            Q(e.target.value);
            N(0);
          }}
        />
        <i />
        <B
          primary
          onClick={() => M(<AutoGroupEdit />)}
          disabled={!list('exploration').length}
        >
          <Plus />
          新建任务组
        </B>
      </div>
      <section className="casepanel auto-list p2-groups">
        <div className="line">
          <h3>任务组</h3>
          <i />
          <small>共 {groups.length} 个任务组</small>
        </div>
        <Table
          heads={[
            '任务组名称',
            '测试环境',
            '执行间隔',
            '剩余次数',
            '下次执行',
            '状态',
            '操作',
          ]}
          empty="请先在自主测试任务中选择任务，或点击定时测试。"
        >
          {groups.slice(n * size, (n + 1) * size).map((x) => (
            <tr key={x.id}>
              <td>
                <B link onClick={() => M(<AutoGroupEdit group={x} />)}>
                  {x.name}（{x.ids.length}）
                </B>
                {x.error && <small className="p2-err">{x.error}</small>}
              </td>
              <td>{find(list('env'), x.env)?.name || '已移除'}</td>
              <td>{x.interval} 分钟</td>
              <td>
                {x.remaining} / {x.limit}
              </td>
              <td>{x.enabled ? date(x.next * 1000) : '—'}</td>
              <td>
                <Tag>
                  {x.error
                    ? '已暂停'
                    : x.enabled
                      ? '已启用'
                      : x.remaining
                        ? '已停用'
                        : '已完成'}
                </Tag>
              </td>
              <td>
                {x.lastToken && (
                  <B
                    link
                    onClick={() =>
                      nav('探索测试', '', d.ws, {
                        tab: 'history',
                        token: x.lastToken,
                      })
                    }
                  >
                    最近定时记录
                  </B>
                )}
                <B
                  link
                  disabled={busy || !!d.active}
                  onClick={() =>
                    call({ op: 'autoGroupRun', ...autoGroupOps(x) }, started)
                  }
                >
                  开始测试
                </B>
                <B link onClick={() => M(<AutoGroupEdit group={x} />)}>
                  编辑
                </B>
                <B
                  link
                  disabled={busy || !x.remaining}
                  onClick={() =>
                    call({ op: 'autoGroupToggle', ...autoGroupOps(x) })
                  }
                >
                  {x.enabled ? '停用' : '启用'}
                </B>
                <B
                  link
                  disabled={busy}
                  onClick={async () => {
                    if (
                      await confirmAction(
                        '确认删除任务组“' + x.name + '”？历史测试记录会保留。',
                      )
                    )
                      call({ op: 'autoGroupDelete', ...autoGroupOps(x) });
                  }}
                >
                  删除
                </B>
              </td>
            </tr>
          ))}
        </Table>
        <Pager rows={groups} n={n} set={N} size={size} resize={Z} />
      </section>
    </>
  );
}
function autoRunStatus(x) {
  if (!x) return '尚未执行';
  if (['通过', '有问题', '失败', '已完成'].includes(x.status)) return '已完成';
  return x.status || '未完成';
}
function autoNumbers(x) {
  const total = x.total ?? 1;
  const passed = x.passed ?? (x.status === '通过' ? 1 : 0);
  const failed = x.failed ?? (['有问题', '失败'].includes(x.status) ? 1 : 0);
  const blocked =
    x.blocked ?? (['无法执行', '受阻'].includes(x.status) ? 1 : 0);
  return {
    passed,
    failed,
    total,
    blocked,
    pending: Math.max(0, total - passed - failed - blocked),
  };
}
function autoVerdict(x, v) {
  const n = autoNumbers(x);
  return (
    !v ||
    (v === '全部通过' && n.total > 0 && n.passed === n.total) ||
    (v === '有未通过' && n.failed > 0) ||
    (v === '有阻塞' && n.blocked > 0) ||
    (v === '待验证' && (n.pending > 0 || !n.total))
  );
}
function AutoStatus({ run }) {
  const status = autoRunStatus(run);
  if (!run) return status;
  return (
    <span
      className="p2-state"
      title={[run.status, run.note].filter(Boolean).join(' · ')}
      data-status={status}
    >
      {status}
    </span>
  );
}
function AutoHistoryRow({ run: x, identity, view, started }) {
  const { M, busy, d, call, nav } = use();
  const n = autoNumbers(x);
  const legacy = x.op !== 'autonomous';
  const running = x.status === '执行中' || (x.token && d.active === x.token);
  const title = x.goal === x.name ? x.note || '' : x.goal || x.note || '';
  const blocked = running || busy || !!d.active;
  const retry = () => call({ op: 'autonomous', retry: x.id }, started);
  return (
    <tr>
      <td>
        <div className="p2-name">
          <B
            link
            title={[x.name, title, code(x), date(x.date)].join('\n')}
            onClick={view}
          >
            {x.name}
          </B>
          <small>{title}</small>
        </div>
      </td>
      <td title={identity}>{identity}</td>
      <td title={'阻塞 ' + n.blocked + ' · 待验证 ' + n.pending}>
        通过 {n.passed} · 未通过 {n.failed} · 共 {n.total} 项
      </td>
      <td>{x.findingsCount ?? x.findings?.length ?? n.failed} 项</td>
      <td>
        <AutoStatus run={x} />
      </td>
      <td>
        <B link onClick={view}>
          查看记录
        </B>
        {legacy ? (
          x.explore && (
            <B link onClick={() => nav('探索测试', x.explore)}>
              查看所属任务
            </B>
          )
        ) : (
          <>
            <B link disabled={blocked} onClick={retry}>
              再次测试
            </B>
            <B
              link
              disabled={blocked || !n.total}
              onClick={() => M(<AutoRetry run={x} />)}
            >
              选择复验范围
            </B>
            <B
              link
              disabled={busy || running}
              onClick={async () => {
                if (
                  await confirmAction(
                    '确认删除“' +
                      x.name +
                      '”的这条测试记录？任务和其他记录会保留。',
                  )
                )
                  call({ op: 'autonomousDelete', id: x.id });
              }}
            >
              删除
            </B>
          </>
        )}
      </td>
    </tr>
  );
}

function Autonomous() {
  const { list, nav, M, call, busy, d, refresh, tell } = use();
  const params = route();
  const tasks = list('exploration').slice().reverse();
  const original =
    params.tab === 'history' ? null : find(tasks, params.task || params.key);
  const point = find(list('point'), params.point || params.key);
  const chosenRoles = original?.logins?.filter(Boolean) || [];
  const initial = { record: false, logins: [], flow: '' };
  const [goal, G] = useState(
      original?.goal || original?.text || original?.name || point?.name || '',
    ),
    [ids, P] = useState(original?.ids || (point ? [point.id] : [])),
    [env, E] = useState(original?.env || list('env')[0]?.id || ''),
    [login, L] = useState(original?.login || ''),
    [options, O] = useState(
      original
        ? {
            record: !!original.record,
            logins: chosenRoles.length > 1 ? chosenRoles : [],
            flow: original.flow || '',
            flowRev: original.flowRev,
          }
        : initial,
    );
  const [type, T] = useState(
    params.tab === 'history' ? 1 : params.tab === 'groups' ? 2 : 0,
  );
  const [q, Q] = useState(''),
    [scope, F] = useState(''),
    [status, S] = useState(''),
    [verdict, V] = useState(''),
    [extra, more] = useState(false),
    [role, H] = useState(''),
    [task, A] = useState(params.task || ''),
    [token, K] = useState(params.token || ''),
    [chosen, C] = useState([]),
    [n, N] = useState(0),
    [size, Z] = useState(10);
  useChatScope({
    ids: type === 0 ? ids : type === 2 ? chosen : [],
    goal: type === 0 ? goal.trim() : '',
    env: type === 0 ? env : scope, token, task, status,
  });
  const site = find(list('env'), env);
  const authFor = (k) => list('login').filter((x) => x.env === k && usable(x));
  const auth = authFor(env);
  const runs = list('run')
    .filter((x) => ['autonomous', 'explore', 'generate'].includes(x.op))
    .reverse();
  const byTask = new Map();
  for (const x of runs) {
    if (!x.explore) continue;
    if (!byTask.has(x.explore)) byTask.set(x.explore, []);
    byTask.get(x.explore).push(x);
  }
  const history = type === 1;
  const latest = (x) => (history ? x : byTask.get(x.id)?.[0]);
  const identity = (x) =>
    [
      x.environment || find(list('env'), x.env)?.name || '环境已移除',
      x.loginName ||
        x.role ||
        (x.logins?.some(Boolean)
          ? x.logins
              .filter(Boolean)
              .map((id) => find(list('login'), id)?.name || '失效')
              .join('、')
          : x.login
            ? find(list('login'), x.login)?.name || '登录态已移除'
            : '访客'),
    ].join(' / ');
  const pool = history ? runs : tasks;
  const rows = pool.filter(
    (x) =>
      (!scope || scope === x.env) &&
      (!status || status === autoRunStatus(latest(x))) &&
      (!task || task === (history ? x.explore : x.id)) &&
      (!token || token === x.token) &&
      (!history ||
        ((!role || role === (x.login || 'guest')) &&
          autoVerdict(x, verdict))) &&
      [x.name, x.goal, x.text, x.note, x.summary, code(x), x.id, x.token]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  // The final result and the worker's active flag can straddle one service read.
  const pendingSync =
    token &&
    !d.active &&
    runs.some((x) => x.token === token && x.status === '执行中');
  useEffect(() => {
    if (!pendingSync) return;
    const timer = setTimeout(
      () => refresh().catch((e) => tell(e.message)),
      600,
    );
    return () => clearTimeout(timer);
  }, [pendingSync, token]);
  const lock = busy || !!d.active || !!pendingSync;
  const selected = tasks.filter((x) => chosen.includes(x.id));
  const sameEnv =
    selected.length > 0 && selected.every((x) => x.env === selected[0].env);
  const started = ({ token }) =>
    nav('探索测试', '', d.ws, { tab: 'history', token });
  const start = () => {
    if (!site) return tell('请先配置测试环境');
    if (!ids.length && goal.trim().length > 2500)
      return tell('请输入 2500 字以内的测试目标');
    if (
      ids.some(
        (id) =>
          !find(list('point'), id) ||
          !autoPointReady(find(list('point'), id), d),
      )
    )
      return tell('所选测试点已移除或需要复核，请重新选择');
    if (ids.length > 50) return tell('每次最多选择 50 个测试点');
    if (
      (options.logins.length ? options.logins : [login]).some(
        (id) => id && !find(auth, id),
      )
    )
      return tell('登录状态已失效，请重新选择');
    if (
      options.flow &&
      find(list('flow'), options.flow)?.rev !== options.flowRev
    )
      return tell('公共流程已变化，请在更多设置中重新确认');
    call(
      {
        op: 'autonomous',
        name:
          goal
            .trim()
            .split(/[。\n]/)[0]
            .slice(0, 90) || goal.trim().slice(0, 90),
        env,
        goal: ids.length ? goal.trim().slice(0, 2500) : goal.trim(),
        ids,
        login: options.logins.length ? '' : login,
        ...options,
      },
      started,
    );
  };
  const batch = (xs, logins) =>
    xs.length > 20
      ? tell('每次最多执行 20 个任务，请缩小选择范围')
      : call(
          { op: 'autonomous', exploreIds: xs.map((x) => x.id), logins },
          started,
        );
  const view = (run) =>
    run.op === 'autonomous'
      ? nav('探索测试', run.id, d.ws, { tab: 'history', report: 1 })
      : M(<Result run={run} />);
  const tab = (v) => {
    T(v);
    S('');
    Q('');
    N(0);
    F('');
    C([]);
    H('');
    V('');
    more(false);
    A('');
    K('');
  };
  const filter = (f) => (v) => {
    f(v);
    N(0);
  };
  const prompt = history
    ? '搜索目标、总结或记录编号'
    : '搜索任务名称、目标或编号';
  const selectedIds = selected.map((x) => x.id);
  return (
    <div className={'autonomous p2-tasks ' + (history ? 'p2-history' : '')}>
      <Header title="自主测试" />
      <AutoProgress token={d.active} />
      {type === 0 && (
        <section className="auto-input">
          <div className="line">
            <strong>测试目标</strong>
            <i />
            <B
              link
              onClick={() =>
                M(
                  <GoalPicker
                    chosen={ids}
                    apply={(picked) => {
                      P(picked);
                      G(
                        picked
                          .map((i) => find(list('point'), i)?.name)
                          .join('、'),
                      );
                    }}
                  />,
                )
              }
            >
              <FileCheck />
              从模块选测试点{ids.length ? ' (' + ids.length + ')' : ''}
            </B>
          </div>
          <textarea
            aria-label="测试目标"
            value={goal}
            onChange={(e) => {
              G(e.target.value);
              P([]);
            }}
            placeholder="描述要验证的功能和预期结果，例如搜索商品后只显示匹配的商品，清空关键词后恢复全部结果"
          />
          <div className="auto-env">
            <label>
              测试环境
              <Sel
                label="目标测试环境"
                value={env}
                empty={!site ? '请选择测试环境' : ''}
                options={list('env')}
                on={(v) => {
                  E(v);
                  L('');
                  O(initial);
                }}
              />
            </label>
            <label>
              登录状态
              <Sel
                label="目标登录状态"
                empty={
                  options.logins.length
                    ? '按角色验证（' + options.logins.length + '）'
                    : '不复用登录态'
                }
                options={auth}
                value={options.logins.length ? '' : login}
                on={(v) => {
                  L(v);
                  O({ ...options, logins: [] });
                }}
              />
            </label>
            <B
              onClick={() =>
                M(
                  <AutoOptions
                    options={options}
                    auth={auth}
                    env={env}
                    apply={(value) => {
                      O(value);
                      M(null);
                    }}
                  />,
                )
              }
            >
              <AutoWrench />
              更多设置
            </B>
            <B primary disabled={!goal.trim() || !site || lock} onClick={start}>
              <Play />
              开始测试
            </B>
          </div>
          <div className="line">
            <small>
              <AutoBrowser />
              标准测试 · Playwright · PC 网页 ·{' '}
              {options.record ? '开启录屏' : '关闭录屏'}
              {options.flow
                ? ' · ' +
                  (find(list('flow'), options.flow)?.name || '公共流程已移除')
                : ''}
            </small>
            <i />
            {site ? (
              <small>{ids.length ? '按测试点执行' : 'AI 自主规划'}</small>
            ) : (
              <B link onClick={() => nav('环境配置')}>
                配置测试环境
              </B>
            )}
          </div>
        </section>
      )}
      <Tabs
        v={type}
        names={['自主测试任务', '全部测试记录', '定时与任务组']}
        on={tab}
      />
      {type === 2 ? (
        <AutoGroups started={started} />
      ) : (
        <>
          <div className="bar p2-filter">
            <input
              type="search"
              aria-label={prompt}
              placeholder={prompt}
              value={q}
              onChange={(e) => filter(Q)(e.target.value)}
            />
            {!history && (
              <Sel
                empty="全部环境"
                options={list('env')}
                value={scope}
                on={filter(F)}
              />
            )}
            <Sel
              empty={history ? '全部执行状态' : '全部状态'}
              options={[...new Set(pool.map((x) => autoRunStatus(latest(x))))]}
              value={status}
              on={filter(S)}
            />
            {history ? (
              <>
                <Sel
                  empty="全部验证结果"
                  options={['全部通过', '有未通过', '有阻塞', '待验证']}
                  value={verdict}
                  on={filter(V)}
                />
                <B aria-expanded={extra} onClick={() => more(!extra)}>
                  {extra ? '收起筛选' : '更多筛选'}
                  {!extra && (scope || role) ? ' ·' : ''}
                </B>
              </>
            ) : (
              <B
                aria-label="刷新任务"
                title="刷新任务"
                onClick={() => refresh()}
              >
                <RefreshCw />
              </B>
            )}
          </div>
          {history && extra && (
            <div className="bar p2-filter">
              <Sel
                empty="全部环境"
                options={list('env')}
                value={scope}
                on={(v) => {
                  filter(F)(v);
                  H('');
                }}
              />
              <Sel
                empty="全部身份"
                options={[
                  { id: 'guest', name: '访客' },
                  ...list('login').filter((x) => !scope || x.env === scope),
                ]}
                value={role}
                on={filter(H)}
              />
              <B onClick={() => tab(1)}>重置</B>
              <B aria-label="刷新记录" onClick={() => refresh()}>
                <RefreshCw />
              </B>
            </div>
          )}
          {(task || token) && (
            <div className="p2-context">
              <span>
                {task
                  ? find(tasks, task)?.name || '所选任务'
                  : '本次执行 · ' + short(token)}
              </span>
              <B
                link
                onClick={() =>
                  nav('探索测试', '', d.ws, history ? { tab: 'history' } : {})
                }
              >
                {history ? '查看全部记录' : '查看全部任务'}
              </B>
            </div>
          )}
          <section className="casepanel auto-list">
            <div className="line">
              {history ? (
                <>
                  <h3>测试记录</h3>
                  <i />
                  <small>共 {rows.length} 次测试</small>
                </>
              ) : (
                <>
                  <small>共 {rows.length} 个任务</small>
                  <i />
                  {selected.length ? (
                    <>
                      <small>已选 {selected.length} 个任务</small>
                      <B link onClick={() => C([])}>
                        取消选择
                      </B>
                      <B link disabled={lock} onClick={() => batch(selected)}>
                        批量执行
                      </B>
                      <B
                        link
                        disabled={lock || !sameEnv}
                        title={sameEnv ? '' : '请选择同一环境的任务'}
                        onClick={() =>
                          M(
                            <AutoOptions
                              batch
                              options={initial}
                              auth={authFor(selected[0].env)}
                              env={selected[0].env}
                              apply={(v) => batch(selected, v.logins)}
                            />,
                          )
                        }
                      >
                        按角色验证
                      </B>
                      <B
                        link
                        disabled={!sameEnv}
                        title={sameEnv ? '' : '请选择同一环境的任务'}
                        onClick={() =>
                          M(<AutoGroupEdit initial={selectedIds} />)
                        }
                      >
                        新建任务组
                      </B>
                    </>
                  ) : (
                    <small>勾选多个任务，可批量执行或按角色验证</small>
                  )}
                </>
              )}
            </div>
            <Table
              heads={
                history
                  ? [
                      '测试记录',
                      '环境 / 身份',
                      '测试点结果',
                      '发现',
                      '状态',
                      '操作',
                    ]
                  : ['任务名称', '环境 / 身份', '测试记录', '最近执行', '操作']
              }
              empty={
                history && d.active && d.active === token
                  ? '正在创建测试记录…'
                  : '暂无数据'
              }
            >
              {rows.slice(n * size, (n + 1) * size).map((x) => {
                if (history)
                  return (
                    <AutoHistoryRow
                      key={x.id}
                      run={x}
                      identity={identity(x)}
                      view={() => view(x)}
                      started={started}
                    />
                  );
                const records = byTask.get(x.id) || [],
                  count = new Set(
                    records.map((a) =>
                      a.op === 'autonomous' ? a.id : a.token || a.id,
                    ),
                  ).size;
                const detail = () =>
                  nav('探索测试', '', d.ws, { tab: 'history', task: x.id });
                const title =
                  x.goal && x.goal !== x.name
                    ? x.goal
                    : x.text ||
                      (x.ids || [])
                        .map((id) => autoExpectation(find(list('point'), id)))
                        .filter(Boolean)
                        .join('、');
                return (
                  <tr key={x.id}>
                    <td>
                      <div className="p2-name">
                        <input
                          type="checkbox"
                          aria-label={'选择任务 ' + x.name}
                          checked={chosen.includes(x.id)}
                          onChange={() => C(toggle(chosen, x.id))}
                        />
                        <B
                          link
                          title={[x.name, title, code(x)].join('\n')}
                          onClick={() =>
                            records[0]?.op === 'autonomous'
                              ? view(records[0])
                              : x.ids?.length && !x.goal
                                ? nav('探索测试', x.id)
                                : nav('探索测试', '', d.ws, { task: x.id })
                          }
                        >
                          {x.name}
                        </B>
                        <small>{title}</small>
                      </div>
                    </td>
                    <td title={identity(x)}>{identity(x)}</td>
                    <td>
                      <B link onClick={detail}>
                        {count} 次
                      </B>
                    </td>
                    <td>
                      <AutoStatus run={records[0]} />
                    </td>
                    <td>
                      <B link disabled={lock} onClick={() => batch([x])}>
                        开始测试
                      </B>
                      <B
                        link
                        onClick={() =>
                          M(<AutoGroupEdit initial={[x.id]} schedule />)
                        }
                      >
                        定时测试
                      </B>
                    </td>
                  </tr>
                );
              })}
            </Table>
            <Pager rows={rows} n={n} set={N} size={size} resize={Z} />
          </section>
        </>
      )}
    </div>
  );
}
function Explore() {
  const [mod, setModule] = useState('');
  const { item, list, nav, page, M, call, refresh, d, edit } = use(),
    [q, Q] = useState(''),
    [tab, A] = useState(0),
    [filter, F] = useState('');
  const env = (x) => find(list('env'), x.env)?.name;
  if (item?.kind === 'run' && item.op === 'autonomous')
    return <AutonomousReport run={item} />;
  if (!item || item.kind !== 'exploration') return <Autonomous />;
  if (item.goal || !item.ids?.length) return <Autonomous />;
  const report = list('run').findLast(
    (x) => x.op === 'autonomous' && x.explore === item.id,
  );
  if (report) return <AutonomousReport run={report} />;
  const runs = list('run')
      .filter((x) => x.explore === item.id && item.ids.includes(x.script))
      .reverse(),
    latest = runs.filter(
      (x, i) => runs.findIndex((v) => x.script === v.script) === i,
    ),
    rows = item.ids.map((id) => find(list('point'), id)).filter(Boolean),
    pending = rows.filter(
      (x) => !latest.some((r) => r.script === x.id && r.status === '通过'),
    ),
    run = (pts) =>
      call(
        {
          op: 'autonomous',
          name: item.name,
          goal: item.text || item.name,
          ids: pts.map((x) => x.id),
          explore: item.id,
          env: item.env,
          login: item.login || '',
          logins: item.logins,
          flow: item.flow,
          flowRev: item.flowRev,
          record: !!item.record,
        },
        ({ token }) => nav(page, '', d.ws, { tab: 'history', token }),
      );
  return (
    <section className="casepanel exploration">
      <header>
        <div>
          <small>探索结果报告</small>
          <h2>{item.name}</h2>
          <small>
            {code(item)}　 所属环境{' '}
            <B link onClick={() => nav('环境配置', item.env)}>
              {env(item)}
            </B>{' '}
            · v{item.rev}
          </small>
        </div>
        <div className="line">
          <B onClick={() => nav(page)}>
            <ArrowLeft />
            返回任务记录
          </B>
          <B
            primary
            disabled={!pending.length || !!d.active}
            onClick={() => run(pending)}
          >
            继续未完成项
          </B>
          <B
            disabled={!!d.active || !rows.length}
            onClick={() => M(<VerificationRange rows={rows} run={run} />)}
          >
            选择复验范围
          </B>
          <B onClick={refresh}>刷新记录</B>
        </div>
      </header>
      <div className="taskMeta">
        <div>
          测试目的　
          <b>{item.text || item.goal || '验证所选测试点的业务预期'}</b>
        </div>
        <div>
          <small>执行环境</small>
          {env(item)}
        </div>
        <div>
          <small>登录身份</small>
          {find(list('login'), item.login)?.name || '未指定'}
        </div>
        <div>
          <small>开始时间</small>
          {date(latest.at(-1)?.date)}
        </div>
        <div>
          <small>执行用时</small>
          {duration(latest.reduce((a, b) => a + (b.ms || 0), 0))}
        </div>
      </div>
      <Tabs
        names={[
          '测试点结果',
          '发现与缺陷',
          '探索过程与截图',
          '探索数据汇总',
          '复用与历史对比',
          '探索总结',
        ]}
        on={A}
        v={tab}
      />
      <section>
        <header>
          <h3>
            {pending.length
              ? '还有 ' + pending.length + ' 项未通过验证'
              : '全部测试点验证通过'}
          </h3>
          <small>
            已通过 {rows.length - pending.length} / {rows.length} 项 · 通过率{' '}
            {Math.round(
              (100 * (rows.length - pending.length)) / (rows.length || 1),
            )}
            %
          </small>
        </header>
        <progress max={rows.length || 1} value={rows.length - pending.length} />
        <Stats
          group
          cards={[
            ['全部测试点', rows.length],
            ['验证通过', rows.length - pending.length],
            [
              '验证未通过',
              latest.filter((x) => runState(x.status) === '失败').length,
            ],
            [
              '受阻',
              latest.filter((x) => runState(x.status) === '受阻').length,
            ],
            [
              '待确认',
              rows.filter(
                (p) =>
                  p.state === '待澄清' &&
                  !latest.some((r) => r.script === p.id),
              ).length,
            ],
            [
              '未验证 / 验证中',
              rows.filter((p) => {
                const v = latest.find((r) => r.script === p.id);
                return v ? v.status === '执行中' : p.state !== '待澄清';
              }).length,
            ],
          ]}
        />
      </section>
      {tab === 5 ? (
        <section>
          <h3>探索总结</h3>
          <p>
            {rows.length - pending.length} 项验证通过，
            {latest.filter((r) => r.draft).length} 条探索路径已保存为草稿。
          </p>
          {pending.map((p) => (
            <p key={p.id}>
              {p.name}　
              {latest.find((x) => x.script === p.id)?.note || '待验证'}
            </p>
          ))}
          <B onClick={() => nav('自动化用例')}>查看自动化用例</B>
        </section>
      ) : (
        <section>
          <h3>
            测试点验证结果　
            <small>
              {rows.length} 个测试点 · {pending.length} 项未通过验证
            </small>
          </h3>
          <div className="bar">
            <Query v={q} on={Q} placeholder="搜索测试点、场景或结果" />
            <Sel
              value={filter}
              on={F}
              empty="全部结果"
              options={['通过', '失败', '受阻', '未执行']}
            />
            <Sel
              empty="全部模块"
              value={mod}
              on={setModule}
              options={[...new Set(rows.map((x) => x.module).filter(Boolean))]}
            />
          </div>
          <Table
            heads={[
              '测试点 / 场景',
              '预期与实际',
              '验证结果',
              '自动化用例',
              '操作',
            ]}
          >
            {rows
              .filter((p) => {
                const r = latest.find((x) => x.script === p.id);
                return (
                  !(tab === 1 && (!r || !isBad(r))) &&
                  (!filter || filter === runState(r?.status))
                );
              })
              .filter(
                (p) =>
                  (!mod || p.module === mod) &&
                  [
                    p.name,
                    p.scenario,
                    p.text,
                    latest.find((x) => x.script === p.id)?.note,
                  ]
                    .join(' ')
                    .includes(q),
              )
              .map((p) => {
                const a = runs.filter((x) => x.script === p.id),
                  r = runs.find((x) => x.script === p.id);
                return (
                  <tr key={p.id}>
                    <td>
                      {p.name}
                      <small>{p.module}</small>
                    </td>
                    <td>
                      {p.text}
                      <small>{r?.note}</small>
                      {tab === 2 && r?.video && (
                        <video controls src={mediaUrl(r.video)} />
                      )}
                    </td>
                    <td>
                      {tab === 4 ? (
                        a.map((v) => (
                          <p key={v.id}>
                            <B link onClick={() => M(<Result run={v} />)}>
                              {date(v.date)} {v.status}
                            </B>
                          </p>
                        ))
                      ) : tab === 3 ? (
                        a.length + ' 次执行'
                      ) : (
                        <Tag>{runState(r?.status)}</Tag>
                      )}
                    </td>
                    <td>
                      {r?.draft && (
                        <B link onClick={() => nav('自动化用例', r.draft)}>
                          查看草稿
                        </B>
                      )}
                    </td>
                    <td>
                      <B
                        link
                        disabled={!r}
                        onClick={() => M(<Result run={r} />)}
                      >
                        查看证据
                      </B>
                      {tab === 1 && (
                        <B
                          link
                          onClick={() =>
                            edit(
                              {
                                kind: 'knowledge',
                                category: '问题处理',
                                name: p.name,
                                text: r.note,
                              },
                              '问题记录',
                              [
                                ['name', '标题'],
                                ['text', '说明', 'area'],
                              ],
                            )
                          }
                        >
                          记录问题
                        </B>
                      )}
                    </td>
                  </tr>
                );
              })}
          </Table>
        </section>
      )}
    </section>
  );
}
function Coverage() {
  const { list, nav, M, d, refresh, tell } = use();
  const [q, Q] = useState(route().keyword || ''),
    [mod, choose] = useState(route().module || ''),
    [filter, S] = useState(
      () =>
        route().status ??
        (d.coverage?.some((x) => ['未覆盖', '待复核'].includes(x.state))
          ? '未覆盖'
          : ''),
    ),
    [tab, A] = useState(route().tab === 'module' ? 1 : 0),
    [order, sort] = useState('按缺口排序'),
    [n, N] = useState(0),
    [size, resize] = useState(5);
  const audit = new Map((d.coverage || []).map((x) => [x.id, x]));
  useChatScope({ module: mod, status: filter });
  const byId = new Map(d.rows.map((x) => [x.id, x]));
  const match = (s) => s.toLowerCase().includes(q.trim().toLowerCase());
  const full = list('point')
    .filter((p) => !p.review || p.review === '已采纳')
    .map((p) => {
      const row = audit.get(p.id);
      const cases = (row?.scripts || [])
        .map((id) => byId.get(id))
        .filter(Boolean);
      const state =
        row?.state || (d.stale?.includes(p.id) ? '待复核' : '未覆盖');
      return {
        p,
        cases,
        state,
        outcome: row?.outcome || state,
        module: p.module?.trim() || '未分组',
        covered: state === '待验证' || state === '通过',
        evidence: row?.evidence || [],
        skipped: row?.skipped || [],
      };
    });
  const grouped = new Map();
  for (const item of full) {
    if (!grouped.has(item.module)) grouped.set(item.module, []);
    grouped.get(item.module).push(item);
  }
  const modules = [...grouped].map(([name, items]) => {
    const covered = items.filter((x) => x.covered).length;
    return {
      name,
      items,
      covered,
      gap: items.length - covered,
      ratio: (items.length - covered) / items.length,
      passed: items.filter((x) => x.state === '通过').length,
    };
  });
  const covered = full.filter((x) => x.covered).length,
    missing = full.length - covered;
  const ratio = order === '按缺口比例排序';
  const top = modules
    .filter((x) => x.gap)
    .sort((a, b) =>
      ratio ? b.ratio - a.ratio || b.gap - a.gap : b.gap - a.gap,
    )
    .slice(0, 5);
  const rows = tab
    ? modules.filter((x) => match(x.name))
    : full.filter(
        (x) =>
          (!mod || mod === x.module) &&
          (!filter ||
            (filter === '未覆盖'
              ? !x.covered
              : filter === '已覆盖'
                ? x.covered
                : x.state === filter || x.outcome === filter)) &&
          match([x.p.name, x.p.id, code(x.p), x.module].join(' ')),
      );
  const review = () => nav('变更复核', '', d.ws);
  const record = (x) =>
    M(
      <Capture
        point={{ name: x.p.name, expect: autoExpectation(x.p), point: x.p.id }}
      />,
    );
  const examine = (x) =>
    M(
      <Dialog
        wide
        title={x.p.name}
        sub={x.module + ' / 覆盖详情'}
        close={() => M(null)}
      >
        <div className="p4-explain">
          <p>
            {code(x.p)} <Tag>{x.outcome}</Tag>
          </p>
          <p>{autoExpectation(x.p) || '尚未填写业务预期'}</p>
          {x.state === '待复核' ? (
            <p>
              来源或关联脚本已变化。按需求、测试点、脚本的顺序复核，再以当前版本回放。
              <B link onClick={review}>
                变更复核 <ArrowRight />
              </B>
            </p>
          ) : !x.covered ? (
            <p>
              {x.skipped.length
                ? '尚无符合条件的正式用例。'
                : '尚未关联正式用例。'}{' '}
              {autoPointReady(x.p, d) && (
                <B link onClick={() => record(x)}>
                  录制用例
                </B>
              )}
            </p>
          ) : (
            <p>
              本测试点
              {x.outcome === '通过'
                ? '的全部脚本和数据组均已通过。'
                : '尚未全部通过，请核对各组最近的回放结果。'}
            </p>
          )}
          {!!x.cases.length && (
            <>
              <h3>可回放脚本</h3>
              <Table heads={['用例 / 版本', '数据组', '最近结果', '操作']}>
                {x.cases.flatMap((s) => {
                  const allRows = x.evidence.filter((e) => e.script === s.id);
                  return (
                    allRows.length ? allRows : [{ status: '未执行' }]
                  ).map((e, i) => (
                    <tr key={s.id + '-' + i}>
                      <td>
                        <B link onClick={() => nav('自动化用例', s.id)}>
                          {s.name} v{s.rev}
                        </B>
                      </td>
                      <td>{e.dataset || '默认'}</td>
                      <td>
                        <Tag>{x.state === '待复核' ? '待复核' : e.status}</Tag>
                      </td>
                      <td>
                        {e.run && byId.has(e.run) && (
                          <B
                            link
                            onClick={() =>
                              nav('自动化用例', e.run, d.ws, { tab: 'replay' })
                            }
                          >
                            查看报告
                          </B>
                        )}
                        {x.state !== '待复核' && (
                          <B
                            link
                            disabled={!!d.active}
                            onClick={() =>
                              M(
                                <Replay
                                  rows={[s]}
                                  datasetIndex={
                                    s.datasets?.length ? i : undefined
                                  }
                                />,
                              )
                            }
                          >
                            执行
                          </B>
                        )}
                      </td>
                    </tr>
                  ));
                })}
              </Table>
            </>
          )}
          {!!x.skipped.length && (
            <>
              <h3>未计入覆盖的用例</h3>
              {x.skipped.map((e) => (
                <p key={e.script}>
                  <B link onClick={() => nav('自动化用例', e.script)}>
                    {byId.get(e.script)?.name || '查看脚本'}
                  </B>{' '}
                  {e.reason}
                </p>
              ))}
            </>
          )}
          <B link onClick={() => nav('测试点', x.p.module || 'overview', d.ws)}>
            查看模块测试点 <ArrowRight />
          </B>
        </div>
      </Dialog>,
    );
  const pick = (module = '', filter = '', tab = 0) => {
    Q('');
    choose(module);
    S(filter);
    A(tab);
    N(0);
  };
  const details = useRef(null);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  useEffect(() => {
    if (n >= pages) N(pages - 1);
  }, [n, pages]);
  const show = () => {
    pick('', '未覆盖');
    details.current?.scrollIntoView({ behavior: 'smooth' });
  };
  const change = (fn) => (v) => {
    N(0);
    fn(v);
  };
  return (
    <div className="wo wo-coverage">
      <header className="heading">
        <h1>覆盖率分析</h1>
        <B
          link
          onClick={() =>
            M(
              <Dialog title="统计口径" close={() => M(null)}>
                <p>
                  已采纳的测试点中，关联了正式脚本且业务预期有执行断言的计为已覆盖。关联多个测试点时逐项核对断言。草稿、清理步骤和自主测试记录不计入脚本覆盖。待复核计入缺口。
                </p>
                <p>
                  模块覆盖率按至少有一个已覆盖测试点的模块统计。仅统计有已采纳测试点的模块。
                  <br />
                  通过要求当前脚本、来源、环境及公共流程版本匹配，各组数据最近一次脚本回放或
                  CI 回传均通过。点击测试点名称查看缺口和执行证据。
                </p>
              </Dialog>,
            )
          }
        >
          <Info />
          统计口径
        </B>
        <i />
        <B
          onClick={() =>
            refresh()
              .then(() => tell('数据已刷新'))
              .catch((e) => tell(e.message))
          }
        >
          <RefreshCw />
          刷新数据
        </B>
        <B onClick={show}>
          查看未覆盖项 <ArrowRight />
        </B>
      </header>
      <div className="wo-split">
        <section>
          <h3>项目覆盖概览</h3>
          <div className="wo-rings">
            {[
              ['测试点覆盖率', covered, full.length, '#094acb'],
              [
                '模块覆盖率',
                modules.filter((x) => x.covered).length,
                modules.length,
                '#09a79e',
              ],
            ].map(([s, c, t, color]) => (
              <B
                key={s}
                onClick={() =>
                  pick(
                    '',
                    s === '测试点覆盖率' ? '已覆盖' : '',
                    s === '测试点覆盖率' ? 0 : 1,
                  )
                }
              >
                <div>
                  <svg viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="45" stroke="#ebeff5" />
                    {c > 0 && (
                      <circle
                        cx="50"
                        cy="50"
                        r="45"
                        stroke={color}
                        pathLength="100"
                        strokeDasharray={(100 * c) / t + ' 100'}
                        strokeLinecap="round"
                      />
                    )}
                  </svg>
                  <strong>{woPercent(c, t)}</strong>
                  {s}
                </div>
                <span>
                  已覆盖 <b>{c}</b> / {t}
                </span>
              </B>
            ))}
          </div>
          <div className="wo-line wo-gap">
            未覆盖测试点 <b>{missing}</b>
            <i />
            <B link onClick={show}>
              查看明细 <ArrowRight />
            </B>
          </div>
        </section>
        <section>
          <div className="wo-line">
            <h3>未覆盖测试点分布</h3> TOP 5<i />
            <Sel
              label="排序方式"
              value={order}
              on={sort}
              options={['按缺口排序', '按缺口比例排序']}
            />
          </div>
          <div className={ratio ? 'wo-rank by-percent' : 'wo-rank'}>
            {top.map((x) => (
              <B
                key={x.name}
                title={x.name}
                aria-pressed={x.name === mod}
                onClick={() => pick(x.name === mod ? '' : x.name, '未覆盖')}
              >
                <span className="wo-trim">{x.name}</span>
                <i>
                  <span
                    style={{
                      width:
                        (ratio ? 100 * x.ratio : (100 * x.gap) / top[0].gap) +
                        '%',
                    }}
                  />
                </i>
                <b>{ratio ? woPercent(x.gap, x.items.length) : x.gap}</b>
              </B>
            ))}
            {!top.length && (
              <small>
                {full.length ? '当前没有未覆盖测试点' : '暂无测试点'}
              </small>
            )}
          </div>
          <small>点击条形图筛选下方明细，再次点击取消筛选</small>
        </section>
      </div>
      <section
        className="wo-records"
        data-mode={tab ? 'modules' : 'points'}
        ref={details}
      >
        <header>
          <div className="wo-tabs">
            {['测试点明细', '功能模块'].map((name, i) => (
              <B
                key={name}
                aria-selected={tab === i}
                onClick={() => pick('', '', i)}
              >
                {name}
              </B>
            ))}
          </div>
          共 {rows.length} 条
        </header>
        <div className="wo-tools">
          <Query
            v={q}
            on={change(Q)}
            placeholder={tab ? '搜索功能模块' : '搜索测试点名称或编号'}
          />
          {!tab && (
            <>
              <Sel
                value={mod}
                on={change(choose)}
                options={modules.map((x) => x.name)}
                empty="全部模块"
              />
              <Sel
                value={filter}
                on={change(S)}
                options={[
                  '未覆盖',
                  '已覆盖',
                  '待复核',
                  '待验证',
                  '未执行',
                  '部分执行',
                  '执行中',
                  '通过',
                  '失败',
                  '受阻',
                ]}
                empty="全部状态"
              />
            </>
          )}
          <i />
          <B link onClick={() => pick('', '', tab)}>
            重置筛选
          </B>
        </div>
        <Table
          heads={
            tab
              ? [
                  '功能模块',
                  '测试点',
                  '已覆盖',
                  '未覆盖',
                  '覆盖率',
                  '已通过',
                  '操作',
                ]
              : ['测试点名称', '所属模块', '覆盖状态', '可回放脚本', '操作']
          }
        >
          {rows.slice(n * size, (n + 1) * size).map((x) =>
            tab ? (
              <tr key={x.name}>
                <td>{x.name}</td>
                <td>{x.items.length}</td>
                <td>
                  <B link onClick={() => pick(x.name, '已覆盖')}>
                    {x.covered}
                  </B>
                </td>
                <td>
                  <B link onClick={() => pick(x.name, '未覆盖')}>
                    {x.gap}
                  </B>
                </td>
                <td>{woPercent(x.covered, x.items.length)}</td>
                <td>
                  <B link onClick={() => pick(x.name, '通过')}>
                    {x.passed}
                  </B>
                </td>
                <td>
                  <B link onClick={() => pick(x.name)}>
                    查看明细
                  </B>
                </td>
              </tr>
            ) : (
              <tr key={x.p.id}>
                <td>
                  <button
                    type="button"
                    className="p4-name"
                    title={code(x.p) + ' 查看覆盖详情'}
                    onClick={() => examine(x)}
                  >
                    {x.p.name}
                  </button>
                </td>
                <td>{x.module}</td>
                <td>
                  <Tag>{x.outcome}</Tag>
                  {x.covered && x.outcome !== '通过' && (
                    <small className="p4-covered">已覆盖</small>
                  )}
                </td>
                <td>
                  {x.cases.length ? (
                    <B link onClick={() => examine(x)}>
                      {x.cases.length} 条
                    </B>
                  ) : (
                    0
                  )}
                </td>
                <td>
                  {x.state === '待复核' ? (
                    <B link onClick={review}>
                      变更复核
                    </B>
                  ) : (
                    <B
                      link
                      onClick={() => record(x)}
                      disabled={!autoPointReady(x.p, d)}
                      title={
                        autoPointReady(x.p, d)
                          ? '使用当前预期录制'
                          : '请先复核测试点并填写业务预期'
                      }
                    >
                      录制用例
                    </B>
                  )}
                  <B
                    link
                    disabled={!autoPointReady(x.p, d)}
                    title={
                      autoPointReady(x.p, d)
                        ? '按此测试点发起自主测试'
                        : '请先复核测试点并填写业务预期'
                    }
                    onClick={() => nav('探索测试', '', d.ws, { point: x.p.id })}
                  >
                    自主测试
                  </B>
                </td>
              </tr>
            ),
          )}
        </Table>
        <footer>
          <span>
            共 {rows.length} 条 <i className="p4-sep" aria-hidden="true" /> 第{' '}
            {n + 1} / {Math.max(1, Math.ceil(rows.length / size))} 页
          </span>
          <i />
          每页
          <Sel
            label="每页条数"
            value={String(size)}
            on={change((s) => resize(+s))}
            options={['5', '10', '20', '50']}
          />{' '}
          条
          <B disabled={!n} onClick={() => N(n - 1)}>
            上一页
          </B>
          {Array.from(
            { length: Math.min(5, Math.ceil(rows.length / size)) },
            (_, j) =>
              Math.max(0, Math.min(n - 2, Math.ceil(rows.length / size) - 5)) +
              j,
          ).map((i) => (
            <B key={i} primary={i === n} onClick={() => N(i)}>
              {i + 1}
            </B>
          ))}
          <B disabled={(n + 1) * size >= rows.length} onClick={() => N(n + 1)}>
            下一页
          </B>
          <form
            key={n}
            onSubmit={(e) => {
              e.preventDefault();
              N(+e.currentTarget.elements.page.value - 1);
            }}
          >
            <input
              aria-label="跳转页码"
              type="number"
              name="page"
              required
              min={1}
              max={pages}
              defaultValue={n + 1}
            />
            <button type="submit">跳转</button>
          </form>
        </footer>
      </section>
    </div>
  );
}
const { P4CI, P4Stability, P4Compare, P4Note, P4Network } = createInsights({
  use, B, Sel, Dialog, Query, api, date, runState, saveFile,
});
const { AutoRetry, AutonomousReport } = createReportViews({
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
});
createRoot(document.getElementById('root')).render(<App />);
