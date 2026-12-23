package com.avi12.intellijsvelte.ui

import org.junit.jupiter.api.extension.ExtensionContext
import org.junit.jupiter.api.extension.InvocationInterceptor
import org.junit.jupiter.api.extension.InvocationInterceptor.Invocation
import org.junit.jupiter.api.extension.ReflectiveInvocationContext
import java.lang.reflect.Constructor
import java.lang.reflect.Method
import javax.swing.SwingUtilities

/** Makes a test's instance and runs its methods on the UI thread, where the IDE's own look asserts it is. */
internal class OnUiThread : InvocationInterceptor {
  override fun <T : Any> interceptTestClassConstructor(
    invocation: Invocation<T>,
    invocationContext: ReflectiveInvocationContext<Constructor<T>>,
    extensionContext: ExtensionContext
  ): T = proceedThere(invocation)

  override fun interceptTestMethod(
    invocation: Invocation<Void?>,
    invocationContext: ReflectiveInvocationContext<Method>,
    extensionContext: ExtensionContext
  ) {
    proceedThere(invocation)
  }

  private fun <T> proceedThere(invocation: Invocation<T>): T {
    var outcome: Result<T>? = null
    SwingUtilities.invokeAndWait { outcome = runCatching { invocation.proceed() } }
    return checkNotNull(outcome) { "The UI thread did not run the test" }.getOrThrow()
  }
}
