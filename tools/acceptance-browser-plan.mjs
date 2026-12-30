import assert from 'node:assert/strict'
import { setTimeout as delay } from "node:timers/promises"

async function expectPoll(observe, matches) {
  const deadline = Date.now() + 1800
  let actual = await observe()
  while (!matches(actual) && Date.now() < deadline) {
    await delay(120)
    actual = await observe()
  }
  return actual
}

export async function runPlan(page, steps, capture, report) {
  const entry = new URL(page.url())
  for (const step of steps) {
    const { action, target, value, attribute, label } = step
    const locator = target ? page.locator('css=' + target) : null
    report(label, '执行中')
    if (action === 'reload') {
      await page.reload({ waitUntil: 'load', timeout: 8000 })
    } else if (action === 'click') {
      await locator.click()
    } else if (action === 'fill') {
      await locator.fill(value)
    } else if (action === 'press') {
      await locator.press(value)
    } else if (action === 'select') {
      await locator.selectOption(value)
    } else {
      const result = await check(locator, action, value, attribute)
      report(label, '通过', result)
      await capture(label)
      continue
    }
    const current = new URL(page.url())
    if (entry.protocol === 'file:' ? current.href !== entry.href : current.origin !== entry.origin)
      throw new Error('操作离开了当前测试环境')
    report(label, '已执行')
  }
  return '已执行 ' + steps.length + ' 步，全部页面断言通过。'
}

async function check(locator, action, value, attribute) {
  if (['text', 'contains'].includes(action)) {
    await locator.waitFor({ state: 'visible' })
  } else if (!['count', 'hidden', 'visible'].includes(action)) {
    await locator.waitFor({ state: 'attached' })
  }
  const matchers = {
    text: [async () => (await locator.innerText()).trim(), value],
    contains: [async () => (await locator.innerText()).trim(), value],
    value: [() => locator.inputValue(), value],
    attribute: [() => locator.getAttribute(attribute), value],
    visible: [() => locator.isVisible(), true],
    hidden: [() => locator.isVisible(), false],
    disabled: [() => locator.isDisabled(), true],
    enabled: [() => locator.isEnabled(), true],
    count: [() => locator.count(), Number(value)],
  }
  const [observe, expected] = matchers[action]
  const matches = actual => action === 'contains' ? actual.includes(expected) : Object.is(actual, expected)
  const actual = await expectPoll(observe, matches)
  assert.ok(matches(actual), '预期 ' + JSON.stringify(expected) + '，实际 ' + JSON.stringify(actual))
  return '实际 ' + JSON.stringify(actual)
}

export async function describePage(page) {
  return page.evaluate(() => {
    const nodes = document.querySelectorAll('[id], [role], button, input, select, label, caption, th, [data-testid], [data-field], [data-rate], output, td [class$="-value"]')
    const seen = new Set()
    const controls = []
    for (const node of nodes) {
      if (node.closest('script, style, svg')) continue
      const tag = node.tagName.toLowerCase()
      const attributes = Object.fromEntries(Array.from(node.attributes).filter(attr =>
        /^(id|role|name|type|placeholder|aria-(label|selected|controls)|data-(rate|rule|field|testid)|class|hidden|disabled)$/.test(attr.name)
      ).map(attr => [attr.name, attr.value.slice(0, 160)]))
      const row = node.closest('tr[data-rule], tr[data-testid]')
      const key = row && tag !== 'tr' ? [tag, attributes.class, attributes['data-field'] || attributes['data-rate'], row.dataset.rule || row.dataset.testid].join('|') : ''
      if (key && seen.has(key)) continue
      if (key) seen.add(key)
      const text = (node.innerText || (!node.children.length && node.textContent) || '').trim().replace(/\s+/g, ' ')
      const options = tag === 'select' ? Array.from(node.options).slice(0, 18).map(option =>
        [option.value, option.textContent.trim()]) : undefined
      controls.push({ tag, ...attributes, text: text.slice(0, 100),
        visible: !!node.getClientRects().length, options, rowRule: row?.dataset.rule,
        parent: node.parentElement.closest('[id]')?.id,
        value: node.matches('input:not([type=password]),select') ? node.value : undefined })
    }
    return { title: document.title, controls: controls.slice(0, 480) }
  })
}
