"""Draws the logo designs of Swadreef Academy as SVG files and a numbered preview sheet (brand/logos.html). Run: python3 brand/make.py"""
import math, os
HERE = os.path.dirname(os.path.abspath(__file__))
INK, ROSE, DEEP, CREAM, GOLD, LIGHT = '#1f2d45', '#dc9aa0', '#c2707c', '#fdf3ea', '#d9b56a', '#fffaf0'
LINE = 'fill="none" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"'
mirror = lambda el: f'<g transform="translate(120 0) scale(-1 1)">{el}</g>'
both = lambda el: el + mirror(el)
at = lambda el, x, y, k, r=0: f'<g transform="translate({x} {y}) rotate({r}) scale({k}) translate(-60 -60)">{el}</g>'

def spark(cx, cy, r):
    a, b = round(r * 0.09, 2), round(r * 0.42, 2)
    return f"M{cx} {cy-r}C{cx+a} {cy-b} {cx+b} {cy-a} {cx+r} {cy}C{cx+b} {cy+a} {cx+a} {cy+b} {cx} {cy+r}C{cx-a} {cy+b} {cx-b} {cy+a} {cx-r} {cy}C{cx-b} {cy-a} {cx-a} {cy-b} {cx} {cy-r}Z"

def bud(accent, deep):
    # a filled tulip head centred on 60,60
    side = f'<path d="M36 40C36 66 44 84 60 84C52 72 48 56 50 44C45 44 40 42 36 40Z" fill="{deep}"/>'
    return both(side) + f'<path d="M60 30C50 44 50 64 60 84C70 64 70 44 60 30Z" fill="{accent}"/>'

def tulip_line(ink, accent, **_):
    arch = f'<path d="M24 106V54a36 36 0 0 1 72 0v52" stroke="{ink}" {LINE}/>'
    flower = 'M60 36C51 46 50 60 60 72C70 60 69 46 60 36ZM40 46C39 70 46 86 60 86C74 86 81 70 80 46C73 48 68 53 65.500 59M40 46C47 48 52 53 54.500 59'
    return arch + f'<path d="{flower}" stroke="{accent}" {LINE}/><path d="M60 86V106M60 106C52 97 42 95 33 98M60 106C68 97 78 95 87 98" stroke="{ink}" {LINE}/>'

def tulip_flat(ink, accent, deep=DEEP, **_):
    leaf = f'<path d="M60 108C52 95 39 92 26 96C35 108 48 112 60 108Z" fill="{ink}"/>'
    return at(bud(accent, deep), 60, 50, 1) + f'<path d="M60 72V104" stroke="{ink}" {LINE}/>' + both(leaf)

def lotus(ink, accent, **_):
    petal = 'M60 22C47 42 47 64 60 84C73 64 73 42 60 22Z'
    side = ''.join(f'<path d="{petal}" fill="{accent}" opacity="{o}" transform="rotate({a} 60 86) translate(60 86) scale({k}) translate(-60 -86)"/>'
                   for a, k, o in ((-62, .78, .45), (62, .78, .45), (-32, .9, .7), (32, .9, .7)))
    return side + f'<path d="{petal}" fill="{accent}"/><circle cx="60" cy="16" r="3.600" fill="{GOLD}"/><path d="M18 92C36 85 52 89 60 99C68 89 84 85 102 92" stroke="{ink}" {LINE}/>'

def rose(ink, accent, **_):
    spiral = 'M60 26C80 26 94 42 92 62C90 80 74 92 56 88C41 84 32 70 36 56C40 43 54 38 65 44C75 50 76 63 68 70C62 75 53 72 52 64C51.500 60 54 57 58 57'
    return f'<path d="{spiral}" stroke="{accent}" {LINE}/><path d="M34 96C44 106 58 110 72 107M86 100C96 93 104 82 106 70" stroke="{ink}" {LINE}/>'

def rosette(ink, accent, deep=DEEP, **_):
    petal = 'M60 12C49 26 49 42 60 55C71 42 71 26 60 12Z'
    ps = ''.join(f'<path d="{petal}" fill="{accent if i % 2 == 0 else deep}" transform="rotate({i * 45} 60 60)"/>' for i in range(8))
    return ps + f'<circle cx="60" cy="60" r="9" fill="{LIGHT}"/><path d="{spark(60, 60, 7)}" fill="{GOLD}"/>'

def crescent(ink, accent, deep=DEEP, **_):
    # an outline that is thick at the bottom and closes to nothing at the tips: two arcs through the same two points
    moon = f'<path d="M92.500 26A44 44 0 1 1 27 30A36 36 0 1 0 92.500 26Z" fill="{ink}"/>'
    return moon + at(bud(accent, deep), 60, 52, .62) + f'<circle cx="60" cy="24" r="3.400" fill="{GOLD}"/>'

def s_stem(ink, accent, deep=DEEP, **_):
    stem = f'<path d="M40 104C78 100 86 78 62 66C40 55 42 36 58 28" stroke="{ink}" {LINE}/>'
    leaf = f'<path d="M62 66C50 70 40 80 38 92C52 90 62 80 62 66Z" fill="{ink}"/>'
    return stem + leaf + at(bud(accent, deep), 66, 22, .42, 28)

def wreath(ink, accent, **_):
    leaves = ''
    for a in (118, 146, 174, 202, 230):
        x, y = 60 + 42 * math.cos(math.radians(a)), 60 - 42 * math.sin(math.radians(a))
        leaves += f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="9" ry="4.200" fill="{accent}" transform="rotate({65 - a} {x:.1f} {y:.1f})"/>'
    page = f'<path d="M58.500 60C52 55 45 54 38 56V78C45 76 52 77 58.500 82Z" fill="{ink}"/>'
    return both(leaves) + both(page) + f'<path d="{spark(60, 40, 9)}" fill="{GOLD}"/>'

def butterfly(ink, accent, deep=DEEP, **_):
    wings = (f'<path d="M57 60C50 38 30 24 14 32C8 50 26 66 57 63Z" fill="{accent}"/>'
             f'<path d="M57 66C40 66 24 76 26 92C42 98 54 84 57 69Z" fill="{deep}"/>')
    feel = f'<path d="M60 44C57 34 51 29 45 28" stroke="{ink}" fill="none" stroke-width="2.600" stroke-linecap="round"/>'
    return both(wings) + both(feel) + f'<path d="M60 44V92" stroke="{ink}" {LINE}/>'

def heart(ink, accent, deep=DEEP, **_):
    return (f'<path d="M58.200 104C30 84 16 64 20 46C24 30 44 26 58.200 42Z" fill="{accent}"/>'
            + mirror(f'<path d="M58.200 104C30 84 16 64 20 46C24 30 44 26 58.200 42Z" fill="{deep}"/>')
            + f'<path d="{spark(60, 20, 9)}" fill="{GOLD}"/>')

def woman(ink, accent, page=LIGHT, **_):
    hijab = 'M60 6C41 6 31 22 32 42C33 58 28 68 17 77C9 84 7 96 7 110H113C113 96 111 84 103 77C92 68 87 58 88 42C89 22 79 6 60 6Z'
    face = 'M60 20C49 20 43 30 44 42C45 55 52 64 60 66C68 64 75 55 76 42C77 30 71 20 60 20Z'
    drape = 'M44 46C47 66 62 80 86 82C96 83 103 80 106 80C111 88 113 98 113 110H52C38 98 36 70 44 46Z'
    petals = ''.join(f'<circle cx="86" cy="62.500" r="4.600" transform="rotate({a} 86 68.500)" fill="{page}"/>' for a in range(0, 360, 72))
    book = f'<path d="M58.500 90C52 85 44 84 37 86V104C44 102 52 103 58.500 108Z" fill="{ink}"/>'
    return (f'<path d="{hijab}" fill="{accent}"/><path d="{drape}" fill="{DEEP}" opacity=".38"/><path d="{face}" fill="{CREAM}"/>'
            f'{petals}<circle cx="86" cy="68.500" r="3.200" fill="{GOLD}"/>' + both(book))

def woman_arch(ink, accent, page=LIGHT, **_):
    hijab = 'M60 6C41 6 31 22 32 42C33 58 28 68 17 77C9 84 7 96 7 110H113C113 96 111 84 103 77C92 68 87 58 88 42C89 22 79 6 60 6Z'
    face = 'M60 20C49 20 43 30 44 42C45 55 52 64 60 66C68 64 75 55 76 42C77 30 71 20 60 20Z'
    figure = f'<path d="{hijab}" fill="{accent}"/><path d="{face}" fill="{CREAM}"/>'
    return (f'<clipPath id="wa"><path d="M20 112V52a40 40 0 0 1 80 0v60Z"/></clipPath><g clip-path="url(#wa)">{at(figure, 60, 74, .74)}</g>'
            f'<path d="M20 112V52a40 40 0 0 1 80 0v60" stroke="{ink}" {LINE}/><path d="{spark(60, 26, 6)}" fill="{GOLD}"/>')

DESIGNS = [
    ('tulip-line', 'Тюльпан в арке', 'Одна линия, листья раскрыты как страницы.', tulip_line),
    ('tulip', 'Тюльпан', 'Цветной тюльпан, листья как книга.', tulip_flat),
    ('lotus', 'Цветок-книга', 'Лепестки раскрываются из книги.', lotus),
    ('rose', 'Роза', 'Роза одной линией, как росчерк пера.', rose),
    ('rosette', 'Розетка', 'Восемь лепестков-арок вокруг искры.', rosette),
    ('crescent', 'Полумесяц', 'Тюльпан в чаше полумесяца.', crescent),
    ('s-stem', 'Буква S', 'Стебель в форме S с бутоном.', s_stem),
    ('wreath', 'Венок', 'Книга и искра света в венке.', wreath),
    ('butterfly', 'Бабочка', 'Крылья как раскрытые страницы.', butterfly),
    ('heart', 'Сердце', 'Сердце из двух страниц: Коран в сердце.', heart),
    ('woman', 'Ученица', 'Женщина в хиджабе с цветком и книгой.', woman),
    ('woman-arch', 'В арке', 'Силуэт женщины в окне-арке.', woman_arch),
]

def svg(body, size=None, label=None):
    extra = (f' width="{size}" height="{size}"' if size else '') + (f' role="img" aria-label="{label}"' if label else '')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"{extra}>{body}</svg>'

def tile(fn, k):
    g = f'<defs><linearGradient id="t{k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a6390"/><stop offset="1" stop-color="#141f35"/></linearGradient></defs>'
    return g + f'<rect width="120" height="120" rx="27" fill="url(#t{k})"/><g transform="translate(60 60) scale(0.72) translate(-60 -60)">{fn(LIGHT, "#f0b6b9", deep="#d98f99", page=LIGHT)}</g>'

CSS = '''*{box-sizing:border-box}body{margin:0;padding:28px;font:15px/1.45 Onest,system-ui,sans-serif;color:#36404f;background:#eef2f6}
h1{margin:0 0 4px;font-size:26px;color:#1f2d45;letter-spacing:-.02em}h2{margin:0;font-size:17px;color:#1f2d45}p{margin:0}
.lead{margin-bottom:22px;color:#4f5a6b}.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}
.c{display:grid;gap:12px;align-content:start;padding:16px;border-radius:22px;background:#fff;box-shadow:0 18px 42px -26px rgb(31 45 69/.45)}
.big{position:relative;display:grid;place-items:center;height:170px;border-radius:16px;background:linear-gradient(160deg,#fdf6f1,#f3e3e1)}
.n{position:absolute;top:10px;left:12px;font-weight:700;font-size:13px;color:#a85763}
.row{display:flex;align-items:center;gap:10px}.row svg{flex:none}.pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}.pair .row{gap:7px;overflow:hidden}
.dark,.light{padding:10px 12px;border-radius:14px}.dark{background:linear-gradient(165deg,#2d4063,#162137)}.light{background:#faf8f3;box-shadow:inset 0 0 0 1px rgb(31 45 69/.08)}
.wm{font-weight:700;font-size:14px;letter-spacing:-.02em;line-height:1.1;color:#1f2d45}.wm i{display:block;font-style:normal;font-weight:500;font-size:7.500px;letter-spacing:.2em;text-transform:uppercase;color:#a85763}
.dark .wm{color:#fffaf0}.dark .wm i{color:#f0b6b9}.cap{font-size:13px;color:#4f5a6b}'''

cards = ''
for n, (key, name, why, fn) in enumerate(DESIGNS, 1):
    on_light, on_dark = fn(INK, ROSE), fn(LIGHT, '#f0b6b9', deep='#d98f99', page=LIGHT)
    for suffix, body in (('', on_light), ('-light', on_dark), ('-icon', tile(fn, key))):
        open(os.path.join(HERE, f'{n:02d}-{key}{suffix}.svg'), 'w', encoding='utf-8').write(svg(body))
    wm = '<span class="wm">Swadreef<i>Academy</i></span>'
    cards += (f'<section class="c"><div class="big"><span class="n">{n}</span>{svg(on_light, 130, name)}</div><div><h2>{n}. {name}</h2><p class="cap">{why}</p></div>'
              f'<div class="pair"><div class="row light">{svg(on_light, 30)}{wm}</div><div class="row dark">{svg(on_dark, 30)}{wm}</div></div>'
              f'<div class="row">{svg(tile(fn, key), 52)}{svg(on_light, 28)}{svg(on_light, 18)}<span class="cap">иконка, 28 и 18 px</span></div></section>')
html = (f'<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Swadreef Academy - варианты логотипа</title>'
        f'<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Onest:wght@400..700&display=swap"><style>{CSS}</style></head><body>'
        f'<h1>Swadreef Academy: 12 вариантов логотипа</h1><p class="lead">Женственные знаки: цветы, книга, силуэт. Назовите номер, и я поставлю его на сайт или сделаю ещё варианты в ту же сторону.</p>'
        f'<div class="grid">{cards}</div></body></html>')
open(os.path.join(HERE, 'logos.html'), 'w', encoding='utf-8').write(html)
