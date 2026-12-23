package com.avi12.intellijsvelte.ui.layout.position

import com.avi12.intellijsvelte.ui.layout.FlexLayout
import com.avi12.intellijsvelte.ui.layout.position.surface.Seat
import com.avi12.intellijsvelte.ui.style.Style
import java.awt.Component

/** The style this component is laid out with, when a panel of the app lays it out. */
internal fun Component.styleOfChild(): Style? = Seat.of(this)?.style ?: (parent?.layout as? FlexLayout)?.styleOf(this)
