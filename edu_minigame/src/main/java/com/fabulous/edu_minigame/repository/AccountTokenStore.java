package com.fabulous.edu_minigame.repository;

import com.fabulous.edu_minigame.security.AccountTokens;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Repository;

@Repository
public class AccountTokenStore {
    public record Recipient(UUID userId, String email) {}

    private final JdbcTemplate jdbc;
    private final Clock clock;

    public AccountTokenStore(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    public String issue(String kind, UUID userId, String recipient, Duration lifetime) {
        String token = AccountTokens.random();
        jdbc.update("INSERT INTO account_tokens (digest, kind, user_id, recipient, expires_at) VALUES (?, ?, ?, ?, ?)",
                AccountTokens.digest(token), kind, userId, recipient, timestamp(clock.instant().plus(lifetime)));
        return token;
    }

    public Optional<Recipient> recipient(String kind, String token) {
        return jdbc.query("""
                        SELECT user_id, recipient FROM account_tokens
                        WHERE digest = ? AND kind = ? AND expires_at > ?
                        """, (rs, row) -> new Recipient(rs.getObject("user_id", UUID.class), rs.getString("recipient")),
                AccountTokens.digest(token), kind, timestamp(clock.instant())).stream().findFirst();
    }

    public boolean consume(String kind, String token, UUID userId) {
        return jdbc.update("""
                DELETE FROM account_tokens WHERE digest = ? AND kind = ? AND user_id IS NOT DISTINCT FROM CAST(? AS uuid)
                AND expires_at > ?
                """, AccountTokens.digest(token), kind, userId, timestamp(clock.instant())) == 1;
    }

    public void revoke(String kind, UUID userId) {
        jdbc.update("DELETE FROM account_tokens WHERE kind = ? AND user_id = ?", kind, userId);
    }

    public boolean allow(String scope, String key, Duration window, int limit) {
        Instant now = clock.instant();
        String bucket = AccountTokens.digest(scope + ":" + key);
        Integer attempts = jdbc.queryForObject("""
                INSERT INTO account_rate_buckets (bucket, window_end, attempts) VALUES (?, ?, 1)
                ON CONFLICT (bucket) DO UPDATE SET
                  attempts = CASE WHEN account_rate_buckets.window_end <= ? THEN 1
                                  ELSE LEAST(account_rate_buckets.attempts + 1, ?) END,
                  window_end = CASE WHEN account_rate_buckets.window_end <= ? THEN EXCLUDED.window_end
                                    ELSE account_rate_buckets.window_end END
                RETURNING attempts
                """, Integer.class, bucket, timestamp(now.plus(window)), timestamp(now), limit + 1, timestamp(now));
        return attempts != null && attempts <= limit;
    }

    @Scheduled(fixedDelay = 3600000)
    public void removeExpired() {
        Timestamp now = timestamp(clock.instant());
        jdbc.update("DELETE FROM account_tokens WHERE expires_at <= ?", now);
        jdbc.update("DELETE FROM account_rate_buckets WHERE window_end <= ?", now);
    }

    private Timestamp timestamp(Instant instant) { return Timestamp.from(instant); }
}
