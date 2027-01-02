
package com.diya.backend.whatsapp;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;

@Configuration
public class WhatsAppConfig {

    @Value("${whatsapp.api.base-url:https://graph.facebook.com}")
    private String baseUrl;

    @Bean
    public RestClient whatsappRestClient() {
        return RestClient.builder()
                .baseUrl(baseUrl)
                .build();
    }
}
