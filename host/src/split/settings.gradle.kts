// The modules of a plugin built with `splitMode`, a build of their own: the `rpc` compiler plugin is tied to its Kotlin
// version, which is older than the host's
pluginManagement {
  repositories {
    gradlePluginPortal()
    mavenCentral()
  }
}

rootProject.name = "intellij-svelte-split"
