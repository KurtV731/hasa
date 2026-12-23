<?php
declare(strict_types=1);
require __DIR__.'/auth.php';
require __DIR__.'/galaxy-access.php';
require __DIR__.'/events-service.php';

$user = hasaRequireUser();
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    header('Allow: GET');
    hasaAuthError('Ungültige Anfrage.', 405);
}
header('Cache-Control: private, no-store');
$pdo = hasaPdo();
if (!hasaEventsAvailable($pdo)) {
    hasaAuthError('Das Berichtsarchiv ist noch nicht eingerichtet.', 503);
}

$round = hasaRound($_GET['round'] ?? null);
$message = $_GET['message'] ?? '';
$search = $_GET['q'] ?? '';
$offset = filter_var($_GET['offset'] ?? 0, FILTER_VALIDATE_INT);
if (!is_string($message) || ($message !== '' && !preg_match('/^[A-Za-z0-9_.:-]{1,80}$/D', $message))
    || !is_string($search) || mb_strlen($search, 'UTF-8') > 120 || $offset === false || $offset < 0) {
    hasaAuthError('Ungültige Anfrage.', 400);
}
$search = trim($search);
$filters = "owner_user_id=? AND round_number=? AND details_text<>'' AND details_text NOT LIKE '[HASA Zustandsvergleich]%'";
$params = [(int)$user['id'], $round];
$listUrl = 'report-archive.php?'.http_build_query(['round'=>$round, 'q'=>$search]);
$navigation = '<nav><a href="events.php?view=hub&amp;round='.$round.'">Ereignisse und Scans</a> · '
    .'<a href="'.hasaAuthEscape($listUrl).'">Gesicherte Berichte</a> · '
    .'<a href="share-ledger.php?round='.$round.'">Aktienbuch</a></nav>';

if ($message !== '') {
    $query = $pdo->prepare('SELECT subject,reported_game_time,details_text FROM hasa_event_reports WHERE '.$filters.' AND message_id=?');
    $query->execute([...$params, $message]);
    $report = $query->fetch();
    if (!$report || ($original = hasaArchivedReportText($report['details_text'])) === '') {
        hasaAuthError('Für diese Meldung liegt kein gesicherter Berichtstext vor.', 404);
    }
    $body = $navigation.'<h1>'.hasaAuthEscape($report['subject']).'</h1>'
        .'<p>'.hasaAuthEscape($report['reported_game_time'] ?? 'Spielzeit unbekannt').'</p>'
        .'<p style="white-space:pre-wrap;overflow-wrap:anywhere">'.hasaAuthEscape($original).'</p>';
    hasaAuthPage($report['subject'], $body, false);
    exit;
}

if ($search !== '') {
    $term = '%'.strtr($search, ['!'=>'!!', '%'=>'!%', '_'=>'!_']).'%';
    $filters .= " AND (subject LIKE ? ESCAPE '!' OR details_text LIKE ? ESCAPE '!')";
    array_push($params, $term, $term);
}
$pageSize = 25;
$query = $pdo->prepare('SELECT message_id,subject,reported_game_time FROM hasa_event_reports WHERE '.$filters
    .' ORDER BY reported_order DESC,id DESC LIMIT '.($pageSize + 1).' OFFSET '.$offset);
$query->execute($params);
$rows = $query->fetchAll();
$body = $navigation.'<h1>Gesicherte Berichte</h1>'
    .'<form method="get" action="report-archive.php"><input type="hidden" name="round" value="'.$round.'">'
    .'<label>Betreff oder Berichtstext <input name="q" maxlength="120" value="'.hasaAuthEscape($search).'"></label> '
    .'<button type="submit">Suchen</button></form>';
if (!$rows) {
    $body .= '<p>Keine gesicherten Berichtstexte gefunden.</p>';
} else {
    $body .= '<ul>';
    foreach (array_slice($rows, 0, $pageSize) as $report) {
        $url = $listUrl.'&message='.rawurlencode($report['message_id']);
        $body .= '<li><a href="'.hasaAuthEscape($url).'">'.hasaAuthEscape($report['subject']).'</a> · '
            .hasaAuthEscape($report['reported_game_time'] ?? 'Spielzeit unbekannt').'</li>';
    }
    $body .= '</ul>';
}
if ($offset > 0) {
    $body .= '<a href="'.hasaAuthEscape($listUrl.'&offset='.max(0, $offset - $pageSize)).'">Neuere Berichte</a> ';
}
if (count($rows) > $pageSize) {
    $body .= '<a href="'.hasaAuthEscape($listUrl.'&offset='.($offset + $pageSize)).'">Ältere Berichte</a>';
}
hasaAuthPage('Gesicherte Berichte', $body, false);
