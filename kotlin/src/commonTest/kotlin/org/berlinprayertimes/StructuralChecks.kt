package org.berlinprayertimes

import kotlinx.datetime.LocalDate
import kotlinx.datetime.LocalTime
import kotlinx.datetime.toLocalDateTime

internal fun LocalTime.hhmm(): String = hour.toString().padStart(2, '0') + ":" + minute.toString().padStart(2, '0')
private fun daysInYear(year: Int) = (LocalDate(year + 1, 1, 1).toEpochDays() - LocalDate(year, 1, 1).toEpochDays()).toInt()

internal fun structuralChecks() {
    check(BerlinPrayerTimes.adhanPrayers.size == 5)
    check(Prayer.SUNRISE !in BerlinPrayerTimes.adhanPrayers)
    val choices = listOf(2027 to Mode.PUBLISHED_CRITERIA, 2028 to Mode.PUBLISHED_CRITERIA, 2027 to Mode.RECONSTRUCTED_2027)
    for ((year, mode) in choices) {
        val result = BerlinPrayerTimes.calculateBerlinYear(year, mode)
        check(result.days.size == daysInYear(year))
        val first = LocalDate(year, 1, 1)
        for ((i, day) in result.days.withIndex()) {
            check(day.date == LocalDate.fromEpochDays(first.toEpochDays() + i))
            check(day.times.keys == BerlinPrayerTimes.prayers.toSet())
            check(day.status.keys == day.times.keys)
            check(BerlinPrayerTimes.prayers.zipWithNext().all { (a, b) ->
                day.instants.getValue(a) < day.instants.getValue(b)
            })
            for (p in BerlinPrayerTimes.prayers) {
                val local = day.instants.getValue(p).toLocalDateTime(result.timeZone)
                check(local.date == day.date && local.time == day.times.getValue(p))
                check(local.second == 0)
            }
        }
        check(result.days.first().date == first)
        check(result.days.last().date == LocalDate(year, 12, 31))
    }
    val leap = BerlinPrayerTimes.calculateBerlinYear(2028).days
    check(leap.any { it.date == LocalDate(2028, 2, 29) })
    val transitions = listOf(
        Triple("2027-03-27", "2027-03-28", 7200L),
        Triple("2027-10-30", "2027-10-31", 3600L),
        Triple("2028-03-25", "2028-03-26", 7200L),
        Triple("2028-10-28", "2028-10-29", 3600L)
    )
    for ((before, after, offset) in transitions) {
        fun offsetSeconds(date: String): Long {
            val instant = BerlinPrayerTimes.calculateBerlinDay(date).instants.getValue(Prayer.DHUHR)
            val local = instant.toLocalDateTime(BerlinPrayerTimes.location.timeZone)
            return local.date.toEpochDays() * 86400L + local.hour * 3600L + local.minute * 60L + local.second - instant.epochSeconds
        }
        val prev = offsetSeconds(before)
        val next = offsetSeconds(after)
        check(next == offset && prev != next)
    }
    val recreated = BerlinPrayerTimes.calculateBerlinDay("2027-01-01", Mode.RECONSTRUCTED_2027)
    check(BerlinPrayerTimes.prayers.map { recreated.times.getValue(it).hhmm() } ==
        listOf("06:10", "08:10", "12:15", "13:50", "16:09", "17:55"))
    val summer = BerlinPrayerTimes.calculateBerlinDay("2027-06-21", Mode.RECONSTRUCTED_2027)
    check(BerlinPrayerTimes.prayers.map { summer.times.getValue(it).hhmm() } ==
        listOf("03:15", "04:36", "13:13", "17:37", "21:40", "22:52"))
    check(runCatching { BerlinPrayerTimes.calculateBerlinYear(2028, Mode.RECONSTRUCTED_2027) }.isFailure)
    check(runCatching { BerlinPrayerTimes.calculateBerlinDay("2027-02-29") }.isFailure)
}
