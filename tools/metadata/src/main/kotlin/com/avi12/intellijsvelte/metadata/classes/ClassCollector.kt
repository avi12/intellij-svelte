package com.avi12.intellijsvelte.metadata.classes

import org.objectweb.asm.AnnotationVisitor
import org.objectweb.asm.ClassReader
import org.objectweb.asm.ClassVisitor
import org.objectweb.asm.FieldVisitor
import org.objectweb.asm.Label
import org.objectweb.asm.MethodVisitor
import org.objectweb.asm.Opcodes
import org.objectweb.asm.Type

private const val API = Opcodes.ASM9

/** Reads the bytes of a class file into a [RawClass]; no class is loaded, so no static initializer runs. */
internal fun readRawClass(bytes: ByteArray): RawClass {
  val collector = ClassCollector()
  ClassReader(bytes).accept(collector, ClassReader.SKIP_FRAMES)
  return collector.result()
}

private class ValueCollector(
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

private fun MutableList<RawAnnotation>.collect(descriptor: String?): AnnotationVisitor {
  val values = mutableMapOf<String, Any>()
  add(RawAnnotation(descriptor.orEmpty(), values))
  return ValueCollector(values)
}

private class ClassCollector : ClassVisitor(API) {
  private var name = ""
  private var access = 0
  private var superName: String? = null
  private var interfaces = emptyList<String>()
  private var signature: String? = null
  private val annotations = mutableListOf<RawAnnotation>()
  private val fields = mutableListOf<RawField>()
  private val methods = mutableListOf<RawMethod>()

  fun result(): RawClass = RawClass(name, access, superName, interfaces, signature, annotations, fields, methods)

  override fun visit(
    version: Int,
    access: Int,
    name: String?,
    signature: String?,
    superName: String?,
    interfaces: Array<out String>?
  ) {
    this.name = name.orEmpty()
    this.access = access
    this.signature = signature
    this.superName = superName
    this.interfaces = interfaces.orEmpty().toList()
  }

  override fun visitAnnotation(
    descriptor: String?,
    visible: Boolean
  ): AnnotationVisitor = annotations.collect(descriptor)

  override fun visitField(
    access: Int,
    name: String?,
    descriptor: String?,
    signature: String?,
    value: Any?
  ): FieldVisitor {
    val found = mutableListOf<RawAnnotation>()
    fields += RawField(name.orEmpty(), descriptor.orEmpty(), signature, access, found)
    return object : FieldVisitor(API) {
      override fun visitAnnotation(
        descriptor: String?,
        visible: Boolean
      ): AnnotationVisitor = found.collect(descriptor)
    }
  }

  override fun visitMethod(
    access: Int,
    name: String?,
    descriptor: String?,
    signature: String?,
    exceptions: Array<out String>?
  ): MethodVisitor =
    MethodCollector(access, descriptor.orEmpty()) { collected ->
      methods +=
        RawMethod(
          name = name.orEmpty(),
          descriptor = descriptor.orEmpty(),
          signature = signature,
          access = access,
          annotations = collected.annotations,
          parameterNames = collected.parameterNames(),
          parameterAnnotations = collected.parameterAnnotations()
        )
    }
}

/**
 * The names and annotations of a method's parameters. Names come from the `MethodParameters` attribute, or else from
 * the local variable table, where a parameter is the variable in its slot; a method with neither has none.
 */
private class MethodCollector(
  access: Int,
  descriptor: String,
  private val onEnd: (MethodCollector) -> Unit
) : MethodVisitor(API) {
  val annotations = mutableListOf<RawAnnotation>()
  private val argumentTypes = Type.getArgumentTypes(descriptor)
  val isStatic = access and Opcodes.ACC_STATIC != 0
  private val firstSlot =
    if (isStatic) {
      0
    } else {
      1
    }
  private val declaredNames = mutableListOf<String?>()
  private val slotNames = mutableMapOf<Int, String>()
  private val annotated = mutableMapOf<Int, MutableList<String>>()
  private var annotableCount = argumentTypes.size

  fun parameterNames(): List<String?> {
    val isFullyDeclared = declaredNames.size == argumentTypes.size
    if (isFullyDeclared) {
      return declaredNames
    }
    var slot = firstSlot
    return argumentTypes.map { type ->
      val name = slotNames[slot]
      slot += type.size
      name
    }
  }

  /** A compiler-made leading parameter (the outer instance of an inner class) carries no annotations, so they shift. */
  fun parameterAnnotations(): List<List<String>> {
    val shift = argumentTypes.size - annotableCount
    return argumentTypes.indices.map { index -> annotated[index - shift].orEmpty() }
  }

  override fun visitParameter(
    name: String?,
    access: Int
  ) {
    declaredNames += name
  }

  override fun visitAnnotation(
    descriptor: String?,
    visible: Boolean
  ): AnnotationVisitor = annotations.collect(descriptor)

  override fun visitAnnotableParameterCount(
    parameterCount: Int,
    visible: Boolean
  ) {
    annotableCount = parameterCount
  }

  override fun visitParameterAnnotation(
    parameter: Int,
    descriptor: String?,
    visible: Boolean
  ): AnnotationVisitor? {
    annotated.getOrPut(parameter) { mutableListOf() } += descriptor.orEmpty()
    return null
  }

  override fun visitLocalVariable(
    name: String?,
    descriptor: String?,
    signature: String?,
    start: Label?,
    end: Label?,
    index: Int
  ) {
    val isNamed = name != null
    if (isNamed) {
      slotNames.putIfAbsent(index, name)
    }
  }

  override fun visitEnd() {
    onEnd(this)
  }
}
