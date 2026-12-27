---
name: project-roadmap
description: "DIYA full product roadmap created Sep 2026 — phases 0-6 from security fixes to Tally integration, with edge cases"
metadata: 
  node_type: memory
  type: project
  originSessionId: de178f82-1820-47e8-a95a-b7bad03e91f7
  modified: 2026-09-30T08:51:51.112Z
---

## Key fact
A comprehensive engineering roadmap was created at `DIYA_ROADMAP.md` in the project root on 2026-09-30.

**Why:** User wanted a complete blueprint to follow from current state → production-grade → Tally integration.

**How to apply:** This is the source of truth for what to build next. Always start from the roadmap phase when the user asks "what should we work on?" Before starting any feature, check whether it's in the roadmap and which phase it belongs to.

## Roadmap phases summary

| Phase | Focus | Priority |
|---|---|---|
| 0 | Security (RBAC, JWT secret, real OTP, token refresh) | BLOCKER |
| 1 | Bug fixes (stock race, ledger reversal, invoice uniqueness, overdue logic) | High |
| 2 | Complete half-built features (images, forgot password, retailer edit, onboarding) | High |
| 3 | Production hardening (indexes, pagination, N+1, logging, rate limiting) | High |
| 4 | Missing features (notifications, FCM, low stock, order timeline, exports, bulk import) | Medium |
| 5 | Testing (unit, integration, load tests) | Ongoing |
| 6 | Tally integration (XML export → Bridge agent → full sync) | Later |

## Critical security findings (Phase 0)
- `SecurityConfig.java` line 47: `.requestMatchers("/**").permitAll()` — entire API is public
- `JwtUtil.java` line 15: JWT secret hardcoded as string in source code
- OTP returned in API response body — not safe for real users
- No token refresh, no revocation

## Tally integration approach
Tally runs local HTTP server on port 9000. Cloud cannot reach local machine.
Solution: "Tally Bridge" Python exe on distributor's Windows PC that polls Diya API and pushes XML to local Tally.
Phase 6a: configurable Tally URL in settings → Phase 6b: manual XML export download → Phase 6c: Party master sync → Phase 6d: Stock item sync → Phase 6e: Bridge agent.

## Self-review items added (Appendix C)
- GSTR-1 export for GST filing (big compliance win)
- QR code for retailer onboarding
- Order auto-expiry (48hr default)
- WhatsApp Business API notifications
- Price lists per retailer
- Return/refund flow
- API versioning (`/api/v1/`)
- Database backup strategy
