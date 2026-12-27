package com.diya.backend.service;

import com.diya.backend.dto.tally.TallyPartyDTO;
import com.diya.backend.dto.tally.TallyPingResponse;
import com.diya.backend.dto.tally.TallyStockItemDTO;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;

import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;
import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
@Slf4j
public class TallyGatewayService {

    private static final String DEFAULT_TALLY_URL = "http://localhost:9000";
    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(2);
    private static final Duration READ_TIMEOUT = Duration.ofSeconds(30);

    private static final String FETCH_STOCK_ITEMS_XML = """
        <ENVELOPE>
          <HEADER>
            <VERSION>1</VERSION>
            <TALLYREQUEST>EXPORT</TALLYREQUEST>
            <TYPE>COLLECTION</TYPE>
            <ID>DIYA_StockItems</ID>
          </HEADER>
          <BODY>
            <DESC>
              <STATICVARIABLES>
                <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
              </STATICVARIABLES>
              <TDL>
                <TDLMESSAGE>
                  <COLLECTION NAME="DIYA_StockItems">
                    <TYPE>Stock Item</TYPE>
                    <FETCH>Name, Parent, BaseUnits, ClosingBalance, ClosingRate, GSTDetails, HSNDetails</FETCH>
                  </COLLECTION>
                </TDLMESSAGE>
              </TDL>
            </DESC>
          </BODY>
        </ENVELOPE>
        """;

    private static final String LIST_COMPANIES_XML = """
        <ENVELOPE>
          <HEADER>
            <VERSION>1</VERSION>
            <TALLYREQUEST>EXPORT</TALLYREQUEST>
            <TYPE>COLLECTION</TYPE>
            <ID>List of Companies</ID>
          </HEADER>
          <BODY>
            <DESC>
              <STATICVARIABLES>
                <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
              </STATICVARIABLES>
            </DESC>
          </BODY>
        </ENVELOPE>
        """;

    private final RestTemplate tallyRestTemplate;

    public TallyGatewayService(RestTemplateBuilder restTemplateBuilder) {
        this.tallyRestTemplate = restTemplateBuilder
                .connectTimeout(CONNECT_TIMEOUT)
                .readTimeout(READ_TIMEOUT)
                .build();
    }

    /**
     * Verifies Tally is running and returns the first open company name.
     * No credentials, no invoice export. Connectivity check only.
     */
    public TallyPingResponse ping(String tallyUrl) {
        String url = effectiveUrl(tallyUrl);
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.parseMediaType("text/xml"));

            HttpEntity<String> entity = new HttpEntity<>(LIST_COMPANIES_XML, headers);
            ResponseEntity<String> response = tallyRestTemplate.exchange(
                    url,
                    HttpMethod.POST,
                    entity,
                    String.class
            );

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                Optional<String> companyName = parseFirstCompanyName(response.getBody());
                return TallyPingResponse.builder()
                        .connected(true)
                        .companyName(companyName.orElse(null))
                        .build();
            }

            return TallyPingResponse.builder().connected(false).build();
        } catch (ResourceAccessException e) {
            log.debug("Tally not reachable: {}", e.getMessage());
            return TallyPingResponse.builder().connected(false).build();
        } catch (RestClientException e) {
            log.debug("Tally request failed: {}", e.getMessage());
            return TallyPingResponse.builder().connected(false).build();
        } catch (Exception e) {
            log.debug("Tally ping error: {}", e.getMessage());
            return TallyPingResponse.builder().connected(false).build();
        }
    }

    /**
     * Post raw XML to Tally (e.g. IMPORT for ledger creation, voucher).
     * Uses same URL and timeout as ping. Throws on failure.
     */
    public void postXml(String tallyUrl, String xml) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("text/xml"));
        HttpEntity<String> entity = new HttpEntity<>(xml, headers);
        log.info("""
                ===== TALLY GATEWAY REQUEST START =====
                {}
                ===== TALLY GATEWAY REQUEST END =====
                """, xml);
        tallyRestTemplate.exchange(effectiveUrl(tallyUrl), HttpMethod.POST, entity, String.class);
    }

    /**
     * Post raw XML to Tally and return response body (e.g. to check CREATED status).
     */
    public String postXmlAndGetResponse(String tallyUrl, String xml) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("text/xml"));
        HttpEntity<String> entity = new HttpEntity<>(xml, headers);
        log.info("""
                ===== TALLY GATEWAY REQUEST START =====
                {}
                ===== TALLY GATEWAY REQUEST END =====
                """, xml);
        ResponseEntity<String> response = tallyRestTemplate.exchange(
                effectiveUrl(tallyUrl), HttpMethod.POST, entity, String.class);
        String responseBody = response.getBody() != null ? response.getBody() : "";
        log.info("""
                ===== TALLY GATEWAY RESPONSE START =====
                HTTP Status = {}
                {}
                ===== TALLY GATEWAY RESPONSE END =====
                """, response.getStatusCode(), responseBody);
        return responseBody;
    }

    /** Returns the raw XML response from Tally for the stock items request — for debugging. */
    public String fetchRawStockXml(String tallyUrl) {
        try {
            return postXmlAndGetResponse(tallyUrl, FETCH_STOCK_ITEMS_XML);
        } catch (Exception e) {
            return "ERROR: " + e.getMessage();
        }
    }

    public List<TallyStockItemDTO> fetchStockItems(String tallyUrl) {
        try {
            String response = postXmlAndGetResponse(tallyUrl, FETCH_STOCK_ITEMS_XML);
            return parseStockItems(response);
        } catch (Exception e) {
            log.warn("Failed to fetch Tally stock items: {}", e.getMessage());
            return new ArrayList<>();
        }
    }

    public List<TallyPartyDTO> fetchParties(String tallyUrl, String sundryDebtorsGroup) {
        String group = (sundryDebtorsGroup != null && !sundryDebtorsGroup.isBlank())
                ? sundryDebtorsGroup : "Sundry Debtors";
        String xml = buildFetchPartiesXml(group);
        try {
            String response = postXmlAndGetResponse(tallyUrl, xml);
            return parseParties(response);
        } catch (Exception e) {
            log.warn("Failed to fetch Tally parties: {}", e.getMessage());
            return new ArrayList<>();
        }
    }

    private String effectiveUrl(String tallyUrl) {
        return (tallyUrl != null && !tallyUrl.isBlank()) ? tallyUrl : DEFAULT_TALLY_URL;
    }

    private String buildFetchPartiesXml(String group) {
        return """
            <ENVELOPE>
              <HEADER>
                <VERSION>1</VERSION>
                <TALLYREQUEST>EXPORT</TALLYREQUEST>
                <TYPE>COLLECTION</TYPE>
                <ID>DIYA_Parties</ID>
              </HEADER>
              <BODY>
                <DESC>
                  <STATICVARIABLES>
                    <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
                  </STATICVARIABLES>
                  <TDL>
                    <TDLMESSAGE>
                      <COLLECTION ISMODIFY="No" ISFIXED="No" ISINITIALIZE="No" ISOPTION="No" ISINTERNAL="No" NAME="DIYA_Parties">
                        <TYPE>LEDGER</TYPE>
                        <CHILDOF>%s</CHILDOF>
                        <FETCHLIST>
                          <FETCH>NAME</FETCH>
                          <FETCH>MAILINGNAME</FETCH>
                          <FETCH>ADDRESS</FETCH>
                          <FETCH>PHONENUMBER</FETCH>
                          <FETCH>PARTYGSTIN</FETCH>
                          <FETCH>CLOSINGBALANCE</FETCH>
                        </FETCHLIST>
                      </COLLECTION>
                    </TDLMESSAGE>
                  </TDL>
                </DESC>
              </BODY>
            </ENVELOPE>
            """.formatted(escapeXml(group));
    }

    /**
     * Parse Tally ping response XML and return TallyPingResponse.
     * Used by bridge-based ping (TALLY_PING job type).
     */
    public TallyPingResponse parsePingResponse(String xml) {
        try {
            Optional<String> companyName = parseFirstCompanyName(xml);
            return TallyPingResponse.builder()
                    .connected(true)
                    .companyName(companyName.orElse(null))
                    .build();
        } catch (Exception e) {
            log.warn("Failed to parse Tally ping response: {}", e.getMessage());
            return TallyPingResponse.builder().connected(false).build();
        }
    }

    public List<TallyStockItemDTO> parseStockItems(String xml) {
        List<TallyStockItemDTO> items = new ArrayList<>();
        try {
            Document doc = parseXml(xml);
            if (doc == null) return items;
            NodeList nodes = doc.getElementsByTagName("STOCKITEM");
            for (int i = 0; i < nodes.getLength(); i++) {
                Element el = (Element) nodes.item(i);
                String name = firstText(el, "NAME");
                if (name == null || name.isBlank()) {
                    name = el.getAttribute("NAME");
                }
                if (name == null || name.isBlank()) continue;
                // HSN: GSTDETAILS.LIST.HSNCODE is always empty; real value is in HSNDETAILS.LIST.HSNCODE
                String hsnCode = firstTextInChild(el, "HSNDETAILS.LIST", "HSNCODE");

                // GST rate: find RATEDETAILS.LIST where GSTRATEDUTYHEAD = IGST
                BigDecimal gstRate = extractIgstRate(el);

                BigDecimal closingRate = parseBigDecimal(firstText(el, "CLOSINGRATE"));

                TallyStockItemDTO dto = TallyStockItemDTO.builder()
                        .name(name.trim())
                        .parent(firstText(el, "PARENT"))
                        .baseUnit(firstText(el, "BASEUNITS"))
                        .hsnCode(hsnCode)
                        .gstRate(gstRate)
                        .rate(closingRate)
                        .closingBalance(firstText(el, "CLOSINGBALANCE"))
                        .build();
                items.add(dto);
            }
        } catch (Exception e) {
            log.warn("Failed to parse Tally stock items XML: {}", e.getMessage());
        }
        return items;
    }

    private List<TallyPartyDTO> parseParties(String xml) {
        List<TallyPartyDTO> parties = new ArrayList<>();
        try {
            Document doc = parseXml(xml);
            if (doc == null) return parties;
            NodeList nodes = doc.getElementsByTagName("LEDGER");
            for (int i = 0; i < nodes.getLength(); i++) {
                Element el = (Element) nodes.item(i);
                String name = firstText(el, "NAME");
                if (name == null || name.isBlank()) {
                    name = el.getAttribute("NAME");
                }
                if (name == null || name.isBlank()) continue;
                parties.add(TallyPartyDTO.builder()
                        .name(name.trim())
                        .mailingName(firstText(el, "MAILINGNAME"))
                        .address(firstText(el, "ADDRESS"))
                        .phone(firstText(el, "PHONENUMBER"))
                        .gstin(firstText(el, "PARTYGSTIN"))
                        .closingBalance(firstText(el, "CLOSINGBALANCE"))
                        .build());
            }
        } catch (Exception e) {
            log.warn("Failed to parse Tally parties XML: {}", e.getMessage());
        }
        return parties;
    }

    private Document parseXml(String xml) {
        try {
            // Tally sends &#4; etc as literal text — these are XML entity refs for illegal XML 1.0
            // control characters. Strip them before the XML parser tries to decode them.
            String sanitized = xml.replaceAll("&#([0-8]|1[12]|1[4-9]|2[0-9]|3[01]);", "");
            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            factory.setNamespaceAware(false);
            DocumentBuilder builder = factory.newDocumentBuilder();
            return builder.parse(new ByteArrayInputStream(sanitized.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            log.trace("XML parse failed: {}", e.getMessage());
            return null;
        }
    }

    private String firstTextInChild(Element el, String childTag, String fieldTag) {
        NodeList children = el.getElementsByTagName(childTag);
        if (children.getLength() == 0) return null;
        return firstText((Element) children.item(0), fieldTag);
    }

    private String firstText(Element el, String tag) {
        NodeList nl = el.getElementsByTagName(tag);
        if (nl.getLength() == 0) return null;
        String text = nl.item(0).getTextContent();
        return (text != null && !text.isBlank()) ? text.trim() : null;
    }

    private BigDecimal extractIgstRate(Element stockItemEl) {
        NodeList rateDetailsList = stockItemEl.getElementsByTagName("RATEDETAILS.LIST");
        for (int i = 0; i < rateDetailsList.getLength(); i++) {
            Element rateEl = (Element) rateDetailsList.item(i);
            String dutyHead = firstText(rateEl, "GSTRATEDUTYHEAD");
            if ("IGST".equalsIgnoreCase(dutyHead)) {
                return parseBigDecimal(firstText(rateEl, "GSTRATE"));
            }
        }
        return null;
    }

    private BigDecimal parseBigDecimal(String val) {
        if (val == null || val.isBlank()) return null;
        try {
            return new BigDecimal(val.trim().replaceAll("[^0-9.]", ""));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static String escapeXml(String value) {
        if (value == null) return "";
        return value
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&apos;");
    }

    private Optional<String> parseFirstCompanyName(String xml) {
        try {
            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            factory.setNamespaceAware(false);
            DocumentBuilder builder = factory.newDocumentBuilder();
            Document doc = builder.parse(new ByteArrayInputStream(xml.getBytes(StandardCharsets.UTF_8)));
            doc.getDocumentElement().normalize();

            NodeList nameNodes = doc.getElementsByTagName("NAME");
            for (int i = 0; i < nameNodes.getLength(); i++) {
                String text = nameNodes.item(i).getTextContent();
                if (text != null) {
                    text = text.trim();
                    if (!text.isEmpty()) {
                        return Optional.of(text);
                    }
                }
            }

            NodeList companyNameNodes = doc.getElementsByTagName("COMPANYNAME");
            for (int i = 0; i < companyNameNodes.getLength(); i++) {
                String text = companyNameNodes.item(i).getTextContent();
                if (text != null) {
                    text = text.trim();
                    if (!text.isEmpty()) {
                        return Optional.of(text);
                    }
                }
            }
        } catch (Exception e) {
            log.trace("Failed to parse Tally XML: {}", e.getMessage());
        }
        return Optional.empty();
    }
}
