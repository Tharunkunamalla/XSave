document.addEventListener('DOMContentLoaded', () => {
  const autoDownloadCheckbox = document.getElementById('auto-download');
  const filenameTemplateInput = document.getElementById('filename-template');
  const inPageButtonCheckbox = document.getElementById('in-page-button');
  const btnSave = document.getElementById('btn-save');
  const btnResetFilename = document.getElementById('btn-reset-filename');
  const filenamePreview = document.getElementById('filename-preview');
  const statusBanner = document.getElementById('status-banner');
  const statusText = document.getElementById('status-text');
  const guideTags = document.querySelectorAll('.guide-tag');

  // Default values
  const DEFAULTS = {
    autoDownload: false,
    filenameTemplate: 'x-[username]-[tweet_id]',
    inPageButton: true
  };

  // Mock data for preview calculation
  const MOCK_DETAILS = {
    username: 'SpaceX',
    tweet_id: '1725940381048',
    date: getFormattedDate(),
    quality: '720p'
  };

  // Initialize page
  loadSettings();

  // Attach event listeners
  filenameTemplateInput.addEventListener('input', updateFilenamePreview);
  btnResetFilename.addEventListener('click', resetFilenameTemplate);
  btnSave.addEventListener('click', saveSettings);

  // Click handler for tags to insert at cursor position
  guideTags.forEach(tag => {
    tag.addEventListener('click', () => {
      const tagText = tag.getAttribute('data-tag');
      insertTextAtCursor(filenameTemplateInput, tagText);
      updateFilenamePreview();
    });
  });

  // Helper: Format today's date as YYYY-MM-DD
  function getFormattedDate() {
    const d = new Date();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${month}-${day}`;
  }

  // Helper: Insert text at cursor position in text field
  function insertTextAtCursor(input, text) {
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const value = input.value;
    
    input.value = value.substring(0, start) + text + value.substring(end);
    input.focus();
    
    // Position cursor after inserted text
    const newCursorPos = start + text.length;
    input.setSelectionRange(newCursorPos, newCursorPos);
  }

  // Generate simulated filename and update DOM preview box
  function updateFilenamePreview() {
    let template = filenameTemplateInput.value.trim();
    if (!template) {
      template = DEFAULTS.filenameTemplate;
    }

    let result = template;
    result = result.replace(/\[username\]/g, MOCK_DETAILS.username);
    result = result.replace(/\[tweet_id\]/g, MOCK_DETAILS.tweet_id);
    result = result.replace(/\[date\]/g, MOCK_DETAILS.date);
    result = result.replace(/\[quality\]/g, MOCK_DETAILS.quality);

    // Sanitize character exclusions: \ / : * ? " < > |
    result = result.replace(/[\\/:*?"<>|]/g, '_');

    filenamePreview.textContent = result + '.mp4';
  }

  // Load configuration from chrome storage
  function loadSettings() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.get(DEFAULTS, (settings) => {
        autoDownloadCheckbox.checked = settings.autoDownload;
        filenameTemplateInput.value = settings.filenameTemplate;
        inPageButtonCheckbox.checked = settings.inPageButton;
        updateFilenamePreview();
      });
    } else {
      // Fallback for visual preview in local testing
      autoDownloadCheckbox.checked = DEFAULTS.autoDownload;
      filenameTemplateInput.value = DEFAULTS.filenameTemplate;
      inPageButtonCheckbox.checked = DEFAULTS.inPageButton;
      updateFilenamePreview();
    }
  }

  // Save configurations to storage
  function saveSettings() {
    const settings = {
      autoDownload: autoDownloadCheckbox.checked,
      filenameTemplate: filenameTemplateInput.value.trim() || DEFAULTS.filenameTemplate,
      inPageButton: inPageButtonCheckbox.checked
    };

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.set(settings, () => {
        showStatus('Settings saved successfully!');
      });
    } else {
      showStatus('Settings simulated saved (Storage API unavailable in standard web page view).');
    }
  }

  // Reset filename template to defaults
  function resetFilenameTemplate() {
    filenameTemplateInput.value = DEFAULTS.filenameTemplate;
    updateFilenamePreview();
    filenameTemplateInput.focus();
  }

  // Show status banner message
  let statusTimeout;
  function showStatus(message) {
    clearTimeout(statusTimeout);
    statusText.textContent = message;
    statusBanner.classList.remove('hidden');
    
    statusTimeout = setTimeout(() => {
      statusBanner.classList.add('hidden');
    }, 3000);
  }
});
