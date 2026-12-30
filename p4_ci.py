"""Portable Playwright projects and local, evidence-checked CI results.

Only import artifacts produced by trusted runners. The manifest and file digests
detect mismatches, not who ran an external job. Never execute uploaded content.
"""
import base64
import hashlib
import io
import json
import os
import re
import shutil
import sqlite3
import subprocess
import uuid
import zipfile
from contextlib import closing
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from urllib.parse import urlsplit

import p3_runner as runner
from p3_runner import require

OPS = {"ciExport", "ciImport"}
MAX_ARCHIVE = 20_000_000
MAX_STEPS = 300
MAX_PLAN = 2_000_000
FORMAT = "dsh-ci-1"
FIELDS = ("label", "action", "strategy", "target", "elementName", "value", "attribute",
          "expectIds", "expectationId", "role", "timeout")
SECRET = re.compile(r"(?:密码|口令|密钥|验证码|password|authorization|cookie|secret|token)"
                    r"|(?:bearer\s+|sk-)[\w.-]{8,}|https?://[^/\s]+:[^/\s]+@"
                    r"|[\w.+-]+@[\w.-]+\.[a-z]+|(?<!\d)1[3-9]\d{9}(?!\d)", re.I)

PACK = """from pathlib import Path
import sys
import zipfile
base = Path(sys.argv[1])
archive = Path(sys.argv[2])
with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as out:
    for f in sorted(base.iterdir()):
        out.write(f, f.name)
if archive.stat().st_size > 20_000_000:
    archive.unlink()
    sys.exit('CI 证据包超过 20 MB，请减少数据组或拆分套件')
"""
GUIDE = """# DSH 本地原型持续回归

本工程只含锁定后的用例步骤、实际引用的参数与本地浏览器运行器。
仅在可信执行机使用脱敏测试数据，请勿公开仓库、输入文件或结果包。

1. 在工程目录安装 Node.js 20+、Python 3、Chrome。在执行机运行 npm ci --ignore-scripts。
   如未安装 Chrome，可运行 npx playwright-core install chromium。
   自定义浏览器路径用 CHROME_PATH，Python 解释器路径用 PYTHON。
2. 把导出时相同版本的本地 HTML 放在 fixture/index.html，样式等放在该目录的 assets 下。
   原型、登录状态、工作区资料库和密钥不随包分发。入口不一致时请重新导出。
3. 在本目录执行 node run.mjs fixture/index.html，浏览器后台运行，不调用 AI。
   全部通过返回 0，有失败或受阻时返回非零。运行中断或证据不全时不生成结果。
4. 在原工作区的测试报告页导入 dsh-results.zip。每次运行有独立编号，重复提交不新增记录。
   结果包包括页面截图，上传前务必确认数据已脱敏。超过 20 MB 请分批执行。
   回传按原工作区、原用例与套件修订关联，校验不能代替对运行方的信任。

.gitlab-ci.yml.example 是手动任务示例。请评估运行机与制品归档权限后再启用。
默认只在本地生成文件，不会发送至外部服务。首次安装依赖可能需要联网。
"""
YAML = """# 仅在可信的专用测试执行机上启用。需预装 Node 20、Python 3 和 Chrome。
dsh_web_test:
  stage: test
  when: manual
  script:
    - npm ci --ignore-scripts
    - node run.mjs fixture/index.html
  # 如需由内部 CI 平台归档脱敏截图，请先确认访问权限再启用以下配置。
  # artifacts:
  #   when: always
  #   expire_in: 1 day
  #   paths:
  #     - dsh-results.zip
"""


def encode(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode()


def sha(content):
    return hashlib.sha256(content).hexdigest()


def tables(db):
    db.execute("CREATE TABLE IF NOT EXISTS dsh_ci_exports(ws TEXT,id TEXT,digest TEXT,"
               "created TEXT,spec TEXT,PRIMARY KEY(ws,id))")
    db.execute("CREATE TABLE IF NOT EXISTS dsh_ci_imports(ws TEXT,id TEXT,digest TEXT,"
               "receipt TEXT,PRIMARY KEY(ws,id))")


def clean_steps(items):
    return [{k: step[k] for k in FIELDS if k in step} for step in items]


def build_specs(wb, ws, b):
    item = wb.asset(ws, b['id'])
    kind = item['kind']
    require(kind in ('script', 'suite'), "请选择正式用例或测试套件")
    obj = runner.fixed(wb, ws, b['id'], kind, b.get('rev'))
    require(not obj.get('deleted') and not obj.get('draft'), "请先保存为正式用例或套件")
    env = runner.fixed(wb, ws, obj.get('env'), 'env')
    require(not urlsplit(env['url']).scheme and not obj.get("login"), "只允许无登录态的本地原型")
    wb.validate_url(env['url'])
    with open(env['url'], 'rb') as entry:
        fingerprint = hashlib.file_digest(entry, 'sha256').hexdigest()
    options = dict(op='run')
    if kind == 'suite':
        require(obj.get('envRev', env['rev']) == env['rev'], "环境已变化，请重新保存套件")
        options.update(suiteId=obj['id'], suiteRev=obj['rev'])
        cases = runner.pick(wb, ws, options, env)
    else:
        cases = [obj]
    expanded = runner.matrix(cases, options)
    rows, index, count = [], [], 0
    for n, c in enumerate(expanded):
        require(c.get('env') == env['id'] and not any(c.get(k) for k in ('deleted', 'login', 'draft')),
                "用例需为同一原型下无登录态的正式版本")
        wb.validate(c)
        flow = runner.flow_for(wb, ws, c, {}, env)
        require(not flow or not (flow.get('deleted') or flow.get('login')), "公共流程需无登录态且可用")
        steps = clean_steps([*(flow['steps'] if flow else []), *c['steps']])
        cleanup = clean_steps(c.get('cleanup') or [])
        count += len(steps) + len(cleanup) + 1
        require(count <= MAX_STEPS, "展开数据后总步数超过 300，请分批导出")
        metadata = runner.metadata(c, options, env, n)
        meta = dict(name=c['name'], script=c['id'], version=c['rev'], env=env['id'],
                    environment=env['name'], envRev=env['rev'], planned=len(expanded),
                    suite=options.get('suite', ''), suiteId=options.get('suiteId'),
                    sourceRevs={pt: runner.fixed(wb, ws, pt, 'point')['rev']
                                for pt in wb.core.points(c)}, **metadata)
        if flow:
            meta.update(flowId=flow['id'], flowVersion=flow['rev'])
        index.append(meta)
        row = dict(id=wb.key(), name=c['name'], version=c['rev'], steps=steps, cleanup=cleanup,
                   flowCount=len(steps)-len(c['steps']),
                   vars=runner.inputs(c, env, {}, steps, cleanup))
        require(not SECRET.search(encode(row).decode()), "用例或参数包含敏感字段，请改用脱敏数据")
        rows.append(row)
    require(rows, "没有可以导出的正式用例")
    project = dict(format=FORMAT, id=wb.key(), entry=fingerprint, rows=rows)
    require(len(encode(project)) <= MAX_PLAN, "用例数据过大，请分批导出")
    return project, index


def export(wb, ws, b):
    project, index = build_specs(wb, ws, b)
    content = encode(project)
    # Bundle the shared P3 player, including the MIT assertion engine. Do not ship
    # application code, local paths, credentials, or the browser profile.
    build = subprocess.run(
        ['node', 'tools/bundle-ci.mjs'], cwd=wb.ROOT, capture_output=True, timeout=25)
    require(not build.returncode and build.stdout, "CI 运行器构建失败，请检查 esbuild")
    module = 'node_modules/playwright-core'
    pkg = json.loads((wb.ROOT/'tools/playwright-lock.json').read_text())
    dependency = {k: pkg[k] for k in ('version', 'integrity', 'engines', 'bin')}
    dependency['resolved'] = f"https://registry.npmjs.org/playwright-core/-/playwright-core-{pkg['version']}.tgz"
    root = dict(name='dsh-web-ci', version='1.0.0', dependencies={'playwright-core': pkg['version']})
    lock = dict(name=root['name'], version=root['version'], lockfileVersion=3, requires=True,
                packages={'': root, module: dependency})
    payload = io.BytesIO()
    with zipfile.ZipFile(payload, 'w', zipfile.ZIP_DEFLATED) as z:
        for name, data in [('cases.json', content), ('run.mjs', build.stdout), ('pack.py', PACK),
                           ('README.md', GUIDE), ('.gitlab-ci.yml.example', YAML),
                           ('package.json', encode(dict(root, private=True, scripts={'test':'node run.mjs'}))),
                           ('package-lock.json', encode(lock))]:
            z.writestr(name, data)
        for part in ('LICENSE', 'NOTICE'):
            z.write(wb.ROOT/'tools/vendor/dsh-test-plugin'/part, 'dsh-test-plugin/'+part)
    with closing(sqlite3.connect(wb.DB, timeout=12)) as db, db:
        tables(db)
        db.execute('INSERT INTO dsh_ci_exports VALUES (?,?,?,?,?)', (
            ws, project['id'], sha(content), wb.now(), encode([project, index]).decode()))
    return dict(name=f"dsh-ci-{project['id'][:8]}.zip", count=len(index),
                base64=base64.b64encode(payload.getvalue()).decode())


def unpack(value):
    require(isinstance(value, str) and 0 < len(value) <= (MAX_ARCHIVE+2)//3*4,
            "请选择 20 MB 内的 dsh-results.zip")
    raw = base64.b64decode(value, validate=True)
    require(len(raw) <= MAX_ARCHIVE, "结果包超过 20 MB")
    files = {}
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        require(1 < len(z.infolist()) <= MAX_STEPS+1, "结果包文件数量不正确")
        require(sum(i.file_size for i in z.infolist()) <= 24_000_000, "解压后的结果超过大小限制")
        for f in z.infolist():
            key = f.filename
            require(key not in files and key == f.orig_filename and
                    (key == 'report.json' or re.fullmatch(r'[1-9]\d{0,2}-[1-9]\d{0,2}\.jpg', key)) and
                    f.compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED) and
                    0 < f.file_size <= 3_000_000 and not f.flag_bits & 1,
                    "结果包包含无效或重复文件")
            data = z.read(f)
            require(len(data) == f.file_size, "结果包不完整")
            if key != 'report.json':
                require(data.startswith(b'\xff\xd8\xff') and data.endswith(b'\xff\xd9'), "截图格式错误")
            files[key] = data
    require("report.json" in files, "缺少 CI 报告")
    payload = files.pop('report.json')
    return json.loads(payload), files, sha(payload)


def safe_expected(step, values):
    # Match the P3 player's masked display, including JS UTF-16 character counts.
    action = step['action']
    if action in ('visible', 'hidden', 'enabled', 'disabled'):
        return 'true'

    def subst(match):
        value = values[match[1]]
        if type(value) is bool:
            return json.dumps(value)
        if type(value) in (float, int):
            # The runner interpolates Number as ECMAScript String, including
            # decimal notation for small percentages such as 0.00001.
            n = float(value)
            if n == 0:
                return '0'
            if 1e-6 <= abs(n) < 1e21:
                return format(Decimal(repr(n)), 'f').removesuffix('.0')
            return repr(n).replace('e-0', 'e-')
        return str(value)

    literal = runner.PLACEHOLDER.sub(subst, str(step.get('value', '')))
    if action == 'count':
        literal = str(int(literal))
    masked = re.sub(r'[\w.+-]+@[\w.-]+|(?:bearer\s+)?[\w-]{28,}|(?:\d[ \-]?){7,}\d|'
                    r'(?:密钥|密码|token|验证码|口令)\s*[:=：]?\s*\S+', '***', literal,
                    flags=re.ASCII | re.I)
    masked = masked.encode('utf-16-le')[:320].decode('utf-16-le', errors='replace')
    length = len(literal.encode('utf-16-le'))//2
    return masked + f'（{length} 字符）' if '***' in masked else masked


def duration(obj):
    value = obj.get("ms")
    require(type(value) is int and 0 <= value < 86_400_000, "CI 耗时不正确")
    return value


def verify_step(wb, phase, step, detail, params):
    action = step['action']
    require(detail['phase'] == phase and detail['action'] == action and
            (action == 'goto' or detail.get("strategy") == (step.get("strategy") or "CSS")) and
            detail.get("target") == step.get("target"), "步骤、定位方式或执行顺序与导出版本不符")
    require(detail['status'] in ('failed', 'passed'), "未知的 CI 步骤结果")
    failed = detail["status"] == "failed"
    mismatch = detail.get("mismatch", False)
    require(mismatch is False or (mismatch is True and failed and action in wb.planner.ASSERTIONS),
            "断言状态自相矛盾")
    row = dict(action=action, phase=phase, status=detail["status"], ms=duration(detail),
               step=step.get('label') or action, strategy=step.get('strategy') or 'CSS',
               target=step.get('target', ''))
    if failed:
        row['message'] = str(detail.get('message') or '步骤受阻')[:180]
    if action in wb.planner.ASSERTIONS and (not failed or mismatch):
        expected = safe_expected(step, params)
        actual = detail.get('actual')
        links = step.get('expectIds') or ([step["expectationId"]] if step.get("expectationId") else [])
        require(detail.get('expected') == expected and detail.get('expectIds') == links and
                isinstance(actual, str) and len(actual) <= 240 and
                detail.get('engine') == 'dsh-test-plugin 0.17.0', "断言预期、观测值或业务关联缺失")
        # A redacted preview cannot be compared as a literal. An equality pass still
        # requires the same preview; a mismatch can have identical masked previews.
        preview = any('***' in x or len(x) >= 160 for x in [actual, expected])
        matched = expected in actual if action == 'contains' else actual == expected
        if (not preview and not (actual == 'null' and action == 'attribute')) or (
                not failed and action != 'contains'):
            require(matched != mismatch, "实际观测与声明的断言结果不符")
        row.update(engine=detail["engine"], expectIds=links, expected=expected, actual=actual)
        if mismatch:
            row.update(mismatch=True, message="断言不符，实际为 " + actual)
    return row


def verify_run(wb, spec, result, files, folder, num):
    require(result['id'] == spec['id'], "CI 用例与导出版本或数据组不符")
    details, problems = [], []
    planned = [('open', {'action': 'goto', 'label': '打开测试页面'})]
    planned += [('flow' if j < spec['flowCount'] else 'test', s) for j, s in enumerate(spec['steps'])]
    planned += [('cleanup', s) for s in spec['cleanup']]
    evidence = folder / str(num)
    evidence.mkdir(mode=0o700)
    for phase, step in planned:
        if problems and (phase != 'cleanup' or problems[0]['phase'] == 'open'):
            continue
        j = len(details)
        raw = result['details'][j]
        row = verify_step(wb, phase, step, raw, spec['vars'])
        key = f'{num+1}-{j+1}.jpg'
        require(raw.get('after') == key and key in files and
                raw.get('before') == (f'{num+1}-{j}.jpg' if j else None) and
                raw['imageHash'] == sha(files[key]), "缺失步骤截图或截图对应关系错误")
        image = evidence / f'{j+1}.jpg'
        image.write_bytes(files.pop(key))
        row['after'] = f'/api/dsh-file/{folder.name}/{num}/{image.name}'
        if details:
            row['before'] = details[-1]['after']
        details.append(row)
        if row['status'] == 'failed':
            problems.append(row)
    status = ('有问题' if any(s.get('mismatch') for s in problems)
              else '无法执行' if problems else '通过')
    require(len(details) == len(result['details']) and result.get('status') == status,
            "执行证据不完整或汇总状态有误")
    return dict(status=status, details=details, note=problems[0]['message'] if problems else '',
                ms=duration(result))


def receive(wb, ws, b):
    report, files, digest = unpack(b['base64'])
    require(report.get('format') == FORMAT and str(uuid.UUID(report['run'])) == report['run'],
            "结果版本或批次编号不匹配")
    started = datetime.fromisoformat(report["date"])
    require(started.tzinfo is not None and started <= datetime.now(timezone.utc) + timedelta(minutes=5),
            "执行时间无效，请核查 CI 时钟")
    token = wb.key()
    folder = wb.FILES/token
    try:
        with closing(sqlite3.connect(wb.DB, timeout=12)) as db, db:
            tables(db)
            db.execute('BEGIN IMMEDIATE')
            match = db.execute('SELECT digest,created,spec FROM dsh_ci_exports WHERE ws=? AND id=?',
                               (ws, report['project'])).fetchone()
            require(match and report['manifest'] == match[0], "结果不属于当前工作区的原始 CI 工程")
            require(started >= datetime.fromisoformat(match[1]) - timedelta(minutes=5),
                    "执行时间早于工程导出时间")
            project, index = json.loads(match[2])
            require(project['entry'] == report['target'] and isinstance(report['results'], list)
                    and len(report['results']) == len(index), "HTML 版本错误或用例数量不全")
            cached = db.execute('SELECT digest,receipt FROM dsh_ci_imports WHERE ws=? AND id=?',
                                (ws, report['run'])).fetchone()
            if cached:
                require(cached[0] == digest, "同一批次已回传不同结果")
                return dict(json.loads(cached[1]), duplicate=True)
            folder.mkdir(mode=0o700, parents=True)
            runs = []
            for n, (spec, meta, result) in enumerate(zip(project['rows'], index, report['results'])):
                evidence = verify_run(wb, spec, result, files, folder, n)
                executed = datetime.fromisoformat(result.get('date', report["date"]))
                require(executed.tzinfo is not None
                        and started <= executed <= datetime.now(timezone.utc) + timedelta(minutes=5),
                        "CI 用例时间无效")
                obj = dict(meta, **evidence, date=executed.astimezone(timezone.utc).isoformat(),
                           visible=False, op="run", mode="CI 回传", browser="chromium", network=[],
                           token=token, ciProject=report['project'], ciRun=report['run'],
                           importedAt=wb.now(), entryDigest=project['entry'])
                obj['diagnosis'] = runner.diagnosis(obj)
                runs.append(wb.put(db, ws, "run", obj))
            require(not files, "结果包中含有多余的截图")
            statuses = [x['status'] for x in runs]
            receipt = dict(token=token, ids=[x['id'] for x in runs], count=len(runs),
                           passed=statuses.count('通过'), failed=statuses.count('有问题'),
                           blocked=statuses.count('无法执行'), duplicate=False,
                           suiteId=index[0]['suiteId'], suiteRev=index[0]['suiteRev'])
            db.execute('INSERT INTO dsh_ci_imports VALUES (?,?,?,?)',
                       (ws, report['run'], digest, encode(receipt).decode()))
        return receipt
    except Exception:
        shutil.rmtree(folder, ignore_errors=True)
        raise


def dispatch(wb, ws, b):
    if b['op'] == 'ciExport':
        return export(wb, ws, b)
    try:
        return receive(wb, ws, b)
    except (KeyError, IndexError, TypeError, AttributeError, OverflowError, RecursionError,
            UnicodeError, zipfile.BadZipFile, json.JSONDecodeError) as exc:
        raise ValueError("CI 结果包损坏或缺少执行证据，请使用原始 dsh-results.zip") from exc
