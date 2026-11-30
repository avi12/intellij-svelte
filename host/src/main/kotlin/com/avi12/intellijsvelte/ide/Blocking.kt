package com.avi12.intellijsvelte.ide

import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.runInterruptible
import kotlinx.coroutines.withContext

/** Runs work that may block (the disk, the keychain, the system's fonts) off the UI thread; the one place that names the dispatcher. */
internal suspend fun <Result> blocking(
  dispatcher: CoroutineDispatcher = Dispatchers.IO,
  block: () -> Result
): Result = withContext(dispatcher) { block() }

/** The same, on a pooled thread that cancelling the coroutine interrupts (a call from the app that the app can cancel). */
internal suspend fun <Result> interruptibly(
  dispatcher: CoroutineDispatcher = Dispatchers.IO,
  block: () -> Result
): Result = runInterruptible(dispatcher) { block() }
