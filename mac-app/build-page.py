# Inlines the color checker into the picker page: theme-picker/src -> theme-picker/index.html
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent / 'theme-picker'
page = (root / 'src/page.html').read_text()
lib = (root / 'src/make-colors.inline.js').read_text()
icon = (root.parent / 'mac-app/icon.svg').read_text().replace('id="', 'id="logo-').replace('url(#', 'url(#logo-')
page = page.replace('<!--ICON-->', icon, 1)
(root / 'index.html').write_text(page.replace('/*MAKE_COLORS*/', lib, 1))
print('page built')
