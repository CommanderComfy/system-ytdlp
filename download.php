<?php
if (!isset($_GET['token'])) {
    http_response_code(400);
    die('Invalid request');
}

$token = $_GET['token'];
$downloadDir = sys_get_temp_dir() . '/ytdlp-downloads/';
$tokenFile = $downloadDir . $token . '.info';

if (!file_exists($tokenFile)) {
    http_response_code(404);
    die('File not found or expired');
}

$info = json_decode(file_get_contents($tokenFile), true);
$filePath = $info['file'];
$fileName = $info['name'];

if (!file_exists($filePath)) {
    http_response_code(404);
    die('File not found');
}

// Set headers for download
header('Content-Type: application/octet-stream');
header('Content-Disposition: attachment; filename="' . $fileName . '"');
header('Content-Length: ' . filesize($filePath));
header('Cache-Control: must-revalidate');
header('Pragma: no-cache');
header('Expires: 0');

// Stream the file
readfile($filePath);

// Clean up files after download
unlink($filePath);
unlink($tokenFile);
exit;
?>