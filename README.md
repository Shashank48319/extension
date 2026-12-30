# Verba — Live English Coach (Chrome Extension)

A Muse-style Chrome Side Panel extension (Manifest V3) that detects spoken English mistakes, outdated vocabulary, and weak phrasing in real time—for Google Meet or any tab.

## Features (v1.3.0)
- **Always-Connected Meeting Companion (Google Meet + Teams / Zoom Web)**: Automatically detects and connects to any open meeting tab—no separate manual mode switch needed. Inside Google Meet, Verba auto-enables local CC (toggleable), streams all speakers into the transcript, **coaches only your speech (`You`) continuously**, and pops up a **live floating correction card right inside the Meet tab**.
- **Voice Coach (Speaking Mode)**: One-click speaker toggle in the top bar speaks corrections out loud (`"Say: I have"` / fix-only / full sentence) with voice selector, speed slider, Test button, and smart mic-echo guard.
- **Stronger Spoken-English Grammar Engine + LanguageTool ON by Default**: Catches real spoken mistakes (subject-verb agreement, `am/is/are + verb`, `do/did/modal` tense errors, `some + singular` like *"doing some grammatical mistake"*, preposition/article errors, pronouns, uncountables, outdated words) and syncs free LanguageTool & optional AI corrections straight into the **`You` → `Correct`** box.
- **Google Meet Tab Audio Capture**: Live speaker passthrough, 7-bar audio meter, `.webm` recording/download, and optional AI audio transcription via Gemini / Groq Whisper / OpenAI Whisper.
- **Live Two-Row Comparison Box (`You` → `Correct`)**: Shows what you speak above with Grammarly-style squiggly underlines and the corrected English right below in real time.
- **Check Button + Auto-Flush on Pause**: Click **Check** anytime or pause/stop recording—pending interim speech is automatically analyzed instead of being dropped.
- **3 Input Modes**: Live Mic (`SpeechRecognition` + waveform), Google Meet live sync, and quick Text/Paste check.
- **238 Offline Rules**: Grammar, tense, prepositions, articles, outdated/archaic vocabulary, upgrades, redundancies, and fillers—zero API keys needed.
- **Optional Upgrades**: Free LanguageTool API toggle or BYO Gemini / Groq / OpenAI key in Settings.
- **Saved Phrases, Stats & Practice Drill**: Bookmark corrections, export `.md`, track recurring mistakes, and drill them back.

## Install in Chrome
1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and choose `verba-extension/` (or extract `verba-extension.zip`).
3. Click the **Verba** toolbar icon to open the right-side panel.

See [BLUEPRINT.md](BLUEPRINT.md) for the full architecture.
