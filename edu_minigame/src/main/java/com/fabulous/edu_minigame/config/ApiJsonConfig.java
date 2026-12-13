package com.fabulous.edu_minigame.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.converter.json.MappingJackson2HttpMessageConverter;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import java.util.List;

/** REST and WebSocket must serialize the same Jackson tree and date types. */
@Configuration
@RequiredArgsConstructor
public class ApiJsonConfig implements WebMvcConfigurer {
    private final ObjectMapper mapper;
    @Override public void extendMessageConverters(List<HttpMessageConverter<?>> converters) {
        converters.add(0,new MappingJackson2HttpMessageConverter(mapper));
    }
}
