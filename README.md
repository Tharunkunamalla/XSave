# XSave - Twitter (X) Video Downloader Chrome Extension

XSave is a lightweight, modern, and beautiful Chrome Extension built using **Manifest V3** that allows you to easily download videos and GIFs from Twitter/X posts directly in your browser. 

The extension resolves high-quality direct MP4 links, offers multiple quality resolutions, and prompts you to choose exactly where to save your download on your system using the native "Save As" file picker.

---

## Features

- **Right-Click Context Menu**: Download videos instantly by right-clicking tweet links or post page backgrounds. Displays status notifications for analysis and download state.
- **Auto-Detect Active Tweet**: When you open the extension while browsing a tweet on `x.com` or `twitter.com`, it automatically extracts the URL and analyzes it.
- **Easy Paste & Clear**: paste links directly from your clipboard or clear them with a single click using a dedicated smart action button.
- **Multiple Qualities**: Fetches and lists all available resolutions (e.g. `720p`, `480p`, `360p`) and bitrates.
- **Preview Card**: Displays the video's thumbnail, the post author's avatar, display name, handle, and tweet text so you can confirm what you are downloading.
- **Save As Dialog**: Triggers Chrome's native download manager with a file location dialog, letting you choose the target folder and name the file.
- **Premium Aesthetics**: Features a sleek glassmorphic dark interface with elegant glowing borders, smooth micro-animations, and animated status badges.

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
   Click the puzzle icon in Chrome's toolbar and pin **XSave (X/Twitter Video Downloader)** for easy access.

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

---

## File Structure

```text
twitter-video-downloader/
├── manifest.json      # Extension config & host permissions
├── popup.html         # Popup user interface structural layout
├── popup.css          # Premium stylesheet (glassmorphism, dark-mode, alerts)
├── popup.js           # Core downloader & API resolver script
├── README.md          # Project documentation
└── icons/             # Custom extension assets
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## How It Works Under The Hood

XSave works client-side and does not send any personal data or credentials to external tracking servers:

1. **URL Validation**: When a tweet URL is provided, the extension validates the pattern and extracts the unique 19-digit numerical `Tweet ID`.
2. **API Token Calculation**: The extension computes a dynamic authentication token using a mathematical mapping:
   $$\text{Token} = \left(\frac{\text{TweetID}}{10^{15}} \times \pi\right).toString(36).replace(/[0.]/g, '')$$
3. **Syndication Query**: It queries Twitter/X's public unauthenticated syndication API (`https://cdn.syndication.twimg.com/tweet-result?id=TWEET_ID&token=TOKEN`).
4. **Media Extraction**: The response is parsed to look for attachments marked as `video` or `animated_gif`. It reads the `variants` list containing available MP4 formats, bitrates, and dimensions.
5. **Native Download**: Initiates downloading using the Chrome Extensions API:
   ```javascript
   chrome.downloads.download({
     url: selectedVideoUrl,
     filename: `x-${screenName}-${id}.mp4`,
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
