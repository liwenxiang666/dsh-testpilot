# TestPilot 测试工作台

[下载 Linux 安装包](https://github.com/liwenxiang666/dsh-testpilot/releases/download/v1.0.1/dsh-testpilot-1.0.1.tgz) · [下载校验文件](https://github.com/liwenxiang666/dsh-testpilot/releases/download/v1.0.1/dsh-testpilot-1.0.1.tgz.sha256) · [发行说明](https://github.com/liwenxiang666/dsh-testpilot/releases/tag/v1.0.1)

在 DeepSeek Harness Web 中管理需求、编排测试、查看浏览器运行证据。一个插件提供「项目测试管理」和「Web 自动化测试」两个入口。插件自带独立技能 `testpilot-qa` 和本地执行服务。新安装默认空库，选择「打开商城演示」才会创建演示项目。

## 安装预构建包

v1.0.1 预构建包面向 Linux x86_64 桌面，要求 glibc 2.38 或更高版本（可用 `ldd --version` 查看）。验证组合为 Deepin 25、DSH 0.2.1-rc.5、Node 22.24（最低 22.19）、pnpm 11.7。请使用能正常启动 DSH Web、能运行 Chrome 的本机环境。其他系统和宿主版本暂未验证。无需安装 Python、编译工具或其他测试平台。首次安装需要能访问 npm 依赖源。浏览器和录像组件按需从 Playwright 下载。请使用下方发行包，直接安装源码归档会缺少编译产物。

下载同一版本的 `dsh-testpilot-1.0.1.tgz` 和 `dsh-testpilot-1.0.1.tgz.sha256`，保存在固定目录。在该目录执行下列命令。若使用自定义 DSH_HOME，先切换到平时启动 DSH 的环境。

```bash
sha256sum -c dsh-testpilot-1.0.1.tgz.sha256
dsh plugin --profile web add "$PWD/dsh-testpilot-1.0.1.tgz"
```

重启对应的 DSH Web，刷新浏览器。没有常驻服务时用 `dsh web --host 127.0.0.1 --port 3080 --no-open` 启动，使用终端打印的本机登录链接。请妥善保管该链接。发行包包含前端和执行程序，Git 平台自动生成的源码压缩包仅用于开发。

## 第一次测试

1. 首次启动如出现 DSH 的登录引导，可以先关闭并试用本地演示。打开「项目测试管理」，点击「打开商城演示」。如有提示，点击「安装浏览器」补齐组件，等待浏览器和录像组件就绪。
2. 进入「Web 自动化测试」，选择「云朵商城 · 演示」。在「测试套件」执行「商城冒烟」。在「测试报告」检查 3 条用例、断言、截图和录像。
3. 在「自动化用例」单独执行「故障演练 · 识别购物车少计金额」。这条用例故意让两件商品只计一件，预期 258 元，实际 129 元。看到失败代表它成功识别了演示问题。
4. 正式使用时在自己的工作区导入项目文档，审核模块需求与测试点，再配置环境、登录状态、用例和套件。仅在授权的测试环境执行。登录录制和手动录制需本人操作，普通自动回放在后台运行。

默认使用当前 DSH 会话模型，无会话的计划使用默认模型。可以主动切换到本机已登录的 Codex CLI。AI 分析按所选模型的计费或额度规则运行，使用前确认资料允许提交。没有可用模型时仍可查看历史、手动管理资料并运行已有脚本。见 [使用与维护](docs/guide.md)、[构建与测试](docs/development.md)、[变更记录](docs/changes.md) 和 [第三方许可说明](THIRD_PARTY.md)。
