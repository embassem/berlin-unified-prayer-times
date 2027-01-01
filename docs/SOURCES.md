# Primary references

Original documents remain with their publishers. This library includes links,
independent paraphrases, mathematical implementation and measured research
results; **not** the documents or their full calendar data. Source links checked
1 January 2027.

1. [International Congress for Prayer Times final declaration, Istanbul,
   26–27 September 2021 (original PDF)](https://archive.org/download/Turkeyconference/Turkeyconference.pdf).
   Resolution 1: religious-night-third, minimum five hours for day/night,
   actual signs absent or hardship, Fajr 18° and original Isha 17°. Resolution 2:
   follow-up committee. Organized by ECFR and the Presidency of Religious
   Affairs of Turkey.
2. [Dr Khaled Hanafy, المجلس الأوروبي للأئمة, 5 January 2023:
   المشروع الموحد لمواقيت الصلاة في أوروبا واستعادة أمل الائتلاف والوحدة](https://euimams.org/articles/5068-%D8%A7%D9%84%D9%85%D8%B4%D8%B1%D9%88%D8%B9-%D8%A7%D9%84%D9%85%D9%88%D8%AD%D8%AF-%D9%84%D9%85%D9%88%D8%A7%D9%82%D9%8A%D8%AA-%D8%A7%D9%84%D8%B5%D9%84%D8%A7%D8%A9-%D9%81%D9%8A-%D8%A3%D9%88%D8%B1%D9%88%D8%A8%D8%A7-%D9%88%D8%A7%D8%B3%D8%AA%D8%B9%D8%A7%D8%AF%D8%A9-%D8%A3%D9%85%D9%84-%D8%A7%D9%84%D8%A7%D8%A6%D8%AA%D9%84%D8%A7%D9%81-%D9%88%D8%A7%D9%84%D9%88%D8%AD%D8%AF%D8%A9).
   Section "خلاصة المشروع ومستنده الشرعي": the scientific-committee member
   explicitly reports the follow-up committee's change from 17° to 16°
   Isha after review. This is a primary participant account, not a separately
   signed amendment minute (not located).
3. [Awqatsalah: Vakit Tespit Kriterleri](https://www.awqatsalah.com/sub/34/tespit-kriterleri).
   Updated criteria: 18°/16°, Asr factor 1, Temkin, 44.5° high-latitude boundary,
   last-visible Fajr ratio, 20-minute gradual transition.
4. [IGGÖ: Berechnungsmethode und theologische Grundlagen](https://www.derislam.at/service/einheitliche-gebetszeiten/islamischer-kalender-gebetszeiten/).
   Explains 18°/16°, safety minutes and Takdir. Austrian implementation
   corroborates the principles; it is not proof Berlin uses the exact same
   code.
5. [Islamische Föderation in Berlin: conference, 12 March 2016](https://www.if-berlin.de/konferenz-zur-berechnung-der-gebetszeiten-in-deutschland-am-12-maerz-2016/).
   Local unification effort.
6. [NOAA solar calculation details](https://gml.noaa.gov/grad/solcalc/calcdetails.html).
   Astronomical foundation; fixed UTC-midnight ephemeris, horizon convention,
   rounding and template selection are independent implementation choices.
7. [MAWAQIT SDK](https://github.com/mawaqit/mawaqit-js) and [time-zone guidance](https://help.mawaqit.net/en/articles/6074154-1h-1h-time-change-dst-or-daylight-saving-time).
   Its offline SDK is a comparison engine; the hosted API is not authorized
   for third-party applications and must not be used by this project.
8. [EU 2027–2031 summer-time calendar](https://eur-lex.europa.eu/eli/C/2026/1660).
   Used to check actual DST changes, independently of printed calendars.
9. [Kotlin kotlinx-datetime](https://github.com/Kotlin/kotlinx-datetime) (Apache-2.0): the Kotlin Multiplatform dependency provides IANA time-zone conversion and Gregorian civil dates.
10. [MIT license (OSI)](https://opensource.org/license/mit). License applies to
   the original code and original documentation in this repository only.

## Reference calendars

The two original source records must remain separate, even when entries agree.
- Seituna, Berlin-Charlottenburg: [mosque](https://seituna-berlin.de/),
  [2027 calendar PDF](https://mawaqit.net/ar/calendar/cafa69b3-1d83-4ba6-a144-ec003cf6ee51.pdf?year=2027),
  [2028 calendar PDF](https://mawaqit.net/ar/calendar/cafa69b3-1d83-4ba6-a144-ec003cf6ee51.pdf?year=2028).
- Arresalah, Moabit: [mosque](https://arresalah-berlin.de/),
  [2027 calendar PDF](https://mawaqit.net/ar/calendar/c18b051b-3860-49dd-b09b-32aa282cb7ef.pdf?year=2027),
  [2028 calendar PDF](https://mawaqit.net/ar/calendar/c18b051b-3860-49dd-b09b-32aa282cb7ef.pdf?year=2028).

Location comparison from OSM contributor data:
[Seituna node 5969997512](https://www.openstreetmap.org/node/5969997512),
[Arresalah node 12369502673](https://www.openstreetmap.org/node/12369502673).
Coordinates 52.51543,13.28731 and 52.52637,13.33751, respectively. Attribution:
© OpenStreetMap contributors. Test only; not production profile coordinates.

The two 2027 annual PDFs were transcribed and deduplicated at March 1 (the
February page contains one duplicate March 1). The March page row is used.
The 2028 PDFs have complete dates, but repeat the values of 2027 with the same
month/day and incorrectly retain the 2027 DST boundaries. On 29 Feb they repeat
28 Feb. No copied annual rows, PDFs or source assets are included in this
public package. Acquisition and redistribution rights remain with publishers;
users should obtain authorized data and verify it locally.
