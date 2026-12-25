# Ilha

Jogo calmo de vida numa ilha, em 3D, direto no navegador: plantar, pescar, conversar com os vizinhos, mudar a terra e cuidar da vila. Versão 0.9.

## Jogar
**Aplicativo de PC e de Android:** [página de downloads](https://github.com/gabriellpimentell-arch/ilha/releases/tag/app). Instala uma vez; depois, toda vez que abre, ele busca sozinho o jogo mais novo da `main`. Detalhes em `docs/aplicativos.md`.

**No navegador:** baixe `dist/index.html` e abra no navegador. É um arquivo só. A ilha fica salva no navegador de cada aparelho.

## Continuar em outro aparelho
Abra uma conversa nova em claude.ai/code, escolha este repositório e diga o que quer. Tudo o que é preciso saber está aqui:

- `docs/prompt/PROMPT.md`: o jogo de hoje e o que já foi confirmado para construir. **Comece por ele.**
- `docs/prompt/07-em-aberto.md`: perguntas que esperam resposta.
- `docs/equipe.md` e `.claude/agents/`: os 17 agentes.
- `docs/ideias.md`: ideias e pareceres do Crítico.
- `HISTORICO.md`: o que mudou em cada versão.

**Situação:** a 0.9 está pronta. A próxima etapa (deixar mais leve, guardar a ilha em arquivo e a história da ilha) está confirmada e detalhada, mas não começou. O ramo `v10-historia` tem um rascunho antigo e não testado; onde ele discordar do prompt, vale o prompt.

## Montar e testar
Precisa do Node 22 ou mais novo.

```
npm install
node tools/build.mjs        # monta dist/index.html
node tests/check.mjs        # regras e modelos
node tests/jogo.cjs lista   # partes do teste jogado (precisa do Playwright com Chromium)
```

Os modelos (`assets/*.glb`) são feitos por programas em `blender/`: `pip install bpy==5.3.1 numpy` (Python 3.13) e depois `python blender/<arquivo>.py`.
