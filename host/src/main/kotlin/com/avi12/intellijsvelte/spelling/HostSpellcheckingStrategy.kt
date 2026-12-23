package com.avi12.intellijsvelte.spelling

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.coveredFileOf
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiElement
import com.intellij.spellchecker.inspections.PlainTextSplitter
import com.intellij.spellchecker.inspections.SpellCheckingInspection
import com.intellij.spellchecker.tokenizer.SpellcheckingStrategy
import com.intellij.spellchecker.tokenizer.TokenConsumer
import com.intellij.spellchecker.tokenizer.Tokenizer

/**
 * Spellchecking of the files a spelling provider covers, whatever their language: only the leaves of the tree are
 * tokenized, each within the stretches the app lets the spellchecker look at. Other files go to the next strategy.
 */
internal class HostSpellcheckingStrategy :
  SpellcheckingStrategy(),
  HostExtension {
  override fun isMyContext(element: PsiElement): Boolean {
    val file = coveredFileOf(element) ?: return false
    return LanguageKind.SPELLING.covering(element.project, file.path).isNotEmpty()
  }

  override fun elementFitsScope(
    element: PsiElement,
    scope: Set<SpellCheckingInspection.SpellCheckingScope>
  ): Boolean = true

  override fun getTokenizer(element: PsiElement): Tokenizer<*> {
    val isLeaf = element.firstChild == null
    return if (isLeaf) {
      ProviderTokenizer
    } else {
      EMPTY_TOKENIZER
    }
  }

  private object ProviderTokenizer :
    Tokenizer<PsiElement>(),
    HostExtension {
    override fun tokenize(
      element: PsiElement,
      consumer: TokenConsumer
    ) {
      val file = coveredFileOf(element) ?: return
      val document = FileDocumentManager.getInstance().getDocument(file) ?: return
      val canWait = !ApplicationManager.getApplication().isDispatchThread
      val answers = element.project.service<SpellingAnswers>().of(file, document, canWait)
      val start = element.textRange.startOffset
      val text = element.text
      SpellingRanges.toCheck(answers, start, start + text.length).forEach {
        val range = TextRange(it.first - start, it.last + 1 - start)
        consumer.consumeToken(element, text, false, 0, range, PlainTextSplitter.getInstance())
      }
    }
  }
}
