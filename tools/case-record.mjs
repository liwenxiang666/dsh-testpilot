// Only installed in the disposable browser for a local prototype. Remote
// sessions use flow-record.mjs, which accepts safe visible labels only.
export async function installCaseRecorder(ctx, steps, finish) {
  let closed = false;
  await ctx.exposeBinding('__qaRecord', ({ frame, page }, entry) => {
    if (closed || frame !== page.mainFrame()) return steps.length;
    if (entry === 'finish') {
      closed = true;
      finish();
      return steps.length;
    }
    if (entry === 'undo') {
      steps.pop();
      return steps.length;
    }
    if (
      steps.length < 150 &&
      entry &&
      ['fill', 'select', 'click', 'text', 'visible', 'value', 'press'].includes(
        entry.action,
      ) &&
      typeof entry.target === 'string' &&
      entry.target &&
      entry.target.length < 1500 &&
      typeof entry.value === 'string' &&
      entry.value.length <= 2000 &&
      typeof entry.label === 'string'
    ) {
      steps.push({
        action: entry.action,
        target: entry.target,
        label: entry.label.slice(0, 90),
        value: entry.value,
        strategy: 'CSS',
      });
    }
    return steps.length;
  });
  await ctx.addInitScript(() => {
    if (window !== window.top) return;
    addEventListener('DOMContentLoaded', () => {
      const host = document.createElement('div');
      host.style.cssText =
        'position:fixed;right:16px;top:14px;z-index:2147483647';
      const view = host.attachShadow({ mode: 'open' });
      view.innerHTML = `<style>
        div{font:13px system-ui;display:flex;gap:7px;align-items:center;padding:8px 12px;background:#fff;box-shadow:0 3px 18px #212b4c22;border:1px solid #d9dfeb;border-radius:8px;color:#233454}
        button,select{font:inherit;padding:6px 9px;background:white;border:1px solid #c8d3ee;color:#154bc0;border-radius:4px;cursor:pointer}
        button:last-child{color:white;background:#1246c8}</style>
        <div><strong>录制中</strong><span>0 步</span><select aria-label="录制方式"><option value="">记录操作</option><option value="visible">检查可见</option><option value="text">检查文字</option><option value="value">检查输入值</option></select><button>撤销</button><button>完成录制</button></div>`;
      document.body.appendChild(host);
      const mode = view.querySelector('select'),
        hint = view.querySelector('span');
      const [undo, save] = view.querySelectorAll('button');
      let pending = Promise.resolve();
      function push(data) {
        pending = pending
          .then(() => window.__qaRecord(data))
          .then((n) => {
            hint.textContent = n < 150 ? n + ' 步' : '已达 150 步上限';
          });
      }
      undo.onclick = () => push('undo');
      save.onclick = () => {
        save.disabled = true;
        push('finish');
      };
      function target(t) {
        const parts = [];
        for (let n = t; n && n !== document.body; n = n.parentElement) {
          if (
            n.id &&
            document.querySelectorAll('#' + CSS.escape(n.id)).length === 1
          ) {
            parts.unshift('#' + CSS.escape(n.id));
            break;
          }
          if (!n.parentElement) return '';
          parts.unshift(
            n.localName +
              ':nth-child(' +
              ([...n.parentElement.children].indexOf(n) + 1) +
              ')',
          );
        }
        return parts.join(' > ');
      }
      const hidden = (t) =>
        t.closest(
          'form:has(input[type=password]),[type=password],[type=file],[autocomplete=current-password],[autocomplete=new-password],[autocomplete=one-time-code]',
        ) ||
        /密码|口令|验证码|token|password|captcha|secret/i.test(
          [t.id, t.name, t.placeholder, t.getAttribute('aria-label')].join(' '),
        );
      function handle(e) {
        let t = e.target;
        if (!e.isTrusted || t === host || !(t instanceof Element)) return;
        const check = mode.value;
        if (check && e.type === 'click') {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        if (hidden(t)) {
          hint.textContent = '已跳过敏感项';
          return;
        }
        if (!check && e.type === 'click')
          t = t.closest('button,a,label,[role=button],[role=tab]') || t;
        if (
          e.type === 'click' &&
          !check &&
          t.matches(
            'textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit])',
          )
        )
          return;
        if (
          e.type === 'change' &&
          (!t.matches('input,textarea,select') ||
            t.matches('[type=checkbox],[type=radio]'))
        )
          return;
        if (e.type === 'keydown' && (e.key !== 'Enter' || !t.matches('input')))
          return;
        const action =
          (e.type === 'click' && check) ||
          (e.type === 'click'
            ? 'click'
            : e.type === 'keydown'
              ? 'press'
              : t.matches('select')
                ? 'select'
                : 'fill');
        const value =
          action === 'text'
            ? t.innerText?.trim()
            : action === 'press'
              ? 'Enter'
              : ['click', 'visible'].includes(action)
                ? ''
                : t.value;
        if (
          value == null ||
          value.length > 2000 ||
          (action === 'text' && !value)
        ) {
          hint.textContent = '请选择对应控件';
          return;
        }
        const loc = target(t);
        if (!loc) return;
        push({
          action,
          target: loc,
          value,
          label:
            {
              click: '点击',
              select: '选择',
              fill: '输入',
              press: '按回车',
              visible: '检查可见',
              value: '检查输入值',
              text: '检查文字',
            }[action] +
            ' ' +
            (t.innerText?.trim() || t.placeholder || t.localName).slice(0, 50),
        });
        if (e.type === 'click') mode.value = '';
      }
      for (const event of ['click', 'change', 'keydown'])
        addEventListener(event, handle, true);
    });
  });
}
