package com.fabulous.edu_minigame.controller;

import com.fabulous.edu_minigame.dto.Response.ApiResponse;
import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.boot.webmvc.error.ErrorController;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Servlet errors must retain the same envelope as controller and security errors. */
@RestController
public class ApiErrorController implements ErrorController {
    @RequestMapping("/error")
    public ResponseEntity<ApiResponse<Void>> error(HttpServletRequest request) {
        Object value=request.getAttribute(RequestDispatcher.ERROR_STATUS_CODE);
        int status=value instanceof Integer number?number:500;
        return ResponseEntity.status(status).body(ApiResponse.error(status,status==404?"Không tìm thấy API":"Không thể xử lý yêu cầu"));
    }
}
