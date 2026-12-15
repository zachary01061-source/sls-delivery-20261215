"""核对解压后的文件长度与 SHA-256。只读，不联网。"""
from pathlib import Path
import csv,hashlib,sys
folder=Path(__file__).resolve().parent
root=folder.parent
bad=0
with (folder/'文件清单.csv').open(encoding='utf-8-sig',newline='') as f:
    for n,(name,size,digest) in enumerate(list(csv.reader(f))[1:],1):
        p=(root/name).resolve()
        if root not in p.parents or not p.is_file() or p.stat().st_size!=int(size):
            print('缺少文件或大小不同',name)
            bad+=1
            continue
        h=hashlib.sha256()
        with p.open('rb') as fh:
            for chunk in iter(lambda:fh.read(1024*1024),b''):
                h.update(chunk)
        if h.hexdigest()!=digest:
            print('内容不同',name)
            bad+=1
print('已检查',n,'个文件，其中',bad,'个异常。')
sys.exit(1 if bad else 0)
