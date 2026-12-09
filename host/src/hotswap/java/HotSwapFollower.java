import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

/** The second process of the same plugin, the frontend of split mode: it mirrors what `dev` hands the first. */
final class HotSwapFollower {
  private HotSwapFollower() {}

  /**
   * Gives the second process an exchange folder of its own inside the first's, kept up to date with what `dev` hands
   * that one: each process then swaps its own classes and answers for itself.
   */
  static Path follow(Path source) throws IOException {
    Path own = Files.createDirectories(source.resolve("frontend"));
    String plugins = System.getProperty("idea.plugins.path");
    Thread mirror = new Thread(() -> {
      while (true) {
        try {
          mirror(source, own, plugins == null ? null : Path.of(plugins));
          Thread.sleep(HotSwapExchange.INTERVAL_MILLISECONDS);
        } catch (InterruptedException stopped) {
          return;
        } catch (IOException error) {
          System.err.println("intellij-svelte hotswap: " + error);
        }
      }
    }, "intellij-svelte-hotswap-follow");
    mirror.setDaemon(true);
    mirror.start();
    return own;
  }

  /** Names the same plugin's jar among this process's plugins, then copies the handed jar when it is newer. */
  static void mirror(Path source, Path own, Path plugins) throws IOException {
    Path installed = HotSwapExchange.installedJar(source);
    if (installed != null) {
      Path folder = installed.getParent().getParent();
      Path mine = plugins == null ? installed
        : plugins.resolve(folder.getFileName()).resolve("lib").resolve(installed.getFileName());
      Path jar = Files.exists(mine) ? mine : installed;
      Files.writeString(own.resolve("installed.txt"), jar.toString(), StandardCharsets.UTF_8);
    }
    Path handed = source.resolve("next.jar");
    Path copy = own.resolve("next.jar");
    boolean isNewer = Files.exists(handed)
      && (!Files.exists(copy) || Files.getLastModifiedTime(handed).compareTo(Files.getLastModifiedTime(copy)) > 0);
    if (isNewer) {
      Path whole = own.resolve("next.jar.tmp");
      Files.copy(handed, whole, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.COPY_ATTRIBUTES);
      Files.move(whole, copy, StandardCopyOption.REPLACE_EXISTING);
    }
  }
}
