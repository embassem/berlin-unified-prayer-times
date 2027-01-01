import Foundation
import BerlinPrayerTimes
#if os(Linux)
import Glibc
#else
import Darwin
#endif

// The verifier intentionally accepts locally obtained reference files only.
// No API calls; no calendars are embedded in this distributable executable.
func usage() {
    FileHandle.standardError.write(Data("""
    Usage:
      berlin-prayer-verify generate <year> <mode>     # normalized CSV
      berlin-prayer-verify generate-detail <year> <mode> # local time, UTC instant, status
      berlin-prayer-verify verify <csv> <year> <mode> # exact six-time comparison

    Modes: published-criteria, reconstructed-2027

    """.utf8))
}

func csv(_ annual: AnnualResult) -> String {
    let prayers = Prayer.allCases
    let header = "date," + prayers.map(\.rawValue).joined(separator: ",")
    let rows = annual.days.map { day in
        ([day.date] + prayers.map { day.times[$0]! }).joined(separator: ",")
    }
    return ([header] + rows).joined(separator: "\n") + "\n"
}

func detailCSV(_ annual: AnnualResult) -> String {
    let formatter = ISO8601DateFormatter()
    formatter.timeZone = TimeZone(secondsFromGMT: 0)!
    formatter.formatOptions = [.withInternetDateTime]
    let rows = annual.days.flatMap { day in
        Prayer.allCases.map { prayer in
            [day.date, prayer.rawValue, day.times[prayer]!, formatter.string(from: day.instants[prayer]!), day.status[prayer]!.rawValue].joined(separator: ",")
        }
    }
    return (["date,prayer,time,instant,status"] + rows).joined(separator: "\n") + "\n"
}

func verify(_ path: String, year: Int, mode: CalculationMode) throws -> Int32 {
    let expected = try BerlinPrayerTimes.parseCalendarCSV(String(contentsOfFile: path, encoding: .utf8), year: year)
    let actual = try BerlinPrayerTimes.calculateYear(year, mode: mode)
    let audit = try BerlinPrayerTimes.auditCalendar(expected, year: year)
    var matches = 0
    var mismatches: [[String: String]] = []
    for (a, e) in zip(actual.days, expected) {
        guard a.date == e.date else { throw BerlinPrayerTimesError.invalidCalendar("Date mismatch") }
        for prayer in Prayer.allCases {
            if a.times[prayer] == e.times[prayer] {
                matches += 1
            } else {
                mismatches.append(["date": e.date, "prayer": prayer.rawValue,
                                   "expected": e.times[prayer]!, "actual": a.times[prayer]!])
            }
        }
    }
    let count = expected.count * Prayer.allCases.count
    let report: [String: Any] = [
        "year": year,
        "mode": mode.rawValue,
        "dates": expected.count,
        "exact": matches,
        "total": count,
        "matchPercent": Double(matches) * 100 / Double(count),
        "passesBasicTimeZoneGate": audit.passesBasicTimeZoneGate,
        "gateFailures": audit.failures.map { [
            "date": $0.date,
            "kind": $0.kind.rawValue,
            "minutes": String($0.minutes ?? 0)
        ] },
        "warnings": audit.warnings.map { ["date": $0.date, "kind": $0.kind.rawValue] },
        "mismatches": mismatches
    ]
    let data = try JSONSerialization.data(withJSONObject: report, options: [.prettyPrinted, .sortedKeys])
    print(String(decoding: data, as: UTF8.self))
    return matches == count && audit.passesBasicTimeZoneGate ? 0 : 1
}

func run() throws -> Int32 {
    let args = Array(CommandLine.arguments.dropFirst())
    if args.count == 3, ["generate", "generate-detail"].contains(args[0]),
       let year = Int(args[1]), let mode = CalculationMode(rawValue: args[2]) {
        let annual = try BerlinPrayerTimes.calculateYear(year, mode: mode)
        print(args[0] == "generate-detail" ? detailCSV(annual) : csv(annual), terminator: "")
        return 0
    }
    if args.count == 4, args[0] == "verify",
       let year = Int(args[2]), let mode = CalculationMode(rawValue: args[3]) {
        return try verify(args[1], year: year, mode: mode)
    }
    usage()
    return 2
}

do {
    exit(try run())
} catch {
    FileHandle.standardError.write(Data((error.localizedDescription + "\n").utf8))
    exit(2)
}
