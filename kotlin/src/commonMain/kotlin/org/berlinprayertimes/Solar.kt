package org.berlinprayertimes

import kotlinx.datetime.LocalDate
import kotlin.math.*

// Independent Meeus/NOAA implementation: https://gml.noaa.gov/grad/solcalc/calcdetails.html
internal object Solar {
    private val rad = PI / 180.0
    private fun sinDeg(x: Double) = sin(x * rad)
    private fun cosDeg(x: Double) = cos(x * rad)

    fun values(date: LocalDate, shiftSeconds: Double = 0.0, declinationArcSeconds: Double = 0.0): Map<Prayer, Double?> {
        val jd = date.toEpochDays().toDouble() + 2440587.5
        val t = (jd - 2451545.0) / 36525.0
        val l = (280.46646 + t * (36000.76983 + t * .0003032)) % 360.0
        val g = 357.52911 + t * (35999.05029 - .0001537 * t)
        val e = .016708634 - t * (.000042037 + .0000001267 * t)
        val c = sinDeg(g) * (1.914602 - t * (.004817 + .000014 * t)) +
            sinDeg(2 * g) * (.019993 - .000101 * t) + sinDeg(3 * g) * .000289
        val w = 125.04 - 1934.136 * t
        val lambda = l + c - .00569 - .00478 * sinDeg(w)
        val ob = 23 + (26 + (21.448 - t * (46.815 + t * (.00059 - t * .001813))) / 60) / 60 +
            .00256 * cosDeg(w)
        // Perturbation applied to declination and transit only, not to the underlying angles.
        val dec = asin(sinDeg(ob) * sinDeg(lambda)) + declinationArcSeconds * rad / 3600.0
        val y = tan(ob * rad / 2).pow(2)
        val eq = 4 / rad * (y * sinDeg(2 * l) - 2 * e * sinDeg(g) +
            4 * e * y * sinDeg(g) * cosDeg(2 * l) - .5 * y * y * sinDeg(4 * l) -
            1.25 * e * e * sinDeg(2 * g))
        val noon = 720 - 4 * BerlinPrayerTimes.location.longitude - eq + shiftSeconds / 60.0
        val lat = BerlinPrayerTimes.location.latitude * rad
        fun event(alt: Double, side: Int): Double? {
            val cosH = (sin(alt) - sin(lat) * sin(dec)) / (cos(lat) * cos(dec))
            return if (abs(cosH) > 1) null else noon + side * 4 / rad * acos(cosH)
        }
        return linkedMapOf(
            Prayer.FAJR to event(-18 * rad, -1),
            Prayer.SUNRISE to event(-.833 * rad, -1),
            Prayer.DHUHR to noon,
            Prayer.ASR to event(atan(1 / (1 + tan(abs(lat - dec)))), 1),
            Prayer.MAGHRIB to event(-.833 * rad, 1),
            Prayer.ISHA to event(-16 * rad, 1),
        )
    }

    fun religiousNightRatio(anchor: Map<Prayer, Double?>): Double {
        val fajr = anchor.getValue(Prayer.FAJR) ?: error("No valid dawn anchor")
        val sunrise = anchor.getValue(Prayer.SUNRISE) ?: error("No valid dawn anchor")
        val sunset = anchor.getValue(Prayer.MAGHRIB) ?: error("No valid dawn anchor")
        return (1440 + fajr - sunset) / (3 * (1440 + sunrise - sunset))
    }

    fun estimatedTwilight(raw: Map<Prayer, Double?>, ratio: Double, prayer: Prayer): Double {
        val rise = raw.getValue(Prayer.SUNRISE)!! + BerlinPrayerTimes.temkinMinutes.getValue(Prayer.SUNRISE)
        val set = raw.getValue(Prayer.MAGHRIB)!! + BerlinPrayerTimes.temkinMinutes.getValue(Prayer.MAGHRIB)
        val night = 1440 + rise - set
        return if (prayer == Prayer.FAJR) rise - ratio * (18.0 / 16.0) * night else set + ratio * night
    }
}
