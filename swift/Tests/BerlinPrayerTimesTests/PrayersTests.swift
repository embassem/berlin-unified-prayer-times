import Foundation
import XCTest
@testable import BerlinPrayerTimes

final class PrayersTests: XCTestCase {
    /// FNV-1a checksum of the normalized, generated calendar (not a copied
    /// mosque table). Expectations are calculated by running the JS engine.
    private func digest(_ annual: AnnualResult) -> UInt64 {
        let header = "date," + Prayer.allCases.map(\.rawValue).joined(separator: ",")
        let rows = annual.days.map { day in
            ([day.date] + Prayer.allCases.map { day.times[$0]! }).joined(separator: ",")
        }
        let text = ([header] + rows).joined(separator: "\n") + "\n"
        return text.utf8.reduce(UInt64(14_695_981_039_346_656_037)) { acc, byte in
            (acc ^ UInt64(byte)) &* 1_099_511_628_211
        }
    }

    private func localMinute(_ instant: Date) -> String {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone(identifier: "Europe/Berlin")!
        let parts = c.dateComponents([.hour, .minute], from: instant)
        return String(format: "%02d:%02d", parts.hour!, parts.minute!)
    }

    func testAllDaysAndSixTimesAgainstJavaScriptDigest() throws {
        let cases: [(Int, CalculationMode, Int, UInt64)] = [
            (2027, .reconstructed2027, 365, 0x4278c380d28d8c9f),
            (2027, .publishedCriteria, 365, 0xd0b180c9715c06ab),
            (2028, .publishedCriteria, 366, 0xc803bb8b41e31712)
        ]
        for (year, mode, count, expected) in cases {
            let annual = try BerlinPrayerTimes.calculateYear(year, mode: mode)
            XCTAssertEqual(annual.days.count, count)
            XCTAssertEqual(Set(annual.days.map(\.date)).count, count)
            XCTAssertEqual(annual.days.first?.date, "\(year)-01-01")
            XCTAssertEqual(annual.days.last?.date, "\(year)-12-31")
            for day in annual.days {
                XCTAssertEqual(day.times.count, 6)
                XCTAssertEqual(day.instants.count, 6)
                XCTAssertEqual(day.status.count, 6)
                let instants = Prayer.allCases.compactMap { day.instants[$0] }
                XCTAssertEqual(instants.count, 6)
                XCTAssertTrue(zip(instants, instants.dropFirst()).allSatisfy { $0.0 < $0.1 })
                for prayer in Prayer.allCases {
                    let instant = try XCTUnwrap(day.instants[prayer])
                    XCTAssertEqual(day.times[prayer], localMinute(instant))
                }
            }
            // Entire 365-/366-day matrix: every one of the six times.
            XCTAssertEqual(digest(annual), expected, "\(year) \(mode.rawValue)")
        }
    }

    func testSeasonModesAndSummerRatio() throws {
        let annual = try BerlinPrayerTimes.calculateYear(2027, mode: .reconstructed2027)
        XCTAssertEqual(annual.sourceSolarYear, 2023)
        XCTAssertEqual(annual.summerRatio, 0.1736049277190484, accuracy: 1e-10)
        let winter = try XCTUnwrap(annual.days.first { $0.date == "2027-01-01" })
        let spring = try XCTUnwrap(annual.days.first { $0.date == "2027-04-20" })
        let summer = try XCTUnwrap(annual.days.first { $0.date == "2027-06-21" })
        let autumn = try XCTUnwrap(annual.days.first { $0.date == "2027-08-01" })
        XCTAssertEqual(winter.status[.isha], .calibratedAstronomical)
        XCTAssertEqual(spring.status[.isha], .transitionFit)
        XCTAssertEqual(summer.status[.fajr], .takdirDerived)
        XCTAssertEqual(summer.status[.isha], .takdirDerived)
        XCTAssertEqual(autumn.status[.fajr], .transitionFit)
        XCTAssertEqual(summer.times[.fajr], "03:15")
        XCTAssertEqual(summer.times[.isha], "22:52")
        XCTAssertEqual(BerlinPrayerTimes.adhanPrayers, [.fajr, .dhuhr, .asr, .maghrib, .isha])
    }

    func testLeapDayAndExplicitTimeZone() throws {
        let annual = try BerlinPrayerTimes.calculateYear(2028, mode: .publishedCriteria)
        let leap = try XCTUnwrap(annual.days.first { $0.date == "2028-02-29" })
        XCTAssertEqual(leap.times[.fajr], "05:01")
        XCTAssertEqual(leap.times[.sunrise], "06:48")
        XCTAssertThrowsError(try BerlinPrayerTimes.calculateDay("2027-02-29"))
        XCTAssertThrowsError(try BerlinPrayerTimes.calculateDay("2028-2-29"))
        XCTAssertThrowsError(try BerlinPrayerTimes.calculateYear(2028, mode: .reconstructed2027))

        let dstCases = [(2027, "2027-03-27", "2027-03-28", "2027-10-30", "2027-10-31"),
                        (2028, "2028-03-25", "2028-03-26", "2028-10-28", "2028-10-29")]
        let tz = TimeZone(identifier: "Europe/Berlin")!
        for (year, a, b, c, d) in dstCases {
            let rows = try BerlinPrayerTimes.calculateYear(year).days
            for (date, offset) in [(a, 3600), (b, 7200), (c, 7200), (d, 3600)] {
                let row = try XCTUnwrap(rows.first { $0.date == date })
                for prayer in Prayer.allCases {
                    XCTAssertEqual(tz.secondsFromGMT(for: try XCTUnwrap(row.instants[prayer])), offset)
                }
            }
        }
    }

    func testParserAndAuditRejectBadCalendar() throws {
        let annual = try BerlinPrayerTimes.calculateYear(2028)
        let header = "date," + Prayer.allCases.map(\.rawValue).joined(separator: ",")
        let rows = annual.days.map { day in
            ([day.date] + Prayer.allCases.map { prayer in day.times[prayer]! }).joined(separator: ",")
        }
        let csv = ([header] + rows).joined(separator: "\n") + "\n"
        let parsed = try BerlinPrayerTimes.parseCalendarCSV(csv, year: 2028)
        XCTAssertEqual(parsed.count, 366)
        XCTAssertTrue(try BerlinPrayerTimes.auditCalendar(parsed, year: 2028).passesBasicTimeZoneGate)
        XCTAssertThrowsError(try BerlinPrayerTimes.parseCalendarCSV(csv, year: 2027))
        let duplicate = ([header, rows[0], rows[0]] + Array(rows.dropFirst(2))).joined(separator: "\n")
        XCTAssertThrowsError(try BerlinPrayerTimes.parseCalendarCSV(duplicate, year: 2028))
        var invalid = parsed
        let date = "2028-03-26"
        let i = try XCTUnwrap(invalid.firstIndex { $0.date == date })
        var shifted = invalid[i].times
        shifted[.dhuhr] = "12:17" // +1h omitted from physical solar-noon schedule.
        invalid[i] = CalendarRow(date: date, times: shifted)
        let audit = try BerlinPrayerTimes.auditCalendar(invalid, year: 2028)
        XCTAssertFalse(audit.passesBasicTimeZoneGate)
        XCTAssertEqual(audit.failures.first?.minutes, -60)
    }

    /// The official calendar stays external; supply either or both local CSVs.
    /// No property of the 2027 reference is asserted without an actual file.
    func testExternalPublishedReferenceIfProvided() throws {
        let env = ProcessInfo.processInfo.environment
        let paths = (env["BERLIN_REFERENCE_CSVS"] ?? env["BERLIN_REFERENCE_CSV"] ?? "")
            .split(separator: ":").map(String.init)
        guard !paths.isEmpty else { throw XCTSkip("Set BERLIN_REFERENCE_CSVS to local 2027 publication CSVs") }
        let actual = try BerlinPrayerTimes.calculateYear(2027, mode: .reconstructed2027).days
        for path in paths {
            let expected = try BerlinPrayerTimes.parseCalendarCSV(String(contentsOfFile: path, encoding: .utf8), year: 2027)
            XCTAssertEqual(expected.count, 365)
            for (a, e) in zip(actual, expected) {
                XCTAssertEqual(a.date, e.date)
                for prayer in Prayer.allCases {
                    XCTAssertEqual(a.times[prayer], e.times[prayer], "\(e.date) \(prayer.rawValue)")
                }
            }
            XCTAssertTrue(try BerlinPrayerTimes.auditCalendar(expected, year: 2027).passesBasicTimeZoneGate)
        }
    }
}

final class LookupTests: XCTestCase {
    func testLookups() throws {
        let api = BerlinPrayerTimes.self
        let date = "2027-01-15"
        let day = try api.getDay(date)
        XCTAssertEqual(day.map(\.time), ["06:07","08:04","12:21","14:06","16:28","18:11"])
        XCTAssertEqual(try api.getPrayer(date, .fajr).instant, ISO8601DateFormatter().date(from: "2027-01-15T05:07:00Z"))
        XCTAssertEqual(try api.getPrayers(date, [.isha,.fajr]), [day[5], day[0]])
        XCTAssertEqual(day[0].profile, api.getSupportedData().verifiedProfiles[2027])
        XCTAssertEqual(CalculationMode(rawValue: "reconstructed-2027"), .corrected)
        XCTAssertEqual(try api.getDay(date, mode: .calculated)[0].time, try api.calculateDay(date).times[.fajr])
        XCTAssertEqual(try api.getRange("2028-02-28","2028-03-01").count, 3)
        let dst = try api.getRange("2027-03-27","2027-03-28")
        XCTAssertEqual(dst.map { String($0[2].time.prefix(2)) }, ["12","13"])
        XCTAssertThrowsError(try api.getPrayers(date, []))
        XCTAssertThrowsError(try api.getPrayers(date, [.isha,.isha]))
        XCTAssertThrowsError(try api.getRange(date, "2028-01-01", mode: .corrected))
        XCTAssertThrowsError(try api.getRange(date, "2027-01-01"))
        XCTAssertThrowsError(try api.getDay("2027-02-29"))
    }
}
