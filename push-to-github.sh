#!/usr/bin/env bash
# 将本目录推送到 GitHub 仓库 jeff9988/login-dialog-closer
# 用法：在 Git Bash 中运行  ./push-to-github.sh
# 会提示你粘贴一个具备 repo 权限的 GitHub Personal Access Token。

set -e
cd "$(dirname "$0")"

echo "=== 推送 login-dialog-closer 到 GitHub ==="
echo "仓库: https://github.com/jeff9988/login-dialog-closer"
echo
read -rsp "请粘贴 GitHub Personal Access Token (需勾选 repo 权限，输入不会显示): " TOKEN
echo

if [ -z "$TOKEN" ]; then
  echo "错误：令牌为空。" >&2
  exit 1
fi

git config user.name "jeff9988"
git config user.email "jeff9988@users.noreply.github.com"
git branch -M main

# 使用令牌认证推送；禁用凭据管理器以避免其覆盖内嵌令牌
git remote remove origin 2>/dev/null || true
git remote add origin "https://jeff9988:${TOKEN}@github.com/jeff9988/login-dialog-closer.git"

echo "正在推送..."
if GIT_TERMINAL_PROMPT=0 git -c credential.helper= push -u origin main; then
  echo
  echo "推送成功！仓库地址: https://github.com/jeff9988/login-dialog-closer"
  RESULT=0
else
  echo
  echo "推送失败。请确认令牌已勾选 repo 或 public_repo 权限。" >&2
  RESULT=1
fi

# 清除 remote 中的令牌，避免明文残留
git remote set-url origin "https://github.com/jeff9988/login-dialog-closer.git"
exit $RESULT
