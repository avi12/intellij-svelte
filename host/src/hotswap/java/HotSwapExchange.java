import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

/** What every part of the agent reads from an exchange folder: the plugin's jar the IDE loads, and how often to look. */
final class HotSwapExchange {
  static final long INTERVAL_MILLISECONDS = 500;

  private HotSwapExchange() {}

  static Path installedJar(Path folder) throws IOException {
    Path file = folder.resolve("installed.txt");
    if (!Files.exists(file)) {
      return null;
    }
    Path jar = Path.of(Files.readString(file, StandardCharsets.UTF_8).trim());
    return Files.exists(jar) ? jar : null;
  }
}
