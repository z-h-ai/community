"""Create or recover a small GLM task packet. Single writer: the coordinator."""
import argparse
import hashlib
import json
import re
from pathlib import Path

ds = Path(__file__).resolve().parents[1]
root = ds.parents[1]
p = argparse.ArgumentParser(description=__doc__)
p.add_argument('command', choices=['issue','resume','list'])
p.add_argument('id', nargs='?', default='')
p.add_argument('--run', default='migration')
p.add_argument('--role', choices=['architecture','mock','shell','render','qa'])
p.add_argument('--pages', nargs='+', default=[])
p.add_argument('--rule', action='append', default=[], help='exact rule ID in rules/*.md')
p.add_argument('--write', action='append', default=[], help='one exact repository-relative file path')
p.add_argument('--after', action='append', default=[], help='approved dependency evidence path or external decision')
p.add_argument('--baseline', help='integration SHA or recorded baseline tag')
p.add_argument('--scenario', default='full,empty')
p.add_argument('--action', action='append', default=[])
a = p.parse_args()
def check(ok, msg):
    if not ok: raise SystemExit(msg)
def relfile(s):
    x = Path(s)
    check(not x.is_absolute() and '..' not in x.parts and str(x) == s and not any(c in s for c in '*?'), '需要规范化仓库相对文件路径：'+s)
    check((root/x).resolve().is_relative_to(root) and not (root/x).is_dir(), '路径不属于仓库文件：'+s)
    return s
check(re.fullmatch(r'[A-Za-z0-9_-]+',a.run),'run 名无效')
run = ds/'runs'/a.run/'tickets'
if a.command=='list':
    for t in sorted(run.glob('*/ticket.json')):
        d=json.loads(t.read_text());print(d['id'],d['role'],','.join(d['pages']),d['status'])
    raise SystemExit(0)
check(re.fullmatch(r'[A-Za-z0-9_-]+',a.id),'需要工单 ID')
dst=run/a.id; tf=dst/'ticket.json'
if a.command=='resume':
    check(tf.is_file(),'无此工单')
    d=json.loads(tf.read_text());print(tf.read_text());print((dst/'handoff.md').read_text())
    stale=[f for f,h in d['sha256'].items() if not (root/f).is_file() or hashlib.sha256((root/f).read_bytes()).hexdigest()!=h]
    check(not stale,'STALE：必须重新核对 '+', '.join(stale))
    raise SystemExit(0)
check(not dst.exists(),'工单已存在，请 resume')
check(a.role and a.pages and a.baseline and a.write and a.action,'缺少 role/pages/baseline/write/action')
check(a.rule or a.role in ('architecture','mock'),'渲染、壳和验收工单必须绑定规则 ID')
manifest=json.loads((ds/'pages/manifest.json').read_text())
pg={x['id']:x for x in manifest['pages']}
check(all(s in pg for s in a.pages),'未知页号')
w={relfile(s) for s in a.write}
for t in run.glob('*/ticket.json'):
    d=json.loads(t.read_text())
    if d['status'] not in ('accepted','closed') and w.intersection(d['allowed_writes']):
        raise SystemExit('与 '+d['id']+' 文件所有权冲突：'+str(w.intersection(d['allowed_writes'])))
prefix='docs/design-system/'
refs=['.agents/skills/migrate-community-ui/SKILL.md',prefix+'operations/spec.md']
refs += [prefix+'pages/'+pg[i]['card'] for i in a.pages]
for rid in a.rule:
    check(re.fullmatch(r'[A-Z]+-[A-Za-z0-9-]+',rid),'无效规则 ID')
    hits=[f for f in (ds/'rules').glob('*.md') if f.name!='README.md' and re.search(r'(?<![\w-])'+re.escape(rid)+r'(?![\w-])',f.read_text())]
    check(hits,'未找到规则 '+rid);refs += [str(f.relative_to(root)) for f in hits]
refs += [prefix+{'mock':'data/README.md','architecture':'architecture/README.md','shell':'rules/README.md','render':'data/README.md','qa':'qa/README.md'}[a.role]]
refs=list(dict.fromkeys(refs))
check(all((root/f).is_file() for f in refs),'必读文件不存在')
fingerprints={f:hashlib.sha256((root/f).read_bytes()).hexdigest() for f in refs}
task=dict(id=a.id,role=a.role,pages=a.pages,baseline=a.baseline,rule_ids=a.rule,required_reads=refs,sha256=fingerprints,allowed_writes=sorted(w),dependencies=a.after,scenario=a.scenario,actions=a.action,status='planned')
dst.mkdir(parents=True);tf.write_text(json.dumps(task,indent=2,ensure_ascii=False)+'\n')
(dst/'handoff.md').write_text('# '+a.id+'\n状态：planned。协调者核实前置契约后置 ready。\n\n| 时间/提交 | 变更文件 | 操作与结果 | 实测证据 | 下一步/阻塞 |\n|---|---|---|---|---|\n')
print(tf.relative_to(root))
