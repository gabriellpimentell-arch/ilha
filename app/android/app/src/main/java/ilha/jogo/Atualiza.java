package ilha.jogo;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.zip.GZIPInputStream;

/** Procura, baixa e guarda a versão mais nova do jogo. A mesma lógica de app/pc/atualiza.js: mudou aqui, mude lá. */
final class Atualiza {
    private static final int ESPERA = 8000;    // ms para o GitHub responder; depois disso, joga a versão guardada
    private static final int PARADO = 20000;   // ms sem chegar nada no meio do download
    private static final long TETO = 300L * 1024 * 1024;

    private static final long ESPACO = 100L * 1024 * 1024; // o pacote, o jogo novo e o velho, todos ao mesmo tempo

    interface Progresso { void parte(double p); }

    static final class SemEspaco extends IOException { }

    /** A ficha publicada pelo GitHub (tools/publica.mjs). */
    static final class Ficha {
        final String versao, data, arquivo, sha256;
        final long tamanho;

        Ficha(String json) throws IOException {
            try {
                JSONObject o = new JSONObject(json);
                versao = o.optString("versao");
                data = o.optString("data");
                arquivo = o.getString("arquivo");
                sha256 = o.getString("sha256");
                tamanho = o.getLong("tamanho");
            } catch (JSONException e) {
                throw new IOException("ficha de versão inválida", e);
            }
            if (!arquivo.matches("jogo-[0-9a-f]{12}\\.html\\.gz") || !sha256.matches("[0-9a-f]{64}") || tamanho <= 0 || tamanho > TETO) {
                throw new IOException("ficha de versão inválida");
            }
        }

        String local() { return arquivo.substring(0, arquivo.length() - 3); }

        /** bytes = tamanho do jogo já aberto. */
        String json(long bytes) {
            try {
                return new JSONObject().put("versao", versao).put("data", data).put("arquivo", arquivo)
                        .put("sha256", sha256).put("tamanho", tamanho).put("bytes", bytes).toString();
            } catch (JSONException e) {
                throw new IllegalStateException(e);
            }
        }
    }

    private final String fonte;
    private final File pasta;

    Atualiza(String fonte, File pasta) {
        this.fonte = fonte;
        this.pasta = pasta;
    }

    /** O jogo guardado neste aparelho, ou null. */
    Ficha guardado() {
        try (InputStream in = new FileInputStream(new File(pasta, "atual.json"))) {
            String json = texto(in);
            Ficha f = new Ficha(json);
            // O tamanho confere? Se a bateria acabou no meio da gravação, baixa de novo.
            return new File(pasta, f.local()).length() == new JSONObject(json).getLong("bytes") ? f : null;
        } catch (IOException | JSONException e) {
            return null;
        }
    }

    InputStream abre() throws IOException {
        Ficha f = guardado();
        if (f == null) throw new IOException("nenhum jogo guardado");
        return new FileInputStream(new File(pasta, f.local()));
    }

    /** Pergunta ao GitHub qual é a versão de agora. */
    Ficha publicada() throws IOException {
        HttpURLConnection c = pede("versao.json", ESPERA);
        try (InputStream in = c.getInputStream()) {
            return new Ficha(texto(in));
        } finally {
            c.disconnect();
        }
    }

    /** Baixa, confere e só então troca o jogo guardado: se algo falhar no meio, o antigo continua valendo. */
    void baixa(Ficha f, Progresso progresso) throws IOException {
        if (!pasta.isDirectory() && !pasta.mkdirs()) throw new IOException("sem lugar para guardar");
        limpa();
        if (pasta.getUsableSpace() < ESPACO) throw new SemEspaco();
        try {
            baixaMesmo(f, progresso);
        } finally {
            limpa();
        }
    }

    /** Apaga tudo o que não é o jogo guardado: versões velhas e restos de um download que parou no meio. */
    private void limpa() {
        Ficha f = guardado();
        File[] tudo = pasta.listFiles();
        if (tudo == null) return;
        for (File x : tudo) {
            if (f == null || !x.getName().equals(f.local()) && !x.getName().equals("atual.json")) x.delete();
        }
    }

    private void baixaMesmo(Ficha f, Progresso progresso) throws IOException {
        File gz = new File(pasta, "baixando.gz");
        MessageDigest conta;
        try {
            conta = MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
        HttpURLConnection c = pede(f.arquivo, PARADO);
        try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(gz)) {
            byte[] b = new byte[1 << 16];
            long veio = 0;
            for (int n; (n = in.read(b)) > 0; ) {
                veio += n;
                if (veio > f.tamanho) throw new IOException("download maior que o esperado");
                conta.update(b, 0, n);
                out.write(b, 0, n);
                progresso.parte((double) veio / f.tamanho);
            }
        } finally {
            c.disconnect();
        }
        StringBuilder hex = new StringBuilder();
        for (byte x : conta.digest()) hex.append(String.format("%02x", x));
        if (!hex.toString().equals(f.sha256)) throw new IOException("download estragado");

        File novo = new File(pasta, "jogo.novo");
        long total = 0;
        try (InputStream in = new GZIPInputStream(new FileInputStream(gz), 1 << 16); FileOutputStream out = new FileOutputStream(novo)) {
            byte[] b = new byte[1 << 16];
            for (int n; (n = in.read(b)) > 0; ) {
                if ((total += n) > TETO) throw new IOException("jogo grande demais");
                out.write(b, 0, n);
            }
            out.getFD().sync(); // no disco de verdade antes de valer
        }
        Files.move(novo.toPath(), new File(pasta, f.local()).toPath(), StandardCopyOption.REPLACE_EXISTING);
        grava(new File(pasta, "atual.json"), f.json(total));
    }

    /** Troca de uma vez só: nunca deixa um arquivo pela metade com o nome certo. */
    static void grava(File destino, String texto) throws IOException {
        File novo = new File(destino.getPath() + ".novo");
        try (FileOutputStream out = new FileOutputStream(novo)) {
            out.write(texto.getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        }
        Files.move(novo.toPath(), destino.toPath(), StandardCopyOption.REPLACE_EXISTING);
    }

    private HttpURLConnection pede(String nome, int leitura) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(fonte + nome).openConnection(); // segue o desvio do GitHub sozinho
        c.setConnectTimeout(ESPERA);
        c.setReadTimeout(leitura);
        c.setUseCaches(false);
        c.setRequestProperty("Accept-Encoding", "identity");
        if (c.getResponseCode() != 200) {
            int codigo = c.getResponseCode();
            c.disconnect();
            throw new IOException(nome + ": " + codigo);
        }
        return c;
    }

    private static String texto(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] b = new byte[4096];
        for (int n; (n = in.read(b)) > 0; ) {
            out.write(b, 0, n);
            if (out.size() > 65536) throw new IOException("ficha grande demais");
        }
        return out.toString("UTF-8");
    }
}
