# Bill Printing System — Complete Audit Report

**Date:** 2026-12-08  
**Scope:** End-to-end bill generation and printing across web browsers, mobile browsers, and installed PWA  
**Auditor:** Claude Code

---

## 1. Current Architecture

The application implements a multi-channel printing system with six distinct transport mechanisms. All channels share a single bill data model and a single ESC/POS rendering engine.

### Print Flow (High Level)

```
User clicks "Print"
      │
      ▼
useBillActions.print()  or  printBill()
      │
      ├─ No printer configured  → printViaSystemDialog() → window.print()
      │
      ├─ SYSTEM printer         → printViaSystemDialog() → window.print()
      │
      ├─ BLUETOOTH printer      → reconnectBluetoothPrinter() [WebBluetooth BLE GATT]
      │
      ├─ USB printer            → reconnectUsbPrinter()      [WebUSB]
      │
      ├─ WIFI printer           → connectBridgePrinter()     [Local Print Bridge TCP relay]
      │
      └─ AGENT printer          → PrintJob queued → Local Print Agent (Windows)
```

### Six Transport Channels

| Channel | Where It Runs | Who Operates It |
|---|---|---|
| **System Print** | Browser (all platforms) | OS print dialog |
| **Web Bluetooth (BLE)** | Browser (Chromium only) | Browser API |
| **WebUSB** | Browser (Chromium only) | Browser API |
| **Local Print Bridge** | Localhost Node process (`npm run bridge`) | Owner's PC |
| **Local Print Agent** | Standalone Windows Node app (`print-agent/`) | Owner's Windows PC |
| **RawBT** | Android only, via URL scheme | Third-party app |

---

## 2. Files and Components

### Frontend — Printing

| File | Responsibility |
|---|---|
| `src/lib/printing/print-service.ts` | Main orchestrator: resolves printer, creates PrintJob, dispatches to adapter |
| `src/lib/printing/capability.ts` | Feature-detects device/browser/API availability without guessing |
| `src/lib/printing/escpos.ts` | ESC/POS byte builder (init, align, bold, font size, cut) |
| `src/lib/printing/receipt-lines.ts` | Shared receipt line model used by both screen templates and ESC/POS |
| `src/lib/printing/bridge-token-store.ts` | Stores bridge token in localStorage (per printer ID) |
| `src/lib/printing/agent-client.ts` | API client for agent endpoints (heartbeat, jobs, printers) |
| `src/lib/printing/adapters/system-print.ts` | Calls `window.print()` |
| `src/lib/printing/adapters/bluetooth.ts` | Web Bluetooth GATT adapter (BLE printers only) |
| `src/lib/printing/adapters/usb.ts` | WebUSB adapter (bulk OUT endpoint) |
| `src/lib/printing/adapters/bridge.ts` | HTTP client for the Local Print Bridge |
| `src/lib/printing/adapters/rawbt.ts` | Android RawBT intent URL (`rawbt:base64,…`) |
| `src/lib/printing/adapters/types.ts` | `ConnectedPrinterHandle` interface and `PrinterAdapterError` class |

### Frontend — Bill Rendering

| File | Responsibility |
|---|---|
| `src/components/printing/bill-document.tsx` | Template dispatcher + `@page` CSS injection + CSS fallbacks |
| `src/components/printing/print-preview-modal.tsx` | Print-before-send preview modal (also exposes RawBT button on Android) |
| `src/components/printing/print-preview-client.tsx` | Admin print-preview page (`/admin/print-preview`) with format selector |
| `src/components/printing/templates/thermal-receipt.tsx` | 58mm and 80mm screen-rendered receipt template |
| `src/components/printing/templates/a4-style-{1–4}.tsx` | Four A4 invoice templates |
| `src/components/printing/templates/a3.tsx` | A3 large-format invoice template |
| `src/components/shared/print-button.tsx` | Simple `window.print()` button (marked `print:hidden`) |
| `src/lib/hooks/use-bill-actions.ts` | `print()`, `share()`, `downloadPdf()` — the original simpler print path |
| `src/lib/types/print.ts` | `PrintFormat` enum, `printFormatPageCss()` per format |

### Backend — Print Services

| File | Responsibility |
|---|---|
| `src/lib/services/print/print-job.ts` | PrintJob lifecycle, server-side ESC/POS rendering for agent jobs, deduplication |
| `src/lib/services/print/print-agent.ts` | Pairing code lifecycle, agent registration, heartbeat, printer discovery |
| `src/lib/services/print/printer.ts` | Printer CRUD, atomic default-printer management |
| `src/lib/services/print/print-payload.ts` | Server-side `buildReceiptLines` → ESC/POS for agent jobs |
| `src/lib/services/print/auto-print.ts` | `triggerAutoPrintForCompletedOrder()` — fire-and-forget on order completion |
| `src/lib/middleware/agent-auth.ts` | Bearer token auth (`{agentId}.{secret}`, bcrypt-hashed) |

### Backend — API Routes

| Route | Method | Purpose |
|---|---|---|
| `/api/admin/printers` | GET/POST | List / create printer profiles |
| `/api/admin/printers/[id]` | PATCH/DELETE | Update / remove a printer |
| `/api/admin/print-jobs` | GET/POST | List / create print jobs |
| `/api/admin/print-jobs/[id]` | GET/PATCH | Get / update a job |
| `/api/admin/print-agent` | GET | List agents with printer inventory |
| `/api/admin/print-agent/pairing-code` | POST | Generate one-time pairing code |
| `/api/agent/register` | POST | Register agent (uses pairing code) |
| `/api/agent/heartbeat` | POST | Agent liveness signal |
| `/api/agent/printers` | POST | Agent reports discovered printers |
| `/api/agent/jobs` | GET | Agent polls pending jobs |
| `/api/agent/jobs/[id]/claim` | POST | Atomic PENDING→PRINTING |
| `/api/agent/jobs/[id]/complete` | POST | Mark COMPLETED |
| `/api/agent/jobs/[id]/fail` | POST | Mark FAILED with message |
| `/api/agent/jobs/stream` | GET (SSE) | Real-time job push to agent |

### Local Processes

| File | Responsibility |
|---|---|
| `print-agent/index.mjs` | Windows agent: pairing, heartbeat, job polling/SSE, print dispatch |
| `print-agent/print.mjs` | Sends ESC/POS to Windows spooler (RawPrint.ps1) or COM port (SerialPrint.ps1) |
| `print-agent/printers.mjs` | Discovers Windows print queues and Bluetooth SPP COM ports |
| `print-agent/api.mjs` | HTTP client for agent–backend communication |
| `print-agent/config.mjs` | Saves/loads agent config file (backendUrl, agentId, token) |
| `print-agent/sse.mjs` | Consumes Server-Sent Events for real-time job notifications |
| `print-agent/diagnose.mjs` | `node print-agent/index.mjs diagnose` diagnostic tool |
| `print-agent/RawPrint.ps1` | P/Invoke winspool.drv for RAW spooler queue |
| `print-agent/SerialPrint.ps1` | Direct Serial port write (Bluetooth SPP COM port) |
| `print-agent/DiscoverBluetoothSpp.ps1` | Discovers paired Bluetooth SPP devices via Registry |
| `bridge/server.mjs` | Local Print Bridge: HTTP→TCP relay for Wi-Fi printers (port 9743, loopback only) |

### CSS / Styling

| Location | What It Does |
|---|---|
| `src/app/globals.css:147–200` | `@media print`: forces light theme, removes dark-mode overrides, fixes table overflow for print |
| `src/lib/types/print.ts:22–33` | `printFormatPageCss()`: per-format `@page { size: … }` injected via `<style>` by `BillDocument` |
| `src/components/printing/bill-document.tsx:49–68` | CSS fallbacks for Tailwind classes that weren't included in the generated stylesheet |
| `print:hidden` / `print:block` | Tailwind print variants: hide UI chrome, show bill-only content |

### Database Migrations

| Migration | What Was Added |
|---|---|
| `20260816000000_add_print_format` | `PrintFormat` enum, `printFormat` on Shop |
| `20260817000000_add_printer_system` | `PrinterProfile`, `PrintJob`, `PrintAgent`, `PrintAgentPairingCode` tables |

---

## 3. Identified Problems

### Problem 1 — WebUSB Conflicts with Windows Printer Drivers (High Impact)

**Root Cause:** When a USB thermal printer has a Windows printer driver installed (which is the normal state after plugging in a printer), Windows claims the USB interface at the driver level. When the browser's WebUSB API then tries to `device.open()`, it fails with `InvalidStateError` or `NetworkError` — mapped to: "Could not open the USB printer. It may be in use by another application (such as a printer driver) — close it and try again."

**Impact:** Nearly every Windows user with a USB thermal printer and a driver installed will see this error. The underlying USB device is physically connected and working, but the browser's WebUSB path is blocked by the OS. The error message is technically accurate but tells the user to "close" a driver — an operation most users cannot perform.

**Where it surfaces:** `src/lib/printing/adapters/usb.ts:66–78` — `mapUsbError()` maps `InvalidStateError` to this message. The root failure happens at `device.open()` on line 58.

**What actually works for USB printers on Windows:** The Local Print Agent (`print-agent/`) sends bytes through the Windows print spooler via `RawPrint.ps1` — it coexists with the driver. That is the correct path for Windows USB printers.

---

### Problem 2 — Web Bluetooth Cannot Reach Classic Bluetooth / SPP Printers (High Impact)

**Root Cause:** The Web Bluetooth API (`navigator.bluetooth`) implements only BLE (Bluetooth Low Energy) GATT. Classic Bluetooth, which uses the Serial Port Profile (SPP) with RFCOMM — the protocol that cheap 58mm and 80mm thermal printers almost universally use — is completely inaccessible from any browser on any platform. There is no browser API, no workaround, no polyfill.

**Impact:** A user with a standard budget thermal printer (the kind sold as "POS Printer" or "Receipt Printer" on Amazon for ₹1,500–₹3,000) will configure it in Printer Settings as a Bluetooth printer, see the device in the browser pairing dialog, select it, and get: "This Bluetooth device does not expose a compatible printer service. Many thermal printers use classic Bluetooth (SPP), which browsers cannot access directly — connect it to a Windows PC and use the Local Print Agent instead."

**The error message in `bluetooth.ts:101–104` is correct**. The printer is reachable on the OS level (it pairs and works from Windows/Android settings), but the browser has no path to it. This is the single most confusing failure mode for users because the device appears in the picker.

**What actually works:** 
- On Windows: Local Print Agent via Windows print spooler (the OS paired it, the OS can reach it).
- On Android: RawBT app via `rawbt:` URL scheme (a native app with OS-level Bluetooth access). The `PrintPreviewModal` already shows a "Print via RawBT" button on Android.

---

### Problem 3 — Local Print Bridge Requires a Separate Process on the Same Machine (Medium Impact)

**Root Cause:** Browsers cannot open raw TCP sockets. Network/Wi-Fi thermal printers speak raw ESC/POS over TCP port 9100. The Local Print Bridge (`bridge/server.mjs`) bridges this gap — it is a separate Node.js process that must be explicitly started (`npm run bridge`) and runs only on the computer running the browser. It binds to `127.0.0.1:9743` (loopback-only by design).

**Impact:** 
- If a user opens the website on their phone, there is no bridge to reach — `checkBridgeReachable()` times out in 1.5 seconds and the adapter throws: "The Local Print Bridge is not running or not reachable."
- If a user has the app open on a PC other than the one running the bridge, same failure.
- If the bridge process crashes or was never started, same failure.

**This is architecturally correct** for the WIFI connection type's intended use case (desktop browser on the same machine as the bridge), but users may configure a WIFI printer and then try to use it from their phone, which cannot work.

---

### Problem 4 — Local Print Agent Is Windows-Only (Medium Impact)

**Root Cause:** The agent (`print-agent/index.mjs`) uses PowerShell, Windows Registry queries, `winspool.drv` via P/Invoke, and Windows print spooler. It has no cross-platform path.

**Impact:** Mac, Linux, iOS, and Android users cannot use the Local Print Agent. For these users, the AGENT connection type produces a queued job that sits PENDING indefinitely (the agent is never online to claim it).

---

### Problem 5 — iOS PWA Cannot Print (High Impact)

**Root Cause:** iOS Safari's standalone PWA mode (when the app is installed via "Add to Home Screen") does not support `window.print()`. Calling `window.print()` in a Safari standalone PWA is a no-op — no dialog opens, no error is thrown, and no paper comes out. This is a known iOS limitation that Apple has not resolved.

**Additionally:** iOS has no Web Bluetooth, no WebUSB, and no support for the RawBT scheme. The only printing option on iOS is `window.print()` from a regular browser tab (not a PWA).

**Impact:** Users who install the PWA on iPhone/iPad and try to print get a silent failure. The print button is unresponsive. There are no console errors because `window.print()` succeeds as a function call — it just does nothing in standalone mode.

**The PWA manifest at `src/app/manifest.ts` sets `display: "standalone"`**, which triggers this iOS behavior.

---

### Problem 6 — No Service Worker, But PWA Is Installable (Low Impact)

**Root Cause:** The app has a PWA manifest (`src/app/manifest.ts`) and can be installed, but there is no service worker. No service worker file exists in the codebase (outside of test infrastructure in `node_modules/msw/`).

**Impact:** The installed PWA has no offline capability. If the network is unavailable when a user tries to print, the page will fail to load entirely. Print operations that require API calls (fetching printer profiles, creating PrintJob records) will also fail offline. This is not currently causing "printer not connecting" errors, but it means the PWA adds no value over a browser tab for the printing use case.

---

### Problem 7 — Firefox and Safari Cannot Use Bluetooth or USB (Medium Impact)

**Root Cause:** `navigator.bluetooth` (Web Bluetooth) and `navigator.usb` (WebUSB) are Chromium-only APIs. Firefox has explicitly declined to implement Web Bluetooth. Safari does not support WebUSB.

**Impact:** Any user on Firefox or Safari who tries to use a Bluetooth or USB printer will see: "Bluetooth printing is not supported in this browser. Please use Chrome or Edge, or use Wi-Fi/USB printing." (or similar). The capability detection in `capability.ts` correctly identifies this and sets an appropriate error reason.

**The error messages are correct**, but the user experience is jarring if they don't understand why their browser matters.

---

### Problem 8 — Duplicate Print Path Exists in `useBillActions` (Low Impact)

**Root Cause:** `src/lib/hooks/use-bill-actions.ts:119–121` contains a `print()` function that directly calls `window.print()` without going through the printer profile system in `print-service.ts`. This is the original simpler print path.

**Impact:** Callers using `useBillActions.print()` bypass printer selection, PrintJob creation, adapter dispatch, and all advanced printing features. They always get a system dialog print regardless of what printer is configured. This is inconsistent with callers that use `printBill()` from `print-service.ts`. Both paths coexist — it depends on which one a given screen calls.

---

### Problem 9 — PDF Download Always Generates A4 (Low Impact)

**Root Cause:** `useBillActions.downloadPdf()` hardcodes `format: "a4"` in the jsPDF constructor and always renders the A4 layout, even if the shop has a thermal format configured.

**Impact:** A shop configured for 58mm thermal printing will get an A4 PDF when they click "Download PDF." This is a cosmetic inconsistency, not a print failure.

---

## 4. Platform Compatibility Assessment

### Windows Desktop (Chrome / Edge)

| Feature | Status | Notes |
|---|---|---|
| `window.print()` | ✅ Works | Full OS print dialog, all installed printers |
| WebUSB | ⚠️ Limited | Fails if a Windows driver is installed (most USB printers) |
| Web Bluetooth (BLE) | ⚠️ Limited | Only BLE/GATT printers; Classic BT/SPP (most thermal printers) → fails |
| Local Print Bridge | ✅ Works | Must be started manually on the same PC |
| Local Print Agent | ✅ Works | Best path for USB + Classic Bluetooth; requires installation + pairing |
| RawBT | ❌ N/A | Android only |

**Verdict:** `window.print()` and the Local Print Agent are reliable. Direct WebUSB and Bluetooth are unreliable for most real hardware.

---

### Windows PWA (Chrome / Edge installed PWA)

| Feature | Status | Notes |
|---|---|---|
| `window.print()` | ✅ Works | Same as desktop browser |
| WebUSB / Bluetooth | ⚠️ Same as browser | Same limitations apply |
| Local Print Bridge | ✅ Works | Same machine, same constraints |
| Local Print Agent | ✅ Works | Same as desktop |

**Verdict:** Functionally identical to the browser. Installing as a PWA adds no printing capability.

---

### Android Mobile (Chrome / Samsung Browser)

| Feature | Status | Notes |
|---|---|---|
| `window.print()` | ✅ Works | Native Android print dialog; works with any printer visible to Android |
| WebUSB | ❌ Not available | Android Chrome has no WebUSB |
| Web Bluetooth (BLE) | ✅ Partial | BLE printers only; Classic BT not reachable |
| Local Print Bridge | ❌ Not reachable | Bridge binds to 127.0.0.1 — not accessible from phone |
| Local Print Agent | ❌ Not reachable | Windows-only agent |
| RawBT | ✅ Works | Best path for Bluetooth thermal printers on Android; requires RawBT app |

**Verdict:** `window.print()` is the most reliable. RawBT is the right path for Bluetooth thermal printers. No USB or bridge options.

---

### Android PWA (Chrome standalone)

| Feature | Status | Notes |
|---|---|---|
| `window.print()` | ✅ Works | Chrome standalone on Android supports `window.print()` |
| All others | Same as Android browser | |

**Verdict:** Android PWA is the same as Android browser for printing purposes.

---

### iOS Mobile (Safari)

| Feature | Status | Notes |
|---|---|---|
| `window.print()` | ✅ Works | iOS Safari browser tab supports print dialog |
| Web Bluetooth | ❌ Not available | No Web Bluetooth on iOS |
| WebUSB | ❌ Not available | No WebUSB on iOS |
| Local Print Bridge | ❌ Not reachable | Loopback-bound bridge not accessible from phone |
| Local Print Agent | ❌ Not reachable | Windows-only |
| RawBT | ❌ Not available | Android-only |

**Verdict:** `window.print()` from a browser tab is the **only** working print path on iOS.

---

### iOS PWA (Safari standalone / Add to Home Screen)

| Feature | Status | Notes |
|---|---|---|
| `window.print()` | ❌ **Broken** | Known iOS Safari bug — `window.print()` is a no-op in standalone PWA mode |
| All others | ❌ Not available | Same as iOS browser |

**Verdict:** **iOS PWA printing is completely broken.** There is no workaround within the browser. Users must open the site in Safari (browser) rather than the installed PWA to print.

---

### macOS (Chrome / Edge / Firefox / Safari)

| Feature | Status | Notes |
|---|---|---|
| `window.print()` | ✅ Works | Full macOS print dialog |
| WebUSB | ✅ Works (Chrome/Edge) | macOS doesn't block USB like Windows drivers do |
| Web Bluetooth | ✅ Partial (Chrome/Edge) | BLE only; Classic BT not reachable |
| Local Print Bridge | ✅ Works | Must be started manually |
| Local Print Agent | ❌ Not available | Windows-only PowerShell scripts |

---

### Summary Matrix

| Platform | System Print | WebUSB | Web BT (BLE) | Bridge | Agent | RawBT |
|---|---|---|---|---|---|---|
| Windows desktop | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ |
| Windows PWA | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ |
| Android browser | ✅ | ❌ | ⚠️ | ❌ | ❌ | ✅ |
| Android PWA | ✅ | ❌ | ⚠️ | ❌ | ❌ | ✅ |
| iOS browser | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| iOS PWA | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| macOS browser | ✅ | ✅ | ⚠️ | ✅ | ❌ | ❌ |

Legend: ✅ Reliable, ⚠️ Conditional/Limited, ❌ Not available/Broken

---

## 5. Printing Approach Assessment

### Is native browser printing sufficient?

**For most restaurants and small businesses: Yes.**

`window.print()` triggers the OS print dialog, which shows every printer the device already knows about — USB, Wi-Fi, Bluetooth (via OS pairing), and cloud printers. The user selects a printer, adjusts settings once, and prints. No browser APIs, no companion apps, no special configuration, no "printer connection" errors from the app itself.

The app already renders the correct bill template for the configured format and injects the appropriate `@page { size: … }` rule. The OS dialog handles the rest.

**Where native browser printing is not sufficient:**

1. **Auto-print on order completion** — `window.print()` requires a user gesture. It cannot be called silently in the background when an order is completed. The Local Print Agent handles this correctly (backend queues a job, agent claims and prints it without user interaction).

2. **Dedicated thermal printer without going through OS dialog** — Some operators want to press "Print" and have paper come out immediately, without an OS dialog appearing each time. For this, the Local Print Agent (Windows) or RawBT (Android) is the right answer. The app already supports both.

3. **iOS PWA** — `window.print()` is broken in this context. The only real fix is to tell iOS users to use Safari (browser tab) rather than the installed PWA, or to link to the receipt via a share sheet so they can print from a different context.

---

## 6. Recommended Architecture

The existing architecture is fundamentally sound. No redesign is needed. The failures are not design flaws — they are correct implementations encountering real browser and platform limitations. The problem is primarily a **configuration and user expectation mismatch**: users are setting up Bluetooth or USB printer profiles in Printer Settings and then hitting the walls of what browsers can actually do.

### Recommended Approach by Use Case

**Use Case 1: User clicks Print on a bill (desktop or mobile)**  
→ **System Print (`window.print()`)** is the right default.  
Ensure SYSTEM is the default connection type when no printer is configured. This already happens (line 183 in `print-service.ts`). Just ensure users are not steered toward configuring a Bluetooth or USB printer when they don't need auto-print.

**Use Case 2: Windows desktop with thermal printer (USB or Classic Bluetooth)**  
→ **Local Print Agent** is the correct path. Direct WebUSB fails with Windows drivers; Web Bluetooth cannot reach Classic Bluetooth SPP printers.

**Use Case 3: Wi-Fi/network thermal printer (IP address, port 9100)**  
→ **Local Print Bridge** (`npm run bridge`) from a Windows/Mac machine on the same network, or **Local Print Agent** (Windows).

**Use Case 4: Android phone with Bluetooth thermal printer**  
→ **RawBT app** via the existing "Print via RawBT" button in `PrintPreviewModal`. Already implemented.

**Use Case 5: iOS (browser tab)**  
→ **System Print** only. No other path exists.

**Use Case 6: iOS PWA**  
→ Redirect users to open the site in Safari (browser) for printing. Add a UI banner in the PWA when `window.standalone` is detected on iOS.

**Use Case 7: Auto-print on order completion**  
→ **Local Print Agent** only. This is the only path that can print without a user gesture.

---

## 7. Implementation Roadmap

Listed in priority order. Items 1–3 address the immediate "printers not working" report. Items 4–7 improve reliability and user guidance.

---

### Priority 1 — Fix iOS PWA Print (Silent Failure)

**Problem:** `window.print()` is a no-op in iOS Safari standalone mode. Users see no error, no dialog, nothing. This is the worst user-facing failure because it is completely silent.

**Fix:**

Add iOS standalone detection to the print path. When `navigator.standalone === true` (iOS PWA mode) and the user clicks Print, show a message: "To print on iPhone, open this page in Safari — tap the share icon, then 'Open in Safari'."

Detection:
```typescript
// In capability.ts or inline in the print trigger
const isIosPwa = typeof navigator !== "undefined"
  && "standalone" in navigator
  && (navigator as Navigator & { standalone?: boolean }).standalone === true
  && /iphone|ipad|ipod/i.test(navigator.userAgent);
```

No code changes are needed to the print adapters themselves. The fix is purely UI: intercept the print button press in this context, suppress `window.print()`, and show the guidance instead.

---

### Priority 2 — Improve Default Printer Guidance in Setup Wizard

**Problem:** Users are configuring Bluetooth or USB printers in Printer Settings and then hitting browser-level failures that read like app bugs.

**Fix:** Add context-aware guidance in the Add Printer wizard (`add-printer-wizard.tsx`) based on `getPrinterCapabilities()`:

- On Windows: When user picks "Bluetooth," show a warning: "Most thermal printers use Classic Bluetooth, which browsers cannot access directly. If your printer doesn't connect, install the Local Print Agent instead."
- On Android: When user picks "Bluetooth," show: "Classic Bluetooth printers require the RawBT app. Use 'Print via RawBT' instead of configuring a Bluetooth printer profile."
- On iOS: Disable Bluetooth and USB options entirely; show why.
- On Firefox/Safari: Disable Bluetooth and USB options; show which browsers support them.

No adapter code changes needed. Only the wizard UI needs to surface what `capability.ts` already knows.

---

### Priority 3 — Clarify SYSTEM Printer as the Universal Default

**Problem:** When no printer is configured, `printBill()` falls through to `window.print()` correctly — but this happens silently and the user may not know it. If they also have a broken Bluetooth printer configured, the broken Bluetooth printer wins, and they get an error instead of the working system dialog.

**Fix:** 
1. Add a "System Printer (OS Dialog)" option as the first option in the Add Printer wizard, clearly labeled as "Works everywhere — prints via your device's built-in print dialog."
2. When a hardware printer fails (Bluetooth, USB, Wi-Fi), offer a "Print via system dialog instead" fallback in the error UI rather than just showing the error message.
3. Optionally, default new shops to `connectionType: "SYSTEM"` explicitly rather than relying on the implicit fallback.

---

### Priority 4 — Document Local Print Agent Setup

**Problem:** The Local Print Agent is the right answer for Windows USB and Classic Bluetooth thermal printers, but there is no user-facing documentation for it.

**Fix:** Create a setup guide (or in-app wizard) covering:
- How to download/run the agent (`node print-agent/index.mjs --backend=… --pair=CODE`)
- How to generate the pairing code (Settings → Printer Settings → Add Printer → Local Print Agent)
- That the agent must be running whenever printing is needed
- Optionally, how to run it as a Windows service so it starts with Windows

No code changes needed in the agent itself — it is correctly implemented.

---

### Priority 5 — Add Agent Online Status Warning at Print Time

**Problem:** If a printer is configured as an AGENT type but the agent is offline, `printBill()` queues the job silently (`queued: true`), and the caller shows "queued successfully" — but the job never prints because the agent isn't running.

**Fix:** Before queuing an AGENT job, check agent liveness. The backend already has `isAgentOnline()` (checks `lastSeenAt` within 60 seconds). Expose this status in the printer profile DTO and show a warning in the print flow: "The Local Print Agent on [computer name] is offline. Start it and try again."

Changes needed:
- Include `agentLastSeenAt` and `agentStatus` in `PrinterProfileDTO` 
- Check in `printBill()` before queueing: if agent is offline, return `{ ok: false, error: "Print Agent is offline" }` instead of silently queueing

---

### Priority 6 — Run Bridge as Part of the App on Desktop Electron (Future)

**Problem:** The Local Print Bridge requires a separate manual startup. Users who close the terminal window lose print functionality.

**Recommendation:** This is a future improvement. If the application is eventually packaged as a desktop Electron app (Windows), the bridge can be spawned as a child process automatically. For the current browser-only deployment, documenting the bridge startup is sufficient.

---

### Priority 7 — Android PWA — Verify `window.print()` Works

**Action:** Test `window.print()` from the installed PWA on Android Chrome. Unlike iOS, Chrome standalone on Android is documented to support printing. If it works, no change is needed. If it does not, apply the same iOS mitigation (detect `matchMedia('(display-mode: standalone)')` and show guidance).

---

## Appendix A — What "Printer Not Connecting" Errors Mean

| Error Message | Root Cause | Fix |
|---|---|---|
| "Could not open the USB printer. It may be in use by another application" | Windows driver holds USB interface; WebUSB blocked | Use Local Print Agent instead of USB printer profile |
| "This Bluetooth device does not expose a compatible printer service" | Classic BT/SPP printer; browser cannot reach it | Use Local Print Agent (Windows) or RawBT (Android) |
| "Bluetooth permission was denied" | User dismissed the browser permission prompt | Re-attempt, allow in browser settings |
| "Bluetooth is turned off on this device" | OS Bluetooth disabled | Turn on OS Bluetooth |
| "No Bluetooth printer was selected" | User cancelled the browser picker | Re-attempt and select the printer |
| "The Local Print Bridge is not running" | `npm run bridge` not started, or accessing from a different machine | Start the bridge on the same computer as the browser |
| "The Local Print Bridge rejected the request — its token doesn't match" | Token in Printer Settings doesn't match bridge's token | Copy the token shown by the bridge into Printer Settings |
| "No compatible USB endpoint" | The USB device is not a printer (or not a standard ESC/POS printer) | Use Local Print Agent |
| "Silent Bluetooth reconnect is not supported in this browser" | `navigator.bluetooth.getDevices()` absent (some older Chromium builds) | Use Chrome 100+ or Edge; reconnect manually |

---

## Appendix B — ESC/POS Format Support

| Format | @page Size | Margin | ESC/POS Char Width | Notes |
|---|---|---|---|---|
| `THERMAL_58` | `58mm auto` | `0` | 32 chars | 2-inch rolls |
| `THERMAL_80` | `80mm auto` | `0` | 48 chars | 3-inch rolls |
| `A4_STYLE_1–4` | `A4` | `10mm` | N/A (browser render only) | Four visual styles |
| `A3` | `A3` | `12mm` | N/A (browser render only) | Large format |

Thermal formats use `auto` height so short receipts don't produce blank trailing paper.

---

## Appendix C — What Works Without Any Configuration

A user with zero printer configuration who clicks Print gets `window.print()` via the system dialog. This:
- Shows all printers visible to the device (USB, Wi-Fi, Bluetooth already paired at OS level, cloud printers)
- Renders the bill in the configured format with correct `@page` dimensions
- Works on Windows, macOS, Android Chrome, iOS Safari (browser only)
- Requires zero app-level printer setup

This is the correct "getting started" path for most users. Advanced printer integration (Local Print Agent, bridge, direct BLE/USB) is for specific scenarios: auto-print, kiosk mode, or operators who want one-click printing with no dialog.
