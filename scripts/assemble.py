"""各ページの head.html + data.json + プログラムを1枚のHTMLに組み立て、site/ に出力する。

使い方: python scripts/assemble.py [china france colonial japan]
(引数なしなら全ページ)
"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# ページごとのプログラム: 中国とフランスは共通の route_map.js を使う
PAGES = {
    'china': 'shared/route_map.js',
    'france': 'shared/route_map.js',
    'colonial': 'colonial/app.js',
    'japan': 'japan/app.js',
}


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as f:
        return f.read()


def assemble(name):
    if name not in PAGES:
        raise SystemExit(f'unknown page: {name} (choose from {", ".join(PAGES)})')
    head = read(f'{name}/head.html')
    # JSON内に "</" があると script 要素が途中で閉じるので、エスケープしておく
    data = read(f'{name}/data.json').replace('</', '<\\/')
    js = read(PAGES[name])
    html = (head + '<script type="application/json" id="data">' + data + '</script>\n<script>\n'
            + js + '</script>\n</body></html>\n')
    out = os.path.join(ROOT, 'site', name, 'index.html')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, 'w', encoding='utf-8') as f:
        f.write(html)
    print(f'{out}  {len(html.encode()) // 1024} KB')


if __name__ == '__main__':
    for n in (sys.argv[1:] or PAGES):
        assemble(n)
