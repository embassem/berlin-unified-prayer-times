// swift-tools-version: 6.4
import PackageDescription

// Root manifest permits a regular SwiftPM Git dependency once this repository
// is published. The nested swift/Package.swift also supports local development.
let package = Package(
    name: "BerlinPrayerTimes",
    platforms: [.macOS(.v12), .iOS(.v15), .tvOS(.v15), .watchOS(.v9)],
    products: [
        .library(name: "BerlinPrayerTimes", targets: ["BerlinPrayerTimes"]),
        .executable(name: "berlin-prayer-verify", targets: ["BerlinPrayerVerify"])
    ],
    targets: [
        .target(name: "BerlinPrayerTimes", path: "swift/Sources/BerlinPrayerTimes", resources: [.process("Resources")]),
        .executableTarget(name: "BerlinPrayerVerify", dependencies: ["BerlinPrayerTimes"], path: "swift/Sources/BerlinPrayerVerify"),
        .testTarget(name: "BerlinPrayerTimesTests", dependencies: ["BerlinPrayerTimes"], path: "swift/Tests/BerlinPrayerTimesTests")
    ]
)
