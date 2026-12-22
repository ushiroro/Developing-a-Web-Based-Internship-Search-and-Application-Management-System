<?php
require 'db.php';
session_set_cookie_params(['httponly'=>true,'samesite'=>'Strict']); session_start();
header('Content-Type: application/json'); header('Cache-Control: no-store');
function out($data) { echo json_encode($data); exit; }
function fail($msg, $code=400) { http_response_code($code); out(['ok'=>false,'error'=>$msg]); }
function need($cond) { if (!$cond) fail('You are not allowed to do that.', 403); }
function newId() { return bin2hex(random_bytes(8)); }
function userRow($r) { $p=json_decode($r['profile'],true) ?: []; unset($r['profile'],$r['pass_hash']); return $p+$r; }
function resumeFile($id) { return __DIR__.'/resumes/'.hash('sha256',$id).'.php'; }
function profile($in) {
  $p=[]; foreach (['name','phone','contact','industry','location','website','about','university','course','year','field','skills'] as $k)
    if (isset($in[$k]) && is_scalar($in[$k])) $p[$k]=mb_substr(trim($in[$k]),0,1000);
  if (isset($p['name']) && mb_strlen($p['name'])<2) fail('Name is too short.');
  if (!empty($p['website']) && !preg_match('#^https?://#i',$p['website'])) fail('Website must start with http:// or https://');
  return $p;
}
function job($in) {
  $j=[]; foreach (['title','field','location','duration','allowance','deadline','desc','req','status'] as $k) if (isset($in[$k])) $j[$k]=trim($in[$k]);
  if (isset($j['title']) && $j['title']==='') fail('Title is required.');
  if (isset($j['allowance']) && (!is_numeric($j['allowance']) || $j['allowance']<0)) fail('Invalid allowance.');
  if (isset($j['duration']) && (!is_numeric($j['duration']) || $j['duration']<1)) fail('Invalid duration.');
  if (isset($j['deadline']) && !preg_match('/^\d{4}-\d\d-\d\d$/',$j['deadline'])) fail('Invalid deadline.');
  if (isset($j['status']) && !in_array($j['status'],['open','closed','removed'])) fail('Invalid status.');
  return $j;
}
function update($table, $id, $set) {
  if (!$set) return;
  $sql=implode(',', array_map(fn($k)=>"`$k`=?", array_keys($set)));
  q("UPDATE $table SET $sql WHERE id=?", [...array_values($set), $id]);
}
try {
  $pdo = new PDO("$server;dbname={$c['db']}", $c['user'], $c['pass'], $opt);
  $me = q("SELECT * FROM users WHERE id=? AND status='active'", [$_SESSION['uid'] ?? ''])->fetch() ?: null;
  $role = $me['role'] ?? 'guest'; $uid = $me['id'] ?? ''; $admin = $role==='admin';
  $action = $_GET['action'] ?? 'state';

  if ($action==='state') {
    $apps = $admin ? q('SELECT * FROM apps')->fetchAll()
      : q('SELECT * FROM apps WHERE '.($role==='company'?'companyId':'studentId').'=?', [$uid])->fetchAll();
    $applicants = array_column($apps,'studentId'); $users=[]; $resumes=[];
    foreach (q('SELECT * FROM users')->fetchAll() as $r) {
      $seen = $admin || $r['id']===$uid || ($role==='company' && in_array($r['id'],$applicants));
      if ($seen || $r['role']==='company') { $u=userRow($r); if (!$seen) unset($u['phone'],$u['contact'],$u['email']); }
      else $u=['id'=>$r['id'],'role'=>$r['role'],'name'=>''];  // count only
      $users[]=$u;
      if ($seen && is_file($f=resumeFile($r['id']))) $resumes[$r['id']]=json_decode(explode("\n",file_get_contents($f),2)[1]);
    }
    out(['me'=>$me?userRow($me):null,'users'=>$users,'jobs'=>q('SELECT * FROM jobs')->fetchAll(),'apps'=>$apps,'resumes'=>(object)$resumes]);
  }

  // every change must be a POST sent by our own script (CSRF protection)
  need($_SERVER['REQUEST_METHOD']==='POST' && ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '')==='XMLHttpRequest');
  $in = json_decode(file_get_contents('php://input'), true) ?: [];
  $id = $in['id'] ?? ''; $data = $in['data'] ?? [];

  switch ($action) {
    case 'register':
      $email=strtolower(trim($data['email']??'')); $pw=$data['password']??''; $p=profile($data['profile']??[]);
      if (!in_array($data['role']??'',['student','company'])) fail('Invalid role.');
      if (!filter_var($email,FILTER_VALIDATE_EMAIL)) fail('Enter a valid email address.');
      if (strlen($pw)<8 || !preg_match('/[A-Za-z]/',$pw) || !preg_match('/\d/',$pw)) fail('Use at least 8 characters with letters and numbers.');
      if (empty($p['name'])) fail('Name is required.');
      if (q('SELECT 1 FROM users WHERE email=?',[$email])->fetch()) fail('This email is already registered.');
      q("INSERT INTO users VALUES(?,?,?,?,'active',CURDATE(),?)",[newId(),$data['role'],$email,password_hash($pw,PASSWORD_DEFAULT),json_encode($p)]);
      break;
    case 'login':
      $u=q('SELECT * FROM users WHERE email=?',[strtolower(trim($data['email']??''))])->fetch();
      if (!$u || !password_verify($data['password']??'',$u['pass_hash'])) fail('Incorrect email or password.');
      if ($u['status']!=='active') fail('This account has been suspended. Please contact the administrator.');
      session_regenerate_id(true); $_SESSION['uid']=$u['id']; out(['ok'=>true,'user'=>userRow($u)]);
    case 'logout': session_destroy(); break;
    case 'updateUser':
      need($me && ($admin || $id===$uid));
      $u=q('SELECT * FROM users WHERE id=?',[$id])->fetch(); need($u);
      $set=['profile'=>json_encode(array_merge(json_decode($u['profile'],true),profile($data)))];
      if ($admin && in_array($data['status']??'',['active','suspended'])) $set['status']=$data['status'];
      update('users',$id,$set); break;
    case 'removeUser':
      need($admin && $id!==$uid);
      q('DELETE FROM apps WHERE studentId=? OR companyId=?',[$id,$id]); q('DELETE FROM jobs WHERE companyId=?',[$id]);
      q('DELETE FROM users WHERE id=?',[$id]); if (is_file(resumeFile($id))) unlink(resumeFile($id)); break;
    case 'addJob':
      need($role==='company'); $j=job($data);
      if (count(array_intersect_key($j,array_flip(['title','field','location','duration','allowance','deadline','desc'])))<7) fail('Fill in all required fields.');
      $j=['id'=>newId(),'companyId'=>$uid,'status'=>'open','created'=>date('Y-m-d')]+$j;
      q('INSERT INTO jobs(`'.implode('`,`',array_keys($j)).'`) VALUES('.rtrim(str_repeat('?,',count($j)),',').')',array_values($j));
      out(['ok'=>true,'job'=>$j]);
    case 'updateJob': case 'removeJob':
      $j=q('SELECT * FROM jobs WHERE id=?',[$id])->fetch();
      need($j && ($admin || ($role==='company' && $j['companyId']===$uid)));
      if ($action==='removeJob') q('DELETE FROM jobs WHERE id=?',[$id]);
      else { need($admin || $j['status']!=='removed'); update('jobs',$id,job($data)); }
      break;
    case 'addApp':
      need($role==='student');
      $j=q("SELECT j.*, u.profile FROM jobs j JOIN users u ON u.id=j.companyId AND u.status='active' WHERE j.id=? AND j.status='open' AND deadline>=CURDATE()",[$data['jobId']??''])->fetch();
      if (!$j) fail('This internship is no longer open.');
      if (!is_file(resumeFile($uid))) fail('Upload your resume first.');
      if (q('SELECT 1 FROM apps WHERE jobId=? AND studentId=?',[$j['id'],$uid])->fetch()) fail('You have already applied.');
      $note=trim($data['note']??''); if (mb_strlen($note)<20) fail('Please write at least 20 characters.');
      q("INSERT INTO apps VALUES(?,?,?,?,?,?,?,'Pending',CURDATE())",[newId(),$j['id'],$uid,$j['companyId'],$j['title'],json_decode($j['profile'],true)['name'],$note]); break;
    case 'updateApp': case 'removeApp':
      $a=q('SELECT * FROM apps WHERE id=?',[$id])->fetch(); need($a);
      $owner=$role==='company' && $a['companyId']===$uid;
      if ($action==='removeApp') { need($admin || ($a['studentId']===$uid && $a['status']==='Pending')); q('DELETE FROM apps WHERE id=?',[$id]); break; }
      need($admin || $owner);
      if (isset($data['status']) && !in_array($data['status'],['Pending','Shortlisted','Rejected','Accepted'])) fail('Invalid status.');
      update('apps',$id,array_intersect_key($data,array_flip(['status','jobTitle','companyName']))); break;
    case 'setResume':
      need($role==='student');
      if (!preg_match('/\.(pdf|docx?)$/i',$data['name']??'') || ($data['size']??0)>1048576 || strlen($data['data']??'')>1500000) fail('PDF, DOC or DOCX up to 1 MB only.');
      if (!preg_match('#^data:[\w.+/-]*;base64,[A-Za-z0-9+/=]+$#',$data['data'])) fail('Invalid file.');
      if (!is_dir(__DIR__.'/resumes')) mkdir(__DIR__.'/resumes');
      file_put_contents(resumeFile($uid),"<?php exit; ?>\n".json_encode($data)); break;
    case 'clearResume': need($role==='student'); if (is_file(resumeFile($uid))) unlink(resumeFile($uid)); break;
    case 'addMessage':
      if (empty($data['message']) || !filter_var($data['email']??'',FILTER_VALIDATE_EMAIL)) fail('Check your email and message.');
      q('INSERT INTO messages(name,email,phone,message,date) VALUES(?,?,?,?,CURDATE())',[$data['name']??'',$data['email'],$data['phone']??'',$data['message']]); break;
    default: fail('Unknown action.',404);
  }
  out(['ok'=>true]);
} catch (PDOException $e) { error_log($e->getMessage()); fail('Database error. Has setup.php been run?',500); }
