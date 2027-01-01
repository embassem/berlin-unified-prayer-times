import Foundation

/// Berlin-specific prayer-time engine. It does not claim certification or
/// official accuracy for an arbitrary place or future calendar year.
public enum BerlinPrayerTimes {
    public static let timeZone = "Europe/Berlin"
    public static let latitude = 52.52
    public static let longitude = 13.375
    public static let templateVersion = "berlin-2027-reconstruction-v1"
    public static let prayers = Prayer.allCases
    public static let adhanPrayers = Prayer.allCases.filter { $0 != .sunrise }
    public static let temkinMinutes = Solar.temkin.mapValues { Int($0) }

    /// Default mode is the date-specific independent approximation. Explicit
    /// reconstruction mode is valid only for the published 2027 Berlin calendar.
    public static func calculateYear(_ year: Int, mode: CalculationMode = .publishedCriteria) throws -> AnnualResult {
        try validateYear(year)
        switch mode {
        case .publishedCriteria: return try criteriaYear(year)
        case .reconstructed2027: return try reconstructionYear(year)
        }
    }

    /// The date must be a strict Gregorian YYYY-MM-DD in Europe/Berlin.
    public static func calculateDay(_ date: String, mode: CalculationMode = .publishedCriteria) throws -> PrayerDay {
        let utcDate = try CivilDate.parse(date)
        let year = CivilDate.calendar().component(.year, from: utcDate)
        let annual = try calculateYear(year, mode: mode)
        guard let day = annual.days.first(where: { $0.date == date }) else {
            throw BerlinPrayerTimesError.invalidDate(date)
        }
        return day
    }

    private static func validateYear(_ year: Int) throws {
        guard (1900...2100).contains(year) else { throw BerlinPrayerTimesError.invalidYear(year) }
    }

    private static func decorate(_ utcDay: Date, values: [Prayer: Double], modes: [Prayer: EventStatus]) throws -> PrayerDay {
        let date = CivilDate.iso(utcDay)
        var times: [Prayer: String] = [:]
        var instants: [Prayer: Date] = [:]
        var previous: Date?
        for prayer in prayers {
            guard let value = values[prayer], value.isFinite else {
                throw BerlinPrayerTimesError.invalidEvent("Unresolved \(prayer.rawValue) on \(date)")
            }
            // JS Math.round semantics; round only after every correction.
            let instant = utcDay.addingTimeInterval(floor(value + 0.5) * 60)
            guard CivilDate.iso(instant, tz: CivilDate.berlin) == date else {
                throw BerlinPrayerTimesError.invalidEvent("Wrong local date of \(prayer.rawValue) on \(date)")
            }
            if let previous = previous, instant <= previous {
                throw BerlinPrayerTimesError.invalidEvent("Non-increasing events on \(date)")
            }
            times[prayer] = CivilDate.localTime(instant)
            instants[prayer] = instant
            previous = instant
        }
        return PrayerDay(date: date, times: times, instants: instants, status: modes)
    }

    private struct Segment: Decodable {
        let first: String
        let last: String
        let interceptUtcMinutes: Double?
        let changeOverPeriodMinutes: Double?
    }

    private struct Profile: Decodable {
        let solarTemplateYear: Int
        let anchor: String
        let fourierPeriod: Double
        let solarTimeSecondsCoefficients: [Double]
        let solarDeclinationArcsecondCoefficients: [Double]
        let transitions: [String: [String: Segment]]
    }

    private struct IndexedSegment {
        let mode: String
        let first: Int
        let last: Int
        let segment: Segment
    }

    private static func reconstructionYear(_ year: Int) throws -> AnnualResult {
        guard year == 2027 else { throw BerlinPrayerTimesError.reconstructionUnavailable(year) }
        guard let url = Bundle.module.url(forResource: "template-profile", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let profile = try? JSONDecoder().decode(Profile.self, from: data),
              profile.solarTimeSecondsCoefficients.count == 11,
              profile.solarDeclinationArcsecondCoefficients.count == 11,
              profile.fourierPeriod > 0 else { throw BerlinPrayerTimesError.invalidProfile }

        let sourceYear = profile.solarTemplateYear
        let sourceStart = CivilDate.start(sourceYear)
        let start = CivilDate.start(year)
        func index(_ monthDay: String) throws -> Int {
            let date = try CivilDate.parse("\(sourceYear)-\(monthDay)")
            return Int(date.timeIntervalSince(sourceStart) / CivilDate.secondsPerDay)
        }

        // All coefficients are from the same shared profile as JS/Kotlin.
        func harmonic(_ co: [Double], _ i: Int) -> Double {
            var v = co[0]
            for j in stride(from: 1, to: co.count, by: 2) {
                let a = 2 * Double.pi * Double(i) / profile.fourierPeriod * (Double(j + 1) / 2)
                v += co[j] * sin(a) + co[j + 1] * cos(a)
            }
            return v
        }

        let anchorIndex = try index(profile.anchor)
        let ratio = try Solar.religiousNightRatio(Solar.raw(at: sourceStart.addingTimeInterval(Double(anchorIndex) * CivilDate.secondsPerDay)))
        var regions: [Prayer: [IndexedSegment]] = [:]
        for prayer in [Prayer.fajr, .isha] {
            guard let region = profile.transitions[prayer.rawValue] else {
                throw BerlinPrayerTimesError.invalidProfile
            }
            regions[prayer] = try region.map {
                IndexedSegment(mode: $0.key, first: try index($0.value.first), last: try index($0.value.last), segment: $0.value)
            }
        }

        var days: [PrayerDay] = []
        days.reserveCapacity(365)
        for i in 0..<365 {
            let sourceDay = sourceStart.addingTimeInterval(Double(i) * CivilDate.secondsPerDay)
            let base = Solar.raw(at: sourceDay)
            let refined = Solar.raw(at: sourceDay,
                                    shiftSeconds: harmonic(profile.solarTimeSecondsCoefficients, i),
                                    declinationArcseconds: harmonic(profile.solarDeclinationArcsecondCoefficients, i))
            var values: [Prayer: Double] = [:]
            var modes: [Prayer: EventStatus] = [:]
            for prayer in prayers {
                if let selected = regions[prayer]?.first(where: { i >= $0.first && i <= $0.last }) {
                    if selected.mode == "core" {
                        values[prayer] = try Solar.estimatedTwilight(base, ratio: ratio, prayer: prayer)
                        modes[prayer] = .takdirDerived
                    } else {
                        guard let intercept = selected.segment.interceptUtcMinutes,
                              let change = selected.segment.changeOverPeriodMinutes,
                              selected.first < selected.last else { throw BerlinPrayerTimesError.invalidProfile }
                        values[prayer] = intercept + change * Double(i - selected.first) / Double(selected.last - selected.first)
                        modes[prayer] = .transitionFit
                    }
                } else {
                    if let event = refined[prayer] { values[prayer] = event + Solar.temkin[prayer]! }
                    modes[prayer] = .calibratedAstronomical
                }
            }
            days.append(try decorate(start.addingTimeInterval(Double(i) * CivilDate.secondsPerDay), values: values, modes: modes))
        }
        return AnnualResult(year: year, timeZone: timeZone, mode: .reconstructed2027,
                            profile: templateVersion, days: days, summerRatio: ratio,
                            sourceSolarYear: sourceYear, transitions: nil)
    }

    private static func criteriaYear(_ year: Int) throws -> AnnualResult {
        // The exact transition interpolation is not published as source code;
        // this is an independent, reproducible interpretation of the principles.
        let first = CivilDate.start(year)
        let count = CivilDate.count(year)
        let raw = (0..<count).map { Solar.raw(at: first.addingTimeInterval(Double($0) * CivilDate.secondsPerDay)) }
        var values: [[Prayer: Double]] = raw.map { events in
            var row: [Prayer: Double] = [:]
            for prayer in prayers {
                if let value = events[prayer] { row[prayer] = value + Solar.temkin[prayer]! }
            }
            return row
        }
        var statuses = raw.map { _ in Dictionary(uniqueKeysWithValues: prayers.map { ($0, EventStatus.astronomical) }) }
        let missing = raw.indices.filter { raw[$0].fajr == nil }
        guard let start = missing.first, let last = missing.last, start > 0 else {
            throw BerlinPrayerTimesError.missingTwilightInterval
        }
        let ratio = try Solar.religiousNightRatio(raw[start - 1])
        var transitions: [Prayer: [String]] = [:]
        for prayer in [Prayer.fajr, .isha] {
            let morning = prayer == .fajr
            let cap = try raw.map { try Solar.estimatedTwilight($0, ratio: ratio, prayer: prayer) }
            guard let before = raw.indices.last(where: { i in
                guard i < start, let v = raw[i][prayer] else { return false }
                return morning ? v >= cap[start] + 20 : v <= cap[start] - 20
            }), let after = raw.indices.first(where: { i in
                guard i > last, let v = raw[i][prayer] else { return false }
                return morning ? v >= cap[last] + 20 : v <= cap[last] - 20
            }), before < start, after > last, let left = raw[before][prayer], let right = raw[after][prayer] else {
                throw BerlinPrayerTimesError.invalidTwilightTransition
            }
            for i in (before + 1)..<after {
                if i < start {
                    values[i][prayer] = left + (cap[start] - left) * Double(i - before) / Double(start - before)
                } else if i <= last {
                    values[i][prayer] = cap[i]
                } else {
                    values[i][prayer] = cap[last] + (right - cap[last]) * Double(i - last) / Double(after - last)
                }
                statuses[i][prayer] = i < start || i > last ? .transitionEstimate : .takdirEstimate
            }
            transitions[prayer] = [before, start, last, after].map {
                CivilDate.iso(first.addingTimeInterval(Double($0) * CivilDate.secondsPerDay))
            }
        }
        let days = try values.enumerated().map {
            try decorate(first.addingTimeInterval(Double($0.offset) * CivilDate.secondsPerDay),
                         values: $0.element, modes: statuses[$0.offset])
        }
        return AnnualResult(year: year, timeZone: timeZone, mode: .publishedCriteria,
                            profile: "independent-approximation", days: days, summerRatio: ratio,
                            sourceSolarYear: nil, transitions: transitions)
    }

    /// Strict CSV format: date,fajr,sunrise,dhuhr,asr,maghrib,isha.
    /// Exactly one increasing row per Gregorian date, with six HH:mm values.
    public static func parseCalendarCSV(_ csv: String, year: Int) throws -> [CalendarRow] {
        try validateYear(year)
        let text = csv.trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: "\u{FEFF}", with: "")
            .replacingOccurrences(of: "\r\n", with: "\n")
        let lines = text.components(separatedBy: "\n")
        guard lines.first == "date," + prayers.map(\.rawValue).joined(separator: ",") else {
            throw BerlinPrayerTimesError.invalidCalendar("Unexpected header")
        }
        let count = CivilDate.count(year)
        guard lines.count == count + 1 else {
            throw BerlinPrayerTimesError.invalidCalendar("Expected \(count) dates")
        }
        let first = CivilDate.start(year)
        return try lines.dropFirst().enumerated().map { i, line in
            let fields = line.components(separatedBy: ",")
            let expected = CivilDate.iso(first.addingTimeInterval(Double(i) * CivilDate.secondsPerDay))
            guard fields.count == 7, fields[0] == expected else {
                throw BerlinPrayerTimesError.invalidCalendar("Invalid or duplicate date in row \(i + 2)")
            }
            let times = Array(fields.dropFirst())
            let minutes = try times.map(CivilDate.minute)
            guard zip(minutes, minutes.dropFirst()).allSatisfy({ $0.0 < $0.1 }) else {
                throw BerlinPrayerTimesError.invalidCalendar("Non-monotonic times on \(expected)")
            }
            return CalendarRow(date: expected, times: Dictionary(uniqueKeysWithValues: zip(prayers, times)))
        }
    }

    /// A basic UTC/DST and repeat-value check, not certification of a calendar.
    public static func auditCalendar(_ reference: [CalendarRow], year: Int) throws -> CalendarAudit {
        let target = try calculateYear(year).days
        guard reference.count == target.count else {
            throw BerlinPrayerTimesError.invalidCalendar("Incorrect date count")
        }
        var failures: [CalendarIssue] = []
        var warnings: [CalendarIssue] = []
        for (i, row) in reference.enumerated() {
            guard row.date == target[i].date, let dhuhr = row.times[.dhuhr], let expected = target[i].times[.dhuhr] else {
                throw BerlinPrayerTimesError.invalidCalendar("Missing date or dhuhr")
            }
            let delta = try CivilDate.minute(dhuhr) - CivilDate.minute(expected)
            if abs(delta) > 15 {
                failures.append(CalendarIssue(date: row.date, kind: .solarNoonDSTDiscrepancy, minutes: delta))
            }
            if i > 0, prayers.allSatisfy({ row.times[$0] == reference[i - 1].times[$0] }) {
                warnings.append(CalendarIssue(date: row.date, kind: .repeatedSixValues, minutes: nil))
            }
        }
        return CalendarAudit(passesBasicTimeZoneGate: failures.isEmpty, failures: failures, warnings: warnings)
    }
}
