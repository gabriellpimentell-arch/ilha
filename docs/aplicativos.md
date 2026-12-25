# Aplicativos de PC e Android

Pedido do criador (25/12/2026): abrir o jogo por um aplicativo no PC e no celular, sempre com o que está no GitHub, sem reinstalar.

**Android: parado a pedido do criador (25/12/2026).** Só o PC está publicado. O código fica em `app/android/`, com o APK assinado em `pronto/`; o fluxo só roda à mão e não publica. Ao retomar: falta o teste completo passar com esse APK (a última falha era do teste, já corrigida mas não conferida) e experimentar num celular de verdade; depois, devolver o APK a `app/baixar.md` e à publicação.

**Como funciona:** o aplicativo é só uma casca. Ao abrir, ele lê `versao.json` na [página de downloads](https://github.com/gabriellpimentell-arch/ilha/releases/tag/app); se o jogo mudou, baixa (uns 12 MB), confere e abre. Sem internet, com erro ou com download estragado, abre o último que já tinha.

**O que faz a atualização chegar:** entrar na `main`. O fluxo **Jogo** (`.github/workflows/jogo.yml`) monta, testa e publica em poucos minutos. Se um teste falhar, nada é publicado. Outros ramos só testam.

| Parte | Onde |
| --- | --- |
| Tela de abertura, igual nos dois | `app/comum/abertura.html` |
| PC (Electron) | `app/pc/main.js`, `app/pc/atualiza.js` |
| Android (Java e WebView, sem bibliotecas) | `app/android/app/src/main/java/ilha/jogo/` |
| Preparar e publicar | `tools/publica.mjs`, `tools/solta.sh`, `app/baixar.md` (texto da página) |
| Ícone | `app/icone.svg`, depois `node tools/icone.cjs` |
| Testes | `tests/app-pc.cjs` e `tests/app-android.cjs`, com um GitHub de mentira |

## Regras
- **Nunca mudar** os endereços internos `ilha://jogo/` (PC) e `appassets.androidplatform.net` (Android), nem os nomes `ilha.jogo` e `Ilha`: a ilha salva depende deles.
- O repositório precisa continuar **público**, ou os aplicativos não conseguem baixar o jogo.
- No Android, a casca guarda uma cópia da ilha salva ao sair da frente, porque o WebView demora até 1 minuto para gravar. `casca-vez`, no `localStorage`, diz qual é a mais nova; o jogo não deve mexer nela.
- `atualiza.js` e `Atualiza.java` têm a mesma lógica: mudou um, mude o outro.
- Mudança no jogo não mexe na casca. Mudou a casca? O instalador de PC sai sozinho do fluxo **Aplicativo de PC**, mas quem já instalou precisa instalar de novo (por cima, sem perder a ilha).
- Cada aparelho tem a sua ilha. Levar de um para outro depende do botão de guardar em arquivo (prompt, parte 05, A2). A casca do Android já está pronta para ele: guardar é `window.Casca?.guarda(nome, texto)` (responde no evento `casca:guardou`), porque ali o download comum não funciona; abrir é um `<input type="file">` normal.

## Gerar outro APK
O APK pronto e assinado fica em `app/android/pronto/`; hoje nada o publica. Para trocar:
1. Aumente `versionCode` e `versionName` em `app/android/app/build.gradle`.
2. Peça ao criador a chave `ilha.keystore` e a senha. **Ela nunca entra no repositório.** Sem ela, o Android recusa instalar por cima, e a pessoa teria de desinstalar e perder a ilha.
3. `cd app/android && ILHA_CHAVE=/caminho/ilha.keystore ILHA_SENHA=... ./gradlew assembleRelease`, e copie `app/build/outputs/apk/release/app-release.apk` para `app/android/pronto/Ilha-Android.apk`.
