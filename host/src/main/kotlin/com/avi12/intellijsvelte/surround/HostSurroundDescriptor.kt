package com.avi12.intellijsvelte.surround

import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.coveredPath
import com.avi12.intellijsvelte.wire.Field
import com.intellij.lang.surroundWith.SurroundDescriptor
import com.intellij.lang.surroundWith.Surrounder
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile

/** The templates and components of every surround entrypoint; registered once per language the entrypoints name. */
class HostSurroundDescriptor : SurroundDescriptor {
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

  // Set by getElementsToSurround, which the platform calls just before getSurrounders, on the same thread
  @Volatile
  private var offered: List<Surrounder> = emptyList()

  /** The selection is what gets surrounded, so the file stands for the elements. */
  override fun getElementsToSurround(
    file: PsiFile,
    startOffset: Int,
    endOffset: Int
  ): Array<PsiElement> {
    val isCovered = LanguageKind.SURROUND.covering(file.project, file.coveredPath).isNotEmpty()
    val isSurroundable = isCovered && startOffset < endOffset
    if (!isSurroundable) {
      offered = emptyList()
      return PsiElement.EMPTY_ARRAY
    }
    offered = SurroundComponents.offered(file, startOffset, endOffset)
    return arrayOf(file)
  }

  override fun getSurrounders(): Array<Surrounder> = (declared.toList() + offered).toTypedArray()

  override fun isExclusive(): Boolean = false
}
