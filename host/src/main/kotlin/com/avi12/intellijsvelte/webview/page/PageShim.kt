package com.avi12.intellijsvelte.webview.page

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.JsonWriter
import com.avi12.intellijsvelte.webview.theme.ThemePalette

/**
 * The script every page of a web view starts with. It gives the page `acquireVsCodeApi()` (so a webview written
 * for VS Code runs as it is) and `window.intellijSvelte`, hands what the plugin posts to the page as `message`
 * events on `window`, and keeps `data-theme` and the theme's CSS variables on `<html>`.
 */
internal object PageShim {
  private const val SEND = "/*send*/"
  private const val THEME = "/*theme*/"
  private const val AUTO_HEIGHT = "/*autoHeight*/"
  private const val AUTO_WIDTH = "/*autoWidth*/"
  private const val BRIDGE = "window.intellijSvelte"
  private val HEAD = Regex("<head[^>]*>", RegexOption.IGNORE_CASE)
  private val HTML = Regex("<html[^>]*>", RegexOption.IGNORE_CASE)
  private val DOCTYPE = Regex("<!doctype[^>]*>", RegexOption.IGNORE_CASE)

  private val TEMPLATE =
    """
    (function () {
      if ($BRIDGE) { return; }
      var STATE_KEY = "intellij-svelte:state";
      var state;
      try { state = JSON.parse(sessionStorage.getItem(STATE_KEY) || "null") || undefined; } catch (error) { state = undefined; }
      function send(signal) { var payload = JSON.stringify(signal); $SEND }
      function whenRooted(run) {
        if (document.documentElement) { run(); } else { document.addEventListener("DOMContentLoaded", run); }
      }
      function whenBodied(run) {
        if (document.body) { run(); } else { document.addEventListener("DOMContentLoaded", run); }
      }
      function applyTheme(theme) {
        whenRooted(function () {
          var root = document.documentElement;
          root.dataset.theme = theme.${ThemePalette.IS_DARK} ? "dark" : "light";
          whenBodied(function () {
            document.body.classList.remove("vscode-light", "vscode-dark");
            document.body.classList.add(theme.${ThemePalette.BODY_CLASS});
          });
          Object.keys(theme.${ThemePalette.VARIABLES}).forEach(function (name) {
            root.style.setProperty(name, theme.${ThemePalette.VARIABLES}[name]);
          });
        });
      }
      function reportHeight(height) {
        send({ ${PageSignal.KIND}: "${PageSignal.HEIGHT}", ${PageSignal.HEIGHT}: Math.ceil(height) });
      }
      var api = {
        postMessage: function (data) {
          send({ ${PageSignal.KIND}: "${PageSignal.MESSAGE}", ${PageSignal.DATA}: data === undefined ? null : data });
        },
        getState: function () { return state; },
        setState: function (next) {
          state = next;
          try { sessionStorage.setItem(STATE_KEY, JSON.stringify(next)); } catch (error) { state = next; }
          return next;
        }
      };
      $BRIDGE = {
        postMessage: api.postMessage,
        reportHeight: reportHeight,
        receive: function (data) { window.dispatchEvent(new MessageEvent("message", { data: data })); },
        applyTheme: applyTheme
      };
      window.acquireVsCodeApi = function () { return api; };
      applyTheme($THEME);
      document.addEventListener("pointerover", function (event) {
        var target = event.target.closest && event.target.closest("[title]");
        if (!target) { return; }
        var box = target.getBoundingClientRect();
        send({
          ${PageSignal.KIND}: "${PageSignal.TITLED}",
          ${PageSignal.LEFT}: Math.round(box.left),
          ${PageSignal.TOP}: Math.round(box.top),
          ${PageSignal.WIDTH}: Math.round(box.width),
          ${PageSignal.BOX_HEIGHT}: Math.round(box.height)
        });
      }, true);
      if ($AUTO_HEIGHT) {
        whenRooted(function () {
          var root = document.documentElement;
          new ResizeObserver(function () { reportHeight(root.getBoundingClientRect().height); }).observe(root);
        });
      }
      if ($AUTO_WIDTH) {
        whenBodied(function () {
          var root = document.documentElement;
          var last;
          function measure() {
            var before = root.style.width;
            root.style.width = "max-content";
            var width = Math.ceil(root.getBoundingClientRect().width);
            root.style.width = before;
            if (width === last) { return; }
            last = width;
            send({ ${PageSignal.KIND}: "${PageSignal.PAGE_WIDTH}", ${PageSignal.PAGE_WIDTH}: width });
          }
          new MutationObserver(measure).observe(document.body, { attributes: true, characterData: true, childList: true, subtree: true });
          window.addEventListener("load", measure);
          measure();
        });
      }
    })();
    """.trimIndent()

  /**
   * The script, for one page: [sendCall] is the statement that hands the JavaScript variable `payload` to the host.
   */
  fun script(
    sendCall: String,
    theme: JsonValue,
    fit: PageFit
  ): String =
    TEMPLATE
      .replace(SEND, sendCall)
      .replace(THEME, JsonWriter.write(theme))
      .replace(AUTO_HEIGHT, (fit == PageFit.HEIGHT).toString())
      .replace(AUTO_WIDTH, (fit == PageFit.WIDTH).toString())

  /** [html] with the script as the first thing its page runs: before any script of the page's own. */
  fun inject(
    html: String,
    script: String
  ): String {
    val tag = "<script>${script.replace("</", "<\\/")}</script>"
    val anchor = HEAD.find(html) ?: HTML.find(html) ?: DOCTYPE.find(html)
    val at = anchor?.range?.last?.plus(1) ?: 0
    return html.substring(0, at) + tag + html.substring(at)
  }

  /** The statement that hands [message] to the page as a `message` event. */
  fun receiveCall(message: JsonValue): String = "$BRIDGE && $BRIDGE.receive(${JsonWriter.write(message)});"

  /** The statement that gives the page a new look. */
  fun themeCall(theme: JsonValue): String = "$BRIDGE && $BRIDGE.applyTheme(${JsonWriter.write(theme)});"
}
