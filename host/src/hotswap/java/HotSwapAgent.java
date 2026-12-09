import java.io.IOException;
import java.lang.instrument.ClassDefinition;
import java.lang.instrument.Instrumentation;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.nio.channels.FileChannel;
import java.nio.channels.FileLock;
import java.nio.channels.OverlappingFileLockException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.nio.file.attribute.FileTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.jar.JarFile;
import java.util.regex.Matcher;
import java.util.regex.Pattern;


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
  // The refusal codes `dev` reads (`host/failure.rs`)
  private static final String REDEFINITION_UNSUPPORTED = "redefinitionUnsupported";
  private static final String PLUGIN_NOT_LOADED = "pluginNotLoaded";
  private static final String REFLECTION_DENIED = "reflectionDenied";
  private static final long INTERVAL_MILLISECONDS = 500;
  /** The argument of a second process of the same plugin, the frontend of split mode: {@code follow:<exchange>}. */
  private static final String FOLLOW = "follow:";

  private static final Pattern INSTANCE = Pattern.compile("instanceId=([0-9]+)");

  /** Held until the JVM exits; the operating system releases them then, even after a crash. */
  private static final List<FileLock> OWNED = new CopyOnWriteArrayList<>();

  private HotSwapAgent() {}

  /** An exception out of here would stop the IDE's JVM from starting, so none leaves. */
  public static void premain(String argument, Instrumentation instrumentation) {
    try {
      boolean isFollower = argument.startsWith(FOLLOW);
      Path folder = isFollower ? follow(Path.of(argument.substring(FOLLOW.length()))) : Path.of(argument);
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

  /**
   * Gives the second process an exchange folder of its own inside the first's, kept up to date with what `dev` hands
   * that one: each process then swaps its own classes and answers for itself.
   */
  private static Path follow(Path source) throws IOException {
    Path own = Files.createDirectories(source.resolve("frontend"));
    String plugins = System.getProperty("idea.plugins.path");
    Thread mirror = new Thread(() -> {
      while (true) {
        try {
          mirror(source, own, plugins == null ? null : Path.of(plugins));
          Thread.sleep(INTERVAL_MILLISECONDS);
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
    Path installed = installedJar(source);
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
        Thread.sleep(INTERVAL_MILLISECONDS);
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
        Thread.sleep(INTERVAL_MILLISECONDS);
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
      Path installed = installedJar(folder);
      boolean isNewer = installed != null && Files.exists(next)
        && Files.getLastModifiedTime(next).compareTo(Files.getLastModifiedTime(installed)) > 0;
      if (isNewer) {
        Files.copy(next, installed, StandardCopyOption.REPLACE_EXISTING);
      }
    } catch (IOException error) {
      System.err.println("intellij-svelte hotswap: could not install: " + error);
    }
  }

  private static Path installedJar(Path folder) throws IOException {
    Path file = folder.resolve("installed.txt");
    if (!Files.exists(file)) {
      return null;
    }
    Path jar = Path.of(Files.readString(file, StandardCharsets.UTF_8).trim());
    return Files.exists(jar) ? jar : null;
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
          Path installed = installedJar(folder);
          if (installed != null) {
            running = classesOf(installed);
            seen = Files.exists(next) ? Files.getLastModifiedTime(next) : null;
          }
        } else if (Files.exists(next) && !Files.getLastModifiedTime(next).equals(seen)) {
          seen = Files.getLastModifiedTime(next);
          Map<String, byte[]> built = classesOf(next);
          String answer;
          try {
            answer = "ok " + swap(instrumentation, pluginFolderOf(folder), running, built, next);
          } catch (Refusal refusal) {
            answer = "failed " + refusal.getMessage();
          } catch (Throwable error) {
            answer = "failed redefinitionFailed " + error;
          }
          running = built;
          Files.writeString(folder.resolve("result.txt"), seen.toMillis() + " " + answer);
        }
        Thread.sleep(INTERVAL_MILLISECONDS);
      } catch (InterruptedException stopped) {
        return;
      } catch (Exception error) {
        System.err.println("intellij-svelte hotswap: " + error);
        try {
          Thread.sleep(INTERVAL_MILLISECONDS);
        } catch (InterruptedException stopped) {
          return;
        }
      }
    }
  }

  private static Map<String, byte[]> classesOf(Path jar) throws IOException {
    Map<String, byte[]> classes = new HashMap<>();
    try (JarFile file = new JarFile(jar.toFile())) {
      var entries = file.entries();
      while (entries.hasMoreElements()) {
        var entry = entries.nextElement();
        String name = entry.getName();
        if (name.endsWith(".class")) {
          try (var stream = file.getInputStream(entry)) {
            classes.put(name.substring(0, name.length() - ".class".length()).replace('/', '.'), stream.readAllBytes());
          }
        }
      }
    }
    return classes;
  }

  /** Why nothing was swapped: a reason `dev` knows (`host/failure.rs`), then what was seen. */
  private static final class Refusal extends Exception {
    Refusal(String reason, String detail) {
      super(reason + " " + detail);
    }
  }

  /** The number the IDE gives each plugin class loader, which grows with every load; zero for any other loader. */
  private static long instanceOf(ClassLoader loader) {
    Matcher matcher = INSTANCE.matcher(String.valueOf(loader));
    return matcher.find() ? Long.parseLong(matcher.group(1)) : 0;
  }

  /** {@code ClassLoader.defineClass}, opened to this agent: it defines a class into the plugin's own loader. */
  private static Method defineClassOf(Instrumentation instrumentation) throws NoSuchMethodException {
    instrumentation.redefineModule(
      ClassLoader.class.getModule(),
      Set.of(),
      Map.of(),
      Map.of("java.lang", Set.of(HotSwapAgent.class.getModule())),
      Set.of(),
      Map.of()
    );
    Method define = ClassLoader.class.getDeclaredMethod("defineClass", String.class, byte[].class, int.class, int.class);
    define.setAccessible(true);
    return define;
  }

  /** The folder of the plugin this exchange is about: its jar is in the folder's {@code lib}. */
  private static Path pluginFolderOf(Path exchange) throws IOException {
    Path jar = installedJar(exchange);
    return jar == null ? null : jar.getParent().getParent();
  }

  /**
   * Whether a loader is that of the plugin in a folder. Every plugin of this framework holds classes of the same names,
   * so a name alone would pick another's.
   */
  static boolean loads(ClassLoader loader, Path pluginFolder) {
    if (loader == null || pluginFolder == null) {
      return false;
    }
    try {
      Object descriptor = loader.getClass().getMethod("getPluginDescriptor").invoke(loader);
      Method pathOf = Class.forName("com.intellij.openapi.extensions.PluginDescriptor", false, loader)
        .getMethod("getPluginPath");
      return Files.isSameFile((Path) pathOf.invoke(descriptor), pluginFolder);
    } catch (ReflectiveOperationException | IOException notOurs) {
      return false;
    }
  }

  /**
   * Defines into the plugin's loader the classes it has not loaded that are new or changed (the jar the IDE opened
   * still holds the old bytes a later load would read), then redefines the changed loaded ones at once. A class whose
   * new supertype is defined later is tried again in the next pass; one the loader read meanwhile is redefined.
   */
  private static String swap(
    Instrumentation instrumentation,
    Path pluginFolder,
    Map<String, byte[]> running,
    Map<String, byte[]> built,
    Path jar
  ) throws Exception {
    if (!instrumentation.isRedefineClassesSupported()) {
      throw new Refusal(REDEFINITION_UNSUPPORTED, System.getProperty("java.vm.version"));
    }
    Map<String, List<Class<?>>> loaded = new HashMap<>();
    Class<?>[] all = instrumentation.getAllLoadedClasses();
    // A reload can leave the previous class loader behind; only the newest copy of the plugin is brought up to date
    long newest = 0;
    for (Class<?> type : all) {
      if (built.containsKey(type.getName()) && loads(type.getClassLoader(), pluginFolder)) {
        newest = Math.max(newest, instanceOf(type.getClassLoader()));
      }
    }
    ClassLoader pluginLoader = null;
    for (Class<?> type : all) {
      boolean isOwn = built.containsKey(type.getName()) && loads(type.getClassLoader(), pluginFolder);
      if (isOwn && instanceOf(type.getClassLoader()) == newest) {
        loaded.computeIfAbsent(type.getName(), name -> new ArrayList<>()).add(type);
        pluginLoader = type.getClassLoader();
      }
    }
    if (pluginLoader == null) {
      throw new Refusal(PLUGIN_NOT_LOADED, "no class of the plugin is loaded");
    }
    List<String> pending = new ArrayList<>();
    for (var entry : built.entrySet()) {
      boolean isUnchanged = Arrays.equals(running.get(entry.getKey()), entry.getValue());
      if (!loaded.containsKey(entry.getKey()) && !isUnchanged) {
        pending.add(entry.getKey());
      }
    }
    // Everything that can be asked is asked before the first class is defined
    for (var entry : loaded.entrySet()) {
      for (Class<?> type : entry.getValue()) {
        if (!instrumentation.isModifiableClass(type)) {
          throw new Refusal(REDEFINITION_UNSUPPORTED, type.getName() + " cannot be modified");
        }
      }
    }
    Method define;
    try {
      define = defineClassOf(instrumentation);
    } catch (Throwable error) {
      throw new Refusal(REFLECTION_DENIED, String.valueOf(error));
    }
    // A new class may extend one of a library the plugin did not have
    int libraries = HotSwapLibraries.add(pluginLoader, jar);
    int added = 0;
    boolean isProgressing = true;
    while (!pending.isEmpty() && isProgressing) {
      List<String> retry = new ArrayList<>();
      for (String name : pending) {
        byte[] bytes = built.get(name);
        try {
          define.invoke(pluginLoader, name, bytes, 0, bytes.length);
          added++;
        } catch (InvocationTargetException failure) {
          boolean isMissingSupertype = failure.getCause() instanceof NoClassDefFoundError;
          if (isMissingSupertype) {
            retry.add(name);
          } else {
            // Read by the loader while a subclass was defined: it is loaded now, so it is redefined below
            loaded.put(name, List.of(Class.forName(name, false, pluginLoader)));
          }
        }
      }
      isProgressing = retry.size() < pending.size();
      pending = retry;
    }
    if (!pending.isEmpty()) {
      throw new IllegalStateException("could not define " + pending);
    }
    List<ClassDefinition> changed = new ArrayList<>();
    for (var entry : loaded.entrySet()) {
      byte[] before = running.get(entry.getKey());
      byte[] after = built.get(entry.getKey());
      // A class unknown before but loaded came from a jar the IDE reloaded since: it is brought up to date too
      if (!Arrays.equals(before, after)) {
        for (Class<?> type : entry.getValue()) {
          changed.add(new ClassDefinition(type, after));
        }
      }
    }
    if (!changed.isEmpty()) {
      instrumentation.redefineClasses(changed.toArray(ClassDefinition[]::new));
    }
    String said = "redefined=" + changed.size() + " added=" + added;
    return libraries == 0 ? said : said + " libraries=" + libraries;
  }
}
