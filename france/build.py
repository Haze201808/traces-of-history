# フランスの領域の移り変わり 地図データ生成
# 海岸線・河川・国境・県境: Natural Earth (パブリックドメイン)
# 中世の境界は県の組み合わせと手描きの概略ポリゴンで作る。
import os
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
NE = os.environ.get('NE_DIR', os.path.join(ROOT, 'data', 'naturalearth', 'geojson')) + os.sep
import json, math, sys
from shapely.geometry import shape, Polygon, box, LineString
from shapely.ops import unary_union

LON0, LON1, LAT0, LAT1 = -11, 25, 35.5, 57.5
K = math.cos(math.radians(46))
W = 1000
SX = W / ((LON1 - LON0) * K)
H = round((LAT1 - LAT0) * SX)
def P(lon, lat): return ((lon - LON0) * K * SX, (LAT1 - lat) * SX)
BBOX = box(LON0, LAT0, LON1, LAT1)
def load(fn): return json.load(open(NE + fn))['features']

land = unary_union([shape(f['geometry']).intersection(BBOX) for f in load('ne_10m_land.geojson') if shape(f['geometry']).intersects(BBOX)])
lakes = unary_union([shape(f['geometry']) for f in load('ne_50m_lakes.geojson')]).intersection(BBOX)
C = {f['properties']['ADMIN']: shape(f['geometry']).intersection(BBOX) for f in load('ne_10m_admin_0_countries.geojson') if shape(f['geometry']).intersects(BBOX)}
A1 = {}
for f in load('ne_10m_admin_1_states_provinces.geojson'):
    p = f['properties']
    if p['adm0_a3'] in ('FRA', 'ITA', 'DEU', 'ESP', 'NLD', 'BEL', 'CHE', 'HRV', 'POL', 'GBR', 'SVN', 'AUT'):
        g = shape(f['geometry'])
        if not g.intersects(BBOX): continue
        for key in (p['adm0_a3'] + ':' + (p['name'] or ''), p['adm0_a3'] + ':R:' + (p['region'] or ''), p['adm0_a3'] + ':U:' + (p['geonunit'] or '')):
            A1.setdefault(key, []).append(g.buffer(0))

def dep(*names):  # フランスの県
    gs = []
    for n in names:
        if 'FRA:' + n not in A1: print('missing dept', n, file=sys.stderr); continue
        gs += A1['FRA:' + n]
    return unary_union(gs).buffer(0.002).buffer(-0.002)
def reg(cc, *names):
    gs = []
    for n in names:
        k = f'{cc}:R:{n}' if f'{cc}:R:{n}' in A1 else f'{cc}:{n}'
        if k not in A1: print('missing', k, file=sys.stderr); continue
        gs += A1[k]
    return unary_union(gs).buffer(0.002).buffer(-0.002)
def ctry(*n): return unary_union([C[x] for x in n])
def poly(pts): return Polygon(pts).buffer(0).intersection(land)

def ring_d(coords):
    out = []; last = None
    for c in coords:
        x, y = P(*c[:2]); q = (round(x, 1), round(y, 1))
        if q != last: out.append(q); last = q
    return 'M' + 'L'.join(f'{x:g},{y:g}' for x, y in out) + 'Z' if len(out) > 2 else ''
def geom_d(g, tol=0.018):
    if g.is_empty: return ''
    g = g.simplify(tol, preserve_topology=True)
    ps = [g] if isinstance(g, Polygon) else [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]
    return ''.join(ring_d(p.exterior.coords) + ''.join(ring_d(h.coords) for h in p.interiors) for p in ps if p.area > 0.004)

FRANCE = ctry('France')
PARIS = ['Paris', 'Hauts-de-Seine', 'Seine-Saint-Denis', 'Val-de-Marne', "Val-d'Oise", 'Essonne', 'Yvelines', 'Seien-et-Marne']
NORMANDY = ['Seine-Maritime', 'Eure', 'Calvados', 'Orne', 'Manche']
BRITTANY = ['Finistère', "Côtes-d'Armor", 'Morbihan', 'Ille-et-Vilaine', 'Loire-Atlantique']
ALSACE_MOSELLE = dep('Bas-Rhin', 'Haute-Rhin', 'Moselle')
SAVOY_NICE = dep('Savoie', 'Haute-Savoie', 'Alpes-Maritimes')
ENGLAND = unary_union(A1.get('GBR:U:England', []) + A1.get('GBR:U:Wales', []))

# 843年の西フランクの東の境(スヘルデ・ムーズ・ソーヌ・ローヌの「四つの川」)とスペイン辺境領
WF = [(3.6, 51.6), (4.0, 51.3), (3.9, 50.8), (3.4, 50.3), (4.2, 50.0), (4.85, 49.8), (5.2, 49.3), (5.4, 48.7), (5.65, 48.1), (5.4, 47.8), (5.3, 47.4), (5.0, 47.0), (4.9, 46.6), (4.85, 46.1), (4.83, 45.7), (4.8, 45.2), (4.7, 44.5), (4.65, 43.9), (4.55, 43.4), (3.5, 42.5), (2.6, 41.3), (1.3, 41.1), (0.5, 41.6), (-0.3, 42.6), (-1.8, 43.2), (-6, 46), (-6, 49.5), (1.5, 51.3)]
KINGDOM_MED = poly(WF).intersection(unary_union([FRANCE, ctry('Belgium')])).buffer(0)  # 中世フランス王国(カタルーニャを除く)

E = []
def era(**kw): E.append(kw)

era(id='clovis', name='フランク王国', yomi='クローヴィスの時代', span='481〜751(メロヴィング朝)', at='511頃',
    text='フランク人の王クローヴィスが各部族をまとめ、西ローマ帝国が消えたあとのガリアの大半を征服した。カトリックに改宗してローマ系住民の支持を得、パリを都とした。南東のブルグンド王国やプロヴァンスは、まだこの外にある。',
    regions=[dict(n='フランク王国', k='main', g=poly([(-4.8, 48.6), (-1.6, 49.7), (1.5, 51.2), (4.0, 51.5), (6.0, 51.9), (8.5, 50.8), (9.5, 49.3), (10.2, 48.0), (9.8, 47.5), (7.6, 47.5), (6.8, 47.4), (5.4, 47.6), (4.9, 47.2), (3.9, 46.6), (3.3, 45.4), (3.9, 44.6), (3.3, 43.9), (2.3, 43.35), (1.2, 43.0), (-1.8, 43.3), (-1.4, 46.3), (-2.0, 47.3)])),
             dict(n='ブルターニュ(半独立)', k='vassal', g=dep('Finistère', "Côtes-d'Armor", 'Morbihan'))],
    caps=[('パリ', 2.35, 48.86)],
    labels=[('フランク王国', 2.2, 47.6, 'main')], others=[('ブルグンド王国', 5.6, 45.8), ('西ゴート王国', -3.5, 40.8), ('東ゴート王国', 11.5, 44.0), ('ブリテン', -1.5, 52.3)],
    note='ブルターニュはフランク王国に完全には服していなかった。')

era(id='charlemagne', name='カール大帝の帝国', yomi='カロリング朝', span='751〜843', at='814頃',
    text='カール大帝(シャルルマーニュ)は西ヨーロッパの大部分を征服し、800年にローマで皇帝として戴冠した。都はアーヘン。フランス・ドイツ・イタリア北部がひとつの国にまとまった時代で、のちに3国がそれぞれ自国の起点とみなす。',
    regions=[dict(n='フランク王国', k='main', g=poly([(-4.8, 48.6), (-1.6, 49.7), (1.5, 51.2), (4.0, 51.7), (5.5, 53.6), (8.5, 55.0), (10.5, 54.3), (10.9, 53.3), (11.9, 52.0), (11.8, 50.6), (12.9, 49.6), (13.9, 48.6), (16.0, 48.4), (16.5, 47.3), (15.6, 46.2), (13.8, 45.6), (14.2, 45.0), (13.4, 44.5), (13.6, 43.5), (14.3, 42.2), (12.4, 41.6), (11.2, 42.4), (9.6, 44.0), (7.5, 43.7), (4.6, 43.3), (3.3, 42.4), (2.2, 41.3), (0.6, 41.6), (-0.6, 42.7), (-1.8, 43.3), (-1.4, 46.3), (-2.0, 47.3)])),
             dict(n='従属地域', k='vassal', g=dep('Finistère', "Côtes-d'Armor", 'Morbihan'))],
    caps=[('アーヘン', 6.08, 50.78)],
    labels=[('カール大帝の帝国', 6.5, 48.2, 'main')], others=[('後ウマイヤ朝', -4.0, 39.8), ('教皇領', 12.7, 42.6), ('ベネヴェント公国', 15.2, 41.2), ('アヴァール', 18.3, 47.0), ('スラヴ諸族', 15.0, 52.4)],
    note='スペイン辺境領(バルセロナ周辺)は対イスラーム勢力の前線として置かれた。ブルターニュは服属が不安定だった。')

LOTH = poly([(3.6, 51.6), (5.5, 53.6), (7.2, 53.3), (6.8, 51.8), (6.5, 50.5), (7.5, 49.8), (8.2, 49.0), (7.6, 47.6), (8.5, 47.0), (10.5, 46.6), (13.8, 45.6), (14.2, 45.0), (13.4, 44.5), (13.6, 43.5), (14.3, 42.2), (12.4, 41.6), (11.2, 42.4), (9.6, 44.0), (7.5, 43.7), (4.6, 43.3), (4.65, 43.9), (4.7, 44.5), (4.8, 45.2), (4.83, 45.7), (4.85, 46.1), (4.9, 46.6), (5.0, 47.0), (5.3, 47.4), (5.4, 47.8), (5.65, 48.1), (5.4, 48.7), (5.2, 49.3), (4.85, 49.8), (4.2, 50.0), (3.4, 50.3), (3.9, 50.8), (4.0, 51.3)])
EAST = poly([(7.2, 53.3), (8.5, 55.0), (10.5, 54.3), (10.9, 53.3), (11.9, 52.0), (11.8, 50.6), (12.9, 49.6), (13.9, 48.6), (16.0, 48.4), (16.5, 47.3), (15.6, 46.2), (13.8, 45.6), (10.5, 46.6), (8.5, 47.0), (7.6, 47.6), (8.2, 49.0), (7.5, 49.8), (6.5, 50.5), (6.8, 51.8)])
era(id='verdun', name='ヴェルダン条約', yomi='帝国の三分割', span='843', at='843',
    text='カール大帝の孫3人が帝国を分け合った。シャルル(禿頭王)の西フランクがのちのフランス、ルートヴィヒの東フランクがドイツの原型になる。間にはさまれた長男ロタールの中部フランクは早くに崩れ、アルザス・ロレーヌは以後1000年以上、両国の取り合いの場所になる。',
    regions=[dict(n='西フランク', k='main', g=poly(WF)), dict(n='中部フランク', k='rival', g=LOTH, c=2), dict(n='東フランク', k='rival', g=EAST, c=1)],
    caps=[('パリ', 2.35, 48.86), ('アーヘン', 6.08, 50.78)],
    labels=[('西フランク', 1.0, 47.2, 'main'), ('中部フランク', 9.6, 44.6, 'rival'), ('東フランク', 10.5, 50.5, 'rival')], others=[('後ウマイヤ朝', -4.0, 39.8)],
    note='西フランクの東の境は、スヘルデ・ムーズ・ソーヌ・ローヌの「四つの川」におおむね沿う。')

DOMAIN987 = poly([(1.45, 49.35), (2.9, 49.45), (3.0, 48.75), (2.85, 48.2), (2.9, 47.75), (2.3, 47.6), (1.5, 47.75), (1.35, 48.3), (1.6, 48.75)])
era(id='capet', name='カペー朝のはじまり', yomi='ユーグ・カペー', span='987〜', at='987頃',
    text='カロリング家が絶え、パリ伯ユーグ・カペーが王に選ばれた。王国は名目上は広いが、王が自分で治めたのはパリとオルレアン周辺の小さな王領だけで、ノルマンディー公やアキテーヌ公などの大諸侯は王と肩を並べる力を持っていた。',
    regions=[dict(n='フランス王国(諸侯の領地)', k='vassal', g=KINGDOM_MED.difference(DOMAIN987)), dict(n='王領', k='main', g=DOMAIN987)],
    caps=[('パリ', 2.35, 48.86)],
    labels=[('王領', 2.2, 47.95, 'main'), ('ノルマンディー公', 0.2, 49.05, 'vassal'), ('アキテーヌ公', 0.6, 45.4, 'vassal'), ('トゥールーズ伯', 2.2, 43.9, 'vassal'), ('フランドル伯', 3.0, 50.6, 'vassal')], others=[('神聖ローマ帝国', 10.2, 49.4), ('イングランド', -1.5, 52.3)],
    note='斜線は王に臣従するが、実際にはほぼ独立していた諸侯の領地。')

ANGEVIN = unary_union([dep(*NORMANDY, 'Sarthe', 'Mayenne', 'Maine-et-Loire', 'Indre-et-Loire', 'Vienne', 'Deux-Sèvres', 'Vendée', *BRITTANY, 'Charente', 'Charente-Maritime', 'Haute-Vienne', 'Creuse', 'Corrèze', 'Dordogne', 'Gironde', 'Lot-et-Garonne', 'Landes', 'Pyrénées-Atlantiques', 'Gers', 'Indre'), ENGLAND])
DOMAIN1180 = poly([(1.6, 49.4), (3.1, 49.5), (3.4, 48.4), (3.3, 47.9), (2.9, 47.3), (2.75, 46.9), (2.1, 46.9), (1.7, 47.5), (1.3, 48.2)]).difference(ANGEVIN)
era(id='angevin', name='アンジュー帝国', yomi='プランタジネット家の大陸領', span='1154〜1204', at='1180頃',
    text='イングランド王ヘンリ2世は、母方のノルマンディー、父方のアンジュー、妃アリエノールのアキテーヌを合わせ、フランス王国の西半分を手にした。形式上はフランス王の臣下だが、領地はフランス王の王領よりはるかに広かった。',
    regions=[dict(n='フランス王国(諸侯の領地)', k='vassal', g=KINGDOM_MED.difference(ANGEVIN).difference(DOMAIN1180)), dict(n='イングランド王の領地', k='rival', g=ANGEVIN, c=0), dict(n='王領', k='main', g=DOMAIN1180)],
    caps=[('パリ', 2.35, 48.86), ('ロンドン', -0.13, 51.5)],
    labels=[('王領', 2.4, 48.1, 'main'), ('イングランド王(アンジュー家)の領地', -0.4, 46.3, 'rival'), ('トゥールーズ伯', 2.2, 43.9, 'vassal'), ('フランドル伯', 3.0, 50.6, 'vassal')], others=[('神聖ローマ帝国', 10.2, 49.4)],
    leg=[('main', 0, 'フランス王の直接支配(王領)'), ('rival', 0, 'イングランド王(アンジュー家)の領地'), ('vassal', 0, '王国内の諸侯の領地')])

DOMAIN1223 = dep(*PARIS, 'Oise', 'Somme', 'Pas-de-Calais', 'Aisne', 'Loiret', 'Eure-et-Loir', *NORMANDY, 'Sarthe', 'Mayenne', 'Maine-et-Loire', 'Indre-et-Loire', 'Cher', 'Indre', 'Vienne')
ENG1223 = dep('Gironde', 'Landes', 'Pyrénées-Atlantiques', 'Lot-et-Garonne', 'Charente-Maritime', 'Deux-Sèvres', 'Vendée')
era(id='philippe', name='フィリップ2世', yomi='尊厳王の拡大', span='1180〜1223', at='1223頃',
    text='フィリップ2世はジョン王からノルマンディー・アンジュー・メーヌを奪い(1204年)、ブーヴィーヌの戦い(1214年)で勝って王権を固めた。王領は一気に数倍になり、イングランド王の大陸領は南西部に退いた。',
    regions=[dict(n='フランス王国(諸侯の領地)', k='vassal', g=KINGDOM_MED.difference(DOMAIN1223).difference(ENG1223)), dict(n='イングランド王の領地', k='rival', g=unary_union([ENG1223, ENGLAND]), c=0), dict(n='王領', k='main', g=DOMAIN1223)],
    caps=[('パリ', 2.35, 48.86)],
    labels=[('王領', 1.3, 48.4, 'main'), ('イングランド王領', -0.6, 44.6, 'rival'), ('ブルターニュ公', -2.9, 48.0, 'vassal'), ('トゥールーズ伯', 2.2, 43.9, 'vassal'), ('シャンパーニュ伯', 4.3, 48.6, 'vassal')], others=[('神聖ローマ帝国', 10.2, 49.4)],
    leg=[('main', 0, 'フランス王の直接支配(王領)'), ('rival', 0, 'イングランド王の領地'), ('vassal', 0, '王国内の諸侯の領地')],
    note='ポワトゥーの一部(ラ・ロシェルなど)は1224年までイングランド側にあった。')

ENG1429 = dep(*NORMANDY, *PARIS, 'Sarthe', 'Mayenne', 'Eure-et-Loir', 'Oise', 'Somme', 'Aisne', 'Marne', 'Aube', 'Gironde', 'Landes', 'Pyrénées-Atlantiques')
BURG1429 = unary_union([dep("Côte-d'Or", 'Saône-et-Loire', 'Yonne', 'Nièvre', 'Pas-de-Calais', 'Nord', 'Doubs', 'Jura', 'Haute-Saône'), reg('BEL', 'West Flanders', 'East Flanders', 'Namur')])
KING1429 = KINGDOM_MED.difference(ENG1429).difference(BURG1429).difference(dep(*BRITTANY)).union(dep('Isère', 'Drôme', 'Hautes-Alpes'))
era(id='hundred', name='百年戦争', yomi='ジャンヌ・ダルクの年', span='1337〜1453', at='1429',
    text='王位継承をめぐるイングランドとの戦争の最悪期。イングランドはパリを含む北部を、手を組んだブルゴーニュ公は東部を押さえ、シャルル7世は「ブールジュの王」と呼ばれた。この年ジャンヌ・ダルクがオルレアンを解放し、ランスで戴冠させて流れが変わる。',
    regions=[dict(n='シャルル7世', k='main', g=KING1429), dict(n='イングランド', k='rival', g=unary_union([ENG1429, ENGLAND]), c=0), dict(n='ブルゴーニュ公', k='rival', g=BURG1429, c=3), dict(n='ブルターニュ公国', k='vassal', g=dep(*BRITTANY))],
    caps=[('ブールジュ', 2.4, 47.08), ('パリ', 2.35, 48.86), ('オルレアン', 1.9, 47.9)],
    labels=[('シャルル7世', 2.4, 45.6, 'main'), ('イングランド', 0.1, 49.3, 'rival'), ('イングランド', -0.7, 44.3, 'rival'), ('ブルゴーニュ公', 4.75, 46.85, 'rival'), ('ブルターニュ公国', -2.9, 47.95, 'vassal')], others=[('神聖ローマ帝国', 10.2, 49.4)],
    leg=[('main', 0, 'シャルル7世の支配地域'), ('rival', 0, 'イングランド'), ('rival', 3, 'ブルゴーニュ公'), ('vassal', 0, '独立色の強い公国')],
    note='ブルゴーニュ公はネーデルラント方面にも領地を広げつつあった(地図では一部のみ)。')

LORRAINE = dep('Meurthe-et-Moselle', 'Vosges', 'Meuse', 'Moselle')
FC = dep('Doubs', 'Jura', 'Haute-Saône', 'Territoire de Belfort')
ALS = dep('Bas-Rhin', 'Haute-Rhin')
CORSICA = dep('Corse-du-Sud', 'Haute-Corse')
K1500 = FRANCE.difference(unary_union([dep('Pas-de-Calais', 'Nord'), FC, ALS, LORRAINE, SAVOY_NICE, dep('Ain', 'Vaucluse', 'Pyrénées-Orientales'), CORSICA, dep(*BRITTANY)]))
era(id='1500', name='ヴァロワ朝の統合', yomi='ルイ12世の時代', span='1453〜1515', at='1500頃',
    text='百年戦争に勝ち(1453年)、ブルゴーニュ公国(1477年)とプロヴァンス(1481年)を王国に組み込んだ。ブルターニュは女公アンヌと国王の結婚で結ばれ、1532年に正式に統合される。一方、北東の国境はハプスブルク家と接するようになった。',
    regions=[dict(n='フランス王国', k='main', g=K1500), dict(n='ブルターニュ(王との婚姻で結合)', k='vassal', g=dep(*BRITTANY))],
    caps=[('パリ', 2.35, 48.86)],
    labels=[('フランス王国', 2.2, 46.3, 'main'), ('ブルターニュ', -2.9, 47.95, 'vassal')], others=[('ハプスブルク家領', 4.3, 50.9), ('神聖ローマ帝国', 10.2, 49.4), ('サヴォイア', 6.8, 45.9), ('スペイン', -4.0, 40.0), ('イングランド領カレー', 1.2, 51.15)],
    note='カレーは1558年までイングランド領だった。南西部のベアルン・ナバラ王国も16世紀には独立していた(地図では省略)。')

K1715 = FRANCE.difference(unary_union([dep('Meurthe-et-Moselle', 'Vosges'), SAVOY_NICE, dep('Vaucluse'), CORSICA]))
era(id='louis14', name='ルイ14世', yomi='太陽王の国境', span='1643〜1715', at='1715',
    text='絶対王政の全盛期。ウェストファリア条約(1648年)でアルザスの大部分、ピレネー条約(1659年)でルシヨン、ナイメーヘン条約(1678年)でフランシュ=コンテとフランドルの一部を得た。ヴォーバンの要塞線が北と東の国境を固めた。',
    regions=[dict(n='フランス王国', k='main', g=K1715)],
    caps=[('ヴェルサイユ', 2.13, 48.8)],
    labels=[('フランス王国', 2.2, 46.3, 'main')], others=[('ロレーヌ公国', 6.3, 48.5), ('サヴォイア', 6.8, 45.9), ('アヴィニョン(教皇領)', 4.8, 44.15), ('神聖ローマ帝国', 9.5, 49.8), ('スペイン', -4.0, 40.0), ('ジェノヴァ領コルシカ', 9.1, 42.1)],
    note='ロレーヌは1766年、コルシカは1768年、アヴィニョンは1791年にフランスに加わる。メス・トゥール・ヴェルダン(三司教領)は1552年からフランスが支配していた(地図のロレーヌの線は概略)。')

EMPIRE = unary_union([FRANCE, ctry('Belgium', 'Netherlands', 'Luxembourg'), reg('DEU', 'Saarland', 'Rheinland-Pfalz'),
    poly([(5.9, 50.5), (6.9, 50.3), (7.2, 51.0), (6.7, 51.6), (6.0, 51.8)]),
    poly([(6.8, 53.8), (7.0, 52.3), (8.4, 52.4), (9.6, 52.6), (10.6, 53.0), (11.0, 53.9), (10.3, 54.2), (8.5, 54.0)]),
    reg('CHE', 'Genève', 'Valais'), reg('ITA', 'Piemonte', "Valle d'Aosta", 'Liguria', 'Toscana', 'Umbria', 'Lazio'),
    reg('ITA', 'Parma', 'Piacenza'),
    ctry('Slovenia'), reg('HRV', 'Istarska', 'Primorsko-Goranska', 'Licko-Senjska', 'Karlovacka', 'Zadarska', 'Splitsko-Dalmatinska', 'Dubrovacko-Neretvanska', 'Šibensko-Kninska'),
    reg('ESP', 'Cataluña')])
SATELLITE = unary_union([reg('ITA', 'Lombardia', 'Veneto', 'Emilia-Romagna', 'Marche', 'Trentino-Alto Adige', 'Friuli-Venezia Giulia', 'Abruzzo', 'Molise', 'Campania', 'Apulia', 'Basilicata', 'Calabria'),
    ctry('Spain').difference(reg('ESP', 'Cataluña')),
    reg('DEU', 'Baden-Württemberg', 'Bayern', 'Hessen', 'Thüringen', 'Sachsen', 'Sachsen-Anhalt', 'Niedersachsen', 'Nordrhein-Westfalen', 'Mecklenburg-Vorpommern', 'Bremen', 'Hamburg'),
    reg('POL', 'Masovian', 'Łódź', 'Greater Poland', 'Kuyavian-Pomeranian', 'Świętokrzyskie', 'Lublin', 'Podlachian'),
    ctry('Switzerland')]).difference(EMPIRE)
era(id='napoleon', name='ナポレオン帝国', yomi='第一帝政の最盛期', span='1804〜1815', at='1812',
    text='ナポレオンは130県からなる帝国を築き、ベルギー・オランダ・ドイツ北西部・ローマ・アドリア海沿岸までを直接併合した。周囲にはイタリア王国・ライン同盟・ワルシャワ公国・スペインなどの従属国を並べたが、この年のロシア遠征の失敗から崩れていく。',
    regions=[dict(n='フランス帝国', k='main', g=EMPIRE), dict(n='従属国・同盟国', k='vassal', g=SATELLITE)],
    caps=[('パリ', 2.35, 48.86), ('ローマ', 12.5, 41.9), ('アムステルダム', 4.9, 52.37)],
    labels=[('フランス帝国', 2.2, 46.3, 'main'), ('ライン同盟', 10.6, 50.6, 'vassal'), ('ワルシャワ公国', 19.6, 51.6, 'vassal'), ('スペイン(ジョゼフ王)', -4.2, 39.8, 'vassal'), ('イタリア王国', 11.2, 45.4, 'vassal'), ('ナポリ王国', 15.9, 40.7, 'vassal'), ('イリリア州', 15.2, 45.1, 'main')], others=[('イギリス', -1.5, 52.3), ('プロイセン', 13.6, 52.9), ('オーストリア', 15.5, 47.6)],
    leg=[('main', 0, 'フランス帝国(直接併合)'), ('vassal', 0, '従属国・同盟国')],
    note='ドイツ北西部・ライン同盟・ワルシャワ公国などの境界は、現在の州境で近似した概略。プロイセンとオーストリアもこの時期は同盟を強いられていた。')

F1815 = FRANCE.difference(SAVOY_NICE)
era(id='1815', name='ウィーン体制', yomi='革命前の国境へ', span='1815〜1860', at='1815',
    text='ナポレオンの敗北後、ウィーン会議と第二次パリ条約で、フランスはおおむね革命前(1790年)の国境に戻された。革命中に併合したアヴィニョンは残ったが、サヴォワとニースはサルデーニャ王国に返された。',
    regions=[dict(n='フランス王国', k='main', g=F1815), dict(n='手放した地域', k='lost', g=SAVOY_NICE)],
    caps=[('パリ', 2.35, 48.86)],
    labels=[('フランス王国', 2.2, 46.3, 'main'), ('サヴォワ', 6.6, 45.9, 'lost'), ('ニース', 7.2, 44.0, 'lost')], others=[('ドイツ連邦', 9.5, 50.0), ('サルデーニャ王国', 8.6, 44.9), ('ネーデルラント連合王国', 5.0, 51.6), ('スイス', 7.9, 46.8)],
    leg=[('main', 0, 'フランス'), ('lost', 0, 'サルデーニャ王国へ返還')])

era(id='1860', name='第二帝政', yomi='サヴォワとニースの併合', span='1852〜1870', at='1860',
    text='ナポレオン3世はイタリア統一戦争でサルデーニャ王国を助け、その見返りにトリノ条約(1860年)でサヴォワとニースを得た。住民投票を経た併合で、これで現在のフランス本土の形がほぼできあがる。',
    regions=[dict(n='フランス帝国', k='main', g=F1815), dict(n='1860年に併合', k='gain', g=SAVOY_NICE)],
    caps=[('パリ', 2.35, 48.86)],
    labels=[('フランス帝国', 2.2, 46.3, 'main'), ('サヴォワ', 6.6, 45.9, 'gain'), ('ニース', 7.2, 44.0, 'gain')], others=[('イタリア王国(1861〜)', 9.6, 44.8), ('プロイセン', 11.5, 52.4), ('スイス', 7.9, 46.8)],
    leg=[('main', 0, 'フランス'), ('gain', 0, '新たに得た地域')])

F1871 = FRANCE.difference(ALSACE_MOSELLE)
era(id='1871', name='普仏戦争の敗北', yomi='アルザス=ロレーヌの喪失', span='1871〜1918', at='1871',
    text='プロイセンとの戦争に敗れ、第二帝政は崩壊した。フランクフルト講和条約でアルザスとロレーヌ北部(モゼル)を新しいドイツ帝国に割譲し、ベルフォールだけが残った。失地の回復は第三共和政の悲願になり、第一次世界大戦後の1919年に取り戻す。',
    regions=[dict(n='フランス(第三共和政)', k='main', g=F1871), dict(n='ドイツへ割譲', k='lost', g=ALSACE_MOSELLE)],
    caps=[('パリ', 2.35, 48.86)],
    labels=[('フランス', 2.2, 46.3, 'main'), ('アルザス・モゼル', 8.7, 48.75, 'lost')], others=[('ドイツ帝国', 10.5, 50.8), ('スイス', 7.9, 46.8), ('イタリア王国', 10.5, 44.6)],
    leg=[('main', 0, 'フランス'), ('lost', 0, 'ドイツ帝国へ割譲')])

DEM = [(-1.28, 43.1), (-0.75, 43.48), (-0.45, 43.9), (-0.24, 44.55), (-0.05, 44.85), (0.25, 45.65), (0.67, 46.0), (0.87, 46.43), (1.0, 47.12), (2.07, 47.22), (2.6, 46.8), (3.33, 46.56), (4.12, 46.45), (4.85, 46.78), (5.2, 46.62), (5.7, 46.3), (5.97, 46.15),
       (7.5, 47.6), (8.7, 49.5), (3.0, 51.8), (-6.5, 49.8), (-6.5, 43.3)]
OCC = Polygon(DEM).buffer(0).intersection(F1871)
VICHY = F1871.difference(OCC)
era(id='1941', name='第二次世界大戦', yomi='占領とヴィシー政権', span='1940〜1944', at='1941頃',
    text='1940年6月にドイツに敗れ、北部と大西洋岸はドイツ軍の占領地域に、南部はペタンのヴィシー政権が治める非占領地域に分けられた。アルザスとモゼルはドイツが事実上併合した。1942年11月には南部も占領され、1944年の連合軍の上陸とレジスタンスで解放される。',
    regions=[dict(n='ヴィシー政権の非占領地域', k='main', g=VICHY), dict(n='ドイツ軍の占領地域', k='rival', g=OCC, c=6), dict(n='ドイツが事実上併合', k='lost', g=ALSACE_MOSELLE)],
    caps=[('ヴィシー', 3.43, 46.13), ('パリ', 2.35, 48.86)],
    labels=[('非占領地域', 3.4, 44.6, 'main'), ('ドイツ軍の占領地域', 1.6, 48.0, 'rival'), ('併合', 8.2, 48.75, 'lost')], others=[('ドイツ', 10.5, 50.8), ('スイス', 7.9, 46.8), ('イタリア', 10.5, 44.6), ('スペイン', -4.0, 40.0)],
    leg=[('main', 0, 'ヴィシー政権の非占領地域'), ('rival', 6, 'ドイツ軍の占領地域'), ('lost', 0, 'ドイツが事実上併合')],
    note='境界線(デマルカシオン・ライン)は概略。南東部の一部にはイタリアの占領地域もあった。')

era(id='today', name='現在のフランス', yomi='第五共和政', span='1958〜現在', at='2026',
    text='1944年に解放され、1947年にはイタリアから国境の小さな村タンドとラ・ブリーグを得て、本土の国境が今の形になった。本土のほか、カリブ海・南米・インド洋・太平洋などに海外県・海外領土を持つ(地図の外)。',
    regions=[dict(n='フランス', k='main', g=FRANCE)],
    caps=[('パリ', 2.35, 48.86)],
    labels=[('フランス', 2.2, 46.3, 'main')], others=[('ドイツ', 10.5, 50.8), ('スペイン', -4.0, 40.0), ('イタリア', 12.0, 43.0), ('イギリス', -1.5, 52.3), ('ベルギー', 4.6, 50.55), ('スイス', 7.9, 46.8)],
    note='海外県・海外領土は地図に含めていない。')


# ---------- 人物の足取り ----------
def route_d(pts):
    return 'M' + 'L'.join('%.1f,%.1f' % P(x, y) for x, y in pts)
DOM = (5.67, 48.44); CHINON = (0.24, 47.17); ORL = (1.90, 47.90); REIMS = (4.03, 49.25); PARIS = (2.35, 48.86); COMP = (2.83, 49.42); ROUEN = (1.10, 49.44)
JOAN = dict(who='ジャンヌ・ダルク', title='ジャンヌ・ダルクの足取り(1429〜1431)',
  note='移動の道筋は主な町を結んだ概略。1429年9月のパリ攻撃のあとは、いったんロワール川沿いに戻ってから翌年コンピエーニュへ向かっている(地図では省略)。',
  segs=[
    ['land', route_d([DOM, (5.67, 48.60), (4.6, 48.1), (3.57, 47.8), (2.63, 47.69), (1.6, 47.35), CHINON, (0.34, 46.58), (0.69, 47.39), (1.33, 47.59), ORL])],
    ['land', route_d([ORL, (2.12, 47.86), (1.70, 48.05), (2.63, 47.69), (3.57, 47.8), (4.07, 48.30), (4.36, 48.96), REIMS, (3.32, 49.38), (2.36, 48.94), PARIS])],
    ['land', route_d([PARIS, COMP, (3.31, 49.99), (2.78, 50.29), (1.62, 50.22), ROUEN])],
  ],
  stops=[
    ('ドンレミ', *DOM, '1412年頃', '生まれた村。13歳ごろから、フランスを救えと告げる「声」を聞いたと語った。'),
    ('ヴォークルール', 5.67, 48.60, '1429年2月', '守備隊長ボードリクールを説得し、男装して護衛とともに出発する。'),
    ('シノン', *CHINON, '1429年3月', '敵の勢力圏を11日かけて抜け、王太子シャルルに会う。'),
    ('ポワティエ', 0.34, 46.58, '1429年3〜4月', '神学者たちの審問を受け、軍に加わることを認められる。'),
    ('ブロワ', 1.33, 47.59, '1429年4月', '救援軍と合流し、オルレアンへ向かう。'),
    ('オルレアン', *ORL, '1429年5月8日', '半年以上包囲されていた町を、わずか9日で解放する。'),
    ('パテー', 1.70, 48.05, '1429年6月18日', 'ロワール方面の戦いで、イングランド軍に大勝する。'),
    ('トロワ', 4.07, 48.30, '1429年7月', 'イングランド・ブルゴーニュ側の町が、戦わずに門を開く。'),
    ('ランス', *REIMS, '1429年7月17日', '大聖堂でシャルル7世の戴冠式に立ち会う。'),
    ('パリ', *PARIS, '1429年9月8日', 'パリ攻撃に失敗し、太ももに矢を受けて負傷する。'),
    ('コンピエーニュ', *COMP, '1430年5月23日', '包囲された町を助けに行き、ブルゴーニュ派に捕らえられる。'),
    ('ボールヴォワール', 3.31, 49.99, '1430年夏〜秋', '幽閉される。脱走を図って塔から飛び降りたが、失敗する。'),
    ('ルーアン', *ROUEN, '1431年5月30日', 'イングランドに引き渡され、宗教裁判で異端とされて火刑に処される。19歳だった。1456年の復権裁判で無罪とされ、1920年に聖人となる。'),
  ])
for e in E:
    if e['id'] == 'hundred':
        e['route'] = JOAN

def lab(items): return [[t, *map(lambda v: round(v, 1), P(x, y)), *rest] for t, x, y, *rest in items]
out = dict(W=W, H=H, eras=[])
for e in E:
    regs = []
    for r in e['regions']:
        d = geom_d(r['g'])
        if not d: print('EMPTY', e['id'], r['n'], file=sys.stderr)
        regs.append(dict(n=r['n'], k=r['k'], c=r.get('c', 0), d=d))
    o = dict(id=e['id'], name=e['name'], yomi=e['yomi'], span=e['span'], at=e['at'], text=e['text'], note=e.get('note', ''),
             regs=regs, caps=lab(e['caps']), labels=lab(e['labels']), others=lab(e['others']))
    if 'leg' in e: o['leg'] = e['leg']
    if 'route' in e:
        r = e['route']
        o['route'] = dict(minW=250, who=r['who'], title=r['title'], note=r['note'], segs=r['segs'], stops=[[n, *map(lambda v: round(v, 1), P(x, y)), d, t] for n, x, y, d, t in r['stops']])
    out['eras'].append(o)
out['land'] = geom_d(land, 0.02)
out['lakes'] = geom_d(lakes, 0.02)
riv = []
MAJOR = {'Seine', 'Loire', 'Rhône', 'Rhine', 'Rhin', 'Rhein', 'Garonne'}
for f in load('ne_50m_rivers_lake_centerlines.geojson'):
    p = f['properties']; g = f['geometry']
    if not g or (p.get('scalerank') or 9) > 6: continue
    g = shape(g).intersection(BBOX)
    if g.is_empty: continue
    lines = [g] if isinstance(g, LineString) else [l for l in getattr(g, 'geoms', []) if isinstance(l, LineString)]
    d = ''.join('M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in (P(*c[:2]) for c in l.simplify(0.01).coords)) for l in lines)
    riv.append([1 if p['name'] in MAJOR else 0, d])
out['rivers'] = riv
out['modern'] = geom_d(FRANCE)
out['rlabels'] = lab([('ロワール川', 0.75, 47.2), ('ローヌ川', 4.95, 44.35), ('ライン川', 7.75, 50.45)])
grat = []
for lon in range(-10, 26, 5):
    a, b = P(lon, LAT0), P(lon, LAT1); grat.append(f'M{a[0]:.1f},{a[1]:.1f}L{b[0]:.1f},{b[1]:.1f}')
for lat in range(40, 57, 5):
    a, b = P(LON0, lat), P(LON1, lat); grat.append(f'M{a[0]:.1f},{a[1]:.1f}L{b[0]:.1f},{b[1]:.1f}')
out['grat'] = ''.join(grat)
out['capLabel'] = '首都・王の居所'
out['legend'] = dict(main='フランスの領域', rival='並び立った勢力', vassal='間接支配・従属', lost='失った地域', gain='新たに得た地域')
out['pal'] = ['#b5362a', '#5f8a5a', '#a67c2e', '#7a5c8f', '#4f8a85', '#9a5a3c', '#6b6b5f']
out['pald'] = ['#d9614a', '#7fae78', '#c99a45', '#a183b8', '#6fb0aa', '#c07a58', '#8f8f80']
s = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
open(os.path.join(HERE, 'data.json'), 'w', encoding='utf-8').write(s)
print('H', H, 'bytes', len(s), 'eras', len(E))
