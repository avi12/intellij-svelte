package com.avi12.intellijsvelte.dev.hot

import java.lang.invoke.MethodHandle
import java.lang.invoke.MethodHandles
import java.lang.invoke.MethodType
import java.lang.reflect.Method
import java.lang.reflect.Modifier
import java.nio.file.Files
import java.nio.file.Path
import java.util.concurrent.ConcurrentHashMap
import java.util.function.BiFunction
import java.util.logging.Level
import java.util.logging.Logger

/** The file `dev` writes into the exchange folder: a line of five parts for each method a class gained. */
private const val OVERRIDES_FILE = "platform-overrides.txt"

private const val PARTS = 5
private val log = Logger.getLogger(HotOverrides::class.java.name)

/** A method of a class of the plugin that the platform calls, and where its body is. */
private class Gained(
  val root: String,
  val name: String,
  val descriptor: String,
  val side: String,
  val sideDescriptor: String
)

private fun parse(lines: List<String>): List<Gained> =
  lines
    .map { it.split('	') }
    .filter { it.size == PARTS }
    .map { Gained(it.component1(), it.component2(), it.component3(), it.component4(), it.component5()) }

/** What [type] extends and implements, nearest first. */
private fun supertypesOf(type: Class<*>): List<Class<*>> {
  val found = linkedSetOf<Class<*>>()
  val queue = ArrayDeque(listOfNotNull(type.superclass) + type.interfaces)
  while (queue.isNotEmpty()) {
    val next = queue.removeFirst()
    if (found.add(next)) {
      queue.addAll(listOfNotNull(next.superclass) + next.interfaces)
    }
  }
  return found.toList()
}

/** The method `name` of [type]'s supertypes that [type] overrides, nearest first: where the platform's version is. */
private fun declaring(
  type: Class<*>,
  name: String,
  parameters: Array<Class<*>>
): Method? =
  supertypesOf(type)
    .mapNotNull { found ->
      found.declaredMethods.firstOrNull { it.name == name && it.parameterTypes.contentEquals(parameters) }
    }.firstOrNull { !Modifier.isPrivate(it.modifiers) && !Modifier.isStatic(it.modifiers) }

/**
 * The methods the platform calls that a class of the plugin gained after it loaded (`tooling/crates/host-hot/src/jvm/classes/fields/methods`).
 * The platform finds one through the method it overrides, whose body now asks [resolve] first, so the body of a class
 * that gained one is run for its objects whether it lived before or not.
 */
object HotOverrides {
  /** By the method's key, the handle of each class that gained it. */
  private val registered = ConcurrentHashMap<String, ConcurrentHashMap<Class<*>, MethodHandle>>()

  /** Whether this thread is asking, so that what asking calls is not asked in turn. */
  private val isAsking = ThreadLocal.withInitial { false }

  /** The receiver and key of the `super` call this thread makes now: the patched method it reaches runs its own body. */
  private val skipping = ThreadLocal<Pair<Any, String>?>()

  private var lastRead = 0L

  /** Reads what `dev` wrote since the last tick. */
  @JvmStatic
  fun sync(exchange: Path) {
    val file = exchange.resolve(OVERRIDES_FILE)
    val time = runCatching { Files.getLastModifiedTime(file).toMillis() }.getOrNull() ?: return
    val isRead = time == lastRead
    if (isRead) {
      return
    }
    val failures =
      apply(runCatching { Files.readAllLines(file) }.getOrDefault(emptyList()), HotOverrides::class.java.classLoader)
    // What was not defined yet is tried again at the next tick
    val isSettled = failures.none { it.second }
    if (isSettled) {
      lastRead = time
    }
    failures.filter { !it.second }.forEach { log.warning(it.first) }
  }

  /**
   * Registers what [lines] list and forgets what they no longer do. Answers what could not be, each with whether the class
   * is only not there yet.
   */
  @JvmStatic
  fun apply(
    lines: List<String>,
    loader: ClassLoader
  ): List<Pair<String, Boolean>> {
    System.getProperties()[DISPATCH_PROPERTY] =
      BiFunction<Any, String, MethodHandle?> { receiver, key -> resolve(receiver, key) }
    val wanted = parse(lines)
    val kept = mutableSetOf<Pair<String, Class<*>>>()
    val failures = mutableListOf<Pair<String, Boolean>>()
    for (gained in wanted) {
      val outcome = runCatching { register(gained, loader) }
      outcome.onSuccess { found -> kept.add(found) }
      outcome.onFailure {
        val isMissing = it is ClassNotFoundException || it is NoClassDefFoundError
        failures.add("${gained.root}.${gained.name} cannot be called by the platform: $it" to isMissing)
        log.log(Level.FINE, "A method the platform calls did not register", it)
      }
    }
    registered.forEach { (key, classes) -> classes.keys.removeIf { (key to it) !in kept } }
    return failures
  }

  private fun register(
    gained: Gained,
    loader: ClassLoader
  ): Pair<String, Class<*>> {
    val root = Class.forName(gained.root, false, loader)
    val side = Class.forName(gained.side, false, loader)
    val type = MethodType.fromMethodDescriptorString(gained.sideDescriptor, loader)
    val parameters = MethodType.fromMethodDescriptorString(gained.descriptor, loader).parameterArray()
    val platform =
      declaring(root, gained.name, parameters)
        ?: error("no supertype of ${root.name} declares ${gained.name}")
    // Looked up from the side class itself: from this class, the JVM would tie this loader's view of the plugin's class to
    // the first loader that defined it, and refuse every later one (a new class loader, a test's next JVM double)
    val body = MethodHandles.privateLookupIn(side, MethodHandles.lookup()).findStatic(side, "call", type)
    // The platform's method names its own class as the receiver
    val adapted = body.asType(type.changeParameterType(0, platform.declaringClass))
    val key = keyOf(gained.name, gained.descriptor)
    registered.computeIfAbsent(key) { ConcurrentHashMap() }[root] = adapted
    HotPatches.patch(platform.declaringClass, gained.name, gained.descriptor)?.let { error(it) }
    return key to root
  }

  /** The body a receiver runs for the method `key`, if its class or one it extends gained one. */
  @JvmStatic
  fun resolve(
    receiver: Any,
    key: String
  ): MethodHandle? {
    val skipped = skipping.get()
    val isSkipped = skipped != null && skipped.first === receiver && skipped.second == key
    if (isSkipped) {
      skipping.set(null)
      return null
    }
    // Looking up calls methods that may be patched too
    if (isAsking.get()) {
      return null
    }
    val classes = registered[key] ?: return null
    isAsking.set(true)
    try {
      return generateSequence<Class<*>>(receiver.javaClass) { it.superclass }.firstNotNullOfOrNull { classes[it] }
    } finally {
      isAsking.set(false)
    }
  }

  /** Makes the method `key` that `handle` reaches run its own body, as `super.method()` must. */
  @JvmStatic
  fun bypassing(
    handle: MethodHandle,
    key: String
  ): MethodHandle {
    val call = MethodHandles.lookup().findStatic(HotOverrides::class.java, "bypass", BYPASS)
    return MethodHandles
      .insertArguments(call, 0, handle, key)
      .asCollector(Array<Any?>::class.java, handle.type().parameterCount())
      .asType(handle.type())
  }

  private val BYPASS =
    MethodType.methodType(Any::class.java, MethodHandle::class.java, String::class.java, Array<Any?>::class.java)

  /** The body of [bypassing]: runs [handle] with the receiver marked as one whose next patched call runs its own body. */
  @JvmStatic
  fun bypass(
    handle: MethodHandle,
    key: String,
    arguments: Array<Any?>
  ): Any? {
    val receiver = arguments.firstOrNull() ?: return handle.invokeWithArguments(arguments.asList())
    skipping.set(receiver to key)
    try {
      return handle.invokeWithArguments(arguments.asList())
    } finally {
      skipping.set(null)
    }
  }
}
