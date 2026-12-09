package com.avi12.intellijsvelte.tree

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.progress.ProgressManager
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import java.lang.reflect.Method

private const val CONVERTER = "org.jetbrains.uast.UastContextKt"
private const val UAST_PACKAGE = "org.jetbrains.uast.U"
private val NAME_GETTERS = listOf("getName", "getMethodName", "getResolvedName", "getIdentifier")

/**
 * `toUElement` of the IDE's UAST, found by reflection: IDEs without JVM languages do not ship it, and the host
 * compiles against whichever IDE is at hand.
 */
private fun converter(): Method {
  val found =
    runCatching {
      Class.forName(CONVERTER, true, PsiElement::class.java.classLoader).getMethod("toUElement", PsiElement::class.java)
    }
  return found.getOrElse {
    error("""This IDE has no UAST: read the PSI tree (readSyntaxTree), or run the plugin in IntelliJ IDEA""")
  }
}

/** The most telling `U` interface of a converted element, such as `UMethod`. */
private fun kindOf(element: Any): String {
  val interfaces =
    generateSequence<Class<*>>(
      element.javaClass
    ) { it.superclass }.flatMap { it.interfaces.asSequence() }
  val kind = interfaces.firstOrNull { it.name.startsWith(UAST_PACKAGE) && it.simpleName != "UElement" }
  return kind?.simpleName ?: "UElement"
}

private fun nameOf(element: Any): String? =
  NAME_GETTERS.firstNotNullOfOrNull { getter ->
    runCatching { element.javaClass.getMethod(getter).invoke(element) as? String }.getOrNull()
  }

private class UastBuilder(
  private val toUElement: Method
) {
  /** The UAST nodes inside [psi]: its own when it converts to one, else those of its children. */
  fun nodesOf(psi: PsiElement): List<JsonValue> {
    ProgressManager.checkCanceled()
    val inside = generateSequence(psi.firstChild) { it.nextSibling }.flatMap { nodesOf(it) }.toList()
    val element = toUElement.invoke(null, psi) ?: return inside
    return listOf(nodeOf(psi, element, inside))
  }

  fun nodeOf(
    psi: PsiElement,
    element: Any,
    children: List<JsonValue>
  ): JsonValue {
    val range = psi.textRange
    val members =
      buildMap {
        nameOf(element)?.let { put(Field.NAME, it.toJson()) }
        put(Field.TYPE, kindOf(element).toJson())
        put(Field.START, range.startOffset.toJson())
        put(Field.END, range.endOffset.toJson())
        put(Field.ERROR, JsonNull)
        put(Field.CHILDREN, JsonArray(children))
      }
    return JsonObject(members)
  }
}

/** The UAST of a file, or null for a language UAST does not cover. Needs read access. */
internal fun uastTreeOf(file: PsiFile): JsonValue? {
  val toUElement = converter()
  val element = toUElement.invoke(null, file) ?: return null
  val builder = UastBuilder(toUElement)
  val children = generateSequence(file.firstChild) { it.nextSibling }.flatMap { builder.nodesOf(it) }.toList()
  return builder.nodeOf(file, element, children)
}
