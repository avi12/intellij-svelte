rootProject.name = providers.gradleProperty("pluginName").get()

// A plugin built with `splitMode` has modules for the two sides of remote development
if (file("src/split/descriptors").isDirectory) {
  includeBuild("src/split")
}
