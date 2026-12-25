#!/usr/bin/env bash
# Só no GitHub Actions: põe arquivos na página de downloads (release "app").
#   solta.sh jogo      publica dist/publicar, se o jogo mudou
#   solta.sh ARQUIVO   publica um aplicativo
set -euo pipefail
export GH_REPO="$GITHUB_REPOSITORY"

ve() { gh release view app >/dev/null 2>&1; }
titulo='Ilha: baixar para PC'
ve || gh release create app --title "$titulo" --notes-file app/baixar.md || ve # outro trabalho pode ter criado agora
gh release edit app --title "$titulo" --notes-file app/baixar.md >/dev/null

if [ "$1" != jogo ]; then
  gh release upload app "$1" --clobber
  exit
fi

cd dist/publicar
sha() { node -p 'JSON.parse(require("fs").readFileSync(0, "utf8")).sha256' 2>/dev/null || true; }
nova=$(sha < versao.json)
if [ "$(gh release download app -p versao.json -O - 2>/dev/null | sha)" = "$nova" ]; then
  echo '::notice::O jogo não mudou: nada a publicar.'
  exit
fi
gh release upload app jogo-*.html.gz --clobber # primeiro o jogo, depois a ficha que aponta para ele
gh release upload app versao.json --clobber
# Guarda os 3 jogos mais novos: quem está no meio de um download termina.
gh release view app --json assets --jq '[.assets[] | select(.name | startswith("jogo-"))] | sort_by(.createdAt) | reverse | .[3:][].name' \
  | while read -r velho; do gh release delete-asset app "$velho" -y; done
echo "::notice::Publicado: $(ls jogo-*.html.gz)"
