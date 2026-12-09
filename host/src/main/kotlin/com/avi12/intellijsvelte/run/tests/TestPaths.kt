package com.avi12.intellijsvelte.run.tests

/** The protocol of a test's address; `testLocationUrl` on the TypeScript side writes it. */
internal const val TEST_LOCATION_PROTOCOL = "intellij-svelte-test"

private const val SEPARATOR = "::"

/** The file of an address without its protocol: `<file>::<suite>::<test>`. */
internal fun testFileOf(path: String): String = path.substringBefore(SEPARATOR)
