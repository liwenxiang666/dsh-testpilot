// Shared by workbench playback and exported scripts. No model or browser code injection.
import { randomUUID } from 'node:crypto';
import { evaluate } from './vendor/dsh-test-plugin/assertions.js';

// Apply the same percentage boundary in AI runs, saved cases and exported CI runs.
// Keep the original evidence and the vendor's error and equality semantics.
export function checkPercentage(result, actual, expected, operator) {
  if (
    operator !== 'contains' ||
    result.status !== 'PASS' ||
    !/^[+-]?\d+(?:\.\d+)?[%％]$/.test(expected)
  ) return result;
  const tokens = String(actual).match(/[+-]?\d+(?:\.\d+)?[%％]/g) || [];
  return tokens.includes(expected)
    ? result
    : { ...result, status: 'FAIL', reason: '未找到完整的预期百分比' };
}

function verdict(phase, actual, expected, operator, evidence) {
  const case_run_id = randomUUID(),
    step_id = randomUUID();
  const result = evaluate(
    {
      step_id,
      assertion: {
        observation_ref: step_id + '.read',
        operator,
        literal: expected,
      },
    },
    {
      case_run_id,
      applied_revisions: [1],
      steps: [
        {
          step_id,
          phase,
          observations: [
            {
              output_name: 'read',
              observation_id: step_id,
              binding: { case_run_id, phase, step_id },
              value: actual,
              evidence_refs: evidence ? [evidence] : [],
            },
          ],
        },
      ],
    },
  );
  return checkPercentage(result, actual, expected, operator);
}

export function substitute(v, vars = {}) {
  return String(v ?? '').replace(/\$\{([^}]+)\}/g, (_, key) => {
    const k = key.replace(/^input\./, '');
    if (!Object.hasOwn(vars, k)) throw Error('缺少变量 ' + k);
    return String(vars[k]);
  });
}
function locate(page, step, t, vars) {
  const options = { exact: true };
  switch (step.strategy || 'CSS') {
    case 'CSS':
      return page.locator(t);
    case '文本':
      return page.getByText(t, options);
    case '测试 ID':
      return page.getByTestId(t);
    case '标签':
      return page.getByLabel(t, options);
    case '占位符':
      return page.getByPlaceholder(t, options);
    case '标题':
      return page.getByTitle(t, options);
    case '角色':
      return page.getByRole(step.role, { ...options, name: t });
    case '角色与名称':
      return page.getByRole(t, {
        ...options,
        name: substitute(step.elementName, vars),
      });
    case 'XPath':
      return page.locator(t.startsWith('xpath=') ? t : 'xpath=' + t);
    default:
      throw Error('不支持的定位方式');
  }
}
function safe(value) {
  const text = String(value)
    .replace(
      /[\w.+-]+@[\w.-]+|(?:bearer\s+)?[\w-]{28,}|(?:\d[ \-]?){7,}\d|(?:密钥|密码|token|验证码|口令)\s*[:=：]?\s*\S+/gi,
      '***',
    )
    .slice(0, 160);
  return text.includes('***')
    ? text + '（' + String(value).length + ' 字符）'
    : text;
}
const sensitive =
  'input[type="file"],input[type="password"],input[autocomplete*="password"],[autocomplete="one-time-code"],[name*="token" i],[name*="secret" i],[placeholder*="验证码"],[placeholder*="密码"]';

async function assertReadOnly(l, a, count) {
  if (a === 'count' || (a === 'hidden' && !count)) return;
  if (count !== 1) throw Error('测试站目标不唯一或尚未出现，请重新定位');
  const label = await l.evaluate((e, mask) => {
    if (e.closest(mask) || e.querySelector(mask)) return null;
    return [
      e.innerText?.trim().slice(0, 160),
      e.placeholder,
      e.title,
      e.getAttribute('aria-label'),
      e.name,
    ]
      .filter(Boolean)
      .join(' ');
  }, sensitive);
  if (label === null || ['press', 'value'].includes(a))
    throw Error('只读回放已阻止敏感控件或快捷键操作');
  if (
    ['click', 'fill', 'select'].includes(a) &&
    (/保存|确认|提交|新增|编辑|修改|删除|同步|覆盖|提现|充值|导出|发送|退款|登录|退出|清理|启用|停用|发布|审核|授权/.test(
      label,
    ) ||
      !/查询|搜索|关键字|关键[词字]|筛选|列表|商品|查看|明细|详情|切换|关闭|取消|返回|展开|收起|下一页|上一页|财务/.test(
        label,
      ))
  )
    throw Error('测试站未确认该操作为只读，已停止');
  if (a === 'attribute' && !label) throw Error('无法确认属性所属控件');
}
export async function perform(page, s, vars, row, local = true) {
  const timeout = Math.max(200, Math.min(30000, Number(s.timeout) || 4500));
  page.setDefaultTimeout(timeout);
  const a = s.action,
    t = substitute(s.target, vars),
    v = substitute(s.value, vars);
  row.strategy = s.strategy || 'CSS';
  row.target = local ? s.target : '';
  if (a === 'reload') return page.reload({ waitUntil: 'domcontentloaded' });
  if (!t.trim()) throw Error('定位目标为空');
  const list = locate(page, s, t, vars),
    l = list.first();
  if (!local) await assertReadOnly(l, a, await list.count());
  if (a === 'click') return l.click();
  if (a === 'press') return l.press(v);
  if (a === 'fill') return l.fill(v);
  if (a === 'select') return l.selectOption(v);
  const read = {
    text: () => l.innerText(),
    contains: () => l.innerText(),
    count: () => list.count(),
    value: () => l.inputValue(),
    attribute: () => l.getAttribute(s.attribute),
    visible: () => l.isVisible(),
    hidden: () => l.isHidden(),
    enabled: () => l.isEnabled(),
    disabled: () => l.isDisabled(),
  };
  if (!Object.hasOwn(read, a)) throw Error('不支持的动作');
  if (a === 'count' && !/^\d+$/.test(v)) throw Error('数量预期应为非负整数');
  if (a === 'contains' && !v.trim()) throw Error('包含断言需要明确的预期文本');
  const bool = ['visible', 'hidden', 'enabled', 'disabled'].includes(a);
  const expected = bool ? true : a === 'count' ? Number(v) : v;
  const end = Date.now() + timeout;
  row.engine = 'dsh-test-plugin 0.17.0';
  row.expectIds = s.expectIds || (s.expectationId ? [s.expectationId] : []);
  row.expected = local ? safe(expected) : bool ? String(expected) : '';
  for (;;) {
    let actual = await read[a]();
    if (typeof actual === 'string') actual = actual.trim();
    const result = verdict(
      row.phase || 'test',
      actual,
      expected,
      a === 'contains' ? 'contains' : 'eq',
      row.before,
    );
    row.actual = local ? safe(actual) : bool ? String(actual) : undefined;
    if (result.status === 'PASS') return;
    if (result.status !== 'FAIL') throw Error(result.reason);
    if (Date.now() >= end) {
      row.mismatch = true;
      throw Error(
        local ? '断言不符，实际为 ' + row.actual : '断言不符，请核对后台预期',
      );
    }
    await page.waitForTimeout(110);
  }
}
export async function replay(steps, cleanup, flowCount, execute) {
  let failure;
  try {
    for (const [index, step] of steps.entries())
      await execute(step, index < flowCount ? 'flow' : 'test');
  } catch (error) {
    failure = error;
  }
  for (const step of cleanup || []) {
    try {
      await execute(
        { ...step, label: '清理 · ' + (step.label || step.action) },
        'cleanup',
      );
    } catch (error) {
      failure ??= error;
    }
  }
  if (failure) throw failure;
}

export function screenshotMasks(page, local) {
  const mask = [
    'input',
    'textarea',
    '[contenteditable=true]',
    'iframe',
    'video',
    'canvas',
    'img',
  ];
  if (!local)
    mask.push(
      'td',
      '[role=cell]',
      '[role=gridcell]',
      '.avue-header',
      '.el-table__body',
      '.el-dropdown-menu',
      '.user-info',
      '.avatar',
      '[class*=user-name]',
      '[class*=user-info]',
      '[class*=address-info]',
      '.el-message',
      'select',
    );
  return [
    page.locator(mask.join(',')),
    page.getByText(
      /[\w.+-]+@[\w.-]+|(?:\d[ \-]?){7,}\d|验证码|密码|密钥|token|身份证|手机号|联系人|收件人/i,
    ),
  ];
}

export async function maskedShot(page, path, local) {
  if (!local && (await page.locator('input[type=password]:visible').count()))
    return false;
  await page.screenshot({
    path,
    quality: 72,
    animations: 'disabled',
    timeout: 6500,
    maskColor: '#d1d7e1',
    mask: screenshotMasks(page, local),
  });
  return true;
}
