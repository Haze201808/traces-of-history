# 植民地帝国の世界地図 データ生成
# 国境・海岸線: Natural Earth 1:50m / 州・県: 1:10m (パブリックドメイン)
# 各時代の帰属は、現在の国・州の単位と概略ポリゴンで近似する。
import os
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
NE = os.environ.get('NE_DIR', os.path.join(ROOT, 'data', 'naturalearth', 'geojson')) + os.sep
import json, math, sys
from shapely.geometry import shape, Polygon, MultiPolygon, box, Point
from shapely.ops import unary_union, transform

def load(fn): return json.load(open(NE + fn))['features']

# ---------- Equal Earth 図法(正積) ----------
A1, A2, A3, A4 = 1.340264, -0.081106, 0.000893, 0.003796
M = math.sqrt(3) / 2
def ee(lon, lat):
    l, p = math.radians(lon), math.radians(lat)
    t = math.asin(M * math.sin(p)); t2 = t * t; t6 = t2 ** 3
    x = 2 * math.sqrt(3) * l * math.cos(t) / (3 * (9 * A4 * t6 * t2 + 7 * A3 * t6 + 3 * A2 * t2 + A1))
    y = t * (A4 * t6 * t2 + A3 * t6 + A2 * t2 + A1)
    return x, y
LAT_N, LAT_S = 84, -57
XM = ee(180, 0)[0]
W = 1000; S = W / (2 * XM)
YT, YB = ee(0, LAT_N)[1], ee(0, LAT_S)[1]
H = round((YT - YB) * S)
def P(lon, lat):
    x, y = ee(lon, lat); return ((x + XM) * S, (YT - y) * S)
def proj_geom(g):  # 単位球上の Equal Earth 座標(面積計算用)
    return transform(lambda xs, ys, zs=None: tuple(zip(*[ee(x, max(-89.9, min(89.9, y))) for x, y in zip(xs, ys)])), g)
R = 6371.0

WORLD = box(-180, LAT_S, 180, LAT_N)
C = {}; NAMEJA = {}
for f in load('ne_50m_admin_0_countries.geojson'):
    p = f['properties']; a = p['ADM0_A3']
    if a == 'ATA': continue
    C[a] = shape(f['geometry']).buffer(0).intersection(WORLD); NAMEJA[a] = p['NAME_JA'] or p['NAME']
A1d = {}
for f in load('ne_10m_admin_1_states_provinces.geojson'):
    p = f['properties']
    if p['adm0_a3'] in ('USA', 'CAN', 'FRA', 'CHN', 'ZAF'):
        A1d[(p['adm0_a3'], p.get('postal') or p['name'])] = shape(f['geometry']).buffer(0)
        A1d[(p['adm0_a3'], p['name'])] = A1d[(p['adm0_a3'], p.get('postal') or p['name'])]
def a1(cc, *ks): return unary_union([A1d[(cc, k)] for k in ks]).buffer(0.01).buffer(-0.01).simplify(0.02)
land = unary_union(list(C.values()))
def sea_near(bb, d):
    b = box(*bb); return b.difference(land).buffer(d)
def poly(pts): return Polygon(pts).buffer(0)

# ---------- 地域の単位 ----------
U = {}   # id -> (geom, 表示名)
# 本国の地図上の形(海外部分を除く)
FRA_M = C['FRA'].intersection(box(-6, 41, 10, 52))
USA_AK = a1('USA', 'AK'); USA_HI = a1('USA', 'HI')
for a, g in C.items():
    if a == 'FRA': g = FRA_M
    if a == 'USA': g = g.difference(USA_AK.buffer(0.05)).difference(USA_HI.buffer(0.05))
    if a == 'NLD': g = g.intersection(box(2, 50, 8, 54))
    if a == 'NOR': g = g.intersection(box(3, 57, 32, 72))
    U[a] = (g, NAMEJA[a])
def piece(i, g, name): U[i] = (g.buffer(0), name)
piece('GUF', a1('FRA', 'Guyane française'), 'フランス領ギアナ')
piece('MTQ', a1('FRA', 'Martinique'), 'マルティニーク')
piece('GLP', a1('FRA', 'Guadeloupe'), 'グアドループ')
piece('REU', a1('FRA', 'La Réunion'), 'レユニオン')
piece('MYT', a1('FRA', 'Mayotte'), 'マヨット')
piece('AK', USA_AK, 'アラスカ'); piece('HI', USA_HI, 'ハワイ')
# 南北アメリカ
piece('MEX_C', C['MEX'].intersection(box(-120, 10, -80, 22.5)), 'メキシコ中南部')
piece('MEX_N', C['MEX'].difference(box(-120, 10, -80, 22.5)), 'メキシコ北部')
piece('VEN_N', C['VEN'].intersection(box(-75, 8, -59, 13)), 'ベネズエラ北部')
piece('VEN_S', C['VEN'].difference(box(-75, 8, -59, 13)), 'ベネズエラ南部')
piece('CHL_N', C['CHL'].intersection(box(-80, -38, -60, -17)), 'チリ中北部')
piece('CHL_S', C['CHL'].difference(box(-80, -38, -60, -17)), 'チリ南部(マプーチェなど)')
piece('ARG_N', C['ARG'].intersection(box(-75, -36.5, -50, -21)), 'アルゼンチン北部')
piece('ARG_S', C['ARG'].difference(box(-75, -36.5, -50, -21)), 'パタゴニア')
BRC = C['BRA'].intersection(sea_near((-55, -30, -30, 2), 2.6)).intersection(box(-50, -26, -30, -2.5))
BRD = BRC.intersection(box(-38.6, -10, -34, -4.5))
piece('BRA_DUTCH', BRD, 'オランダ領ブラジル(北東部)')
piece('BRA_COAST', BRC.difference(BRD), 'ブラジル沿岸')
piece('BRA_IN', C['BRA'].difference(BRC), 'ブラジル内陸')
US = lambda *k: a1('USA', *k)
piece('US13', US('NH', 'MA', 'RI', 'CT', 'NY', 'NJ', 'PA', 'DE', 'MD', 'VA', 'NC', 'SC', 'GA', 'ME', 'VT', 'WV'), '13植民地')
piece('ENG1650', US('MA', 'CT', 'RI', 'NH', 'VA', 'MD'), 'ニューイングランドとチェサピーク')
piece('NNL', US('NY').intersection(box(-80, 40, -72, 42.8)).union(US('NJ')), 'ニューネーデルラント')
piece('LOUIS', US('LA', 'AR', 'MO', 'IA', 'MN', 'WI', 'IL', 'IN', 'MI', 'MS', 'KS', 'NE', 'SD', 'ND', 'OK'), 'ルイジアナ・五大湖地方')
piece('USFL', US('FL'), 'フロリダ'); piece('USTX', US('TX'), 'テキサス'); piece('USNM', US('NM'), 'ニューメキシコ')
CA = lambda *k: a1('CAN', *k)
piece('QC_S', CA('QC').intersection(box(-75, 45, -66, 48.6)), 'ケベック(セントローレンス川)')
piece('NFR', CA('QC').intersection(box(-80, 44, -60, 50.5)).union(CA('ON').intersection(box(-90, 41, -74, 47))), 'ヌーヴェル・フランス(カナダ)')
piece('NS', CA('NS'), 'ノヴァスコシア'); piece('NL', CA('NL'), 'ニューファンドランド')
piece('RUP', C['CAN'].intersection(poly([(-115, 60), (-102, 49), (-90, 48.6), (-80, 49.6), (-78, 51.3), (-70, 52.2), (-63, 58.5), (-70, 62.5), (-82, 65), (-96, 66), (-110, 63.5)])), 'ルパートランド(ハドソン湾会社)')
# アフリカ
piece('CAPE1', C['ZAF'].intersection(poly([(17.5, -32), (17.5, -35), (22.5, -35), (22.5, -32.5), (19, -31.5)])), 'ケープ植民地')
piece('CAPE2', C['ZAF'].intersection(poly([(16, -28.5), (16, -35), (28, -35), (27.6, -33), (26, -30.6), (24, -29), (20, -28.5)])), 'ケープ植民地')
piece('ZAF_FS', a1('ZAF', 'Free State'), 'オレンジ自由国')
piece('ZAF_1880', C['ZAF'].difference(a1('ZAF', 'Free State').buffer(0.03)), '南アフリカ(イギリス領)')
piece('AGO_C', C['AGO'].intersection(poly([(11.5, -7), (15, -7.5), (16, -9.5), (15, -12), (14, -14.5), (11, -14.5)])), 'アンゴラ沿岸')
piece('MOZ_C', C['MOZ'].intersection(sea_near((30, -28, 45, -9), 1.3)).intersection(box(30, -26.5, 45, -10)), 'モザンビーク沿岸')
piece('GHA_S', C['GHA'].intersection(box(-4, 4, 2, 7.2)), 'ゴールドコースト')
piece('DZA_N', C['DZA'].intersection(box(-3, 32.6, 10, 38)), 'アルジェリア北部')
MSP = C['MAR'].intersection(poly([(-6.4, 35.9), (-6.0, 34.9), (-4.5, 34.75), (-3.0, 34.6), (-1.9, 35.0), (-1.9, 35.5), (-5.3, 36.2)]))
piece('MAR_SP', MSP, 'スペイン領モロッコ'); piece('MAR_FR', C['MAR'].difference(MSP.buffer(0.02)), 'フランス領モロッコ')
# アジア・オセアニア
piece('JAVA', C['IDN'].intersection(box(105, -9, 115.7, -5.5)), 'ジャワ')
piece('MALUKU', C['IDN'].intersection(box(125, -8.5, 130.9, 3)), 'モルッカ(香料諸島)')
piece('IDN_PAPUA', C['IDN'].intersection(box(130.9, -9.5, 141.1, 0.5)), '西ニューギニア')
piece('VNM_S', C['VNM'].intersection(box(103, 8, 108, 11.6)), 'コーチシナ')
piece('MMR_AT', C['MMR'].intersection(box(92, 16, 94.6, 21.3)).union(C['MMR'].intersection(box(97.3, 9, 100, 16.5))), 'アラカンとテナセリム')
piece('MMR_L', C['MMR'].intersection(box(92, 9, 100, 19.3)).union(C['MMR'].intersection(box(92, 16, 94.6, 21.3))), '下ビルマ')
piece('YEM_S', C['YEM'].intersection(box(43.3, 12, 47, 13.9)).union(C['YEM'].intersection(box(46.5, 12, 53.2, 19))), 'アデン保護領')
PNGN = C['PNG'].intersection(poly([(141, -5.0), (143.5, -6.2), (146, -7.4), (147.7, -8.1), (157, -8), (157, 0), (141, 0)]))
piece('PNG_N', PNGN, 'ニューギニア北東部'); piece('PNG_S', C['PNG'].difference(PNGN.buffer(0.02)), 'パプア')
piece('SAKH', C['RUS'].intersection(box(141, 45.8, 145, 50)), '南樺太')
piece('MANCHU', a1('CHN', 'Heilongjiang', 'Jilin', 'Liaoning'), '満洲')
piece('MYS_B', C['MYS'].intersection(box(109, 0, 120, 8)), 'サバ・サラワク')
piece('IND_W', C['IND'].intersection(box(68, 6, 98, 37)), 'インド')

# ---------- 列強 ----------
POW = {
 'ESP': ('スペイン', '#d9a42a', '#e8b84a'), 'POR': ('ポルトガル', '#3c8c55', '#5fb07a'), 'GBR': ('イギリス', '#c4473a', '#e06a5a'),
 'FRA': ('フランス', '#2f5fae', '#6f97e0'), 'NLD': ('オランダ', '#e07b28', '#f09a50'), 'BEL': ('ベルギー', '#7a4f9a', '#a77fc6'),
 'DEU': ('ドイツ', '#4d4d4d', '#9a9a9a'), 'ITA': ('イタリア', '#25908c', '#4fbab5'), 'DNK': ('デンマーク', '#b0607a', '#d48aa2'),
 'USA': ('アメリカ', '#8a7a34', '#b8a75a'), 'JPN': ('日本', '#9c4f2e', '#cf7a52'), 'RUS': ('ロシア', '#6e6258', '#a2958a'),
 'SWE': ('スウェーデン', '#4d97c4', '#7fbbe0'), 'OTH': ('その他(旧自治領など)', '#8c7f6a', '#b3a690'),
}
HOME = {'ESP': 'ESP', 'POR': 'PRT', 'GBR': 'GBR', 'FRA': 'FRA', 'NLD': 'NLD', 'BEL': 'BEL', 'DEU': 'DEU', 'ITA': 'ITA', 'DNK': 'DNK', 'USA': 'USA', 'JPN': 'JPN', 'RUS': 'RUS', 'SWE': 'SWE'}

CAR_SMALL_GB = ['ATG', 'KNA', 'LCA', 'VCT', 'GRD', 'DMA', 'MSR', 'VGB', 'AIA', 'CYM', 'TCA', 'BMU', 'BHS', 'BRB', 'JAM', 'TTO']
SP_AM = ['GTM', 'HND', 'SLV', 'NIC', 'CRI', 'PAN', 'COL', 'ECU', 'PER', 'BOL']

E = []
def era(**kw):
    a = {}
    for pw, items in kw.pop('own').items():
        for it in items:
            k, kind = (it, 's') if isinstance(it, str) else it
            if k not in U: print('missing unit', k, file=sys.stderr); continue
            if k in a: print('dup', kw['id'], k, file=sys.stderr)
            a[k] = [pw, kind]
    for pw in kw.pop('homes'):
        a[HOME[pw]] = [pw, 'm']
    kw['a'] = a; E.append(kw)
h = lambda *ks: [(k, 'h') for k in ks]

era(id='1550', name='大航海時代のはじまり', at='1550頃',
    text='スペインはアステカ(1521年)とインカ(1533年)を征服し、アメリカ大陸に巨大な領土を得た。ポルトガルはアフリカ回りの航路沿いに要塞と商館を並べ、インド洋の香辛料交易に食い込んだ。両国は1494年のトルデシリャス条約で、世界をほぼ東西に分け合っていた。',
    homes=['ESP', 'POR'],
    own={'ESP': ['MEX_C', 'GTM', 'HND', 'SLV', 'NIC', 'PAN', 'CUB', 'DOM', 'HTI', 'PRI', 'JAM', 'PER', 'ECU', 'BOL', 'COL', 'VEN_N', 'CHL_N'] + h('CRI', 'PRY'),
         'POR': ['BRA_COAST', 'CPV', 'STP']},
    dots=[('ESP', 'メリリャ', -2.94, 35.29), ('ESP', 'オラン', -0.63, 35.7),
          ('POR', 'ゴア', 73.83, 15.5), ('POR', 'ディーウ', 70.98, 20.71), ('POR', 'マラッカ', 102.25, 2.2), ('POR', 'ホルムズ', 56.45, 27.1),
          ('POR', 'モザンビーク島', 40.74, -15.03), ('POR', 'エルミナ', -1.35, 5.08), ('POR', 'セウタ', -5.32, 35.89), ('POR', 'タンジール', -5.8, 35.77),
          ('POR', 'コロンボ', 79.85, 6.93), ('POR', 'テルナテ', 127.38, 0.79), ('POR', 'マスカット', 58.54, 23.61)],
    note='ボリビア・コロンビアなどの内陸部、パラグアイは支配が及び始めたばかり。')

era(id='1650', name='オランダ・イギリス・フランスの参入', at='1650頃',
    text='オランダ東インド会社がアジア交易の主役になり、バタヴィア・マラッカ・台湾・長崎の出島などに拠点を置いた。北米の大西洋岸にはイギリスの入植地、セントローレンス川にはフランスの入植地ができる。ポルトガルは1580〜1640年にスペインと同君連合となり、その間に多くの拠点をオランダに奪われた。',
    homes=['ESP', 'POR', 'NLD', 'GBR', 'FRA', 'DNK', 'SWE'],
    own={'ESP': ['MEX_C', 'MEX_N', 'GTM', 'HND', 'SLV', 'NIC', 'CRI', 'PAN', 'CUB', 'DOM', 'HTI', 'PRI', 'JAM', 'COL', 'VEN_N', 'ECU', 'PER', 'BOL', 'CHL_N', 'PHL', 'USFL', 'USNM'] + h('ARG_N', 'PRY'),
         'POR': ['BRA_COAST', 'AGO_C', 'CPV', 'STP'],
         'NLD': ['BRA_DUTCH', 'NNL', 'CUW', 'ABW', 'MUS'],
         'GBR': ['ENG1650', 'BRB', 'BMU', 'KNA', 'ATG', 'MSR'],
         'FRA': ['QC_S', 'NS', 'MTQ', 'GLP']},
    dots=[('POR', 'ゴア', 73.83, 15.5), ('POR', 'マカオ', 113.55, 22.2), ('POR', 'モザンビーク島', 40.74, -15.03), ('POR', 'ボンベイ', 72.88, 19.08), ('POR', 'ティモール', 124.4, -9.2), ('POR', 'コロンボ', 79.85, 6.93),
          ('NLD', 'バタヴィア', 106.8, -6.2), ('NLD', 'マラッカ', 102.25, 2.2), ('NLD', 'アンボン', 128.18, -3.7), ('NLD', '出島', 129.87, 32.74), ('NLD', 'ゼーランディア城(台湾)', 120.16, 23.0), ('NLD', 'エルミナ', -1.35, 5.08), ('NLD', 'ゴール', 80.22, 6.03),
          ('GBR', 'マドラス', 80.27, 13.08), ('GBR', 'スーラト', 72.83, 21.17),
          ('FRA', 'フォール・ドーファン', 46.98, -25.03), ('DNK', 'トランケバル', 79.85, 11.03), ('SWE', 'ニュースウェーデン', -75.56, 39.74), ('ESP', 'セウタ', -5.32, 35.89)],
    note='オランダ領ブラジルは1654年にポルトガルが奪回する。スペインのアルゼンチン・パラグアイ方面は支配の濃淡が大きい。')

era(id='1750', name='英仏の植民地争奪', at='1750頃',
    text='北米ではフランスがカナダからミシシッピ川流域までの広大な地域を主張し、イギリスは大西洋岸の13植民地を持った。カリブ海の砂糖プランテーションと、それを支えた大西洋の奴隷貿易が富の源だった。七年戦争(1756〜63年)に敗れたフランスは、カナダとルイジアナを失う。',
    homes=['ESP', 'POR', 'NLD', 'GBR', 'FRA', 'DNK'],
    own={'ESP': ['MEX_C', 'MEX_N', 'GTM', 'BLZ', 'HND', 'SLV', 'NIC', 'CRI', 'PAN', 'CUB', 'DOM', 'PRI', 'COL', 'VEN_N', 'VEN_S', 'ECU', 'PER', 'BOL', 'CHL_N', 'PRY', 'URY', 'PHL', 'GUM', 'MNP', 'USFL', 'USTX', 'USNM'] + h('ARG_N'),
         'POR': ['BRA_COAST', 'BRA_DUTCH', 'BRA_IN', 'AGO_C', 'MOZ_C', 'GNB', 'CPV', 'STP', 'TLS'],
         'GBR': ['US13', 'NS', 'JAM', 'BRB', 'BHS', 'ATG', 'KNA', 'MSR', 'BMU', 'VGB', 'AIA'] + h('NL', 'RUP'),
         'FRA': ['NFR', 'HTI', 'MTQ', 'GLP', 'GUF', 'MUS', 'REU'] + h('LOUIS'),
         'NLD': ['JAVA', 'MALUKU', 'CAPE1', 'SUR', 'GUY', 'CUW', 'ABW'] + h('LKA'),
         'DNK': ['VIR'] + h('GRL')},
    dots=[('GBR', 'ジブラルタル', -5.35, 36.14), ('GBR', 'ボンベイ', 72.88, 19.08), ('GBR', 'マドラス', 80.27, 13.08), ('GBR', 'カルカッタ', 88.36, 22.57), ('GBR', 'ベンクーレン', 102.27, -3.8), ('GBR', 'ケープコースト', -1.25, 5.1),
          ('FRA', 'ポンディシェリ', 79.83, 11.93), ('FRA', 'シャンデルナゴル', 88.37, 22.87), ('FRA', 'サン=ルイ', -16.5, 16.03), ('FRA', 'ゴレ島', -17.4, 14.67),
          ('POR', 'ゴア', 73.83, 15.5), ('POR', 'マカオ', 113.55, 22.2), ('POR', 'ダマン', 72.83, 20.4), ('NLD', 'マラッカ', 102.25, 2.2), ('NLD', '出島', 129.87, 32.74), ('NLD', 'エルミナ', -1.35, 5.08), ('NLD', 'コーチン', 76.24, 9.96),
          ('DNK', 'トランケバル', 79.85, 11.03), ('ESP', 'セウタ', -5.32, 35.89), ('ESP', 'オラン', -0.63, 35.7)],
    note='斜線は領有を主張していても実際の支配が及ばなかった地域や、会社による支配。ミシシッピ川流域のフランス領は、ほとんどが先住民の土地だった。')

era(id='1830', name='アメリカ大陸の独立', at='1830頃',
    text='アメリカ合衆国(1776年)、ハイチ(1804年)、スペイン領中南米(1810〜20年代)、ブラジル(1822年)が次々と独立した。スペインに残ったのはキューバ・プエルトリコ・フィリピンなど。代わってイギリスがインドの大半を東インド会社を通じて支配し、オーストラリアへの入植も進めた。フランスはこの年アルジェを占領し、第二の植民地帝国が始まる。',
    homes=['ESP', 'POR', 'NLD', 'GBR', 'FRA', 'DNK', 'RUS', 'SWE'],
    own={'ESP': ['CUB', 'PRI', 'PHL', 'GUM', 'MNP'],
         'POR': ['AGO_C', 'MOZ_C', 'GNB', 'CPV', 'STP', 'TLS'],
         'GBR': ['CAN', 'IND', 'BGD', 'LKA', 'MMR_AT', 'AUS', 'CAPE2', 'GUY', 'BLZ', 'MUS', 'SYC', 'MLT', 'SHN', 'SGP', 'SLE'] + CAR_SMALL_GB,
         'FRA': ['GUF', 'MTQ', 'GLP', 'REU', 'SPM'],
         'NLD': ['JAVA', 'MALUKU', 'SUR', 'CUW', 'ABW'],
         'DNK': ['VIR'] + h('GRL'), 'RUS': h('AK'), 'SWE': ['BLM']},
    dots=[('GBR', 'ジブラルタル', -5.35, 36.14), ('GBR', 'ペナン', 100.33, 5.41), ('GBR', 'マラッカ', 102.25, 2.2), ('GBR', 'ケルキラ(イオニア諸島)', 19.92, 39.62), ('GBR', 'ガンビア', -16.58, 13.45),
          ('FRA', 'アルジェ', 3.06, 36.75), ('FRA', 'ポンディシェリ', 79.83, 11.93), ('FRA', 'サン=ルイ', -16.5, 16.03),
          ('POR', 'ゴア', 73.83, 15.5), ('POR', 'マカオ', 113.55, 22.2), ('NLD', 'エルミナ', -1.35, 5.08), ('NLD', 'パダン', 100.35, -0.95),
          ('DNK', 'トランケバル', 79.85, 11.03), ('ESP', 'セウタ', -5.32, 35.89), ('ESP', 'フェルナンド・ポー', 8.78, 3.6)],
    note='インドには東インド会社の直轄地と、その保護下の藩王国がある(ここでは一色で示す)。オーストラリアは大陸全体の領有を宣言していたが、入植地は沿岸の一部だった。')

era(id='1880', name='アフリカ分割の前夜', at='1880頃',
    text='ヨーロッパがアフリカで押さえていたのは、まだ沿岸部の一部だけだった。イギリスはインド大反乱(1857年)のあと東インド会社をやめてインドを直接統治し、香港・シンガポール・キプロスなど航路の要所を押さえた。フランスはアルジェリアとインドシナ南部、オランダはインドネシアのほぼ全域に支配を広げた。',
    homes=['ESP', 'POR', 'NLD', 'GBR', 'FRA', 'DNK', 'USA'],
    own={'ESP': ['CUB', 'PRI', 'PHL', 'GUM', 'MNP'] + h('FSM', 'PLW'),
         'POR': ['AGO_C', 'MOZ_C', 'GNB', 'CPV', 'STP', 'TLS', 'MAC'],
         'GBR': ['IND', 'PAK', 'BGD', 'MMR_L', 'LKA', 'SGP', 'HKG', 'FJI', 'CYP', 'MLT', 'ZAF_1880', 'LSO', 'GHA_S', 'SLE', 'GMB', 'GUY', 'BLZ', 'FLK', 'SHN', 'MUS', 'SYC'] + CAR_SMALL_GB + h('CAN', 'AUS', 'NZL'),
         'FRA': ['DZA_N', 'SEN', 'VNM_S', 'NCL', 'PYF', 'GUF', 'MTQ', 'GLP', 'REU', 'MYT', 'SPM'] + h('KHM'),
         'NLD': ['IDN', 'SUR', 'CUW', 'ABW'], 'DNK': ['VIR'] + h('GRL'), 'USA': ['AK']},
    dots=[('GBR', 'ジブラルタル', -5.35, 36.14), ('GBR', 'アデン', 45.03, 12.8), ('GBR', 'ラゴス', 3.39, 6.45), ('GBR', 'ペナン', 100.33, 5.41),
          ('FRA', 'ポンディシェリ', 79.83, 11.93), ('FRA', 'リーブルヴィル', 9.45, 0.39), ('FRA', 'オボック', 43.29, 11.96),
          ('POR', 'ゴア', 73.83, 15.5), ('ESP', 'セウタ', -5.32, 35.89), ('ESP', 'フェルナンド・ポー', 8.78, 3.6)],
    note='カナダ・オーストラリア・ニュージーランドは自治の進んだ植民地(のちの自治領)なので斜線で示す。南アフリカのトランスヴァールは1877〜81年にイギリスが併合していた。')

DOMINION = h('CAN', 'AUS', 'NZL', 'ZAF')
era(id='1914', name='帝国主義の頂点', at='1914',
    text='ベルリン会議(1884〜85年)をきっかけにアフリカ分割が一気に進み、独立を保ったのはエチオピアとリベリアだけになった。ドイツ・ベルギー・イタリアも植民地を持ち、アメリカは米西戦争(1898年)でフィリピンとプエルトリコを、日本は台湾と朝鮮を得た。イギリス帝国は1920年前後に世界の陸地の約4分の1を占める。',
    homes=['ESP', 'POR', 'NLD', 'GBR', 'FRA', 'DNK', 'USA', 'BEL', 'DEU', 'ITA', 'JPN'],
    own={'GBR': ['IND', 'PAK', 'BGD', 'MMR', 'LKA', 'MYS', 'SGP', 'BRN', 'HKG', 'UGA', 'KEN', 'NGA', 'GHA', 'SLE', 'GMB', 'ZWE', 'ZMB', 'MWI', 'BWA', 'LSO', 'SWZ', 'SOL', 'CYP', 'MLT', 'FJI', 'SLB', 'KIR', 'TUV', 'PNG_S',
                  'GUY', 'BLZ', 'FLK', 'SHN', 'MUS', 'SYC'] + CAR_SMALL_GB + DOMINION + h('EGY', 'SDN', 'SDS', 'YEM_S', 'KWT', 'BHR', 'QAT', 'ARE', 'TON', 'MDV', 'VUT'),
         'FRA': ['DZA', 'MRT', 'SEN', 'MLI', 'GIN', 'CIV', 'BFA', 'BEN', 'NER', 'TCD', 'CAF', 'COG', 'GAB', 'MDG', 'COM', 'DJI', 'VNM', 'LAO', 'KHM', 'NCL', 'PYF', 'WLF', 'GUF', 'MTQ', 'GLP', 'REU', 'MYT', 'SPM'] + h('TUN', 'MAR_FR'),
         'DEU': ['TGO', 'CMR', 'NAM', 'TZA', 'RWA', 'BDI', 'PNG_N', 'WSM', 'NRU', 'MHL', 'FSM', 'PLW', 'MNP'],
         'BEL': ['COD'], 'ITA': ['LBY', 'ERI', 'SOM'], 'ESP': ['MAR_SP', 'SAH', 'GNQ'],
         'POR': ['AGO', 'MOZ', 'GNB', 'CPV', 'STP', 'TLS', 'MAC'], 'NLD': ['IDN', 'SUR', 'CUW', 'ABW', 'SXM'], 'DNK': ['VIR', 'GRL'],
         'USA': ['AK', 'HI', 'PHL', 'PRI', 'GUM', 'ASM'], 'JPN': ['TWN', 'KOR', 'PRK', 'SAKH']},
    dots=[('GBR', 'ジブラルタル', -5.35, 36.14), ('FRA', 'ポンディシェリ', 79.83, 11.93), ('FRA', '広州湾', 110.4, 21.2), ('DEU', '青島(膠州湾)', 120.38, 36.07),
          ('ITA', 'ドデカネス諸島', 28.0, 36.4), ('ESP', 'イフニ', -10.17, 29.38), ('ESP', 'セウタ', -5.32, 35.89), ('POR', 'ゴア', 73.83, 15.5), ('USA', 'パナマ運河地帯', -79.7, 9.1), ('JPN', '関東州(大連)', 121.6, 38.9)],
    note='斜線は保護国・共同統治・自治領など、直轄植民地とは形の違う支配。エジプトは1914年12月にイギリスの保護国になった。')

era(id='1938', name='委任統治と最後の拡大', at='1938',
    text='第一次世界大戦後、ドイツの植民地とオスマン帝国のアラブ地域は、国際連盟の委任統治としてイギリス・フランスなどに分けられた。イタリアはエチオピアを占領し(1936年)、日本は満洲国を建てた。植民地帝国が地図の上で最も広がった時期で、第二次世界大戦がそれを崩していく。',
    homes=['ESP', 'POR', 'NLD', 'GBR', 'FRA', 'DNK', 'USA', 'BEL', 'ITA', 'JPN'],
    own={'GBR': ['IND', 'PAK', 'BGD', 'MMR', 'LKA', 'MYS', 'SGP', 'BRN', 'HKG', 'UGA', 'KEN', 'NGA', 'GHA', 'SLE', 'GMB', 'ZWE', 'ZMB', 'MWI', 'BWA', 'LSO', 'SWZ', 'SOL', 'CYP', 'MLT', 'FJI', 'SLB', 'KIR', 'TUV',
                  'GUY', 'BLZ', 'FLK', 'SHN', 'MUS', 'SYC'] + CAR_SMALL_GB + DOMINION + h('SDN', 'SDS', 'YEM_S', 'KWT', 'BHR', 'QAT', 'ARE', 'TON', 'MDV', 'VUT', 'PSX', 'ISR', 'JOR', 'TZA', 'PNG_S', 'PNG_N', 'NRU', 'WSM', 'NAM'),
         'FRA': ['DZA', 'MRT', 'SEN', 'MLI', 'GIN', 'CIV', 'BFA', 'BEN', 'NER', 'TCD', 'CAF', 'COG', 'GAB', 'MDG', 'COM', 'DJI', 'VNM', 'LAO', 'KHM', 'NCL', 'PYF', 'WLF', 'GUF', 'MTQ', 'GLP', 'REU', 'MYT', 'SPM'] + h('TUN', 'MAR_FR', 'SYR', 'LBN', 'CMR', 'TGO'),
         'BEL': ['COD'] + h('RWA', 'BDI'), 'ITA': ['LBY', 'ERI', 'SOM'] + h('ETH'), 'ESP': ['MAR_SP', 'SAH', 'GNQ'],
         'POR': ['AGO', 'MOZ', 'GNB', 'CPV', 'STP', 'TLS', 'MAC'], 'NLD': ['IDN', 'SUR', 'CUW', 'ABW', 'SXM'], 'DNK': ['GRL'],
         'USA': ['AK', 'HI', 'PRI', 'GUM', 'ASM', 'VIR'] + h('PHL'), 'JPN': ['TWN', 'KOR', 'PRK', 'SAKH'] + h('MANCHU', 'FSM', 'MHL', 'PLW', 'MNP')},
    dots=[('GBR', 'ジブラルタル', -5.35, 36.14), ('FRA', 'ポンディシェリ', 79.83, 11.93), ('FRA', '広州湾', 110.4, 21.2), ('ITA', 'ドデカネス諸島', 28.0, 36.4), ('ESP', 'イフニ', -10.17, 29.38),
          ('POR', 'ゴア', 73.83, 15.5), ('USA', 'パナマ運河地帯', -79.7, 9.1), ('JPN', '関東州(大連)', 121.6, 38.9)],
    note='斜線は委任統治領・保護国・自治領・傀儡国家など。旧ドイツ領のニューギニア・ナウル・サモア・南西アフリカは、イギリス連邦の自治領(オーストラリア・ニュージーランド・南アフリカ)が統治したので、ここではイギリスの色の斜線で示す。トーゴとカメルーンは一部がイギリスの委任統治だった。')

era(id='1960', name='アフリカの年', at='1960年末',
    text='第二次世界大戦後、インドとパキスタン(1947年)、インドネシア(1949年)、ベトナムなどアジアの植民地が次々に独立した。1960年にはアフリカで17か国が独立し、「アフリカの年」と呼ばれる。アルジェリアはフランスとの独立戦争のさなか(1962年独立)で、ポルトガルは1970年代まで植民地を手放さなかった。',
    homes=['ESP', 'POR', 'NLD', 'GBR', 'FRA', 'DNK', 'USA', 'BEL'],
    own={'GBR': ['KEN', 'UGA', 'TZA', 'ZWE', 'ZMB', 'MWI', 'BWA', 'LSO', 'SWZ', 'SLE', 'GMB', 'MUS', 'SYC', 'YEM_S', 'MLT', 'HKG', 'SGP', 'MYS_B', 'BRN', 'FJI', 'SLB', 'KIR', 'TUV',
                  'GUY', 'BLZ', 'FLK', 'SHN'] + CAR_SMALL_GB + h('KWT', 'BHR', 'QAT', 'ARE', 'TON', 'VUT'),
         'FRA': ['DZA', 'DJI', 'COM', 'NCL', 'PYF', 'WLF', 'GUF', 'MTQ', 'GLP', 'REU', 'MYT', 'SPM'],
         'POR': ['AGO', 'MOZ', 'GNB', 'CPV', 'STP', 'TLS', 'MAC'], 'ESP': ['SAH', 'GNQ'], 'BEL': h('RWA', 'BDI'),
         'NLD': ['IDN_PAPUA', 'SUR', 'CUW', 'ABW', 'SXM'], 'DNK': ['GRL'],
         'USA': ['PRI', 'GUM', 'ASM', 'VIR'] + h('MNP', 'FSM', 'MHL', 'PLW'),
         'OTH': h('PNG', 'NAM', 'NRU', 'WSM')},
    dots=[('GBR', 'ジブラルタル', -5.35, 36.14), ('GBR', 'アデン', 45.03, 12.8), ('POR', 'ゴア', 73.83, 15.5), ('ESP', 'イフニ', -10.17, 29.38), ('ESP', 'セウタ', -5.32, 35.89)],
    note='「その他」はオーストラリアが統治したパプアニューギニアと、南アフリカが統治した南西アフリカ(ナミビア)など。ゴアは1961年にインドが併合した。')

era(id='now', name='現在', at='2026',
    text='香港(1997年)とマカオ(1999年)の返還で、アジアの植民地はほぼなくなった。残っている海外領土の多くは小さな島で、フランスの海外県のように本国の一部になったものと、自治権を持つ地域とがある。西サハラはスペインの撤退(1976年)後も帰属が決まっていない。',
    homes=['ESP', 'POR', 'NLD', 'GBR', 'FRA', 'DNK', 'USA'],
    own={'GBR': ['FLK', 'BMU', 'CYM', 'VGB', 'AIA', 'MSR', 'TCA', 'SHN', 'PCN', 'IOT', 'SGS'],
         'FRA': ['GUF', 'MTQ', 'GLP', 'REU', 'MYT', 'NCL', 'PYF', 'WLF', 'SPM', 'BLM', 'MAF', 'ATF'],
         'NLD': ['ABW', 'CUW', 'SXM'], 'DNK': h('GRL', 'FRO'), 'USA': ['PRI', 'GUM', 'ASM', 'VIR', 'MNP']},
    dots=[('GBR', 'ジブラルタル', -5.35, 36.14), ('ESP', 'セウタ', -5.32, 35.89), ('ESP', 'メリリャ', -2.94, 35.29)],
    note='フランスの海外県(ギアナ・レユニオンなど)、スペインのセウタ・メリリャは本国の一部として扱われている。グリーンランドとフェロー諸島はデンマーク王国内の自治領。')

# ---------- 出力 ----------
def ring_d(coords):
    out = []; last = None
    for c in coords:
        x, y = P(*c[:2]); q = (round(x, 1), round(y, 1))
        if q != last: out.append(q); last = q
    return 'M' + 'L'.join(f'{x:g},{y:g}' for x, y in out) + 'Z' if len(out) > 2 else ''
def geom_d(g, tol):
    if g.is_empty: return ''
    g = g.simplify(tol, preserve_topology=True)
    ps = [g] if isinstance(g, Polygon) else [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]
    return ''.join(ring_d(p.exterior.coords) + ''.join(ring_d(hh.coords) for hh in p.interiors) for p in ps if p.area > (0.004 if g.area > 50 else 0.0005))

used = set(k for e in E for k in e['a'])
base_ids = [k for k in C]  # 背景にはすべての国
units = {}
area = {}
for k in sorted(set(base_ids) | used):
    g, nm = U[k]
    d = geom_d(g, 0.12 if g.area > 50 else (0.06 if g.area > 3 else 0.025))
    pg = proj_geom(g.buffer(0))
    a_km = pg.area * R * R
    rp = g.representative_point() if not g.is_empty else Point(0, 0)
    small = a_km < 6000
    units[k] = dict(d=d, n=nm, base=k in C, sm=[*map(lambda v: round(v, 1), P(rp.x, rp.y))] if small else 0)
    area[k] = a_km

out = dict(W=W, H=H, units=units, pow={k: dict(n=v[0], c=v[1], cd=v[2]) for k, v in POW.items()}, eras=[])
for e in E:
    tot = {}
    for k, (pw, kind) in e['a'].items():
        if kind == 'm': continue
        tot[pw] = tot.get(pw, 0) + area[k]
    out['eras'].append(dict(id=e['id'], name=e['name'], at=e['at'], text=e['text'], note=e.get('note', ''), a=e['a'],
        dots=[[pw, n, *map(lambda v: round(v, 1), P(x, y))] for pw, n, x, y in e['dots']], area={k: round(v / 1e4, 1) for k, v in tot.items()}))
grat = []
for lon in range(-180, 181, 30):
    pts = [P(lon, la) for la in range(LAT_S, LAT_N + 1, 3)]
    grat.append('M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in pts))
for la in range(-30, 81, 30):
    pts = [P(lo, la) for lo in range(-180, 181, 6)]
    grat.append('M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in pts))
outline = [P(-180, la) for la in range(LAT_S, LAT_N + 1, 2)] + [P(180, la) for la in range(LAT_N, LAT_S - 1, -2)]
out['grat'] = ''.join(grat)
out['outline'] = 'M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in outline) + 'Z'
REG = {'world': (-180, LAT_S, 180, LAT_N), 'am': (-170, -57, -30, 75), 'af': (-25, -38, 65, 42), 'eu': (-30, 0, 80, 72), 'as': (60, -48, 180, 48)}
vb = {}
for k, (x0, y0, x1, y1) in REG.items():
    pts = [P(x, y) for x in range(int(x0), int(x1) + 1, 5) for y in (y0, (y0 + y1) / 2, y1)]
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    vb[k] = [round(min(xs), 1), round(min(ys), 1), round(max(xs) - min(xs), 1), round(max(ys) - min(ys), 1)]
out['vb'] = vb
s = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
open(os.path.join(HERE, 'data.json'), 'w', encoding='utf-8').write(s)
print('H', H, 'bytes', len(s), 'units', len(units))
for e in out['eras']: print(e['id'], sorted(e['area'].items(), key=lambda t: -t[1])[:6])
