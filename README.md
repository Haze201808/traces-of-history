# history-maps

時代とともに変わる国境や、歴史上の人物の足取りを地図でたどるページのシリーズである。各ページはHTMLファイル1枚で完結しており、静的ホスティングにそのまま置ける。

| ページ | 公開用ファイル |
|---|---|
| 中国の王朝と国境の移り変わり | `site/china/index.html` |
| フランスの国境の移り変わり | `site/france/index.html` |
| 植民地帝国の移り変わり | `site/colonial/index.html` |
| 日本の人物の足跡 | `site/japan/index.html` |
| シリーズのトップページ | `site/index.html` |

作業の決まりごと(編集の手順、データの形、表記のルール)は [docs/CONVENTIONS.md](docs/CONVENTIONS.md) にまとめてある。編集を始める前に必ず読む。

## 再生成のしかた

`site/` のHTMLはリポジトリに含めてあるので、公開するだけなら再生成は不要である。データや見た目を変えたときだけ、次の手順で作り直す。

```bash
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt          # shapely
./scripts/fetch_naturalearth.sh          # 地図データ(約数百MB、git管理外)
./scripts/build_all.sh                   # 全ページの data.json を生成し、site/ に組み立てる
```

1ページだけ作り直すときは次のとおり。

```bash
python3 japan/build.py && python3 scripts/assemble.py japan
```

地図データを別の場所に置く場合は、環境変数 `NE_DIR` に `geojson` フォルダのパスを指定する。

## 公開のしかた

ビルド手順のない静的サイトとして、`site/` を公開する。

- **Cloudflare Workers**(採用):設定は `wrangler.jsonc` にある。Workers & Pages の Create application → From Git repository → Connect GitHub でこのリポジトリを接続し、Workerの名前を `wrangler.jsonc` の `name`(`traces-of-history`)と同じにする。ビルドコマンドは空、デプロイコマンドは `npx wrangler deploy`。`main` に変更が入ると自動で公開され、独自ドメイン `maps.haze-lab.com` もデプロイ時に設定される。
  - セキュリティヘッダー(CSP、HSTS など)は `site/_headers` に書いてある。外部から新しく何かを読み込むときは、ここの CSP にも配信元を足す。足さないとブラウザがその読み込みを止める。
- **S3 + CloudFront**:バケットは非公開のままにし、CloudFront の OAC(Origin Access Control)経由でのみ読ませる。バケットポリシーで許可するのは、その配信の `s3:GetObject` だけにする。

## 注意

- 秘密情報(APIキーなど)は一切含まない。外部への通信は Google Fonts の読み込みだけである。
- 地図の境界と足取りは概略で、推測を含む。各ページ下部の注記と出典表記は消さない。
- 地図データ:Natural Earth(パブリックドメイン)。詩・句はすべて1929年より前の作品で、現代語訳は大意である。
- 中国版の李白の足取りは別のチャットで追加されたもので、`china/libai_era.json` に取り込んである。杜甫は `china/dufu_era.json`。どちらも座標は換算済みのSVG座標である。
