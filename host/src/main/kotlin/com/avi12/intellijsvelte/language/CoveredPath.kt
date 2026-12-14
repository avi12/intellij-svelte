package com.avi12.intellijsvelte.language

import com.intellij.psi.PsiFile

/** The path `filePatterns` are matched against for a PSI file: its virtual file's, `/` between folders. */
internal val PsiFile.coveredPath: String
  get() = viewProvider.virtualFile.path
