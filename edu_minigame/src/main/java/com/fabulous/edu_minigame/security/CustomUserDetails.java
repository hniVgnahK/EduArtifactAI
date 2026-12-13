package com.fabulous.edu_minigame.security;

import com.fabulous.edu_minigame.entity.User;
import lombok.AllArgsConstructor;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.Collections;
import java.util.UUID;

@AllArgsConstructor
public class CustomUserDetails implements UserDetails {
    public long getSessionVersion() { return user.getSessionVersion(); }
    public String getDisplayName() { return user.getUsername(); }
    public String getRole() { return user.getRole().name(); }
    // Chứa thực thể User từ database của chúng ta
    private final User user;

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        // Cấp quyền dựa trên cột Role trong database (ví dụ: chuyển thành "ROLE_EDUCATOR")
        return Collections.singleton(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()));
    }

    @Override
    public String getPassword() {
        return user.getPassword();
    }

    @Override
    public String getUsername() {
        return user.getEmail();
    }

    /**
     * Lấy UUID của user từ entity
     */
    public UUID getUserId() {
        return user.getId();
    }

    // Các thiết lập dưới đây mặc định trả về true (tài khoản không bị khóa, không hết hạn)
    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return user.isEnabled();
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return user.isEnabled();
    }
}
