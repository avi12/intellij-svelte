package com.avi12.intellijsvelte.ui.layout.flex

import com.avi12.intellijsvelte.ui.style.Wrap
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class FlexFlowTest {
  private fun box(
    main: Int,
    cross: Int = 10
  ) = FlexItem(base = main, crossAt = { _, _ -> cross })

  private fun mains(
    items: List<FlexItem>,
    rules: FlexRules
  ) = FlexFlow.place(items, rules).boxes.map { it.main to it.mainSize }

  private fun crosses(
    items: List<FlexItem>,
    rules: FlexRules
  ) = FlexFlow.place(items, rules).boxes.map { it.cross to it.crossSize }

  @Test
  fun `growing children share the spare space from their basis`() {
    val equal = List(2) { index -> FlexItem(base = 0, least = 10 + 20 * index, grow = 1.0) }
    assertEquals(listOf(50, 50), flexLengths(equal, 100))
    val fromContent = listOf(FlexItem(base = 20, grow = 1.0), FlexItem(base = 40, grow = 3.0))
    assertEquals(listOf(30, 70), flexLengths(fromContent, 100))
  }

  @Test
  fun `what a child at its most cannot take goes to the others`() {
    val items = listOf(FlexItem(base = 0, most = 10, grow = 1.0), FlexItem(base = 0, grow = 1.0))
    assertEquals(listOf(10, 90), flexLengths(items, 100))
  }

  @Test
  fun `factors that add up to less than one take that part of the space`() {
    assertEquals(listOf(60), flexLengths(listOf(FlexItem(base = 20, grow = 0.5)), 100))
  }

  @Test
  fun `a shortfall is taken by shrink times basis and no child goes under its least`() {
    val items = listOf(FlexItem(base = 100), FlexItem(base = 50))
    assertEquals(listOf(80, 40), flexLengths(items, 120))
    val rigid = listOf(FlexItem(base = 100, shrink = 0.0), FlexItem(base = 30))
    assertEquals(listOf(100, 0), flexLengths(rigid, 90))
    val held = listOf(FlexItem(base = 50, least = 50), FlexItem(base = 50, least = 10))
    assertEquals(listOf(50, 20), flexLengths(held, 70))
  }

  @Test
  fun `a line one pixel short costs one pixel`() {
    assertEquals(119, flexLengths(List(3) { FlexItem(base = 40) }, 119).sum())
  }

  @Test
  fun `the spare space goes between, around or evenly`() {
    val items = List(3) { box(20) }

    fun rules(distribution: Distribution) = FlexRules(main = 120, justify = Packing(distribution))
    assertEquals(listOf(0, 50, 100), mains(items, rules(Distribution.SPACE_BETWEEN)).map { it.first })
    assertEquals(listOf(10, 50, 90), mains(items, rules(Distribution.SPACE_AROUND)).map { it.first })
    assertEquals(listOf(15, 50, 85), mains(items, rules(Distribution.SPACE_EVENLY)).map { it.first })
    assertEquals(listOf(30, 50, 70), mains(items, rules(Distribution.CENTER)).map { it.first })
    assertEquals(listOf(60, 80, 100), mains(items, rules(Distribution.END)).map { it.first })
  }

  @Test
  fun `only an unsafe packing puts what does not fit past the start`() {
    val rigid = listOf(FlexItem(base = 140, shrink = 0.0))

    fun start(isUnsafe: Boolean) =
      mains(rigid, FlexRules(main = 100, justify = Packing(Distribution.CENTER, isUnsafe))).first().first
    assertEquals(0, start(isUnsafe = false))
    assertEquals(-20, start(isUnsafe = true))
  }

  @Test
  fun `a flipped flow starts at the far end`() {
    val items = listOf(box(20), box(30))
    assertEquals(listOf(80 to 20, 45 to 30), mains(items, FlexRules(main = 100, mainGap = 5, isMainFlipped = true)))
  }

  @Test
  fun `automatic margins take the space before the packing does`() {
    val pushed = listOf(box(20), box(20).copy(mainMargins = AxisMargins(isBeforeAuto = true)))
    assertEquals(
      listOf(0, 80),
      mains(pushed, FlexRules(main = 100, justify = Packing(Distribution.CENTER))).map {
        it.first
      }
    )
    val centered = box(20).copy(crossMargins = AxisMargins(isBeforeAuto = true, isAfterAuto = true))
    assertEquals(listOf(20 to 10), crosses(listOf(centered), FlexRules(main = 100, cross = 50)))
  }

  @Test
  fun `lines wrap at the edge and share the room across`() {
    val items = List(3) { box(40) }
    val rules = FlexRules(main = 100, cross = 60, wrap = Wrap.WRAP)
    assertEquals(listOf(0..1, 2..2), FlexLines.of(items, rules))
    assertEquals(listOf(0 to 30, 0 to 30, 30 to 30), crosses(items, rules))
    val packed = rules.copy(lines = Packing(Distribution.END))
    assertEquals(listOf(40 to 10, 40 to 10, 50 to 10), crosses(items, packed))
    assertEquals(
      listOf(50 to 10, 50 to 10, 40 to 10),
      crosses(items, rules.copy(cross = null, isCrossFlipped = true)).map {
        it.first +
          40 to
          it.second
      }
    )
  }

  @Test
  fun `balanced lines are about as long as each other`() {
    val items = List(5) { box(30) }
    val greedy = FlexRules(main = 125, wrap = Wrap.WRAP)
    assertEquals(listOf(0..3, 4..4), FlexLines.of(items, greedy))
    assertEquals(listOf(0..2, 3..4), FlexLines.of(items, greedy.copy(wrap = Wrap.BALANCE)))
  }

  @Test
  fun `text of different sizes stands on one baseline`() {
    fun text(
      height: Int,
      ascent: Int
    ) = FlexItem(base = 10, place = CrossPlace.BASELINE, crossAt = { _, _ -> height }, baselineAt = { _, _ -> ascent })
    val placed = FlexFlow.place(listOf(text(20, 15), text(10, 8)), FlexRules(main = 100))
    assertEquals(listOf(0 to 20, 7 to 10), placed.boxes.map { it.cross to it.crossSize })
    assertEquals(20, placed.crossExtent)
  }

  @Test
  fun `a collapsed child takes no length and keeps its line as thick`() {
    val items = listOf(box(20, 10), box(30, 40).copy(isCollapsed = true), box(20, 10))
    val placed = FlexFlow.place(items, FlexRules(main = 100, mainGap = 4))
    assertEquals(listOf(0, 24), listOf(placed.boxes[0].main, placed.boxes[2].main))
    assertEquals(40, placed.crossExtent)
  }

  @Test
  fun `trimmed margins go from the edges of the panel alone`() {
    val items = List(2) { box(20).copy(mainMargins = AxisMargins(5, 5), crossMargins = AxisMargins(3, 3)) }
    val rules = FlexRules(main = 100, trim = Trim(isMainBefore = true, isCrossBefore = true))
    assertEquals(listOf(0, 30), mains(items, rules).map { it.first })
    assertEquals(listOf(0, 0), crosses(items, rules).map { it.first })
  }
}
