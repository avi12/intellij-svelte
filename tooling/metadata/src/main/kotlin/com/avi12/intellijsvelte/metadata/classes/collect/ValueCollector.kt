package com.avi12.intellijsvelte.metadata.classes.collect

import com.avi12.intellijsvelte.metadata.classes.RawAnnotation
import org.objectweb.asm.AnnotationVisitor

internal class ValueCollector(
  private val values: MutableMap<String, Any>
) : AnnotationVisitor(API) {
  override fun visit(
    name: String?,
    value: Any?
  ) {
    val isComplete = name != null && value != null
    if (isComplete) {
      values[name] = value
    }
  }

  override fun visitEnum(
    name: String?,
    descriptor: String?,
    value: String?
  ) {
    visit(name, value)
  }

  /** An array value as the list of its plain elements; Kotlin's `d2`, the names a class declares, is one. */
  override fun visitArray(name: String?): AnnotationVisitor? {
    val isUnnamed = name == null
    if (isUnnamed) {
      return null
    }

    val items = mutableListOf<Any>()
    values[name] = items
    return object : AnnotationVisitor(API) {
      override fun visit(
        name: String?,
        value: Any?
      ) {
        val isPresent = value != null
        if (isPresent) {
          items += value
        }
      }
    }
  }
}

internal fun MutableList<RawAnnotation>.collect(descriptor: String?): AnnotationVisitor {
  val values = mutableMapOf<String, Any>()
  add(RawAnnotation(descriptor.orEmpty(), values))
  return ValueCollector(values)
}
