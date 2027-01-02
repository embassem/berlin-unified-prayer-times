package org.berlinprayertimes

import kotlinx.datetime.LocalDate
import kotlinx.datetime.LocalTime
import kotlinx.datetime.TimeZone
import kotlinx.datetime.TimeZoneContext
import kotlinx.datetime.toLocalDateTime
import kotlin.time.Instant
import kotlin.math.floor
import kotlin.math.PI
import kotlin.math.sin
import kotlin.math.cos
import kotlin.math.abs

enum class Prayer(val wireName: String) {
    FAJR("fajr"), SUNRISE("sunrise"), DHUHR("dhuhr"), ASR("asr"), MAGHRIB("maghrib"), ISHA("isha")
}
enum class CalculationMode(val wireName: String) {
    CALCULATED("calculated"), CORRECTED("corrected")
}

data class SupportedData(
    val prayers: List<Prayer>, val location: Position, val years: IntRange,
    val modes: List<CalculationMode>, val verifiedProfiles: Map<Int, String>
)

data class PrayerEvent(
    val date: LocalDate, val prayer: Prayer, val time: LocalTime, val instant: Instant,
    val status: Status, val mode: CalculationMode, val profile: String
)

/** Legacy annual and day API wire names. */
enum class Mode(val wireName: String) {
    PUBLISHED_CRITERIA("published-criteria"), RECONSTRUCTED_2027("reconstructed-2027");
    companion object {
        fun fromWireName(value: String): Mode = entries.find { it.wireName == value }
            ?: throw IllegalArgumentException("Unknown mode $value")
    }
}
enum class Status(val wireName: String) {
    ASTRONOMICAL("astronomical"), TAKDIR_ESTIMATE("takdir-estimate"),
    TRANSITION_ESTIMATE("transition-estimate"), CALIBRATED_ASTRONOMICAL("calibrated-astronomical"),
    TAKDIR_DERIVED("takdir-derived"), TRANSITION_FIT("transition-fit")
}
data class Position(val latitude: Double, val longitude: Double, val timeZone: TimeZone)
data class CalendarRow(val date: LocalDate, val times: Map<Prayer, LocalTime>)
data class Day(
    val date: LocalDate,
    val times: Map<Prayer, LocalTime>,
    val instants: Map<Prayer, Instant>,
    val status: Map<Prayer, Status>
)
data class AnnualResult(
    val year: Int,
    val timeZone: TimeZone,
    val mode: Mode,
    val profile: String,
    val days: List<Day>,
    val summerRatio: Double,
    val sourceSolarYear: Int? = null,
    val transitions: Map<Prayer, List<LocalDate>>? = null,
)
data class AuditFailure(val date: LocalDate, val kind: String, val minutes: Int)
data class AuditWarning(val date: LocalDate, val kind: String)
data class CalendarAudit(val passesBasicTimeZoneGate: Boolean, val failure: List<AuditFailure>, val warnings: List<AuditWarning>)

/** Independent calculation of Berlin prayer times. Only reconstructed 2027 has an exact verified reference. */
object BerlinPrayerTimes {
    val location = Position(52.52, 13.375, TimeZoneContext.System.get("Europe/Berlin"))
    val prayers = Prayer.entries.toList()
    val adhanPrayers = prayers.filterNot { it == Prayer.SUNRISE }
    val temkinMinutes = mapOf(
        Prayer.FAJR to 0, Prayer.SUNRISE to -7, Prayer.DHUHR to 5,
        Prayer.ASR to 4, Prayer.MAGHRIB to 7, Prayer.ISHA to 0
    )
    const val TEMPLATE_VERSION = "berlin-2027-reconstruction-v1"

    fun getSupportedPrayers() = Prayer.entries.toList()

    fun getSupportedData() = SupportedData(
        getSupportedPrayers(), location, 1900..2100, CalculationMode.entries, mapOf(2027 to TEMPLATE_VERSION)
    )

    fun getPrayer(date: LocalDate, prayer: Prayer, mode: CalculationMode? = null) =
        getPrayers(date, listOf(prayer), mode).single()

    fun getPrayers(date: LocalDate, selected: List<Prayer>, mode: CalculationMode? = null): List<PrayerEvent> {
        require(selected.isNotEmpty() && selected.distinct().size == selected.size) { "Expected unique prayers" }
        val events = getDay(date, mode).associateBy { it.prayer }
        return selected.map { events.getValue(it) }
    }

    fun getDay(date: LocalDate, mode: CalculationMode? = null) = getRange(date, date, mode).single()

    fun getRange(start: LocalDate, end: LocalDate, mode: CalculationMode? = null): List<List<PrayerEvent>> {
        validateYear(start.year)
        validateYear(end.year)
        require(start <= end) { "Reversed range" }
        val years = start.year..end.year
        val profiles = getSupportedData().verifiedProfiles
        require(mode != CalculationMode.CORRECTED || years.all { it in profiles }) { "Missing corrected profile" }
        return years.flatMap { year ->
            val corrected = mode == CalculationMode.CORRECTED || (mode == null && year in profiles)
            val actual = if (corrected) CalculationMode.CORRECTED else CalculationMode.CALCULATED
            val annual = calculateBerlinYear(year, if (corrected) Mode.RECONSTRUCTED_2027 else Mode.PUBLISHED_CRITERIA)
            annual.days.filter { it.date in start..end }.map { day ->
                Prayer.entries.map { prayer ->
                    PrayerEvent(day.date, prayer, day.times.getValue(prayer), day.instants.getValue(prayer),
                        day.status.getValue(prayer), actual, annual.profile)
                }
            }
        }
    }

    private fun LocalDate.plusDays(days: Long): LocalDate = LocalDate.fromEpochDays(toEpochDays() + days)

    private fun daysInYear(year: Int): Int = (LocalDate(year + 1, 1, 1).toEpochDays() - LocalDate(year, 1, 1).toEpochDays()).toInt()

    private fun validateYear(year: Int) = require(year in 1900..2100) { "Supported year: 1900–2100" }
    private fun index(year: Int, md: String): Int = LocalDate.parse("$year-$md").dayOfYear - 1
    private fun harmonic(coefficients: DoubleArray, index: Int): Double {
        var v = coefficients[0]
        for (j in 1 until coefficients.size step 2) {
            val a = 2 * PI * index / TemplateProfile.period * ((j + 1) / 2)
            v += coefficients[j] * sin(a) + coefficients[j + 1] * cos(a)
        }
        return v
    }

    private fun decorate(date: LocalDate, raw: Map<Prayer, Double?>, modes: Map<Prayer, Status>): Day {
        val times = linkedMapOf<Prayer, LocalTime>()
        val instants = linkedMapOf<Prayer, Instant>()
        for (k in prayers) {
            val v = raw.getValue(k)
            require(v != null && v.isFinite()) { "Unresolved $k $date" }
            val instant = Instant.fromEpochSeconds(date.toEpochDays() * 86400L + floor(v + 0.5).toLong() * 60L)
            val local = instant.toLocalDateTime(location.timeZone)
            require(local.date == date) { "Invalid local date of $k" }
            times[k] = local.time
            instants[k] = instant
        }
        for (i in 1 until prayers.size) {
            require(instants.getValue(prayers[i]) > instants.getValue(prayers[i - 1])) { "Event order invalid $date" }
        }
        return Day(date, times.toMap(), instants.toMap(), modes.toMap())
    }

    private fun reconstructionYear(year: Int): AnnualResult {
        require(year == 2027) { "Calibrated reconstruction is only verified for published Berlin 2027; use published-criteria for other years." }
        val sourceYear = TemplateProfile.solarTemplateYear
        val sourceStart = LocalDate(sourceYear, 1, 1)
        val start = LocalDate(year, 1, 1)
        val ratio = Solar.religiousNightRatio(Solar.values(sourceStart.plusDays(index(sourceYear, TemplateProfile.anchor).toLong())))
        val days = (0 until 365).map { i ->
            val sourceDate = sourceStart.plusDays(i.toLong())
            val base = Solar.values(sourceDate)
            val refined = Solar.values(
                sourceDate,
                harmonic(TemplateProfile.solarTimeSecondsCoefficients, i),
                harmonic(TemplateProfile.solarDeclinationArcsecondCoefficients, i)
            )
            val values = linkedMapOf<Prayer, Double?>()
            val status = linkedMapOf<Prayer, Status>()
            for (p in prayers) {
                val segment = TemplateProfile.transitions[p]?.find {
                    i >= index(sourceYear, it.first) && i <= index(sourceYear, it.last)
                }
                when (segment?.kind) {
                    "core" -> {
                        values[p] = Solar.estimatedTwilight(base, ratio, p)
                        status[p] = Status.TAKDIR_DERIVED
                    }
                    null -> {
                        values[p] = refined.getValue(p)?.plus(temkinMinutes.getValue(p))
                        status[p] = Status.CALIBRATED_ASTRONOMICAL
                    }
                    else -> {
                        val lo = index(sourceYear, segment.first)
                        val hi = index(sourceYear, segment.last)
                        values[p] = segment.intercept + segment.change * (i - lo).toDouble() / (hi - lo)
                        status[p] = Status.TRANSITION_FIT
                    }
                }
            }
            decorate(start.plusDays(i.toLong()), values, status)
        }
        return AnnualResult(year, location.timeZone, Mode.RECONSTRUCTED_2027, TEMPLATE_VERSION, days, ratio, sourceYear)
    }

    private fun criteriaYear(year: Int): AnnualResult {
        val first = LocalDate(year, 1, 1)
        val raw = (0 until daysInYear(year)).map { Solar.values(first.plusDays(it.toLong())) }
        val values = raw.map { row -> row.mapValues { (p, v) -> v?.plus(temkinMinutes.getValue(p)) }.toMutableMap() }
        val statuses = raw.map { prayers.associateWith { Status.ASTRONOMICAL }.toMutableMap() }
        val missing = raw.indices.filter { raw[it].getValue(Prayer.FAJR) == null }
        require(missing.isNotEmpty()) { "No Berlin summer missing-Fajr interval; unsupported year" }
        val start = missing.first()
        val last = missing.last()
        val ratio = Solar.religiousNightRatio(raw[start - 1])
        val transitions = linkedMapOf<Prayer, List<LocalDate>>()
        for (k in listOf(Prayer.FAJR, Prayer.ISHA)) {
            val morning = k == Prayer.FAJR
            val cap = raw.map { Solar.estimatedTwilight(it, ratio, k) }
            val before = raw.indices.lastOrNull { i ->
                i < start && raw[i].getValue(k)?.let { if (morning) it >= cap[start] + 20 else it <= cap[start] - 20 } == true
            } ?: -1
            val after = raw.indices.firstOrNull { i ->
                i > last && raw[i].getValue(k)?.let { if (morning) it >= cap[last] + 20 else it <= cap[last] - 20 } == true
            } ?: -1
            require(before >= 0 && after >= 0 && before < start && after > last) { "No valid twilight transition" }
            val left = raw[before].getValue(k)!!
            val right = raw[after].getValue(k)!!
            for (i in before + 1 until after) {
                values[i][k] = when {
                    i < start -> left + (cap[start] - left) * (i - before).toDouble() / (start - before)
                    i <= last -> cap[i]
                    else -> cap[last] + (right - cap[last]) * (i - last).toDouble() / (after - last)
                }
                statuses[i][k] = if (i < start || i > last) Status.TRANSITION_ESTIMATE else Status.TAKDIR_ESTIMATE
            }
            transitions[k] = listOf(before, start, last, after).map { first.plusDays(it.toLong()) }
        }
        val days = values.mapIndexed { i, v -> decorate(first.plusDays(i.toLong()), v, statuses[i]) }
        return AnnualResult(year, location.timeZone, Mode.PUBLISHED_CRITERIA, "independent-approximation", days, ratio, transitions = transitions)
    }

    fun calculateBerlinYear(year: Int, mode: Mode = Mode.PUBLISHED_CRITERIA): AnnualResult {
        validateYear(year)
        return when (mode) {
            Mode.RECONSTRUCTED_2027 -> reconstructionYear(year)
            Mode.PUBLISHED_CRITERIA -> criteriaYear(year)
        }
    }

    fun calculateBerlinDay(date: LocalDate, mode: Mode = Mode.PUBLISHED_CRITERIA): Day =
        calculateBerlinYear(date.year, mode).days[date.dayOfYear - 1]

    fun calculateBerlinDay(date: String, mode: Mode = Mode.PUBLISHED_CRITERIA): Day {
        require(Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(date)) { "Expected ISO YYYY-MM-DD" }
        return calculateBerlinDay(LocalDate.parse(date), mode)
    }

    /** Parse source rows without fetching, modifying, or distributing a source timetable. */
    fun parseCalendarCsv(csv: String, year: Int): List<CalendarRow> {
        validateYear(year)
        val lines = csv.trim().removePrefix("\uFEFF").lines()
        require(lines.firstOrNull() == "date," + prayers.joinToString(",") { it.wireName }) {
            "Expected date,fajr,sunrise,dhuhr,asr,maghrib,isha"
        }
        val length = daysInYear(year)
        require(lines.size == length + 1) { "Calendar coverage must be exactly $length rows" }
        return lines.drop(1).mapIndexed { i, row ->
            val fields = row.split(',')
            val date = LocalDate(year, 1, 1).plusDays(i.toLong())
            require(fields.size == 7 && fields[0] == date.toString()) { "Invalid row $row" }
            val values = fields.drop(1)
            require(values.all { Regex("^([01]\\d|2[0-3]):[0-5]\\d$").matches(it) }) { "Invalid row $row" }
            require(values.zipWithNext().all { (a, b) -> b > a }) { "Non-monotonic times $date" }
            CalendarRow(date, prayers.zip(values.map { LocalTime.parse(it) }).toMap())
        }
    }

    /** Basic timezone and coverage check, not a religious/astronomical certification. */
    fun auditCalendar(reference: List<CalendarRow>, year: Int): CalendarAudit {
        val target = calculateBerlinYear(year).days
        val failure = mutableListOf<AuditFailure>()
        val warnings = mutableListOf<AuditWarning>()
        require(reference.size == target.size) { "Invalid reference length" }
        fun min(t: LocalTime): Int = t.hour * 60 + t.minute
        for ((i, row) in reference.withIndex()) {
            require(row.date == target[i].date) { "Invalid reference date" }
            val delta = min(row.times.getValue(Prayer.DHUHR)) - min(target[i].times.getValue(Prayer.DHUHR))
            if (abs(delta) > 15) failure += AuditFailure(row.date, "solar-noon/DST-discrepancy", delta)
            if (i > 0 && prayers.all { row.times[it] == reference[i - 1].times[it] }) {
                warnings += AuditWarning(row.date, "repeated-six-values")
            }
        }
        return CalendarAudit(failure.isEmpty(), failure, warnings)
    }
}
