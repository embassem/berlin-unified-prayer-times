import org.jetbrains.kotlin.gradle.dsl.JvmTarget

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
