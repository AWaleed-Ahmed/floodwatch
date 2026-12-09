/*
 * File:    TextValidation.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Rejects punctuation spam, repeated-character gibberish, and random keyboard mashing in user text fields.
 */


package com.floodwatch.service;

import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;


/**
 * Shared text-quality checks applied across help requests, incidents, volunteers, supplies, teams, and admin forms.
 * Accepts clear English, Roman Urdu, and Urdu/Arabic text while rejecting dots-only spam or keyboard mashing.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public final class TextValidation {


    private static final String[] KEYBOARD_ROWS = {"qwertyuiop", "asdfghjkl", "zxcvbnm"};
    private static final Pattern REPEATED_CHAR = Pattern.compile("(.)\\1{3,}");
    private static final Pattern LETTER = Pattern.compile("\\p{L}");
    private static final Pattern LATIN_WORD = Pattern.compile("[a-zA-Z]{5,}");
    private static final Pattern FIVE_CONSONANTS = Pattern.compile("[bcdfghjklmnpqrstvwxz]{5,}", Pattern.CASE_INSENSITIVE);
    private static final Pattern RARE_CLUSTER = Pattern.compile("[bcdfghjkmnpqvwxz][fvwxz][bcdfghjklmnpqrstvwxz]", Pattern.CASE_INSENSITIVE);
    private static final Pattern LATIN_VOWEL = Pattern.compile("[aeiouy]", Pattern.CASE_INSENSITIVE);

    /**
     * Utility class; do not instantiate.
     */


    private TextValidation() {
    }

    /**
     * Checks whether the given text is meaningful rather than punctuation spam or random keyboard mashing.
     *
     * @param raw        text to check
     * @param allowEmpty true when blank input is permitted
     * @return true when the text passes quality checks
     */


    public static boolean isMeaningful
    (
        String raw,
        boolean allowEmpty
    ) {
        String value = raw == null ? "" : raw.trim();
        if (value.isEmpty())
        {
            return allowEmpty;
        }
        if (REPEATED_CHAR.matcher(value).find())
        {
            return false;
        }
        int letterCount = 0;
        Matcher letterMatcher = LETTER.matcher(value);
        while (letterMatcher.find())
        {
            letterCount++;
            if (letterCount >= 2)
            {
                break;
            }
        }
        if (letterCount < 2)
        {
            return false;
        }
        String lower = value.toLowerCase(Locale.ROOT);
        if (hasKeyboardMash(lower))
        {
            return false;
        }
        Matcher wordMatcher = LATIN_WORD.matcher(value);
        while (wordMatcher.find())
        {
            String word = wordMatcher.group();
            if (FIVE_CONSONANTS.matcher(word).find() || RARE_CLUSTER.matcher(word).find())
            {
                return false;
            }
            if (word.length() >= 6 && !LATIN_VOWEL.matcher(word).find())
            {
                return false;
            }
        }
        return true;
    }

    /**
     * Throws BadRequestException when the given text fails meaningfulness checks.
     *
     * @param raw        text to validate
     * @param fieldLabel human-readable field name for the error message
     * @param allowEmpty true when blank input is permitted
     * @throws BadRequestException when the text is punctuation spam or gibberish
     */


    public static void requireMeaningful
    (
        String raw, String fieldLabel,
        boolean allowEmpty
    ) {
        if (!isMeaningful(raw, allowEmpty))
        {
            throw new BadRequestException("Please enter clear, meaningful text for " + fieldLabel + ".");
        }
    }

    /**
     * Detects 5-character sequential runs along standard QWERTY keyboard rows.
     *
     * @param lower lowercase input text
     * @return true when a keyboard-mash sequence is present
     */


    private static boolean hasKeyboardMash
    (
        String lower
    ) {
        for (String row : KEYBOARD_ROWS)
        {
            for (int i = 0; i <= row.length() - 5; i++)
            {
                String seq = row.substring(i, i + 5);
                String rev = new StringBuilder(seq).reverse().toString();
                if (lower.contains(seq) || lower.contains(rev))
                {
                    return true;
                }
            }
        }
        return false;
    }
}