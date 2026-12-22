<?php // Run once: creates the database, tables and demo data
require 'db.php';
if (!in_array($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1', ['127.0.0.1','::1'])) exit('Local only');
$pdo = new PDO($server, $c['user'], $c['pass'], $opt);
$pdo->exec("CREATE DATABASE IF NOT EXISTS `{$c['db']}`"); $pdo->exec("USE `{$c['db']}`");
foreach ([
 'users(id VARCHAR(20) PRIMARY KEY, role VARCHAR(10), email VARCHAR(190) UNIQUE, pass_hash VARCHAR(255), status VARCHAR(10), created DATE, profile TEXT)',
 'jobs(id VARCHAR(20) PRIMARY KEY, companyId VARCHAR(20), title VARCHAR(150), field VARCHAR(30), location VARCHAR(50), duration INT, allowance INT, deadline DATE, `desc` TEXT, req TEXT, status VARCHAR(10), created DATE)',
 'apps(id VARCHAR(20) PRIMARY KEY, jobId VARCHAR(20), studentId VARCHAR(20), companyId VARCHAR(20), jobTitle VARCHAR(150), companyName VARCHAR(150), note TEXT, status VARCHAR(15), date DATE, UNIQUE(jobId,studentId))',
 'messages(id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100), email VARCHAR(190), phone VARCHAR(30), message TEXT, date DATE)'
] as $t) $pdo->exec("CREATE TABLE IF NOT EXISTS $t");
if (q('SELECT COUNT(*) n FROM users')->fetch()['n']) exit("Already set up.\n");
$d = json_decode(file_get_contents('seed.json'), true);
$shift = (new DateTime($d['made']))->diff(new DateTime('today'))->format('%r%a');
$date = fn($s) => date('Y-m-d', strtotime("$s $shift days"));
$pw = ['admin'=>'Admin@123','company'=>'Company@123','student'=>'Student@123'];
foreach ($d['users'] as $u) {
  $p = array_diff_key($u, array_flip(['id','role','email','status','created']));
  q('INSERT INTO users VALUES(?,?,?,?,?,?,?)', [$u['id'],$u['role'],$u['email'],password_hash($pw[$u['role']],PASSWORD_DEFAULT),$u['status'],$date($u['created']),json_encode($p)]);
}
foreach (['jobs'=>$d['jobs'],'apps'=>$d['apps']] as $table=>$rows) foreach ($rows as $r) {
  foreach (['deadline','created','date'] as $k) if (isset($r[$k])) $r[$k]=$date($r[$k]);
  $cols = implode(',', array_map(fn($k)=>"`$k`", array_keys($r)));
  q("INSERT INTO $table($cols) VALUES(".rtrim(str_repeat('?,',count($r)),',').")", array_values($r));
}
echo "Setup complete.\n";
