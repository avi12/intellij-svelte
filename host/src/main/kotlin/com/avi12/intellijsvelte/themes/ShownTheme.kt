package com.avi12.intellijsvelte.themes

import com.intellij.ide.ui.LafManager

/**
 * Runs [change] and keeps the theme that was on screen: the IDE leaves a theme whose registration is taken back, so a
 * theme registered again under its id is chosen again. On the UI thread.
 */
internal fun <T> keepingShownTheme(change: () -> T): T {
  val manager = LafManager.getInstance()
  val shown = manager.currentUIThemeLookAndFeel?.id
  val result = change()
  val isStillShown = manager.currentUIThemeLookAndFeel?.id == shown
  if (isStillShown) {
    return result
  }
  manager.installedThemes.firstOrNull { it.id == shown }?.let {
    manager.setCurrentLookAndFeel(it, false)
    manager.updateUI()
  }
  return result
}
