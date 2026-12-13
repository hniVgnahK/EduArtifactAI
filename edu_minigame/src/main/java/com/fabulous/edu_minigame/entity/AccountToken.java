package com.fabulous.edu_minigame.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "account_tokens", indexes = {
        @Index(name = "account_tokens_user_kind_idx", columnList = "user_id, kind"),
        @Index(name = "account_tokens_expiry_idx", columnList = "expires_at")
})
public class AccountToken {
    @Id @Column(length = 64)
    private String digest;
    @Column(nullable = false, length = 24)
    private String kind;
    private UUID userId;
    private String recipient;
    @Column(nullable = false)
    private Instant expiresAt;
}
