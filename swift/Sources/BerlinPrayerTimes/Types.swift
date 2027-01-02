import Foundation

/// The two calculations intentionally have different provenance.
/// The first is a year-specific astronomical approximation of the published
/// criteria, not an authorized timetable. The second reconstructs the published
/// Berlin 2027 calendar and is not portable to other years.
public enum CalculationMode: String, Codable, Sendable {
    case calculated, corrected

    @available(*, deprecated, renamed: "calculated")
    public static let publishedCriteria = Self.calculated
    @available(*, deprecated, renamed: "corrected")
    public static let reconstructed2027 = Self.corrected

    public init?(rawValue: String) {
        switch rawValue {
        case "calculated", "published-criteria": self = .calculated
        case "corrected", "reconstructed-2027": self = .corrected
        default: return nil
        }
    }
}

/// The order of these cases is chronological. Sunrise is not an adhan event.
public enum Prayer: String, Codable, CaseIterable, Hashable, Sendable {
    case fajr, sunrise, dhuhr, asr, maghrib, isha
}

public enum EventStatus: String, Codable, Sendable {
    case astronomical
    case takdirEstimate = "takdir-estimate"
    case transitionEstimate = "transition-estimate"
    case calibratedAstronomical = "calibrated-astronomical"
    case takdirDerived = "takdir-derived"
    case transitionFit = "transition-fit"
}

public struct CalendarRow: Equatable, Sendable {
    public let date: String
    public let times: [Prayer: String]
    public init(date: String, times: [Prayer: String]) {
        self.date = date
        self.times = times
    }
}

public struct PrayerDay: Equatable, Sendable {
    /// Gregorian YYYY-MM-DD in Europe/Berlin.
    public let date: String
    /// Local 24-hour HH:mm, rounded once to the nearest minute.
    public let times: [Prayer: String]
    /// Actual UTC instants (Foundation Date is time-zone-independent).
    public let instants: [Prayer: Date]
    public let status: [Prayer: EventStatus]

    public var calendarRow: CalendarRow { CalendarRow(date: date, times: times) }
}

public struct AnnualResult: Sendable {
    public let year: Int
    public let timeZone: String
    public let mode: CalculationMode
    public let profile: String
    public let days: [PrayerDay]
    public let summerRatio: Double
    public let sourceSolarYear: Int?
    public let transitions: [Prayer: [String]]?
}

public struct CalendarIssue: Equatable, Sendable {
    public enum Kind: String, Sendable {
        case solarNoonDSTDiscrepancy = "solar-noon/DST-discrepancy"
        case repeatedSixValues = "repeated-six-values"
    }
    public let date: String
    public let kind: Kind
    public let minutes: Int?
}

public struct CalendarAudit: Sendable {
    public let passesBasicTimeZoneGate: Bool
    public let failures: [CalendarIssue]
    public let warnings: [CalendarIssue]
}

public enum BerlinPrayerTimesError: Error, LocalizedError, Equatable, Sendable {
    case invalidYear(Int)
    case reconstructionUnavailable(Int)
    case invalidDate(String)
    case invalidCalendar(String)
    case invalidEvent(String)
    case missingTwilightInterval
    case invalidTwilightTransition
    case invalidDawnAnchor
    case invalidProfile

    public var errorDescription: String? {
        switch self {
        case let .invalidYear(year): return "Unsupported year: \(year). Expected 1900–2100."
        case let .reconstructionUnavailable(year): return "Reconstruction is verified only for 2027; use published-criteria for \(year)."
        case let .invalidDate(date): return "Invalid Gregorian date: \(date)"
        case let .invalidCalendar(reason): return "Invalid reference calendar: \(reason)"
        case let .invalidEvent(reason): return "Invalid event: \(reason)"
        case .missingTwilightInterval: return "No missing-Fajr interval; unsupported year."
        case .invalidTwilightTransition: return "No valid twilight transition."
        case .invalidDawnAnchor: return "No valid dawn anchor."
        case .invalidProfile: return "Missing or invalid reconstruction profile."
        }
    }
}

enum CivilDate {
    static let secondsPerDay = 86_400.0
    static let utc = TimeZone(secondsFromGMT: 0)!
    static let berlin = TimeZone(identifier: "Europe/Berlin")!

    static func calendar(_ tz: TimeZone = utc) -> Calendar {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = tz
        c.locale = Locale(identifier: "en_US_POSIX")
        return c
    }

    static func start(_ year: Int) -> Date {
        calendar().date(from: DateComponents(year: year, month: 1, day: 1))!
    }

    static func parse(_ s: String) throws -> Date {
        let parts = s.split(separator: "-", omittingEmptySubsequences: false)
        guard parts.count == 3, parts[0].count == 4, parts[1].count == 2, parts[2].count == 2,
              let y = Int(parts[0]), let m = Int(parts[1]), let d = Int(parts[2]),
              (1...9999).contains(y), (1...12).contains(m), (1...31).contains(d),
              let date = calendar().date(from: DateComponents(year: y, month: m, day: d)),
              iso(date) == s else { throw BerlinPrayerTimesError.invalidDate(s) }
        return date
    }

    static func iso(_ date: Date, tz: TimeZone = utc) -> String {
        let c = calendar(tz).dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
    }

    static func localTime(_ date: Date) -> String {
        let c = calendar(berlin).dateComponents([.hour, .minute], from: date)
        return String(format: "%02d:%02d", c.hour!, c.minute!)
    }

    static func minute(_ time: String) throws -> Int {
        let p = time.split(separator: ":", omittingEmptySubsequences: false)
        guard p.count == 2, p[0].count == 2, p[1].count == 2, let h = Int(p[0]), let m = Int(p[1]),
              (0...23).contains(h), (0...59).contains(m),
              String(format: "%02d:%02d", h, m) == time else {
            throw BerlinPrayerTimesError.invalidCalendar("Invalid time: \(time)")
        }
        return h * 60 + m
    }

    static func count(_ year: Int) -> Int {
        Int(start(year + 1).timeIntervalSince(start(year)) / secondsPerDay)
    }
}
