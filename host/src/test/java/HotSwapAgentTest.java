import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.intellij.openapi.extensions.PluginDescriptor;
import java.io.IOException;
import java.lang.reflect.Proxy;
import java.nio.file.Files;
import java.nio.file.Path;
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
    assertTrue(HotSwapAgent.loads(new FakeLoader(own), own));
    assertFalse(HotSwapAgent.loads(new FakeLoader(other), own));
    assertFalse(HotSwapAgent.loads(ClassLoader.getSystemClassLoader(), own));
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

    HotSwapAgent.mirror(source, own, root.resolve("frontend"));

    assertEquals(mine.toString(), Files.readString(own.resolve("installed.txt")));
    assertEquals("new", Files.readString(own.resolve("next.jar")));
  }
}
