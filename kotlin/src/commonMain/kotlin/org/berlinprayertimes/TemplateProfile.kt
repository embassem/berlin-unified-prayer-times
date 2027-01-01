package org.berlinprayertimes

// Shared fitted coefficients mirrored from ../javascript/src/template-profile.json.
// Calibration is specifically for the published Berlin 2027 timetable.
internal object TemplateProfile {
    const val solarTemplateYear = 2023
    const val anchor = "05-18"
    const val period = 365.2422
    val solarTimeSecondsCoefficients = doubleArrayOf(
        0.3863697520434306,
        -0.2283946146579809,
        -0.4816218780931493,
        -0.4507651998418984,
        -0.025286502236416236,
        -0.8939514128107283,
        -0.5447342321425228,
        0.5991626010294993,
        -0.13001897598179032,
        1.0486194486375848,
        0.8173198981189546
    )
    val solarDeclinationArcsecondCoefficients = doubleArrayOf(
        -0.7993537742014085,
        9.996563758095157,
        3.3330991869298496,
        -1.1955193884749342,
        -2.302257944608256,
        0.11194488554891409,
        0.024960383593741742,
        -0.9482947983361132,
        1.6903427247854592,
        0.4662211194581044,
        -1.5353984885715593
    )
    data class Segment(val kind: String, val first: String, val last: String, val intercept: Double = 0.0, val change: Double = 0.0)
    val transitions = mapOf(
        Prayer.FAJR to listOf(
            Segment("spring", "04-19", "05-16", 106.33333333333334, -17.999999999999996),
            Segment("core", "05-17", "07-27", 0.0, 0.0),
            Segment("autumn", "07-28", "08-28", 98.08333333333329, 18.944444444444482),
        ),
        Prayer.ISHA to listOf(
            Segment("spring", "04-20", "05-19", 1209.3846153846152, 20.076923076924853),
            Segment("core", "05-20", "07-28", 0.0, 0.0),
            Segment("autumn", "07-29", "08-22", 1236.6842105263156, -17.68421052631469),
        ),
    )
}
