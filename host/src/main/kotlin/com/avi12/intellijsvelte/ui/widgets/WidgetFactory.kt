package com.avi12.intellijsvelte.ui.widgets

import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.widgets.button.ButtonWidget
import com.avi12.intellijsvelte.ui.widgets.button.CheckBoxWidget
import com.avi12.intellijsvelte.ui.widgets.button.RadioWidget
import com.avi12.intellijsvelte.ui.widgets.button.SwitchWidget
import com.avi12.intellijsvelte.ui.widgets.button.ToolbarWidget
import com.avi12.intellijsvelte.ui.widgets.canvas.CanvasWidget
import com.avi12.intellijsvelte.ui.widgets.collection.CellWidget
import com.avi12.intellijsvelte.ui.widgets.collection.ListWidget
import com.avi12.intellijsvelte.ui.widgets.collection.table.TableWidget
import com.avi12.intellijsvelte.ui.widgets.collection.tree.TreeWidget
import com.avi12.intellijsvelte.ui.widgets.dialog.DialogWidget
import com.avi12.intellijsvelte.ui.widgets.input.ComboBoxWidget
import com.avi12.intellijsvelte.ui.widgets.input.NumberFieldWidget
import com.avi12.intellijsvelte.ui.widgets.input.PasswordFieldWidget
import com.avi12.intellijsvelte.ui.widgets.input.SearchFieldWidget
import com.avi12.intellijsvelte.ui.widgets.input.SliderWidget
import com.avi12.intellijsvelte.ui.widgets.input.TextAreaWidget
import com.avi12.intellijsvelte.ui.widgets.input.TextFieldWidget
import com.avi12.intellijsvelte.ui.widgets.layout.PanelWidget
import com.avi12.intellijsvelte.ui.widgets.layout.RevealWidget
import com.avi12.intellijsvelte.ui.widgets.layout.ScrollPaneWidget
import com.avi12.intellijsvelte.ui.widgets.layout.SplitterWidget
import com.avi12.intellijsvelte.ui.widgets.layout.TabWidget
import com.avi12.intellijsvelte.ui.widgets.layout.TabsWidget
import com.avi12.intellijsvelte.ui.widgets.overlay.PopupWidget
import com.avi12.intellijsvelte.ui.widgets.overlay.TooltipWidget
import com.avi12.intellijsvelte.ui.widgets.picture.SvgImageWidget
import com.avi12.intellijsvelte.webview.WebViewWidget

/** The widget of every tag. A new widget is one entry here. */
internal object WidgetFactory {
  private val constructors: Map<String, (WidgetContext) -> Widget> =
    mapOf(
      Tag.PANEL to { PanelWidget() },
      Tag.LABEL to { LabelWidget() },
      Tag.LINK to ::LinkWidget,
      Tag.BUTTON to ::ButtonWidget,
      Tag.TEXT_FIELD to ::TextFieldWidget,
      Tag.PASSWORD_FIELD to ::PasswordFieldWidget,
      Tag.NUMBER_FIELD to ::NumberFieldWidget,
      Tag.SLIDER to ::SliderWidget,
      Tag.TEXT_AREA to ::TextAreaWidget,
      Tag.CHECK_BOX to ::CheckBoxWidget,
      Tag.SWITCH to ::SwitchWidget,
      Tag.COMBO_BOX to ::ComboBoxWidget,
      Tag.LIST to ::ListWidget,
      Tag.SCROLL_PANE to { ScrollPaneWidget() },
      Tag.REVEAL to { RevealWidget() },
      Tag.SPLITTER to { SplitterWidget() },
      Tag.TABS to ::TabsWidget,
      Tag.TAB to ::TabWidget,
      Tag.SEPARATOR to { SeparatorWidget() },
      Tag.WEB_VIEW to ::WebViewWidget,
      Tag.PROGRESS_BAR to { ProgressBarWidget() },
      Tag.SPINNER to { SpinnerWidget() },
      Tag.HTML_PANE to ::HtmlPaneWidget,
      Tag.SVG_IMAGE to { SvgImageWidget() },
      Tag.CANVAS to ::CanvasWidget,
      Tag.POPUP to ::PopupWidget,
      Tag.TOOLTIP to { TooltipWidget() },
      Tag.CELL to ::CellWidget,
      Tag.TREE to ::TreeWidget,
      Tag.TABLE to ::TableWidget,
      Tag.DIALOG to ::DialogWidget,
      Tag.SEARCH_FIELD to ::SearchFieldWidget,
      Tag.RADIO to ::RadioWidget,
      Tag.TOOLBAR to ::ToolbarWidget
    )

  fun create(
    tag: String,
    context: WidgetContext
  ): Widget = constructors[tag]?.invoke(context) ?: UnknownWidget(tag)
}
