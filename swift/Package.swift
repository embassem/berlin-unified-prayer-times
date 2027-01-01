// swift-tools-version: 6.4
import PackageDescription

let package = Package(
    name: "BerlinPrayerTimes",
    platforms: [.macOS(.v12), .iOS(.v15), .tvOS(.v15), .watchOS(.v9)],
    products: [
        .library(name: "BerlinPrayerTimes", targets: ["BerlinPrayerTimes"]),
        .executable(name: "berlin-prayer-verify", targets: ["BerlinPrayerVerify"])
    ],
    targets: [
        .target(name: "BerlinPrayerTimes", resources: [.process("Resources")]),
        .executableTarget(name: "BerlinPrayerVerify", dependencies: ["BerlinPrayerTimes"]),
        .testTarget(name: "BerlinPrayerTimesTests", dependencies: ["BerlinPrayerTimes"])
    ]
)
