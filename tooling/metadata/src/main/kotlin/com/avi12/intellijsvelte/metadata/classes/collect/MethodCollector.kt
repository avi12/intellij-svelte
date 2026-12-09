package com.avi12.intellijsvelte.metadata.classes.collect

import com.avi12.intellijsvelte.metadata.classes.Annotations
import com.avi12.intellijsvelte.metadata.classes.RawAnnotation
import org.objectweb.asm.AnnotationVisitor
import org.objectweb.asm.Label
import org.objectweb.asm.MethodVisitor
import org.objectweb.asm.Opcodes
import org.objectweb.asm.Type
import org.objectweb.asm.TypePath
import org.objectweb.asm.TypeReference

/**
 * The names and annotations of a method's parameters. Names come from the `MethodParameters` attribute, or else from
 * the local variable table, where a parameter is the variable in its slot; a method with neither has none.
 */
internal class MethodCollector(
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
  private val nullable = mutableMapOf<Int, MutableList<Int>>()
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

  fun nullableArguments(): Map<Int, List<Int>> = nullable

  /** A type-use annotation on a type argument of a parameter: `Lazy<@Nullable VirtualFile>`. */
  override fun visitTypeAnnotation(
    typeRef: Int,
    typePath: TypePath?,
    descriptor: String?,
    visible: Boolean
  ): AnnotationVisitor? {
    val reference = TypeReference(typeRef)
    val isParameter = reference.sort == TypeReference.METHOD_FORMAL_PARAMETER
    val isArgument = typePath != null && typePath.length > 0 && typePath.getStep(0) == TypePath.TYPE_ARGUMENT
    val isNullable = Annotations.nullability(listOf(descriptor.orEmpty())) == true
    val isRecorded = isParameter && isArgument && isNullable
    if (!isRecorded) {
      return null
    }
    // Only the argument itself, or the bound of its wildcard: not an annotation deeper inside it
    val isOwn = (1 until typePath.length).all { typePath.getStep(it) == TypePath.WILDCARD_BOUND }
    if (isOwn) {
      nullable.getOrPut(reference.formalParameterIndex) { mutableListOf() } += typePath.getStepArgument(0)
    }
    return null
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
