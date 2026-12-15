# Signal for Chrome

1. Open chrome://extensions in Chrome 116 or newer and enable Developer mode.
2. Choose **Load unpacked** and select this folder, or the extracted contents of the ZIP downloaded from Signal.
3. Reload your LeetCode problem page. A small **Sam** button appears near the bottom right. Drag it to move it. The extension adds controls without reading the editor DOM.
4. For live voice, click **Sam**, choose **Connect Sam**, then **Share tab with Sam**. Select the same LeetCode tab. The voice window stays open behind the browser. Click the widget to return to voice controls. During voice, × ends the round and opens the review.
5. For the optional written notebook, open Signal from Chrome’s Extensions menu. Choose a duration and start a written round.

Written practice runs locally. The panel saves notes for the current window so you can close and reopen the panel. Clear a round from its review. Live commentary reads visible text only after you start sharing.

The widget, side panel and snapshot preview use the site packaged with this build. Check the address under **Signal settings & voice** before sharing. For a different host, install the ZIP downloaded from that site. Existing custom addresses are ignored.

Run `npm run package:chrome` to rebuild the download. Local builds use http://localhost:3000 by default. Hosted builds use SIGNAL_ORIGIN or the Vercel production URL. Loading the source directory directly always selects local development.

## Session review

Choose **End & review** to see timestamped excerpts and a practice exercise. Matching uses keywords in your spoken answers and does not establish correctness. **Save summary** keeps up to 20 problem titles, dates, durations and exercises in this browser. Anyone with access to this browser profile may be able to read local storage. Open **Saved on this browser** before connecting to remove entries. Closing the popup directly discards unsaved work.

## Tab review

Start a round, choose **Share a Chrome tab**, then select the tab containing your practice problem. **Preview snapshot** freezes one frame for inspection. **Send snapshot for feedback** sends that image to the displayed Signal server and OpenAI for a written follow-up. The live feed stays in Chrome. Use **Stop sharing** or end the round to release capture.

Configure the address under **Signal settings & voice**. The server needs OPENAI_API_KEY and optionally OPENAI_SCREEN_MODEL (default gpt-4.1-mini). The separate voice session receives no screenshots. The panel keeps feedback in memory until you retake or stop sharing.

To update an unpacked installation, replace its files with the new ZIP contents and press Reload on Signal in chrome://extensions.

## Live voice commentary

Choose **Live commentary with Sam** to open the web companion. Start a round, connect Sam, then select **Share tab with Sam** and choose your coding tab. The default reading area is the right half below the top toolbar. Choose the left half or full tab before sharing if needed. Signal recognizes text locally and sends it to ElevenLabs at least 25 seconds apart after edits settle. Any visible text in that region can be included, even after navigation. Keep the tab dedicated to practice. Stop sharing from the companion or Chrome.

The widget confirms updates visually. Edits never request spoken feedback. Sam starts with introductions, waits for your approach and discusses tests when you finish. Say “hold on” for thinking time. Configure the ElevenLabs agent with a 30-second turn timeout, patient turn eagerness and the skip_turn system tool so Sam can wait silently.

Connecting Sam opens your microphone for hands-free conversation. Click **Mic on** or **Muted** in the widget, or press **Option + Shift + M** on Mac (**Alt + Shift + M** on Windows/Linux) to toggle your microphone. The shortcut also works in the companion window. Muting leaves screen sharing active.

Live commentary requires Signal’s ElevenLabs configuration. Screenshots stay in the browser during this mode. Text recognition can miss small characters and punctuation. Zoom in for better results. The separate manual snapshot option uses the OpenAI configuration described above.
