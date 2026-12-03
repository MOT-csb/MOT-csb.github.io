#!/usr/bin/env python3
"""Come sono bravo? のサイト構成をそろえるスクリプト。

ページを追加・修正したら、リポジトリのルートで次を実行する：
    python3 tools/normalize_site.py

やること（何度実行しても同じ結果になる）：
  1. 全ページの <title> を「ページ名｜Come sono bravo?」にそろえる
  2. 新デザイン（/assets/research.css）のページの上部メニューを共通メニューにそろえる
  3. KOF研究ページ（research/kofXX/）にパンくずがなければ付ける
  4. 全ページ一覧（/sitemap.html）を作り直す
  5. トップの検索窓で使う検索用データ（/search-index.json）を作り直す
  6. トップの「最近の更新」（<!-- recent:start --> 〜 <!-- recent:end -->）を git の記録から作り直す
"""
import html
import os
import re
from collections import defaultdict

SITE = "Come sono bravo?"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

GLOBAL_NAV = (
    '<nav class="nav" aria-label="主要ナビゲーション">'
    '<a href="/">トップ</a>'
    '<a href="/kof-top.html">KOF</a>'
    '<a href="/#works">作品一覧</a>'
    '<a href="/msx/">MSX</a>'
    '<a href="/puyo/">ぷよぷよ</a>'
    '<a href="/sitemap.html">全ページ一覧</a>'
    "</nav>"
)

# アクセス解析（全ページの </head> の直前に入れる）。空なら何も入れない（入っていれば外す）
# GoatCounter はサイトコード（https://○○.goatcounter.com の○○）、Cloudflare はトークンを書く
# google_site_verification は Search Console の「HTMLタグ」の content="…" の値（トップページだけに入れる）
ANALYTICS = {
    "goatcounter": "",
    "google_site_verification": "",
    "cloudflare": "",
}
ANALYTICS_BEGIN = "<!-- analytics -->"
ANALYTICS_END = "<!-- /analytics -->"

# research/kofXX/ のパンくず
RESEARCH = {
    "kof94": ("KOF'94", "/kof94-top.html"),
    "kof95": ("KOF'95", "/kof95-top.html"),
    "kof96": ("KOF'96", "/kof96-top.html"),
    "kof97": ("KOF'97", "/kof97-top.html"),
    "kof98": ("KOF'98", "/kof98-top.html"),
    "kof98um": ("KOF'98UM", "/kof98um-top.html"),
    "kof99": ("KOF'99", "/kof99-top.html"),
    "kof2000": ("KOF2000", "/kof00-top.html"),
    "kof2001": ("KOF2001", "/kof01-top.html"),
    "kof2002": ("KOF2002", "/kof02-top.html"),
    "kof2002um": ("KOF2002UM", "/kof02um-top.html"),
    "kofnw": ("KOF NEOWAVE", "/kofnw-top.htm"),
}


def read(p):
    with open(p, encoding="utf-8", newline="") as f:
        return f.read()


def write(p, t):
    with open(p, "w", encoding="utf-8", newline="") as f:
        f.write(t)


def all_pages():
    for root, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if not d.startswith(".") and d != "tools"]
        for f in files:
            # Google Search Console の所有権確認ファイルはページとして扱わない
            if re.fullmatch(r"google[0-9a-f]+\.html", f):
                continue
            if f.endswith((".htm", ".html")):
                yield os.path.relpath(os.path.join(root, f), ROOT).replace(os.sep, "/")


# 全ページ一覧と検索に出さないページ（URLは残す）。理由も書いておく
HIDDEN = {
    "seorii-top.html",  # クラッシュ攻略トップ（crush-top.html）の初期版
    "timechart-gakusann.html",  # timechart.html の旧版（85%一致）
    "スタッフロール.html",  # 94staff.html の旧版（91%一致）
    "ローリングへの反撃技表.html",  # cvss2-rorin-hanngeki.html の旧版（97%一致）
    "02umtop-1.html",  # 本文が空
    "frame-ann.html",  # 本文が空
    "02umtop-2.html",  # KOF2002UMトップのキャラ一覧の旧版
    "02umtop-3.html",  # KOF2002UMトップのキャラ一覧の旧版
    "02umtop-4.html",  # KOF2002UMトップのキャラ一覧の旧版
    "02umtop-5.html",  # KOF2002UMトップのキャラ一覧の旧版
    "02umtop-6.html",  # KOF2002UMトップのキャラ一覧の旧版
    "02umtop-7.html",  # KOF2002UMトップのキャラ一覧の旧版
    "02K'-maxima-koutyokusa.html",  # K’のページの複製。マキシマの正式版は 02maxima-kakuwaza-koutyokusa.html
    "research/kof2002/questions-and-research-plans-2024.html",
    "research/kof95/primary-source-inventory-20261121.html",  # 資料回収の作業台帳（読者向けの記事ではない）
    "research/kof95/source-inventory-status-20261121.html",  # 資料回収の作業台帳（読者向けの記事ではない）
    "research/kof99/source-audit-2026-11-21.html",  # 資料回収の作業台帳（読者向けの記事ではない）
    "social/idolmaster-cinderella-girls/source-audit-2026-11-21.html",  # 資料回収の作業台帳（読者向けの記事ではない）  # 2024年の疑問11項目は kof-kininaru.html に統合。旧URLは転送専用
}


def is_redirect(t):
    return bool(re.search(r'http-equiv=["\']refresh', t, re.I))


# ---------- 0. アクセス解析 ----------
def analytics_tag(path=""):
    parts = []
    if path == "index.html" and ANALYTICS.get("google_site_verification"):
        parts.append('<meta name="google-site-verification" content="%s">' % html.escape(ANALYTICS["google_site_verification"], quote=True))
    if ANALYTICS.get("goatcounter"):
        parts.append(
            '<script data-goatcounter="https://%s.goatcounter.com/count" async '
            'src="//gc.zgo.at/count.js"></script>' % ANALYTICS["goatcounter"]
        )
    if ANALYTICS.get("cloudflare"):
        parts.append(
            "<script defer src=\"https://static.cloudflareinsights.com/beacon.min.js\" "
            "data-cf-beacon='{\"token\": \"%s\"}'></script>" % ANALYTICS["cloudflare"]
        )
    return ANALYTICS_BEGIN + "".join(parts) + ANALYTICS_END if parts else ""


def fix_analytics(path, t):
    t = re.sub(re.escape(ANALYTICS_BEGIN) + r".*?" + re.escape(ANALYTICS_END), "", t, flags=re.S)
    tag = analytics_tag(path)
    if not tag or is_redirect(t):
        return t
    return re.sub(r"</head>", lambda m: tag + m.group(0), t, count=1, flags=re.I)


# ---------- 1. タイトル ----------
def fix_title(path, t):
    def repl(m):
        title = m.group(2).strip()
        if path == "index.html":
            return m.group(1) + SITE + m.group(3)
        pre = re.match(r"^Come sono bravo\?\s*[－\-‐]\s*(.*)$", title)
        if pre:
            title = re.sub(r"^[－\s　]+|(?<=[^｜])[－\s　]+(?=｜|$)", "", pre.group(1).strip())
        parts = [s.strip() for s in title.split("｜")]
        parts = [s for s in parts if s and not s.startswith("MOT") and s != SITE]
        body = "｜".join(parts)
        return m.group(1) + (body + "｜" + SITE if body else SITE) + m.group(3)

    return re.sub(r"(<title>)(.*?)(</title>)", repl, t, count=1, flags=re.S | re.I)


# ---------- 2. 共通メニュー ----------
def fix_nav(path, t):
    if "/assets/research.css" not in t:
        return t
    t = t.replace('class="brand">MOT <span>GAME NOTES</span>', 'class="brand">' + SITE)
    return re.sub(
        r'(<header class="header">.*?)<nav class="nav"[^>]*>.*?</nav>(.*?</header>)',
        lambda m: m.group(1) + GLOBAL_NAV + m.group(2),
        t,
        count=1,
        flags=re.S,
    )


# ---------- 3. KOF研究ページのパンくず ----------
def fix_research_crumbs(path, t):
    m = re.match(r"research/(kof\d+)/(.+)$", path)
    if not m or m.group(1) not in RESEARCH or "breadcrumbs" in t:
        return t
    name, top = RESEARCH[m.group(1)]
    sep = '<span aria-hidden="true"> / </span>'
    last = "<b>研究アーカイブ</b>" if m.group(2) == "index.html" else '<a href="./index.html">研究アーカイブ</a>'
    crumbs = (
        '<div class="crumbbar"><div class="wrap breadcrumbs">'
        f'<a href="/">トップ</a>{sep}<a href="/kof-top.html">KOF</a>{sep}'
        f'<a href="{top}">{name}</a>{sep}{last}</div></div>'
    )
    return re.sub(r"(</header>)", r"\1" + crumbs, t, count=1)


# ---------- 4. 全ページ一覧 ----------
GROUP_ORDER = [
    "KOFシリーズ", "KOF'94", "KOF'94 研究アーカイブ", "KOF'94・'95", "KOF'95", "KOF'95 研究アーカイブ", "KOF'96", "KOF'96 研究アーカイブ",
    "KOF'97", "KOF'97 研究アーカイブ", "KOF'98", "KOF'98 研究アーカイブ", "KOF'98UM", "KOF'98UM 研究アーカイブ",
    "KOF'99", "KOF'99 研究アーカイブ", "KOF2000", "KOF2000 研究アーカイブ", "KOF2001", "KOF2001 研究アーカイブ",
    "KOF2002", "KOF2002 研究アーカイブ", "KOF2002UM", "KOF2002UM 研究アーカイブ", "KOF2003",
    "KOF NEOWAVE", "KOF NEOWAVE 研究アーカイブ", "KOF XI",
    "餓狼伝説", "サムライスピリッツ", "その他の格闘ゲーム",
    "アイドルマスター シンデレラガールズ",
    "MSX", "信長の野望・武将風雲録（MSX2版）", "ファミコン", "ぷよぷよ・デスタワー", "ぷよぷよ・初代の攻略メモ", "サイト共通・その他",
]


def page_label(t, path):
    m = re.search(r"<title>(.*?)</title>", t, re.S | re.I)
    s = html.unescape(m.group(1).strip()) if m else ""
    s = re.sub(r"｜?" + re.escape(SITE) + r"$", "", s).strip("｜ ")
    if not s:
        h = re.search(r"<h1[^>]*>(.*?)</h1>", t, re.S | re.I)
        s = re.sub(r"<[^>]+>", "", h.group(1)).strip() if h else ""
    lines = [x.strip() for x in re.split(r"[\r\n]+", s) if x.strip()]
    s = lines[0][:40] if lines else ""
    return s or path


FILE_RULES = [
    (r"^kof94-top", "KOF'94"), (r"^kof95-top", "KOF'95"), (r"^kof96-top", "KOF'96"),
    (r"^kof97-top", "KOF'97"), (r"^kof98um-top", "KOF'98UM"), (r"^kof98-top", "KOF'98"),
    (r"^kof99-top", "KOF'99"), (r"^kof00-top", "KOF2000"), (r"^kof01-top", "KOF2001"),
    (r"^kof02um-top", "KOF2002UM"), (r"^kof02-top", "KOF2002"), (r"^kof03-top", "KOF2003"),
    (r"^kofnw-top", "KOF NEOWAVE"), (r"^kofxi-top", "KOF XI"),
    (r"^02", "KOF2002"), (r"^94", "KOF'94"), (r"^96", "KOF'96"), (r"^98", "KOF'98"), (r"^99", "KOF'99"),
    (r"^(ff3|ffsp|rb1|mow)", "餓狼伝説"), (r"^(zansamu|samuzero)", "サムライスピリッツ"),
    (r"^(cvss|nbc|crush|seorii|tyouseikannkei|ローリング)", "その他の格闘ゲーム"),
]
MERGE = {
    "餓狼伝説SP": "餓狼伝説", "餓狼伝説3": "餓狼伝説", "リアルバウト餓狼伝説": "餓狼伝説", "餓狼MOW": "餓狼伝説",
    "CvsS2": "その他の格闘ゲーム", "NBC": "その他の格闘ゲーム", "CAPCOM VS. SNK 2": "その他の格闘ゲーム",
    "ネオジオバトルコロシアム": "その他の格闘ゲーム", "クラッシュ攻略": "その他の格闘ゲーム", "調整関係": "その他の格闘ゲーム",
}


def page_group(t, path):
    g = _page_group(t, path)
    g = MERGE.get(g, g)
    if "/" not in path and g in ("KOFシリーズ", "サイト共通・その他"):
        for pat, name in FILE_RULES:
            if re.match(pat, path):
                return name
    if g == "サイト共通・その他" and (path.startswith("kof") or re.match(r"KOF|ＫＯＦ", page_label(t, path))):
        return "KOFシリーズ"
    return g


def _page_group(t, path):
    if path.startswith("research/"):
        k = path.split("/")[1]
        return (RESEARCH[k][0] + " 研究アーカイブ") if k in RESEARCH else "KOFシリーズ"
    if path.startswith("social/idolmaster-cinderella-girls/"):
        return "アイドルマスター シンデレラガールズ"
    if path.startswith("social/granblue-fantasy/"):
        return "グランブルーファンタジー"
    if path.startswith("msx/nobunaga-fuunroku/"):
        return "信長の野望・武将風雲録（MSX2版）"
    if path.startswith("msx/"):
        return "MSX"
    if path.startswith("famicom/"):
        return "ファミコン"
    if path.startswith("puyo/strategy/"):
        return "ぷよぷよ・初代の攻略メモ"
    if path.startswith("puyo/"):
        return "ぷよぷよ・デスタワー"
    m = re.search(r'<p class="crumb">(.*?)</p>', t, re.S)
    if m:
        items = [html.unescape(x).strip() for x in re.findall(r"<a[^>]*>([^<]*)</a>", m.group(1))][1:]
        if len(items) >= 2 and items[0] == "KOF":
            g = items[1].replace("’", "'")
            return {"KOF NW": "KOF NEOWAVE", "KOFNEOWAVE": "KOF NEOWAVE", "KOFXI": "KOF XI"}.get(g, g)
        if items:
            g = items[0]
            if g == "KOF":
                return "KOFシリーズ"
            if g in ("CAPCOM VS. SNK 2", "ネオジオバトルコロシアム", "クラッシュ攻略", "調整関係"):
                return "その他の格闘ゲーム"
            return g
    return "サイト共通・その他"


def build_sitemap(pages):
    groups = defaultdict(list)
    for p, t in pages.items():
        if p in ("index.html", "sitemap.html") or p in HIDDEN or is_redirect(t):
            continue
        groups[page_group(t, p)].append((page_label(t, p), p))
    order = {g: i for i, g in enumerate(GROUP_ORDER)}
    keys = sorted(groups, key=lambda g: (order.get(g, len(order)), g))
    total = sum(len(v) for v in groups.values())
    toc = "".join(f'<li><a href="#g{i}">{html.escape(g)}</a>（{len(groups[g])}）</li>' for i, g in enumerate(keys))
    body = []
    for i, g in enumerate(keys):
        items = "".join(
            f'<li><a href="/{html.escape(p, quote=True)}">{html.escape(label)}</a></li>'
            for label, p in sorted(groups[g], key=lambda x: x[1])
        )
        body.append(f'<section class="section" id="g{i}"><h2>{html.escape(g)}（{len(groups[g])}）</h2><ul class="contents">{items}</ul></section>')
    return (
        '<!doctype html>\n<html lang="ja"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        f"<title>全ページ一覧｜{SITE}</title>"
        '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700;800&display=swap">'
        '<link rel="stylesheet" href="/assets/research.css"></head><body>'
        f'<header class="header"><div class="wrap topline"><a href="/" class="brand">{SITE}</a>{GLOBAL_NAV}</div></header>'
        '<div class="hero"><div class="wrap"><div class="breadcrumbs"><a href="/">トップ</a>'
        '<span aria-hidden="true"> / </span><b>全ページ一覧</b></div>'
        f'<h1>全ページ一覧</h1><p>サイト内の全{total}ページを作品別に並べています。このページは tools/normalize_site.py で自動生成しています。</p></div></div>'
        f'<main class="main"><div class="wrap"><section class="section"><h2>目次</h2><ul class="contents">{toc}</ul></section>'
        + "".join(body)
        + f'</div></main><footer class="footer"><div class="wrap">{SITE} ｜ 作成：MOT</div></footer></body></html>\n'
    )


# ---------- 4b. 検索エンジン用のページ一覧（sitemap.xml・robots.txt） ----------
SITE_URL = "https://mot-csb.github.io"


def build_sitemap_xml(pages):
    from urllib.parse import quote
    urls = []
    for p, t in sorted(pages.items()):
        if p in HIDDEN or is_redirect(t) or re.search(r'name=["\']robots["\'][^>]*noindex', t, re.I):
            continue
        u = "/" if p == "index.html" else "/" + quote(p.replace("/index.html", "/") if p.endswith("/index.html") else p)
        urls.append(f"<url><loc>{html.escape(SITE_URL + u)}</loc></url>")
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + "\n".join(urls) + "\n</urlset>\n")


ROBOTS = "User-agent: *\nAllow: /\n\nSitemap: %s/sitemap.xml\n" % SITE_URL


# ---------- 5. 検索用データ ----------
def build_search_index(pages):
    import json
    import unicodedata
    out = []
    for p, t in sorted(pages.items()):
        if p in ("index.html", "sitemap.html") or p in HIDDEN or is_redirect(t):
            continue
        b = re.sub(r"<(script|style|head|header|footer|nav)\b[^>]*>.*?</\1>", " ", t, flags=re.S | re.I)
        b = re.sub(r'<p class="crumb">.*?</p>', " ", b, flags=re.S)
        b = html.unescape(re.sub(r"<[^>]+>", " ", b))
        b = unicodedata.normalize("NFKC", b)
        b = re.sub(r"[’‘`´]", "'", b)
        b = re.sub(r"\s+", " ", b).strip()
        label = unicodedata.normalize("NFKC", page_label(t, p)).replace("’", "'")
        out.append({"u": "/" + p, "t": label, "g": page_group(t, p), "x": b})
    return json.dumps(out, ensure_ascii=False, separators=(",", ":"))


# ---------- 6. トップの「最近の更新」 ----------
RECENT_SHOW = 8      # 最初から見せる件数
RECENT_MORE = 30     # 「もっと見る」に入れる件数
RECENT_BULK = 6      # 新規ページのないコミットで、これより多くのページを触ったものは「一括の手直し」として数えない


def _is_hub(p):
    """作品トップ・研究アーカイブの目次・気になることなど、リンクを足すだけで触ることが多いページ。"""
    return (p.endswith("/index.html") and p.count("/") <= 2) or re.match(r"^kof[^/]*-top\.html?$", p) \
        or p in ("kof-top.html", "kof-kininaru.html", "sonota.html", "main.html", "link.html")


def _git_changes():
    """新しい順に (日付, {ページ: 'A' or 'M'}) を返す。git が使えなければ None。"""
    import subprocess
    env = dict(os.environ, TZ="Asia/Tokyo")
    try:
        out = subprocess.run(
            ["git", "-C", ROOT, "log", "-n", "400", "--date=format-local:%Y-%m-%d", "--format=@@%ad",
             "--name-status", "--no-renames"], capture_output=True, text=True, env=env, check=True).stdout
        st = subprocess.run(["git", "-C", ROOT, "status", "--porcelain", "--untracked-files=all"],
                            capture_output=True, text=True, check=True).stdout
    except Exception:
        return None
    import datetime
    commits = []
    today = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=9)).strftime("%Y-%m-%d")
    wt = {}
    for line in st.splitlines():
        code, f = line[:2], line[3:].strip().strip('"')
        if "D" in code:
            continue
        wt[f] = "A" if ("?" in code or "A" in code) else "M"
    if wt:
        commits.append((today, wt))
    cur = None
    for line in out.splitlines():
        if line.startswith("@@"):
            cur = (line[2:], {})
            commits.append(cur)
        elif line.strip() and cur is not None:
            parts = line.split("\t")
            if len(parts) >= 2 and parts[0][:1] in "AM":
                cur[1][parts[-1]] = parts[0][:1]
    return commits


def _commit_pages(files, pages):
    """1回分の変更から、更新として載せるページを選ぶ。"""
    picked = {}
    for f, s in files.items():
        if f.endswith((".html", ".htm")):
            p = f
        else:  # アプリの js・css などは同じフォルダの index.html の更新として数える
            p = os.path.join(os.path.dirname(f), "index.html")
            s = "M"
        if p in pages:
            picked[p] = "A" if s == "A" or picked.get(p) == "A" else "M"
    picked = {p: s for p, s in picked.items()
              if p not in ("index.html", "sitemap.html") and p not in HIDDEN and not is_redirect(pages[p])
              and not re.search(r'name=["\']robots["\'][^>]*noindex', pages[p], re.I)}
    new = {p: s for p, s in picked.items() if s == "A"}
    if new:
        return new
    body = {p: s for p, s in picked.items() if not _is_hub(p)} or picked
    return body if len(body) <= RECENT_BULK else {}


def _short_group(g):
    if g.startswith("ぷよぷよ"):
        return "初代ぷよぷよ"
    return g.replace(" 研究アーカイブ", "").replace("（MSX2版）", "")


def build_recent(pages):
    commits = _git_changes()
    if commits is None:
        return None
    seen, items = set(), []
    for date, files in commits:
        for p, s in sorted(_commit_pages(files, pages).items()):
            if p in seen:
                continue
            seen.add(p)
            items.append((date, p, s))
        if len(items) >= RECENT_SHOW + RECENT_MORE:
            break
    items = items[:RECENT_SHOW + RECENT_MORE]

    def li(date, p, s):
        t = pages[p]
        url = "/" + (p[:-len("index.html")] if p.endswith("index.html") else p)
        new = '<span class="new">新規</span>' if s == "A" else ""
        y, m, d = date.split("-")
        return (f'<li><time datetime="{date}">{int(m)}/{int(d)}</time><span>{new}'
                f'<a href="{html.escape(url, quote=True)}">{html.escape(page_label(t, p).split("｜")[0])}</a>'
                f'<span class="g">{html.escape(_short_group(page_group(t, p)))}</span></span></li>')
    head = "".join(li(*x) for x in items[:RECENT_SHOW])
    rest = "".join(li(*x) for x in items[RECENT_SHOW:])
    out = f'<ul class="news">{head}</ul>'
    if rest:
        out += f'<details class="more-list"><summary>もっと見る</summary><ul class="news">{rest}</ul></details>'
    return out


def fix_recent(t, pages):
    m = re.search(r"(<!-- recent:start -->)(.*?)(<!-- recent:end -->)", t, re.S)
    if not m:
        return t
    body = build_recent(pages)
    if body is None:
        return t
    return t[:m.start()] + m.group(1) + "\n" + body + "\n" + m.group(3) + t[m.end():]


def main():
    pages, changed = {}, 0
    for p in all_pages():
        full = os.path.join(ROOT, p)
        t = read(full)
        n = t if p == "sitemap.html" else fix_analytics(p, fix_research_crumbs(p, fix_nav(p, fix_title(p, t))))
        if n != t:
            write(full, n)
            changed += 1
        pages[p] = n
    sm = fix_analytics("sitemap.html", build_sitemap(pages))
    full = os.path.join(ROOT, "sitemap.html")
    if read(full) != sm:
        write(full, sm)
        changed += 1
    for name, body in (("sitemap.xml", build_sitemap_xml(pages)), ("robots.txt", ROBOTS)):
        full = os.path.join(ROOT, name)
        if not os.path.exists(full) or read(full) != body:
            write(full, body)
            changed += 1
    full = os.path.join(ROOT, "index.html")
    t = read(full)
    n = fix_recent(t, pages)
    if n != t:
        write(full, n)
        changed += 1
    idx = build_search_index(pages)
    full = os.path.join(ROOT, "search-index.json")
    if not os.path.exists(full) or read(full) != idx:
        write(full, idx)
        changed += 1
    print(f"{changed} files updated")


if __name__ == "__main__":
    main()
