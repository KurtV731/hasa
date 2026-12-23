<?php
declare(strict_types=1);

function hasaShareLedgerSchema(): string
{
    return "CREATE TABLE IF NOT EXISTS hasa_share_ledger (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        owner_user_id BIGINT UNSIGNED NOT NULL,
        round_number SMALLINT UNSIGNED NOT NULL,
        player VARCHAR(120) NOT NULL,
        player_key VARBINARY(480) NOT NULL,
        movement VARCHAR(12) CHARACTER SET ascii NOT NULL,
        amount BIGINT UNSIGNED NOT NULL,
        traded_on DATE NOT NULL,
        source_message_id VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin NULL,
        request_key CHAR(32) CHARACTER SET ascii COLLATE ascii_bin NULL,
        cancelled_at DATETIME NULL,
        UNIQUE KEY uq_share_report(owner_user_id,round_number,source_message_id),
        UNIQUE KEY uq_share_request(owner_user_id,round_number,request_key),
        KEY ix_share_date(owner_user_id,round_number,traded_on,id),
        FOREIGN KEY(owner_user_id) REFERENCES hasa_users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";
}

function hasaShareLedgerAvailable(PDO $pdo): bool
{
    try {
        $pdo->query('SELECT id FROM hasa_share_ledger LIMIT 0');
        return true;
    } catch (PDOException $error) {
        if ($error->getCode() !== '42S02') throw $error;
        return false;
    }
}

function hasaShareMovements(): array
{
    return [
        'deposit'=>'Zur Verwahrung erhalten',
        'return'=>'An Spieler zurückgegeben',
        'other_in'=>'Sonstiger Eingang',
        'other_out'=>'Sonstiger Ausgang',
    ];
}

function hasaSharePlayerKey(string $name): string
{
    return mb_strtolower(trim(preg_replace('/\s+/u', ' ', $name)), 'UTF-8');
}

function hasaShareAmount(mixed $input): ?int
{
    if (!is_string($input)) return null;
    $input = trim(str_replace(["’","\u{00A0}","\u{202F}"], ["'"," "," "], $input));
    if (!preg_match("/^(?:[0-9]+|[0-9]{1,3}([.' ])[0-9]{3}(?:\\1[0-9]{3})*)$/D", $input)) return null;
    $digits = ltrim(str_replace(['.',"'",' '], '', $input), '0');
    return $digits !== '' && strlen($digits) <= 15 ? (int)$digits : null;
}

function hasaShareDate(mixed $value): ?string
{
    if (!is_string($value) || !preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D', $value, $parts)) return null;
    return (int)$parts[1] >= 1000 && checkdate((int)$parts[2], (int)$parts[3], (int)$parts[1]) ? $value : null;
}

function hasaShareIncomingReport(array $row): ?array
{
    $text = hasaArchivedReportText($row['details_text']);
    if (!preg_match('/^Gildenaktien in unser Depot übertragen!\s+Der Spieler\s+(.+?)\s+hat uns freundlicherweise\s+([0-9][0-9.\x{27}’ \x{00A0}\x{202F}]*)\s+Aktien in unser Depot übertragen lassen(?=[.!\s]|$)/isu', $text, $match)) return null;
    $amount = hasaShareAmount(trim($match[2]));
    $player = trim(preg_replace('/\s+/u', ' ', $match[1]));
    $order = $row['reported_order'] ?? '';
    $date = preg_match('/^\d{14}$/D', $order)
        ? hasaShareDate(substr($order,0,4).'-'.substr($order,4,2).'-'.substr($order,6,2))
        : null;
    if ($amount === null || $date === null || $player === '' || mb_strlen($player,'UTF-8') > 120) return null;
    return ['player'=>$player, 'amount'=>$amount, 'traded_on'=>$date, 'message_id'=>$row['message_id']];
}

function hasaShareManualEntry(PDO $pdo, array $scope, array $input): void
{
    $player = $input['player'] ?? null;
    $movement = $input['movement'] ?? null;
    $amount = hasaShareAmount($input['amount'] ?? null);
    $date = hasaShareDate($input['traded_on'] ?? null);
    $key = $input['request_key'] ?? null;
    if (!is_string($player) || !is_string($movement) || !isset(hasaShareMovements()[$movement])
        || $amount === null || $date === null || !is_string($key) || !preg_match('/^[a-f0-9]{32}$/D', $key)) {
        throw new InvalidArgumentException('Bitte Spieler, Buchungsart, Datum und eine ganze Stückzahl eingeben.');
    }
    $player = trim(preg_replace('/\s+/u', ' ', $player) ?? '');
    if ($player === '' || mb_strlen($player,'UTF-8') > 120) throw new InvalidArgumentException('Bitte einen Spielernamen eingeben.');
    $query = $pdo->prepare('INSERT INTO hasa_share_ledger
        (owner_user_id,round_number,player,player_key,movement,amount,traded_on,request_key)
        VALUES (?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE id=id');
    $query->execute([...$scope, $player, hasaSharePlayerKey($player), $movement, $amount, $date, $key]);
}

function hasaShareOpenReportSql(): string
{
    return "SELECT e.message_id,e.reported_order,e.details_text FROM hasa_event_reports e
        WHERE e.owner_user_id=? AND e.round_number=? AND e.subject='Aktien übertragen' AND e.details_text IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM hasa_share_ledger l WHERE l.owner_user_id=e.owner_user_id
            AND l.round_number=e.round_number AND l.source_message_id=e.message_id)";
}

function hasaShareBookReport(PDO $pdo, array $scope, array $input): void
{
    $message = $input['message'] ?? null;
    $movement = $input['movement'] ?? null;
    if (!is_string($message) || !preg_match('/^[A-Za-z0-9_.:-]{1,80}$/D', $message)
        || !in_array($movement, ['deposit','other_in'], true)) {
        throw new InvalidArgumentException('Bitte eine Gutschrift und eine Buchungsart auswählen.');
    }
    $query = $pdo->prepare(hasaShareOpenReportSql().' AND e.message_id=? FOR UPDATE');
    $query->execute([...$scope, $message]);
    $row = $query->fetch();
    $report = $row ? hasaShareIncomingReport($row) : null;
    if ($report === null) throw new InvalidArgumentException('Diese Gutschrift ist schon gebucht oder ihr Text ist nicht verfügbar.');
    $playerKey = hasaSharePlayerKey($report['player']);
    $query = $pdo->prepare("SELECT id,movement FROM hasa_share_ledger WHERE owner_user_id=? AND round_number=?
        AND player_key=? AND traded_on=? AND amount=? AND movement IN ('deposit','other_in')
        AND cancelled_at IS NULL AND source_message_id IS NULL ORDER BY id FOR UPDATE");
    $query->execute([...$scope,$playerKey,$report['traded_on'],$report['amount']]);
    $matches = $query->fetchAll();
    $existing = $input['existing'] ?? null;
    if ($matches && $existing === null) {
        throw new InvalidArgumentException('Zu dieser Gutschrift gibt es einen passenden manuellen Eintrag. Bitte auswählen, wie der Beleg gebucht werden soll.');
    }
    if ($existing !== null && $existing !== 'new') {
        $matches = array_column($matches, 'movement', 'id');
        if (!is_string($existing) || !ctype_digit($existing) || ($matches[$existing] ?? null) !== $movement) {
            throw new InvalidArgumentException('Bitte einen passenden Eintrag und dieselbe Buchungsart auswählen.');
        }
        $query = $pdo->prepare('UPDATE hasa_share_ledger SET source_message_id=? WHERE id=? AND owner_user_id=? AND round_number=?');
        $query->execute([$message,$existing,...$scope]);
        return;
    }
    $query = $pdo->prepare('INSERT INTO hasa_share_ledger
        (owner_user_id,round_number,player,player_key,movement,amount,traded_on,source_message_id) VALUES (?,?,?,?,?,?,?,?)');
    $query->execute([...$scope,$report['player'],$playerKey,$movement,$report['amount'],$report['traded_on'],$message]);
}

function hasaShareCancelEntry(PDO $pdo, array $scope, mixed $id): void
{
    if (!is_string($id) || !preg_match('/^[0-9]{1,19}$/D', $id)) throw new InvalidArgumentException('Buchung nicht gefunden.');
    $query = $pdo->prepare('UPDATE hasa_share_ledger SET cancelled_at=UTC_TIMESTAMP(),source_message_id=NULL
        WHERE owner_user_id=? AND round_number=? AND id=? AND cancelled_at IS NULL');
    $query->execute([...$scope,$id]);
}

function hasaShareBalance(array $entries): array
{
    $balances = [];
    $in = $out = 0;
    foreach ($entries as $entry) {
        if ($entry['cancelled_at'] !== null) continue;
        $kind = $entry['movement'];
        $amount = (int)$entry['amount'];
        if (in_array($kind,['deposit','other_in'],true)) $in += $amount;
        else $out += $amount;
        if (!in_array($kind,['deposit','return'],true)) continue;
        $key = $entry['player_key'];
        $balances[$key] ??= ['player'=>$entry['player'],'deposit'=>0,'return'=>0];
        $balances[$key][$kind] += $amount;
    }
    foreach ($balances as &$balance) {
        $balance['open'] = $balance['deposit'] - $balance['return'];
    }
    unset($balance);
    uasort($balances, static fn(array $a,array $b): int => ($b['open'] <=> $a['open']) ?: strnatcasecmp($a['player'],$b['player']));
    $open = array_sum(array_map(static fn(array $balance): int => max(0,$balance['open']), $balances));
    return ['players'=>$balances,'open'=>$open,'in'=>$in,'out'=>$out];
}
