(function () {
  const chrome = (window.chrome = window.chrome || {});
  if (chrome.runtime && chrome.runtime.onMessage) {
    return;
  }

  const api = window.acquireVsCodeApi();
  let listeners = [];
  const waiting = {};
  let last = 0;
  function answer({ id, request }) {
    let isAnswered = false;
    let isLater = false;
    function reply(response) {
      if (isAnswered) {
        return;
      }

      isAnswered = true;
      api.postMessage({
        id,
        response: response === undefined ? null : response
      });
    }
    function fail(error) {
      api.postMessage({
        id,
        error: String(error)
      });
    }
    for (const listener of listeners) {
      const returned = listener(request, {}, reply);
      const isPromise = !!returned && typeof returned.then === "function";
      if (isPromise) {
        returned.then(reply, fail);
      }

      isLater = isLater || isPromise || returned === true;
    }

    if (!isLater) {
      reply(null);
    }
  }
  chrome.runtime = chrome.runtime || {};
  chrome.runtime.onMessage = {
    addListener(listener) {
      if (listeners.indexOf(listener) < 0) {
        listeners.push(listener);
      }
    },
    removeListener(listener) {
      listeners = listeners.filter(function (each) {
        return each !== listener;
      });
    },
    hasListener(listener) {
      return listeners.indexOf(listener) >= 0;
    }
  };
  chrome.runtime.sendMessage = function (message) {
    const id = "page-" + ++last;
    return new Promise(function (resolve, reject) {
      waiting[id] = {
        resolve,
        reject
      };
      api.postMessage({
        id,
        request: message === undefined ? null : message
      });
    });
  };
  window.addEventListener("message", function (event) {
    const data = event.data;
    if (!data || typeof data.id !== "string") {
      return;
    }

    if ("request" in data) {
      answer({
        id: data.id,
        request: data.request
      });
      return;
    }

    const asked = waiting[data.id];
    if (!asked) {
      return;
    }

    delete waiting[data.id];

    if (data.error === undefined) {
      asked.resolve(data.response);
    } else {
      asked.reject(new Error(data.error));
    }
  });
})();
