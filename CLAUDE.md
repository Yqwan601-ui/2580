# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AI自动答题助手 (AI Auto Answer Assistant) is a Chrome Extension (Manifest V3) that automatically detects and answers questions on web pages using AI models. It supports single-choice, multiple-choice, and fill-in-the-blank questions.

## Architecture

### Extension Structure
- **Background Service Worker** (`background.js`): Handles API calls to AI providers to avoid CORS issues. Receives messages from content scripts and returns AI responses.
- **Content Scripts** (`content.js` + modules): Runs on all web pages, responsible for:
  - Scanning and detecting questions
  - Applying answers to form elements
  - Highlighting questions during processing
- **Side Panel UI** (`popup.html`): User interface for controlling the extension

### Core Modules (in `/modules`)
- `site-matcher.js`: Matches current page URL against registered site templates (URL patterns, regex, domain matching)
- `template-manager.js`: Loads and manages both built-in and custom site templates from Chrome storage
- `scanner-enhanced.js`: Uses site templates for fast, accurate question scanning when a template is available

### Template System
Templates define site-specific DOM selectors for question detection. Located in `/templates`:
- `wjx.json`: 问卷星 (questionnaire platform)
- `tencent.json`: 腾讯问卷 (Tencent questionnaire)

Templates contain:
- `siteId`, `siteName`, URL patterns
- `selectors.questionContainer`: CSS selector for question containers
- `selectors.questionTypes`: Per-type selectors (single/multiple/fill) with title, option items, inputs

### Answering Flow
1. User clicks "Scan" in side panel
2. `SiteMatcher.matchTemplate()` checks if current site has a template
3. If template exists → `EnhancedScanner.scanWithTemplate()` for fast scanning
4. If no template → AI analyzes page structure via `analyzePageWithAI()`
5. Questions stored in memory, answers fetched one-by-one via AI
6. Answers applied using `applyAnswerDirectly()` with CSS selectors

### Communication
- Side panel ↔ Content script: `chrome.tabs.sendMessage()` / `chrome.runtime.onMessage`
- Content script → Background: `chrome.runtime.sendMessage()` for AI API calls
- AI responses parsed from JSON in `parseAIResponse()`

## Development Commands

This is a Chrome Extension - no build step required. To test:
1. Open `chrome://extensions/`
2. Enable "Developer mode"
3. Click "Load unpacked" → select the project folder
4. Make changes → click "Update" on the extension card

## Key Implementation Details

### Question Detection Priority
1. Template-based scanning (if site matches)
2. CSS selector scanning with predefined selectors
3. Heuristic detection (numbered items with options/inputs)

### AI Interaction
- Uses OpenAI-compatible API format
- System prompts vary by mode (`answer` vs `analyze`)
- Single question per API call during answering (not full page)
- Candidate block filtering before sending HTML to reduce token usage

### Selector Generation
`EnhancedScanner._generateSelector()` priority:
1. ID selector (`#elementId`)
2. Name attribute (`input[name="..."][type="..."]`)
3. Data attributes (`[data-id="..."]`)
4. Class + nth-child (`.className:nth-child(n)`)
5. Full path fallback

## File Structure
```
├── manifest.json          # Extension manifest (MV3)
├── background.js          # Service worker for AI API calls
├── content.js            # Main content script
├── content.css           # Styles injected into pages
├── popup.html/js/css     # Side panel UI
├── template-manager.html/js/css  # Template management UI
├── modules/
│   ├── site-matcher.js   # URL-to-template matching
│   ├── template-manager.js
│   └── scanner-enhanced.js
└── templates/
    ├── wjx.json          # 问卷星 template
    └── tencent.json      # 腾讯问卷 template
```
