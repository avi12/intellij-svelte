package com.avi12.intellijsvelte.bridge.resolve

/** Finds what [base] does not in the class loaders of [others], asked anew each time. */
internal class DependencyClassLoader(
  base: ClassLoader,
  private val others: () -> List<ClassLoader>
) : ClassLoader(base) {
  override fun findClass(name: String): Class<*> =
    others().firstNotNullOfOrNull { loader -> runCatching { loader.loadClass(name) }.getOrNull() }
      ?: throw ClassNotFoundException(name)
}
