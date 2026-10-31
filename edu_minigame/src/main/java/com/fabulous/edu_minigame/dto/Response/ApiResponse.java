package com.fabulous.edu_minigame.dto.Response;

import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Wrapper chuan cho toan bo REST API cua he thong (xem system.mdc muc 5).
 * Dam bao moi response deu co cac truong: status, message, data, timestamp.
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
public class ApiResponse<T> {
    private boolean success;

    private String message;

    private T data;

    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private LocalDateTime timestamp = LocalDateTime.now();

    /**
     * Factory method giup tao response thanh cong mot cach gon gang.
     */
    public static <T> ApiResponse<T> success(String message, T data) {
        return new ApiResponse<>(true, message, data, LocalDateTime.now(java.time.Clock.systemUTC()));
    }

    /**
     * Factory method giup tao response loi voi message tuy y.
     */
    public static <T> ApiResponse<T> error(int status, String message) {
        return new ApiResponse<>(false, message, null, LocalDateTime.now(java.time.Clock.systemUTC()));
    }
}
