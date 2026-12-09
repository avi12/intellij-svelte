package com.avi12.intellijsvelte.metadata.classes.collect

import com.avi12.intellijsvelte.metadata.classes.RawAnnotation
import com.avi12.intellijsvelte.metadata.classes.RawClass
import com.avi12.intellijsvelte.metadata.classes.RawField
import com.avi12.intellijsvelte.metadata.classes.RawMethod
import org.objectweb.asm.AnnotationVisitor
import org.objectweb.asm.ClassReader
import org.objectweb.asm.ClassVisitor
import org.objectweb.asm.FieldVisitor
import org.objectweb.asm.MethodVisitor
import org.objectweb.asm.Opcodes

internal const val API = Opcodes.ASM9

/** Reads the bytes of a class file into a [RawClass]; no class is loaded, so no static initializer runs. */
internal fun readRawClass(bytes: ByteArray): RawClass {
  val collector = ClassCollector()
  ClassReader(bytes).accept(collector, ClassReader.SKIP_FRAMES)
  return collector.result()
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
  private val permitted = mutableListOf<String>()

  fun result(): RawClass =
    RawClass(name, access, superName, interfaces, signature, annotations, fields, methods, permitted)

  override fun visitPermittedSubclass(permittedSubclass: String?) {
    permitted += permittedSubclass.orEmpty()
  }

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
          parameterAnnotations = collected.parameterAnnotations(),
          nullableArguments = collected.nullableArguments()
        )
    }
}
