// Ilha para PC: uma janela que procura a versão mais nova no GitHub, baixa e abre o jogo.
// Sem internet, abre a última versão baixada. A ilha salva fica neste computador e não se perde ao atualizar.
const { app, BrowserWindow, Menu, net, protocol, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { guardado, publicada, baixa } = require('./atualiza.js');

const FONTE = process.env.ILHA_FONTE || 'https://github.com/gabriellpimentell-arch/ilha/releases/download/app/'; // ILHA_FONTE: só para testes
const SITE = 'ilha://jogo/'; // endereço fixo: é dele que o jogo salvo depende. Nunca mudar.
const ABERTURA = [path.join(__dirname, 'comum/abertura.html'), path.join(__dirname, '../comum/abertura.html')].find((f) => fs.existsSync(f));
const pasta = () => path.join(app.getPath('userData'), 'jogo');

protocol.registerSchemesAsPrivileged([{ scheme: 'ilha', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

let janela = null;

/** ilha://jogo/abertura.html e ilha://jogo/jogo.html; o resto não existe. */
function responde(pedido) {
  const { pathname } = new URL(pedido.url);
  const arquivo = pathname === '/abertura.html' ? ABERTURA : pathname === '/jogo.html' ? guardado(pasta())?.caminho : null;
  if (!arquivo) return new Response('Não existe', { status: 404 });
  return new Response(fs.readFileSync(arquivo), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

const naAbertura = () => janela && !janela.isDestroyed() && janela.webContents.getURL().startsWith(`${SITE}abertura.html`);
const mostra = (estado) => { if (naAbertura()) janela.webContents.executeJavaScript(`mostra(${JSON.stringify(estado)})`).catch(() => {}); };
const joga = () => { if (naAbertura()) janela.loadURL(`${SITE}jogo.html`); };
const nome = (f) => {
  const d = new Date(f.data);
  return `Versão ${f.versao}${Number.isNaN(+d) ? '' : `, de ${d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`}`;
};

let baixando = null; // um download por vez, mesmo que a tela de abertura recarregue

const LACO = 2 * 60 * 1000; // duas quedas nesse tempo: para e avisa, em vez de abrir e cair para sempre
let queda = 0, avisaQueda = false;

async function atualiza() {
  if (avisaQueda) {
    avisaQueda = false;
    mostra({ texto: 'A ilha ficou pesada para o computador agora. Feche outros programas e tente de novo.', denovo: true });
    return;
  }
  const tem = guardado(pasta());
  mostra({ texto: 'Procurando novidades na ilha...', pular: !!tem, versao: tem ? nome(tem) : '' });
  try {
    const nova = await publicada(net.fetch, FONTE);
    if (nova.sha256 !== tem?.sha256) {
      const texto = tem ? 'Tem novidade! Trazendo para cá...' : 'Trazendo a ilha para o seu computador...';
      baixando ??= baixa(net.fetch, FONTE, nova, pasta(), (parte) => mostra({ texto, parte, pular: !!tem, versao: nome(nova) }))
        .finally(() => { baixando = null; });
      await baixando;
    }
    joga();
  } catch (e) {
    console.error('Atualização:', e.message);
    if (tem) joga();
    else mostra({ texto: 'Não consegui trazer a ilha. Confira a internet: só é preciso na primeira vez.', denovo: true });
  }
}

function abre() {
  janela = new BrowserWindow({
    width: 1280, height: 720, minWidth: 480, minHeight: 360, show: false, title: 'Ilha', backgroundColor: '#a9e0f5',
    icon: path.join(__dirname, 'icone.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  const web = janela.webContents;
  janela.maximize();
  janela.show();
  janela.on('page-title-updated', (e) => e.preventDefault());
  web.on('did-finish-load', () => { if (naAbertura()) atualiza(); });
  // O jogo só anda dentro dele mesmo.
  web.setWindowOpenHandler(() => ({ action: 'deny' }));
  web.on('will-navigate', (e) => { if (!e.url.startsWith(SITE)) e.preventDefault(); });
  web.on('before-input-event', (e, t) => {
    if (t.type !== 'keyDown' || t.isAutoRepeat) return;
    if (t.key === 'F11' || (t.alt && t.key === 'Enter')) { e.preventDefault(); janela.setFullScreen(!janela.isFullScreen()); }
  });
  web.on('render-process-gone', (_, d) => { // travou: abre de novo
    if (d.reason === 'clean-exit' || janela.isDestroyed()) return;
    avisaQueda = queda > 0 && Date.now() - queda < LACO;
    queda = Date.now();
    janela.loadURL(`${SITE}abertura.html`);
  });
  janela.loadURL(`${SITE}abertura.html`);
}

if (!app.requestSingleInstanceLock()) app.quit(); // já está aberto
else {
  app.on('second-instance', () => { if (janela?.isMinimized()) janela.restore(); janela?.focus(); });
  app.on('window-all-closed', () => { session.defaultSession.flushStorageData(); app.quit(); }); // o jogo salva ao fechar a janela: grava no disco antes de sair
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('ilha', responde);
    session.defaultSession.setSpellCheckerEnabled(false); // senão baixa dicionário do Google
    session.defaultSession.setPermissionRequestHandler((_, tipo, ok) => ok(tipo === 'fullscreen'));
    abre();
  });
}
