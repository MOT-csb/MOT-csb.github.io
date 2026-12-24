#!/usr/bin/env python3
"""技データの表（research/kof2002/frame/*.html）の、ありえない値や書き間違いを探す。

使い方: python3 tools/check_move_data.py
見つかった行を「キャラ／技／理由」で表示する。結果は候補なので、直す前に必ず元の値を確かめる。
確かめて正しいと分かった行は OK に理由のコメントつきで足す。
"""
import glob
import html
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COLS = 14  # 技・発生・ガード時・ヒット時・ダメージ・カウンター・ガークラ値・ゲージ・キャンセル・ガード段・ヒット数・補正・得点・備考
CORRECTIONS = {"", "—", "単発", "半数"}
# 確かめて正しいと分かった行: (ファイル名, 技名)
OK = {
    # カウンターの値の大小が普通と違うが、元の値と照合して合っている行
    ('angel', 'フルムーン イブニング'),
    ('benimaru', '近距離立ちC'),
    ('chang', 'ジャンプC＋D'),
    ('chang', '破顔撃（C投げ）'),
    ('chang', '鎖締め（D投げ）'),
    ('chang', '→（連打・2）'),
    ('choi', '下血突き（D投げ）'),
    ('clark', '投げっぱなしジャーマン（C投げ）'),
    ('clark', 'フィッシャーマンバスター（D投げ）'),
    ('clark', 'ランニングスリー'),
    ('clark', 'MAX版ウルトラアルゼンチンバックブリーカー（放り投げ）'),
    ('clark', 'ランニング・パイレーツ（往復）'),
    ('clark', '→（フィニッシュ）'),
    ('goro', '遠距離立ちD'),
    ('goro', '十字締め（C投げ）'),
    ('iori', '→（爆発）'),
    ('kensou', '龍連牙 天龍'),
    ('kensou', '龍顎砕 弱'),
    ('kensou', '龍顎砕 強'),
    ('kim', '首極め落とし（C投げ）'),
    ('kim', '殺脚投げ（D投げ）'),
    ('kula', 'ダイアモンドエッジ'),
    ('kusanagi', '釟鉄（C投げ）'),
    ('kusanagi', '一刹背負い投げ（D投げ）'),
    ('kyo', '釟鉄（C投げ）'),
    ('kyo', '一刹背負い投げ（D投げ）'),
    ('kyo', '→（なぎ払い）'),
    ('leona', 'レオナクラッシュ（C投げ）'),
    ('leona', 'オーデルバックラー（D投げ）'),
    ('maxima', 'MAX版マキシマリベンジャー（投げ）'),
    ('seth', '→（フィニッシュ）'),
    ('terry', 'MAX版パワーゲイザー（連打）'),
    ('yuri', '鬼はりて（C投げ）'),
    ('yuri', 'さいれんと投げ（D投げ）'),
    # 1ヒットの技なので、補正の欄は結果に影響しない
    ('chang', '覇気脚 弱'),
    ('chang', '→（地震）'),
    # 条件で変わる値を文章で書いている行
    ('billy', '火龍追撃棍'),
    ('billy', '水龍追撃棍'),
    ('leona', 'イヤリング爆弾・2（爆破）'),
    ('rugal', 'カイザーフェニックス'),
}


def cells(tr):
    out = []
    for c in re.findall(r"<t[dh].*?</t[dh]>", tr, re.S):
        span = re.match(r'<t[dh][^>]*colspan="?(\d+)', c)
        text = re.sub(r"\s+", " ", html.unescape(re.sub("<[^>]+>", " ", c))).strip()
        out += [text] * (int(span[1]) if span else 1)
    return out


def check(name, row):
    if len(row) != COLS:
        return
    move, damage, counter, crush, gauge, hits, corr, score = (row[i] for i in (0, 4, 5, 6, 7, 10, 11, 12))
    for label, v in (("ダメージ", damage), ("カウンター", counter), ("ガークラ値", crush)):
        if not re.fullmatch(r"[\d＋×・,（）()]*|—", v):
            yield f"{label}が数字でない: {v}"
    if damage.isdigit() and counter.isdigit() and int(counter) < int(damage):
        yield f"カウンター{counter}がダメージ{damage}より小さい"
    if damage.isdigit() and counter.isdigit() and int(damage) >= 8 and int(counter) > int(damage) * 1.7:
        yield f"カウンター{counter}がダメージ{damage}より大きすぎる"
    if corr not in CORRECTIONS:
        yield f"補正の書き方: {corr}"
    if hits == "1" and corr in ("単発", "半数"):
        yield f"1ヒットなのに補正が{corr}"
    if not re.fullmatch(r"[\d×＋+n]*|—|－", score):
        yield f"得点の書き方: {score}"
    if not re.fullmatch(r"[\d/／×＋]*(/[-－])?|—|－", gauge):
        yield f"ゲージの書き方: {gauge}"


def main():
    n = rows = 0
    for path in sorted(glob.glob(os.path.join(ROOT, "research/kof2002/frame/*.html"))):
        name = os.path.basename(path)[:-5]
        for tr in re.findall(r"<tr.*?</tr>", open(path, encoding="utf-8").read(), re.S):
            row = cells(tr)
            if len(row) != COLS or row[0] == "技":
                continue
            rows += 1
            for why in check(name, row):
                if (name, row[0]) in OK:
                    continue
                n += 1
                print(f"{name}\t{row[0]}\t{why}")
    print(f"{rows}行を調べて、候補は{n}件")
    return 1 if n else 0


if __name__ == "__main__":
    sys.exit(main())
