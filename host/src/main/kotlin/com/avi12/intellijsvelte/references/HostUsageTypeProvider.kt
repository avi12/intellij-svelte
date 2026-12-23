package com.avi12.intellijsvelte.references

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.LanguageKind
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.psi.PsiElement
import com.intellij.usages.PsiElementUsageTarget
import com.intellij.usages.UsageTarget
import com.intellij.usages.impl.rules.UsageType
import com.intellij.usages.impl.rules.UsageTypeProviderEx
import java.util.concurrent.ConcurrentHashMap

/**
 * The group Find Usages lists a usage of the app's links under: the `usageType` of the links the usage's element
 * holds that lead to what is searched. The IDE asks per element, so links of different types in one element (in
 * plain text, the whole file) leave the IDE's own grouping. Reads only what is known, which the search awaited.
 */
class HostUsageTypeProvider :
  UsageTypeProviderEx,
  HostExtension {
  override fun getUsageType(element: PsiElement): UsageType? = getUsageType(element, UsageTarget.EMPTY_ARRAY)

  override fun getUsageType(
    element: PsiElement,
    targets: Array<out UsageTarget>
  ): UsageType? {
    val psiFile = element.containingFile ?: return null
    val file = psiFile.originalFile.virtualFile ?: return null
    val document = psiFile.viewProvider.document ?: return null
    if (LanguageKind.REFERENCES.covering(psiFile.project, file.path).isEmpty()) {
      return null
    }
    val places = targets.mapNotNull { (it as? PsiElementUsageTarget)?.element?.let(SearchedPlace::of) }
    val range = element.textRange
    val types =
      psiFile.project
        .service<ReferenceLinks>()
        .known(file, document)
        .filter { range.startOffset <= it.start && it.end <= range.endOffset }
        .filter { link -> places.isEmpty() || places.any { it.isNamedBy(link.target) } }
        .map { it.usageType }
        .distinct()
    return types.singleOrNull()?.let(service<UsageTypes>()::named)
  }
}

/** One type per name, so the usages of a name fall into one group: the IDE tells types apart by identity. */
@Service(Service.Level.APP)
internal class UsageTypes {
  private val types = ConcurrentHashMap<String, UsageType>()

  fun named(name: String): UsageType = types.computeIfAbsent(name) { UsageType { it } }
}
