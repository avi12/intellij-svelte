package com.avi12.intellijsvelte.dev.hot

import com.sun.tools.attach.VirtualMachine
import java.io.IOException
import java.lang.instrument.ClassDefinition
import java.lang.instrument.Instrumentation
import java.lang.management.ManagementFactory
import java.net.URI
import java.nio.file.Files
import java.nio.file.Path
import java.util.jar.Attributes
import java.util.jar.JarEntry
import java.util.jar.JarInputStream
import java.util.jar.JarOutputStream
import java.util.jar.Manifest
import javax.tools.ToolProvider
import kotlin.io.path.createDirectories
import kotlin.io.path.inputStream
import kotlin.io.path.outputStream
import kotlin.io.path.writeText

private const val CLASS_SUFFIX = ".class"
private const val ATTACH_ATTEMPTS = 3
private const val WAKE_LINE = "wake "

/** Where the classes the test sources extend from were loaded: the tests' own folder, as built or as rewritten. */
private val sourcesClassPath by lazy {
  // The platform's class loader gives no code source: the folder is where the class file sits, less its package
  val entry = PlatformBase::class.java.name.replace('.', '/') + CLASS_SUFFIX
  val found = checkNotNull(PlatformBase::class.java.classLoader.getResource(entry))
  // The rewritten run loads it from the rewritten jar
  val isPacked = found.protocol == "jar"
  if (isPacked) {
    return@lazy Path.of(URI(found.path.substringBefore("!/"))).toString()
  }
  generateSequence(Path.of(found.toURI())) { it.parent }.elementAt(entry.count { it == '/' } + 1).toString()
}

private fun classesIn(jar: Path): Map<String, ByteArray> =
  JarInputStream(jar.inputStream()).use { stream ->
    generateSequence { stream.nextJarEntry }
      .filter { it.name.endsWith(CLASS_SUFFIX) }
      .associate { it.name.removeSuffix(CLASS_SUFFIX).replace('/', '.') to stream.readBytes() }
  }

/**
 * Attaching to the JVM's own pid goes through a named pipe the attach listener answers on, and under load (a build
 * running beside the tests) that listener sometimes closes it unanswered: an `EOFException` from `loadAgent` on a JVM
 * that is fine. Asking again gets the answer, and the agent that did load is not asked for twice.
 */
private fun attachAgent(agent: Path) {
  val pid = ManagementFactory.getRuntimeMXBean().pid.toString()
  repeat(ATTACH_ATTEMPTS - 1) {
    try {
      attachOnce(pid, agent)
      return
    } catch (_: IOException) {
      if (System.getProperties().containsKey(HotTestAgent.INSTRUMENTATION)) {
        return
      }
    }
  }
  attachOnce(pid, agent)
}

private fun attachOnce(
  pid: String,
  agent: Path
) {
  val machine = VirtualMachine.attach(pid)
  try {
    machine.loadAgent(agent.toString())
  } finally {
    machine.detach()
  }
}

// One test at a time attaches: two attaching at once is the other way the listener answers nobody
@Synchronized
private fun instrumentation(folder: Path): Instrumentation {
  val key = HotTestAgent.INSTRUMENTATION
  System.getProperties()[key]?.let { return it as Instrumentation }
  val manifest = Manifest()
  manifest.mainAttributes[Attributes.Name.MANIFEST_VERSION] = "1.0"
  manifest.mainAttributes.putValue("Agent-Class", HotTestAgent::class.java.name)
  manifest.mainAttributes.putValue("Can-Redefine-Classes", "true")
  val agent = folder.resolve("agent.jar")
  val entry = HotTestAgent::class.java.name.replace('.', '/') + CLASS_SUFFIX
  JarOutputStream(agent.outputStream(), manifest).use { jar ->
    jar.putNextEntry(JarEntry(entry))
    checkNotNull(HotTestAgent::class.java.classLoader.getResourceAsStream(entry)).use { it.copyTo(jar) }
  }
  attachAgent(agent)
  return System.getProperties()[key] as Instrumentation
}

/**
 * Versions of Java sources as a development run hands them to a running JVM: built, put through `host-hot --rewrite`,
 * then loaded or redefined.
 */
internal class RedefinedJvm(
  private val folder: Path
) : ClassLoader(RedefinedJvm::class.java.classLoader) {
  private var classes = emptyMap<String, ByteArray>()
  private var running: Path? = null
  private val loaded = mutableMapOf<String, Class<*>>()
  private var builds = 0
  private var woken = emptyList<String>()

  override fun findClass(name: String): Class<*> {
    val bytes = classes[name] ?: throw ClassNotFoundException(name)
    return defineClass(name, bytes, 0, bytes.size).also { loaded[name] = it }
  }

  private fun build(sources: Map<String, String>): Path {
    val version = folder.resolve("v${builds++}")
    val output = version.resolve("classes").createDirectories()
    val files =
      sources.map { (name, text) ->
        val file = version.resolve("sources/${name.replace('.', '/')}.java")
        file.parent.createDirectories()
        file.writeText(text)
        file.toString()
      }
    // Only the folder the sources extend from: javac would otherwise open every jar of the test's class path
    val compiled =
      ToolProvider
        .getSystemJavaCompiler()
        .run(null, null, null, "-proc:none", "-cp", sourcesClassPath, "-d", output.toString(), *files.toTypedArray())
    check(compiled == 0) { "javac failed" }
    val jar = version.resolve("built.jar")
    JarOutputStream(jar.outputStream()).use { packed ->
      Files.walk(output).use { walk ->
        walk.filter { Files.isRegularFile(it) }.forEach {
          packed.putNextEntry(JarEntry(output.relativize(it).toString().replace('\\', '/')))
          Files.copy(it, packed)
        }
      }
    }
    return jar
  }

  /** Brings the objects that live up to date with the last build, as the host does after a swap. */
  fun wake() = HotInstances.wake(woken, this)

  /** Brings the JVM to `sources` and answers what the rewrite said, but for the classes it lists to wake. */
  fun take(sources: Map<String, String>): String {
    val built = build(sources)
    val handed = built.resolveSibling("handed.jar")
    val said = built.resolveSibling("said.txt")
    val process =
      ProcessBuilder(
        System.getProperty("intellij.svelte.rewriter"),
        "--rewrite",
        running?.toString() ?: "-",
        built.toString(),
        handed.toString()
      ).redirectErrorStream(true)
        .redirectOutput(said.toFile())
        .start()
    check(process.waitFor() == 0) { Files.readString(said) }
    val next = classesIn(handed)
    val changed =
      loaded.filter { (name, _) -> !next.getValue(name).contentEquals(classes.getValue(name)) }
    classes = next
    running = handed
    if (changed.isNotEmpty()) {
      val definitions = changed.map { (name, type) -> ClassDefinition(type, next.getValue(name)) }
      instrumentation(folder).redefineClasses(*definitions.toTypedArray())
    }
    val (listed, other) = Files.readAllLines(said).partition { it.startsWith(WAKE_LINE) }
    woken = listed.map { it.removePrefix(WAKE_LINE) }
    return other.joinToString("\n")
  }

  /**
   * Redefines the loaded classes with `sources` as built, with no rewrite, in one call: what the JVM does with a batch
   * it may refuse. Answers what it threw, if anything.
   */
  fun redefineAsBuilt(sources: Map<String, String>): Throwable? {
    val next = classesIn(build(sources))
    val definitions =
      loaded
        .filter { (name, _) -> next.containsKey(name) && !next.getValue(name).contentEquals(classes[name]) }
        .map { (name, type) -> ClassDefinition(type, next.getValue(name)) }
    return runCatching { instrumentation(folder).redefineClasses(*definitions.toTypedArray()) }.exceptionOrNull()
  }

  /** Links, and so verifies, every class the JVM was handed. */
  fun verifyAll(): Int = classes.keys.onEach { loadClass(it).declaredMethods }.size
}
