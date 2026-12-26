"""Collect notices from the exact Go dependency graph and Vite output."""
from pathlib import Path
import subprocess

def go(*args, env=None):
    return subprocess.check_output(['go', *args], env=env, text=True).strip()

def notices(frontend, env=None):
    tags = 'with_db,win_desktop' if env else 'with_db'
    modules = go('list', '-tags='+tags, '-deps', '-f',
                 '{{with .Module}}{{if not .Main}}{{.Path}} {{.Version}} {{.Dir}}{{end}}{{end}}',
                 './sim/web', env=env)
    parts = ['独立修改的桌面模拟器，基于 WoWSims，非官方产品。\n'
             '上游项目 https://github.com/wowsims/mop\n'
             '修改包括本地化、离线界面及性能调优。游戏相关名称、商标、数据归各自权利人所有。\n'
             '以下开源许可仅适用于相应组件，不授予其他第三方内容的商用权。']
    def add(name, file):
        body = file.read_text().strip()
        if not body:
            raise ValueError(file)
        parts.extend([name, body])
    add('WoWSims', Path('LICENSE'))
    add('Go', Path(go('env', 'GOROOT'))/'LICENSE')
    for module in sorted(set(modules.splitlines())):
        name, version, folder = module.split(' ', 2)
        root = Path(folder)
        add(name+' '+version, next(f for f in root.iterdir() if f.name.lower() in ('license','license.txt','license.md')))
        if (root/'NOTICE').exists():
            add(name+' NOTICE', root/'NOTICE')
        if name == 'github.com/jchv/go-webview2':
            add('Microsoft WebView2 Loader', root/'webviewloader/sdk/LICENSE.txt')
    add('HiGHS', Path('tools/macos/HiGHS-LICENSE.txt'))
    add('highs-js', Path('node_modules/highs/LICENSE'))
    add('Font Awesome Free 6.0.0', Path('tmp/mac/node_modules/@fortawesome/fontawesome-free/LICENSE.txt'))
    add('Frontend', frontend)
    return '\n\n'.join(parts)+'\n'


def check_bundle(ui):
    """Reject stale text-only packages and incomplete client icon caches."""
    import json
    if (ui/'badges.json').exists() or 'github.com/wowsims/mop' not in (ui/'index.html').read_text():
        raise ValueError('Rebuild desktop resources using tools/macos/build.sh')
    required = {'classicon_warrior', 'inv_misc_questionmark'}
    for file in ['db.json', 'leftover_db.json']:
        data = json.loads((ui/'assets/database'/file).read_text())
        for group in ('items','gems','itemIcons','spellIcons','enchants'):
            required.update(row['icon'].lower().replace(' ', '-') for row in data.get(group, []) if row.get('icon'))
    missing = required - {path.stem for path in (ui/'icons').glob('*.jpg') if path.stat().st_size}
    if missing:
        raise ValueError(f'Missing {len(missing)} icons: {sorted(missing)[:5]}')
    for name in ['img/mop.jpg','fonts/PlusJakartaSans-Regular.woff2','locales/zh/details.json','locales/zh/sets.json']:
        if (ui/'assets'/name).read_bytes() != (Path('assets')/name).read_bytes():
            raise ValueError(f'Stale desktop resource: {name}')
