"""Fail closed on private files, accidental project exports or missing runtime assets."""
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys
import tarfile

deny = re.compile(rb'(?i)(?:[?&]token=[a-z0-9_.-]{28,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|'
                  rb'(?:github_pat_|gh[pousr]_|sk-)[a-z0-9_\-]{30,}|/home/[^/\s]+/(?:Documents|Desktop|\.dsh|\.codex)/)')
patterns = [x.encode('utf8') for x in os.getenv('TESTPILOT_PRIVATE_TERMS','').split('|') if x]
def audit(path, raw):
    p=PurePosixPath(path)
    if (p.is_absolute() or '..' in p.parts or any(part in p.parts for part in
       ('data','.git','__pycache__','dsh-files','node_modules','profiles','coverage')) or
       p.name.startswith('.env') or p.suffix in {'.sqlite','.db','.state','.pyc','.jpg','.png','.webm','.zip','.log','.pem'}):
        sys.exit('Unexpected file: '+path)
    if deny.search(raw) or any(term in raw for term in patterns):
        sys.exit('Review possible private content: '+path)

source=subprocess.check_output(['git','ls-files','-co','--exclude-standard','-z']).decode().strip('\0').split('\0')
for filename in source:
    file=Path(filename)
    if file.is_file(): audit(filename,file.read_bytes())
print('Source checked:',len(source))
if len(sys.argv)>1:
    required=set('bin/testpilot-service plugin/client.js plugin/index.js dist/site.js dist/site.css dist/index.html dist/ci-template.mjs dist/replay-template.mjs plugin/vendor/harness/LICENSE cordis.patch.yml skills/testpilot-qa/SKILL.md tools/play.mjs demo/shop.html THIRD_PARTY_LICENSES.txt'.split())
    with tarfile.open(sys.argv[1]) as archive:
        for item in archive:
            if not item.isfile() or not item.name.startswith('package/'):
                sys.exit('Unexpected tar entry: '+item.name)
            name=item.name[8:]
            audit(name, archive.extractfile(item).read())
            required.discard(name)
            if name=='bin/testpilot-service' and not item.mode & 0o111:
                sys.exit('Worker is not executable')
        print('Package files checked:',len(archive.getmembers()))
    if required: sys.exit('Missing: '+str(sorted(required)))
