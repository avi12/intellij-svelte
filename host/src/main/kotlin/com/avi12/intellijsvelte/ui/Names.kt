package com.avi12.intellijsvelte.ui

/** Every attribute a widget understands, spelled as the Svelte components send it. */
internal object Attribute {
  const val IS_ENABLED = "isEnabled"
  const val IS_VISIBLE = "isVisible"
  const val TOOLTIP = "tooltip"

  /** What the stylesheets resolved for the element, an object of `ui/style/StyleKey.kt` keys. */
  const val STYLE = "style"

  const val TEXT = "text"
  const val ICON = "icon"
  const val ICON_SRC = "iconSrc"
  const val IS_BOLD = "isBold"
  const val IS_DEFAULT = "isDefault"
  const val VALUE = "value"
  const val PLACEHOLDER = "placeholder"
  const val ROWS = "rows"
  const val IS_SELECTED = "isSelected"
  const val ITEMS = "items"
  const val SUGGESTIONS = "suggestions"
  const val SELECTED_INDEX = "selectedIndex"
  const val IS_VERTICAL = "isVertical"
  const val IS_OPEN = "isOpen"
  const val PROPORTION = "proportion"
  const val TITLE = "title"
  const val IS_INDETERMINATE = "isIndeterminate"
  const val SRC = "src"
  const val HTML = "html"
  const val ASSETS_ROOT = "assetsRoot"
  const val HEIGHT = "height"
  const val IS_AUTO_HEIGHT = "isAutoHeight"
  const val ALLOW = "allow"
  const val IS_SUBMITTED_ON_ENTER = "isSubmittedOnEnter"
  const val IS_SEARCHABLE = "isSearchable"
  const val MIN = "min"
  const val MAX = "max"
  const val STEP = "step"
}

/** Every event a widget raises. */
internal object EventName {
  const val CLICK = "click"
  const val INPUT = "input"
  const val SUBMIT = "submit"
  const val CHANGE = "change"
  const val SELECT = "select"
  const val ACTIVATE = "activate"
  const val MESSAGE = "message"

  /** What the IDE alone sees of a component: the pointer on it, a press, the focus; `HostState` lists them. */
  const val STATE = "state"
}

/** Every tag of `src/protocol/tag.ts`. */
internal object Tag {
  const val PANEL = "panel"
  const val LABEL = "label"
  const val LINK = "link"
  const val BUTTON = "button"
  const val TEXT_FIELD = "text-field"
  const val PASSWORD_FIELD = "password-field"
  const val NUMBER_FIELD = "number-field"
  const val SLIDER = "slider"
  const val TEXT_AREA = "text-area"
  const val CHECK_BOX = "check-box"
  const val COMBO_BOX = "combo-box"
  const val LIST = "list"
  const val SCROLL_PANE = "scroll-pane"
  const val REVEAL = "reveal"
  const val SPLITTER = "splitter"
  const val TABS = "tabs"
  const val TAB = "tab"
  const val SEPARATOR = "separator"
  const val PROGRESS_BAR = "progress-bar"
  const val SPINNER = "spinner"
  const val WEB_VIEW = "web-view"
}
