package com.avi12.intellijsvelte.workspace

import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFileSystemItem
import com.intellij.psi.PsiReference
import com.intellij.testFramework.LightVirtualFile
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.lang.reflect.Proxy
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.TestTimeSource

/** What the plugin asks about. */
private const val ASKED = "main.ts"

/** An object of an interface of the platform whose [answered] method gives what [answer] does, and the others null. */
private fun <Type : Any> stubOf(
  type: Class<Type>,
  answered: String,
  answer: () -> Any
): Type {
  val stub =
    Proxy.newProxyInstance(type.classLoader, arrayOf(type)) { _, method, _ ->
      val isAnswered = method.name == answered
      if (isAnswered) {
        answer()
      } else {
        null
      }
    }
  return type.cast(stub)
}

private class DiskFile(
  name: String
) : LightVirtualFile(name) {
  override fun isInLocalFileSystem(): Boolean = true
}

class FileReferencesTest {
  private val clock = TestTimeSource()
  private val asked = DiskFile(ASKED)
  private val imported = DiskFile("lib.ts")
  private val time = WalkTime(ASKED, clock)

  /** An element that refers to [target]; resolving it does [onResolve] first. */
  private fun elementReferringTo(
    target: VirtualFile,
    onResolve: () -> Unit = {}
  ): PsiElement {
    val file = stubOf(PsiFileSystemItem::class.java, "getVirtualFile") { target }
    val reference =
      stubOf(PsiReference::class.java, "resolve") {
        onResolve()
        file
      }
    return stubOf(PsiElement::class.java, "getReferences") { arrayOf(reference) }
  }

  /** What one walk past [elements] finds. */
  private fun walk(elements: List<PsiElement>): List<String> {
    val referred = ReferredFiles(asked, time)
    elements.forEach(referred::add)
    return referred.paths
  }

  @Test
  fun `a walk that ends in time names each other file once`() {
    assertEquals(listOf(imported.path), walk(listOf(imported, asked, imported).map { elementReferringTo(it) }))
  }

  @Test
  fun `a walk whose time is up fails naming the file, and gives neither nothing nor a part`() {
    val slow = elementReferringTo(imported) { clock += WalkTime.LIMIT + 1.milliseconds }
    val failure = assertThrows(IllegalStateException::class.java) { walk(listOf(slow, elementReferringTo(imported))) }
    assertTrue(failure.message.orEmpty().contains(ASKED))
    // An edit starts the walk again, in what is left of the same time
    assertThrows(IllegalStateException::class.java) { walk(listOf(elementReferringTo(imported))) }
  }
}
