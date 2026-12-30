# 构建与验证

开发机使用 Node 22、npm、Python 3.12 和 Linux x64。准备好本机 Chrome 或 Playwright Chromium，以及 Playwright 的 ffmpeg。运行测试前不要关联实际业务数据。默认模型测试使用合成响应，不需要模型密钥。

```bash
npm ci --ignore-scripts
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-build.txt
node node_modules/playwright-core/cli.js install chromium
npm test
npm run release
```

构建时编译前端和两套导出模板，再用 PyInstaller 封装 Python 服务与文档组件。打包后审计源码和包内路径、密钥格式、运行文件及权限。可设置 TESTPILOT_PRIVATE_TERMS，以竖线分隔需要额外排查的本地专有词。release 目录只用于生成文件，发布前再次检查清单和摘要。平台的源码归档不带预构建执行器。

插件通过 cordis.patch.yml 注册。plugin/client.js 负责两个宿主插槽，plugin/runtime.js 校验 DSH 登录并转发本地请求。私有工作进程仅监听随机回环端口。plugin/model.js 连接模型与技能，plugin/native.js 复用或加载原生能力。指定 TESTPILOT_DSH_SDK 为宿主安装目录内的 @deepseek-ai 包目录可在真实 SDK 上运行模型契约测试。测试默认不会访问真实供应商。

## 真实宿主的隔离冒烟

本机准备好支持的 DSH 和浏览器后，使用两个终端。先在新目录安装刚构建的包并启动宿主。

```bash
export DSH_HOME="$(mktemp -d /tmp/testpilot-smoke-XXXXXXXX)"
echo "$DSH_HOME"
dsh plugin --profile web add "$PWD/release/dsh-testpilot-1.0.1.tgz"
env -u DISPLAY -u WAYLAND_DISPLAY dsh web --host 127.0.0.1 --no-open --port 3197 >"$DSH_HOME/run.log" 2>&1
```

在第二个终端把 DSH_HOME 设置为刚输出的目录。在项目根运行下列测试。要求首次打开的空白库，已有资料时脚本会退出。证据保存在该临时目录的 evidence。结束后停止临时宿主，请勿分享含启动凭据的日志。

```bash
env -u DISPLAY -u WAYLAND_DISPLAY -u DEBUG -u PWDEBUG node tests/smoke-ui.mjs
```
