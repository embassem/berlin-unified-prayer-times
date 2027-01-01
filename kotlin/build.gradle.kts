plugins {
    kotlin("jvm") version "2.1.20"
    `java-library`
    `maven-publish`
}
group = "org.berlinprayertimes"
version = "0.1.0"
repositories { mavenCentral() }
dependencies { testImplementation(kotlin("test-junit")) }
kotlin {
    jvmToolchain(17)
    compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_1_8) }
}
java {
    sourceCompatibility = JavaVersion.VERSION_1_8
    targetCompatibility = JavaVersion.VERSION_1_8
    withSourcesJar()
}
publishing {
    publications {
        create<MavenPublication>("library") {
            from(components["java"])
            pom {
                name.set("Berlin Unified Prayer Times (Kotlin)")
                description.set("Independent Berlin prayer time calculation and explicit 2027 timetable reconstruction")
                licenses { license { name.set("MIT"); url.set("https://opensource.org/license/mit") } }
            }
        }
    }
}

tasks.named<Jar>("jar") {
    from(rootDir.parentFile.resolve("LICENSE")) { into("META-INF") }
}
