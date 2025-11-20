<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

$ytdlpPath = '/usr/local/bin/yt-dlp';
if (!file_exists($ytdlpPath)) {
    $ytdlpPath = 'yt-dlp';
}

$downloadDir = sys_get_temp_dir() . '/ytdlp-downloads/';
if (!file_exists($downloadDir)) {
    mkdir($downloadDir, 0777, true);
}

function sanitizeFilename($filename) {
    $filename = preg_replace('/[^\w\s\d\-_~,;:\[\]\(\).]/', '', $filename);
    $filename = preg_replace('/\.+/', '.', $filename);
    return $filename;
}

function executeCommand($command) {
    $output = array();
    $returnVar = 0;
    exec($command . ' 2>&1', $output, $returnVar);
    return array(
        'output' => implode("\n", $output),
        'returnCode' => $returnVar
    );
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Method not allowed']);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
$action = $_GET['action'] ?? 'download';

if ($action === 'info') {
    if (empty($input['url'])) {
        echo json_encode(['success' => false, 'error' => 'URL is required']);
        exit;
    }

    $url = escapeshellarg($input['url']);
    $command = "$ytdlpPath --get-title --no-warnings $url";

    $result = executeCommand($command);

    if ($result['returnCode'] === 0) {
        $title = sanitizeFilename(trim($result['output']));
        echo json_encode(['success' => true, 'title' => $title]);
    } else {
        echo json_encode(['success' => false, 'error' => 'Failed to get video info']);
    }
    exit;
}

if ($action === 'formats') {
    if (empty($input['url'])) {
        echo json_encode(['success' => false, 'error' => 'URL is required']);
        exit;
    }

    $url = escapeshellarg($input['url']);
    $command = "$ytdlpPath -F --no-warnings $url";

    $result = executeCommand($command);

    if ($result['returnCode'] === 0) {
        $lines = explode("\n", $result['output']);
        $formats = [];
        $inFormats = false;

        foreach ($lines as $line) {
            if (strpos($line, 'format code') !== false) {
                $inFormats = true;
                continue;
            }

            if ($inFormats && trim($line) !== '') {
                if (preg_match('/^(\S+)\s+(\S+)\s+(.+)$/', $line, $matches)) {
                    $formats[] = [
                        'format_id' => $matches[1],
                        'ext' => $matches[2],
                        'resolution' => trim($matches[3])
                    ];
                }
            }
        }

        echo json_encode(['success' => true, 'formats' => $formats]);
    } else {
        echo json_encode(['success' => false, 'error' => 'Failed to fetch formats']);
    }
    exit;
}

if (empty($input['url'])) {
    echo json_encode(['success' => false, 'error' => 'URL is required']);
    exit;
}

$url = escapeshellarg($input['url']);
$type = $input['type'] ?? 'video';
$uniqueId = uniqid();
$outputPath = $downloadDir . $uniqueId;

$command = "$ytdlpPath ";

if ($type === 'audio') {
    $format = $input['format'] ?? 'mp3';
    $command .= "-x --audio-format $format ";

    if (!empty($input['embedThumbnail'])) {
        $command .= "--embed-thumbnail ";
    }

    if (!empty($input['audioBitrate']) && $input['audioBitrate'] !== 'best') {
        $command .= "--audio-quality {$input['audioBitrate']}k ";
    }

    $outputPath .= ".$format";

} elseif ($type === 'video') {
    $format = $input['format'] ?? 'mp4';
    $quality = $input['quality'] ?? 'best';

    if ($format === 'mp4') {
        if ($quality === '720') {
            $command .= "-f 'bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/best[height<=720][ext=mp4]/best' ";
        } else {
            $command .= "-f 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best' ";
        }
    } elseif ($format === 'webm') {
        $command .= "-f 'bestvideo[ext=webm]+bestaudio[ext=webm]/best[ext=webm]/best' ";
    } elseif ($format === 'mkv') {
        $command .= "-f 'bestvideo+bestaudio/best' --merge-output-format mkv ";
    }

    $outputPath .= ".$format";

} elseif ($type === 'custom') {
    $quality = $input['quality'] ?? 'best';

    if ($quality === 'best') {
        $command .= "-f 'bestvideo+bestaudio/best' ";
    } elseif ($quality === 'worst') {
        $command .= "-f 'worstvideo+worstaudio/worst' ";
    } else {
        $command .= "-f 'bestvideo[height<={$quality}]+bestaudio/best[height<={$quality}]' ";
    }

    if (!empty($input['audioBitrate']) && $input['audioBitrate'] !== 'best') {
        $command .= "--audio-quality {$input['audioBitrate']}k ";
    }

    if (!empty($input['extractSubtitles'])) {
        $command .= "--write-sub --write-auto-sub --sub-lang en ";
    }

    if (!empty($input['embedThumbnail'])) {
        $command .= "--embed-thumbnail ";
    }

    if (!empty($input['playlistDownload'])) {
        $command .= "--yes-playlist ";
    } else {
        $command .= "--no-playlist ";
    }

    if (!empty($input['customArgs'])) {
        $command .= $input['customArgs'] . " ";
    }

    $outputPath .= '.%(ext)s';

} elseif ($type === 'specific' && !empty($input['formatId'])) {
    $formatId = escapeshellarg($input['formatId']);
    $command .= "-f $formatId ";
    $outputPath .= '.%(ext)s';
}

$command .= "--no-warnings --no-check-certificate ";
$command .= "-o " . escapeshellarg($outputPath) . " ";
$command .= $url;

$result = executeCommand($command);

if ($result['returnCode'] === 0) {
    $files = glob($downloadDir . $uniqueId . '*');
    if (!empty($files)) {
        $downloadedFile = $files[0];
        $filename = basename($downloadedFile);
        $extension = pathinfo($downloadedFile, PATHINFO_EXTENSION);

        // Use custom filename if provided
        if (!empty($input['customFilename'])) {
            $newFilename = sanitizeFilename($input['customFilename']) . '.' . $extension;
        } else {
            $titleCommand = "$ytdlpPath --get-title $url";
            $titleResult = executeCommand($titleCommand);
            if ($titleResult['returnCode'] === 0) {
                $title = sanitizeFilename(trim($titleResult['output']));
                $newFilename = $title . '.' . $extension;
            } else {
                $newFilename = $filename;
            }
        }

        if ($newFilename !== $filename) {
            $newPath = $downloadDir . $newFilename;
            if (rename($downloadedFile, $newPath)) {
                $filename = $newFilename;
                $downloadedFile = $newPath;
            }
        }

        // Create a unique download token
        $token = uniqid('dl_');
        $tokenFile = $downloadDir . $token . '.info';
        file_put_contents($tokenFile, json_encode(['file' => $downloadedFile, 'name' => $filename]));

        echo json_encode([
            'success' => true,
            'filename' => $filename,
            'downloadUrl' => '/download.php?token=' . $token,
            'size' => filesize($downloadedFile)
        ]);
    } else {
        echo json_encode(['success' => false, 'error' => 'Download completed but file not found']);
    }
} else {
    $errorMessage = $result['output'];
    if (strpos($errorMessage, 'ERROR:') !== false) {
        $errorMessage = substr($errorMessage, strpos($errorMessage, 'ERROR:') + 6);
    }
    echo json_encode(['success' => false, 'error' => $errorMessage]);
}

function cleanOldDownloads() {
    global $downloadDir;
    $files = glob($downloadDir . '*');
    $now = time();
    foreach ($files as $file) {
        if (is_file($file)) {
            if ($now - filemtime($file) >= 3600) {
                unlink($file);
            }
        }
    }
}

cleanOldDownloads();
?>