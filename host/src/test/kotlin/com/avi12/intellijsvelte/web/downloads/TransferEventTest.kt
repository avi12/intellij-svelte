package com.avi12.intellijsvelte.web.downloads

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.io.IOException
import java.net.SocketTimeoutException
import java.nio.file.AccessDeniedException

class TransferEventTest {
  @Test
  fun `a failure says whether the file or the network gave up`() {
    assertEquals(TransferFailure.ACCESS_DENIED, failureOf(FileWriteException(AccessDeniedException("a"))))
    assertEquals(TransferFailure.FILE, failureOf(FileWriteException(IOException("full"))))
    assertEquals(TransferFailure.TIMEOUT, failureOf(SocketTimeoutException()))
    assertEquals(TransferFailure.NETWORK, failureOf(IOException("reset")))
  }
}
