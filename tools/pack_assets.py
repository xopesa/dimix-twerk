"""Собирает игровые ассеты из исходных артов в папке DMX (нужны Pillow и numpy):
    python tools/pack_assets.py
Кадры на исходниках стоят неровно и с подписями, поэтому режем по координатам
(в пикселях превью 1500x844) и ставим в ровную сетку: ось тела по центру ячейки, пол на y = GROUND.
"""
import shutil
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'DMX', ROOT / 'public' / 'assets'
K = 2688 / 1500
CELL_H, GROUND = 256, 240


def crop(im, x0, y0, x1, y1):
    return im.crop(tuple(round(v * K) for v in (x0, y0, x1, y1)))


def place(sheet, part, col, row, cw, dx, dy, scale=1.0):
    """dx, dy: смещение левого верхнего угла кадра от точки «ось тела / пол» в пикселях превью"""
    if scale != 1:
        part = part.resize((round(part.width * scale), round(part.height * scale)), Image.LANCZOS)
    cell = Image.new('RGBA', (cw, CELL_H))
    cell.alpha_composite(part, (round(cw / 2 + dx * K * scale), round(GROUND + dy * K * scale)))
    sheet.alpha_composite(cell, (col * cw, row * CELL_H))


# ряд: верх, низ, линия пола, [(лево, право, ось тела), ...]
ROWS = [
    (22, 141, 135, [(340, 446, 390), (480, 566, 517), (596, 684, 640), (720, 826, 768)]),  # idle
    (150, 263, 255, [(340, 448, 395), (464, 598, 533), (618, 744, 680), (752, 888, 832), (902, 1040, 978)]),  # run
    (268, 388, 381, [(332, 444, 390), (455, 620, 520), (634, 750, 687), (764, 902, 845)]),  # attack_light
    (389, 520, 514, [(340, 432, 387), (468, 566, 527), (618, 760, 665), (790, 884, 832)]),  # attack_heavy
    (645, 749, 746, [(340, 442, 388), (468, 576, 520), (606, 686, 645)]),  # hurt
    (752, 829, 823, [(402, 522, 463), (550, 690, 620), (691, 870, 800), (882, 1056, 965)]),  # dead
]


def dimix():
    im = Image.open(SRC / '1.Димикс спрайт.png').convert('RGBA')
    cw = 400
    sheet = Image.new('RGBA', (cw * 5, CELL_H * len(ROWS)))
    for r, (y0, y1, floor, frames) in enumerate(ROWS):
        for c, (x0, x1, ax) in enumerate(frames):
            place(sheet, crop(im, x0, y0, x1, y1), c, r, cw, x0 - ax, y0 - floor)
    sheet.save(OUT / 'sprites/dimix-sheet.png', optimize=True)

    tw = Image.open(SRC / '3.Димикс тверк спрайт.png').convert('RGBA')
    cw, s, y0, y1, floor = 560, 0.39, 286, 582, 562
    sheet = Image.new('RGBA', (cw * 3, CELL_H * 2))
    body = (50, 222, 140)
    for i, (x0, x1, ax) in enumerate([body, (276, 548, 372), (576, 974, 665), (975, 1238, 895), (1283, 1448, 1365)]):
        if i == 3:  # на исходнике тут только волна: добавляем самого Димикса
            place(sheet, crop(tw, body[0], y0, body[1], y1), 0, 1, cw, body[0] - body[2], y0 - floor, s)
        place(sheet, crop(tw, x0, y0, x1, y1), i % 3, i // 3, cw, x0 - ax, y0 - floor, s)
    sheet.save(OUT / 'sprites/dimix-twerk.png', optimize=True)

    em = Image.open(SRC / '2.Dimix эмосции.jpeg').convert('RGB')
    sheet = Image.new('RGB', (256 * 6, 512))
    for r, top in enumerate((161, 406)):
        for c, cx in enumerate((178, 407, 636, 864, 1093, 1322)):
            sheet.paste(crop(em, cx - 89, top, cx + 89, top + 178).resize((256, 256), Image.LANCZOS), (c * 256, r * 256))
    sheet.quantize(256).save(OUT / 'sprites/dimix-emotions.png', optimize=True)

    Image.open(SRC / 'Main menu.jpeg').convert('RGB').resize((1920, 1080), Image.LANCZOS).save(OUT / 'images/main-menu.jpeg', quality=88, optimize=True, progressive=True)
    shutil.copyfile(SRC / 'Mani menu.mp3', OUT / 'audio/main-menu.mp3')



# ---------- боссы ----------
# Лист босса: 4 ряда по 5, 5, 5, 4 кадра. Для ряда: линия пола, границы между кадрами, оси тел (превью 1500x844)
BOSSES = {
    'tokha': ('4. Мастер Тоха спрайт', [
        (216, (330, 612, 868, 1190), (200, 470, 745, 1030, 1315)),
        (417, (290, 592, 972, 1232), (193, 470, 735, 1050, 1320)),
        (633, (315, 605, 900, 1196), (183, 460, 748, 1045, 1328)),
        (823, (425, 700, 1040), (312, 585, 870, 1165))]),
    'ulakhann': ('5. Улаханн - спрайт', [
        (207, (305, 615, 880, 1155), (150, 440, 745, 1035, 1320)),
        (414, (297, 630, 1000, 1240), (140, 395, 715, 1095, 1340)),
        (636, (250, 516, 925, 1272), (140, 395, 670, 1095, 1375)),
        (823, (380, 675, 1035), (250, 540, 850, 1180))]),
    'spicer': ('6. Спайасер спрайт', [
        (205, (360, 595, 850, 1115), (250, 487, 720, 1015, 1250)),
        (408, (288, 608, 965, 1242), (175, 395, 710, 1045, 1345)),
        (634, (280, 590, 880, 1230), (163, 435, 738, 1060, 1350)),
        (822, (425, 700, 1005), (320, 565, 850, 1150))]),
    'kazantip': ('7. Казантип спрайт', [
        (205, (375, 620, 865, 1110), (250, 495, 745, 1020, 1240)),
        (411, (290, 603, 965, 1235), (180, 410, 725, 1080, 1340)),
        (626, (285, 512, 908, 1237), (180, 400, 620, 1070, 1342)),
        (820, (410, 690, 990), (305, 555, 845, 1135))]),
    'baurinho': ('8.Бауриньо спрайт', [
        (206, (330, 570, 845, 1130), (208, 455, 745, 1030, 1285)),
        (412, (272, 608, 960, 1242), (172, 400, 710, 1055, 1345)),
        (640, (283, 572, 875, 1268), (172, 428, 738, 1010, 1345)),
        (822, (422, 708, 1025), (315, 580, 875, 1165))]),
    'sashka': ('9. Сашка спрайт', [
        (210, (370, 578, 828, 1097), (253, 485, 735, 990, 1230)),
        (409, (315, 585, 938, 1232), (200, 470, 755, 1085, 1340)),
        (622, (300, 590, 900, 1238), (175, 440, 748, 1070, 1345)),
        (820, (445, 692, 955), (340, 575, 815, 1100))]),
    'aydo': ('10.Айдо спрайт', [
        (205, (353, 585, 835, 1095), (252, 470, 720, 1000, 1235)),
        (409, (290, 613, 965, 1243), (175, 415, 730, 1055, 1345)),
        (636, (306, 590, 900, 1255), (172, 445, 750, 1075, 1340)),
        (823, (415, 695, 1010), (315, 565, 860, 1155))]),
    'paishanbe': ('11. Пайшанбе спрайт', [
        (213, (305, 565, 855, 1135), (165, 440, 725, 1015, 1300)),
        (418, (275, 603, 902, 1255), (165, 395, 715, 1030, 1350)),
        (636, (278, 584, 976, 1262), (152, 430, 735, 1100, 1375)),
        (822, (400, 700, 1022), (298, 540, 870, 1165))]),
}
CLONE = (0, 2, 5, 7, 16)  # из этих кадров Пайшанбе делаются голограммы CTRL+V (кадры 20-24)
BANDS = (0, 222, 426, 645, 844)
LOW_BAND = {'sashka': 630}  # у Сашки кепка в нижнем ряду начинается выше

ENEMY_LINES = (140, 258, 375, 492, 609, 727)
ENEMIES = [  # пол, левый край (правее подписи), границы, оси
    (132, 300, (490, 730, 910, 1150), (375, 580, 805, 1020, 1235)),
    (250, 300, (505, 700, 958, 1150), (380, 593, 790, 1040, 1255)),
    (367, 300, (510, 700, 950, 1140), (390, 595, 800, 1035, 1262)),
    (485, 326, (494, 710, 925, 1160), (378, 600, 800, 1030, 1262)),
    (602, 300, (550, 690, 930, 1130), (372, 603, 805, 1040, 1262)),
    (719, 290, (475, 730, 955, 1165), (378, 590, 800, 1030, 1262)),
    (835, 300, (495, 706, 962, 1156), (382, 605, 805, 1025, 1262)),
]
# спокойные стойки: тот же кадр без вылетающего эффекта (кадр, срез по x). Идут после 35 исходных
CALM = [(4, 1318), (7, 822), (12, 862), (15, 440), (18, 1084), (20, 436), (27, 868), (33, 1094)]

B = 4  # шаг сетки для поиска связных пятен


def unwhite(im):
    """Белый фон -> прозрачность: заливка от краёв, светлые ореолы становятся полупрозрачными"""
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    lo = a.min(2)
    ok = lo > 150
    # источники заливки: края листа и крупные белые просветы внутри контуров (белки глаз и подошвы мельче)
    lab, sizes = blobs(lo > 240)
    big = np.isin(lab, [i for i, n in enumerate(sizes) if i and n * B * B > 1100])
    seen = np.kron(big, np.ones((B, B), bool))[:a.shape[0], :a.shape[1]] & (lo > 240)
    while True:  # волна: быстрые проходы вдоль строк и столбцов
        n = seen.sum()
        for m, o in ((seen, ok), (seen.T, ok.T)):
            for rng in (range(1, m.shape[0]), range(m.shape[0] - 2, -1, -1)):
                for y in rng:
                    m[y] |= m[y - rng.step] & o[y]
        if seen.sum() == n:
            break
    near = seen.copy()
    for _ in range(2):  # кромка сглаживания
        near[1:] |= near[:-1].copy(); near[:-1] |= near[1:].copy(); near[:, 1:] |= near[:, :-1].copy(); near[:, :-1] |= near[:, 1:].copy()
    al = np.where(near, np.clip((248 - lo) / 248, 0, 1), 1)
    al[al < 0.03] = 0
    rgb = np.where(al[..., None] > 0, (a - 255 * (1 - al[..., None])) / np.maximum(al[..., None], 0.03), 0)
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al * 255]).astype(np.uint8), 'RGBA')


def blobs(mask):
    """Связные пятна на огрублённой сетке: метки и размеры"""
    h, w = mask.shape
    m = np.pad(mask, ((0, -h % B), (0, -w % B)))
    m = m.reshape(m.shape[0] // B, B, m.shape[1] // B, B).any((1, 3))
    lab = np.zeros(m.shape, np.int32)
    sizes = [0]
    on = m.tolist()
    H, W = m.shape
    for y0, x0 in zip(*np.nonzero(m)):
        if lab[y0, x0]:
            continue
        k = len(sizes); st = [(int(y0), int(x0))]; lab[y0, x0] = k; n = 0
        while st:
            y, x = st.pop(); n += 1
            for yy in range(max(0, y - 1), min(H, y + 2)):
                for xx in range(max(0, x - 1), min(W, x + 2)):
                    if on[yy][xx] and not lab[yy, xx]:
                        lab[yy, xx] = k; st.append((yy, xx))
        sizes.append(n)
    return lab, sizes


def cut(im, cells):
    """Раскладывает пятна по ячейкам. Пятно целиком уходит в свою ячейку, даже если немного из неё торчит"""
    a = np.asarray(im)
    lab, sizes = blobs(a[..., 3] > 14)
    own = np.full(lab.shape, -1)
    for i, (x0, y0, x1, y1) in enumerate(cells):
        own[round(y0 * K / B):round(y1 * K / B), round(x0 * K / B):round(x1 * K / B)] = i
    n = len(cells)
    votes = np.zeros((len(sizes), n + 1), int)
    np.add.at(votes, (lab.ravel(), own.ravel()), 1)
    best = votes[:, :n].argmax(1)
    whole = votes.max(1) >= 0.8 * np.maximum(1, votes.sum(1))
    outside = votes[:, n] >= 0.8 * np.maximum(1, votes.sum(1))
    who = np.where(whole[lab], best[lab], own)
    who[(lab == 0) | outside[lab]] = -1
    out = []
    for i in range(n):
        m = np.kron(who == i, np.ones((B, B), bool))[:a.shape[0], :a.shape[1]]
        f = a.copy(); f[~m] = 0
        out.append(Image.fromarray(f, 'RGBA'))
    return out


def stand(sheet, frame, n, cols, cw, ch, ground, ax, floor, scale):
    """Ставит кадр в ячейку n: ось тела по центру, пол на ground"""
    if not frame.getbbox():
        return
    x0, y0, x1, y1 = frame.getbbox()
    part = frame.crop((x0, y0, x1, y1))
    part = part.resize((max(1, round(part.width * scale)), max(1, round(part.height * scale))), Image.LANCZOS)
    dx, dy = round(cw / 2 + (x0 - ax * K) * scale), round(ground + (y0 - floor * K) * scale)
    cell = Image.new('RGBA', (cw, ch))
    cell.paste(part, (dx, dy))
    if dx < 0 or dy < 0 or dx + part.width > cw or dy + part.height > ch:
        print('  кадр', n, 'не влез:', dx, dy, dx + part.width - cw, dy + part.height - ch)
    sheet.paste(cell, (n % cols * cw, n // cols * ch))


def save(sheet, name):
    # 256 цветов с прозрачностью: в 3-4 раза легче, на глаз не отличить
    sheet.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG).save(OUT / name, optimize=True)


def hologram(im):
    """Цифровой двойник: яркость -> синий градиент, вокруг голубое свечение"""
    a = np.asarray(im).astype(np.float32)
    lum = np.clip((a[..., :3] @ np.array([.3, .59, .11], np.float32)) / 200, 0, 1)[..., None] ** 0.6
    rgb = np.array([8, 60, 130]) * (1 - lum) + np.array([175, 250, 255]) * lum
    body = Image.fromarray(np.dstack([rgb, a[..., 3] * 0.92]).astype(np.uint8), 'RGBA')
    halo = im.getchannel('A').filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(7))
    out = Image.new('RGBA', im.size, (0, 229, 255, 0)); out.putalpha(halo)
    out.alpha_composite(body)
    return out


def stairwell():
    im = Image.open(SRC / 'Floor/Подьезд.jpeg').convert('RGB')
    # стираем цифру в надписи «ЭТАЖ 2»: номер следующего этажа пишет игра
    x0, y0, x1, y1 = 2294, 390, 2312, 431
    a = np.asarray(im).astype(np.float32).copy()
    t = np.linspace(0, 1, y1 - y0)[:, None, None]
    a[y0:y1, x0:x1] = a[y0 - 5:y0, x0:x1].mean(0) * (1 - t) + a[y1:y1 + 4, x0:x1].mean(0) * t
    im = Image.fromarray(a.astype(np.uint8))
    # ближние перила отдельным слоем: герой поднимается за ними
    mask = Image.new('L', im.size, 0); d = ImageDraw.Draw(mask)
    p = lambda *pts: [(x + 1110, y + 520) for x, y in pts]
    top = lambda x: 38 + max(0, 1050 - x) * 0.616
    low = lambda x: 222 + max(0, 1060 - x) * 0.6255
    d.line(p((26, top(26)), (1050, 38), (1550, 38)), fill=255, width=25, joint='curve')
    d.line(p((86, low(86)), (1060, 222), (1515, 222)), fill=255, width=13, joint='curve')
    for x in (138, 194, 303, 363, 468, 520, 638, 690, 743, 798, 903, 955, 1007, 1110, 1160, 1210, 1258, 1361, 1411, 1462):
        d.rectangle(p((x - 6, top(x)), (x + 6, low(x))), fill=255)
    for x, y in ((83, 897), (250, 793), (413, 688), (588, 580), (852, 424), (1060, 264), (1312, 263), (1512, 263)):
        d.rectangle(p((x - 8, top(x)), (x + 8, y)), fill=255); d.rectangle(p((x - 14, y - 11), (x + 14, y)), fill=255)
    rail = im.copy(); rail.putalpha(mask)
    im.resize((1280, 720), Image.LANCZOS).save(OUT / 'images/stairwell.png', optimize=True)
    rail.resize((1280, 720), Image.LANCZOS).save(OUT / 'images/stairwell-rail.png', optimize=True)


def floor_bg(n):
    """Фон этажа из DMX/Floor: экран 1280x720, крыша 1600x720. Чуть темнее исходника, чтобы бойцы читались"""
    im = Image.open(SRC / f'Floor/F{n}.jpeg').convert('RGB')
    im = im.resize((1600, 900), Image.LANCZOS).crop((0, 120, 1600, 840)) if n == 8 else im.resize((1280, 720), Image.LANCZOS)
    if n < 8:  # пол на краях плавно сводим, чтобы соседние экраны стыковались без шва
        a = np.asarray(im).astype(np.float32).copy(); m = 90
        k = (np.linspace(0.5, 0, m)[None, :, None]) * np.clip((np.arange(720) - 540) / 40, 0, 1)[:, None, None]
        left, right = a[:, :m].copy(), a[:, :-m - 1:-1].copy()
        a[:, :m] = left * (1 - k) + right * k
        a[:, :-m - 1:-1] = right * (1 - k) + left * k
        im = Image.fromarray(a.astype(np.uint8))
    im.point(lambda v: round(v * 0.9)).save(OUT / f'backgrounds/floor-{n}.jpeg', quality=90, optimize=True, progressive=True)


def boss(name):
    src, rows = BOSSES[name]
    f = next(SRC.glob(src + '.*'))
    im = Image.open(f)
    im = unwhite(im) if im.mode != 'RGBA' else im
    bands = (*BANDS[:3], LOW_BAND.get(name, BANDS[3]), BANDS[4])
    cells, pos = [], []
    for r, (floor, splits, axes) in enumerate(rows):
        xs = (0, *splits, 1500)
        for c, ax in enumerate(axes):
            cells.append((xs[c], bands[r], xs[c + 1], bands[r + 1])); pos.append((ax, floor))
    cw, ch, ground, scale = 600, 304, 272, 0.6
    frames = cut(im, cells)
    if name == 'paishanbe':
        for n in CLONE:
            f = frames[n]
            if n == 7:  # мяч у двойника не нужен: режем по носку бутсы
                a = np.asarray(f).copy(); a[:, round(834 * K):] = 0; f = Image.fromarray(a, 'RGBA')
            frames.append(hologram(f)); pos.append(pos[n])
        frames.insert(19, Image.new('RGBA', im.size, (0, 0, 0, 0))); pos.insert(19, (750, 822))
    sheet = Image.new('RGBA', (cw * 5, ch * -(-len(frames) // 5)))
    for i, fr in enumerate(frames):
        stand(sheet, fr, i, 5, cw, ch, ground, *pos[i], scale)
    save(sheet, f'sprites/{name}-sheet.png')
    if name == 'ulakhann':  # слоны как снаряд: срезаем самого Улаханна, левый край растворяем
        a = np.asarray(crop(frames[12], 726, 455, 925, 634)).copy()
        a[..., 3] = (a[..., 3] * np.clip(np.arange(a.shape[1]) / 90, 0, 1)).astype(np.uint8)
        e = Image.fromarray(a, 'RGBA'); e.resize((round(e.width * 0.62), round(e.height * 0.62)), Image.LANCZOS).save(OUT / 'sprites/elephants.png', optimize=True)
    if name == 'aydo':
        e = frames[12].crop(frames[12].getbbox()); e.resize((round(e.width * 0.5), round(e.height * 0.5)), Image.LANCZOS).save(OUT / 'sprites/tornado.png', optimize=True)
    print(name)


def enemies():
    im = Image.open(SRC / 'enemies-sheet.png').convert('RGBA')
    a = np.asarray(im).copy()
    for y in ENEMY_LINES:
        a[round((y - 1.6) * K):round((y + 2.2) * K)] = 0
    im = Image.fromarray(a, 'RGBA')
    tops = (0, *ENEMY_LINES, 844)
    cells, pos = [], []
    for r, (floor, left, splits, axes) in enumerate(ENEMIES):
        xs = (left, *splits, 1480)
        for c, ax in enumerate(axes):
            cells.append((xs[c], tops[r], xs[c + 1], tops[r + 1])); pos.append((ax, floor))
    frames = cut(im, cells)
    for n, x in CALM:
        b = np.asarray(frames[n]).copy(); b[:, round(x * K):] = 0
        frames.append(Image.fromarray(b, 'RGBA')); pos.append(pos[n])
    cw, ch, ground, scale = 544, 216, 204, 0.88
    sheet = Image.new('RGBA', (cw * 7, ch * 7))
    for i, fr in enumerate(frames):
        stand(sheet, fr, i, 7, cw, ch, ground, *pos[i], scale)
    save(sheet, 'sprites/enemies-sheet.png')
    e = crop(frames[33], 1094, 742, 1150, 800); e = e.crop(e.getbbox())
    e.resize((round(e.width * 0.7), round(e.height * 0.7)), Image.LANCZOS).save(OUT / 'sprites/router.png', optimize=True)
    print('enemies')


# ---------- эмоции боссов ----------
# центры портретов на превью 748x421
EMOTIONS = {
    'tokha': ('4. Мастер Тоха Эмоции', (79.5, 197, 315, 432.5, 550.5, 668.5), (118.5, 242)),
    'ulakhann': ('5. Улаханн - эмоции', (87, 201.5, 316.5, 431, 545, 660), (126, 253)),
    'spicer': ('6. Спайасер эмоции', (81.5, 198.5, 315.5, 432, 549, 666), (126, 256)),
    'kazantip': ('7. Казантип Эмоции', (80, 197, 315, 433, 551, 668), (125, 252)),
    'baurinho': ('8.Бауриньо эмосции', (80, 198, 315, 432.5, 550, 667), (126, 250.5)),
    'sashka': ('9.Сашка эмоции', (79.5, 197, 315, 432.5, 550, 668), (125, 253)),
    'aydo': ('10.Айдо эмоции', (79.5, 197.5, 315, 432.5, 550, 667.5), (127, 255)),
    'paishanbe': ('11. Пайшанбе эмоции', (79.5, 197, 315, 433, 551, 668), (125, 254)),
}


def emotions(name):
    src, xs, ys = EMOTIONS[name]
    im = Image.open(SRC / (src + '.jpeg')).convert('RGB')
    k, h = 2688 / 748, 45
    sheet = Image.new('RGB', (256 * 6, 512))
    for r, y in enumerate(ys):
        for c, x in enumerate(xs):
            sheet.paste(im.crop(tuple(round(v * k) for v in (x - h, y - h, x + h, y + h))).resize((256, 256), Image.LANCZOS), (c * 256, r * 256))
    sheet.quantize(256).save(OUT / f'sprites/{name}-emotions.png', optimize=True)


def music():
    for src, dst in (('1 этаж', 'floor-1'), ('2 этаж', 'floor-2'), ('Советская лестница', 'stairwell-1'), ('Советская лестница 2', 'stairwell-2')):
        shutil.copyfile(SRC / f'{src}.mp3', OUT / f'audio/{dst}.mp3')


def run_job(job):
    fn, arg = job
    globals()[fn](*arg)


def main():
    jobs = [('dimix', ()), ('enemies', ()), ('music', ()), ('stairwell', ())] + [('floor_bg', (n,)) for n in range(1, 9)] + [('boss', (n,)) for n in BOSSES] + [('emotions', (n,)) for n in EMOTIONS]
    with ProcessPoolExecutor(4) as ex:
        list(ex.map(run_job, jobs))


if __name__ == '__main__':
    main()
