# Signal Coding Companion extension

This Manifest V3 prototype recognizes a LeetCode problem URL and opens a Signal companion round in a new tab. It does not read the LeetCode page or extract its prompt. The user shares any problem statement, code, or test output with Signal.

## Load locally

1. Start Signal at `http://localhost:3000`.
2. Open `chrome://extensions` and enable Developer mode.
3. Choose **Load unpacked** and select this `extension` folder.
4. Open a LeetCode problem and choose the Signal toolbar icon.
5. Choose **Start mock interview**. The companion opens as a Signal tab next to the LeetCode problem.

The extension declares `activeTab` and `sidePanel`. It reads the active tab URL after the user opens the panel, to identify the LeetCode problem slug. It does not inject scripts or read page content. Configure Signal’s voice credentials in its own server environment to connect Sam. Voice remains muted until the user holds the talk button unless hands-free is enabled.

The full Signal companion route can also be used without the extension at `/companion`.
