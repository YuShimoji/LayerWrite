# 差分確認 列グリッド・ピクセル幅readback

| パネル | 表示名 | Ai | Rena | Narumi | 判定 |
|---|---:|---:|---:|---:|---:|
| Body・表情（左） | A = 240px | B = 150px | C = 150px | D = 150px | E = 190px |
| Head（右） | H = 240px | I = 150px | J = 150px | K = 150px | L = 190px |

| 状態 | Body Ai/Rena/Narumi | Head Ai/Rena/Narumi |
|---|---|---|
| 基線・下段幅設定後 | 280 / 160 / 100px | 100 / 240 / 220px |
| display polish | 150 / 150 / 150px | 150 / 150 / 150px |

全列を120pxで初期化し、表示名240px、キャラクター150px、判定190px、パネル間100pxを描画完了後に1回だけ適用する。下段集計描画前後=不変、長文fixture前後=不変。autoResizeColumnsは0件。
