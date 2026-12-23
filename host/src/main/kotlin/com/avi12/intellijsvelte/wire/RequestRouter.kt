package com.avi12.intellijsvelte.wire

internal class RequestRouter(
  private val routes: Map<String, RequestHandler>
) : RequestHandler {
  override fun handle(
    request: RequestFrame,
    reply: Reply
  ) {
    val route = routes[request.type]
    val isUnknownType = route == null
    if (isUnknownType) {
      reply.fail(Failure("Unknown message type: ${request.type}"))
      return
    }
    route.handle(request, reply)
  }
}
