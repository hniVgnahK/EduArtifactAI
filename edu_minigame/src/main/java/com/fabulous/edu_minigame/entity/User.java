package com.fabulous.edu_minigame.entity;

import com.fabulous.edu_minigame.entity.Enum.Role;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;

import java.util.List;

@Entity
@Table(name = "users")
@Data
@EqualsAndHashCode(callSuper = true)
@NoArgsConstructor
@AllArgsConstructor
public class User extends BaseEntity {
    @Column(nullable = false)
    private boolean enabled = true;
    @Column(nullable = false, unique = true)
    private String username;

    @Column(nullable = false, unique = true)
    private String email;

    @JsonIgnore
    @Column(nullable = false)
    private String password;

    @Column(unique = true, length = 255)
    private String googleSubject;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private boolean hasLocalPassword = true;

    @Column(nullable = false, columnDefinition = "bigint default 0")
    private long sessionVersion;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    // Thiết lập mối quan hệ: Một User (Giảng viên) có thể có nhiều Lecture (Bài giảng)
    @OneToMany(mappedBy = "user", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<Lecture> lectures;
}
