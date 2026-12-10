package com.avi12.intellijsvelte.dev.hot

import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import java.lang.invoke.MethodHandles
import java.lang.invoke.VarHandle
import java.lang.ref.Reference
import java.lang.ref.ReferenceQueue
import java.lang.ref.WeakReference
import java.nio.file.Files
import java.nio.file.Path
import java.util.concurrent.ConcurrentHashMap
import java.util.logging.Level
import java.util.logging.Logger

/** The file `dev` writes into the exchange folder once the JVM took a build: a class name on each line. */
private const val WAKE_FILE = "wake.txt"

/** The class the rewrite writes for each class whose objects are kept track of, `Owner$$hot$life`. */
private const val LIFE_SUFFIX = "\$\$hot\$life"

/** The name of the field the rewrite adds to each class. */
private const val STATE_FIELD = "\$\$hot"

private val STATE_HANDLES =
  object : ClassValue<VarHandle>() {
    override fun computeValue(type: Class<*>): VarHandle =
      MethodHandles.privateLookupIn(type, MethodHandles.lookup()).findVarHandle(type, STATE_FIELD, HotState::class.java)
  }

/** The objects of one class that live, none of them held: a collected one leaves the set at the next addition. */
private class Living {
  private val collected = ReferenceQueue<Any>()
  private val references = ConcurrentHashMap.newKeySet<Reference<out Any>>()

  fun add(target: Any) {
    generateSequence { collected.poll() }.forEach { references.remove(it) }
    references.add(WeakReference(target, collected))
  }

  fun snapshot(): List<Any> = references.mapNotNull { it.get() }
}

private val LIVING =
  object : ClassValue<Living>() {
    override fun computeValue(type: Class<*>) = Living()
  }

private val log = Logger.getLogger(HotInstances::class.java.name)

/**
 * The objects that live of the plugin's classes, so that a build that gives a constructor a new statement, or a class a
 * new field, reaches them at the swap and not at their next use (`tooling/crates/host-hot/src/jvm/classes/fields/life.rs`).
 * Each constructor reports its object through its class's generated `born`, and after a swap [wake] runs what each object
 * has not run yet, once, on the UI thread.
 */
object HotInstances {
  private var lastRead = 0L

  /** Keeps track of [target], an object of [owner] that is being made, and gives it the state that says it was. */
  @JvmStatic
  fun born(
    target: Any,
    owner: Class<*>
  ) {
    // An object with a state is one the statements a later build adds still have to run on
    STATE_HANDLES.get(owner).compareAndSet(target, null, HotState(target))
    LIVING.get(owner).add(target)
  }

  /** Wakes the classes `dev` listed since the last tick, on the UI thread once no modal dialog is open. */
  @JvmStatic
  fun sync(exchange: Path) {
    val file = exchange.resolve(WAKE_FILE)
    val time = runCatching { Files.getLastModifiedTime(file).toMillis() }.getOrNull() ?: return
    val isRead = time == lastRead
    if (isRead) {
      return
    }
    val owners = runCatching { Files.readAllLines(file) }.getOrNull() ?: return
    lastRead = time
    val loader = HotInstances::class.java.classLoader
    ApplicationManager.getApplication().invokeLater({ wake(owners, loader) }, ModalityState.nonModal())
  }

  /** Runs, on every object that lives of each class of [owners], the statements and first values it has not had. */
  @JvmStatic
  fun wake(
    owners: List<String>,
    loader: ClassLoader
  ) {
    for (name in owners.filter { it.isNotBlank() }) {
      runCatching { wakeClass(name, loader) }
        .onFailure { log.log(Level.WARNING, "The objects of $name did not get what its new build gives them", it) }
    }
  }

  private fun wakeClass(
    name: String,
    loader: ClassLoader
  ) {
    val owner = Class.forName(name, false, loader)
    val life = Class.forName(name + LIFE_SUFFIX, true, loader)
    life.getMethod("wakeStatics").invoke(null)
    val wake = life.getMethod("wake", owner)
    for (target in LIVING.get(owner).snapshot()) {
      runCatching { wake.invoke(null, target) }
        .onFailure { log.log(Level.WARNING, "An object of $name did not get what its new build gives it", it) }
    }
  }
}
