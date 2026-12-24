package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.ui.style.cursor.CursorPicture

/** `pointer-events`: whether the pointer finds the element or what is under it. */
internal enum class PointerEvents(
  override val wireName: String
) : WireWord {
  AUTO("auto"),
  NONE("none")
}

/** `user-select`: what of an element's text the user can select. */
internal enum class UserSelect(
  override val wireName: String
) : WireWord {
  AUTO("auto"),
  NONE("none"),
  TEXT("text"),
  ALL("all")
}

/** `appearance`: which native look an element gives up; `auto` is null. */
internal enum class NativeLook(
  override val wireName: String
) : WireWord {
  NONE("none"),
  BASE("base-select")
}

/** `resize`: which sides the user may drag. */
internal enum class Resizing(
  override val wireName: String,
  val isAcross: Boolean,
  val isDown: Boolean
) : WireWord {
  BOTH("both", true, true),
  HORIZONTAL("horizontal", true, false),
  VERTICAL("vertical", false, true)
}

internal enum class CaretShape(
  override val wireName: String
) : WireWord {
  BAR("bar"),
  BLOCK("block"),
  UNDERSCORE("underscore")
}

/** `ime-mode`: what the input method does when the input gets the keyboard. */
internal enum class ImeMode(
  override val wireName: String
) : WireWord {
  ACTIVE("active"),
  INACTIVE("inactive"),
  DISABLED("disabled")
}

/** `frame-sizing`: the side of a web view that follows its page. */
internal enum class FrameSide(
  override val wireName: String
) : WireWord {
  HEIGHT("height"),
  WIDTH("width")
}

/** `speak-as`: how a screen reader says the text. */
internal enum class SpeakAs(
  override val wireName: String
) : WireWord {
  SPELL_OUT("spell-out"),
  DIGITS("digits"),
  LITERAL_PUNCTUATION("literal-punctuation"),
  NO_PUNCTUATION("no-punctuation")
}

/** How long, in milliseconds, the pointer rests before a tooltip shows and after it left; null is the IDE's own. */
internal data class InterestDelays(
  val start: Int? = null,
  val end: Int? = null
)

/** What the stylesheets say of how the user works with an element: the pointer, the keyboard, the caret, scrolling. */
internal data class Interaction(
  /** What `cursor` tries before its keyword. */
  val cursorPictures: List<CursorPicture> = emptyList(),
  /** Null when the stylesheets say nothing. */
  val pointerEvents: PointerEvents? = null,
  val isInert: Boolean = false,
  val userSelect: UserSelect = UserSelect.AUTO,
  val nativeLook: NativeLook? = null,
  val resizing: Resizing? = null,
  val isWindowDragged: Boolean = false,
  /** Null is the platform's own caret. */
  val caretShape: CaretShape? = null,
  val isCaretSteady: Boolean = false,
  val imeMode: ImeMode? = null,
  val frameSide: FrameSide? = null,
  val speakAs: Set<SpeakAs> = emptySet(),
  val delays: InterestDelays = InterestDelays(),
  val scroll: ScrollStyle = ScrollStyle()
) {
  companion object {
    fun parse(json: JsonValue) =
      Interaction(
        cursorPictures = CursorPicture.listOf(json.member(StyleKey.CURSOR)),
        pointerEvents = json.word<PointerEvents>(StyleKey.POINTER_EVENTS),
        isInert = json.member(StyleKey.INTERACTIVITY).stringOrNull() == "inert",
        userSelect = json.word<UserSelect>(StyleKey.USER_SELECT) ?: UserSelect.AUTO,
        nativeLook = json.word<NativeLook>(StyleKey.APPEARANCE),
        resizing = json.word<Resizing>(StyleKey.RESIZE),
        isWindowDragged = json.member(StyleKey.WINDOW_DRAG).stringOrNull() == "move",
        caretShape = json.word<CaretShape>(StyleKey.CARET_SHAPE),
        isCaretSteady = json.member(StyleKey.CARET_ANIMATION).stringOrNull() == "manual",
        imeMode = json.word<ImeMode>(StyleKey.IME_MODE),
        frameSide = json.word<FrameSide>(StyleKey.FRAME_SIZING),
        speakAs =
          json
            .member(StyleKey.SPEAK_AS)
            .stringsOrEmpty()
            .mapNotNull { wordOf<SpeakAs>(it) }
            .toSet(),
        delays =
          InterestDelays(
            json.member(StyleKey.INTEREST_DELAY_START).intOrNull(),
            json.member(StyleKey.INTEREST_DELAY_END).intOrNull()
          ),
        scroll = ScrollStyle.parse(json)
      )
  }
}
