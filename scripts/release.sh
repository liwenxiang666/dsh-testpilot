#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${PYTHON:=python3}"
if [[ "$(uname -sm)" != 'Linux x86_64' ]]; then echo '仅支持 Linux x64 构建' >&2; exit 1; fi
node build.mjs
"$PYTHON" scripts/notices.py
mkdir -p release
"$PYTHON" -m PyInstaller --clean --noconfirm --onefile --name testpilot-service \
 --distpath bin --workpath build/worker --specpath build --collect-all pypdfium2_raw qa_server.py
if [[ -n "${npm_execpath:-}" ]]; then command=(node "$npm_execpath"); else command=(npm); fi
"${command[@]}" pack --ignore-scripts --pack-destination release --silent
cd release
name="dsh-testpilot-$(node -p 'require("../package.json").version').tgz"
sha256sum "$name" > "$name.sha256"
cd ..
"$PYTHON" scripts/audit.py "release/$name"
