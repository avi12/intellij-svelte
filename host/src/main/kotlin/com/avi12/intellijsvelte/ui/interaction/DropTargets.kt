package com.avi12.intellijsvelte.ui.interaction

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.wire.Field
import com.intellij.ide.dnd.DnDDropHandler
import com.intellij.ide.dnd.DnDEvent
import com.intellij.ide.dnd.DnDNativeTarget
import com.intellij.ide.dnd.DnDSupport
import com.intellij.ide.dnd.DnDTargetChecker
import com.intellij.ide.dnd.FileCopyPasteUtil
import com.intellij.openapi.Disposable
import com.intellij.ui.awt.RelativeRectangle
import java.awt.Rectangle
import java.awt.datatransfer.DataFlavor
import javax.swing.JComponent

private fun nativeOf(event: DnDEvent): DnDNativeTarget.EventInfo? = event.attachedObject as? DnDNativeTarget.EventInfo

private fun textOf(event: DnDEvent): String? {
  val transferable = nativeOf(event)?.transferable ?: return null
  return runCatching { transferable.getTransferData(DataFlavor.stringFlavor) as? String }.getOrNull()
}

private fun filesOf(event: DnDEvent) =
  ActiveDrag.payload?.files ?: FileCopyPasteUtil.getFileListFromAttachedObject(event.attachedObject)

private fun offeredBy(event: DnDEvent): Set<String> {
  val own = ActiveDrag.payload
  val flavors = nativeOf(event)?.flavors.orEmpty()
  // A drag from another app may not hand its data out before the drop, so its flavors say what it has
  val hasFiles = filesOf(event).isNotEmpty() || (own == null && DataFlavor.javaFileListFlavor in flavors)
  val hasText = own == null && DataFlavor.stringFlavor in flavors
  return own?.data?.keys.orEmpty() +
    listOfNotNull(FILES_TYPE.takeIf { hasFiles }, TEXT_TYPE.takeIf { hasText })
}

private fun payloadOf(
  event: DnDEvent,
  control: JComponent,
  items: ItemTargets?
): JsonValue {
  val own = ActiveDrag.payload
  val point = event.getPointOn(control)
  val hit = items?.itemAt(point) ?: ItemHit()
  val position = hit.bounds?.let { dropPositionAt(point.y, it.y, it.height) } ?: DropPosition.ON
  val data = own?.data ?: listOfNotNull(textOf(event)?.let { TEXT_TYPE to it }).toMap()
  val source = own?.let { JsonObject(it.selected.members()) } ?: JsonNull
  return JsonObject(
    targetMembers(point, hit) +
      mapOf(
        Field.POSITION to position.wireName.toJson(),
        Field.DATA to JsonObject(data.mapValues { it.value.toJson() }),
        Field.FILES to JsonArray(filesOf(event).map { it.path.replace('\\', '/').toJson() }),
        Field.SOURCE to source
      )
  )
}

/**
 * Makes [widget]'s control take drops of [accepted] types through the IDE's own drag and drop, so drags from the
 * Project view,
 * editors, other apps and the plugin's own components all arrive.
 */
internal fun installDropTarget(
  widget: Widget,
  accepted: Set<String>,
  parent: Disposable,
  dropped: (JsonValue) -> Unit
) {
  val control = widget.control
  val items = widget.items
  DnDSupport
    .createBuilder(control)
    .disableAsSource()
    .enableAsNativeTarget()
    .setTargetChecker(
      DnDTargetChecker { event ->
        val isTaken = isDropAccepted(accepted, offeredBy(event))
        event.isDropPossible = isTaken
        if (isTaken) {
          val bounds = items?.itemAt(event.getPointOn(control))?.bounds ?: Rectangle(control.size)
          val area = RelativeRectangle(control, bounds)
          event.setHighlighting(area, DnDEvent.DropTargetHighlightingType.RECTANGLE)
        }
        false
      }
    ).setDropHandler(DnDDropHandler { event -> dropped(payloadOf(event, control, items)) })
    .setDisposableParent(parent)
    .install()
}
