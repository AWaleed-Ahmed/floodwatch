/*
 * File:    TextValidationTest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Unit tests for TextValidation meaningful-text checks.
 */


package com.floodwatch.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;


/**
 * Verifies that TextValidation accepts valid English, Roman Urdu, and Urdu text while rejecting spam and gibberish.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


class TextValidationTest {


    /**
     * Valid English, Roman Urdu, and Urdu descriptions pass validation.
     */


    @Test
    void acceptsMeaningfulDescriptions() {
        assertThat(TextValidation.isMeaningful("Water entering ground floor near street 4", false)).isTrue();
        assertThat(TextValidation.isMeaningful("Paani ghar mein aa gaya hai, madad chahiye", false)).isTrue();
        assertThat(TextValidation.isMeaningful("پانی گھر میں داخل ہو گیا ہے", false)).isTrue();
        assertThat(TextValidation.isMeaningful("", true)).isTrue();
    }

    /**
     * Punctuation spam, repeated characters, and random keyboard mashing are rejected.
     */


    @Test
    void rejectsSpamAndGibberish() {
        assertThat(TextValidation.isMeaningful(".......", false)).isFalse();
        assertThat(TextValidation.isMeaningful("aaaaaaa", false)).isFalse();
        assertThat(TextValidation.isMeaningful("dhiehfwamk", false)).isFalse();
        assertThat(TextValidation.isMeaningful("asdfghjk", false)).isFalse();
        assertThatThrownBy(() -> TextValidation.requireMeaningful(".......", "description", false))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("meaningful");
    }
}