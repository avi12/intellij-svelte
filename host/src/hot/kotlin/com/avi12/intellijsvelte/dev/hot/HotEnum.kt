package com.avi12.intellijsvelte.dev.hot

import sun.misc.Unsafe
import java.lang.reflect.Array as ReflectArray

/** The array `values()` copies, as both javac and Kotlin name it. */
private const val VALUES_FIELD = "\$VALUES"

/** The list behind Kotlin's `entries`. */
private const val ENTRIES_FIELD = "\$ENTRIES"

/** What `java.lang.Class` keeps of an enum once asked, which `valueOf`, `EnumSet` and `EnumMap` read. */
private val CLASS_CACHES = listOf("enumConstants", "enumConstantDirectory")

private val unsafe: Unsafe by lazy {
  val field = Unsafe::class.java.getDeclaredField("theUnsafe")
  field.isAccessible = true
  field.get(null) as Unsafe
}

/**
 * Gives an enum that runs the constants a build added. The JVM cannot add their fields, so the rewrite keeps each in a
 * slot, and every way to the enum's constants asks here first.
 */
object HotEnum {
  /**
   * Appends to `owner`'s values those of `added` it lacks. Each takes the next ordinal, whatever the sources say, since
   * the constants that live keep theirs. Does nothing while the class initializer has not made the values.
   */
  @JvmStatic
  fun join(
    owner: Class<*>,
    added: Array<Any?>
  ) {
    synchronized(owner) {
      val field = owner.getDeclaredField(VALUES_FIELD)
      val base = unsafe.staticFieldBase(field)
      val offset = unsafe.staticFieldOffset(field)
      val values = unsafe.getObjectVolatile(base, offset) as Array<*>? ?: return
      val missing = added.filterNotNull().filter { constant -> values.none { it === constant } }
      if (missing.isEmpty()) {
        return
      }
      val joined = values.copyOf(values.size + missing.size)
      val ordinal = unsafe.objectFieldOffset(Enum::class.java.getDeclaredField("ordinal"))
      missing.forEachIndexed { index, constant ->
        unsafe.putInt(constant, ordinal, values.size + index)
        ReflectArray.set(joined, values.size + index, constant)
      }
      unsafe.putObjectVolatile(base, offset, joined)
      renewEntries(owner, joined)
      forget(owner)
    }
  }

  private fun renewEntries(
    owner: Class<*>,
    values: Array<*>
  ) {
    val field = owner.declaredFields.firstOrNull { it.name == ENTRIES_FIELD } ?: return
    // The plugin's own Kotlin, which may be another copy than the runtime's
    val maker = Class.forName("kotlin.enums.EnumEntriesKt", true, owner.classLoader)
    val taken = ReflectArray.newInstance(Enum::class.java, 0).javaClass
    val entries = maker.getMethod("enumEntries", taken).invoke(null, values)
    unsafe.putObjectVolatile(unsafe.staticFieldBase(field), unsafe.staticFieldOffset(field), entries)
  }

  private fun forget(owner: Class<*>) {
    for (name in CLASS_CACHES) {
      val offset = unsafe.objectFieldOffset(Class::class.java.getDeclaredField(name))
      unsafe.putObjectVolatile(owner, offset, null)
    }
  }
}
