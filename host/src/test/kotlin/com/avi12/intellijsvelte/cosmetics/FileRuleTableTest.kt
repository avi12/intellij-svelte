package com.avi12.intellijsvelte.cosmetics

import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class FileRuleTableTest {
  private fun table(json: String?) = FileRuleTable.parse(json) { it.member(Field.TEXT).stringOrNull() }

  @Test
  fun `the first rule that matches wins`() {
    val rules = table("""[{"pattern":"*.test.ts","text":"test"},{"pattern":"*.ts","text":"source"}]""")
    assertEquals("test", rules.firstMatch("a.test.ts"))
    assertEquals("source", rules.firstMatch("a.ts"))
  }

  @Test
  fun `a file no rule matches gets nothing`() {
    assertNull(table("""[{"pattern":"*.ts","text":"source"}]""").firstMatch("a.md"))
  }

  @Test
  fun `a missing or broken table has no rules`() {
    assertNull(table(null).firstMatch("a.ts"))
    assertNull(table("{").firstMatch("a.ts"))
  }

  @Test
  fun `an entry the reader cannot use is skipped`() {
    val rules = table("""[{"pattern":"*.ts"},{"pattern":"*.ts","text":"source"}]""")
    assertEquals("source", rules.firstMatch("a.ts"))
  }
}
