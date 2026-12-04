package com.avi12.intellijsvelte.ui.widgets.picture

import com.github.weisj.jsvg.SVGDocument
import com.github.weisj.jsvg.parser.LoaderContext
import com.github.weisj.jsvg.parser.SVGLoader
import com.github.weisj.jsvg.renderer.NullPlatformSupport
import com.github.weisj.jsvg.renderer.animation.AnimationState
import com.github.weisj.jsvg.renderer.output.Output
import com.github.weisj.jsvg.view.ViewBox
import java.awt.Graphics2D
import javax.swing.JComponent
import javax.swing.Timer

private const val FRAME_MILLISECONDS = 33

/**
 * Plays an SVG's own animation (`<animate>`) on a component: the renderer draws the picture as it is at a moment, and
 * a timer asks for the next one while the component is on screen.
 */
internal class SvgPlayback(
  private val component: JComponent,
  private val document: SVGDocument,
  private val now: () -> Long = System::currentTimeMillis
) {
  private val startedAt = now()
  private val timer =
    Timer(FRAME_MILLISECONDS) {
      if (component.isShowing) {
        component.repaint()
      }
    }

  fun start() = timer.start()

  fun stop() = timer.stop()

  /** Draws the present moment into a box of [width] by [height] at the graphics' origin. */
  fun paint(
    graphics: Graphics2D,
    width: Float,
    height: Float
  ) {
    document.renderWithPlatform(
      NullPlatformSupport.INSTANCE,
      Output.createForGraphics(graphics),
      ViewBox(0f, 0f, width, height),
      AnimationState(startedAt, now())
    )
  }

  companion object {
    /** The playback of [svg], or nothing when it holds no animation. */
    fun of(
      component: JComponent,
      svg: String,
      now: () -> Long = System::currentTimeMillis
    ): SvgPlayback? {
      val document = SVGLoader().load(svg.byteInputStream(), null, LoaderContext.createDefault())
      return document?.takeIf { it.isAnimated }?.let { SvgPlayback(component, it, now) }
    }
  }
}
