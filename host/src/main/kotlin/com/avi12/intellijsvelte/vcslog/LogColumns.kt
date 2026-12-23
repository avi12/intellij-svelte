package com.avi12.intellijsvelte.vcslog

import com.intellij.openapi.components.Service
import com.intellij.openapi.project.Project
import java.lang.ref.WeakReference
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArrayList
import javax.swing.JTable

/** What one project's Log shows in the app's columns: a column is one object for every project, so it holds nothing. */
@Service(Service.Level.PROJECT)
internal class LogColumns(
  private val project: Project
) {
  private val tables = CopyOnWriteArrayList<WeakReference<JTable>>()
  private val cells = ConcurrentHashMap<String, ColumnCells>()

  fun cellsOf(provider: String): ColumnCells =
    cells.computeIfAbsent(provider) { ColumnCells(project, it, ::repaintTables) }

  /** Has [table] drawn again whenever cells arrive, for as long as it is around. */
  fun watch(table: JTable) {
    tables.removeIf { held ->
      val shown = held.get()
      shown == null || shown === table
    }
    tables.add(WeakReference(table))
  }

  private fun repaintTables() = tables.forEach { it.get()?.repaint() }
}
