package com.avi12.intellijsvelte.vcs.log

import com.intellij.ui.JBColor
import com.intellij.vcs.log.RefGroup
import com.intellij.vcs.log.VcsLogRefManager
import com.intellij.vcs.log.VcsRef
import com.intellij.vcs.log.VcsRefType
import java.awt.Color
import java.io.DataInput
import java.io.DataOutput

/** The kind of a name in the log, with the color of its label. */
internal data class HostRefType(
  val ref: RefName
) : VcsRefType {
  override fun isBranch(): Boolean = ref != RefName.TAG

  override fun getBackgroundColor(): Color =
    when (ref) {
      RefName.HEAD -> JBColor.YELLOW
      RefName.BRANCH -> JBColor.GREEN
      RefName.REMOTE -> JBColor.MAGENTA
      RefName.TAG -> JBColor.GRAY
    }
}

private class HostRefGroup(
  private val ref: VcsRef
) : RefGroup {
  override fun getName(): String = ref.name

  override fun getRefs(): List<VcsRef> = listOf(ref)

  override fun getColors(): List<Color> = listOf(ref.type.backgroundColor)
}

/** How the log orders and labels the app's branches and tags: the head first, then by kind and name. */
internal object HostRefManager : VcsLogRefManager {
  private val order =
    compareBy<VcsRef> { (it.type as? HostRefType)?.ref?.ordinal ?: RefName.entries.size }.thenBy { it.name }

  override fun getBranchLayoutComparator(): Comparator<VcsRef> = order

  override fun getLabelsOrderComparator(): Comparator<VcsRef> = order

  override fun groupForBranchFilter(refs: Collection<VcsRef>): List<RefGroup> =
    refs.sortedWith(order).map(::HostRefGroup)

  override fun groupForTable(
    references: Collection<VcsRef>,
    compact: Boolean,
    showTagNames: Boolean
  ): List<RefGroup> = groupForBranchFilter(references)

  override fun serialize(
    out: DataOutput,
    type: VcsRefType
  ) {
    out.writeInt((type as? HostRefType)?.ref?.ordinal ?: 0)
  }

  override fun deserialize(`in`: DataInput): VcsRefType =
    HostRefType(RefName.entries.getOrNull(`in`.readInt()) ?: RefName.BRANCH)

  override fun isFavorite(reference: VcsRef): Boolean = false

  override fun setFavorite(
    reference: VcsRef,
    favorite: Boolean
  ) = Unit
}
