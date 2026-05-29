"""
01_analyze_mesh.py — Import mascot.glb, classify vertices by region, print stats.
Run: blender --background --python 01_analyze_mesh.py

NOTE: Blender uses Z-up. The GLB mesh has height along Z (-0.95 to +0.95).
Config regions use z_min/z_max for height, y_max for front-facing check.
"""
import bpy
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import GLB_INPUT, REGIONS

bpy.ops.wm.read_factory_settings(use_empty=True)

print(f"\n{'='*60}")
print(f"  MASCOT MESH ANALYSIS (Blender Z-up)")
print(f"{'='*60}")
print(f"\nImporting: {GLB_INPUT}")
bpy.ops.import_scene.gltf(filepath=GLB_INPUT)

mesh_obj = None
for obj in bpy.data.objects:
    if obj.type == 'MESH':
        mesh_obj = obj
        break

if not mesh_obj:
    print("ERROR: No mesh found!")
    sys.exit(1)

mesh = mesh_obj.data
verts = mesh.vertices
print(f"\nMesh: {mesh_obj.name}")
print(f"  Vertices: {len(verts)}")
print(f"  Polygons: {len(mesh.polygons)}")

xs = [v.co.x for v in verts]
ys = [v.co.y for v in verts]
zs = [v.co.z for v in verts]
print(f"\n  Bounds (Blender Z-up):")
print(f"    X (left/right): [{min(xs):.4f}, {max(xs):.4f}]")
print(f"    Y (front/back):  [{min(ys):.4f}, {max(ys):.4f}]")
print(f"    Z (height):      [{min(zs):.4f}, {max(zs):.4f}]")


def in_region(v, region):
    co = v.co
    r = region
    z = co.z      # height in Blender
    x_abs = abs(co.x)

    if z < r.get('z_min', -999) or z > r.get('z_max', 999):
        return False
    if 'x_abs_min' in r and x_abs < r['x_abs_min']:
        return False
    if 'x_abs_max' in r and x_abs > r['x_abs_max']:
        return False
    if 'y_max' in r and co.y > r['y_max']:
        return False  # front-facing only (Blender -Y = forward)
    return True


print(f"\n  Vertex counts per region:")
print(f"  {'Region':<20} {'Count':>8}  {'Status':<8}")
print(f"  {'-'*40}")

all_ok = True
for name, bounds in REGIONS.items():
    count = sum(1 for v in verts if in_region(v, bounds))
    status = "OK" if count > 0 else "EMPTY!"
    if count == 0:
        all_ok = False
    print(f"  {name:<20} {count:>8}  {status}")

# Z-histogram
print(f"\n  Z-axis (height) vertex distribution:")
z_min_all, z_max_all = min(zs), max(zs)
bin_size = (z_max_all - z_min_all) / 20
for i in range(20):
    lo = z_min_all + i * bin_size
    hi = lo + bin_size
    count = sum(1 for z in zs if lo <= z < hi)
    bar = '#' * max(1, count * 50 // len(verts))
    print(f"  [{lo:+.2f}, {hi:+.2f}): {count:>6}  {bar}")

# Y-histogram (front/back) for face region
print(f"\n  Y-axis (depth) distribution for face verts (Z > 0.38):")
face_ys = [v.co.y for v in verts if v.co.z > 0.38]
if face_ys:
    y_min_f, y_max_f = min(face_ys), max(face_ys)
    fb = (y_max_f - y_min_f) / 10
    for i in range(10):
        lo = y_min_f + i * fb
        hi = lo + fb
        count = sum(1 for y in face_ys if lo <= y < hi)
        bar = '#' * max(1, count * 40 // len(face_ys)) if face_ys else ''
        print(f"  [{lo:+.3f}, {hi:+.3f}): {count:>5}  {bar}")

print(f"\n{'='*60}")
if all_ok:
    print(f"  ALL REGIONS POPULATED - Ready for shape keys")
else:
    print(f"  WARNING: Some regions empty - adjust bounds in config.py")
print(f"{'='*60}\n")
