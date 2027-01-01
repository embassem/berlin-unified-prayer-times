import XCTest
@testable import BerlinPrayerTimes

final class InfrastructureTests: XCTestCase {
    func testLibraryTargetIsLinked() {
        XCTAssertEqual(Infrastructure.moduleName, "BerlinPrayerTimes")
    }
}
