# fresh／legacy／parent migration比較

| fixture | 開始条件 | schema識別 | 自動退避 | 容量拡張 | 成功後 |
|---|---|---|---|---|---|
| Fresh setup | 管理対象シートなし | 新規 | 不要 | 本番seed容量で新規作成 | 3人・3一覧 |
| Parent candidate | 使い方・命名ルール・差分確認あり | designer_ledger_v1 | あり | あり | 本番schema、既存OFF保持 |
| Legacy minimal | Ai 23件、補助シートなし | legacy_minimal_v1 | あり | あり | 本番schema、既存OFF保持 |

空台帳は「初期セットアップ」、既存台帳は「本番初期値へ移行」を使用する。どちらも利用者による管理シート削除を必要としない。
