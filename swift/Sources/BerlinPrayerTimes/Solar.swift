import Foundation

// Independent Meeus/NOAA implementation:
// https://gml.noaa.gov/grad/solcalc/calcdetails.html
struct RawSolar {
    let fajr: Double?
    let sunrise: Double?
    let dhuhr: Double
    let asr: Double?
    let maghrib: Double?
    let isha: Double?

    subscript(_ prayer: Prayer) -> Double? {
        switch prayer {
        case .fajr: return fajr
        case .sunrise: return sunrise
        case .dhuhr: return dhuhr
        case .asr: return asr
        case .maghrib: return maghrib
        case .isha: return isha
        }
    }
}

enum Solar {
    static let rad = Double.pi / 180.0
    static let latitude = 52.52
    static let longitude = 13.375
    static let temkin: [Prayer: Double] = [.fajr: 0, .sunrise: -7, .dhuhr: 5, .asr: 4, .maghrib: 7, .isha: 0]

    static func degreesSin(_ x: Double) -> Double { sin(x * rad) }
    static func degreesCos(_ x: Double) -> Double { cos(x * rad) }

    static func raw(at date: Date, shiftSeconds: Double = 0, declinationArcseconds: Double = 0) -> RawSolar {
        let jd = date.timeIntervalSince1970 / CivilDate.secondsPerDay + 2_440_587.5
        let t = (jd - 2_451_545) / 36_525
        let l = (280.46646 + t * (36000.76983 + t * 0.0003032)).truncatingRemainder(dividingBy: 360)
        let g = 357.52911 + t * (35999.05029 - 0.0001537 * t)
        let e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t)
        let c1 = degreesSin(g) * (1.914602 - t * (0.004817 + 0.000014 * t))
        let c2 = degreesSin(2 * g) * (0.019993 - 0.000101 * t)
        let c = c1 + c2 + 0.000289 * degreesSin(3 * g)
        let w = 125.04 - 1934.136 * t
        let lambda = l + c - 0.00569 - 0.00478 * degreesSin(w)
        let ob = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 + 0.00256 * degreesCos(w)
        let dec = asin(degreesSin(ob) * degreesSin(lambda)) + declinationArcseconds * rad / 3600
        let tanHalf = tan(ob * rad / 2)
        let y = tanHalf * tanHalf
        let eq1 = y * degreesSin(2 * l) - 2 * e * degreesSin(g)
        let eq2 = 4 * e * y * degreesSin(g) * degreesCos(2 * l)
        let eq3 = 0.5 * y * y * degreesSin(4 * l)
        let eq4 = 1.25 * e * e * degreesSin(2 * g)
        let eq = 4 / rad * (eq1 + eq2 - eq3 - eq4)
        let noon = 720 - 4 * longitude - eq + shiftSeconds / 60
        let lat = latitude * rad

        func event(_ alt: Double, _ side: Double) -> Double? {
            let cosine = (sin(alt) - sin(lat) * sin(dec)) / (cos(lat) * cos(dec))
            return abs(cosine) > 1 ? nil : noon + side * 4 / rad * acos(cosine)
        }

        return RawSolar(
            fajr: event(-18 * rad, -1), sunrise: event(-0.833 * rad, -1),
            dhuhr: noon, asr: event(atan(1 / (1 + tan(abs(lat - dec)))), 1),
            maghrib: event(-0.833 * rad, 1), isha: event(-16 * rad, 1)
        )
    }

    static func religiousNightRatio(_ raw: RawSolar) throws -> Double {
        guard let fajr = raw.fajr, let set = raw.maghrib, let rise = raw.sunrise else {
            throw BerlinPrayerTimesError.invalidDawnAnchor
        }
        return (1440 + fajr - set) / (3 * (1440 + rise - set))
    }

    static func estimatedTwilight(_ raw: RawSolar, ratio: Double, prayer: Prayer) throws -> Double {
        guard let rise = raw.sunrise, let set = raw.maghrib else {
            throw BerlinPrayerTimesError.invalidDawnAnchor
        }
        let adjustedRise = rise + temkin[.sunrise]!
        let adjustedSet = set + temkin[.maghrib]!
        let night = 1440 + adjustedRise - adjustedSet
        if prayer == .fajr {
            return adjustedRise - ratio * (18.0 / 16.0) * night
        }
        return adjustedSet + ratio * night
    }
}
