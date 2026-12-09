package com.avi12.intellijsvelte.wire

/** The keys of test runs and of the in-IDE test harness that no other area has. */
internal object TestField {
  const val TESTS = "tests"
  const val HAS_REPORTER = "hasReporter"
  const val CAN_RERUN_FAILED = "canRerunFailed"
  const val FAILED = "failed"
  const val TEST_URL = "testUrl"
  const val RUN = "run"
  const val OUTPUT = "output"
  const val STEP = "step"
}

/** What a test of the plugin can do to an editor; the values of `IdeTestStep` on the TypeScript side. */
internal object IdeTestStep {
  const val OPEN = "open"
  const val TYPE = "type"
  const val ACTION = "action"
  const val COMPLETE = "complete"
  const val COMPLETIONS = "completions"
  const val HIGHLIGHTS = "highlights"
  const val GUTTERS = "gutters"
  const val CLOSE = "close"
  const val EXIT = "exit"
}
