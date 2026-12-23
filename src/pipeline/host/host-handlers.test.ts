import assert from "node:assert/strict";
import { test } from "node:test";

import { factoriesHoldingState } from "./fixtures/host-handlers.ts";
import { readHostSources } from "./fixtures/host-sources.ts";

function heldIn(kotlin: string) {
  return factoriesHoldingState([
    {
      file: "a/A.kt",
      kotlin
    }
  ]);
}

test("what the handlers hold is made through the project's HandlerState", () => {
  assert.deepEqual(
    factoriesHoldingState(readHostSources()),
    [],
    'a swap makes the handlers again: make what they hold with `context.state.keep { }` or `context.state.once("area") { }` (`ide/HandlerState.kt`)'
  );
});

test("a store, a listener or a class of handlers made on its own is found", () => {
  assert.deepEqual(
    heldIn(
      `internal fun aHandlers(context: IdeContext): Map<String, IdeHandler> {
  val store = HighlighterStore()
  return mapOf(A to { data -> store.add(data) })
}`
    ),
    ["a/A.kt: aHandlers (val store = HighlighterStore()"]
  );
  assert.deepEqual(
    heldIn(
      `internal fun IdeContext.aHandlers(): Map<String, IdeHandler> {
  project.service<SessionResources>().onEnd { clear() }
  return mapOf(A to { _ -> JsonNull })
}`
    ),
    ["a/A.kt: aHandlers (onEnd)"]
  );
  assert.deepEqual(
    heldIn(
      `internal fun aHandlers(context: IdeContext): Map<String, IdeHandler> =
  AreaHandlers(context.project).handlers()
`
    ),
    ["a/A.kt: aHandlers (AreaHandlers()"]
  );
});

test("what HandlerState keeps is no fault, with whatever takes it away again", () => {
  assert.deepEqual(
    heldIn(
      `internal fun aHandlers(context: IdeContext): Map<String, IdeHandler> {
  val project = context.project
  val store =
    context.state.keep {
      HighlighterStore().also { made -> project.service<SessionResources>().onEnd { made.clear() } }
    }
  context.state.once("a") { context.scope.launch { warn() } }
  return mapOf(A to { data -> store.add(data) })
}`
    ),
    []
  );
});
