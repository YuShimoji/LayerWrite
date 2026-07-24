# LayerWrite

Google Sheets上でキャラクター素材の命名台帳を管理するGoogle Apps Scriptです。

現在は、受入中の実行基線と「任意ファイル名を1件だけ直接追加する」次候補を分離しています。基線の実Google Sheets受入が完了するまで、次候補を正式版へ統合しないでください。

## 再開位置

| 用途 | ファイル | 状態 |
|---|---|---|
| 実機受入中の基線 | `src/character_asset_sheet_preview.gs` | SHA-256 `67E9C2EF...59619B` |
| 任意ファイル名の次候補 | `candidates/direct-add/character_asset_sheet_direct_add_candidate.gs` | SHA-256 `D24A15CE...ADDCF`、実機未確認 |
| 基線検証 | `tests/test_and_render.cjs` | API忠実ローカルモック |
| 次候補検証 | `tests/test_and_render_direct_add_candidate.cjs` | 115項目合格 |
| 引き継ぎ | `docs/HANDOFF.md` | 状態、境界、次の判断を集約 |

## ローカル検証

依存先のNode modulesを`CODEX_NODE_MODULES`へ設定し、次候補ハーネスへリポジトリ内の基線パスを明示します。

```powershell
$env:CODEX_NODE_MODULES = "<Codex workspace dependencies の node_modules>"
$env:BASELINE_GAS_PATH = (Resolve-Path ".\src\character_asset_sheet_preview.gs")
$env:BASELINE_HARNESS_PATH = (Resolve-Path ".\tests\test_and_render.cjs")
node .\tests\test_and_render_direct_add_candidate.cjs `
  .\candidates\direct-add\character_asset_sheet_direct_add_candidate.gs `
  .\outputs\gas_direct_add_next_candidate
```

実Google Sheetsの受入手順は `outputs/gas_direct_add_next_candidate/実Google Sheets受入手順.md` にあります。

## 重要な境界

- 元のGoogle Sheets「ギャルサバ_差分命名台帳（暫定）」は変更しない。
- 基線受入がFAILした場合、直接追加の統合を止め、基線修正を先に行う。
- ローカルモック合格を実Google Sheets合格として扱わない。
- Drive取得、リネーム、サムネイル、画像検査、PSD、CLIP STUDIO操作は未実装。
