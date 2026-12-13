package com.fabulous.edu_minigame.dto.Response;

import java.util.Base64;

/** File downloads stay inside the same JSON contract as other REST responses. */
public record FileDownloadResponse(String fileName, String contentType, String contentBase64) {
    public static FileDownloadResponse of(String name, String type, byte[] bytes) {
        return new FileDownloadResponse(name, type, Base64.getEncoder().encodeToString(bytes));
    }
}
