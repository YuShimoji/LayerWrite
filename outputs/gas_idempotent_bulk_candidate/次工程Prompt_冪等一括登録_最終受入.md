# 次工程Prompt：冪等一括登録後継候補の実Google Sheets最終統合受入

## 対象

- 基線: src/character_asset_sheet_preview.gs
- 直接追加候補: candidates/direct-add/character_asset_sheet_direct_add_candidate.gs
- 親一括候補: candidates/bulk-definition/character_asset_sheet_bulk_definition_candidate.gs
- 冪等後継候補: candidates/idempotent-bulk/character_asset_sheet_idempotent_bulk_candidate.gs
- 親一括候補SHA-256: 070E965D5FA35E498AAA043341503781EA71CF7F5D8CBAE3EF34E65CFAB4945B
- 冪等後継候補SHA-256: 71874DCA9C1AF58266FAE1B836B57D80FA09BEE7E9AE9F192759AC3DA88FD42E

基線、直接追加候補、親一括候補は変更していない。冪等後継候補だけに、完全一致スキップ、未使用行の再有効化、休眠行の一意補完、競合時の原子的停止を実装した。ローカル検証済み・実Google Sheets未確認であり、正式運用版とは宣言しない。

## 実行

成果物「実Google Sheets_最終統合受入手順.md」を検証用コピー1冊で上から一度だけ実施する。Aiへ提供30件をそのまま貼り、初回の新規27／既存3、再実行の既存30、無効1件の再有効化、一覧185件、Renaの使用OFF／Head0注意、直接追加23→24→23、簡易診断を確認する。

## 合否

- PASS: 現在SHAを再計算し、ユーザー承認後にだけ正本化する。
- FAIL: 親3系統へ戻さず、冪等後継候補だけを修正する。入力、表示内訳、競合行、シート変更有無、実行時間を記録する。
- SHA不一致: 自動統合せず差分監査を先に行う。

## 次のUX監査

185件以上の素材リスト再生成は行単位描画が残っている。実機で待ち時間が制作を妨げる場合だけ、一覧描画の一括setValues／書式適用を別候補として最優先で扱う。Drive、画像、PSD、CLIP STUDIOへは拡張しない。
