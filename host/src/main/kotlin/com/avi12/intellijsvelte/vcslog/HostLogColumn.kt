package com.avi12.intellijsvelte.vcslog

import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectLocator
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.ui.ColoredTableCellRenderer
import com.intellij.vcs.log.data.LoadingDetails
import com.intellij.vcs.log.ui.table.GraphTableModel
import com.intellij.vcs.log.ui.table.VcsLogGraphTable
import com.intellij.vcs.log.ui.table.column.VcsLogCustomColumn
import java.lang.ref.WeakReference
import javax.swing.JTable
import javax.swing.table.TableCellRenderer

/** A column of the VCS Log; the build writes a subclass per `.column` entrypoint. */
open class HostLogColumn(
  private val provider: String
) : VcsLogCustomColumn<String> {
  private val tables = mutableListOf<WeakReference<JTable>>()
  private val cells = ColumnCells(provider) { tables.forEach { it.get()?.repaint() } }

  private val spec: ProviderSpec?
    get() = LanguageKind.COLUMN.providers.firstOrNull { it.provider == provider }

  override val id: String get() = "intellij-svelte.$provider"

  override val localizedName: String get() = spec?.settings?.member(Field.TITLE)?.stringOrNull() ?: provider

  override val isDynamic: Boolean = true

  override fun isEnabledByDefault(): Boolean =
    spec?.settings?.member(Field.IS_SHOWN_BY_DEFAULT)?.booleanOrNull() != false

  override fun isAvailable(
    project: Project,
    roots: Collection<VirtualFile>
  ): Boolean = LanguageKind.COLUMN.active(project).any { it.provider == provider }

  override fun getValue(
    model: GraphTableModel,
    row: Int
  ): String {
    val commit = model.getCommitMetadata(row) ?: return ""
    val isLoading = commit is LoadingDetails
    if (isLoading) {
      return ""
    }
    val project = ProjectLocator.getInstance().guessProjectForFile(commit.root) ?: return ""
    return cells.of(project, commit)
  }

  override fun getStubValue(model: GraphTableModel): String = ""

  override fun createTableCellRenderer(table: VcsLogGraphTable): TableCellRenderer {
    tables.removeAll { it.get() == null }
    tables.add(WeakReference(table))
    return object : ColoredTableCellRenderer() {
      override fun customizeCellRenderer(
        table: JTable,
        value: Any?,
        selected: Boolean,
        hasFocus: Boolean,
        row: Int,
        column: Int
      ) {
        append(value?.toString().orEmpty())
      }
    }
  }
}
