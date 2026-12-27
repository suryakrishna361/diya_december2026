package com.diya.backend.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

/**
 * Downloads the latest Tally Bridge .exe from GitHub Releases.
 * This allows the backend to always serve the newest version without manual uploads.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class TallyBridgeDownloadService {

    private final ObjectMapper objectMapper;

    @Value("${bridge.github.repo:}")
    private String githubRepo;  // Format: "owner/repo" e.g., "yourusername/diya_december2026"

    @Value("${bridge.github.enabled:false}")
    private boolean githubEnabled;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    /**
     * Downloads the latest bridge .exe from GitHub Releases.
     * Cached for 1 hour to avoid hammering GitHub API.
     *
     * @return byte array of the .exe file, or null if download fails
     */
    @Cacheable(value = "bridgeExe", unless = "#result == null")
    public byte[] downloadLatestBridgeExe() {
        if (!githubEnabled || githubRepo == null || githubRepo.isBlank()) {
            log.debug("GitHub bridge download not enabled");
            return null;
        }

        try {
            log.info("Fetching latest Tally Bridge release from GitHub...");

            // Step 1: Get latest release metadata
            String apiUrl = String.format("https://api.github.com/repos/%s/releases", githubRepo);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(apiUrl))
                    .header("Accept", "application/vnd.github+json")
                    .header("X-GitHub-Api-Version", "2022-11-28")
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() != 200) {
                log.error("GitHub API returned {}: {}", response.statusCode(), response.body());
                return null;
            }

            // Step 2: Parse JSON to find latest release with "bridge-v" tag
            JsonNode releases = objectMapper.readTree(response.body());
            String downloadUrl = null;

            for (JsonNode release : releases) {
                String tagName = release.get("tag_name").asText();
                if (tagName.startsWith("bridge-v")) {
                    // Found a bridge release, get the .exe download URL
                    JsonNode assets = release.get("assets");
                    for (JsonNode asset : assets) {
                        String name = asset.get("name").asText();
                        if (name.equals("DIYATallyBridge.exe")) {
                            downloadUrl = asset.get("browser_download_url").asText();
                            log.info("Found latest bridge: {} - {}", tagName, name);
                            break;
                        }
                    }
                    if (downloadUrl != null) break;
                }
            }

            if (downloadUrl == null) {
                log.warn("No Tally Bridge releases found on GitHub");
                return null;
            }

            // Step 3: Download the .exe file
            log.info("Downloading bridge from: {}", downloadUrl);
            HttpRequest downloadRequest = HttpRequest.newBuilder()
                    .uri(URI.create(downloadUrl))
                    .timeout(Duration.ofSeconds(30))
                    .GET()
                    .build();

            HttpResponse<byte[]> exeResponse = httpClient.send(downloadRequest, HttpResponse.BodyHandlers.ofByteArray());

            if (exeResponse.statusCode() == 200) {
                byte[] exeBytes = exeResponse.body();
                log.info("Successfully downloaded bridge .exe ({} bytes)", exeBytes.length);
                return exeBytes;
            } else {
                log.error("Failed to download .exe: HTTP {}", exeResponse.statusCode());
                return null;
            }

        } catch (IOException | InterruptedException e) {
            log.error("Error downloading bridge from GitHub: {}", e.getMessage());
            return null;
        }
    }

    /**
     * Gets the version string of the latest bridge from GitHub.
     * Used for version checks.
     */
    public String getLatestVersion() {
        if (!githubEnabled || githubRepo == null || githubRepo.isBlank()) {
            return null;
        }

        try {
            String apiUrl = String.format("https://api.github.com/repos/%s/releases", githubRepo);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(apiUrl))
                    .header("Accept", "application/vnd.github+json")
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() == 200) {
                JsonNode releases = objectMapper.readTree(response.body());
                for (JsonNode release : releases) {
                    String tagName = release.get("tag_name").asText();
                    if (tagName.startsWith("bridge-v")) {
                        // Extract version from tag like "bridge-v1.0.0-123"
                        return tagName.replace("bridge-v", "").split("-")[0];
                    }
                }
            }
        } catch (Exception e) {
            log.debug("Could not fetch latest version: {}", e.getMessage());
        }

        return null;
    }
}
