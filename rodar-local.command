#!/bin/zsh -l
[ -f ~/.zshrc ] && source ~/.zshrc >/dev/null 2>&1
cd "$(dirname "$0")" || exit 1
echo "== WeLoc BR: preparando =="
echo "Node: $(node -v 2>&1)"

echo "-> Baixando arquivos do iCloud que ainda estao so na nuvem (pode demorar)..."
find -x . -path ./.git -prune -o -type f -flags +dataless -print0 2>/dev/null | xargs -0 -n 50 cat >/dev/null 2>&1
echo "   ok"

[ -d node_modules/.bin ] || { echo "-> npm install"; npm install; }

trap 'kill 0' INT TERM EXIT
echo "-> Subindo API (http://localhost:3000/api/v1) e site (http://localhost:5173)"
npm run dev &
sleep 4
npm run dev:web &
( sleep 10; open http://localhost:5173 ) &
wait
