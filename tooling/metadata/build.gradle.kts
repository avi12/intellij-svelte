plugins {
  kotlin("jvm") version "2.4.21"
  application
}

group = "com.avi12.intellijsvelte"
version = "0.0.1"

repositories {
  mavenCentral()
}

dependencies {
  // Reads class files without loading them; a dependency of this tool only, never of a plugin
  implementation("org.ow2.asm:asm:9.11.1")
  // Reads what Kotlin declares (properties, nullability, value classes), which the JVM signatures leave out
  implementation("org.jetbrains.kotlin:kotlin-metadata-jvm:2.4.21")
  testImplementation(platform("org.junit:junit-bom:6.1.3"))
  testImplementation("org.junit.jupiter:junit-jupiter")
  testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

kotlin {
  jvmToolchain(24)
}

application {
  mainClass.set("com.avi12.intellijsvelte.metadata.MainKt")
  applicationDefaultJvmArgs = listOf("-Xmx2g")
}

// The CLI passes what to read and where to write as project properties, which survive every shell's quoting
tasks.run.configure {
  val forwarded = listOf("ide", "out", "icons", "depth", "jars")
  args(
    forwarded.flatMap { name ->
      providers
        .gradleProperty(name)
        .orNull
        ?.let { listOf("--$name", it) }
        .orEmpty()
    }
  )
}

tasks.test {
  useJUnitPlatform()
}
