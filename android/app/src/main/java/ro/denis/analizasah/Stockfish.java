package ro.denis.analizasah;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Consumer;

/** Procesul Stockfish: linii UCI într-o parte și în alta. */
class Stockfish {
    private final ExecutorService scrie = Executors.newSingleThreadExecutor();
    private final CountDownLatch pornit = new CountDownLatch(1); // comenzile venite mai devreme așteaptă în rând
    private volatile Process proces;
    private volatile boolean oprit;

    Stockfish(String cale, Consumer<String> iese, Consumer<String> cade) {
        new Thread(() -> {
            try {
                proces = new ProcessBuilder(cale).redirectErrorStream(true).start();
                if (oprit) { proces.destroy(); return; }
                pornit.countDown();
                BufferedReader r = new BufferedReader(new InputStreamReader(proces.getInputStream(), StandardCharsets.UTF_8));
                StringBuilder b = new StringBuilder();
                for (String l; (l = r.readLine()) != null; ) {
                    b.append(l).append('\n');
                    // trimitem la grămadă cât timp motorul mai are de spus; puntea spre pagină e scumpă
                    if (!r.ready() || b.length() > 8000) { iese.accept(b.toString()); b.setLength(0); }
                }
                if (!oprit) cade.accept("The engine stopped.");
            } catch (IOException e) {
                pornit.countDown();
                if (!oprit) cade.accept("The engine did not start: " + e.getMessage());
            }
        }, "stockfish").start();
    }

    void trimite(String linie) {
        if (oprit) return;
        scrie.execute(() -> {
            try {
                pornit.await();
                if (proces == null) return;
                OutputStream o = proces.getOutputStream();
                o.write((linie + "\n").getBytes(StandardCharsets.UTF_8));
                o.flush();
            } catch (IOException | InterruptedException e) { /* citirea anunță că procesul a căzut */ }
        });
    }
    void opreste() {
        oprit = true;
        pornit.countDown();
        if (proces != null) proces.destroy();
        scrie.shutdownNow();
    }
}
