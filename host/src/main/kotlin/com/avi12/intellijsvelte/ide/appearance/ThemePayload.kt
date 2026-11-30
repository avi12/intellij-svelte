package com.avi12.intellijsvelte.ide.appearance

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field

internal fun themePayload(): JsonValue =
  jsonObject(Field.IS_DARK to IdeAppearance.isDark.toJson(), Field.NAME to IdeAppearance.themeName.toJson())
