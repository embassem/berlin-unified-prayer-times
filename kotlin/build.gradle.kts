import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import org.jetbrains.kotlin.gradle.targets.jvm.KotlinJvmTarget
import org.jetbrains.kotlin.gradle.plugin.mpp.KotlinJvmCompilation

plugins {
    kotlin("multiplatform") version "2.5.0"
    `maven-publish`
}

group = "org.berlinprayertimes"
version = "0.1.0"
repositories { mavenCentral() }

kotlin {
    jvmToolchain(25)
    jvm {
        compilerOptions { jvmTarget.set(JvmTarget.JVM_1_8) }
    }
    macosArm64()
    iosArm64()
    iosSimulatorArm64()

    sourceSets {
        commonMain.dependencies { api("org.jetbrains.kotlinx:kotlinx-datetime:0.9.1") }
        commonTest.dependencies { implementation(kotlin("test")) }
    }
}

// Keep JVM artifact compatibility independent from the JDK running the build.
tasks.withType<JavaCompile>().configureEach {
    sourceCompatibility = "1.8"
    targetCompatibility = "1.8"
    options.release.set(8)
}

// Kotlin Multiplatform automatically creates metadata and target publications.
publishing {
    publications.withType<MavenPublication>().configureEach {
        pom {
            name.set("Berlin Unified Prayer Times (Kotlin Multiplatform)")
            description.set("Independent Berlin prayer time calculation and explicit 2027 timetable reconstruction")
            licenses { license { name.set("MIT"); url.set("https://opensource.org/license/mit") } }
        }
    }
}

tasks.withType<Jar>().configureEach {
    from(rootDir.parentFile.resolve("LICENSE")) { into("META-INF") }
}

// File I/O is deliberately limited to the JVM test command line verifier.
val jvmTestCompilation = kotlin.targets.getByName<KotlinJvmTarget>("jvm").compilations.getByName<KotlinJvmCompilation>("test")
fun verificationTask(name: String, descriptionText: String, arguments: () -> List<String>) =
    tasks.register<JavaExec>(name) {
        group = "verification"
        description = descriptionText
        dependsOn(jvmTestCompilation.compileTaskProvider)
        classpath(jvmTestCompilation.output.allOutputs, jvmTestCompilation.runtimeDependencyFiles)
        mainClass.set("org.berlinprayertimes.VerificationKt")
        doFirst { args(arguments()) }
    }
verificationTask("verifyCalendar", "Compare a local, lawfully obtained CSV against the selected model") {
    listOf(providers.gradleProperty("reference").orNull ?: error("Pass -Preference=/path/to/calendar.csv"),
        providers.gradleProperty("year").orElse("2027").get(),
        providers.gradleProperty("mode").orElse("reconstructed-2027").get())
}
verificationTask("emitCalendar", "Emit an annual calendar CSV") {
    listOf("--emit", providers.gradleProperty("year").orElse("2027").get(),
        providers.gradleProperty("mode").orElse("published-criteria").get())
}
verificationTask("emitCalendarDetail", "Emit annual per-prayer times, UTC instants and status") {
    listOf("--emit-detail", providers.gradleProperty("year").orElse("2027").get(),
        providers.gradleProperty("mode").orElse("published-criteria").get())
}
