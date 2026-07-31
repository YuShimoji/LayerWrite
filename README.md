# LayerWrite

Google Sheets上でキャラクター素材の命名台帳を管理するGoogle Apps Scriptです。

現在は、受入中の実行基線から候補を段階分離し、RangeList一括整形を親にした拡張子なし最終名候補まで保存しています。最新候補が実Google Sheetsで合格するまで、実行用正本へ統合しないでください。

## 再開位置

| 用途 | ファイル | 状態 |
|---|---|---|
| 実機受入中の基線 | `src/character_asset_sheet_preview.gs` | SHA-256 `67E9C2EF...59619B` |
| 任意ファイル名の親候補 | `candidates/direct-add/character_asset_sheet_direct_add_candidate.gs` | SHA-256 `D24A15CE...ADDCF`、実機未確認 |
| 一括定義追加の親候補 | `candidates/bulk-definition/character_asset_sheet_bulk_definition_candidate.gs` | SHA-256 `070E965D...945B`、不変 |
| 冪等一括登録の最新後継候補 | `candidates/idempotent-bulk/character_asset_sheet_idempotent_bulk_candidate.gs` | SHA-256 `71874DCA...D42E`、実機未確認 |
| デザイナー引渡し用の最新候補 | `candidates/designer-ledger/character_asset_sheet_designer_ledger_candidate.gs` | SHA-256 `4599A8D9...BBF0`、実機未確認 |
| recovery UX親候補 | `candidates/designer-ledger-recovery-ux/character_asset_sheet_designer_ledger_recovery_ux_candidate.gs` | SHA-256 `F5BF8F83...95CA6`、不変 |
| migration結合修正の親候補 | `candidates/designer-ledger-migration-merge-fix/character_asset_sheet_designer_ledger_migration_merge_fix_candidate.gs` | SHA-256 `5DA1A331...CFDB1`、不変 |
| display polishの最新後継候補 | `candidates/designer-ledger-display-polish/character_asset_sheet_designer_ledger_display_polish_candidate.gs` | SHA-256 `8A0EC71C...4B856`、実機未確認・正本未統合 |
| 初期セットアップ一括描画の最新候補 | `candidates/designer-ledger-batch-formatting/character_asset_sheet_designer_ledger_batch_formatting_candidate.gs` | SHA-256 `AB0CF7E5...16E3C`、実機未確認・正本未統合 |
| 生成表示シートRangeList一括整形の最新候補 | `candidates/designer-ledger-range-list-formatting/character_asset_sheet_designer_ledger_range_list_formatting_candidate.gs` | SHA-256 `C7076B20...E4BB`、実機未確認・正本未統合 |
| 拡張子なし最終名の最新候補 | `candidates/designer-ledger-extensionless-filenames/character_asset_sheet_designer_ledger_extensionless_filenames_candidate.gs` | SHA-256 `69F339EA...D223`、実機未確認・正本未統合 |
| 基線検証 | `tests/test_and_render.cjs` | API忠実ローカルモック |
| 最新候補の検証 | `tests/test_and_render_designer_ledger_extensionless_filenames_candidate.cjs` | 親329/329＋focused 10/10、合計339/339合格 |
| 引き継ぎ | `docs/HANDOFF.md` | 状態、境界、次の判断を集約 |

## ローカル検証

依存先のNode modulesを`CODEX_NODE_MODULES`へ設定し、次候補ハーネスへリポジトリ内の基線パスを明示します。

```powershell
$env:CODEX_NODE_MODULES = "<Codex workspace dependencies の node_modules>"
$env:BASELINE_GAS_PATH = (Resolve-Path ".\src\character_asset_sheet_preview.gs")
$env:BASELINE_HARNESS_PATH = (Resolve-Path ".\tests\test_and_render.cjs")
node .\tests\test_and_render_designer_ledger_extensionless_filenames_candidate.cjs `
  .\candidates\designer-ledger-extensionless-filenames\character_asset_sheet_designer_ledger_extensionless_filenames_candidate.gs `
  .\outputs\gas_designer_ledger_extensionless_filenames_candidate
```

実Google Sheetsの受入手順は`outputs/gas_designer_ledger_extensionless_filenames_candidate/実Google Sheets_最終受入手順.md`にあります。空の検証用コピーで「初期セットアップ」を1回実行し、所要時間、整形の一括反映、3一覧各810件、`.png`末尾0件、簡易診断を確認する手順です。

## 重要な境界

- 元のGoogle Sheets「ギャルサバ_差分命名台帳（暫定）」は変更しない。
- 基線または親候補にFAILが判明した場合、後継候補の統合を止め、先に親側の修正を取り込む。
- ローカルモック合格を実Google Sheets合格として扱わない。
- Drive取得、リネーム、サムネイル、画像検査、PSD、CLIP STUDIO操作は未実装。
