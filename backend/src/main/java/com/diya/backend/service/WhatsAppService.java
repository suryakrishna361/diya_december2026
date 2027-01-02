
package com.diya.backend.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@Slf4j
public class WhatsAppService {

    private final RestClient restClient;

    @Value("${whatsapp.api.version}")
    private String apiVersion;

    @Value("${whatsapp.phone-number-id}")
    private String phoneNumberId;

    @Value("${whatsapp.access-token}")
    private String accessToken;

    public WhatsAppService(RestClient whatsappRestClient) {
        this.restClient = whatsappRestClient;
    }

    /**
     * Sends a WhatsApp template message. Templates bypass the 24-hour window
     * and are the correct way to send business-initiated notifications.
     *
     * @param recipient  phone in international format without +, e.g. 917053923456
     * @param template   approved template name from Meta Business Manager
     * @param language   language code, e.g. "en" or "en_US"
     * @param variables  ordered list of {{1}}, {{2}}... body parameter values
     */
    public String sendTemplateMessage(String recipient, String template, String language, List<String> variables) {
        List<Map<String, Object>> parameters = new ArrayList<>();
        if (variables != null) {
            for (String v : variables) {
                parameters.add(Map.of("type", "text", "text", v));
            }
        }

        Map<String, Object> templateObj = new HashMap<>();
        templateObj.put("name", template);
        templateObj.put("language", Map.of("code", language));
        if (!parameters.isEmpty()) {
            templateObj.put("components", List.of(Map.of("type", "body", "parameters", parameters)));
        }

        Map<String, Object> requestBody = Map.of(
                "messaging_product", "whatsapp",
                "to", recipient,
                "type", "template",
                "template", templateObj
        );

        log.info("[WhatsApp] Sending template '{}' to {}", template, recipient);

        try {
            String response = restClient.post()
                    .uri("/" + apiVersion + "/" + phoneNumberId + "/messages")
                    .header("Authorization", "Bearer " + accessToken)
                    .body(requestBody)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {
                        String body = new String(res.getBody().readAllBytes());
                        log.error("[WhatsApp] Template error {} — body: {}", res.getStatusCode(), body);
                        throw new RuntimeException("WhatsApp template error " + res.getStatusCode() + ": " + body);
                    })
                    .body(String.class);
            log.info("[WhatsApp] Template sent → {}", response);
            return response;
        } catch (RuntimeException e) {
            throw e;
        }
    }

    /**
     * Sends a free-form text message via WhatsApp Cloud API.
     * NOTE: Free-form text only works within a 24-hour customer service window
     * (i.e., after the recipient has messaged the business number first).
     * For outbound business-initiated messages (OTP, order alerts, reminders),
     * use Meta-approved message templates instead.
     *
     * @throws RuntimeException with the full Meta API error body if the call fails
     */
    public String sendTextMessage(String recipient, String message) {
        Map<String, Object> requestBody = Map.of(
                "messaging_product", "whatsapp",
                "recipient_type", "individual",
                "to", recipient,
                "type", "text",
                "text", Map.of(
                        "preview_url", false,
                        "body", message
                )
        );

        log.info("[WhatsApp] Sending to {} via phone-number-id={}", recipient, phoneNumberId);

        try {
            String response = restClient.post()
                    .uri("/" + apiVersion + "/" + phoneNumberId + "/messages")
                    .header("Authorization", "Bearer " + accessToken)
                    .body(requestBody)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {
                        String body = new String(res.getBody().readAllBytes());
                        log.error("[WhatsApp] Meta API error {} — body: {}", res.getStatusCode(), body);
                        throw new RuntimeException("WhatsApp API error " + res.getStatusCode() + ": " + body);
                    })
                    .body(String.class);
            log.info("[WhatsApp] Success → {}", response);
            return response;
        } catch (RuntimeException e) {
            throw e; // already logged above
        }
    }
}
