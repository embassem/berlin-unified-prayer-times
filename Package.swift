// swift-tools-version: 6.4
import PackageDescription

let package = Package(
    name: "BerlinPrayerTimes",
    platforms: [.macOS(.v12), .iOS(.v15), .tvOS(.v15), .watchOS(.v9)],
    products: [.library(name: "BerlinPrayerTimes", targets: ["BerlinPrayerTimes"])],
    targets: [
        .target(name: "BerlinPrayerTimes", path: "swift/Sources/BerlinPrayerTimes"),
        .testTarget(name: "BerlinPrayerTimesTests", dependencies: ["BerlinPrayerTimes"], path: "swift/Tests/BerlinPrayerTimesTests")
    ]
)
