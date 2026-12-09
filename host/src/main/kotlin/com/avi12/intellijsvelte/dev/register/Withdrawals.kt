package com.avi12.intellijsvelte.dev.register

import com.avi12.intellijsvelte.dev.contributions.Contribution
import com.intellij.openapi.project.Project

/**
 * Takes back an extension the IDE registered from the jar. The platform offers that only through API a built plugin
 * should not call, so the class that does is compiled into development runs alone (`dev/internal`).
 */
internal interface Withdrawals {
  /** One that is not there is already gone. */
  fun withdraw(
    contribution: Contribution,
    projects: List<Project>
  )
}

internal val withdrawals: Withdrawals by lazy {
  Class
    .forName("com.avi12.intellijsvelte.dev.internal.InternalWithdrawals")
    .getDeclaredConstructor()
    .newInstance() as Withdrawals
}
