# Chat Memo Updates - Product Improvements

> Release notes for the Chat Memo desktop app and browser extension.

- Canonical: https://chatmemo.ai/en/updates

## Desktop App

### v1.0.20 (December 26, 2026)

- Fixed an issue that prevented some Antigravity and Grok Bot conversations and messages from being saved.
- Fixed an issue that prevented some ChatGPT conversations from being imported.
- Improved how images appear in Codex replies. You can now open the original image through a local file link.
- Made cross-AI connections more reliable, improved reconnection after network interruptions and switching between computers, and reduced background network traffic.

### v1.0.19 (December 22, 2026)

- Sign in with Google in one click. If you used to get codes in Gmail, use the same Google Account to access your existing account.
- Fixed an issue that prevented Chat Memo from detecting some Grok Bot conversations on Windows.

### v1.0.18 (December 16, 2026)

- **Automatic system proxy support**: Sign-in, remote AI interop, and Grok Bot sync now follow your system proxy, just like your browser.
- **Antigravity syncs Gemini Code mode chats**: Antigravity backup now also syncs conversations from Gemini Code mode.
- **Steadier saving and extension reconnects**: If an individual chat fails to read, other chats keep saving normally. Browser extension reconnects are steadier, and topbar status tips are clearer.

### v1.0.17 (December 4, 2026)

- **More reliable local storage, faster backups and imports**: Improved how local data is read and written. The app now recovers automatically from unexpected exits, index corruption, or temporarily locked files without affecting saved conversations, while bulk backups and history imports finish faster. Also includes several minor bug fixes.

### v1.0.16 (December 2, 2026)

- Bug fixes.

### v1.0.15 (November 29, 2026)

- **Import your ChatGPT and Gemini history**: Import chat history from an official ChatGPT ZIP or a Google Takeout ZIP with Gemini activity in JSON format. Gemini import results show how many messages were skipped because their conversation could not be identified.
- **Find messages by attachment name**: Search for an attachment by its original filename or find its message with Recall. Images, videos and files appear in the order they were sent. Known filenames stay visible when the original is missing.
- **Read formulas in imported DeepSeek chats**: Formulas now render in imported DeepSeek chats. Reopen a previously imported chat to see the fix.
- **Resume interrupted local backups**: Large local backups save one chat at a time and can resume after an interruption. ZCode skips unchanged chats when syncing automatically.

### v1.0.14 (November 26, 2026)

- **Save ChatGPT and Gemini web chats with images and formatting**: New ChatGPT and Gemini chats on the web now keep images and formulas in their original layout.
- Gemini on the web can read conversation text through MCP again
- Import larger ZIP exports from DeepSeek on the web

### v1.0.13 (November 23, 2026)

- **Back up your Antigravity chats and use them across AI tools.**: Chat Memo can now automatically save conversations from both the Antigravity desktop app and the agy command line.
- **Downloads just got faster in mainland China.**: The website and newer versions of the desktop app now use a local mirror when one is available. On a fast connection, you can download an update in seconds.

### v1.0.12 (November 23, 2026)

- **Back up Antigravity conversations**: Enable Antigravity backup in Connections to search and read conversations and side questions. Pro users can also query Chat Memo from Antigravity.
- **Choose sources for remote memory queries**: Remote AI tools now show sources grouped by your desktop when you query saved memories.
- **Update downloads and restarts**: Retry a download after switching networks, or use the website if it takes over a minute or fails. Fixed a Mac update restart that could hang after opening the tray.

### v1.0.11 (November 19, 2026)

- **Import your web chat history**: Import your DeepSeek web chat history from the Connections page. More platforms are on the way.
- The browser extension saves images and formulas in DeepSeek chats
- New guide to connecting Gemini with Chat Memo

### v1.0.10 (November 16, 2026)

- Added dark appearance. Choose System, Light, or Dark in Settings.
- Open the update dialog from the system notification when an update is ready. Release notes follow the app language.
- Simplified Grok Bot history sync to make the result and unsaved images easier to see.
- Turn off automatic saving for offline sources. The activity chart legend now summarizes the selected date range.
- Fixed an issue where an unresponsive diagnostic log could prevent the app from quitting.

### v1.0.9 (November 13, 2026)

- **Back up Grok Bot chats**: Grok Bot conversations can now be backed up, with an option to authorize a history sync.
- **International payments**: International payments are now available. Feel free to recommend Chat Memo to friends overseas.
- **Redeem codes for Pro**: Redeem codes in the app to add time to your Pro plan.
- **Claude web setup guide**: Added setup instructions for Claude on the web.
- **Launch at login**: Added launch at login so conversation saving resumes automatically after a restart.
- **Clearer guidance and support**: Improved update, sign-in, and Pro messages, and refined the Contact support page.

### v1.0.8 (November 9, 2026)

A guide to cross-AI context and improvements to conversation display.

- **Cross-AI context guide**: Added a guide to sharing context across AIs, with more detailed setup steps for Manus, ChatGPT, and Grok Bot.
- **Claude Code conversation display**: Improved Claude Code parsing for more complete display of images and file references.
- **Resync a conversation**: If a conversation looks incorrectly formatted, click “⋯” in the top-right corner of its details page and select “Resync this conversation”.

### v1.0.7 (November 7, 2026)

More complete backups and smoother browsing.

- **Conversation backups and content display**: Improved backups from Codex, DeepSeek and other sources, with more complete display of images, videos and file references.
- **Smoother browsing**: Opening and scrolling through records is smoother when you have many conversations.
- **Visible backup status**: The refresh icon in the top-right corner keeps spinning during backup to show that it is in progress.
- **Clearer connection guidance**: When the browser extension fails to connect, clearer messages explain the cause and what to do next.
- **Purchase again after a refund**: Fixed an issue that prevented another purchase after a refund.

### v1.0.6 (November 5, 2026)

The Chat Memo desktop app is officially available.

- **Automatic conversation backup**: Automatically back up conversations from connected desktop agents and web AI services.
- **Continue with another AI**: Carry context between AI services so you can pick up the same conversation with another AI.
- **Conversations stored locally**: Chat Memo stores your conversation backups on your own computer.
- **Search in seconds and recall the right context**: Find past conversations by keyword and let AI recall the relevant excerpts when needed.

## Browser Extension

### v2.2.2 (December 27, 2026)

- Fixed an issue that prevented conversations in ChatGPT’s Codex mode from saving automatically.

### v2.2.1 (December 22, 2026)

Refresh open chat tabs after updating. To save older messages, reopen the chat and scroll up.

- **Auto-save works again for new chats on affected sites**: After a change to the Gemini website, some conversations stopped saving. New chats and reopened conversations now save automatically.
- **Fewer repeated attempts to reconnect to the desktop app**: When the desktop app is unavailable, the extension gradually waits longer between connection attempts.

### v2.2.0 (December 4, 2026)

Chat Memo now syncs full formatting, equations, and images in real time across every supported AI platform, with full dark mode support.

- **Real-time full formatting and image sync across all AI platforms**: Chat Memo now syncs full formatting in real time across every supported AI platform—ChatGPT, Claude, DeepSeek, Gemini, Doubao, Kimi, Qianwen (including Qianwen Go), and Yuanbao. Layouts, tables, code, equations, and images are saved as they appear on the web with synced conversation titles, and reopening older chats automatically fills in formatting and images. Quite possibly the best tool on the planet for saving web AI chat formatting.
- **Full dark mode support**: The extension and floating status tag now support dark mode, matching Chat Memo Desktop. It follows your system appearance by default, and you can switch between Light and Dark anytime under Settings → Appearance.

### v2.1.2 (November 25, 2026)

- **Save images, equations and formatting in ChatGPT and Gemini web chats**: Chat Memo now automatically saves new ChatGPT and Gemini web chats with their formatting. Images stay where they appeared, equations remain readable, tables keep their rows and columns, and code keeps its indentation. Over the next month, we’ll bring image and formatting support to more AI platforms. We want Chat Memo to be the best browser extension in the world for saving AI chats as they appear on the web.

### v2.1.1 (November 23, 2026)

- **Fixed desktop pairing from the sidebar on ChatGPT**: When signed in to ChatGPT, clicking Pair in the extension sidebar now opens Chat Memo Desktop so you can continue pairing.

### v2.1.0 (November 19, 2026)

- **Web chat sync now saves tables and images**: Bold text, tables, code, and images the extension can access are now saved automatically! We’ve started with DeepSeek and plan to roll this out to other platforms over the next month or two. Want to update a saved chat? Open the original conversation and keep chatting, or scroll to the part you want to update. The extension updates the messages it reads again in the existing record.
- **Back up your extension’s chats in real time with Chat Memo Desktop**: Chat Memo Desktop is here. Connect the extension to the desktop app and your web chats are automatically backed up to a folder on your computer. With Pro, you can connect chats from the web and desktop AI agents, then switch to another AI mid-conversation and pick up where you left off.
- **Import conversations exported from web AI services**: Start by importing an official DeepSeek export into the desktop app to recover conversations from before you used the extension. The extension saves new messages automatically, and you can view and search both old and new conversations in the desktop app.

### v2.0.0 (November 5, 2026)

A redesigned interface and a connection to Chat Memo Desktop. Switch AIs and keep the conversation going.

- **A redesigned interface**: A refreshed sidebar and floating save-status indicator make it easier to browse chats and manage connections.
- **Connect to Chat Memo Desktop**: Back up chats to your computer so your connected AIs can find and use them. Switch AIs and pick up where you left off.
- **More reliable saving**: Fixes and improvements to chat saving, save confirmations, recovery after interrupted upgrades, and desktop downloads. Newly captured chats include only your messages and AI response text.
- **Google AI Mode capture paused**: Capturing new Google AI Mode chats is temporarily disabled. Existing records remain available to view and export.

### v1.5.3 (October 19, 2026)

Restores saving after Claude's website redesign and adds support for Claude Code on the web.

- **Restore Claude saving**: Conversations stopped saving after Claude's recent website redesign. Chat Memo now supports the new layout.
- **Claude Code on the web support**: Sessions on claude.ai/code are now saved automatically. Only your prompts and Claude's text replies are saved, not tool calls or code changes.

### v1.5.2 (September 30, 2026)

Adds support for ChatGPT dot and Claude Cowork, and fixes saving on the redesigned ChatGPT website and an auto-save startup failure in some browsers.

- **Restore ChatGPT saving**: Conversations stopped saving after ChatGPT's recent website redesign. Chat Memo now supports the new layout, and switching conversations in the same tab saves each one to its own record. Conversations missed during this period resume saving when you reopen them.
- **Fix auto-save not starting in some browsers**: In some browsers, version 1.5.0 failed to start, so nothing was saved on any platform. This is now fixed.
- **Fix missing Claude replies**: Claude replies that included web search, tool use, or thinking could be dropped entirely. They are now saved.
- **Claude Cowork support**: Conversations in Claude Cowork are now saved automatically.
- **ChatGPT dot support**: Your conversations with ChatGPT dot are now saved automatically.

### v1.5.1 (September 29, 2026)

Fixes saving on the redesigned ChatGPT website and an auto-save startup failure in some browsers, and adds Claude Cowork support.

- **Restore ChatGPT saving**: Conversations stopped saving after ChatGPT's recent website redesign. Chat Memo now supports the new layout, and switching conversations in the same tab saves each one to its own record. Conversations missed during this period resume saving when you reopen them.
- **Fix auto-save not starting in some browsers**: In some browsers, version 1.5.0 failed to start, so nothing was saved on any platform. This is now fixed.
- **Fix missing Claude replies**: Claude replies that included web search, tool use, or thinking could be dropped entirely. They are now saved.
- **Claude Cowork support**: Conversations in Claude Cowork are now saved automatically.

### v1.5.0 (September 25, 2026)

Adds Japanese and Spanish interfaces and per-platform auto-save controls, with better narrow-sidebar layouts and conversation saving.

- **Japanese and Spanish interfaces**: When Chrome's interface language is Japanese or Spanish, Chat Memo displays its interface in that language. Saved conversation text stays unchanged; unsupported interface languages fall back to English.
- **Per-platform auto-save controls**: Pause or enable auto-save for each of the nine platforms in Platform settings. Turning off the main switch pauses all platforms while preserving their individual choices; the floating capsule still shows the paused state.
- **Clearer current-conversation status**: The library marks the record matching the current page and shows when auto-save is paused. If multiple local records match a conversation, you can review them; existing copies are not automatically merged or deleted.
- **Better narrow-sidebar layout and mixed-language reading**: Search, multi-select, export, and date filters adapt to narrower sidebars, while titles and content with mixed scripts render more consistently.
- **Improve Google AI Mode saving**: Matches local records by conversation content to reduce duplicates caused by changing source links. Distinct content branches are saved separately while the original record remains.
- **Fix save targeting when switching Gemini conversations**: Fixes a case where switching Gemini conversations in the same tab could write content from the previous conversation into the new record.

### v1.4.3 (September 11, 2026)

Adds automatic saving for Google AI Mode, fixes missed ChatGPT link messages and newer Tencent Yuanbao replies, and keeps deletion state consistent across pages.

- **Google AI Mode support**: Google AI Mode conversations can now be saved automatically in Chat Memo, filtered, exported, and reopened.
- **Fix missed conversation content**: Fixes missing ChatGPT user messages containing links and newer Tencent Yuanbao deep-search replies.
- **More consistent deletion state**: After deleting or clearing records, open sidebars return to the library and the currently open source page no longer immediately recreates deleted entries.

### v1.4.0 (September 8, 2026)

More reliable AI conversation capture, with better protection for your saved data. Comprehensive fixes for saving issues on ChatGPT, Doubao, and other platforms. If an existing conversation no longer saves automatically after updating, delete its record in Chat Memo and try again.

- **Major saving fixes**: Fixed syncing issues on Doubao, ChatGPT, and other platforms. If an existing conversation previously failed to save or no longer syncs, delete its record in Chat Memo and capture it again.
- **Website deletions no longer sync**: To improve sync stability, manually deleting messages on a website no longer deletes them in Chat Memo.
- **Auto-save for all capture**: Manual saving has been removed. You can still pause auto-save in Settings.
- **Data backups and upgrade notes**: This upgrade includes a data migration. Chat Memo automatically retains a local snapshot before migration. After upgrading from 1.3.3, you can download your pre-upgrade data snapshot and Markdown documents from Settings → Data Backup.

### v1.3.3 (June 16, 2026)

Strengthened local data durability to further reduce the risk of saved conversations being cleared.

- **Stronger Data Durability**: Requests persistent storage and removes storage quota limits for locally saved conversations, exempting them from automatic eviction under browser storage pressure. All data still stays 100% on your device.

### v1.3.2 (June 16, 2026)

Fixed an issue where Doubao AI replies could not be synced.

- **Doubao AI Reply Sync Fix**: Doubao changed the page structure of AI replies, causing only user messages to sync while AI replies were lost. Re-adapted so AI replies save correctly again.

### v1.3.1 (April 13, 2026)

Fixed Doubao adapter issues and improved copy success feedback.

- **Doubao Adapter Fix**: Fixed conversation saving failures caused by Doubao removing the data-testid attribute in a frontend update by switching to more stable semantic business attributes
- **Copy Experience Improvement**: Fixed missing success feedback after copying conversations in some browser environments

### v1.3.0 (March 22, 2026)

Added Qwen platform support, fixed DeepSeek and Gemini adapter issues, improved data loading reliability.

- **Qwen Platform Support**: Support automatic saving for Qwen AI chat platform, using stable semantic selectors for long-term compatibility
- **DeepSeek Adapter Fix**: Fixed conversation auto-save failure caused by DeepSeek page structure update
- **Gemini Adapter Fix**: Fixed user messages in Gemini Chinese environment being prefixed with extra accessibility text
- **Data Loading Reliability Improvement**: A single corrupted record no longer causes all conversations to fail loading; corrupted conversations show a warning instead of blank

### v1.2.0 (December 25, 2025)

Christmas surprise! Added Kimi platform support, floating tag visual upgrade, major browser compatibility improvements, plus smart guidance to help you get started!

- **Kimi Platform Support**: Now you can automatically save Kimi conversation records, with more comprehensive AI platform support
- **Floating Tag Redesigned**: Redesigned floating tag visuals for a more refined look and smoother interaction experience
- **Major Browser Compatibility Improvement**: Now the extension interface works properly in any browser including Dia, Quark, and more
- **Smart Usage Guide**: When clicking the extension on browser internal pages, a branded guide popup appears to help you get started

### v1.1.2 (November 29, 2025)

Added Kimi platform support, fixed Doubao platform issues, and greatly improved browser compatibility for seamless use in any browser!

- **New AI Platform Support**: Added support for Kimi platform, now you can automatically save Kimi conversation records
- **Doubao Platform Fix**: Fixed message saving failure issue on Doubao platform, ensuring all conversations are reliably saved
- **Major Browser Compatibility Improvement**: Major compatibility optimization: Now the extension interface works properly in any browser including Dia, Quark, and more

### v1.1.0 (August 12, 2025)

Added support for Doubao and Claude platforms, optimized reading experience with long message collapsing, and fixed export and conversation timing issues

- **We support new AI platforms**: Now you can automatically save conversation records in Doubao and Claude, two mainstream AI platforms
- **Long Message Collapsing, Optimized Reading Experience**: Long conversations in detail pages will be collapsed for better reading experience and page performance
- **Export Feature Optimization**: Optimized export-related styling and internationalization issues for better user experience
- **Conversation Timestamp Fix**: Fixed issue where re-entering saved conversation source pages would change recent conversation timestamps

### v1.0.10 (July 24, 2025)

Added filtering and multi-select export features, optimized floating tag experience, and resolved several important issues to improve plugin stability and internationalization support!

- **Filtering and Multi-select Export Feature**: Now you can filter conversations by platform and time range; and multi-select conversations for export as needed
- **Floating Tag Edge Auto-hide**: When dragging the floating tag near screen edges, visual guidance prompts appear, and the tag will semi-hide at the edge after release
- **UI Display Stability Fix**: Fixed icon display issues in poor international network environments, improving plugin stability
- **Export Filename Encoding Fix**: Extended character support for exported files, added support for Japanese Hiragana, Katakana, and Korean characters, fixed filename encoding issues when Japanese users export zip files
- **Manual Save Mode Fix**: Prevent automatic saving from being triggered when refreshing the page in manual save mode

### v1.0.9 (July 6, 2025)

Optimized record management experience. You can now edit titles directly in the list, and enhanced data persistence to keep your chat records safer!

- **Direct List Editing**: You can now edit titles directly in the record list
- **Interaction Optimization**: Optimized interactions for record cards and detail pages
- **Enhanced Data Persistence**: Enhanced data persistence: prevents data from being automatically cleared by the browser

### v1.0.8 (July 3, 2025)

Thanks to user @James' suggestion, the feature to merge and export chat records into a single file is here, making it convenient for everyone to interact with AI platforms 🥰

- **Export Feature**: Added 'merge into one document' export feature for convenient AI platform conversations

### v1.0.7 (July 2, 2025)

Floating-label wording and Gemini platform enhancements. No more worries about Gemini conversation records not being saved in multi-user scenarios! Thanks to users @William and LUCIFER for their feedback 🙌

- **Floating Label Wording**: Fixed floating label text from 'Auto Memorizing' to 'Auto Memory' to prevent misunderstanding
- **Gemini Platform Enhancement**: Added support for `/*/*/app/*` and `/*/*/gem/*/*` URL formats

### v1.0.6 (July 1, 2025)

Added first-time installation guide feature to help you get started quickly~

- **Installation Guide**: Added feature to show guide webpage when first downloading and installing

### v1.0.5 (June 30, 2025)

Chat Memo's first public release version, hope everyone enjoys using it!

- **Keyword Search Feature**: Added powerful keyword search functionality to quickly find content across all conversation records
- **Gemini Platform Fix**: Fixed Gemini platform issues, ensuring message records won't be lost after page refresh
- **Brand Rename**: Product name officially updated to "Chat Memo" to better reflect its core value
- **Official Website Entry**: Added official website entry
- **UI Optimization**: Optimized UI details
