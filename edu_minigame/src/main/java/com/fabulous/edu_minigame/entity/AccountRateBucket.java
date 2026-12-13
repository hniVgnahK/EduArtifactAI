package com.fabulous.edu_minigame.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "account_rate_buckets", indexes = @Index(name = "account_rate_expiry_idx", columnList = "window_end"))
public class AccountRateBucket {
    @Id @Column(length = 64)
    private String bucket;
    @Column(nullable = false)
    private Instant windowEnd;
    @Column(nullable = false)
    private int attempts;
}
