package com.avi12.intellijsvelte.split.shared

import fleet.rpc.RemoteApi
import fleet.rpc.Rpc
import kotlinx.coroutines.flow.Flow

/** The wire between the app and the screen, tunnelled: the same lines of text, one stream each way. */
@Rpc
interface WireApi : RemoteApi<Unit> {
  /** Connects the frontend of a project and streams the app's lines for it. */
  suspend fun lines(projectName: String): Flow<String>

  /** Hands the app a line of the frontend's. */
  suspend fun send(
    projectName: String,
    line: String
  )
}
