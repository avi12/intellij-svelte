package com.avi12.intellijsvelte.properties

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.ide.util.PropertiesComponent
import com.intellij.openapi.application.ApplicationManager

/** Named strings in the IDE's own store: the project's, or the one every project shares when `isGlobal` is set. */
internal fun propertyHandlers(context: IdeContext): Map<String, IdeHandler> {
  fun store(data: JsonValue): PropertiesComponent {
    val isGlobal = data.member(Field.IS_GLOBAL).booleanOrNull() ?: false
    return PropertiesComponent.getInstance().takeIf { isGlobal } ?: PropertiesComponent.getInstance(context.project)
  }
  forwardOtherProjects(context)
  return mapOf(
    MessageType.READ_PROPERTY to { data -> store(data).getValue(data.requireString(Field.KEY)).toJson() },
    MessageType.WRITE_PROPERTY to { data ->
      val key = data.requireString(Field.KEY)
      val value = data.requireString(Field.VALUE)
      store(data).setValue(key, value)
      val isGlobal = data.member(Field.IS_GLOBAL).booleanOrNull() == true
      if (isGlobal) {
        publisher().changed(origin = context.project, key = key, value = value)
      }
      JsonNull
    }
  )
}

private fun publisher(): PropertyChanges =
  ApplicationManager.getApplication().messageBus.syncPublisher(PropertyChanges.TOPIC)

private fun forwardOtherProjects(context: IdeContext) {
  val forward =
    PropertyChanges { origin, key, value ->
      val isFromOtherProject = origin != context.project
      if (isFromOtherProject) {
        context.send(
          MessageType.PROPERTY_CHANGED,
          jsonObject(Field.KEY to key.toJson(), Field.VALUE to value.toJson())
        )
      }
    }
  ApplicationManager
    .getApplication()
    .messageBus
    .connect(context.parent)
    .subscribe(PropertyChanges.TOPIC, forward)
}
