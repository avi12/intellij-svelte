package com.avi12.intellijsvelte.process

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class AppPresenceTest {
  @Test
  fun `an app that greeted this very host is left alone by a swap`() {
    assertFalse(isAppLost(isFailing = false, greetedVersion = 50, hostVersion = 50))
  }

  @Test
  fun `an app the host refused is started again once the host was swapped`() {
    // What a page then says: the app speaks 50, but the host in this IDE speaks 49
    assertTrue(isAppLost(isFailing = true, greetedVersion = null, hostVersion = 50))
  }

  @Test
  fun `an app that greeted the host of another version is lost to this one`() {
    assertTrue(isAppLost(isFailing = false, greetedVersion = 49, hostVersion = 50))
  }

  @Test
  fun `an app that is still starting is given its time`() {
    assertFalse(isAppLost(isFailing = false, greetedVersion = null, hostVersion = 50))
  }
}
