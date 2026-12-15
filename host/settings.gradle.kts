// Headless builds (a CI runner) have no JDK of the version the host compiles with: Gradle fetches it from Foojay
plugins {
  id("org.gradle.toolchains.foojay-resolver-convention") version "1.0.0"
}

rootProject.name = providers.gradleProperty("pluginName").get()

// A plugin built with `splitMode` has modules for the two sides of remote development
if (file("src/split/descriptors").isDirectory) {
  includeBuild("src/split")
}
