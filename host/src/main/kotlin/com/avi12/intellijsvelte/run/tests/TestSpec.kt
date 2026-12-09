package com.avi12.intellijsvelte.run.tests

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.wire.TestField

/** What a run type with `tests` offers, as the build wrote it. */
internal data class TestSpec(
  val hasReporter: Boolean,
  val canRerunFailed: Boolean
) {
  companion object {
    fun from(value: JsonValue?): TestSpec? {
      val tests = value as? JsonObject ?: return null
      return TestSpec(
        hasReporter = tests.member(TestField.HAS_REPORTER).booleanOrNull() ?: false,
        canRerunFailed = tests.member(TestField.CAN_RERUN_FAILED).booleanOrNull() ?: false
      )
    }
  }
}
