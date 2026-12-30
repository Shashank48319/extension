# Verba — Blueprint

A Muse-style Chrome Side Panel extension that listens to your live speech (on Google Meet or anywhere in Chrome) and shows real-time, Grammarly-style English corrections on the right side.

---

## 1. Core Experience

- **Side Panel First (like Muse)**: Clicking the Verba toolbar icon opens Chrome's native right-side panel (`chrome.sidePanel`) alongside Google Meet, YouTube, docs, or any tab—no tab switching, no screen obstruction.
- **Icon-First, Calm UI**: Warm-neutral light/dark palette (`#F7F6F3` / `#141413`), deep forest-slate accent (`#1F6F5C`), hairline borders, crisp inline SVG icons, and minimal copy. Zero purple gradients or cluttered walls of text.
- **Works Out of the Box (Offline)**: Instant (<2 ms) local rule engine with zero API keys, zero setup, and complete privacy.
- **Upgradeable Detection Tiers**:
  1. **Offline (default)** — Curated spoken-English grammar, preposition, tense, article, phrasing, outdated vocabulary, weak-word, and filler engine.
  2. **LanguageTool (optional toggle)** — Free public grammar check API (`api.languagetool.org`), no key required.
  3. **AI Rewrite (optional BYO key)** — Gemini, OpenAI, or Groq for full naturalness and meeting-tone rewrites.

---

## 2. Architecture

```mermaid
flowchart LR
    subgraph Inputs["Capture Sources"]
        Mic["Live Mic (Web Speech API)"]
        Meet["Meet Captions (Optional Bridge)"]
        Text["Quick Text / Paste Check"]
    end

    subgraph Panel["Side Panel (verba-extension/sidepanel)"]
        Audio["AnalyserNode Waveform"]
        Stream["Live Utterance + Squiggly Highlights"]
        Cards["Correction Cards (Diff + TTS + Save)"]
        Tabs["Live | Saved | Stats | Practice"]
    end

    subgraph Engine["Detection Engine (verba-extension/engine)"]
        Gram["rules-grammar.js"]
        Vocab["rules-vocab.js"]
        An["analyzer.js (Overlap Resolver + Adapters)"]
    end

    SW["background.js (Service Worker)"]
    Store["chrome.storage.local"]

    Mic --> Audio
    Mic --> Stream
    Meet --> SW --> Stream
    Text --> Stream
    Stream --> An
    Gram --> An
    Vocab --> An
    An --> Cards
    Cards --> Store
    Store --> Tabs
    Cards --> SW
```

---

## 3. Capture Flow (Google Meet & Anywhere)

1. **Mic Mode (default)** — Uses `SpeechRecognition` / `webkitSpeechRecognition` in `continuous + interimResults` mode with auto-restart and `AnalyserNode` real-time bar metering.
   - If Chrome suppresses the mic prompt inside the side panel, Verba opens `mic-permission.html` (one-click grant that closes itself automatically once allowed).
2. **Meet Mode (opt-in)** — Content script (`content/meet-bridge.js`) on `meet.google.com` auto-attaches to already-open Meet tabs via `chrome.scripting`, reads meeting metadata (title, code, in-call status, participants, CC status with 1-click **Turn on CC**), and streams **all-speaker captions** into the collapsible Meeting Transcript. Verba coaches **only your speech ("You")** and keeps other speakers as context. Also shows a minimal, draggable corner status pill (Verba dot + count badge).
3. **Text Mode** — Compact quick-input bar inside the side panel to check drafted chat messages or practice sentences silently.

---

## 4. Correction Categories (Color-Coded)

| Category | Color | Detects | Example |
| :--- | :--- | :--- | :--- |
| **Grammar** | Crimson `#D14343` | Tense, agreement, prepositions, articles, double negatives, spoken syntax | ~~didn't went~~ → **didn't go** |
| **Outdated** | Amber `#B45309` | Archaic / textbook / stiff-formal words | ~~thrice~~ → **three times** |
| **Vocab** | Cobalt `#2563EB` | Word choice, weak `very + adj`, regional phrasing | ~~do a mistake~~ → **make a mistake** |
| **Filler** | Teal `#0D7A67` | Overused fillers, redundancies | ~~very very~~ → **really** |

---

## 5. Folder Structure

```text
verba-extension/
├── manifest.json            # Manifest V3 config (sidePanel, storage, scripting, Meet script)
├── background.js            # Opens side panel, auto-attaches Meet tabs, relays context & captions
├── mic-permission.html/js   # 1-click fallback mic permission tab
├── icons/                   # 16, 32, 48, 128 px crisp PNG icons
├── content/
│   ├── meet-bridge.js       # Meet self-caption observer + draggable floating pill
│   └── meet-pill.css        # Scoped pill styling
├── engine/
│   ├── rules-grammar.js     # Spoken grammar, syntax, prepositions, articles, phrasing
│   ├── rules-vocab.js       # Outdated/archaic vocab, upgrades, redundancies, fillers
│   ├── analyzer.js          # Matching, overlap resolution, diff + LanguageTool + AI
│   └── demo-samples.js      # Built-in sample sentences for 1-click testing
└── sidepanel/
    ├── sidepanel.html       # Icon-first side panel layout
    ├── styles.css           # Light/dark theme, spacing, micro-interactions
    ├── icons.js             # Local inline SVG icons (Lucide-style, zero CDN)
    └── app.js               # Live speech, cards, TTS, saved phrases, stats, drills
```

---

## 6. Side Panel Layout

1. **Header Bar** — Verba mark · Source switcher (`Mic` / `Meet` / `Text` icons) · `Theme` · `Settings`
2. **Capture Hero** — Tactile On/Off Mic button with pulse ring · Live 5-bar waveform · Timer · Accent (`US`/`UK`) · Clickable category count pills (`● 2 ● 1 ● 3`)
3. **Live Comparison Box (You → Correct)** — Two-row real-time box: your spoken words above with clickable squiggly underlines, and the corrected English sentence right below with highlighted fixes, speaker TTS, copy, and a manual **Check** button (auto-flushes interim speech when paused/stopped).
4. **Main View (Bottom Icon Dock)**
   - **Live** — Chronological correction cards (diff, speaker TTS, copy, bookmark, dismiss, expand full sentence)
   - **Saved** — Bookmarked mistakes for review (with search icon & clear)
   - **Stats** — Fluency ring score, category breakdown bars, top recurring mistakes
   - **Practice** — Interactive flash/speak-back drill using your saved corrections & mic check

---

## 7. Next-Chat Refinement Roadmap

- Custom user ignore list (words/names you never want flagged)
- Per-session export (CSV / Markdown study sheet)
- Pronunciation / speaking-rate (WPM) meter and pause-time coaching
- Better Meet caption speaker-label detection across Meet UI updates
- Accent-aware coaching (US vs UK spelling/wording preference tuning)
- Optional local Whisper / streaming Deepgram WebSocket backend
