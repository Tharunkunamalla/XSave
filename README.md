# XSave - Twitter (X) Video Downloader Chrome Extension

XSave is a lightweight, modern, and beautiful Chrome Extension built using **Manifest V3** that allows you to easily download videos and GIFs from Twitter/X posts directly in your browser. 

The extension resolves high-quality direct MP4 links, offers multiple quality resolutions, supports custom naming templates, keeps track of your recent downloads, and handles errors with fallback download channels.

---

## Features

- **Right-Click Context Menu**: Download videos instantly by right-clicking tweet links or post page backgrounds. Displays status notifications for analysis and download state.
- **Auto-Detect Active Tweet**: Automatically extracts the tweet URL and runs analysis when you open the extension while browsing a specific tweet status page on `x.com` or `twitter.com`.
- **Active Feed Scanning**: When opened on a feed page (like the home timeline), the extension automatically scans the screen using a lightweight injected script to find and load the closest visible tweet containing a video or GIF.
- **Custom Filename Templates**: Configure downloaded MP4 filenames in the options panel with dynamic tags like `[username]`, `[tweet_id]`, `[date]`, and `[quality]` accompanied by an interactive live preview.
- **Recent Downloads History**: Track the single most recently completed extension download directly in the popup UI, with a shortcut button to reveal the file in your OS folder explorer and a utility to clear download history.
- **Cobalt Fallback Button**: Offers a quick shortcut to copy the tweet URL and open Cobalt.tools for private, deleted, or age-restricted tweets where unauthenticated API requests are blocked.
- **Manual DevTools Guide**: Includes a toggleable step-by-step developer tools guide showing how to manually sniff and extract MP4 media streams from the browser's Network tab if automated routes fail.
- **Easy Paste & Clear**: Paste links directly from your clipboard or clear them with a single click using a dedicated smart action button.
- **Multiple Resolutions**: Fetches and lists all available resolutions (e.g. `1080p`, `720p`, `480p`, `360p`) and bitrates, sorting them from highest to lowest.
- **Preview Card**: Displays the video's thumbnail, the post author's avatar, display name, handle, and tweet text so you can confirm what you are downloading.
- **Save As Dialog**: Triggers Chrome's native download manager with a file location dialog, letting you choose the target folder and name the file.
- **Background Service Worker**: Delegates downloads to a background worker to ensure the download finishes even if the extension popup is closed during the process.
- **Local Caching**: Caches parsed syndication responses locally (up to 10 entries, expires in 10 minutes) using `chrome.storage.local` to minimize redundant API calls.
- **Premium Aesthetics**: Features a sleek glassmorphic dark interface with Outfit typography, elegant hover states, glowing borders, and micro-animations.

---

## Installation Guide (Developer Mode)

Since this extension is in active development, you can load it as an unpacked extension:

1. **Download/Clone the Repository**:
   ```bash
   git clone https://github.com/Tharunkunamalla/Twitter-video-downloaderr.git
   ```
2. **Open Extensions Page**:
   Open Google Chrome and navigate to `chrome://extensions/`.
3. **Enable Developer Mode**:
   Toggle the **Developer mode** switch in the top-right corner.
4. **Load Unpacked**:
   - Click the **Load unpacked** button in the top-left corner.
   - Select the `twitter-video-downloader` folder (containing the `manifest.json` file) from your local computer.
5. **Pin the Extension**:
   Click the puzzle icon in Chrome's toolbar and pin **XSave** for easy access.

---

## How to Use

XSave is designed to be simple and intuitive. You can use it in three ways:

### Method 1: Auto-Detect Active Tweet Video
1. Open Twitter/X in your browser and click on a tweet post that contains a video or GIF.
2. Click on the **XSave** extension icon in your browser toolbar.
3. The extension will automatically detect the tweet URL, fetch the video details, and load the available quality options in the popup interface.
4. Select your preferred resolution from the dropdown menu and click **Download MP4**.
5. Choose where to save the file in the dialog prompt.

### Method 2: Manual Link Download
1. Copy the link of any public tweet containing a video or GIF.
2. Click on the **XSave** extension icon in your browser toolbar.
3. Paste the URL inside the text field (or click the **Clipboard** paste shortcut button on the right side of the input field).
4. Click the **Analyze Video** button.
5. Choose your video resolution and click **Download MP4**.

### Method 3: Right-Click Context Menu Download
1. Navigate to X/Twitter and locate any post with a video or GIF.
2. Right-click on the tweet's timestamp link (or right-click the background if you are viewing the specific tweet's status page).
3. Select **Download video with XSave** from the context menu.
4. A system notification will appear confirming that the extension is analyzing the tweet. Once verified, another notification will signal the start of the download, opening Chrome's native "Save As" file dialog.

### Settings Customization
1. Open the XSave popup and click the gear/settings icon in the top right (or right-click the extension icon and select **Options**).
2. Set your custom file naming format using the template box. You can click on the tags (`[username]`, `[tweet_id]`, `[date]`, `[quality]`) to insert them at your cursor.
3. Enable or disable on-page injection options.
4. Click **Save Settings** to persist your preferences.

---

## File Structure

```text
twitter-video-downloader/
├── manifest.json      # Extension configuration & permissions (Manifest V3)
├── background.js      # Background service worker (handles context menus & downloads)
├── popup.html         # Extension popup user interface layout
├── popup.css          # Premium glassmorphic styling for the popup UI
├── popup.js           # Main controller logic for popup, DOM injection & interaction
├── options.html       # Extension settings/options page user interface layout
├── options.css        # Premium styling for the options configuration page
├── options.js         # Settings logic (handles file naming templates & option storage)
├── utils.js           # Modular helper functions (URL validation, API signatures, caching, etc.)
├── README.md          # Project documentation and guide
└── icons/             # Custom extension asset icons
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## How It Works Under The Hood

XSave works client-side and does not send any personal data or credentials to external tracking servers:

1. **URL Validation**: When a tweet URL is provided, the extension validates the pattern and extracts the unique 19-digit numerical `Tweet ID`.
2. **API Token Calculation**: The extension computes a dynamic authentication token using a mathematical mapping:
   $$\text{Token} = \left(\frac{\text{TweetID}}{10^{15}} \times \pi\right).toString(36).replace(/(0+|\.)/g, '')$$
3. **Syndication Query**: It queries Twitter/X's public unauthenticated syndication API (`https://cdn.syndication.twimg.com/tweet-result?id=TWEET_ID&token=TOKEN`).
4. **Media Extraction**: The response is parsed to look for attachments marked as `video` or `animated_gif`. It reads the `variants` list containing available MP4 formats, bitrates, and dimensions.
5. **Caching**: Resolved tweet data is cached locally for 10 minutes (up to 10 entries) to speed up sequential popup opens and save network requests.
6. **Delegated Download**: Initiates downloading using the Chrome Extensions API via a background channel to prevent download cancelation due to the popup closing:
   ```javascript
   chrome.downloads.download({
     url: selectedVideoUrl,
     filename: filename, // Resolved template: e.g. x-SpaceX-1725940381048-720p.mp4
     saveAs: true // Opens the "Save As" file picker dialog
   });
   ```

---

## Requirements & Support

- **Browser**: Google Chrome, Microsoft Edge, Brave, Comet, Opera, or any Chromium-based browser.
- **Platform support**: Works for all public Twitter/X video and GIF posts. Note that private or age-restricted posts may block access due to the platform's security mechanisms.

---

## Contact & Support

If you have any questions, encounter any issues, or want to suggest new features, feel free to reach out:

- **Developer**: Tharun Kunamalla
- **GitHub**: [Tharunkunamalla](https://github.com/Tharunkunamalla)
- **Project Repository**: [Twitter-video-downloaderr](https://github.com/Tharunkunamalla/Twitter-video-downloaderr)
- **For more details**: Contact me directly through my GitHub profile or create an issue in the repository.

---

## License

This project is open-source and available under the [MIT License](LICENSE).
