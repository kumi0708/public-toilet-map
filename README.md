# 全国トイレマップ

[地図を開く](https://kumi0708.github.io/public-toilet-map/)

都道府県・市区町村、設備、出典で絞り込み、現在地の周辺や地図の中心に近い順に検索できます。保存先はブラウザのローカルストレージです。

## 収録データ（2026年12月13日取得）

- 全国47都道府県の [OpenStreetMap](https://www.openstreetmap.org/copyright) 31,593件。© OpenStreetMap contributors。加工した [全国データ](public/osm.json) は [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) で提供します。[国土数値情報 行政区域データ（国土交通省、2025年）](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2025.html)を加工し、座標から行政区域を付与しています。
- 東京都福祉局・都内34自治体の[公開資料一覧](sources.json)から名称・住所・設備を整形した [追加データ](data.json) 13,152件（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）。座標のない254件は一覧のみ。
- 背景は[地理院タイル（淡色地図）](https://maps.gsi.go.jp/development/ichiran.html)。

収録件数には出典間の重複や別フロアを含みます。すべての施設を網羅するものではありません。駅改札内、営業時間制限、有料の施設もあります。設備タグは確認できたもののみです。

## 開発

Node.js 24 で npm ci、npm run dev の順に実行します。npm test は Google Chrome を使った動作確認です。npm run build で生成した dist を GitHub Pages の gh-pages ブランチに配置します。

## データ更新

Python 3、pyshp、shapely、openpyxl を使用します。

1. 上記の行政区域の全国版 ZIP から N03-20250101 の shp、shx、dbf を .cache に展開します。
2. Overpass API で以下のクエリの結果を .cache/japan.json に保存します。取得時は maps.vk.com/osm/tools/overpass/api/interpreter を使用しました。

```
[out:json][timeout:150];
nwr[amenity=toilets](24,122,46,146);
out center;
```

3. python3 nationwide.py .cache/japan.json で全国分を再生成します。私用、顧客限定などの指定があるものや行政区域外の点を除き、建物は中心座標を使用します。
4. 東京都の追加分は python3 import.py で作成します。ダウンロード済みファイルを再利用するので、再取得時は WC_CACHE に新しいディレクトリを指定してください。
