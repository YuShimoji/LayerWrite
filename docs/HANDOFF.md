# LayerWrite 引き継ぎ

更新日: 2026-07-24

## 現在地

実API互換修正と空シートからの初期セットアップを含む基線を、実Google Sheetsで受入中です。並行して「任意ファイル名を1件だけ直接追加する」機能を別候補へ実装し、ローカル検証を完了しています。

| 対象 | SHA-256 | 判定 |
|---|---|---|
| `src/character_asset_sheet_preview.gs` | `67E9C2EF818C9D1A3ABF472F7A667A037FE70375D1F42E81FF2B6ED95759619B` | 実機受入中の基線 |
| `tests/test_and_render.cjs` | `79DA9F6275EF67FF9783956682A048818121E90267B9FDCDE5D3F2B2238F76C4` | 基線モック |
| `candidates/direct-add/character_asset_sheet_direct_add_candidate.gs` | `D24A15CE2983FB91D901D0328D85071FEB9883EF9F9F3ED49E919C402BDADDCF` | 次候補、実機未確認 |
| `tests/test_and_render_direct_add_candidate.cjs` | `6885443A6201D96069EDF0EEDDA8C6283AEEB5267CFE54C0DA5718417C7E0378` | 次候補モック、115項目合格 |

基線は候補開発の開始時と終了時でSHA-256が一致しており、変更されていません。

## 基線に含まれる完成済み範囲

- 正式シート名は `設定` と `素材リスト_{キャラクターコード}`。
- 一覧は常に1素材1行。
- AiはBody 5件／Head 18件／合計23件。
- HeadはDefault／Smile2／Sadが各6件。
- `UnderWear`が正式トークン。
- キャラクター別一覧、無効キャラクターの非表示・再利用。
- キャラクター定義複製、定義行の空き枠再利用／満杯時2行挿入。
- 個別除外。
- read-only簡易診断。
- データ初期化とレイアウト修復の責務分離。
- 空シートからの初期セットアップ。
- Range／RangeListの実API互換。RangeListに`setDataValidation()`はない。

## 次候補で追加した範囲

- 「素材管理 → 個別対応 → 任意ファイル名を1件追加」。
- 編集対象キャラクターをM5から取得し、未選択・すべて・未登録なら変更前停止。
- F個別対応へ `直接追加 / 完成ファイル名 / キャラクター / 使用` を保存。
- 登録直後は一覧を自動再生成しない。
- 再生成で種別「個別追加」の1行を対象キャラクターへ追加。
- 中間列は`—`、最終ファイル名は入力値と完全一致、生成式なし。
- Body／Head／個別追加／合計を区別。
- 使用解除で消え、再有効化で復元。
- 空欄、禁止文字、改行、非PNG、生成名との完全一致、使用中直接追加との完全一致、標準形式の別キャラクター名を拒否。
- 類似名は許可。
- 直接追加と個別除外の同名矛盾を診断。

Fは既存4論理列を維持しています。従来の`replacement`列は、除外行では備考、直接追加行では対象キャラクターコードとして扱います。既存除外データを移動・削除しません。

## ローカル結果

- 回帰115/115合格。
- Ai 23 → 直接追加有効24 → 無効23 → 再有効24。
- Ai正式名23/23、Body 5、Head 18を維持。
- Rena直接追加1件、Ai混入0件。
- `UnderWear` 5件、`Underwear` 0件。
- 直接追加後の簡易診断は問題なし・read-only。
- RangeList.setDataValidationはGAS 0件、モック実装0件。負例はTypeError。
- 直接追加の空きF枠登録は5セル変更、背景・罫線・結合・全シートclearは0回。
- 初期セットアップ、データ初期化、レイアウト修復、既存個別除外、無関係シート保全も合格。

詳細は以下です。

- `outputs/gas_direct_add_next_candidate/verification.json`
- `outputs/gas_direct_add_next_candidate/直接追加_23_24_23_readback.md`
- `outputs/gas_direct_add_next_candidate/F個別対応_保存内容_readback.md`
- `outputs/gas_direct_add_next_candidate/Range_RangeList_API互換性監査.md`
- `outputs/gas_direct_add_next_candidate/実Google Sheets受入手順.md`

## 次に行う判断

1. 基線の実Google Sheets受入結果を確認する。
2. 基線がFAILなら、直接追加との統合を停止し、基線修正を先に候補へ取り込む。
3. 基線がPASSでもSHA-256を再計算する。上記基線SHAと異なる場合は差分監査を行う。
4. 基線PASSかつSHA一致の場合だけ、次候補を検証用Google Sheetsへ貼り、実機受入手順を実行する。
5. 次候補もPASSした場合だけ、実行用正本へ統合し、新しい正本SHAを確定する。

次工程のコピー可能なPromptは `outputs/gas_direct_add_next_candidate/次工程Prompt_基線受入後の統合判定.md`。

## 実機未確認

- 次候補のメニュー表示
- prompt／alert／toast
- 実際のFプルダウンと結合セル
- 23→24→23の実シート再生成
- 実シートの数式・静的値
- Rena分離
- 矛盾診断
- 実行速度と権限承認

ローカル証跡を実Google Sheets証跡とは呼ばないこと。

## 履歴の要点

1. 2系統だった命名台帳を単一GASへ統合。
2. Ai 17件からSadを追加して23件へ拡張。
3. キャラクター別シート、コンパクト表示、診断を追加。
4. `_案`を除去し正式シート名へ安全移行。
5. 詳細表示を廃止し1素材1行へ固定。
6. Ai定義複製、設定省スペース化、局所定義追加を追加。
7. 初期化とレイアウト修復を分離し、通常初期化の全体描画を廃止。
8. RangeList API誤用を修正し、空シートからの初期セットアップを追加。
9. 任意ファイル名直接追加を分離候補として実装。

元の参照Google Sheets IDは `1dhnZFfwcZZzbD6gXt_gwu8c74VybbItemjFHwPUleqM`。自動で変更しない。
