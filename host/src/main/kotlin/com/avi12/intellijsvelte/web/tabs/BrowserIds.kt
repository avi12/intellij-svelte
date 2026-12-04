package com.avi12.intellijsvelte.web.tabs

import com.intellij.openapi.components.Service
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectManager
import com.intellij.openapi.vfs.VirtualFile
import java.util.WeakHashMap

/** The projects that have a window. */
internal fun windowProjects(): List<Project> =
  ProjectManager.getInstance().openProjects.filterNot { it.isDisposed || it.isDefault }

/**
 * The numbers `chrome.tabs` and `chrome.windows` name things by, the same for every project's host. A window is an
 * open project and a tab is a file open in it; both keep their number while open. Used on the UI thread only.
 */
@Service(Service.Level.APP)
internal class BrowserIds {
  private val windows = WeakHashMap<Project, Int>()
  private val tabs = WeakHashMap<Project, MutableMap<VirtualFile, Int>>()
  private var lastWindowId = 0
  private var lastTabId = 0

  fun windowId(project: Project): Int = windows.getOrPut(project) { ++lastWindowId }

  fun tabId(
    project: Project,
    file: VirtualFile
  ): Int = tabs.getOrPut(project) { mutableMapOf() }.getOrPut(file) { ++lastTabId }

  /** Forgets the tabs of a project that are no longer open, so a reopened file is a new tab. */
  fun retainTabs(
    project: Project,
    open: Set<VirtualFile>
  ) {
    tabs[project]?.keys?.retainAll(open)
  }

  fun requireProject(windowId: Int): Project =
    windowProjects().firstOrNull { windowId(it) == windowId } ?: error("No window with id: $windowId.")

  fun requireTab(tabId: Int): Pair<Project, VirtualFile> {
    val found =
      windowProjects().firstNotNullOfOrNull { project ->
        val entry = tabs[project]?.entries?.firstOrNull { it.value == tabId }
        entry?.let { project to it.key }
      }
    return found ?: error("No tab with id: $tabId.")
  }
}
