import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.jar.JarFile;

/**
 * The libraries of a development build. The plugin's class loader was made with the jars of the build the IDE loaded,
 * so one a later build depends on is put on its class path before any class that uses it is defined.
 */
final class HotSwapLibraries {
  /** The entry of the plugin's jar that lists them, one path a line (`host/build.gradle.kts`). */
  static final String LIST = "intellij-svelte-libraries.txt";

  private HotSwapLibraries() {
  }

  /** Adds the jars `built` lists that the loader holds none of that name of, and answers how many. */
  static int add(ClassLoader loader, Path built) throws IOException, ReflectiveOperationException {
    List<Path> listed = listedIn(built);
    if (listed.isEmpty()) {
      return 0;
    }
    // The IDE's `UrlClassLoader`, which the agent cannot name: it is not on the agent's class path
    var classPath = loader.getClass().getMethod("getClassPath").invoke(loader);
    var held = (List<?>) classPath.getClass().getMethod("getFiles").invoke(classPath);
    List<String> names = held.stream().map(file -> String.valueOf(((Path) file).getFileName())).toList();
    List<Path> added = listed.stream().filter(file -> !names.contains(String.valueOf(file.getFileName()))).toList();
    if (!added.isEmpty()) {
      classPath.getClass().getMethod("addFiles", java.util.Collection.class).invoke(classPath, added);
    }
    return added.size();
  }

  private static List<Path> listedIn(Path built) throws IOException {
    List<Path> listed = new ArrayList<>();
    try (JarFile file = new JarFile(built.toFile())) {
      var entry = file.getEntry(LIST);
      if (entry == null) {
        return listed;
      }
      try (var stream = file.getInputStream(entry)) {
        new String(stream.readAllBytes(), StandardCharsets.UTF_8)
          .lines()
          .filter(line -> !line.isBlank())
          .forEach(line -> listed.add(Path.of(line)));
      }
    }
    return listed;
  }
}
