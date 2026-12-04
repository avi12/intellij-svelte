package com.avi12.intellijsvelte.dev.compat

/** Why an edit was not applied, by the names `tooling/crates/host-hot/src/host/failure.rs` reads. */
internal enum class SwapFailureReason(
  val wireName: String
) {
  API_MISSING("apiMissing"),
  APPLY_FAILED("applyFailed")
}

internal data class SwapFailure(
  val reason: SwapFailureReason,
  val detail: String
)

/** Whether a failure says this IDE build is not the one the host was written against. */
internal fun isBuildChange(failure: Throwable): Boolean =
  generateSequence(failure) { it.cause }.any {
    it is LinkageError || it is NoSuchMethodException || it is NoSuchFieldException || it is IllegalAccessException
  }
