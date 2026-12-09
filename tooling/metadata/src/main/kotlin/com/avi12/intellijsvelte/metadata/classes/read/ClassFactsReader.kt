package com.avi12.intellijsvelte.metadata.classes.read

import com.avi12.intellijsvelte.metadata.classes.RawClass
import com.avi12.intellijsvelte.metadata.classes.className
import com.avi12.intellijsvelte.metadata.classes.collect.API
import com.avi12.intellijsvelte.metadata.classes.collect.readRawClass
import com.avi12.intellijsvelte.metadata.classes.internalName
import com.avi12.intellijsvelte.metadata.classes.kotlin.KotlinDeclarations
import com.avi12.intellijsvelte.metadata.ide.JarIndex
import com.avi12.intellijsvelte.metadata.model.ClassFacts
import com.avi12.intellijsvelte.metadata.model.KotlinType
import org.objectweb.asm.signature.SignatureReader
import org.objectweb.asm.signature.SignatureVisitor

/** The [ClassFacts] of every class the signatures of some classes name, from the IDE's jars or else the JDK. */
internal class ClassFactsReader(
  private val index: JarIndex
) {
  fun collect(classes: Collection<RawClass>): Map<String, ClassFacts> =
    classes
      .flatMap(::named)
      .distinct()
      .mapNotNull { name -> facts(name)?.takeIf { it.isNotable }?.let { className(name) to it } }
      .toMap()
      .toSortedMap()

  private fun named(raw: RawClass): List<String> {
    val texts = raw.methods.filter { it.isVisible }.map { it.signature ?: it.descriptor }
    val found =
      (texts + listOfNotNull(raw.signature)).flatMap { text ->
        CLASS_IN_SIGNATURE.findAll(text).map { it.groupValues[1] }
      }
    return found + raw.name + TypeReader.superTypes(raw) + raw.permitted + declaredNames(raw)
  }

  /** The classes Kotlin's declarations name, which is where a value class the signatures unwrap still shows. */
  private fun declaredNames(raw: RawClass): List<String> =
    KotlinDeclarations
      .of(raw)
      ?.members
      ?.values
      .orEmpty()
      .flatMap { it.parameters + it.result + listOfNotNull(it.receiver) }
      .flatMap(::classNames)
      .map(::internalName)

  private fun classNames(type: KotlinType): List<String> =
    listOfNotNull(type.className) + type.arguments.mapNotNull { it.type }.flatMap(::classNames)

  private fun facts(name: String): ClassFacts? {
    val raw = index.read(name) ?: platformClass(name) ?: return null
    val declared = KotlinDeclarations.of(raw)
    val isSealed = raw.permitted.isNotEmpty() || declared?.isSealed == true
    return ClassFacts(
      arity = arity(raw.signature),
      isInternal = declared?.isInternal == true,
      isFinal = raw.isFinal,
      permitted =
        raw.permitted
          .takeIf { isSealed }
          .orEmpty()
          .map(::className),
      value = declared?.valueClass
    )
  }

  private fun platformClass(name: String): RawClass? =
    ClassLoader.getSystemResourceAsStream("$name.class")?.use { readRawClass(it.readBytes()) }

  private fun arity(signature: String?): Int {
    val text = signature ?: return 0
    var count = 0
    SignatureReader(text).accept(
      object : SignatureVisitor(API) {
        override fun visitFormalTypeParameter(name: String?) {
          count++
        }
      }
    )
    return count
  }

  private companion object {
    val CLASS_IN_SIGNATURE = Regex("L([\\w/$]+)[;<]")
  }
}
