"""Embed the shared controller into the standalone pages and rebuild the release."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
notice = (root / "LICENSE").read_text(encoding="utf-8").rstrip()
sources = ["src/controller.js", "src/xbox-hid.js"]
script = "\n\n".join((root / path).read_text(encoding="utf-8").rstrip() for path in sources)
# Pages start with the neutral skin. Only the three logo-bearing layers change.
neutral_css = (root / "skins/without-ps-logo/skin.css").read_text(encoding="utf-8").rstrip()
branded_css = (root / "skins/with-ps-logo/skin.css").read_text(encoding="utf-8")
controller_selector = ":is(.controller.custom,.controller.ds4)"
logo_selectors = ("{", ".disconnected{", " .meta.pressed{")
logo_rules = []
for rule in branded_css.splitlines():
    if rule.startswith(tuple(controller_selector + suffix for suffix in logo_selectors)):
        logo_rules.append(rule.replace(controller_selector, controller_selector + ".show-ps-logo", 1))
if len(logo_rules) != len(logo_selectors):
    raise ValueError("Expected base, disconnected and pressed logo layers")
logo_style = '<style id="logo-style">\n' + "\n".join(logo_rules) + "\n</style>"
files = [root / name for name in (
    "README.md", "LICENSE", "NOTICE.md", *sources, "scripts/package.py",
    "docs/USAGE.txt", "docs/preview.webp", "docs/validation.json", "docs/source-colors.json",
)]
for variant in ("without-ps-logo", "with-ps-logo"):
    folder = root / "skins" / variant
    files.append(folder / "skin.css")
    files.extend(sorted((folder / "assets").glob("*.svg")))

for name in ("preview.html", "overlay.html"):
    page = root / "overlay" / name
    files.append(page)
    html = page.read_text(encoding="utf-8")
    css_start = html.index('<style id="skin-style">') + len('<style id="skin-style">')
    css_end = html.index('</style>', css_start)
    css_end += len('</style>')
    if html.startswith('<style id="logo-style">', css_end):
        css_end = html.index('</style>', css_end) + len('</style>')
    html = html[:css_start] + neutral_css + '\n</style>' + logo_style + html[css_end:]
    start = html.index('<script data-controller>')
    end = html.index('</script>', start)
    html = html[:start] + '<script data-controller>\n' + '/*\n' + notice + '\n*/\n' + script + '\n' + html[end:]
    data = html.replace('\n', '\r\n').encode('utf-8')
    if data != page.read_bytes():
        page.write_bytes(data)

dist = root / "dist"
dist.mkdir(exist_ok=True)
with ZipFile(dist / "dualsense.zip", "w") as archive:
    for path in files:
        entry = ZipInfo(str(path.relative_to(root).as_posix()))
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED)
