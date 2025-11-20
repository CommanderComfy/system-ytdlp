let currentVideoId = null;
let pendingDownload = null;

// Dark mode functionality
function toggleDarkMode() {
    const body = document.body;
    const darkModeToggle = document.getElementById('darkModeToggle');

    if (darkModeToggle.checked) {
        body.classList.add('dark-mode');
        localStorage.setItem('darkMode', 'enabled');
    } else {
        body.classList.remove('dark-mode');
        localStorage.setItem('darkMode', 'disabled');
    }
}

// Load saved theme preference on page load
function loadThemePreference() {
    const darkMode = localStorage.getItem('darkMode');
    const darkModeToggle = document.getElementById('darkModeToggle');

    if (darkMode === 'enabled') {
        document.body.classList.add('dark-mode');
        darkModeToggle.checked = true;
    }
}

// Initialize theme when page loads
document.addEventListener('DOMContentLoaded', loadThemePreference);

function showStatus(message, type = 'info') {
    const statusEl = document.getElementById('statusMessage');
    statusEl.textContent = message;
    statusEl.className = `status-message show ${type}`;

    if (type !== 'error') {
        setTimeout(() => {
            statusEl.className = 'status-message';
        }, 5000);
    }
}

function showModalStatus(message, type = 'info') {
    const statusEl = document.getElementById('modalStatus');
    statusEl.textContent = message;
    statusEl.className = `status-message show ${type}`;

    if (type !== 'error') {
        setTimeout(() => {
            statusEl.className = 'status-message';
        }, 5000);
    }
}

function showDownloadModal(filename, format) {
    const modal = document.getElementById('downloadModal');
    const filenameInput = document.getElementById('filenameInput');
    const formatDisplay = document.getElementById('formatDisplay');

    // Remove extension from filename for editing
    const nameWithoutExt = filename.replace(/\.[^/.]+$/, "");
    filenameInput.value = nameWithoutExt;
    formatDisplay.value = format.toUpperCase();

    modal.classList.add('show');
    filenameInput.focus();
    filenameInput.select();
}

function closeDownloadModal() {
    const modal = document.getElementById('downloadModal');
    const progress = document.getElementById('downloadProgress');
    const progressFill = document.getElementById('progressFill');
    const modalStatus = document.getElementById('modalStatus');

    modal.classList.remove('show');
    progress.classList.remove('show');
    progressFill.style.width = '0%';
    modalStatus.className = 'status-message';
    pendingDownload = null;
}

function cancelDownload() {
    closeDownloadModal();
}

async function confirmDownload() {
    if (!pendingDownload) return;

    const filenameInput = document.getElementById('filenameInput');
    const downloadBtn = document.getElementById('downloadBtn');
    const progress = document.getElementById('downloadProgress');
    const progressFill = document.getElementById('progressFill');
    const progressText = document.getElementById('progressText');

    const customFilename = filenameInput.value.trim();
    if (!customFilename) {
        showModalStatus('Please enter a filename', 'error');
        return;
    }

    // Disable buttons during download
    downloadBtn.disabled = true;
    progress.classList.add('show');
    progressText.textContent = 'Starting download...';

    try {
        // Simulate progress
        progressFill.style.width = '30%';
        progressText.textContent = 'Downloading...';

        const response = await fetch('/api/download', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                ...pendingDownload,
                customFilename: customFilename
            })
        });

        progressFill.style.width = '80%';

        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                progressFill.style.width = '100%';
                progressText.textContent = 'Download complete!';
                showModalStatus(`Download completed: ${data.filename}`, 'success');

                if (data.downloadUrl) {
                    // Create download link
                    const a = document.createElement('a');
                    a.href = data.downloadUrl;
                    a.download = data.filename;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                }

                // Close modal after success
                setTimeout(() => {
                    closeDownloadModal();
                    showStatus(`Downloaded: ${data.filename}`, 'success');
                }, 2000);
            } else {
                showModalStatus(`Error: ${data.error}`, 'error');
                downloadBtn.disabled = false;
                progress.classList.remove('show');
            }
        } else {
            showModalStatus('Server error occurred', 'error');
            downloadBtn.disabled = false;
            progress.classList.remove('show');
        }
    } catch (error) {
        showModalStatus(`Error: ${error.message}`, 'error');
        downloadBtn.disabled = false;
        progress.classList.remove('show');
    }
}

function extractVideoId(url) {
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
        /youtube\.com\/shorts\/([^&\n?#]+)/
    ];

    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) return match[1];
    }
    return null;
}

function loadPreview() {
    const url = document.getElementById('urlInput').value.trim();
    if (!url) {
        showStatus('Please enter a URL', 'error');
        return;
    }

    const videoId = extractVideoId(url);
    if (videoId) {
        currentVideoId = videoId;
        const embedUrl = `https://www.youtube.com/embed/${videoId}`;
        document.getElementById('previewContainer').innerHTML =
            `<iframe src="${embedUrl}" allowfullscreen></iframe>`;
        showStatus('Preview loaded successfully', 'success');
    } else {
        showStatus('Unable to preview this URL. Download will still work for supported sites.', 'info');
        document.getElementById('previewContainer').innerHTML =
            '<p>Preview not available for this URL. You can still download it.</p>';
    }
}

function toggleAdvanced() {
    const advancedOptions = document.getElementById('advancedOptions');
    const toggleBtn = document.getElementById('advancedToggle');

    if (advancedOptions.classList.contains('show')) {
        advancedOptions.classList.remove('show');
        toggleBtn.textContent = '▼ Show Advanced Options';
    } else {
        advancedOptions.classList.add('show');
        toggleBtn.textContent = '▲ Hide Advanced Options';
    }
}

async function downloadVideo(format, quality = 'best') {
    const url = document.getElementById('urlInput').value.trim();
    if (!url) {
        showStatus('Please enter a URL', 'error');
        return;
    }

    // Get video title first
    showStatus('Fetching video info...', 'info');

    try {
        const infoResponse = await fetch('/api/info', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ url: url })
        });

        let filename = 'download';
        if (infoResponse.ok) {
            const infoData = await infoResponse.json();
            if (infoData.title) {
                filename = infoData.title;
            }
        }

        // Store download details for later
        const extractSubtitles = document.getElementById('extractSubtitles').checked;
        pendingDownload = {
            url: url,
            format: format,
            type: 'video',
            quality: quality,
            extractSubtitles: extractSubtitles
        };

        // Show modal
        showDownloadModal(filename, format);
    } catch (error) {
        showStatus(`Error: ${error.message}`, 'error');
    }
}

async function downloadAudio(format) {
    const url = document.getElementById('urlInput').value.trim();
    if (!url) {
        showStatus('Please enter a URL', 'error');
        return;
    }

    // Get video title first
    showStatus('Fetching video info...', 'info');

    const embedThumbnail = document.getElementById('embedThumbnail').checked;

    try {
        const infoResponse = await fetch('/api/info', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ url: url })
        });

        let filename = 'download';
        if (infoResponse.ok) {
            const infoData = await infoResponse.json();
            if (infoData.title) {
                filename = infoData.title;
            }
        }

        // Store download details for later
        const extractSubtitles = document.getElementById('extractSubtitles').checked;
        pendingDownload = {
            url: url,
            format: format,
            type: 'audio',
            embedThumbnail: embedThumbnail,
            extractSubtitles: extractSubtitles
        };

        // Show modal
        showDownloadModal(filename, format);
    } catch (error) {
        showStatus(`Error: ${error.message}`, 'error');
    }
}

async function downloadWithOptions() {
    const url = document.getElementById('urlInput').value.trim();
    if (!url) {
        showStatus('Please enter a URL', 'error');
        return;
    }

    const quality = document.getElementById('qualitySelect').value;
    const audioBitrate = document.getElementById('audioBitrate').value;
    const extractSubtitles = document.getElementById('extractSubtitles').checked;
    const embedThumbnail = document.getElementById('embedThumbnail').checked;
    const playlistDownload = document.getElementById('playlistDownload').checked;
    const customArgs = document.getElementById('customArgs').value.trim();

    // Get video title first
    showStatus('Fetching video info...', 'info');

    try {
        const infoResponse = await fetch('/api/info', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ url: url })
        });

        let filename = 'download';
        if (infoResponse.ok) {
            const infoData = await infoResponse.json();
            if (infoData.title) {
                filename = infoData.title;
            }
        }

        // Store download details for later
        pendingDownload = {
            url: url,
            quality: quality,
            audioBitrate: audioBitrate,
            extractSubtitles: extractSubtitles,
            embedThumbnail: embedThumbnail,
            playlistDownload: playlistDownload,
            customArgs: customArgs,
            type: 'custom'
        };

        // Show modal with custom options description
        let formatDesc = 'Custom';
        if (quality !== 'best') formatDesc += ` ${quality}p`;
        if (audioBitrate !== 'best') formatDesc += ` ${audioBitrate}k`;

        showDownloadModal(filename, formatDesc);
    } catch (error) {
        showStatus(`Error: ${error.message}`, 'error');
    }
}

async function getFormats() {
    const url = document.getElementById('urlInput').value.trim();
    if (!url) {
        showStatus('Please enter a URL to get formats', 'error');
        return;
    }

    showStatus('Fetching available formats...', 'info');
    const formatsContainer = document.getElementById('formatsContainer');
    formatsContainer.innerHTML = '<p>Loading formats...</p>';

    try {
        const response = await fetch('/api/formats', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ url: url })
        });

        if (response.ok) {
            const data = await response.json();
            if (data.success && data.formats) {
                let formatsHtml = '<h4>Available Formats:</h4>';
                data.formats.forEach(format => {
                    formatsHtml += `
                        <div style="border: 1px solid #ccc; padding: 5px; margin: 5px 0;">
                            <strong>Format ${format.format_id}</strong><br>
                            ${format.resolution || 'Audio only'} - ${format.ext}<br>
                            ${format.filesize ? `Size: ${(format.filesize / 1048576).toFixed(2)} MB` : ''}
                            <button onclick="downloadSpecificFormat('${format.format_id}')">Download</button>
                        </div>
                    `;
                });
                formatsContainer.innerHTML = formatsHtml;
                showStatus('Formats loaded successfully', 'success');
            } else {
                formatsContainer.innerHTML = '<p>Unable to fetch formats</p>';
                showStatus(`Error: ${data.error}`, 'error');
            }
        } else {
            formatsContainer.innerHTML = '<p>Server error occurred</p>';
            showStatus('Server error occurred', 'error');
        }
    } catch (error) {
        formatsContainer.innerHTML = '<p>Error loading formats</p>';
        showStatus(`Error: ${error.message}`, 'error');
    }
}

async function downloadSpecificFormat(formatId) {
    const url = document.getElementById('urlInput').value.trim();
    if (!url) {
        showStatus('Please enter a URL', 'error');
        return;
    }

    // Get video title first
    showStatus('Fetching video info...', 'info');

    try {
        const infoResponse = await fetch('/api/info', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ url: url })
        });

        let filename = 'download';
        if (infoResponse.ok) {
            const infoData = await infoResponse.json();
            if (infoData.title) {
                filename = infoData.title;
            }
        }

        // Store download details for later
        const extractSubtitles = document.getElementById('extractSubtitles').checked;
        pendingDownload = {
            url: url,
            formatId: formatId,
            type: 'specific',
            extractSubtitles: extractSubtitles
        };

        // Show modal with format ID as the format
        showDownloadModal(filename, `Format ${formatId}`);
    } catch (error) {
        showStatus(`Error: ${error.message}`, 'error');
    }
}

document.getElementById('urlInput').addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        loadPreview();
    }
});