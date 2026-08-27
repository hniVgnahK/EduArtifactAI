package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.dto.Request.AuthRequest;
import com.fabulous.edu_minigame.dto.Request.RegisterRequest;
import com.fabulous.edu_minigame.dto.Response.AuthResponse;

/**
 * Interface for authentication service.
 * Implementations: AuthServiceImpl
 */
public interface AuthService {

    /**
     * Register a new account. Creates User with EDUCATOR role and returns JWT token.
     */
    AuthResponse register(RegisterRequest request);

    /**
     * Authenticate user and return JWT token.
     */
    AuthResponse login(AuthRequest request);
}
