# Signal for Chrome

1. Open chrome://extensions in Chrome 116 or newer and enable Developer mode.
2. Choose **Load unpacked** and select this folder, or the extracted contents of the ZIP downloaded from Signal.
3. Select Signal from Chrome’s Extensions menu beside a coding problem. On LeetCode, the extension uses temporary activeTab access to suggest a title from the problem URL. You can type any title.
4. Choose a duration and start a round. Use the hints and write down your approach and test results. End the round to review your notes.

Written practice runs locally. The panel saves notes for the current window so you can close and reopen the panel. Clear a round from its review. The extension reads no editor content.

For voice, expand **Open the voice companion** and enter your Signal site’s HTTPS address or run Signal at http://localhost:3000. Choose a compact window or tab. This starts a separate web session with the detected problem slug. Configure ElevenLabs on the Signal server.

After editing the extension, run npm run package:chrome at the repository root to rebuild the download with zip.
