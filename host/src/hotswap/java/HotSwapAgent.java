import java.io.IOException;
import java.lang.instrument.Instrumentation;
import java.nio.channels.FileChannel;
import java.nio.channels.FileLock;
import java.nio.channels.OverlappingFileLockException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.nio.file.attribute.FileTime;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CopyOnWriteArrayList;


/**
 * Swaps a plugin's rebuilt classes into the running JVM, so the IDE never unloads the plugin. It opens no port: it
 * only reads the jar a development run leaves in one folder, and answers in a file beside it.
 *
 * <p>Argument: {@code <exchange folder>}. In it: {@code installed.txt} (the path of the plugin's jar the IDE loads),
 * {@code next.jar} (written by `dev`), {@code result.txt} (this agent's answer) and {@code alive} (touched while it
 * watches).
 *
 * <p>In the test IDE ({@code intellij.svelte.testIde}) it also holds {@code ide.lock} of that folder while the IDE
 * runs, and watches the exchange folder of every plugin that joins later, each named by the first line of a file in
 * {@code guests} (`jvm/attach/test_ide.rs`).
 *
 * <p>Only the JVM holding {@code owner.lock} acts. Launching the IDE while it runs starts a second JVM with the same
 * options, which only hands its arguments over; writing the plugin's jar from there would change it under the running
 * IDE. An IDE reopened while the closed one is still exiting finds the lock taken for a moment, so it waits for it and
 * then watches, without installing: its plugin may be loaded by then.
 *
 * <p>Only method bodies change in a loaded class: a reshaped one arrives under a new name (`jvm/classes/hold.rs`).
 * The JVM is never started with enhanced class redefinition, which has crashed the IDE.
 */
public final class HotSwapAgent {
  /** The argument of a second process of the same plugin, the frontend of split mode: {@code follow:<exchange>}. */
  private static final String FOLLOW = "follow:";

  /** Held until the JVM exits; the operating system releases them then, even after a crash. */
  private static final List<FileLock> OWNED = new CopyOnWriteArrayList<>();

  private HotSwapAgent() {}

  /** An exception out of here would stop the IDE's JVM from starting, so none leaves. */
  public static void premain(String argument, Instrumentation instrumentation) {
    try {
      boolean isFollower = argument.startsWith(FOLLOW);
      Path folder = isFollower ? HotSwapFollower.follow(Path.of(argument.substring(FOLLOW.length()))) : Path.of(argument);
      start(folder, instrumentation);
    } catch (Throwable error) {
      System.err.println("intellij-svelte hotswap: did not start: " + error);
      try {
        Files.writeString(Path.of(argument).resolve("failed.txt"), String.valueOf(error));
      } catch (Throwable unwritten) {
        System.err.println("intellij-svelte hotswap: " + unwritten);
      }
    }
  }

  private static void start(Path folder, Instrumentation instrumentation) throws IOException {
    boolean isOwner = own(folder);
    if (isOwner) {
      Files.deleteIfExists(folder.resolve("failed.txt"));
      install(folder);
    }
    Thread watcher = new Thread(() -> {
      if (isOwner || awaitOwnership(folder)) {
        watch(folder, instrumentation);
      }
    }, "intellij-svelte-hotswap");
    watcher.setDaemon(true);
    watcher.start();
    String testIde = System.getProperty("intellij.svelte.testIde");
    if (isOwner && testIde != null) {
      host(Path.of(testIde), instrumentation);
    }
  }

  private static void host(Path testIde, Instrumentation instrumentation) throws IOException {
    if (!lock(testIde, "ide.lock")) {
      return;
    }
    Path guests = Files.createDirectories(testIde.resolve("guests"));
    // Left by the IDE that ran before: its plugins are not loaded in this one
    try (var left = Files.newDirectoryStream(guests)) {
      for (Path file : left) {
        Files.delete(file);
      }
    }
    Thread welcome = new Thread(() -> welcome(guests, instrumentation), "intellij-svelte-hotswap-guests");
    welcome.setDaemon(true);
    welcome.start();
  }

  private static void welcome(Path guests, Instrumentation instrumentation) {
    Set<Path> watched = new HashSet<>();
    while (true) {
      try {
        try (var files = Files.newDirectoryStream(guests)) {
          for (Path file : files) {
            List<String> lines = Files.readAllLines(file, StandardCharsets.UTF_8);
            Path exchange = lines.isEmpty() ? null : Path.of(lines.get(0));
            if (exchange != null && !watched.contains(exchange) && own(exchange)) {
              watched.add(exchange);
              Thread watcher = new Thread(() -> watch(exchange, instrumentation), "intellij-svelte-hotswap-guest");
              watcher.setDaemon(true);
              watcher.start();
            }
          }
        }
        Thread.sleep(HotSwapExchange.INTERVAL_MILLISECONDS);
      } catch (InterruptedException stopped) {
        return;
      } catch (Exception error) {
        System.err.println("intellij-svelte hotswap: " + error);
        return;
      }
    }
  }

  private static boolean awaitOwnership(Path folder) {
    while (!own(folder)) {
      try {
        Thread.sleep(HotSwapExchange.INTERVAL_MILLISECONDS);
      } catch (InterruptedException stopped) {
        return false;
      }
    }
    return true;
  }

  private static boolean own(Path folder) {
    return lock(folder, "owner.lock");
  }

  private static boolean lock(Path folder, String name) {
    try {
      Files.createDirectories(folder);
      FileChannel channel =
        FileChannel.open(folder.resolve(name), StandardOpenOption.CREATE, StandardOpenOption.WRITE);
      FileLock taken = channel.tryLock();
      if (taken == null) {
        channel.close();
        return false;
      }
      OWNED.add(taken);
      return true;
    } catch (IOException | OverlappingFileLockException error) {
      System.err.println("intellij-svelte hotswap: could not take the lock: " + error);
      return false;
    }
  }

  /** Before the IDE loads the plugin: the classes swapped in earlier become the ones it starts with. */
  private static void install(Path folder) {
    try {
      Path next = folder.resolve("next.jar");
      Path installed = HotSwapExchange.installedJar(folder);
      boolean isNewer = installed != null && Files.exists(next)
        && Files.getLastModifiedTime(next).compareTo(Files.getLastModifiedTime(installed)) > 0;
      if (isNewer) {
        Files.copy(next, installed, StandardCopyOption.REPLACE_EXISTING);
      }
    } catch (IOException error) {
      System.err.println("intellij-svelte hotswap: could not install: " + error);
    }
  }

  /**
   * The classes the JVM runs once a build was tried. A build that did not swap is not what runs: the next one is
   * compared with the classes that do, so a class this one left out (a supertype unchanged since the last build that
   * did swap) is defined then.
   */
  static Map<String, byte[]> runningAfter(Map<String, byte[]> running, Map<String, byte[]> built, boolean isSwapped) {
    return isSwapped ? built : running;
  }

  private static void watch(Path folder, Instrumentation instrumentation) {
    Path next = folder.resolve("next.jar");
    Map<String, byte[]> running = null;
    FileTime seen = null;
    while (true) {
      try {
        Files.createDirectories(folder);
        Files.writeString(folder.resolve("alive"), Long.toString(System.currentTimeMillis()));
        if (running == null) {
          Path installed = HotSwapExchange.installedJar(folder);
          if (installed != null) {
            running = HotSwapSwap.classesOf(installed);
            seen = Files.exists(next) ? Files.getLastModifiedTime(next) : null;
          }
        } else if (Files.exists(next) && !Files.getLastModifiedTime(next).equals(seen)) {
          seen = Files.getLastModifiedTime(next);
          Map<String, byte[]> built = HotSwapSwap.classesOf(next);
          String answer;
          boolean isSwapped = false;
          try {
            answer = "ok " + HotSwapSwap.swap(instrumentation, HotSwapSwap.pluginFolderOf(folder), running, built, next);
            isSwapped = true;
          } catch (HotSwapSwap.Refusal refusal) {
            answer = "failed " + refusal.getMessage();
          } catch (Throwable error) {
            answer = "failed redefinitionFailed " + error;
          }
          running = runningAfter(running, built, isSwapped);
          Files.writeString(folder.resolve("result.txt"), seen.toMillis() + " " + answer);
        }
        Thread.sleep(HotSwapExchange.INTERVAL_MILLISECONDS);
      } catch (InterruptedException stopped) {
        return;
      } catch (Exception error) {
        System.err.println("intellij-svelte hotswap: " + error);
        try {
          Thread.sleep(HotSwapExchange.INTERVAL_MILLISECONDS);
        } catch (InterruptedException stopped) {
          return;
        }
      }
    }
  }
}
