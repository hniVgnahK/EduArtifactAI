package com.fabulous.edu_minigame.exception;

/**
 * Raised when a Crossword draft cannot be validated or rebuilt completely.
 */
public class CrosswordValidationException extends RuntimeException {
    public CrosswordValidationException(String message) {
        super(message);
    }

    public CrosswordValidationException(String message, Throwable cause) {
        super(message, cause);
    }
}
