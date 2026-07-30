# Range／RangeList API互換性監査

実Google Sheetsの `rangeList.setDataValidation is not a function` を正本として調査した。

## 修正した誤用

| 呼び出し元 | 修正前 | 修正後 |
|---|---|---|
| applyCharacterColumnValidations_ | RangeList.setDataValidation(rule) | RangeList.getRanges()でRange[]を取得し、各Range.setDataValidation(rule) |
| applyExceptionValidations_ | RangeList.setDataValidation(rule) | 同上 |

M5と通常の定義行追加は修正前から単一Rangeへ `Range.setDataValidation(rule)` を使用しており、そのまま維持した。

## 静的readback

- 正本のRangeList別名: inputRanges、rangeList
- 正本で使うRangeListメソッド: clearContent、clearDataValidations、getRanges、setValue
- モックが提供するRangeListメソッド: clearContent、clearDataValidations、getRanges、setValue
- 正本のRangeList.setDataValidation呼び出し: 0件
- モックのRangeList.setDataValidation実装: 0件
- Rangeモックの公開メソッド: activate、breakApart、clearContent、clearDataValidations、copyFormatToRange、copyTo、getA1Notation、getColumn、getDataValidations、getDisplayValues、getFormulas、getNumColumns、getNumRows、getRow、getSheet、getValue、getValues、merge、setBackground、setBorder、setDataValidation、setDataValidations、setFontColor、setFontFamily、setFontSize、setFontWeight、setFormula、setHorizontalAlignment、setValue、setValues、setVerticalAlignment、setWrap
- 非対応メソッド: 0件

負例ではRangeList.setDataValidationがundefinedであり、呼ぶと実機と同じTypeErrorになる。以前のモックはこの非実在メソッドを独自実装していたため、本番コードのAPI誤用を吸収して偽陽性になっていた。

公式確認先:
- https://developers.google.com/apps-script/reference/spreadsheet/range
- https://developers.google.com/apps-script/reference/spreadsheet/range-list
