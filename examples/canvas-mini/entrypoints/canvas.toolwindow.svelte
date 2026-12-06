<script lang="ts" module>
  import { defineToolWindow } from "intellij-svelte/entrypoints";
  import { ToolWindowAnchor } from "intellij-svelte/enums";

  export const toolWindow = defineToolWindow({
    title: "Canvas",
    anchor: ToolWindowAnchor.RIGHT
  });
</script>

<script lang="ts">
  import { Button, Canvas, CheckBox, Panel, Path2D } from "intellij-svelte/components";
  import type { CanvasFrame } from "intellij-svelte/components";

  const WIDTH = 240;
  const HEIGHT = 120;
  const RADIUS = 10;
  const PERIOD_MS = 400;
  const SHADOW_BLUR = 8;
  const SHADOW_DROP = 3;
  const CORNERS = [8, 2];
  const HALF_TURN = 0.5;
  const BADGE = {
    x: 212,
    y: 24,
    radius: 14
  };
  const HINT = {
    x: 8,
    y: 20
  };

  function dotPath({ x, y }: { x: number; y: number }) {
    const path = new Path2D();
    path.arc(x, y, RADIUS, 0, Math.PI * 2);
    return path;
  }

  let canvas: Canvas | undefined = $state.raw();
  let isMoving = $state(false);
  let dots: {
    x: number;
    y: number;
  }[] = $state([]);

  function paint({ context, time }: CanvasFrame) {
    const sky = context.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, "#06182b");
    sky.addColorStop(1, "#00e5ff");
    context.fillStyle = sky;
    context.fillRect(0, 0, WIDTH, HEIGHT);

    // A badge: a conic gradient inside rounded corners, with a soft glow
    const wheel = context.createConicGradient(0, BADGE.x, BADGE.y);
    wheel.addColorStop(0, "#00e5ff");
    wheel.addColorStop(HALF_TURN, "#ff2bd6");
    wheel.addColorStop(1, "#00e5ff");
    context.save();
    context.shadowColor = "#00e5ff";
    context.shadowBlur = SHADOW_BLUR;
    context.fillStyle = wheel;
    context.beginPath();
    context.roundRect(BADGE.x - BADGE.radius, BADGE.y - BADGE.radius, BADGE.radius * 2, BADGE.radius * 2, CORNERS);
    context.fill();
    context.restore();

    context.fillStyle = "white";
    context.font = "14px sans-serif";
    context.fillText("Click to place or remove a dot", HINT.x, HINT.y);

    const lift = isMoving ? Math.sin(time / PERIOD_MS) * RADIUS : 0;
    context.shadowColor = "#000000aa";
    context.shadowOffsetY = SHADOW_DROP;
    context.shadowBlur = SHADOW_BLUR / 2;
    for (const { x, y } of dots) {
      context.fill(
        dotPath({
          x,
          y: y + lift
        })
      );
    }
  }

  function toggle(point: { x: number; y: number }) {
    const context = canvas?.getContext("2d");
    // The test answers at once, as on the web
    const hit = dots.findIndex(dot => context?.isPointInPath(dotPath(dot), point.x, point.y));
    if (hit === -1) {
      dots.push(point);
    } else {
      dots.splice(hit, 1);
    }
  }
</script>

<Panel class="canvas">
  <Canvas
    bind:this={canvas}
    draw={paint}
    height={HEIGHT}
    isAnimating={isMoving}
    label="Dots you placed"
    onpointerdown={({ offsetX, offsetY }) => toggle({
      x: offsetX,
      y: offsetY
    })}
    width={WIDTH}
  />
  <CheckBox isSelected={isMoving} onchange={({ isSelected }) => (isMoving = isSelected)}>Animate</CheckBox>
  <Button onclick={() => (dots = [])}>Clear</Button>
</Panel>

<style>
  .canvas {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
  }
</style>
