# mcp48 audit

Branch `mcp48-audit`, cut from `mcp47` (`d0f8f6035131983078c411add976042e3024ce20`). Six bugs were confirmed with a failing test, then fixed. One commit per bug. `src/redact/` was not edited. Rate limits were not changed. The AI clarity reviewer stays off.

`mcp49` starts at `mcp48` (`242a6558ef8d4922f886cc999c3629bebd8858f9`) and cherry-picks those six fixes plus this report. The SHAs in sections 1 through 6 are the `mcp48-audit` commits. On `mcp49` the same changes are `7d4febfbcbad3642e153770e15a6599e532e2fa4`, `02577f022638b087cfb4088d58c21bc3e9760c7d`, `b2f5d90eb1ecd924cde243c003b6cdd53f38e8d4`, `de08f02bbafdf37a6c9f384383225fb72ca9fa47`, `d3ab051f25ceb0f81957fe070a3688ddfbc976fd`, `df35d935efc9b1ec88b10d0287b3f0b8c6d860bb`, and `c3c1ac41ea8f4c3a4dfa4edaeb6da4542c4269a8`.

## Confirmed

### 1. explain_rule and the rules resource ignored a later paged citation

- Severity: medium
- Where: `mcp-service/src/tools/explain-rule.ts:78`, `mcp-service/src/server.ts:219`
- What: Both paths used the first citation. For `harassment-no-ex-parte` that is the statute section `§ 9(b)`, and for `relief-none` it is `Relief step`. `check_petition` already prefers a citation whose location names a page.
- Test: `uses the same paged citation as check_petition, not the first citation`
- Commit: `5a78f6c28cacf3f7cfa0fced0e37e87bb7492234`

### 2. Two concurrent initializes could pass the per-client session cap

- Severity: medium
- Where: `mcp-service/src/server.ts:523`
- What: `MAX_SESSIONS_PER_CLIENT` is 3. The handler read the in-flight count, then awaited an eviction, and only then incremented. Two initializes that both saw the old count each opened a session. A probe with the first `close()` held open left 4 sessions for one client. The slot is now reserved before any await, and the cap is checked again after the eviction.
- Test: `stays at three sessions when two initializes race an eviction`
- Commit: `d082a39507df0c4e3e25fbdce8ddaef80df98b81`

### 3. Incident dates were judged on the host's local day

- Severity: medium
- Where: `mcp-service/src/tools/check-petition.ts:329` (`indianaCalendarToday` at line 261)
- What: `review()` was called with no `today`. The service image runs in UTC. At `2026-07-15T03:30:00Z` it is still the evening of July 14 in Indiana, so an incident dated July 15, 2026 was not flagged `future-date`. The check now passes noon on an Indiana calendar day. The first fix used `America/Indiana/Indianapolis` for every county. Finding 7 splits that by county. The shared `startOfDayUtc` helper was left as it is, so explicit `today` values in the domain tests still mean what they meant.
- Test: `flags an incident dated tomorrow in Indiana while it is already that UTC day`
- Commit: `a8c41e7b1ad56a05487bb83ee1394be3221fdb26`

### 4. An oversized map-service body was not cancelled

- Severity: low
- Where: `mcp-service/src/tools/find-resources.ts:125`
- What: `readCapped` threw when `Content-Length` was over 2 MB and did not cancel the body. The streaming over-cap path already cancelled. The declared-length path now cancels before the throw.
- Test: `cancels a body whose Content-Length is over the cap`
- Commit: `20a329339f83f70090efc657063a2a46bbbb15c5`

### 5. The dot in St. Joseph matched any character

- Severity: low
- Where: `src/domain/engine.ts:1137`
- What: The court-county check built a regular expression from the county name and only turned spaces into `\s+`. `St. Joseph` matched `StX Joseph`, so a Marion petition whose court line said `StX Joseph Circuit Court` was told the court said St. Joseph. The name is escaped before the space replacement. `St. Joseph Circuit Court` still matches. This is the shared engine, so the web checker gets the same match.
- Test: `does not treat a dotted county name as a pattern`
- Commit: `707bff211b01fc55ee890f631a05933f388be155`

### 6. Omitted incident ids all became inc-1

- Severity: low
- Where: `mcp-service/src/tools/check-petition.ts:270`
- What: `IncidentSchema` defaults a missing `id` to `inc-1`. Two incidents with no id then produced two `invalid-date` findings with the same id, `invalid-date:inc-1`. A missing or repeated id is now given the next free `inc-N`. An id that is already unique is left alone, so the parity cases keep their finding ids.
- Test: `keeps invalid-date finding ids unique when several incidents omit an id`
- Commit: `29056f2e6bb0fb4aec3b449dcea2fd74d7c1f9be`

### 7. Twelve Indiana counties are on Central time

- Severity: medium
- Where: `mcp-service/src/tools/check-petition.ts:243` (chosen at line 329)
- What: `indianaCalendarToday` hardcoded `America/Indiana/Indianapolis`. At `2026-07-15T04:30:00Z` that is already July 15 in the Eastern zone (00:30) and still July 14 in the Central zone (23:30). An incident dated 2026-07-15 was not flagged `future-date` for Lake. The zone now comes from `petition.county`, folded with the same `countyKey` as the engine (lower case, the word "county" removed, other non-letters removed), so `LaPorte` and `La Porte` match.
- Central counties, checked against the current text of 49 CFR 71.5(b) (Boundary line between eastern and central zones, Indiana-Illinois), https://www.ecfr.gov/current/title-49/section-71.5 : Lake, Porter, LaPorte, Newton, Jasper, and Starke on the northwest side of that line, and Gibson, Posey, Vanderburgh, Warrick, Spencer, and Perry on the southwest side. Those use `America/Chicago`. The other 80 Indiana counties are east of the line and use `America/Indiana/Indianapolis`. Pulaski, Marshall, St. Joseph, Pike, Knox, and Dubois are on the eastern side of the same line and are not in the Central set. 49 CFR 71.5(h) puts a municipality that sits on the boundary in central time. This check only has the county, so it does not split one.
- A missing or unknown county uses the later of the Chicago and Indianapolis calendar days. The Central zone is an hour behind, so when the dates differ the later day is the Eastern day. At `2026-07-15T04:30:00Z` that is July 15, and an incident dated that day is not `future-date`.
- Test: `uses Central time for Lake and Eastern time for Marion, and the later day if the county is missing`
- Commit: `0181a9600a833b9fde00cd5716636908d48748e7`

## Not confirmed

These were looked at and left unchanged.

- JSON-RPC errors always use `id: null` (`mcp-service/src/middleware.ts:13`). That is deliberate: nothing the caller sent is copied into the error. Echoing the request id would fight that rule. It is a protocol deviation, not a leak.
- The rate limiter does not refresh a key that is already over the cap (`mcp-service/src/middleware.ts:165`). After `maxTrackedClients` (10000) newer keys, that client can be dropped and the window starts over. Putting the key back on a 429 does not close the gap, and keeping every seen key would unbound the map. Rate-limit settings, including the class-demo value 100000, were not changed.
- Some finding messages quote the answer (`age-unclear` at `src/domain/engine.ts:932`, and the invalid-date, partial-date, thin-place, and court-county messages). Free text that no labeled redaction pattern catches can appear in a full finding. The web checker returns the same text, and the parity test requires it. `src/redact/` was not edited.
- `explain_rule`, `list_rules`, and `find_resources` throw a Zod error on bad input. The HTTP layer turns that into a fixed message through `toSafeError`, which keeps field names and drops values. Existing tests already reject an echoed secret.
- `clientKey` does not fold every textual IPv6 form of one address onto IPv4 (`mcp-service/src/middleware.ts:133`). That only matters if a trusted proxy forwards an address the caller chose. The production proxy uses the TCP peer. Not shown to be reachable from the public route.
- `St Joseph` with no period is still not read as St. Joseph. The fix stops the dot from matching any character. Making the dot optional was extra scope.
- `activeRequests` is 0 until `onsessioninitialized`. The idle sweep stamps `lastSeen` when the session is stored, so the 5 minute sweep does not drop a session during initialize. No practical failure was shown.
- `MCP_MAX_CHECK_PETITION_IN_FLIGHT` is checked and incremented before the first await. Existing tests cover the 503 and the release on throw, timeout, and abort. No second race was shown.
- The map cache key is the base URL plus the fetch function, not the timeout. Production uses one timeout.
- A loopback `Host` is allowed on purpose and is tested. That is not a bypass of the public router, which only routes the public host.
