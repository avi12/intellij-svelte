package com.avi12.intellijsvelte.customeditor

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class TabLedgerTest {
  private class Tab(
    override val name: String,
    override val file: Any = "a.csv"
  ) : LedgerTab

  private val table = Tab("table")
  private val chart = Tab("chart")
  private val ledger =
    TabLedger<Tab>().apply {
      add(table)
      add(chart)
    }

  @Test
  fun `a rebuilt editor takes the surface the old one had`() {
    ledger.release(table, isRebuilt = true)
    assertNull(ledger.take("b.csv", "table"))
    assertSame(table, ledger.take("a.csv", "table"))
    assertNull(ledger.take("a.csv", "table"))
  }

  @Test
  fun `a closed editor leaves nothing to take`() {
    ledger.release(table, isRebuilt = false)
    assertNull(ledger.take("a.csv", "table"))
  }

  @Test
  fun `a surface whose editor no longer covers the file is dropped`() {
    ledger.release(table, isRebuilt = true)
    ledger.release(chart, isRebuilt = true)
    assertEquals(listOf(chart), ledger.drop("a.csv") { it == "table" })
    assertSame(table, ledger.take("a.csv", "table"))
  }

  @Test
  fun `a withdrawn editor is seen by the file's other tabs, in either order of disposal`() {
    val registered = setOf("table")
    assertTrue(ledger.isWithdrawing("a.csv", registered))
    ledger.release(chart, isRebuilt = true)
    assertTrue(ledger.isWithdrawing("a.csv", registered))
  }
}
