# YT-DLP Web Downloader - Hostinger Deployment

## Files to Upload

Upload all files in this directory to your Hostinger public_html folder:

- `index.html` - Main page
- `styles.css` - Main stylesheet
- `modal.css` - Modal popup styles
- `dark-mode.css` - Dark theme styles
- `modal.html` - Modal component
- `components.js` - Component loader
- `script.js` - Main JavaScript functionality
- `api.php` - PHP backend API
- `.htaccess` - Apache configuration
- `download.php` - Secure file download handler

## Hostinger Setup Requirements

1. **Upload all files** to your domain's public_html directory
2. **Install yt-dlp** on server (may require SSH access or contact support)
3. **Update yt-dlp path** in api.php if needed

## Configuration

### Edit api.php:
```php
$ytdlpPath = '/usr/local/bin/yt-dlp'; // Update this path as needed
```

### If yt-dlp isn't available system-wide:
- Upload yt-dlp binary to your hosting
- Update path in api.php: `$ytdlpPath = __DIR__ . '/yt-dlp';`

## Features Included

✅ Video/Audio downloads in multiple formats
✅ Dark/Light mode toggle
✅ Download modal with file renaming
✅ Advanced options (quality, subtitles, etc.)
✅ Format selection and preview
✅ Automatic file cleanup (1 hour)

## Testing

After upload, test the site:
1. Visit your domain
2. Try video preview with a YouTube URL
3. Test basic downloads (may fail if yt-dlp not installed)
4. Check dark mode toggle works
5. Verify all CSS/JS files load correctly

## Notes

- Files are stored temporarily in /tmp directory (auto-cleaned by system)
- Downloads are automatically deleted after each download
- Subtitles can be downloaded if checkbox is checked in Advanced Options
- All downloads go through rename modal popup
- Supports YouTube, many other video sites
- No permission setup required - uses system temp directory