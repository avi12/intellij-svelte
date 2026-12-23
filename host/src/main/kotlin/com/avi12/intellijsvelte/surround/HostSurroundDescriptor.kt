package com.avi12.intellijsvelte.surround

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.ThreadAnswers
import com.avi12.intellijsvelte.language.coveredPath
import com.avi12.intellijsvelte.wire.Field
import com.intellij.lang.surroundWith.SurroundDescriptor
import com.intellij.lang.surroundWith.Surrounder
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile

/** The components offered for the selection each thread asked about last. */
@Service(Service.Level.APP)
internal class SurroundsOfThread {
  val offered = ThreadAnswers<List<Surrounder>>()
}

/**
 * The templates and components of every surround entrypoint; registered once per language the entrypoints name, and
 * shared by every project. The platform calls [getElementsToSurround] and then, on the same thread, [getSurrounders],
 * which is not told what it is about: it answers for the selection its thread asked about.
 */
class HostSurroundDescriptor :
  SurroundDescriptor,
  HostExtension {
  // Read again after `dev` changes the settings, so an edited key or description applies at once
  private val declared: Array<Surrounder> by HostSettings.derived {
    LanguageKind.SURROUND.providers
      .flatMap { spec ->
        spec.settings.member(Field.TEMPLATES).itemsOrEmpty().mapNotNull { item ->
          val key = item.member(Field.KEY).stringOrNull() ?: return@mapNotNull null
          val description = item.member(Field.DESCRIPTION).stringOrNull() ?: key
          HostSurrounder(spec, key, description)
        }
      }.toTypedArray()
  }

  /** The selection is what gets surrounded, so the file stands for the elements. */
  override fun getElementsToSurround(
    file: PsiFile,
    startOffset: Int,
    endOffset: Int
  ): Array<PsiElement> {
    val isCovered = LanguageKind.SURROUND.covering(file.project, file.coveredPath).isNotEmpty()
    val isSurroundable = isCovered && startOffset < endOffset
    val offered = service<SurroundsOfThread>().offered
    if (!isSurroundable) {
      offered.keep(null)
      return PsiElement.EMPTY_ARRAY
    }
    offered.keep(SurroundComponents.offered(file, startOffset, endOffset))
    return arrayOf(file)
  }

  override fun getSurrounders(): Array<Surrounder> {
    val components = service<SurroundsOfThread>().offered.get().orEmpty()
    return (declared.toList() + components).toTypedArray()
  }

  override fun isExclusive(): Boolean = false
}
