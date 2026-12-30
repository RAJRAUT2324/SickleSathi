package com.sicklesathi.common.service;

import com.sicklesathi.common.model.RulesConfig;
import com.sicklesathi.common.model.WeatherCacheEntry;
import com.sicklesathi.common.repository.WeatherCacheRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class WeatherService {
    private static final Logger log = LoggerFactory.getLogger(WeatherService.class);
    public static final String WEATHER_DISCLAIMER = "Illustrative weather modifier. Clinical review required.";

    private record Coords(double lat, double lon) {}

    // Exact Vidarbha coordinates for SickleSathi's 4-district, 15-village hierarchy (never sample Berlin coords)
    private static final Map<String, Coords> VILLAGE_COORDS = Map.ofEntries(
            Map.entry("wardha", new Coords(20.7453, 78.6022)),
            Map.entry("seloo", new Coords(20.8404, 78.7052)),
            Map.entry("hinganghat", new Coords(20.5504, 78.8411)),
            Map.entry("arvi", new Coords(20.9922, 78.2292)),
            Map.entry("deoli", new Coords(20.6659, 78.4775)),
            Map.entry("nagpur rural", new Coords(21.1458, 79.0882)),
            Map.entry("kamptee", new Coords(21.2211, 79.1936)),
            Map.entry("hingna", new Coords(21.0977, 78.9693)),
            Map.entry("umred", new Coords(20.8534, 79.3227)),
            Map.entry("ramtek", new Coords(21.3948, 79.3266)),
            Map.entry("gadchiroli", new Coords(20.1809, 80.0005)),
            Map.entry("armori", new Coords(20.4648, 79.9830)),
            Map.entry("chamorshi", new Coords(19.9327, 79.9037)),
            Map.entry("aheri", new Coords(19.4126, 80.0085)),
            Map.entry("chandrapur", new Coords(19.9615, 79.2961)),
            Map.entry("warora", new Coords(20.2300, 79.0005)),
            Map.entry("bhadravati", new Coords(20.1059, 79.1180)),
            Map.entry("mul", new Coords(20.0721, 79.6746))
    );

    public record WeatherContextDto(
            String district,
            String village,
            Double temperatureC,
            Double humidityPct,
            Double windSpeedKmh,
            String observedAt,
            List<String> flags,
            int modifierPoints,
            boolean available,
            boolean cached,
            String source, // open_meteo | cache_fallback | unavailable
            String disclaimer,
            Instant fetchedAt
    ) {}

    private final RestClient restClient;
    private final WeatherCacheRepository cacheRepository;
    private final RulesLoader rulesLoader;
    private final Duration ttl;
    private final Map<String, WeatherCacheEntry> memoryCache = new ConcurrentHashMap<>();

    public WeatherService(
            @Value("${sicklesathi.weather.base-url:https://api.open-meteo.com}") String baseUrl,
            @Value("${sicklesathi.weather.cache-ttl-minutes:45}") long ttlMinutes,
            @Value("${sicklesathi.weather.timeout-ms:3500}") int timeoutMs,
            WeatherCacheRepository cacheRepository,
            RulesLoader rulesLoader
    ) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(timeoutMs);
        factory.setReadTimeout(timeoutMs);
        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .build();
        this.cacheRepository = cacheRepository;
        this.rulesLoader = rulesLoader;
        this.ttl = Duration.ofMinutes(Math.max(5, ttlMinutes));
    }

    public WeatherContextDto getWeatherContext(String district, String village) {
        String safeDistrict = (district != null && !district.isBlank()) ? district.trim() : "Wardha";
        String safeVillage = (village != null && !village.isBlank()) ? village.trim() : safeDistrict;
        String key = (safeDistrict + "|" + safeVillage).toLowerCase(Locale.ROOT);
        RulesConfig rules = rulesLoader.getActiveRules();

        // 1. Check in-memory TTL cache
        WeatherCacheEntry cached = memoryCache.get(key);
        if (cached != null && isFresh(cached.getFetchedAt())) {
            return toDto(cached, true, "open_meteo");
        }

        // 2. Check MongoDB TTL cache
        try {
            Optional<WeatherCacheEntry> dbOpt = cacheRepository.findById(key);
            if (dbOpt.isPresent()) {
                WeatherCacheEntry dbEntry = dbOpt.get();
                memoryCache.put(key, dbEntry);
                if (isFresh(dbEntry.getFetchedAt())) {
                    return toDto(dbEntry, true, "open_meteo");
                }
                cached = dbEntry;
            }
        } catch (Exception ex) {
            log.debug("Weather Mongo cache lookup skipped: {}", ex.getMessage());
        }

        // 3. Fetch live from Open-Meteo using Vidarbha coordinates
        Coords coords = resolveCoords(safeDistrict, safeVillage);
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> body = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/v1/forecast")
                            .queryParam("latitude", String.format(Locale.ROOT, "%.4f", coords.lat()))
                            .queryParam("longitude", String.format(Locale.ROOT, "%.4f", coords.lon()))
                            .queryParam("timezone", "Asia/Kolkata")
                            .queryParam("current", "temperature_2m,wind_speed_10m")
                            .queryParam("hourly", "temperature_2m,relative_humidity_2m,wind_speed_10m")
                            .build())
                    .retrieve()
                    .body(Map.class);
            if (body != null) {
                WeatherCacheEntry fresh = parseResponse(key, safeDistrict, safeVillage, coords, body, rules);
                memoryCache.put(key, fresh);
                try {
                    cacheRepository.save(fresh);
                } catch (Exception ex) {
                    log.debug("Unable to persist weather cache entry: {}", ex.getMessage());
                }
                return toDto(fresh, false, "open_meteo");
            }
        } catch (Exception ex) {
            log.debug("Open-Meteo unavailable for {}/{}: {}", safeDistrict, safeVillage, ex.getMessage());
        }

        // 4. Fallback to stale cached entry so offline/rate-limited flows never break
        if (cached != null) {
            return toDto(cached, true, "cache_fallback");
        }

        return new WeatherContextDto(
                safeDistrict, safeVillage, null, null, null, null,
                List.of(), 0, false, false, "unavailable", WEATHER_DISCLAIMER, null
        );
    }

    private WeatherCacheEntry parseResponse(
            String key,
            String district,
            String village,
            Coords coords,
            Map<String, Object> body,
            RulesConfig rules
    ) {
        WeatherCacheEntry e = new WeatherCacheEntry();
        e.setId(key);
        e.setDistrict(district);
        e.setVillage(village);
        e.setLatitude(coords.lat());
        e.setLongitude(coords.lon());
        e.setFetchedAt(Instant.now());
        e.setDisclaimer(WEATHER_DISCLAIMER);

        Double tempC = null;
        Double windKmh = null;
        String observedAt = null;
        if (body.get("current") instanceof Map<?, ?> cur) {
            tempC = toDouble(cur.get("temperature_2m"));
            windKmh = toDouble(cur.get("wind_speed_10m"));
            if (cur.get("time") != null) observedAt = String.valueOf(cur.get("time"));
        }

        // Match relative_humidity_2m from hourly array at current timestamp hour (or first entry)
        Double humidityPct = null;
        if (body.get("hourly") instanceof Map<?, ?> hourly) {
            Object humObj = hourly.get("relative_humidity_2m");
            Object timeObj = hourly.get("time");
            if (humObj instanceof List<?> humList && !humList.isEmpty()) {
                int matchIdx = 0;
                if (observedAt != null && timeObj instanceof List<?> timeList) {
                    String targetHour = observedAt.length() >= 13 ? observedAt.substring(0, 13) : observedAt;
                    for (int i = 0; i < timeList.size(); i++) {
                        String t = String.valueOf(timeList.get(i));
                        if (t.startsWith(targetHour)) {
                            matchIdx = i;
                            break;
                        }
                    }
                }
                if (matchIdx < humList.size()) {
                    humidityPct = toDouble(humList.get(matchIdx));
                }
            }
        }

        e.setTemperatureC(tempC);
        e.setHumidityPct(humidityPct);
        e.setWindSpeedKmh(windKmh);
        e.setObservedAt(observedAt);

        List<String> flags = new ArrayList<>();
        if (tempC != null && tempC >= rules.getExtremeTempHighC()) {
            flags.add("HEAT_STRESS");
        }
        if (tempC != null && tempC <= rules.getExtremeTempLowC()) {
            flags.add("COLD_STRESS");
        }
        if (humidityPct != null && humidityPct >= rules.getWeatherHighHumidityPct()) {
            flags.add("HIGH_HUMIDITY");
        }
        if (windKmh != null && windKmh >= rules.getWeatherHighWindKmh()) {
            flags.add("HIGH_WIND");
        }
        e.setFlags(flags);

        boolean extremeTemp = flags.contains("HEAT_STRESS") || flags.contains("COLD_STRESS");
        e.setModifierPoints(extremeTemp ? Math.max(0, rules.getWeatherModifierPoints()) : 0);
        return e;
    }

    private Coords resolveCoords(String district, String village) {
        Coords v = VILLAGE_COORDS.get(village.toLowerCase(Locale.ROOT));
        if (v != null) return v;
        Coords d = VILLAGE_COORDS.get(district.toLowerCase(Locale.ROOT));
        if (d != null) return d;
        return VILLAGE_COORDS.get("wardha");
    }

    private boolean isFresh(Instant fetchedAt) {
        return fetchedAt != null && Duration.between(fetchedAt, Instant.now()).compareTo(ttl) < 0;
    }

    private Double toDouble(Object v) {
        if (v instanceof Number n) return n.doubleValue();
        try {
            return v != null ? Double.parseDouble(String.valueOf(v)) : null;
        } catch (Exception ex) {
            return null;
        }
    }

    private WeatherContextDto toDto(WeatherCacheEntry e, boolean cached, String source) {
        return new WeatherContextDto(
                e.getDistrict(),
                e.getVillage(),
                e.getTemperatureC(),
                e.getHumidityPct(),
                e.getWindSpeedKmh(),
                e.getObservedAt(),
                e.getFlags() != null ? e.getFlags() : List.of(),
                e.getModifierPoints(),
                e.getTemperatureC() != null || e.getHumidityPct() != null || e.getWindSpeedKmh() != null,
                cached,
                source,
                WEATHER_DISCLAIMER,
                e.getFetchedAt()
        );
    }
}
