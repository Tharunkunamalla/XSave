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

// URL Parser
function getTweetId(url) {
  const match = url.match(/https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[a-zA-Z0-9_]+\/status\/(\d+)/i);
  return match ? match[1] : null;
}

// Token computation for Syndication API
function getToken(id) {
  return ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '');
}

// Video metadata extractor
function extractVideos(data) {
  const videos = [];
  
  // 1. mediaDetails check
  if (data.mediaDetails && Array.isArray(data.mediaDetails)) {
    for (const media of data.mediaDetails) {
      if (media.type === 'video' || media.type === 'animated_gif') {
        const videoInfo = media.video_info || media.videoInfo;
        if (videoInfo && videoInfo.variants) {
          for (const variant of videoInfo.variants) {
            const type = variant.content_type || variant.contentType;
            const url = variant.url || variant.src;
            if (type === 'video/mp4' && url) {
              videos.push({
                url: url,
                bitrate: variant.bitrate || 0
              });
            }
          }
        }
      }
    }
  }
  
  // 2. Fallback check top-level video object
  if (data.video) {
    const video = data.video;
    if (video.variants && Array.isArray(video.variants)) {
      for (const variant of video.variants) {
        const type = variant.content_type || variant.contentType || variant.type;
        const url = variant.url || variant.src;
        if ((type === 'video/mp4' || type?.includes('mp4')) && url) {
          videos.push({
            url: url,
            bitrate: variant.bitrate || 0
          });
        }
      }
    } else if (video.url || video.src) {
      videos.push({
        url: video.url || video.src,
        bitrate: 0
      });
    }
  }

  // Deduplicate and sort by bitrate desc
  const uniqueVideos = [];
  const urlsSeen = new Set();
  for (const v of videos) {
    if (!urlsSeen.has(v.url)) {
      urlsSeen.add(v.url);
      uniqueVideos.push(v);
    }
  }
  uniqueVideos.sort((a, b) => b.bitrate - a.bitrate);
  return uniqueVideos;
}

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

// Helper to format date for filename: YYYY-MM-DD
function getFormattedDate() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

// Helper to get a clean quality label (e.g. 720p)
function getCleanResolution(url) {
  const match = url.match(/\/vid\/(\d+x\d+)\//);
  if (match) {
    const res = match[1];
    const parts = res.split('x');
    const minDim = Math.min(parseInt(parts[0]), parseInt(parts[1]));
    return `${minDim}p`;
  }
  return 'MP4';
}

// Resolve custom filename based on template
function resolveFilename(template, username, tweetId, quality) {
  let filename = template || 'x-[username]-[tweet_id]';
  filename = filename.replace(/\[username\]/g, username || 'twitter');
  filename = filename.replace(/\[tweet_id\]/g, tweetId || '');
  filename = filename.replace(/\[date\]/g, getFormattedDate());
  filename = filename.replace(/\[quality\]/g, quality || '');
  
  // Sanitize for file system rules
  filename = filename.replace(/[\\/:*?"<>|]/g, '_');
  return filename + '.mp4';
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
    showNotification("XSave Download Error", err.message || "Could not complete the process.", true);
  }
}
