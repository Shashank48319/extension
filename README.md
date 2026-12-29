# Verba — Live English Coach (Chrome Extension)

A Muse-style Chrome Side Panel extension (Manifest V3) that detects spoken English mistakes, outdated vocabulary, and weak phrasing in real time—for Google Meet or any tab.

## Features (v1.0.1)
- **Live Two-Row Comparison Box (`You` → `Correct`)**: Shows what you speak above with Grammarly-style squiggly underlines and the corrected English right below in real time.
- **Check Button + Auto-Flush on Pause**: Click **Check** anytime or pause/stop recording—pending interim speech is automatically analyzed instead of being dropped.
- **3 Input Modes**: Live Mic (`SpeechRecognition` + waveform), Google Meet self-caption sync, and quick Text/Paste check.
- **238 Offline Rules**: Grammar, tense, prepositions, articles, outdated/archaic vocabulary, upgrades, redundancies, and fillers—zero API keys needed.
- **Optional Upgrades**: Free LanguageTool API toggle or BYO Gemini / Groq / OpenAI key in Settings.
- **Saved Phrases, Stats & Practice Drill**: Bookmark corrections, export `.md`, track recurring mistakes, and drill them back.

## Install in Chrome
1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and choose `verba-extension/` (or extract `verba-extension.zip`).
3. Click the **Verba** toolbar icon to open the right-side panel.

See [BLUEPRINT.md](BLUEPRINT.md) for the full architecture.
