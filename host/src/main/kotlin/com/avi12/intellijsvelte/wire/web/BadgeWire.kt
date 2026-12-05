package com.avi12.intellijsvelte.wire.web

import com.avi12.intellijsvelte.wire.Field

/** The message of navigator.setAppBadge: mirrors `src/protocol/areas/web/badge.ts`. */
internal object BadgeMessage {
  const val SET_APP_BADGE = "setAppBadge"
}

/** The member names of that message. */
internal object BadgeField {
  const val TEXT = Field.TEXT
}
