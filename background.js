import { 
  getTweetId, 
  getToken, 
  extractVideos, 
  getCleanResolution, 
  resolveFilename 
} from './utils.js';

// Register Context Menu on Installation
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "download-x-video",
    title: "Download video with XSave",
    contexts: ["page", "link"],
    targetUrlPatterns: [
      "https://twitter.com/*/status/*",
      "https://*.twitter.com/*/status/*",
      "https://x.com/*/status/*",
      "https://*.x.com/*/status/*"
    ]
  });
});

// Listen for Context Menu Clicks
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "download-x-video") {
    const url = info.linkUrl || info.pageUrl || tab?.url;
    if (url) {
      handleDownload(url);
    } else {
      showNotification("Error", "Could not retrieve the Tweet URL.", true);
    }
  }
});



// Custom system notifications for async user feedback
function showNotification(title, message, isError = false) {
  chrome.notifications.create({
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: title,
    message: message,
    priority: isError ? 2 : 1
  });
}



// Download handling logic
async function handleDownload(url) {
  const tweetId = getTweetId(url);
  if (!tweetId) {
    showNotification("Invalid Tweet URL", "The targeted URL is not a valid Twitter/X post.", true);
    return;
  }

  showNotification("XSave", "Analyzing tweet and searching for video...");

  try {
    const token = getToken(tweetId);
    const apiUrl = `https://cdn.syndication.twimg.com/tweet-result?id=${tweetId}&token=${token}`;

    const response = await fetch(apiUrl);
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error("Tweet not found. It might be deleted or private.");
      } else {
        throw new Error(`API error (status: ${response.status})`);
      }
    }

    const data = await response.json();
    if (data.__typename === "TweetTombstone") {
      throw new Error("This post has been deleted or is unavailable.");
    }

    const videos = extractVideos(data);
    if (videos.length === 0) {
      throw new Error("No video or animated GIF found in this post.");
    }

    // Always fetch the highest quality variant
    const bestVideo = videos[0];
    const screenName = data.user?.screen_name || "twitter";
    const cleanRes = getCleanResolution(bestVideo.url);

    // Fetch the filename template from storage
    chrome.storage.sync.get({ filenameTemplate: 'x-[username]-[tweet_id]' }, (settings) => {
      const filename = resolveFilename(settings.filenameTemplate, screenName, tweetId, cleanRes);

      chrome.downloads.download({
        url: bestVideo.url,
        filename: filename,
        saveAs: true
      }, (downloadId) => {
        if (chrome.runtime.lastError) {
          console.error(chrome.runtime.lastError);
          showNotification("Download Failed", "Could not start the file download.", true);
        } else {
          showNotification("Download Started", `Downloading video from @${screenName}...`);
        }
      });
    });

  } catch (err) {
    console.error("XSave background error:", err);
    let errorMessage = err.message || "Could not complete the process.";
    if (err.message.includes("404") || err.message.toLowerCase().includes("not found")) {
      errorMessage = "This post is private, deleted, or contains age-restricted media (API blocked).";
    } else if (err.message.toLowerCase().includes("deleted") || err.message.toLowerCase().includes("unavailable")) {
      errorMessage = "This post is deleted or requires login to view restricted media content.";
    }
    showNotification("XSave Download Error", errorMessage, true);
  }
}

// Listen for messages from popup to trigger background downloads (avoids popup close cancel issues)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'triggerBackgroundDownload') {
    chrome.downloads.download({
      url: message.url,
      filename: message.filename,
      saveAs: true
    }, (downloadId) => {
      if (chrome.runtime.lastError) {
        console.error(chrome.runtime.lastError);
        sendResponse({ success: false, error: chrome.runtime.lastError.message });
      } else {
        sendResponse({ success: true, downloadId: downloadId });
      }
    });
    return true; // Keep sendResponse channel open for async callback
  }
});
