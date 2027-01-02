package org.berlinprayertimes

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertTrue
import kotlinx.datetime.LocalDate
import kotlinx.datetime.LocalTime

class BerlinPrayerTimesTest {
    @Test fun structuralAndDstChecks() = structuralChecks()

    @Test fun canonicalAnnualParity() {
        val cases = listOf(
            Triple(2027, Mode.RECONSTRUCTED_2027, "bc87d2384648f9b9e1c0d037db66753f7a46dfd720b49271083d1fbb210040ef"),
            Triple(2027, Mode.PUBLISHED_CRITERIA, "bf93cbe540323dbe1c0cfc0bc6d8861acd3de89af421346a34e8140dd0883c1d"),
            Triple(2028, Mode.PUBLISHED_CRITERIA, "329afe360ddf7af762c934439bc7b4dd85fd5d4c6a5b3692a93ed3e25677c4a7")
        )
        for ((year, mode, expected) in cases) {
            val result = BerlinPrayerTimes.calculateBerlinYear(year, mode)
            val payload = buildString {
                appendLine("date,fajr,sunrise,dhuhr,asr,maghrib,isha")
                for (day in result.days) appendLine(day.date.toString() + "," + BerlinPrayerTimes.prayers.joinToString(",") {
                    day.times.getValue(it).hhmm()
                })
            }
            val digest = sha256(payload.encodeToByteArray())
            assertEquals(expected, digest, "$year $mode")
            val details = buildString {
                appendLine("date,prayer,time,instant,status")
                for (day in result.days) for (prayer in BerlinPrayerTimes.prayers) appendLine(
                    listOf(day.date.toString(), prayer.wireName, day.times.getValue(prayer).hhmm(),
                        day.instants.getValue(prayer).toString(), day.status.getValue(prayer).wireName).joinToString(",")
                )
            }
            val expectedDetail = when {
                mode == Mode.RECONSTRUCTED_2027 -> "fdb31c8fba728e8517a99ab5c91c7f54dbc05e2f784442653feaf089225f1858"
                year == 2027 -> "835d5d9ef6d8518029b3edaf424f61c1b14f3d9b3a6306864423dbffb6664515"
                else -> "cf3fa2f58ccd90b511211f7b2e041d51d4b3dc2a78359373761d0aff7d05cba2"
            }
            assertEquals(expectedDetail, sha256(details.encodeToByteArray()), "$year $mode detailed")
        }
    }

    @Test fun sha256KnownVectors() {
        assertEquals("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", sha256(byteArrayOf()))
        assertEquals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", sha256("abc".encodeToByteArray()))
    }

    @Test fun parserAndAuditDetectStaleTimezone() {
        val annual = BerlinPrayerTimes.calculateBerlinYear(2028)
        val valid = buildString {
            appendLine("date,fajr,sunrise,dhuhr,asr,maghrib,isha")
            for (day in annual.days) appendLine(day.date.toString() + "," + BerlinPrayerTimes.prayers.joinToString(",") {
                day.times.getValue(it).hhmm()
            })
        }
        val rows = BerlinPrayerTimes.parseCalendarCsv(valid, 2028)
        assertEquals(366, rows.size)
        assertTrue(BerlinPrayerTimes.auditCalendar(rows, 2028).passesBasicTimeZoneGate)
        val stale = rows.map { row ->
            if (row.date == LocalDate(2028, 3, 26)) {
                row.copy(times = row.times.mapValues { LocalTime((it.value.hour + 23) % 24, it.value.minute) })
            } else row
        }
        assertEquals(-60, BerlinPrayerTimes.auditCalendar(stale, 2028).failure.single().minutes)
        assertFailsWith<IllegalArgumentException> { BerlinPrayerTimes.parseCalendarCsv(valid.replace("2028-02-29", "2028-02-28"), 2028) }
    }
}

class LookupTest {
    @Test fun lookup() = with(BerlinPrayerTimes) {
        val date = LocalDate(2027, 1, 15)
        val day = getDay(date)
        assertEquals(listOf("06:07","08:04","12:21","14:06","16:28","18:11"), day.map { it.time.toString() })
        assertEquals("2027-01-15T05:07:00Z", getPrayer(date, Prayer.FAJR).instant.toString())
        assertEquals(listOf(day.last(), day.first()), getPrayers(date, listOf(Prayer.ISHA, Prayer.FAJR)))
        assertEquals(getSupportedData().verifiedProfiles[2027], day.first().profile)
        assertEquals(CalculationMode.CORRECTED, day.first().mode)
        assertEquals(calculateBerlinDay(date).times[Prayer.FAJR], getPrayer(date, Prayer.FAJR, CalculationMode.CALCULATED).time)
        assertEquals(3, getRange(LocalDate(2028,2,28), LocalDate(2028,3,1)).size)
        val dst = getRange(LocalDate(2027,3,27), LocalDate(2027,3,28))
        assertEquals(1, dst.last()[2].time.hour - dst.first()[2].time.hour)
        assertFailsWith<IllegalArgumentException> { getPrayers(date, emptyList()) }
        assertFailsWith<IllegalArgumentException> { getPrayers(date, listOf(Prayer.ISHA, Prayer.ISHA)) }
        assertFailsWith<IllegalArgumentException> { getRange(date, LocalDate(2028,1,1), CalculationMode.CORRECTED) }
        assertFailsWith<IllegalArgumentException> { getRange(date, LocalDate(2026,1,1)) }
        Unit
    }
}
