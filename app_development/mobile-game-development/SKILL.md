---
name: mobile-game-development
description: Guidance for designing, building, optimizing and shipping mobile games on iOS and Android. Use when the user works on a mobile game (Unity, Godot, Unreal, Flutter/Flame, Cocos, React Native game views, or native), asks about touch controls, game loop, performance and battery, monetization, analytics, live-ops, store submission, or puzzle/casual/hyper-casual game design.
---

# Mobile Game Development

Use this skill when helping with any mobile game project. Start by identifying the engine, target platforms, genre, and project stage (prototype, production, live), then apply the relevant sections below.

## 1. Discover the project first

Before suggesting anything, check:

- **Engine / framework**: Unity (C#), Godot (GDScript/C#), Unreal (C++/Blueprints), Flutter + Flame, Cocos Creator, Phaser/web + Capacitor, native (Swift/Kotlin).
- **Targets**: iOS, Android, or both; minimum OS versions; target device tier (low-end Android matters most).
- **Genre and session length**: puzzle, hyper-casual, casual, midcore, idle, etc.
- **Stage**: prototype, vertical slice, soft launch, live.
- **Monetization model**: premium, ads, IAP, subscription, hybrid.

Read existing code and config (`ProjectSettings`, `project.godot`, `pubspec.yaml`, `build.gradle`, `Info.plist`) rather than guessing.

## 2. Architecture

- Separate **game logic (pure, deterministic, testable)** from **presentation (rendering, audio, input)**. Puzzle and board games especially benefit: the rules engine should run without any engine dependency.
- Use a fixed-timestep update for simulation and a variable-rate render loop. Never tie gameplay to frame rate.
- Keep a single source of truth for game state; serialize it for save/load, undo, replays, and analytics.
- Use data-driven content (JSON/ScriptableObjects/Resources) for levels, balance, and economy so designers can iterate without code changes.
- Handle app lifecycle explicitly: pause on background, resume safely, save on `onPause`/`applicationWillResignActive`, handle interruptions (calls, notifications).

## 3. Input and UX for touch

- Minimum touch target ~44pt (iOS) / 48dp (Android); keep primary controls inside the thumb zone.
- Support one-handed portrait play unless the genre demands landscape.
- Provide immediate feedback (visual, haptic, audio) on every input; avoid input latency.
- Handle multi-touch edge cases, accidental touches near screen edges, and gesture conflicts with OS gestures.
- Respect safe areas (notches, rounded corners, home indicator) and support varied aspect ratios (16:9 to 21:9, tablets, foldables).
- Accessibility: colorblind-safe palettes, scalable text, optional haptics/sound, reduced-motion option.

## 4. Performance and battery

Profile on **real low-end devices**, not only the editor or flagship phones.

- Target 60 FPS (30 FPS acceptable for heavy games; consider 120 Hz on supporting devices only if cheap).
- **Memory**: avoid per-frame allocations (pool objects, reuse collections, avoid string concatenation and LINQ in hot paths on Unity/GC languages). Keep texture memory in check (compress, atlas, mipmaps off for UI).
- **Rendering**: batch draw calls, use texture atlases, minimize overdraw and transparent layers, limit real-time lights and post-processing.
- **Loading**: async load, addressables/asset bundles, keep initial download small, lazy-load heavy content.
- **Battery/thermal**: cap frame rate when idle or on menus, avoid busy loops, reduce update work when the screen is static.
- Build size: aim well under store cellular-download thresholds; strip unused assets/code, compress audio, use ASTC (mobile GPUs) or ETC2 where needed.
- Measure with: Unity Profiler/Memory Profiler, Xcode Instruments, Android Studio Profiler, Perfetto, Godot Monitors.

## 5. Platform specifics

**Android**
- Target current API level required by Google Play; build AAB; support 64-bit.
- Test across vendors (Samsung, Xiaomi, etc.) and RAM tiers; watch out for aggressive background killing.
- Configure ProGuard/R8 carefully so SDKs (ads, analytics) are not stripped.

**iOS**
- Provisioning, signing, entitlements, and App Privacy manifest / privacy nutrition labels.
- App Tracking Transparency (ATT) prompt only when tracking is needed; handle denial gracefully.
- Test on the oldest supported device and on the newest OS betas.

## 6. Monetization and economy

- Choose the model to fit the genre and audience; do not bolt it on late.
- **Ads**: rewarded video is the best-received format; place interstitials at natural breaks, cap frequency, never interrupt mid-action. Use mediation for fill rate.
- **IAP**: server-side receipt validation where possible, restore purchases, clear pricing, handle pending/failed transactions.
- **Economy**: model sources and sinks in a spreadsheet before coding; keep soft/hard currencies separate; tune with analytics, not intuition.
- Follow platform rules (loot box odds disclosure, subscription terms, kids' policies / COPPA / GDPR-K / Families policy if children may play).

## 7. Analytics, testing, and live-ops

- Instrument a small, meaningful event set: session start/end, level start/complete/fail, FTUE steps, ad impressions, purchases, errors. Add funnel and retention (D1/D7/D30) tracking.
- Add crash and ANR reporting (Firebase Crashlytics, Sentry, etc.).
- Use remote config and A/B testing for balance and monetization experiments.
- Unit-test the rules engine; add simulation/bot tests for level solvability and difficulty curves; run smoke tests on a device farm (Firebase Test Lab, BrowserStack, AWS Device Farm).
- Use soft launch in small markets to validate retention and ARPDAU before global release.

## 8. Privacy, legal, and compliance

- Privacy policy URL, data-collection disclosures, consent dialogs (GDPR/CCPA) before initializing ad/analytics SDKs.
- Do not log personal data unnecessarily; avoid sending identifiers without consent.
- Verify third-party SDK licenses and their store-compliance status.

## 9. Release checklist

1. Version/build numbers bumped; release signing configured.
2. Debug logging, cheats, and test ad IDs removed.
3. Tested on target low-end and high-end devices, both platforms, with poor/no network.
4. Save/restore, interruptions, and background/foreground transitions verified.
5. IAP tested via sandbox / license testers; restore works.
6. Store listing: icon, screenshots per device class, short video, localized description, age rating questionnaire.
7. Privacy forms (Data Safety on Google Play, App Privacy on App Store) filled in accurately.
8. Staged rollout (Google Play) / phased release (App Store) with crash monitoring ready.

## 10. Genre notes

- **Puzzle / board (e.g. Sudoku-style)**: generate and validate puzzles offline; guarantee unique solutions; grade difficulty by required solving techniques; support notes/pencil marks, undo/redo, hints, and auto-save; keep the app light and fast to open.
- **Hyper-casual**: ultra-short sessions, one-touch input, fast FTUE (<10 s to first action), ad-driven revenue; test creatives and CPI before building depth.
- **Casual / meta**: add progression layers (collections, daily challenges, streaks) with care for retention without dark patterns.
- **Idle / incremental**: handle offline progress calculation and time manipulation (server time checks).
- **Multiplayer**: authoritative server, latency compensation, reconnect handling, anti-cheat basics.

## How to respond

- Ask only for the missing facts that change the advice (engine, platform, genre, stage).
- Prefer concrete code, config, and measurable targets over generic advice.
- Flag risks early: store policy, privacy, performance on low-end devices, and economy balance.
- When editing the project, keep changes minimal, match existing conventions, and verify builds or tests when the environment allows.
