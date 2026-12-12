import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.intellij.openapi.extensions.PluginDescriptor;
import java.io.IOException;
import java.lang.reflect.Proxy;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.jar.JarEntry;
import java.util.jar.JarOutputStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** The agent is in the default package, so its test is too. */
class HotSwapAgentTest {
  /** As the IDE's plugin class loader answers; its `toString` carries no instance number, as on 2026.3. */
  public static final class FakeLoader extends ClassLoader {
    private final Path folder;

    FakeLoader(Path folder) {
      super(FakeLoader.class.getClassLoader());
      this.folder = folder;
    }

    public PluginDescriptor getPluginDescriptor() {
      return (PluginDescriptor) Proxy.newProxyInstance(
        getParent(),
        new Class<?>[] {PluginDescriptor.class},
        (proxy, method, arguments) -> method.getName().equals("getPluginPath") ? folder : null
      );
    }
  }

  @Test
  void onlyTheLoaderOfThePluginFolderIsItsOwn(@TempDir Path own, @TempDir Path other) {
    assertTrue(HotSwapSwap.loads(new FakeLoader(own), own));
    assertFalse(HotSwapSwap.loads(new FakeLoader(other), own));
    assertFalse(HotSwapSwap.loads(ClassLoader.getSystemClassLoader(), own));
  }

  /** The class path of the IDE's plugin class loader, as far as the agent asks it. */
  public static final class FakeClassPath {
    private final List<Path> files = new ArrayList<>();

    // Not a bare getter, which the rewritten test run would send its callers past
    public List<Path> getFiles() {
      return List.copyOf(files);
    }

    public void addFiles(Collection<Path> added) {
      files.addAll(added);
    }
  }

  public static final class LibraryLoader extends ClassLoader {
    private final FakeClassPath classPath = new FakeClassPath();

    public FakeClassPath getClassPath() {
      return classPath;
    }
  }

  @Test
  void aLibraryTheLoaderWasMadeWithoutIsAddedOnce(@TempDir Path root) throws Exception {
    LibraryLoader loader = new LibraryLoader();
    loader.getClassPath().addFiles(List.of(root.resolve("sandbox/held-1.jar")));
    Path built = root.resolve("next.jar");
    Path added = root.resolve("cache/added-2.jar");
    try (var jar = new JarOutputStream(Files.newOutputStream(built))) {
      jar.putNextEntry(new JarEntry(HotSwapLibraries.LIST));
      jar.write((root.resolve("cache/held-1.jar") + "\n" + added).getBytes(StandardCharsets.UTF_8));
    }

    assertEquals(1, HotSwapLibraries.add(loader, built));
    assertEquals(0, HotSwapLibraries.add(loader, built));
    assertEquals(List.of(root.resolve("sandbox/held-1.jar"), added), loader.getClassPath().getFiles());
  }

  @Test
  void aSecondProcessFollowsTheExchangeWithItsOwnCopyOfThePlugin(@TempDir Path root) throws IOException {
    Path source = Files.createDirectories(root.resolve("exchange"));
    Path own = Files.createDirectories(source.resolve("frontend"));
    Path installed = Files.createDirectories(root.resolve("host/plugin/lib")).resolve("plugin.jar");
    Path mine = Files.createDirectories(root.resolve("frontend/plugin/lib")).resolve("plugin.jar");
    Files.writeString(installed, "old");
    Files.writeString(mine, "old");
    Files.writeString(source.resolve("installed.txt"), installed.toString());
    Files.writeString(source.resolve("next.jar"), "new");

    HotSwapFollower.mirror(source, own, root.resolve("frontend"));

    assertEquals(mine.toString(), Files.readString(own.resolve("installed.txt")));
    assertEquals("new", Files.readString(own.resolve("next.jar")));
  }

  @Test
  void aBuildThatDidNotSwapIsNotWhatRuns() {
    Map<String, byte[]> running = Map.of("A", new byte[] {1});
    Map<String, byte[]> built = Map.of("A", new byte[] {2});

    assertSame(running, HotSwapAgent.runningAfter(running, built, false));
    assertSame(built, HotSwapAgent.runningAfter(running, built, true));
  }

  @Test
  void aGeneratedClassTheJarLacksIsDefinedEvenWhenUnchanged() {
    assertTrue(HotSwapSwap.isPending(true, false));
    assertTrue(HotSwapSwap.isPending(false, true));
    assertFalse(HotSwapSwap.isPending(true, true));
  }
}
