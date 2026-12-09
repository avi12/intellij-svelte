package com.avi12.intellijsvelte.metadata.classes.topics

import com.avi12.intellijsvelte.metadata.classes.className
import com.avi12.intellijsvelte.metadata.ide.JarIndex
import com.avi12.intellijsvelte.metadata.model.Words
import org.objectweb.asm.AnnotationVisitor
import org.objectweb.asm.ClassReader
import org.objectweb.asm.ClassVisitor
import org.objectweb.asm.FieldVisitor
import org.objectweb.asm.Opcodes

/** A `Topic<Listener>` constant found in a class: the way code names a message bus topic. */
internal data class TopicConstant(
  val listenerInterface: String,
  val topicClass: String,
  val topicField: String,
  val area: String
)

/**
 * Finds the topic constants of every class of the IDE: static fields of type `Topic`, whose generic signature
 * names the listener. Only classes whose bytes mention `Topic` are parsed, and jars are read in parallel.
 */
internal object TopicConstants {
  private const val TOPIC = "com/intellij/util/messages/Topic"
  private const val TOPIC_DESCRIPTOR = "L$TOPIC;"
  private val LISTENER = Regex("""^L$TOPIC<L([^;<]+)""")
  private val LEVELS =
    mapOf(
      "L$TOPIC\$AppLevel;" to Words.AREA_APPLICATION,
      "L$TOPIC\$ProjectLevel;" to Words.AREA_PROJECT
    )
  private const val READ_FLAGS = ClassReader.SKIP_CODE or ClassReader.SKIP_DEBUG or ClassReader.SKIP_FRAMES

  fun scan(index: JarIndex): List<TopicConstant> =
    index
      .classNamesByJar()
      .parallelStream()
      .map { names -> names.flatMap { name -> index.bytes(name)?.let(::inClass).orEmpty() } }
      .toList()
      .flatten()

  private fun inClass(bytes: ByteArray): List<TopicConstant> {
    if (TOPIC !in String(bytes, Charsets.ISO_8859_1)) {
      return emptyList()
    }
    val found = mutableListOf<TopicConstant>()
    ClassReader(bytes).accept(Collector(found), READ_FLAGS)
    return found
  }

  private class Collector(
    private val found: MutableList<TopicConstant>
  ) : ClassVisitor(Opcodes.ASM9) {
    private var owner = ""

    override fun visit(
      version: Int,
      access: Int,
      name: String?,
      signature: String?,
      superName: String?,
      interfaces: Array<out String>?
    ) {
      owner = name.orEmpty()
    }

    override fun visitField(
      access: Int,
      name: String?,
      descriptor: String?,
      signature: String?,
      value: Any?
    ): FieldVisitor? {
      val listener = signature?.let(LISTENER::find)?.groupValues?.get(1)
      val isConstant = access and Opcodes.ACC_STATIC != 0 && descriptor == TOPIC_DESCRIPTOR
      val isOtherField = !isConstant || listener == null
      if (isOtherField) {
        return null
      }
      val position = found.size
      found += TopicConstant(className(listener), className(owner), name.orEmpty(), Words.AREA_UNKNOWN)
      return object : FieldVisitor(Opcodes.ASM9) {
        override fun visitAnnotation(
          descriptor: String?,
          visible: Boolean
        ): AnnotationVisitor? {
          LEVELS[descriptor]?.let { found[position] = found[position].copy(area = it) }
          return null
        }
      }
    }
  }
}
