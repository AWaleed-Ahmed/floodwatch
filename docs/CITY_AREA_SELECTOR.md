# City and area selectors

The global header provides a city selector and a dependent area selector. All 512 seeded areas have a usable name:

| City/district | Areas | Risk assessment |
|---|---:|---|
| Islamabad | 42 sectors | Existing educational assessment |
| Charsadda | 3 pilot centers + 40 Union Councils | Preliminary modeled assessment |
| Nowshera | 3 pilot centers + 43 Union Councils | Preliminary modeled assessment |
| Peshawar | 5 pilot centers + 93 Union Councils | Preliminary modeled assessment |
| Dera Ismail Khan | 39 Union Councils | Preliminary modeled assessment |
| Jhang | 69 named Union Councils | Preliminary modeled assessment |
| Muzaffargarh | 86 named Union Councils | Preliminary modeled assessment |
| Sukkur | 27 Union Councils | Preliminary modeled assessment |
| Dadu | 44 named Union Councils | Preliminary modeled assessment |
| Hyderabad | 18 named Union Councils | Preliminary modeled assessment |

The 187 areas across Charsadda, Nowshera, and Peshawar use named OpenStreetMap rivers or streams, and their GloFAS points were checked against JRC's official v4 channel mask. Of the 327 new Union Council centers, 283 have usable names and are selectable; the 44 records without a council name are omitted. For the 283 named centers, the displayed river name is the nearest named OpenStreetMap waterway tagged `waterway=river` or `waterway=stream`, when one is mapped within 25 km. Where no such named way is mapped, the area uses the city river supplied for this expansion: Indus River for Dera Ismail Khan, Sukkur, Dadu, and Hyderabad; Chenab River for Jhang; and Indus and Chenab Rivers for Muzaffargarh. Open-Meteo's Flood API returned an eight-day river-discharge series for all 283 named centers, with selected model coordinates within 3.63 km of each center. This confirms modeled-flow data is available for the automatic risk calculation; it does not validate predictions against local gauges or prove that the selected GloFAS cell represents the displayed waterway. Daily risk assessments combine available modeled flow and rainfall. Historical-flow baselines are calculated automatically from positive July-September discharge values; zero-flow days are excluded so intermittent rivers do not produce a zero baseline that disables flow comparisons. Baiji and Dhandhi in Sukkur had stored zero baselines corrected from positive historical flow. Dhandhi uses a nearby active GloFAS cell within 5 km while rainfall and the area map continue to use its Union Council centre. All new areas remain experimental and automated alerts remain disabled until local risk calibration is available. If a source has no reading for a particular date, the assessment reports that rather than inventing a value.

OpenStreetMap waterway names are geographic context only; they do not identify the river represented by a GloFAS grid cell or calibrate risk against local flood observations. The OSM names were retrieved with Overpass on 2026-12-06; `name:en` is preferred when present. The Peshawar `Budhni Pull` feature is displayed as `Budni Nullah`, the name used by [KP PDMA](https://pdma.gov.pk/public/storage/downloads/files/cVnGYE4rBwhImah1qsYTupEqnFbg1RzGhIQOYpaf.pdf). Verification sources: [Open-Meteo Flood API](https://open-meteo.com/en/docs/flood-api), [JRC GloFAS v4 static maps](https://jeodpp.jrc.ec.europa.eu/ftp/public/JRC-OpenData/CEMS-GLOFAS/LISFLOOD_static_and_parameter_maps_for_GloFAS/v1.1.1_OS-LISFLOOD-v4.x/Catchments_morphology_and_river_network/chan_Global_03min.nc), and [OpenStreetMap waterway data](https://www.openstreetmap.org/copyright), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/).

A separate long-term susceptibility overlay is available only for the previously mapped Union Councils that have `highSusceptibilitySharePct` data. The 283 named new city areas still receive automatic rainfall and modeled-flow risk assessments; this optional overlay is not populated for them.

This static map context is not a flood probability, live forecast, or calibrated local risk level. A zero mapped share does not mean an area is flood-safe: the map is an imperfect national model, and the 90 m sampling can miss small hotspots. It is intentionally shown separately and does not change daily risk scores or automated-alert decisions.

The added council names and boundary-derived representative points come from [PakGeoJSON's Union Council GeoJSON](https://pakgeojson.online/union-councils), licensed CC BY 4.0. Attribute the data to PakGeoJSON when reusing it. PakGeoJSON is an independent reference project, not a government agency; its boundaries and council classifications may not match the latest local-government lists. The existing pilot centers remain in the dataset where the mapped data does not provide the same town-level choice.

These points are representative locations inside mapped council areas, not flood extents or surveyed neighborhood boundaries. No new page or historical flood map is included. Shelter results are scoped to the selected city. The directory now has 93 Islamabad school locations and 170 mapped school candidates across Charsadda, Nowshera, Peshawar, Dera Ismail Khan, Jhang, Muzaffargarh, Sukkur, Dadu and Hyderabad. Every candidate is marked UNCONFIRMED; OpenStreetMap coverage varies by area, and a mapped school is not confirmation that it is operating as an emergency shelter.
