package com.avi12.intellijsvelte.webview.page

/**
 * What an offscreen document has beside [PageShim]: `chrome.runtime.sendMessage` and `chrome.runtime.onMessage`,
 * over the same `{ id, request }` and `{ id, response }` the plugin's side reads.
 */
internal object RuntimeShim {
  val SCRIPT =
    """
    (function () {
      var chrome = window.chrome = window.chrome || {};
      if (chrome.runtime && chrome.runtime.onMessage) { return; }
      var api = window.acquireVsCodeApi();
      var listeners = [];
      var waiting = {};
      var last = 0;
      function answer(id, request) {
        var isAnswered = false;
        var isLater = false;
        function reply(response) {
          if (isAnswered) { return; }
          isAnswered = true;
          api.postMessage({ id: id, response: response === undefined ? null : response });
        }
        function fail(error) { api.postMessage({ id: id, error: String(error) }); }
        listeners.forEach(function (listener) {
          var returned = listener(request, {}, reply);
          var isPromise = !!returned && typeof returned.then === "function";
          if (isPromise) { returned.then(reply, fail); }
          isLater = isLater || isPromise || returned === true;
        });
        if (!isLater) { reply(null); }
      }
      chrome.runtime = chrome.runtime || {};
      chrome.runtime.onMessage = {
        addListener: function (listener) { if (listeners.indexOf(listener) < 0) { listeners.push(listener); } },
        removeListener: function (listener) { listeners = listeners.filter(function (each) { return each !== listener; }); },
        hasListener: function (listener) { return listeners.indexOf(listener) >= 0; }
      };
      chrome.runtime.sendMessage = function (message) {
        var id = "page-" + (++last);
        return new Promise(function (resolve, reject) {
          waiting[id] = { resolve: resolve, reject: reject };
          api.postMessage({ id: id, request: message === undefined ? null : message });
        });
      };
      window.addEventListener("message", function (event) {
        var data = event.data;
        if (!data || typeof data.id !== "string") { return; }
        if ("request" in data) { answer(data.id, data.request); return; }
        var asked = waiting[data.id];
        if (!asked) { return; }
        delete waiting[data.id];
        if (data.error === undefined) { asked.resolve(data.response); } else { asked.reject(new Error(data.error)); }
      });
    })();
    """.trimIndent()
}
