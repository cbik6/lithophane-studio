# Independent check of exported files: 3MF zip + XML, binary STL; every object must be watertight.
import sys, zipfile, struct, glob, os, io, collections
import xml.etree.ElementTree as ET
NS = '{http://schemas.microsoft.com/3dmanufacturing/core/2015/02}'
def manifold(tris):
    e = collections.Counter()
    for a, b, c in tris:
        e[(a, b)] += 1; e[(b, c)] += 1; e[(c, a)] += 1
    return sum(1 for (a, b), n in e.items() if n != 1 or e.get((b, a)) != 1)
def check_3mf(path):
    z = zipfile.ZipFile(path); assert z.testzip() is None
    names = z.namelist(); assert '[Content_Types].xml' in names and '_rels/.rels' in names
    root = ET.fromstring(z.read('3D/3dmodel.model'))
    objs = root.findall(f'{NS}resources/{NS}object'); items = root.findall(f'{NS}build/{NS}item')
    assert len(objs) == len(items)
    out = []
    for o in objs:
        v = o.findall(f'{NS}mesh/{NS}vertices/{NS}vertex'); t = o.findall(f'{NS}mesh/{NS}triangles/{NS}triangle')
        tris = [(int(x.get('v1')), int(x.get('v2')), int(x.get('v3'))) for x in t]
        zs = [float(x.get('z')) for x in v]
        out.append((o.get('name'), len(tris), manifold(tris), round(min(zs), 3)))
    return out
def stl_tris(data):
    n = struct.unpack_from('<I', data, 80)[0]; assert len(data) == 84 + 50 * n, 'size mismatch'
    idx = {}; tris = []
    for k in range(n):
        f = struct.unpack_from('<12f', data, 84 + 50 * k)
        t = []
        for j in range(3):
            key = (round(f[3 + 3*j], 4), round(f[4 + 3*j], 4), round(f[5 + 3*j], 4))
            t.append(idx.setdefault(key, len(idx)))
        tris.append(tuple(t))
    return tris
bad = 0
for path in sorted(glob.glob('test/out/*')):
    name = os.path.basename(path)
    if name.endswith('.3mf'):
        for nm, nt, b, zmin in check_3mf(path):
            bad += b > 0
            print(('ok  ' if b == 0 else 'FAIL') + f' {name} :: {nm}: {nt} tris, open edges {b}, sits at z={zmin}')
    elif name.endswith('.zip') or name.endswith('.stl'):
        files = {}
        if name.endswith('.zip'):
            z = zipfile.ZipFile(path); assert z.testzip() is None
            files = {n: z.read(n) for n in z.namelist()}
        else: files = {name: open(path, 'rb').read()}
        for n, d in files.items():
            tris = stl_tris(d); b = manifold(tris); bad += b > 0
            print(('ok  ' if b == 0 else 'FAIL') + f' {name} :: {n}: {len(tris)} tris, open edges {b}')
print('ALL GOOD' if not bad else f'{bad} problems'); sys.exit(1 if bad else 0)
