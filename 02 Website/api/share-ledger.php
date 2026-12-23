<?php
declare(strict_types=1);
require __DIR__.'/auth.php';
require __DIR__.'/galaxy-access.php';
require __DIR__.'/events-service.php';
require __DIR__.'/share-ledger-service.php';

$user = hasaRequireUser();
$round = hasaRound($_GET['round'] ?? null);
$scope = [(int)$user['id'], $round];
$url = 'share-ledger.php?round='.$round;
$archive = 'report-archive.php?round='.$round;
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if (!in_array($method,['GET','POST'],true)) {
    header('Allow: GET, POST');
    hasaAuthError('Ungültige Anfrage.',405);
}
$pdo = hasaPdo();
$canInstall = (int)($user['can_manage_user_admins'] ?? 0) === 1;
$csrf = '<input type="hidden" name="csrf" value="'.hasaAuthEscape(hasaAuthCsrf()).'">';
$action = $method === 'POST' ? ($_POST['action'] ?? '') : '';
$error = '';
if ($method === 'POST') hasaAuthCheckCsrf();

if (!hasaShareLedgerAvailable($pdo)) {
    if ($action === 'install') {
        if (!$canInstall) hasaAuthError('Die Einrichtung ist der Benutzerleitung vorbehalten.',403);
        try {
            $pdo->exec(hasaShareLedgerSchema());
            hasaAuthRedirect($url);
        } catch (PDOException $exception) {
            error_log('HASA Aktienbuch: Einrichtung fehlgeschlagen ('.$exception->getCode().')');
            $error = '<p class="error">Das Aktienbuch konnte nicht eingerichtet werden.</p>';
        }
    }
    $form = $canInstall
        ? '<form method="post" action="'.hasaAuthEscape($url).'">'.$csrf.'<button name="action" value="install">Aktienbuch einrichten</button></form>'
        : '<p>Die Benutzerleitung muss das Aktienbuch einmalig einrichten.</p>';
    hasaAuthPage('Aktienbuch',$error.$form);
    exit;
}

$hasReports = hasaEventsAvailable($pdo);
if ($method === 'POST') {
    $pdo->beginTransaction();
    try {
        hasaAuthLockWrite($pdo,$user);
        match ($action) {
            'manual' => hasaShareManualEntry($pdo,$scope,$_POST),
            'report' => $hasReports ? hasaShareBookReport($pdo,$scope,$_POST) : throw new InvalidArgumentException('Das Berichtsarchiv ist noch nicht verfügbar.'),
            'cancel' => hasaShareCancelEntry($pdo,$scope,$_POST['entry'] ?? null),
            default => throw new InvalidArgumentException('Unbekannte Aktion.'),
        };
        $pdo->commit();
        hasaAuthRedirect($url.'&saved=1');
    } catch (InvalidArgumentException $exception) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        $error = '<p class="error" role="alert">'.hasaAuthEscape($exception->getMessage()).'</p>';
    } catch (Throwable $exception) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $exception;
    }
}

$query = $pdo->prepare('SELECT * FROM hasa_share_ledger WHERE owner_user_id=? AND round_number=? ORDER BY traded_on DESC,id DESC');
$query->execute($scope);
$entries = $query->fetchAll();
$balance = hasaShareBalance($entries);
$movements = hasaShareMovements();
$format = static fn(int $amount): string => number_format($amount,0,',','.');
$asDate = static fn(string $date): string => substr($date,8,2).'.'.substr($date,5,2).'.'.substr($date,0,4);
$makeOptions = static function (array $choices, mixed $selected = null): string {
    $options = '<option value=""'.($selected === null ? ' selected' : '').' disabled>Bitte wählen</option>';
    foreach ($choices as $key => $label) {
        $options .= '<option value="'.hasaAuthEscape((string)$key).'"'.($selected === $key ? ' selected' : '').'>'
            .hasaAuthEscape($label).'</option>';
    }
    return $options;
};
$formStart = '<form method="post" action="'.hasaAuthEscape($url).'">'.$csrf;
$body = '<style>body{max-width:980px;margin-top:1.5rem}th,td{text-align:left;padding:.45rem .7rem;border-bottom:1px solid #475569}table{width:100%;border-collapse:collapse}.number{text-align:right;white-space:nowrap}select{font:inherit;max-width:100%;padding:.4rem}summary{cursor:pointer}section,details{margin:1rem 0}.scroll{overflow:auto}.compact{padding:.5rem .85rem}.inputs{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:.5rem}</style>'
    .'<nav><a href="'.hasaAuthEscape($archive).'">Gesicherte Berichte</a></nav><h1>Aktienbuch</h1>'
    .'<p>Spielrunde '.$round.' · Gildenaktien</p>'.$error;
if (($_GET['saved'] ?? '') === '1' && $error === '') $body .= '<p role="status">Buchung gespeichert.</p>';

$body .= '<h2>Offene Rückgaben</h2>';
if (!$balance['players']) {
    $body .= '<p>In dieser Runde sind noch keine Verwahrungen gebucht.</p>';
} else {
    $body .= '<p><strong>'.$format($balance['open']).' Aktien laut Buchungen zurückzugeben</strong></p>'
        .'<div class="scroll"><table><thead><tr><th>Spieler</th><th class="number">Erhalten</th><th class="number">Zurückgegeben</th><th class="number">Offen</th></tr></thead><tbody>';
    foreach ($balance['players'] as $row) {
        $open = $row['open'] < 0
            ? $format(-$row['open']).' mehr zurückgegeben als erfasst'
            : $format($row['open']);
        $body .= '<tr><th scope="row">'.hasaAuthEscape($row['player']).'</th><td class="number">'.$format($row['deposit'])
            .'</td><td class="number">'.$format($row['return']).'</td><td class="number">'.$open.'</td></tr>';
    }
    $body .= '</tbody></table></div>';
}

$manual = $action === 'manual' && $error !== '' ? $_POST : [];
$today = (new DateTimeImmutable('today',new DateTimeZone('Europe/Berlin')))->format('Y-m-d');
$value = static fn(string $field, string $fallback = ''): string =>
    hasaAuthEscape(is_string($manual[$field] ?? null) ? $manual[$field] : $fallback);
$body .= '<h2>Buchung erfassen</h2>'.$formStart
    .'<input type="hidden" name="request_key" value="'.bin2hex(random_bytes(16)).'">'
    .'<div class="inputs"><label>Spieler <input name="player" maxlength="120" required value="'.$value('player').'"></label>'
    .'<label>Buchungsart <select name="movement" required>'.$makeOptions($movements,$manual['movement'] ?? null).'</select></label>'
    .'<label>Aktien <input name="amount" inputmode="numeric" maxlength="26" required value="'.$value('amount').'"></label>'
    .'<label>Datum <input type="date" name="traded_on" required value="'.$value('traded_on',$today).'"></label></div>'
    .'<button name="action" value="manual">Buchung speichern</button></form>';

if ($hasReports) {
    $query = $pdo->prepare(hasaShareOpenReportSql().' ORDER BY e.reported_order DESC,e.id DESC');
    $query->execute($scope);
    $body .= '<h2>Gutschriften aus Berichten</h2>';
    $found = false;
    $manuallyEntered = [];
    foreach ($entries as $entry) {
        if ($entry['cancelled_at'] !== null || $entry['source_message_id'] !== null
            || !in_array($entry['movement'],['deposit','other_in'],true)) continue;
        $manuallyEntered[$entry['player_key']][$entry['traded_on']][$entry['amount']][] = $entry;
    }
    foreach ($query as $row) {
        $report = hasaShareIncomingReport($row);
        if ($report === null) continue;
        $found = true;
        $message = hasaAuthEscape($report['message_id']);
        $body .= '<details'.(($action === 'report' && ($_POST['message'] ?? '') === $report['message_id'] && $error !== '') ? ' open' : '').'>'
            .'<summary>'.hasaAuthEscape($report['player']).' · +'.$format($report['amount']).' · '.$asDate($report['traded_on']).'</summary>'
            .$formStart.'<input type="hidden" name="message" value="'.$message.'">'
            .'<p><a href="'.hasaAuthEscape($archive.'&message='.rawurlencode($report['message_id'])).'">Originalbeleg ansehen</a></p>'
            .'<label>Buchungsart <select name="movement" required>'.$makeOptions(array_intersect_key($movements,['deposit'=>true,'other_in'=>true])).'</select></label>';
        $matches = $manuallyEntered[hasaSharePlayerKey($report['player'])][$report['traded_on']][$report['amount']] ?? [];
        if ($matches) {
            $choices = ['new'=>'Weitere Übertragung als neue Buchung erfassen'];
            foreach ($matches as $match) $choices[$match['id']] = 'Beleg mit manueller Buchung '.$match['id'].' verbinden ('.$movements[$match['movement']].')';
            $body .= '<label>Passende manuelle Buchung vorhanden <select name="existing" required>'.$makeOptions($choices).'</select></label>';
        }
        $body .= '<button name="action" value="report">Gutschrift übernehmen</button></form></details>';
    }
    if (!$found) $body .= '<p>Keine ungebuchten Gutschriften mit lesbarem Berichtstext gefunden.</p>';
}

$body .= '<h2>Buchungen</h2><p>Eingänge '.$format($balance['in']).' · Ausgänge '.$format($balance['out'])
    .' · Saldo der Buchungen '.$format($balance['in']-$balance['out']).'</p>';
if ($entries) {
    $body .= '<div class="scroll"><table><thead><tr><th>Datum</th><th>Spieler</th><th>Buchungsart</th><th class="number">Aktien</th><th>Beleg oder Aktion</th></tr></thead><tbody>';
    foreach ($entries as $entry) {
        $id = (string)$entry['id'];
        $source = $entry['source_message_id'];
        $controls = $source !== null
            ? '<a href="'.hasaAuthEscape($archive.'&message='.rawurlencode($source)).'">Beleg</a> '
            : 'Manuell ';
        if ($entry['cancelled_at'] === null) {
            $controls .= '<details><summary>Stornieren</summary>'.$formStart
                .'<input type="hidden" name="entry" value="'.$id.'"><button name="action" value="cancel">Buchung stornieren</button></form></details>';
        } else {
            $controls = 'Storniert';
        }
        $body .= '<tr><td>'.$asDate($entry['traded_on']).'</td><td>'.hasaAuthEscape($entry['player']).'</td><td>'
            .$movements[$entry['movement']].'</td><td class="number">'
            .(in_array($entry['movement'],['return','other_out'],true) ? '−' : '+')
            .$format((int)$entry['amount']).'</td><td>'.$controls.'</td></tr>';
    }
    $body .= '</tbody></table></div>';
}
hasaAuthPage('Aktienbuch',$body,false);
