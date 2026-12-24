export const babelHelpers = {
  usingCtx() {
    const nothing = {};
    const held = [];

    function join({ error, thrown }) {
      if (error === nothing) {
        return thrown;
      }

      if (typeof SuppressedError === "function") {
        return new SuppressedError(thrown, error);
      }

      return Object.assign(new Error("An error was suppressed during disposal"), {
        name: "SuppressedError",
        error: thrown,
        suppressed: error
      });
    }

    function hold({ value, isAsync }) {
      if (value === null || value === undefined) {
        held.push({ isAsync });
        return value;
      }

      const asynchronous = isAsync ? value[Symbol.asyncDispose] : undefined;
      const method = asynchronous ?? value[Symbol.dispose];
      const isDisposable = Object(value) === value && typeof method === "function";
      if (!isDisposable) {
        throw new TypeError("`using` takes an object with a method to dispose of it, null or undefined");
      }

      held.push({
        isAsync,
        dispose() {
          const disposal = method.call(value);
          return asynchronous && disposal;
        }
      });
      return value;
    }

    function disposeAll({ error }) {
      let last = error;
      for (const { dispose } of held.toReversed()) {
        try {
          dispose?.();
        } catch (thrown) {
          last = join({
            error: last,
            thrown
          });
        }
      }

      if (last !== nothing) {
        throw last;
      }
    }

    async function disposeInTurn({ error }) {
      let last = error;
      for (const { isAsync, dispose } of held.toReversed()) {
        try {
          const disposal = dispose?.();
          if (isAsync) {
            await disposal;
          }
        } catch (thrown) {
          last = join({
            error: last,
            thrown
          });
        }
      }

      if (last !== nothing) {
        throw last;
      }
    }

    return {
      e: nothing,
      u: value =>
        hold({
          value,
          isAsync: false
        }),
      a: value =>
        hold({
          value,
          isAsync: true
        }),
      d() {
        const isAsync = held.some(each => each.isAsync);
        return isAsync ? disposeInTurn({ error: this.e }) : disposeAll({ error: this.e });
      }
    };
  }
};
