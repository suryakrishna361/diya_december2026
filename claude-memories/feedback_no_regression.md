---
name: feedback-no-regression
description: "Never break existing working functionality — user's hard rule for all DIYA changes"
metadata:
  node_type: memory
  type: feedback
  originSessionId: e2c292ad-3f97-407d-af2b-accdcdb5aaac
  modified: 2026-12-12T06:39:20.480Z
---

Never break existing working functionality. Every change must preserve what already works.

**Why:** User has spent a year building DIYA. Existing features are confirmed working and must not regress.

**How to apply:** Before touching any file, understand what it currently does. Only change what the task requires. Never refactor, restructure, or "clean up" surrounding code unless explicitly asked. Test-path: if a feature worked before the change, it must still work after.
