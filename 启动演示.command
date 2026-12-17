#!/bin/zsh
cd "$(dirname "$0")" || exit 1
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
if ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) < 24 ? 1 : 0)' 2>/dev/null; then
  echo "需要安装 Node.js 24 或更新版。"
  exit 1
fi
echo "请在浏览器输入下方显示的本地体验码。演示期间保留这个窗口，结束时按 Control + C。"
exec node --env-file-if-exists=.env server.mjs --port 4318 --open
