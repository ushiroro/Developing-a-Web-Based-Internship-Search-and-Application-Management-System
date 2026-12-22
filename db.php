<?php
$c = require is_file(__DIR__.'/config.php') ? __DIR__.'/config.php' : __DIR__.'/config.example.php';
$opt = [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC];
$server = "mysql:host={$c['host']};port=".($c['port'] ?? 3306).";charset=utf8mb4";
function q($sql, $args=[]) { global $pdo; $s=$pdo->prepare($sql); $s->execute($args); return $s; }
