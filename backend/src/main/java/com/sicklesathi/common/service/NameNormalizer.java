package com.sicklesathi.common.service;

import java.util.Locale;
import java.util.Map;

/**
 * Transliterates basic Devanagari characters to Latin, normalizes names,
 * produces a simple phonetic key, and computes Levenshtein similarity.
 */
public final class NameNormalizer {
    private NameNormalizer() {}

    private static final Map<Character, String> DEV_MAP = Map.ofEntries(
            Map.entry('अ', "a"), Map.entry('आ', "a"), Map.entry('इ', "i"), Map.entry('ई', "i"),
            Map.entry('उ', "u"), Map.entry('ऊ', "u"), Map.entry('ए', "e"), Map.entry('ऐ', "ai"),
            Map.entry('ओ', "o"), Map.entry('औ', "au"),
            Map.entry('ा', "a"), Map.entry('ि', "i"), Map.entry('ी', "i"),
            Map.entry('ु', "u"), Map.entry('ू', "u"), Map.entry('े', "e"), Map.entry('ै', "ai"),
            Map.entry('ो', "o"), Map.entry('ौ', "au"), Map.entry('्', ""), Map.entry('ं', "n"),
            Map.entry('क', "k"), Map.entry('ख', "kh"), Map.entry('ग', "g"), Map.entry('घ', "gh"),
            Map.entry('च', "ch"), Map.entry('छ', "ch"), Map.entry('ज', "j"), Map.entry('झ', "jh"),
            Map.entry('ट', "t"), Map.entry('ठ', "th"), Map.entry('ड', "d"), Map.entry('ढ', "dh"),
            Map.entry('ण', "n"), Map.entry('त', "t"), Map.entry('थ', "th"), Map.entry('द', "d"),
            Map.entry('ध', "dh"), Map.entry('न', "n"), Map.entry('प', "p"), Map.entry('फ', "ph"),
            Map.entry('ब', "b"), Map.entry('भ', "bh"), Map.entry('म', "m"), Map.entry('य', "y"),
            Map.entry('र', "r"), Map.entry('ल', "l"), Map.entry('ळ', "l"), Map.entry('व', "v"),
            Map.entry('श', "sh"), Map.entry('ष', "sh"), Map.entry('स', "s"), Map.entry('ह', "h")
    );

    public static String normalize(String raw) {
        if (raw == null) return "";
        StringBuilder sb = new StringBuilder();
        for (char c : raw.toCharArray()) {
            String mapped = DEV_MAP.get(c);
            if (mapped != null) sb.append(mapped);
            else if (Character.isLetterOrDigit(c) || c == ' ') sb.append(c);
        }
        return sb.toString().toLowerCase(Locale.ROOT).trim().replaceAll("\\s+", " ");
    }

    public static String phoneticKey(String raw) {
        String n = normalize(raw)
                .replaceAll("ph", "f")
                .replaceAll("bh", "b")
                .replaceAll("dh", "d")
                .replaceAll("th", "t")
                .replaceAll("kh", "k")
                .replaceAll("gh", "g")
                .replaceAll("sh", "s")
                .replaceAll("w", "v")
                .replaceAll("[aeiou]", "")
                .replaceAll("(.)\\1+", "$1")
                .replace(" ", "");
        return n.length() > 16 ? n.substring(0, 16) : n;
    }

    public static int levenshtein(String a, String b) {
        int[][] dp = new int[a.length() + 1][b.length() + 1];
        for (int i = 0; i <= a.length(); i++) dp[i][0] = i;
        for (int j = 0; j <= b.length(); j++) dp[0][j] = j;
        for (int i = 1; i <= a.length(); i++) {
            for (int j = 1; j <= b.length(); j++) {
                int cost = a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1;
                dp[i][j] = Math.min(Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1), dp[i - 1][j - 1] + cost);
            }
        }
        return dp[a.length()][b.length()];
    }

    public static double similarity(String rawA, String rawB) {
        String a = normalize(rawA);
        String b = normalize(rawB);
        if (a.isEmpty() || b.isEmpty()) return 0.0;
        int maxLen = Math.max(a.length(), b.length());
        return 1.0 - ((double) levenshtein(a, b) / maxLen);
    }
}
