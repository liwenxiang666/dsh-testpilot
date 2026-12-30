"""Collect redistributable license texts from the exact build dependencies."""
import json
import re
import sysconfig
from importlib.metadata import distribution
from pathlib import Path

output = Path('THIRD_PARTY_LICENSES.txt')
with output.open('w', encoding='utf8') as out:
    def add(name, path):
        print('\n'+'='*68+'\n'+name+'\n'+'='*68, file=out)
        print(path.read_text(errors='replace'),file=out)

    for name in ['Pillow','pypdfium2','pyinstaller']:
        package=distribution(name)
        for f in package.files:
            if '.dist-info/licenses/' in str(f):
                add(name+' '+package.version+' / '+f.name, package.locate_file(f))
    license_file = Path(sysconfig.get_path("stdlib"))/'LICENSE.txt'
    if license_file.is_file():
        add('Python',license_file)
    else:
        raise FileNotFoundError('Python LICENSE.txt is required to distribute the worker')
    for path in sorted(Path('src/vendor').glob('*.LICENSE.txt')):
        add(path.stem, path)
    for directory in sorted(json.loads(Path('package-lock.json').read_text())['packages']):
        if not directory: continue
        folder=Path(directory)
        if not folder.is_dir(): continue
        pkg=json.loads((folder/'package.json').read_text())
        for f in sorted(folder.iterdir()):
            if f.is_file() and re.match(r'^(licen[cs]e|copyright|notice)([.-]|$)',f.name,re.I):
                add(pkg['name']+' '+pkg['version']+' / '+f.name,f)
