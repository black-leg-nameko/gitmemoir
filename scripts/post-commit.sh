#!/bin/sh
# git-memoir: auto-snapshot on commit
# This file is the template injected into .git/hooks/post-commit by `memoir init`.
if command -v npx >/dev/null 2>&1; then
  npx git-memoir snapshot --trigger=commit 2>/dev/null || true
fi
