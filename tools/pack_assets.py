"""Собирает игровые ассеты из исходных артов в папке DMX (нужен Pillow):
    python tools/pack_assets.py
Кадры на исходниках стоят неровно и с подписями, поэтому режем по координатам
(в пикселях превью 1500x844) и ставим в ровную сетку: ось тела по центру ячейки, пол на y = GROUND.
"""
import shutil
from pathlib import Path
from PIL import Image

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


def main():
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


if __name__ == '__main__':
    main()
