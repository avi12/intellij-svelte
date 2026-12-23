package com.avi12.intellijsvelte.debug

import com.avi12.intellijsvelte.debug.model.HostEditorsProvider
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.FileGlobs
import com.avi12.intellijsvelte.run.RunSpecHandle
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.xdebugger.breakpoints.XBreakpointProperties
import com.intellij.xdebugger.breakpoints.XLineBreakpoint
import com.intellij.xdebugger.breakpoints.XLineBreakpointType
import com.intellij.xdebugger.evaluation.XDebuggerEditorsProvider

// The IDE keeps a user's breakpoints under this id, so it comes from the plugin's id and the type's file name
private fun breakpointTypeId(type: String): String = "intellij-svelte.${RunSpecHandle(type).spec.id}.breakpoint"

/**
 * The line breakpoints of one run configuration type with a `debug`. The build writes a subclass per type, which only
 * names it; the files they may be set in and the title are read at each question, so an edit applies live.
 */
open class HostBreakpointType(
  internal val type: String
) : XLineBreakpointType<XBreakpointProperties<*>>(breakpointTypeId(type), type),
  HostExtension {
  private val handle = RunSpecHandle(type)

  override fun getTitle(): String = "${handle.spec.name} Breakpoints"

  override fun canPutAt(
    file: VirtualFile,
    line: Int,
    project: Project
  ): Boolean = FileGlobs.of(handle.spec.debugFilePatterns).matches(file.path)

  override fun createBreakpointProperties(
    file: VirtualFile,
    line: Int
  ): XBreakpointProperties<*>? = null

  override fun getEditorsProvider(
    breakpoint: XLineBreakpoint<XBreakpointProperties<*>>,
    project: Project
  ): XDebuggerEditorsProvider = HostEditorsProvider()
}
