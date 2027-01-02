package com.diya.backend.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.Map;

/**
 * Verifies a Supabase access token by calling Supabase's own /auth/v1/user API.
 *
 * We use the API-based approach (not local JWT validation) because Supabase uses
 * ECC P-256 asymmetric signing, which requires managing JWKS rotation.
 * Calling the API is simpler, always up-to-date, and handles key rotation automatically.
 */
@Service
@Slf4j
public class SupabaseService {

    private final RestClient restClient;

    @Value("${supabase.url}")
    private String supabaseUrl;

    @Value("${supabase.anon-key}")
    private String supabaseAnonKey;

    public SupabaseService() {
        this.restClient = RestClient.builder().build();
    }

    /**
     * Verifies the Supabase access token and returns the user's email if valid and email-confirmed.
     *
     * @param accessToken the Supabase access_token from the Flutter client
     * @return the verified email string
     * @throws RuntimeException if token is invalid, expired, or email is not confirmed
     */
    public String verifyTokenAndGetEmail(String accessToken) {
        if (accessToken == null || accessToken.isBlank()) {
            throw new RuntimeException("Email verification required. Please verify your email before registering.");
        }

        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> user = restClient.get()
                    .uri(supabaseUrl + "/auth/v1/user")
                    .header("Authorization", "Bearer " + accessToken)
                    .header("apikey", supabaseAnonKey)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {
                        log.error("[Supabase] Token verification failed: HTTP {}", res.getStatusCode());
                        throw new RuntimeException("Email verification failed. Please verify your email and try again.");
                    })
                    .body(Map.class);

            if (user == null) {
                throw new RuntimeException("Email verification failed. Please complete email verification first.");
            }

            // Check email_confirmed_at — null means OTP was not verified
            Object confirmedAt = user.get("email_confirmed_at");
            if (confirmedAt == null) {
                throw new RuntimeException("Email not verified. Please enter the OTP sent to your email.");
            }

            String email = (String) user.get("email");
            if (email == null || email.isBlank()) {
                throw new RuntimeException("Could not retrieve verified email. Please try again.");
            }

            log.info("[Supabase] Email verified: {}", email);
            return email.toLowerCase().trim();

        } catch (RuntimeException e) {
            throw e;
        } catch (Exception e) {
            log.error("[Supabase] Unexpected error during token verification: {}", e.getMessage());
            throw new RuntimeException("Email verification service error. Please try again.");
        }
    }
}
