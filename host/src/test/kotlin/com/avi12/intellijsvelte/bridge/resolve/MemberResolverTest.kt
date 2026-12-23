package com.avi12.intellijsvelte.bridge.resolve

import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.util.concurrent.CompletableFuture
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference

private const val LIMIT_SECONDS = 30L

/** What each loader below makes a class of its own from. */
private class Loaded

private val LOADED = Loaded::class.java.name

/** A loader with its own [Loaded], as each build of a plugin's code has; [beforeDefining] runs when it is asked for. */
private class OwnLoader(
  private val beforeDefining: () -> Unit = {}
) : ClassLoader(Loaded::class.java.classLoader) {
  override fun loadClass(
    name: String,
    resolve: Boolean
  ): Class<*> {
    val isShared = name != LOADED
    if (isShared) {
      return super.loadClass(name, resolve)
    }
    beforeDefining()
    findLoadedClass(name)?.let { return it }
    val source = checkNotNull(Loaded::class.java.getResourceAsStream("Loaded.class"))
    val bytes = source.use { it.readBytes() }
    return defineClass(name, bytes, 0, bytes.size)
  }
}

class MemberResolverTest {
  private fun CountDownLatch.pass() = assertTrue(await(LIMIT_SECONDS, TimeUnit.SECONDS))

  @Test
  fun `a class found late through a loader that was replaced meanwhile is not served after`() {
    val isBeingFound = CountDownLatch(1)
    val isReplaced = CountDownLatch(1)
    val former =
      OwnLoader {
        isBeingFound.countDown()
        isReplaced.pass()
      }
    val latter = OwnLoader()
    val current = AtomicReference<ClassLoader>(former)
    val resolver = MemberResolver { current.get() }
    val late = CompletableFuture.supplyAsync { resolver.classNamed(LOADED) }
    isBeingFound.pass()
    current.set(latter)
    resolver.classNamed(String::class.java.name)
    isReplaced.countDown()
    assertSame(former, late.get(LIMIT_SECONDS, TimeUnit.SECONDS).classLoader)
    assertSame(latter, resolver.classNamed(LOADED).classLoader)
  }
}
