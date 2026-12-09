package com.avi12.intellijsvelte.metadata.classes.kotlin

import com.avi12.intellijsvelte.metadata.classes.className
import com.avi12.intellijsvelte.metadata.model.KotlinArgument
import com.avi12.intellijsvelte.metadata.model.KotlinType
import com.avi12.intellijsvelte.metadata.model.KotlinTypeParameter
import com.avi12.intellijsvelte.metadata.model.Words
import kotlin.metadata.KmClassifier
import kotlin.metadata.KmType
import kotlin.metadata.KmTypeParameter
import kotlin.metadata.KmVariance
import kotlin.metadata.isDefinitelyNonNull
import kotlin.metadata.isNullable
import kotlin.metadata.isSuspend

/** Writes the metadata's types in the model's words; [variables] names the type parameters in scope by their id. */
internal class KotlinTypes(
  private val variables: Map<Int, String>
) {
  fun read(type: KmType): KotlinType {
    val classifier = type.classifier
    return KotlinType(
      className =
        when (classifier) {
          is KmClassifier.Class -> binaryName(classifier.name)
          is KmClassifier.TypeAlias -> binaryName(classifier.name)
          is KmClassifier.TypeParameter -> null
        },
      variable = (classifier as? KmClassifier.TypeParameter)?.let { variables[it.id] },
      arguments =
        type.arguments.map { projection ->
          KotlinArgument(variance(projection.variance), projection.type?.let(::read))
        },
      isNullable = type.isNullable,
      isSuspend = type.isSuspend,
      isDefinitelyNonNull = type.isDefinitelyNonNull
    )
  }

  fun parameter(parameter: KmTypeParameter): KotlinTypeParameter =
    KotlinTypeParameter(parameter.name, parameter.upperBounds.map(::read))

  private fun variance(variance: KmVariance?): String? =
    when (variance) {
      KmVariance.IN -> Words.VARIANCE_IN
      KmVariance.OUT -> Words.VARIANCE_OUT
      KmVariance.INVARIANT, null -> null
    }

  /** `a/b/Outer.Inner` as the model writes a class: `a.b.Outer$Inner`. */
  private fun binaryName(name: String): String =
    name
      .substringAfterLast('/')
      .replace('.', '$')
      .let { simple ->
        val packageName = name.substringBeforeLast('/', "").replace('/', '.')
        if (packageName.isEmpty()) {
          simple
        } else {
          "$packageName.$simple"
        }
      }

  companion object {
    val UNIT = KotlinType("kotlin.Unit", null, emptyList(), false, false, false)
  }
}
