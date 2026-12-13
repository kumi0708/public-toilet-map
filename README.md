# 全国トイレマップ

**[地図を開く](https://kumi0708.github.io/public-toilet-map/)** ・ [データ処理](#座標から市区町村を求める) ・ [描画の仕組み](#地図を動かしたときの処理) ・ [開発](#開発)

都道府県・市区町村、施設名や住所、設備でトイレを探せる地図です。数字の入った丸を押すと、近くのトイレが分かれて見える縮尺まで拡大します。

![全国表示。近接する地点を緑の丸にまとめ、左側に地図の中心から近い順で施設を表示](docs/japan.png)

| 2026年12月13日取得 | 一覧に掲載 | 座標あり | 一覧のみ |
| --- | ---: | ---: | ---: |
| OpenStreetMap（47都道府県） | 31,593 | 31,593 | 0 |
| 東京都福祉局と都内34自治体 | 13,152 | 12,898 | 254 |
| **計** | **44,745** | **44,491** | **254** |

件数はレコード単位です。同じ場所の別フロアや、複数の出典に登録された施設を含みます。座標のない施設も検索でき、一覧には「座標なし」と表示されます。

## システム構成

Python で公開資料を地図用のデータに変換し、GitHub Pages から静的ファイルとして配信します。検索と距離計算はブラウザ内で完結するため、検索用のサーバーやデータベースを別途運用する必要がありません。

```mermaid
flowchart TD
  A["OpenStreetMap<br/>Overpass JSON"] --> C["nationwide.py<br/>行政区域と照合"]
  B["国土交通省<br/>行政区域ポリゴン"] --> C
  D["東京都・自治体<br/>CSV / Excel"] --> E["import.py<br/>列名・設備・座標を統一"]
  C --> F["public/osm.json"]
  E --> G["data.json"]
  G --> H["Vite で JavaScript に組み込み"]
  F --> I["GitHub Pages"]
  H --> I
  I --> J["ブラウザで検索・距離計算"]
  J --> K["Supercluster<br/>近い点を集約"]
  J --> L["施設一覧"]
  K --> M["Leaflet 地図"]
  N["国土地理院<br/>淡色地図タイル"] --> M
  classDef output fill:#007e78,color:#fff,stroke:#005954
  class M,L output
```

**初回表示の順序**　[main.js](main.js) は東京の追加分を先に描画し、続いて `loadJapan()` が相対パス `./osm.json` を取得します。読込中は件数欄に進捗を表示します。全国分の取得に失敗した場合も東京の追加分は検索できます。

| 処理 | 使用技術 | 主な実装 |
| --- | --- | --- |
| 行政区域の照合 | Python、pyshp、Shapely | [nationwide.py](nationwide.py) |
| 自治体データの整形 | Python、csv、openpyxl | [import.py](import.py)・[取得先](sources.json) |
| 検索と地図描画 | JavaScript、Leaflet、Supercluster | [main.js](main.js) |
| PC・スマホの画面 | HTML、CSS、Lucide | [index.html](index.html)・[style.css](style.css) |
| ビルドと動作確認 | Vite、Playwright、Chrome | [package.json](package.json)・[check.mjs](check.mjs) |

## 座標から市区町村を求める

OpenStreetMap では、トイレの位置が登録されていても住所がないことがあります。そこで、国土交通省の行政区域の形とトイレの位置を照合します。

```mermaid
flowchart LR
  A["トイレの座標"] --> B["点の空間索引<br/>STRtree"]
  B --> C{"区域を囲む長方形に<br/>候補の点がある？"}
  C -->|あり| D["行政区域の形と<br/>点の交差を判定"]
  C -->|なし| E["次の区域へ"]
  D -->|一致| F["都道府県・市区町村を付与"]
  D -->|不一致| E
```

1. **対象を選ぶ**　`amenity=toilets` を抽出し、`access=private`、`customers` などの利用制限が明示されたものを除外します。複数の入力ファイルに同じ OSM 要素があれば、要素種別と ID の組み合わせでまとめます。
2. **候補を絞る**　Shapely の `STRtree` に点を登録します。行政区域を囲む長方形の中に点がなければ、その区域の複雑な形を読み込む処理を省けます。
3. **形を照合する**　`predicate='intersects'` で境界上を含む点を探します。どの区域にも一致しない点は出力しません。複数区域に一致した場合は最後に処理した区域が残ります。

### 1件のデータが地図に載るまで

[全国データ](public/osm.json) の「西トイレ」を例にします。各レコードは次の順序の配列です。

```json
["node/288511565", "静岡県", "小山町", 35.3127035, 138.9670184, "西トイレ", true, false, false, false]
```

末尾の4項目は順に車いす対応、乳幼児設備、オストメイト、有料のフラグです。全国分の `false` は肯定タグを確認できなかった場合も含みます。たとえば料金が未登録の施設も `false` になるため、無料とは断定できません。

| 処理先 | 座標の順番 | 西トイレの例 |
| --- | --- | --- |
| Leaflet のマーカー・距離計算 | 緯度、経度 | `[35.3127035, 138.9670184]` |
| GeoJSON・Supercluster・Shapely | 経度、緯度 | `[138.9670184, 35.3127035]` |

[東京の追加分](data.json) は住所と出典 ID を持つオブジェクトです。`import.py` が自治体ごとの表記差を吸収し、設備情報を3項目に整理します。ブラウザでは両方のデータを同じ `point`、`features` 形式で扱います。

## 地図を動かしたときの処理

![東京都、千代田区、自治体一覧に絞り込み、竹橋の住所と徒歩ルートへのリンクを表示した画面](docs/detail.png)

例として「東京都 → 千代田区 → 自治体一覧」の順に選び、一覧で「竹橋」を押すと、地図の中心が竹橋に移り、距離が 0 m になります。**距離の基準は地図の中心**です。現在地ボタンを押すと、取得した位置に地図の中心が移ります。

```mermaid
sequenceDiagram
  actor U as 利用者
  participant A as main.js
  participant S as Supercluster
  participant M as 地図と一覧
  U->>A: 地域・設備・検索語を変更
  A->>A: refresh で条件に合う行を抽出
  A->>S: markers で座標のある行から索引を構築
  A->>M: 検索結果の範囲に移動
  U->>M: ドラッグ・ズーム
  M->>A: moveend
  A->>S: 表示範囲とズームを渡す
  S-->>A: 集約した件数と単独の地点
  A->>M: ピンを描画し、中心からの距離を再計算
```

- **検索**　名称・住所などを Unicode NFKC で正規化し、空白を除去して小文字に変換します。入力が止まってから 180 ms 後に部分一致検索を実行します。複数の設備を選ぶと、すべてを満たす行が残ります。
- **地図**　検索条件が変わると索引を作り直します。地図の移動だけなら既存の索引を使い、表示範囲を各辺で 12% 広げて描画対象を取得します。ズーム 17 まで集約し、18 で個別のピンに展開します。
- **一覧**　画面外の検索結果も含めて直線距離を再計算し、距離順または名前順で並べます。先頭60件を表示し、「さらに表示」で60件ずつ追加します。選択中の施設は表示範囲外でも先頭に残します。

地図上の数字を押したときは、次にグループが分かれるズームを索引から取得します。[実装](main.js) の要点は次のとおりです。

```js
const zoom = index.getClusterExpansionZoom(cluster_id)
map.setView([y, x], zoom)
```

### 現在地・保存・外部通信

| 操作 | データの扱い |
| --- | --- |
| 現在地を表示 | ブラウザの位置情報 API で取得。アプリは現在地を保存しません。表示範囲に応じた地図タイルを国土地理院から読み込みます。 |
| 施設を保存 | 施設 ID をブラウザの `localStorage` の `toilets` に保存します。別端末とは同期されません。 |
| 徒歩ルートを開く | 目的地の座標を Google マップに渡します。座標がない場合は住所と施設名を使います。 |

## 収録データ（2026年12月13日取得）

- 全国47都道府県の [OpenStreetMap](https://www.openstreetmap.org/copyright) 31,593件。© OpenStreetMap contributors。加工した [全国データ](public/osm.json) は [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) で提供します。[国土数値情報 行政区域データ（国土交通省、2025年）](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2025.html)を加工し、座標から行政区域を付与しています。
- 東京都福祉局・都内34自治体の[公開資料一覧](sources.json)から名称・住所・設備を整形した [追加データ](data.json) 13,152件（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）。座標のない254件は一覧のみ。
- 背景は[地理院タイル（淡色地図）](https://maps.gsi.go.jp/development/ichiran.html)。

収録件数には出典間の重複や別フロアを含みます。すべての施設を網羅するものではありません。駅改札内、営業時間制限、有料の施設もあります。設備タグは確認できたもののみです。

## 開発

Node.js 24 と Google Chrome を使用します。整形済みデータが含まれるので、画面を開くだけなら Python は不要です。

```sh
git clone https://github.com/kumi0708/public-toilet-map.git
cd public-toilet-map
npm ci
npm run dev
```

表示された URL を開きます。別のターミナルでプロジェクトのディレクトリから次のコマンドを実行できます。

```sh
npm test       # Chrome で地域選択、検索、保存、スマホ幅の操作を確認
npm run build  # 静的ファイルを dist/ に出力
```

### GitHub Pages への公開

ソースは `main`、配信先は `gh-pages` ブランチのルートです。公開時は `dist/` の中身を配信先に配置します。`main` の変更だけでは配信ファイルは更新されません。`vite build --base=./` と相対パスの `fetch('./osm.json')` により、リポジトリ名を含む URL でもデータを読み込めます。

公開後は次のコマンドで配信先を確認できます。

```sh
SITE_URL=https://kumi0708.github.io/public-toilet-map/ npm test
```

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
