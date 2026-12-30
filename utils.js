export function isTwitterUrl(url) {
  return /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[a-zA-Z0-9_]+\/status\/(\d+)/i.test(url);
}

export function getTweetId(url) {
  const match = url.match(/https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[a-zA-Z0-9_]+\/status\/(\d+)/i);
  return match ? match[1] : null;
}

export function getToken(id) {
  return ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '');
}

function normalizeFxTwitter(fx) {
  const tweet = fx?.tweet;
  if (!tweet) return null;

  const videos = tweet.media?.videos || [];
  const mediaDetails = videos.map((v) => ({
    type: v.type === 'gif' ? 'animated_gif' : 'video',
    media_url_https: v.thumbnail_url || '',
    video_info: {
      variants: (v.formats && v.formats.length > 0)
        ? v.formats.map((f) => ({
            content_type: f.container === 'mp4' || !f.container ? 'video/mp4' : f.container,
            url: f.url,
            bitrate: f.bitrate || 0
          }))
        : (v.url ? [{ content_type: 'video/mp4', url: v.url, bitrate: 0 }] : [])
    }
  }));

  return {
    id_str: tweet.id || '',
    text: tweet.text || '',
    user: {
      name: tweet.author?.name || 'Twitter User',
      screen_name: tweet.author?.screen_name || 'twitter',
      profile_image_url_https: tweet.author?.avatar_url || ''
    },
    mediaDetails
  };
}

function normalizeVxTwitter(vx) {
  if (!vx) return null;

  const mediaExtended = vx.media_extended || [];
  const mediaDetails = mediaExtended
    .filter((m) => m.type === 'video' || m.type === 'gif')
    .map((m) => ({
      type: m.type === 'gif' ? 'animated_gif' : 'video',
      media_url_https: m.thumbnail_url || '',
      video_info: {
        variants: m.url ? [{ content_type: 'video/mp4', url: m.url, bitrate: 0 }] : []
      }
    }));

  return {
    id_str: vx.tweetID || '',
    text: vx.text || '',
    user: {
      name: vx.user_name || 'Twitter User',
      screen_name: vx.user_screen_name || 'twitter',
      profile_image_url_https: vx.user_profile_image_url || ''
    },
    mediaDetails
  };
}

function fetchWithTimeout(url, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

export async function fetchTweetData(tweetId) {
  const token = getToken(tweetId);
  const syndicationUrl = `https://cdn.syndication.twimg.com/tweet-result?id=${tweetId}&lang=en&token=${token}`;

  const trySyndication = async () => {
    const response = await fetchWithTimeout(syndicationUrl);
    if (!response.ok) {
      throw new Error(
        response.status === 404
          ? 'Tweet not found. It might be deleted or from a private account.'
          : `Syndication API returned status ${response.status}`
      );
    }
    const data = await response.json();
    if (data.__typename === 'TweetTombstone') {
      throw new Error('This post has been deleted or is unavailable.');
    }
    return data;
  };

  const tryFxTwitter = async () => {
    const fxRes = await fetchWithTimeout(`https://api.fxtwitter.com/status/${tweetId}`);
    if (!fxRes.ok) {
      throw new Error(`fxtwitter returned status ${fxRes.status}`);
    }
    const fxJson = await fxRes.json();
    const normalized = normalizeFxTwitter(fxJson);
    if (!normalized) {
      throw new Error('fxtwitter returned empty tweet data.');
    }
    return normalized;
  };

  const tryVxTwitter = async () => {
    const vxRes = await fetchWithTimeout(`https://api.vxtwitter.com/Twitter/status/${tweetId}`);
    if (!vxRes.ok) {
      throw new Error(`vxtwitter returned status ${vxRes.status}`);
    }
    const vxJson = await vxRes.json();
    const normalized = normalizeVxTwitter(vxJson);
    if (!normalized) {
      throw new Error('vxtwitter returned empty tweet data.');
    }
    return normalized;
  };

  try {
    // Race all three APIs in parallel so whichever responds fastest wins
    return await Promise.any([trySyndication(), tryFxTwitter(), tryVxTwitter()]);
  } catch (aggregateErr) {
    const errors = aggregateErr?.errors || [];
    const lastError = errors[0] || aggregateErr;
    throw new Error(lastError?.message || 'Failed to fetch tweet data from all APIs.');
  }
}

export function getFormattedDate() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

export function getCleanResolution(url) {
  const match = url.match(/\/vid\/(\d+x\d+)\//);
  if (match) {
    const res = match[1];
    const parts = res.split('x');
    const minDim = Math.min(parseInt(parts[0]), parseInt(parts[1]));
    return `${minDim}p`;
  }
  return 'MP4';
}

export function resolveFilename(template, username, tweetId, quality) {
  let filename = template || 'x-[username]-[tweet_id]';
  filename = filename.replace(/\[username\]/g, username || 'twitter');
  filename = filename.replace(/\[tweet_id\]/g, tweetId || '');
  filename = filename.replace(/\[date\]/g, getFormattedDate());
  filename = filename.replace(/\[quality\]/g, quality || '');
  
  // Sanitize for file system rules
  filename = filename.replace(/[\\/:*?"<>|]/g, '_');
  return filename + '.mp4';
}

export function extractVideos(data) {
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

// Caching configuration parameters
const CACHE_MAX_ITEMS = 10;
const CACHE_EXPIRATION_MS = 10 * 60 * 1000; // 10 minutes

// Retrieve cached tweet data if valid
export async function getCachedTweet(tweetId) {
  return new Promise((resolve) => {
    if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
      resolve(null);
      return;
    }

    chrome.storage.local.get({ tweetCache: {} }, (result) => {
      const cache = result.tweetCache || {};
      const entry = cache[tweetId];
      if (entry && (Date.now() - entry.timestamp < CACHE_EXPIRATION_MS)) {
        resolve(entry.data);
      } else {
        resolve(null);
      }
    });
  });
}

// Save tweet data to local cache
export function cacheTweet(tweetId, data) {
  if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
    return;
  }

  chrome.storage.local.get({ tweetCache: {} }, (result) => {
    const cache = result.tweetCache || {};
    
    // Prune expired entries
    const now = Date.now();
    for (const id in cache) {
      if (now - cache[id].timestamp >= CACHE_EXPIRATION_MS) {
        delete cache[id];
      }
    }

    // Add new entry
    cache[tweetId] = {
      timestamp: now,
      data: data
    };

    // If limit exceeded, delete oldest entry
    const keys = Object.keys(cache);
    if (keys.length > CACHE_MAX_ITEMS) {
      keys.sort((a, b) => cache[a].timestamp - cache[b].timestamp);
      const itemsToRemove = keys.length - CACHE_MAX_ITEMS;
      for (let i = 0; i < itemsToRemove; i++) {
        delete cache[keys[i]];
      }
    }

    chrome.storage.local.set({ tweetCache: cache });
  });
}
