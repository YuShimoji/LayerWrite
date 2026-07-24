# Project rules

## Source authority

- 実機受入中の基線は `src/character_asset_sheet_preview.gs`。
- 基線SHA-256は `67E9C2EF818C9D1A3ABF472F7A667A037FE70375D1F42E81FF2B6ED95759619B`。
- `candidates/direct-add/character_asset_sheet_direct_add_candidate.gs` は次候補であり、実機確認済み・正式運用版と表記しない。
- 基線の実Google Sheets受入結果が判明するまで、基線へ候補差分を統合しない。

## Required regression

- Ai Body 5件／Head 18件／合計23件、正式ファイル名23/23一致。
- Default／Smile2／Sadは各6件。
- `UnderWear`を維持し、`Underwear`を生成しない。
- RangeListへ`setDataValidation()`を追加しない。Rangeへ設定する。
- 通常データ初期化へ全体描画を戻さない。
- 簡易診断はread-only、無関係シートは変更しない。

## Direct-add integration gate

- 基線PASSかつSHA一致の場合だけ、次候補を検証用Google Sheetsで受入する。
- 基線FAILまたはSHA変更時は自動統合しない。
- 次候補の実機受入は23→24→23、F保存、Rena分離、除外矛盾診断、RangeList TypeErrorなしを確認する。

## Out of scope

- Google Drive取得・リネーム
- サムネイル、画像寸法、透過検査
- PSD、CLIP STUDIO、外部画像合成
- 例外の別名置換・参照共有
