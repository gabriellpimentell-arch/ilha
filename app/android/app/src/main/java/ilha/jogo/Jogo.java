package ilha.jogo;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONException;
import org.json.JSONObject;
import org.json.JSONTokener;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Collections;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * Ilha para Android: uma tela que procura a versão mais nova no GitHub, baixa e abre o jogo.
 * Sem internet, abre a última versão baixada. A ilha salva fica no aparelho e não se perde ao atualizar.
 */
public class Jogo extends Activity {
    // Endereço fixo que só existe aqui dentro (o Google reserva esse nome): é dele que o jogo salvo depende. Nunca mudar.
    private static final String CASA = "appassets.androidplatform.net";
    private static final String SITE = "https://" + CASA + "/";
    private static final String ABERTURA = SITE + "abertura.html", JOGO = SITE + "jogo.html";
    private static final long PAUSA = 5 * 60 * 1000; // voltou depois disso: procura novidade outra vez
    private static final long PRESSA = 3000;         // a resposta demorou mais que isto: a pessoa já está jogando, fica para a próxima
    private static final long LACO = 2 * 60 * 1000;  // duas quedas nesse tempo: para e avisa, em vez de abrir e cair para sempre

    // O WebView demora até 1 minuto para pôr no disco o que o jogo salvou, e fechar pelos Recentes não espera por ele.
    // Por isso, ao sair da frente, a casca guarda uma cópia. `casca-vez` diz qual das duas é a mais nova.
    private static final String COPIA = "(()=>{dispatchEvent(new Event('pagehide'));localStorage.setItem('casca-vez',Date.now());"
            + "return JSON.stringify(localStorage)})()";
    private static final String VOLTEI = "localStorage.setItem('casca-vez',Date.now())";

    // O botão voltar vale como Esc. No menu inicial não há para onde voltar: responde "sair".
    private static final String VOLTAR = "(()=>{const i=document.getElementById('inicio');"
            + "if(!i&&!document.getElementById('ui')||i&&!i.hidden&&i.dataset.vista==='casa')return 'sair';"
            + "for(const t of ['keydown','keyup'])(document.activeElement||document.body)"
            + ".dispatchEvent(new KeyboardEvent(t,{key:'Escape',code:'Escape',bubbles:true,cancelable:true}));return 'esc'})()";

    private final ExecutorService fila = Executors.newSingleThreadExecutor(); // uma procura por vez
    private Atualiza atualiza;
    private WebView web;
    private long saiu = 0;
    private boolean naFrente = false, remonta = false, avisaQueda = false;
    private boolean devolvida = false;          // a cópia já foi conferida: antes disso, não se faz outra por cima
    private long queda = 0;
    private static final int GUARDAR = 1, ESCOLHER = 2;
    private String paraGuardar;                 // texto esperando a pessoa escolher onde guardar
    private ValueCallback<Uri[]> escolha;       // <input type=file> esperando a pessoa escolher

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        atualiza = new Atualiza(BuildConfig.FONTE, new File(getNoBackupFilesDir(), "jogo"));
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = w.getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(p);
        }
        montaTela();
    }

    private void montaTela() {
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(169, 224, 245));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                    // onde o jogo salva a ilha
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);                              // letra grande do aparelho desmontaria a tela do jogo
        web.setWebViewClient(new Cliente());
        web.setWebChromeClient(new Janelas());
        web.addJavascriptInterface(new Casca(), "Casca");
        if (Build.VERSION.SDK_INT >= 29) { // o direcional começa na beira da tela: ali o dedo não é o gesto de voltar
            web.addOnLayoutChangeListener((v, x0, y0, x1, y1, a, b, c, d) -> {
                int alto = (int) (200 * getResources().getDisplayMetrics().density), largo = alto / 4;
                v.setSystemGestureExclusionRects(Collections.singletonList(new Rect(0, y1 - y0 - alto, largo, y1 - y0)));
            });
        }
        setContentView(web);
        web.loadUrl(ABERTURA);
    }

    private boolean naAbertura() {
        String u = web.getUrl();
        return u != null && u.startsWith(ABERTURA);
    }

    private void mostra(JSONObject estado) {
        runOnUiThread(() -> { if (naAbertura()) web.evaluateJavascript("mostra(" + estado + ")", null); });
    }

    private void joga() {
        runOnUiThread(() -> { if (naAbertura()) web.loadUrl(JOGO); });
    }

    /** Roda na fila, a cada vez que a tela de abertura aparece. */
    private void procura() {
        String pronto = prepara();
        if (!pronto.isEmpty()) { mostra(aviso(pronto)); return; }
        Atualiza.Ficha tem = atualiza.guardado();
        try {
            mostra(estado("Procurando novidades na ilha...", tem).put("pular", tem != null));
            Atualiza.Ficha nova = atualiza.publicada();
            if (tem == null || !nova.sha256.equals(tem.sha256)) {
                JSONObject e = estado(tem == null ? "Trazendo a ilha para o seu celular..." : "Tem novidade! Trazendo para cá...", nova);
                int[] ultimo = {-1};
                atualiza.baixa(nova, (p) -> {
                    if ((int) (p * 100) == ultimo[0]) return;
                    ultimo[0] = (int) (p * 100);
                    try {
                        mostra(new JSONObject(e.toString()).put("parte", p).put("pular", tem != null));
                    } catch (JSONException x) { throw new IllegalStateException(x); }
                });
            }
            joga();
        } catch (IOException e) {
            Log.w("Ilha", "Atualização: " + e);
            if (tem != null) joga();
            else mostra(aviso(e instanceof Atualiza.SemEspaco ? "Falta espaço no celular. Libere uns 100 MB e tente de novo."
                    : "Não consegui trazer a ilha. Confira a internet: só é preciso na primeira vez."));
        } catch (JSONException e) { throw new IllegalStateException(e); }
    }

    private static JSONObject aviso(String texto) {
        try {
            return new JSONObject().put("texto", texto).put("denovo", true);
        } catch (JSONException e) { throw new IllegalStateException(e); }
    }

    /** Devolve a ilha salva, se a cópia for mais nova que a do WebView, e confere se o aparelho dá conta do jogo. "" = tudo certo. */
    private String prepara() {
        String copia = "null";
        try {
            copia = JSONObject.quote(new String(Files.readAllBytes(copia().toPath()), StandardCharsets.UTF_8));
        } catch (IOException e) { /* ainda não há cópia */ }
        String js = "prepara(" + copia + ")";
        CompletableFuture<String> r = new CompletableFuture<>();
        runOnUiThread(() -> {
            if (naAbertura()) web.evaluateJavascript(js, r::complete);
            else r.complete("\"\"");
        });
        try {
            Object o = new JSONTokener(r.get(10, TimeUnit.SECONDS)).nextValue();
            devolvida = true;
            return o instanceof String ? (String) o : "";
        } catch (Exception e) {
            Log.w("Ilha", "Preparo: " + e);
            return "";
        }
    }

    private File copia() { return new File(getNoBackupFilesDir(), "ilha-salva.json"); }

    private void guardaCopia() {
        if (!devolvida) return;
        web.evaluateJavascript(COPIA, (r) -> new Thread(() -> {
            try {
                Object o = new JSONTokener(r).nextValue();
                if (o instanceof String) synchronized (this) { Atualiza.grava(copia(), (String) o); }
            } catch (IOException | JSONException e) {
                Log.w("Ilha", "Cópia da ilha: " + e);
            }
        }).start());
    }

    private static JSONObject estado(String texto, Atualiza.Ficha f) {
        try {
            JSONObject o = new JSONObject().put("texto", texto);
            if (f == null) return o;
            String quando = "";
            try {
                quando = ", de " + DateTimeFormatter.ofPattern("dd/MM, HH:mm").withZone(ZoneId.systemDefault()).format(Instant.parse(f.data));
            } catch (RuntimeException e) { /* sem data */ }
            return o.put("versao", "Versão " + f.versao + quando);
        } catch (JSONException e) { throw new IllegalStateException(e); }
    }

    /** O jogo ficou aberto lá atrás: se saiu versão nova, passa pela abertura de novo. O jogo salva sozinho ao sair da frente. */
    private void confereNaVolta() {
        long voltou = SystemClock.elapsedRealtime();
        fila.execute(() -> {
            Atualiza.Ficha tem = atualiza.guardado();
            if (tem == null) return;
            try {
                if (atualiza.publicada().sha256.equals(tem.sha256) || SystemClock.elapsedRealtime() - voltou > PRESSA) return;
                runOnUiThread(() -> web.loadUrl(ABERTURA));
            } catch (IOException e) { /* sem internet: segue o jogo */ }
        });
    }

    // ---------- arquivos (para o botão de guardar a ilha, que ainda vai existir no jogo) ----------

    /** No jogo: window.Casca?.guarda('minha-ilha.json', texto). A resposta vem no evento 'casca:guardou', com detail true ou false. */
    private final class Casca {
        @JavascriptInterface
        public void guarda(String nome, String texto) {
            runOnUiThread(() -> {
                paraGuardar = texto;
                abreJanela(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").putExtra(Intent.EXTRA_TITLE, nome), GUARDAR);
            });
        }
    }

    private final class Janelas extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> fn, FileChooserParams p) {
            if (escolha != null) escolha.onReceiveValue(null);
            escolha = fn;
            abreJanela(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*"), ESCOLHER);
            return true;
        }
    }

    private void abreJanela(Intent i, int qual) {
        try {
            startActivityForResult(i.addCategory(Intent.CATEGORY_OPENABLE), qual);
        } catch (ActivityNotFoundException e) {
            onActivityResult(qual, RESULT_CANCELED, null);
        }
    }

    @Override
    protected void onActivityResult(int qual, int r, Intent i) {
        saiu = 0; // estava só escolhendo um arquivo
        Uri u = r == RESULT_OK && i != null ? i.getData() : null;
        if (qual == ESCOLHER && escolha != null) {
            escolha.onReceiveValue(u == null ? null : new Uri[]{u});
            escolha = null;
        } else if (qual == GUARDAR) {
            boolean ok = false;
            if (u != null && paraGuardar != null) {
                try (OutputStream out = getContentResolver().openOutputStream(u)) {
                    out.write(paraGuardar.getBytes(StandardCharsets.UTF_8));
                    ok = true;
                } catch (IOException | RuntimeException e) {
                    Log.w("Ilha", "Não guardou o arquivo", e);
                }
            }
            paraGuardar = null;
            web.evaluateJavascript("dispatchEvent(new CustomEvent('casca:guardou',{detail:" + ok + "}))", null);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        naFrente = true;
        if (remonta) {
            remonta = false;
            montaTela();
        }
        web.onResume();
        if (devolvida && !naAbertura()) web.evaluateJavascript(VOLTEI, null);
        if (saiu > 0 && SystemClock.elapsedRealtime() - saiu > PAUSA && !naAbertura()) confereNaVolta();
        saiu = 0;
    }

    @Override
    protected void onPause() {
        naFrente = false;
        saiu = SystemClock.elapsedRealtime();
        web.onPause(); // o jogo percebe, salva e fica em silêncio
        guardaCopia();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        fila.shutdownNow();
        web.destroy();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript(VOLTAR, (r) -> { if (!"\"esc\"".equals(r)) moveTaskToBack(true); });
    }

    @Override
    public void onWindowFocusChanged(boolean tem) {
        super.onWindowFocusChanged(tem);
        if (tem) telaCheia();
    }

    @SuppressWarnings("deprecation")
    private void telaCheia() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    private final class Cliente extends WebViewClient {
        /** Tudo sai de dentro do aplicativo; o jogo não busca nada na internet. */
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            String esquema = u.getScheme();
            if ("data".equals(esquema) || "blob".equals(esquema)) return null;
            try {
                if (CASA.equals(u.getHost())) {
                    if ("/abertura.html".equals(u.getPath())) return pagina(getAssets().open("abertura.html"));
                    if ("/jogo.html".equals(u.getPath())) return pagina(atualiza.abre());
                }
            } catch (IOException e) {
                Log.e("Ilha", "Não abriu " + u, e);
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Nao existe", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        private WebResourceResponse pagina(InputStream dados) {
            return new WebResourceResponse("text/html", "utf-8", 200, "OK", Collections.singletonMap("Cache-Control", "no-store"), dados);
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
            return !CASA.equals(q.getUrl().getHost()); // o jogo só anda dentro dele mesmo
        }

        @Override
        public void onPageFinished(WebView v, String url) {
            if (!url.startsWith(ABERTURA) || fila.isShutdown()) return;
            if (avisaQueda) {
                avisaQueda = false;
                mostra(aviso("A ilha ficou pesada para o celular agora. Feche outros aplicativos e tente de novo."));
            } else fila.execute(Jogo.this::procura);
        }

        /** O Android fechou a página por falta de memória: monta outra em vez de fechar o aplicativo. */
        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            if (v == web && !isDestroyed()) {
                long agora = SystemClock.elapsedRealtime();
                avisaQueda = queda > 0 && agora - queda < LACO;
                queda = agora;
                if (naFrente) montaTela();
                else remonta = true; // lá atrás não adianta: monta quando a pessoa voltar
            }
            ((ViewGroup) getWindow().getDecorView().findViewById(android.R.id.content)).removeView(v);
            v.destroy();
            return true;
        }
    }
}
