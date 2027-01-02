import Foundation

public struct PrayerEvent: Equatable, Sendable {
    public let date: String
    public let prayer: Prayer
    public let time: String
    public let instant: Date
    public let status: EventStatus
    public let mode: CalculationMode
    public let profile: String
}

public struct SupportedData: Sendable {
    public let prayers = Prayer.allCases
    public let latitude = BerlinPrayerTimes.latitude
    public let longitude = BerlinPrayerTimes.longitude
    public let timeZone = BerlinPrayerTimes.timeZone
    public let years = 1900...2100
    public let modes: [CalculationMode] = [.calculated, .corrected]
    public let verifiedProfiles = [2027: BerlinPrayerTimes.templateVersion]
}

public extension BerlinPrayerTimes {
    static func getSupportedPrayers() -> [Prayer] { prayers }
    static func getSupportedData() -> SupportedData { SupportedData() }

    static func getPrayer(_ date: String, _ prayer: Prayer, mode: CalculationMode? = nil) throws -> PrayerEvent {
        try getPrayers(date, [prayer], mode: mode)[0]
    }

    static func getPrayers(_ date: String, _ selected: [Prayer], mode: CalculationMode? = nil) throws -> [PrayerEvent] {
        guard !selected.isEmpty, Set(selected).count == selected.count else {
            throw BerlinPrayerTimesError.invalidEvent("Expected unique prayers")
        }
        let events = try getDay(date, mode: mode)
        return selected.map { prayer in events.first { $0.prayer == prayer }! }
    }

    static func getDay(_ date: String, mode: CalculationMode? = nil) throws -> [PrayerEvent] {
        try getRange(date, date, mode: mode)[0]
    }

    /// Inclusive Berlin civil dates. An omitted mode selects the verified profile where available.
    static func getRange(_ start: String, _ end: String, mode: CalculationMode? = nil) throws -> [[PrayerEvent]] {
        let data = getSupportedData()
        func year(_ date: String) throws -> Int {
            let value = try CivilDate.calendar().component(.year, from: CivilDate.parse(date))
            guard data.years.contains(value) else { throw BerlinPrayerTimesError.invalidYear(value) }
            return value
        }
        let first = try year(start)
        let last = try year(end)
        guard start <= end else { throw BerlinPrayerTimesError.invalidDate(end) }
        if mode == .corrected, let unavailable = (first...last).first(where: { data.verifiedProfiles[$0] == nil }) {
            throw BerlinPrayerTimesError.reconstructionUnavailable(unavailable)
        }
        var result = [[PrayerEvent]]()
        for y in first...last {
            let actual = mode ?? (data.verifiedProfiles[y] == nil ? .calculated : .corrected)
            let annual = try calculateYear(y, mode: actual)
            for day in annual.days where (start...end).contains(day.date) {
                result.append(prayers.map { prayer in
                    PrayerEvent(date: day.date, prayer: prayer, time: day.times[prayer]!,
                                instant: day.instants[prayer]!, status: day.status[prayer]!,
                                mode: actual, profile: annual.profile)
                })
            }
        }
        return result
    }
}
