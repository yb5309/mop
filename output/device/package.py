"""Assemble a standalone local bundle from a fresh Vite build."""
from pathlib import Path
from notices import check_bundle, notices
import json, plistlib, re, shutil
work = Path('tmp/mac')
app = Path('output/device/WoWSims.app/Contents')
# Keep resources from previous desktop versions out of the new bundle.
if app.exists():
    shutil.rmtree(app)
resources = app/'Resources'
out = resources/'dist/mop'
bin = app/'MacOS'
bin.mkdir(parents=True, exist_ok=True)
for name in ['Engine','WoWSims']:
    shutil.copy2(Path('/Applications/WoWSims.app/Contents/MacOS')/name, bin/name)
(app/'Info.plist').write_bytes(plistlib.dumps(dict(
    CFBundleIdentifier='local.wowsims.mop.desktop', CFBundleName='WoWSims',
    CFBundleDisplayName='WoWSims 熊猫人之谜', CFBundleExecutable='WoWSims',
    CFBundlePackageType='APPL', CFBundleShortVersionString='1.1', CFBundleVersion='2',
    NSHighResolutionCapable=True, NSPrincipalClass='NSApplication', CFBundleIconFile='AppIcon.icns',
    LSMinimumSystemVersion='14.0', NSAppTransportSecurity=dict(NSAllowsLocalNetworking=True))))
shutil.copytree(Path('output/device/www'),out,dirs_exist_ok=True)
shutil.copy('dist/mop/net_worker.js',out)
shutil.copy('tools/macos/offline.js',out)
shutil.copy('LICENSE',resources)
for folder in ['img','item_slots','favicon_io','fonts','talent_calc','enchants','database']:
    shutil.copytree(Path('assets')/folder,out/'assets'/folder,dirs_exist_ok=True,ignore=shutil.ignore_patterns('*.bin','*.go','*.syso'))
(out/'assets/locales/zh').mkdir(parents=True,exist_ok=True)
shutil.copy('assets/locales/zh/gear.json',out/'assets/locales/zh')
shutil.copy('assets/locales/zh/sets.json',out/'assets/locales/zh')
shutil.copy('assets/locales/zh/details.json',out/'assets/locales/zh')
bench=out/'benchmark'
bench.mkdir()
fury=Path('ui/specs/warrior/fury')
shutil.copyfile(fury/'gear_sets/p5_fury_tg.gear.json',bench/'gear.json')
shutil.copyfile(fury/'apls/default.apl.json',bench/'apl.json')
(out/'NOTICES.txt').write_text(Path('/Applications/WoWSims.app/Contents/Resources/dist/mop/NOTICES.txt').read_text())
fa=work/'node_modules/@fortawesome/fontawesome-free'
(out/'css').mkdir(exist_ok=True)
shutil.copy(fa/'css/all.min.css',out/'css')
shutil.copy(fa/'LICENSE.txt',resources/'FontAwesome-LICENSE.txt')
shutil.copytree(fa/'webfonts',out/'webfonts',dirs_exist_ok=True)
for f in out.rglob('index.html'):
    s=f.read_text()
    s=re.sub(r'<link\s+rel="stylesheet"\s+href="https://cdnjs[^>]+>', '<link rel="stylesheet" href="/mop/css/all.min.css">', s)
    s=re.sub(r'<script async src="https://www.googletagmanager.*?</script>\s*<script>.*?</script>', '<script>window.gtag=()=>{};</script>',s,flags=re.S)
    s=re.sub(r'<script defer src="https://wow.zamimg.com/js/tooltips.js"></script>', '<script defer src="/mop/offline.js"></script>', s)
    assert 'https://' not in s and 'window.gtag' in s
    if f.parent == out:
        footer="""<aside style="position:fixed;bottom:0;right:0;padding:4px 10px;background:#101922;color:white;font:12px system-ui;z-index:10">
        非官方修改版 · 基于 <a style="color:#7dd3fc" href="https://github.com/wowsims/mop">WoWSims</a>
        · <a style="color:#7dd3fc" href="/mop/NOTICES.txt">开源许可</a></aside>"""
        s=s.replace('</body>', footer+'</body>')
    f.write_text(s)
icons=out/'icons'
icons.mkdir(exist_ok=True)
iconNames=set()
for f in (out/'bundle').rglob('*'):
    if f.suffix not in ['.css','.js']: continue
    s=f.read_text().replace('https://wow.zamimg.com/images/wow/icons','/mop/icons/art')
    s=re.sub(r'https://wow.zamimg.com/images/icons/socket-(\w+)\.gif',r'/mop/socket-\1.svg',s)
    s=s.replace('https://wow.zamimg.com/images/Icon/medium/border/default.png','/mop/socket-meta.svg')
    s=s.replace('https://wow.zamimg.com/images/wow/interface/cursor/crosshair/reforge.png','/mop/reforge.svg')
    s=s.replace('https://wow.zamimg.com/ms.jpg','/mop/icons/art/inv_misc_questionmark.jpg')
    for folder in ('img','item_slots'):
        s=s.replace(f'/mop/assets/{folder}/',f'/mop/art/assets/{folder}/')
    iconNames.update(re.findall(r'/([\w -]+)\.jpg',s.lower()))
    f.write_text(s)
for name,color in dict(red='f35252',yellow='ffd342',blue='5688ee',meta='c3b1e0',prismatic='fff',hydraulic='61edc5',cogwheel='bababa').items():
    (out/f'socket-{name}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect x="2" y="2" width="16" height="16" rx="3" stroke="#{color}" stroke-width="2" fill="#15141b"/></svg>')
(out/'reforge.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M2 6H17L12 1M18 14H3L8 19" stroke="#fff" fill="none" stroke-width="2"/></svg>')
for db in ['db','leftover_db']:
    text=(out/f'assets/database/{db}.json').read_text()
    iconNames.update(x.lower().replace(' ','-') for x in re.findall(r'"icon":\s*"([^"]+)"',text))
iconNames.add('inv_misc_questionmark')
for f in (work/'icons').glob('*.jpg'):
    name=f.stem.lower().replace(' ','-')
    if name in iconNames or name.startswith('classicon_'):
        shutil.copyfile(f,icons/(name+'.jpg'))
print(len(list(icons.glob('*.jpg'))),'bundled icons')
check_bundle(out)
