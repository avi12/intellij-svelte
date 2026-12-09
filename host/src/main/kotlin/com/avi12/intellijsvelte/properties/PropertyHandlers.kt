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
import com.intellij.openapi.components.service

/**
 * Named strings in the IDE's own store: the project's, or the one every project shares when `isGlobal` is set;
 * `isRoaming` keeps one where Settings Sync carries it.
 */
internal fun propertyHandlers(context: IdeContext): Map<String, IdeHandler> {
  fun JsonValue.isSet(field: String) = member(field).booleanOrNull() == true

  fun store(isGlobal: Boolean): PropertiesComponent =
    PropertiesComponent.getInstance().takeIf { isGlobal } ?: PropertiesComponent.getInstance(context.project)

  fun read(data: JsonValue): String? {
    val key = data.requireString(Field.KEY)
    if (data.isSet(Field.IS_ROAMING)) {
      return service<RoamingProperties>().valueOf(key)
    }
    return store(data.isSet(Field.IS_GLOBAL)).getValue(key)
  }

  fun write(data: JsonValue) {
    val key = data.requireString(Field.KEY)
    val value = data.requireString(Field.VALUE)
    val isRoaming = data.isSet(Field.IS_ROAMING)
    val isGlobal = data.isSet(Field.IS_GLOBAL)
    if (isRoaming) {
      service<RoamingProperties>().setValue(key, value)
    } else {
      store(isGlobal).setValue(key, value)
    }
    val isShared = isRoaming || isGlobal
    if (isShared) {
      publisher().changed(origin = context.project, key = key, value = value)
    }
  }
  forwardOtherProjects(context)
  return mapOf(
    MessageType.READ_PROPERTY to { data -> read(data).toJson() },
    MessageType.WRITE_PROPERTY to { data ->
      write(data)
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
