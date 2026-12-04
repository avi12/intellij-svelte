import { createServer } from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import { text as readText } from "node:stream/consumers";

import { z } from "zod";

import { holdUntilStop } from "#src/ide/session.js";
import { open } from "#src/web-apis/page/window.js";

/** The loopback port of every redirect URL: fixed, so it can be registered with a provider. */
const REDIRECT_PORT = 52_871;
const REDIRECT_ADDRESS = "127.0.0.1";
const REDIRECT_HOST = `${REDIRECT_ADDRESS}:${REDIRECT_PORT}`;
const REDIRECT_ORIGIN = `http://${REDIRECT_HOST}`;
const FLOW_TIMEOUT_MS = 300_000;
const MAX_BODY_LENGTH = 65_536;
const HttpStatus = {
  OK: 200,
  NO_CONTENT: 204,
  FORBIDDEN: 403,
  NOT_FOUND: 404
} as const;

// The browser keeps the URL's fragment to itself, so the page hands the whole address back
const REDIRECT_PAGE = `<!doctype html><meta charset="utf-8"><title>Signing in</title><body>Signing in...<script>
fetch(location.pathname, { method: "POST", body: location.href }).then(() => {
  document.body.textContent = "You can close this tab and return to the IDE.";
});
</script>`;

const detailsSchema = z.object({
  url: z.url({ protocol: /^https?$/u }),
  interactive: z.literal(true)
});

let abortRunningFlow: ((reason: Error) => void) | undefined;

/**
 * The address a provider sends the user back to.
 *
 * @example
 *   const redirectUri = identity.getRedirectURL("oauth");
 */
function getRedirectURL(path = "") {
  return `${REDIRECT_ORIGIN}/${path.replace(/^\/+/u, "")}`;
}

/** Answers one request; resolves the redirect URL once the page it served hands it back. */
async function answerRedirect({ request, response }: { request: IncomingMessage; response: ServerResponse }) {
  const isOwnHost = request.headers.host === REDIRECT_HOST;
  if (!isOwnHost) {
    response.writeHead(HttpStatus.FORBIDDEN).end();
    return undefined;
  }

  const isPageLoad = request.method === "GET" && request.url !== "/favicon.ico";
  if (isPageLoad) {
    response.writeHead(HttpStatus.OK, { "content-type": "text/html; charset=utf-8" }).end(REDIRECT_PAGE);
    return undefined;
  }

  const isOwnPage = request.method === "POST" && request.headers.origin === REDIRECT_ORIGIN;
  const isTooLong = Number(request.headers["content-length"]) > MAX_BODY_LENGTH;
  if (!isOwnPage || isTooLong) {
    response.writeHead(HttpStatus.NOT_FOUND).end();
    return undefined;
  }

  const address = await readText(request);
  response.writeHead(HttpStatus.NO_CONTENT, { connection: "close" }).end();
  return address.startsWith(`${REDIRECT_ORIGIN}/`) ? address : undefined;
}

/**
 * Opens a provider's sign-in page in the user's browser and resolves the redirect URL it ends on, query and fragment
 * included. A new flow ends the one still waiting; a flow nobody finishes ends after five minutes.
 *
 * @example
 *   const redirected = await identity.launchWebAuthFlow({ url: authorizationUrl, interactive: true });
 *   const code = new URL(redirected).searchParams.get("code");
 */
async function launchWebAuthFlow(details: { readonly url: string; readonly interactive: true }) {
  const { url } = detailsSchema.parse(details);
  abortRunningFlow?.(new Error("A newer authorization flow replaced this one."));

  const redirected = Promise.withResolvers<string>();
  // Rejections are awaited below; this keeps an early one from counting as unhandled
  redirected.promise.catch(() => {});
  const server = createServer((request, response) => {
    answerRedirect({
      request,
      response
    }).then(address => {
      if (address !== undefined) {
        redirected.resolve(address);
      }
    }, redirected.reject);
  });

  function abort(reason: Error) {
    redirected.reject(reason);
    server.close();
  }

  abortRunningFlow = abort;
  const timer = setTimeout(() => redirected.reject(new Error("The user did not approve access.")), FLOW_TIMEOUT_MS);
  const letGo = holdUntilStop(() => abort(new Error("The plugin stopped.")));
  try {
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(REDIRECT_PORT, REDIRECT_ADDRESS, resolve);
    });
    await open(url);
    return await redirected.promise;
  } finally {
    clearTimeout(timer);
    letGo();
    server.close();
  }
}

/**
 * `chrome.identity`'s web authorization flow over a loopback server and the user's browser.
 *
 * @example
 *   const redirected = await identity.launchWebAuthFlow({ url: authorizationUrl, interactive: true });
 */
export const identity = {
  getRedirectURL,
  launchWebAuthFlow
} as const;
