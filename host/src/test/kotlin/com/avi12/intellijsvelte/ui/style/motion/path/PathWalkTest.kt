package com.avi12.intellijsvelte.ui.style.motion.path

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import java.awt.geom.Path2D
import java.awt.geom.Rectangle2D

class PathWalkTest {
  @Test
  fun `an open way ends at its ends`() {
    val way =
      PathWalk(
        Path2D.Double().apply {
          moveTo(10.0, 0.0)
          lineTo(10.0, 30.0)
          lineTo(50.0, 30.0)
        }
      )
    assertEquals(70.0, way.length)
    assertEquals(WayPlace(10.0, 15.0, 90.0), way.at(15.0))
    assertEquals(WayPlace(30.0, 30.0, 0.0), way.at(50.0))
    assertEquals(WayPlace(50.0, 30.0, 0.0), way.at(500.0))
    assertEquals(WayPlace(10.0, 0.0, 90.0), way.at(-5.0))
  }

  @Test
  fun `a closed way goes round`() {
    val way = PathWalk(Rectangle2D.Double(0.0, 0.0, 40.0, 10.0))
    assertEquals(100.0, way.length)
    assertEquals(WayPlace(20.0, 0.0, 0.0), way.at(120.0))
    assertEquals(WayPlace(0.0, 5.0, -90.0), way.at(-5.0))
  }

  @Test
  fun `no way has no place`() {
    assertNull(PathWalk(Path2D.Double().apply { moveTo(5.0, 5.0) }).at(1.0))
  }
}
