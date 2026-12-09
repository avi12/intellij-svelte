<!--
@component
A 2D drawing surface painted by the IDE, with the web's canvas API.

@example
<Canvas label="Load" width={200} height={40} draw={({ context }) => context.fillRect(0, 0, load * 200, 40)} />
-->
<script lang="ts">
  import { cancelAnimationFrame, requestAnimationFrame } from "#src/canvas/link/animation-frame.js";
  import { createCanvasContexts } from "#src/canvas/link/canvas-link.js";
  import type { CanvasRenderingContext2D } from "#src/canvas/context/context-2d.js";
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { CanvasProps } from "#src/components/widget/props/canvas.js";
  import { canvasPointerEventSchema, canvasWheelEventSchema } from "#src/protocol/areas/ui/canvas.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { untrack } from "svelte";

  const {
    draw,
    isAnimating = false,
    width = 300,
    height = 150,
    onpointerdown,
    onpointerup,
    onpointermove,
    onpointerenter,
    onpointerleave,
    onwheel,
    oncontextrestored,
    ...rest
  }: CanvasProps = $props();

  let element: unknown = $state.raw();
  let restored = $state(0);
  const contexts = createCanvasContexts(() => element);

  function pointer(handler: CanvasProps["onpointerdown"]) {
    return (
      handler &&
      parsedHandler({
        schema: canvasPointerEventSchema,
        handler
      })
    );
  }

  const events = $derived({
    onpointerdown: pointer(onpointerdown),
    onpointerup: pointer(onpointerup),
    onpointermove: pointer(onpointermove),
    onpointerenter: pointer(onpointerenter),
    onpointerleave: pointer(onpointerleave),
    onwheel:
      onwheel &&
        parsedHandler({
          schema: canvasWheelEventSchema,
          handler: onwheel
        }),
    oncontextrestored() {
      contexts.restore();
      restored += 1;
      oncontextrestored?.();
    }
  });

  // What `draw` reads is what repaints it. An edit of the code under `dev` runs this again, and its cleanup ends the
  // loop of the code that was replaced.
  $effect(() => {
    const isMounted = element !== undefined && element !== null;
    if (!isMounted || !draw) {
      return;
    }

    // A new size or a lost picture starts from an empty canvas
    void [width, height, restored];
    const context = contexts.getContext("2d");
    const paint = draw;
    function frame(time: number) {
      context.reset();
      paint({
        context,
        time
      });
    }

    frame(performance.now());

    if (!isAnimating) {
      return;
    }

    let next = 0;

    function loop(time: number) {
      untrack(() => frame(time));
      next = requestAnimationFrame(loop);
    }

    next = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(next);
  });

  /**
   * The web's `getContext`: `"2d"`, or `"webgpu"` once the plugin imports `intellij-svelte/web-apis/gpu`; `null` for
   * a kind the canvas cannot be. Reach it with `bind:this`.
   *
   * @example
   * let canvas: Canvas;
   * canvas.getContext("2d").fillRect(0, 0, 10, 10);
   * const context = canvas.getContext("webgpu");
   */
  export function getContext(contextId: "2d"): CanvasRenderingContext2D;
  export function getContext(contextId: "webgpu"): GPUCanvasContext | null;
  export function getContext(contextId: "2d" | "webgpu") {
    return contexts.getContext(contextId);
  }
</script>

<Widget tag={Tag.CANVAS} {...rest} {...events} {height} {width} bind:element />
