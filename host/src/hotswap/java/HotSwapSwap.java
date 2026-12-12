import java.io.IOException;
import java.lang.instrument.ClassDefinition;
import java.lang.instrument.Instrumentation;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.jar.JarFile;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Brings the classes of a rebuilt jar into the running plugin: it defines the new ones into the plugin's own loader and
 * redefines the loaded ones that changed. Only method bodies change in a loaded class (`jvm/classes/hold.rs`).
 */
final class HotSwapSwap {
  // The refusal codes `dev` reads (`host/failure.rs`)
  private static final String REDEFINITION_UNSUPPORTED = "redefinitionUnsupported";
  private static final String PLUGIN_NOT_LOADED = "pluginNotLoaded";
  private static final String REFLECTION_DENIED = "reflectionDenied";
  private static final Pattern INSTANCE = Pattern.compile("instanceId=([0-9]+)");

  private HotSwapSwap() {}

  static Map<String, byte[]> classesOf(Path jar) throws IOException {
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
  static final class Refusal extends Exception {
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
      Map.of("java.lang", Set.of(HotSwapSwap.class.getModule())),
      Set.of(),
      Map.of()
    );
    Method define = ClassLoader.class.getDeclaredMethod("defineClass", String.class, byte[].class, int.class, int.class);
    define.setAccessible(true);
    return define;
  }

  /** The folder of the plugin this exchange is about: its jar is in the folder's {@code lib}. */
  static Path pluginFolderOf(Path exchange) throws IOException {
    Path jar = HotSwapExchange.installedJar(exchange);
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
  static String swap(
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
      if (!loaded.containsKey(entry.getKey()) && isPending(isUnchanged, isInJar(pluginLoader, entry.getKey()))) {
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
    Map<String, String> missing = new LinkedHashMap<>();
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
            missing.put(name, String.valueOf(failure.getCause().getMessage()));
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
      throw new IllegalStateException("could not define " + pending + ", each missing a class: " + missing);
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

  /**
   * Whether a class no object has loaded yet is defined now. One the plugin's jar lacks (a class the rewrite made,
   * such as a moved method's) is defined even when an earlier build had it: that build may not have swapped, and
   * nothing else would ever define it.
   */
  static boolean isPending(boolean isUnchanged, boolean isInJar) {
    return !isUnchanged || !isInJar;
  }

  private static boolean isInJar(ClassLoader loader, String name) {
    return loader.getResource(name.replace('.', '/') + ".class") != null;
  }
}
