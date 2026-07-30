# schema migration readback

この結果はローカルAPI忠実モックによる。実Google Sheetsの受入結果ではない。

| 経路 | 移行前schema | 結果 | schema version | 生成一覧 | 備考 |
|---|---|---|---|---|---|
| 空台帳 | なし | 初期セットアップ成功 | production_seed_v1 | Ai／Rena／Narumi | 3人とも新規seedのためON |
| 親候補相当 | designer_ledger_v1 | 非破壊移行成功 | production_seed_v1 | Ai | 既存OFFのRena／Narumiを無断でONへ戻さない |
| legacy minimal | legacy_minimal_v1 | 非破壊移行成功 | production_seed_v1 | Ai | 旧190行から動的容量へ拡張 |
| 同版再実行 | production_seed_v1 | already-current | production_seed_v1 | 再描画0 | 新規0、補完0、値変更0、行挿入0 |

- Document Lock取得／解放: 18/18
- 親候補移行の退避: 退避_設定_20260730_090000
- 親候補移行の既存OFF: 2
- legacy移行の行容量増分: 233
- 管理シートの手動削除・手動退避を正式手順にしていない。
