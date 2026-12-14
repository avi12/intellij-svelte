// The values of a stopped program: the scopes of a frame, the variables of a container, an expression's value, and
// a variable given a new value.

import { evaluateBodySchema, scopesBodySchema, setVariableBodySchema, variablesOf } from "./bodies.ts";

/** Sends one request to the adapter and resolves with its body. */
type Request = (request: { command: string; args?: unknown }) => Promise<unknown>;

/**
 * What reads and changes the values of a session, over its requests.
 *
 * @param request - Sends a request to the session's adapter.
 * @returns `scopes`, `variables`, `evaluate` and `setVariable`.
 * @example
 *   const { variables } = readValues(request);
 *   const locals = await variables(7);
 */
export function readValues(request: Request) {
  return {
    async scopes(frameId: number) {
      const { scopes } = scopesBodySchema.parse(
        await request({
          command: "scopes",
          args: {
            frameId
          }
        })
      );
      return scopes.map(({ name, variablesReference }) => ({
        name,
        reference: variablesReference
      }));
    },
    async variables(reference: number) {
      return variablesOf(
        await request({
          command: "variables",
          args: {
            variablesReference: reference
          }
        })
      );
    },
    async evaluate({ expression, frameId }: { expression: string; frameId: number | null }) {
      const body = await request({
        command: "evaluate",
        args: {
          expression,
          context: "watch",
          ...(frameId !== null && {
            frameId
          })
        }
      });
      const { result, type, variablesReference } = evaluateBodySchema.parse(body);
      return {
        name: expression,
        value: result,
        type: type ?? null,
        reference: variablesReference
      };
    },
    /** Gives a variable of a container (`reference`) a new value, written as the adapter's language reads it. */
    async setVariable({ reference, name, value }: { reference: number; name: string; value: string }) {
      const body = setVariableBodySchema.parse(
        await request({
          command: "setVariable",
          args: {
            variablesReference: reference,
            name,
            value
          }
        })
      );
      return {
        name,
        value: body.value,
        type: body.type ?? null,
        reference: body.variablesReference ?? 0
      };
    }
  };
}
