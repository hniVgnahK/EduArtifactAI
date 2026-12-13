package com.fabulous.edu_minigame.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity @Table(name="template_settings") @Data @EqualsAndHashCode(callSuper=true)
public class TemplateSetting extends BaseEntity {
    @Column(nullable=false,unique=true) private String artifactType;
    private boolean enabled=true;
    private int defaultCount=10;
    private int defaultSeconds=15;
}
