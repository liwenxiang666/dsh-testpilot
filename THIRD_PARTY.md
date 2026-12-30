# 第三方组件

本项目使用 Pegasus-Yang 的 [DSH Test Plugin 0.17.0](https://github.com/Pegasus-Yang/DSH-Test-Plugin/tree/v0.17.0)（MIT），打包了原生引擎和适配后的客户端工厂，另复用了断言逻辑。原始声明及依赖许可见 plugin/vendor/harness、tools/vendor/dsh-test-plugin。维护者可依据 scripts/vendor-native.mjs 中固定的上游存档校验值重新构建。

前端使用 React、Lucide、DOMPurify、Marked、Dagre、XYFlow 与 pixelmatch。浏览器执行依赖 Playwright，文档组件使用 Python、Pillow 和 pypdfium2，执行程序由 PyInstaller 构建。发行包的 THIRD_PARTY_LICENSES.txt 汇总主要依赖的许可文本与声明，依赖版本见 package-lock.json 与 requirements-build.txt。Chrome 和 Chromium 浏览器不随插件分发。

第三方许可只适用于各自组件。本地测试工程、账号、实际运行报告与个人数据均不属于发行内容。
