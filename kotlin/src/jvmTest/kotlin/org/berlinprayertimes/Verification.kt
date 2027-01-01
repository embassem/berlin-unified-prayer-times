package org.berlinprayertimes

import java.io.File
import kotlin.math.abs

/** Self-contained command-line verifier (can be run without a testing framework). */
fun main(args: Array<String>) {
    if (args.firstOrNull() == "--emit-detail") {
        require(args.size == 3) { "Usage: --emit-detail year mode" }
        val result = BerlinPrayerTimes.calculateBerlinYear(args[1].toInt(), Mode.fromWireName(args[2]))
        println("date,prayer,time,instant,status")
        for (day in result.days) for (prayer in BerlinPrayerTimes.prayers) println(
            listOf(day.date.toString(), prayer.wireName, day.times.getValue(prayer).hhmm(),
                day.instants.getValue(prayer).toString(), day.status.getValue(prayer).wireName).joinToString(",")
        )
        return
    }
    if (args.firstOrNull() == "--emit") {
        require(args.size == 3) { "Usage: --emit year mode" }
        val result = BerlinPrayerTimes.calculateBerlinYear(args[1].toInt(), Mode.fromWireName(args[2]))
        println("date," + BerlinPrayerTimes.prayers.joinToString(",") { it.wireName })
        for (day in result.days) println(day.date.toString() + "," + BerlinPrayerTimes.prayers.joinToString(",") {
            day.times.getValue(it).hhmm()
        })
        return
    }
    if (args.firstOrNull() == "--structural") {
        structuralChecks()
        println("Structural and DST checks passed: 2027/365, 2028/366, reconstructed 2027/365")
        return
    }
    require(args.isNotEmpty()) { "Usage: /path/to/calendar.csv [year] [mode]" }
    val year = args.getOrNull(1)?.toInt() ?: 2027
    val mode = Mode.fromWireName(args.getOrNull(2) ?: "reconstructed-2027")
    val reference = BerlinPrayerTimes.parseCalendarCsv(File(args[0]).readText(), year)
    val actual = BerlinPrayerTimes.calculateBerlinYear(year, mode).days
    val audit = BerlinPrayerTimes.auditCalendar(reference, year)
    var total = 0
    var exact = 0
    var withinOne = 0
    var maxDiffMinutes = 0
    for (i in reference.indices) {
        for (p in BerlinPrayerTimes.prayers) {
            val a = actual[i].times.getValue(p)
            val e = reference[i].times.getValue(p)
            val delta = a.hour * 60 + a.minute - e.hour * 60 - e.minute
            total++
            if (delta == 0) exact++ else println("${reference[i].date},${p.wireName},$a,$e,$delta")
            if (abs(delta) <= 1) withinOne++
            maxDiffMinutes = maxOf(maxDiffMinutes, abs(delta))
        }
    }
    println("mode=${mode.wireName} year=$year exact=$exact total=$total percentage=${100.0 * exact / total} withinOne=$withinOne maxDiffMinutes=$maxDiffMinutes timezoneGate=${audit.passesBasicTimeZoneGate}")
    check(exact == total && audit.passesBasicTimeZoneGate) { "Strict acceptance not met" }
}
