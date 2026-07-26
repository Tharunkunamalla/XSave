import { 
  isTwitterUrl, 
  getTweetId, 
  getToken, 
  extractVideos, 
  getCachedTweet, 
  cacheTweet, 
  getCleanResolution, 
  resolveFilename 
} from './utils.js';

document.addEventListener('DOMContentLoaded', () => {
  const tweetUrlInput = document.getElementById('tweet-url');
  const btnAction = document.getElementById('btn-action');
  const btnFetch = document.getElementById('btn-fetch');
  const btnDownload = document.getElementById('btn-download');
  
  const detectionStatus = document.getElementById('detection-status');
  const statusText = document.getElementById('status-text');
  
  const loader = document.getElementById('loader');
  const errorContainer = document.getElementById('error-container');
  const previewCard = document.getElementById('preview-card');
  
  const authorAvatar = document.getElementById('author-avatar');
  const authorName = document.getElementById('author-name');
  const authorUsername = document.getElementById('author-username');
  const tweetText = document.getElementById('tweet-text');
  const videoThumbnail = document.getElementById('video-thumbnail');
  const qualitySelect = document.getElementById('quality-select');
  const downloadsList = document.getElementById('downloads-list');
  const btnClearHistory = document.getElementById('btn-clear-history');
  const btnSettings = document.getElementById('btn-settings');
  const btnFallbackCobalt = document.getElementById('btn-fallback-cobalt');
  const btnManualToggle = document.getElementById('btn-manual-toggle');
  const manualStepsContent = document.getElementById('manual-steps-content');

  let resolvedVideos = [];
  let tweetDetails = null;
  let userSettings = {
    autoDownload: false,
    filenameTemplate: 'x-[username]-[tweet_id]',
    inPageButton: true
  };

  // Load settings from sync storage, then initialize
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
    chrome.storage.sync.get(userSettings, (settings) => {
      userSettings = settings;
      detectActiveTab();
      loadRecentDownloads();
    });
  } else {
    detectActiveTab();
    loadRecentDownloads();
  }

  // URL Input event listener to change the action button icon (Paste vs Clear)
  tweetUrlInput.addEventListener('input', updateActionButtonIcon);

  // Clear or paste on action button click
  btnAction.addEventListener('click', handleActionButtonClick);

  // Clear history button listener
  btnClearHistory.addEventListener('click', clearDownloadsHistory);

  // Open settings page on settings button click
  if (btnSettings) {
    btnSettings.addEventListener('click', () => {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.openOptionsPage) {
        chrome.runtime.openOptionsPage();
      } else {
        window.open('options.html', '_blank');
      }
    });
  }

  // Open Cobalt fallback page and copy URL to clipboard
  if (btnFallbackCobalt) {
    btnFallbackCobalt.addEventListener('click', async () => {
      const url = tweetUrlInput.value.trim();
      if (url) {
        try {
          await navigator.clipboard.writeText(url);
        } catch (e) {
          console.error('Failed to copy URL to clipboard:', e);
        }
        window.open('https://cobalt.tools/', '_blank');
      }
    });
  }

  // Toggle manual DevTools guide visibility
  if (btnManualToggle && manualStepsContent) {
    btnManualToggle.addEventListener('click', () => {
      const isOpen = !manualStepsContent.classList.contains('hidden');
      if (isOpen) {
        manualStepsContent.classList.add('hidden');
        btnManualToggle.classList.remove('open');
      } else {
        manualStepsContent.classList.remove('hidden');
        btnManualToggle.classList.add('open');
      }
    });
  }

  // Listen for completed downloads to reload list dynamically
  if (typeof chrome !== 'undefined' && chrome.downloads) {
    chrome.downloads.onChanged.addListener((delta) => {
      if (delta.state && delta.state.current === 'complete') {
        loadRecentDownloads();
      }
    });
  }

  // Analyze URL on fetch button click
  btnFetch.addEventListener('click', () => {
    const url = tweetUrlInput.value.trim();
    if (url) {
      analyzeTweet(url);
    } else {
      showError('Input Required', 'Please paste a Twitter/X tweet URL.');
    }
  });

  // Download video on download button click
  btnDownload.addEventListener('click', triggerDownload);

  // Function to update the action button icon based on input state
  function updateActionButtonIcon() {
    const hasValue = tweetUrlInput.value.trim().length > 0;
    if (hasValue) {
      // Clear icon
      btnAction.innerHTML = `
        <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      `;
      btnAction.title = "Clear link";
    } else {
      // Paste icon
      btnAction.innerHTML = `
        <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
          <rect x="8" y="2" width="8" height="4" rx="1" stroke="currentColor" stroke-width="2" stroke-linejoin="round"></rect>
        </svg>
      `;
      btnAction.title = "Paste link";
    }
  }

  // Handle action button click (paste from clipboard or clear input)
  async function handleActionButtonClick() {
    const hasValue = tweetUrlInput.value.trim().length > 0;
    if (hasValue) {
      tweetUrlInput.value = '';
      updateActionButtonIcon();
      hideCardAndErrors();
    } else {
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          tweetUrlInput.value = text;
          updateActionButtonIcon();
          if (isTwitterUrl(text)) {
            analyzeTweet(text);
          }
        }
      } catch (err) {
        console.error('Failed to read clipboard: ', err);
        showStatus('Please paste the URL manually', 'warning');
      }
    }
  }

  // Detect active tab and fill the URL if it's Twitter/X (status or feed)
  function detectActiveTab() {
    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs[0];
        if (tab && tab.url) {
          const url = tab.url;
          if (isTwitterUrl(url)) {
            processDetectedUrl(url);
          } else if (/https?:\/\/(?:www\.)?(?:twitter|x)\.com/i.test(url)) {
            // General Twitter/X feed page - inject script to find visible video tweet
            showStatus('Scanning feed for videos...', 'info');
            if (chrome.scripting) {
              chrome.scripting.executeScript({
                target: { tabId: tab.id },
                func: findActiveTweetUrlInDOM
              }, (results) => {
                if (results && results[0] && results[0].result) {
                  processDetectedUrl(results[0].result);
                } else {
                  showStatus('No visible video tweet detected on screen.', 'info');
                }
              });
            } else {
              showStatus('Scripting access not available.', 'warning');
            }
          } else {
            showStatus('Ready. Paste a tweet link to download.', 'ready');
          }
        }
      });
    } else {
      showStatus('Extension environment not fully loaded.', 'warning');
    }
  }

  function processDetectedUrl(url) {
    showStatus('X/Twitter post detected!', 'info');
    tweetUrlInput.value = url;
    updateActionButtonIcon();
    
    // Auto-detect and resolve if autoDownload is enabled
    if (userSettings.autoDownload) {
      analyzeTweet(url, true);
    } else {
      analyzeTweet(url, false);
    }
  }



  // Analyze Tweet
  async function analyzeTweet(url, isAutoDetect = false) {
    if (!isTwitterUrl(url)) {
      showError('Invalid URL', 'Please enter a valid Twitter/X post URL (e.g., https://x.com/user/status/123456789).');
      return;
    }

    const tweetId = getTweetId(url);
    if (!tweetId) {
      showError('Invalid Post ID', 'Failed to extract Tweet ID from the URL.');
      return;
    }

    showLoader(true);
    hideCardAndErrors();

    try {
      // Check cache first
      const cachedData = await getCachedTweet(tweetId);
      let data;

      if (cachedData) {
        data = cachedData;
      } else {
        const token = getToken(tweetId);
        const apiUrl = `https://cdn.syndication.twimg.com/tweet-result?id=${tweetId}&token=${token}`;
        
        const response = await fetch(apiUrl);
        if (!response.ok) {
          if (response.status === 404) {
            throw new Error('Tweet not found. It might be deleted or from a private account.');
          } else {
            throw new Error(`Syndication API returned status ${response.status}`);
          }
        }

        data = await response.json();
        
        // Check if deleted (Tombstone response)
        if (data.__typename === 'TweetTombstone') {
          throw new Error('This post has been deleted or is unavailable.');
        }

        // Cache it
        cacheTweet(tweetId, data);
      }

      tweetDetails = data;
      resolvedVideos = extractVideos(data);

      if (resolvedVideos.length === 0) {
        throw new Error('No video or animated GIF found in this post.');
      }

      renderPreviewCard();

      // Trigger automatic download if settings permit
      if (isAutoDetect && userSettings.autoDownload && resolvedVideos.length > 0) {
        showStatus('Auto-downloading best quality...', 'success');
        setTimeout(() => {
          triggerDownload();
          setTimeout(() => {
            window.close();
          }, 1200);
        }, 300);
      }
    } catch (err) {
      console.error(err);
      let errorTitle = 'Analysis Failed';
      let errorBody = err.message || 'An unexpected error occurred while resolving the video.';

      if (err.message.includes('404') || err.message.toLowerCase().includes('not found')) {
        errorTitle = 'Restricted / Private Post';
        errorBody = 'This tweet is either private, deleted, or contains age-restricted media. Unauthenticated API access is blocked.';
      } else if (err.message.toLowerCase().includes('deleted') || err.message.toLowerCase().includes('unavailable')) {
        errorTitle = 'Post Unavailable';
        errorBody = 'This post has been deleted or contains sensitive content. Try downloading via the Cobalt fallback below.';
      }

      showError(errorTitle, errorBody);
    } finally {
      showLoader(false);
    }
  }



  // Parse URLs to extract resolution parameters if present (e.g., /vid/720x1280/file.mp4)
  function getResolutionFromUrl(url) {
    const match = url.match(/\/vid\/(\d+x\d+)\//);
    if (match) {
      const res = match[1];
      const parts = res.split('x');
      const minDim = Math.min(parseInt(parts[0]), parseInt(parts[1]));
      return `${minDim}p (${res})`;
    }
    return '';
  }

  function getQualityLabel(video, index) {
    const resolution = getResolutionFromUrl(video.url);
    if (resolution) {
      return resolution + (index === 0 ? ' (Best)' : '');
    }

    // Fallback based on bitrate
    if (video.bitrate >= 2000000) return `1080p (High Quality)${index === 0 ? ' (Best)' : ''}`;
    if (video.bitrate >= 1000000) return `720p (HD)${index === 0 ? ' (Best)' : ''}`;
    if (video.bitrate >= 800000) return `480p (SD)`;
    if (video.bitrate >= 200000) return `360p (Medium)`;
    return `Quality Variant ${index + 1}`;
  }

  // Render video information in the preview card
  function renderPreviewCard() {
    if (!tweetDetails) return;

    // User Info
    const user = tweetDetails.user || {};
    authorName.textContent = user.name || 'Twitter User';
    authorUsername.textContent = `@${user.screen_name || 'username'}`;
    authorAvatar.src = user.profile_image_url_https || 'https://abs.twimg.com/sticky/default_profile_images/default_profile_normal.png';

    // Tweet text
    tweetText.textContent = tweetDetails.text || 'Video Tweet';

    // Thumbnail/Poster fallback chain
    let posterUrl = '';
    if (tweetDetails.mediaDetails && tweetDetails.mediaDetails[0]) {
      posterUrl = tweetDetails.mediaDetails[0].media_url_https || tweetDetails.mediaDetails[0].mediaUrl || '';
    }
    if (!posterUrl && tweetDetails.video) {
      posterUrl = tweetDetails.video.poster || '';
    }
    videoThumbnail.src = posterUrl || 'https://abs.twimg.com/errors/logo46x38.png';

    // Populate dropdown with quality options
    qualitySelect.innerHTML = '';
    resolvedVideos.forEach((video, index) => {
      const option = document.createElement('option');
      option.value = video.url;
      option.textContent = getQualityLabel(video, index);
      qualitySelect.appendChild(option);
    });

    previewCard.classList.remove('hidden');
  }



  // Download functionality
  function triggerDownload() {
    const selectedUrl = qualitySelect.value;
    if (!selectedUrl) {
      showStatus('Error: No video URL selected.', 'warning');
      return;
    }

    const screenName = tweetDetails?.user?.screen_name || 'twitter';
    const id = tweetDetails?.id_str || Date.now().toString();
    const cleanRes = getCleanResolution(selectedUrl);
    const filename = resolveFilename(userSettings.filenameTemplate, screenName, id, cleanRes);

    showStatus('Preparing download...', 'info');

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      // Delegate download to background script to avoid popup close dialog cancel issues
      chrome.runtime.sendMessage({
        action: 'triggerBackgroundDownload',
        url: selectedUrl,
        filename: filename
      }, (response) => {
        if (chrome.runtime.lastError || (response && !response.success)) {
          console.error('Background download failed, attempting popup download fallback:', chrome.runtime.lastError || response?.error);
          
          // Fallback to popup download if background message fails
          if (chrome.downloads) {
            chrome.downloads.download({
              url: selectedUrl,
              filename: filename,
              saveAs: true
            }, (downloadId) => {
              if (chrome.runtime.lastError) {
                showStatus('Download failed to start.', 'warning');
              } else {
                showStatus('Ready. Paste a tweet link to download.', 'ready');
              }
            });
          }
        } else {
          showStatus('Ready. Paste a tweet link to download.', 'ready');
        }
      });
    } else {
      // Fallback for browser direct navigation testing
      const a = document.createElement('a');
      a.href = selectedUrl;
      a.download = filename;
      a.target = '_blank';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showStatus('Download triggered via new tab.', 'info');
    }
  }

  // Helper visibility functions
  function showLoader(visible) {
    if (visible) {
      loader.classList.remove('hidden');
    } else {
      loader.classList.add('hidden');
    }
  }

  function showError(title, body) {
    document.getElementById('error-title').textContent = title;
    document.getElementById('error-body').textContent = body;
    errorContainer.classList.remove('hidden');
  }

  function hideCardAndErrors() {
    errorContainer.classList.add('hidden');
    previewCard.classList.add('hidden');
  }

  function showStatus(text, type) {
    statusText.textContent = text;
    detectionStatus.className = 'status-alert'; // reset classes
    
    const dot = detectionStatus.querySelector('.status-dot');
    if (dot) dot.className = 'status-dot'; // reset dot classes

    if (type === 'info') {
      detectionStatus.style.background = 'rgba(29, 155, 240, 0.08)';
      detectionStatus.style.borderColor = 'rgba(29, 155, 240, 0.15)';
      detectionStatus.style.color = '#7dd3fc';
      if (dot) dot.classList.add('animate-ping');
    } else if (type === 'success') {
      detectionStatus.style.background = 'rgba(16, 185, 129, 0.08)';
      detectionStatus.style.borderColor = 'rgba(16, 185, 129, 0.15)';
      detectionStatus.style.color = '#6ee7b7';
      detectionStatus.classList.remove('hidden');
    } else if (type === 'warning') {
      detectionStatus.style.background = 'rgba(239, 68, 68, 0.08)';
      detectionStatus.style.borderColor = 'rgba(239, 68, 68, 0.15)';
      detectionStatus.style.color = '#fca5a5';
      detectionStatus.classList.remove('hidden');
    } else {
      // ready / idle state
      detectionStatus.style.background = 'rgba(255, 255, 255, 0.03)';
      detectionStatus.style.borderColor = 'rgba(255, 255, 255, 0.06)';
      detectionStatus.style.color = 'var(--text-secondary)';
    }
    
    detectionStatus.classList.remove('hidden');
  }

  // Load and render recent downloads
  function loadRecentDownloads() {
    if (typeof chrome === 'undefined' || !chrome.downloads) {
      return;
    }

    // Search for completed downloads
    chrome.downloads.search({
      state: 'complete',
      limit: 50,
      orderBy: ['-endTime']
    }, (items) => {
      // Filter by filenames containing 'x-' and ending with '.mp4' (our extension filenames)
      let extensionDownloads = items.filter(item => {
        const filename = item.filename || '';
        return filename.toLowerCase().includes('x-') && filename.toLowerCase().endsWith('.mp4');
      });

      // Limit display to only the single latest download
      extensionDownloads = extensionDownloads.slice(0, 1);

      if (extensionDownloads.length === 0) {
        downloadsList.innerHTML = '<div class="no-downloads">No recent downloads found.</div>';
        return;
      }

      downloadsList.innerHTML = '';
      extensionDownloads.forEach(item => {
        const path = item.filename;
        const baseName = path.substring(Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/')) + 1);

        const itemEl = document.createElement('div');
        itemEl.className = 'download-item';
        itemEl.innerHTML = `
          <div class="download-item-info">
            <span class="download-item-name" title="${baseName}">${baseName}</span>
            <span class="download-item-path" title="${path}">${path}</span>
          </div>
          <div class="download-item-actions">
            <button class="btn-action-small btn-show-folder" data-id="${item.id}" title="Show in folder">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
              </svg>
            </button>
          </div>
        `;

        // Click handler to open containing folder and highlight file
        itemEl.querySelector('.btn-show-folder').addEventListener('click', (e) => {
          const downloadId = parseInt(e.currentTarget.getAttribute('data-id'));
          chrome.downloads.show(downloadId);
        });

        downloadsList.appendChild(itemEl);
      });
    });
  }

  // Clear extension downloads from shelf history
  function clearDownloadsHistory() {
    if (typeof chrome === 'undefined' || !chrome.downloads) return;

    chrome.downloads.search({
      state: 'complete'
    }, (items) => {
      const extensionDownloads = items.filter(item => {
        const filename = item.filename || '';
        return filename.toLowerCase().includes('x-') && filename.toLowerCase().endsWith('.mp4');
      });

      if (extensionDownloads.length === 0) {
        showStatus('No download history to clear.', 'info');
        return;
      }

      let count = 0;
      extensionDownloads.forEach(item => {
        chrome.downloads.erase({ id: item.id }, () => {
          count++;
          if (count === extensionDownloads.length) {
            loadRecentDownloads();
            showStatus('Downloads history cleared.', 'success');
          }
        });
      });
    });
  }
});

// Self-contained page DOM querying helper to run on X/Twitter tabs
function findActiveTweetUrlInDOM() {
  const articles = Array.from(document.querySelectorAll('article'));
  let bestArticle = null;
  let minDistance = Infinity;
  const centerY = window.innerHeight / 2;

  for (const article of articles) {
    // Check if the article contains a video element
    const hasVideo = article.querySelector('video');
    if (!hasVideo) continue;

    // Get the rect coordinates
    const rect = article.getBoundingClientRect();
    // Check if it's visible in viewport
    if (rect.bottom < 0 || rect.top > window.innerHeight) continue;

    // If a video is playing, that's our best match
    const video = article.querySelector('video');
    if (video && !video.paused) {
      bestArticle = article;
      break;
    }

    // Otherwise, find the one closest to the center of the viewport
    const articleCenter = rect.top + rect.height / 2;
    const distance = Math.abs(articleCenter - centerY);
    if (distance < minDistance) {
      minDistance = distance;
      bestArticle = article;
    }
  }

  if (bestArticle) {
    // Find status link inside the article
    const links = Array.from(bestArticle.querySelectorAll('a'));
    for (const link of links) {
      if (/\/status\/\d+/i.test(link.href)) {
        return link.href;
      }
    }
  }

  // Fallback: search visible articles
  for (const article of articles) {
    const rect = article.getBoundingClientRect();
    if (rect.bottom >= 0 && rect.top <= window.innerHeight) {
      const links = Array.from(article.querySelectorAll('a'));
      for (const link of links) {
        if (/\/status\/\d+/i.test(link.href)) {
          return link.href;
        }
      }
    }
  }

  return null;
}
