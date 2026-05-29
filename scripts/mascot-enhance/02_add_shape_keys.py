"""
02_add_shape_keys.py — Create 8 morph target shape keys for facial expressions.
Run: blender --background --python 02_add_shape_keys.py
"""
import bpy
import sys
import os
import math

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import GLB_INPUT, BLEND_STEP2, REGIONS, SHAPE_KEYS

bpy.ops.wm.read_factory_settings(use_empty=True)

print(f"\n{'='*60}")
print(f"  ADDING SHAPE KEYS (8 Facial Expressions)")
print(f"{'='*60}")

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
bpy.context.view_layer.objects.active = mesh_obj
mesh_obj.select_set(True)


def smoothstep(edge0, edge1, x):
    """GLSL-style smoothstep."""
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0))) if edge1 != edge0 else (1.0 if x >= edge0 else 0.0)
    return t * t * (3.0 - 2.0 * t)


def vertex_in_region(co, region):
    """Check if vertex coordinate is in a region, return weight 0-1."""
    r = region
    z = co.z
    x_abs = abs(co.x)

    # Height check with smoothstep falloff at edges
    z_min = r.get('z_min', -999)
    z_max = r.get('z_max', 999)
    if z < z_min - 0.05 or z > z_max + 0.05:
        return 0.0

    # Smoothstep weight based on distance from region center
    z_center = (z_min + z_max) / 2
    z_half = (z_max - z_min) / 2
    z_weight = smoothstep(z_half + 0.03, z_half * 0.3, abs(z - z_center))

    # X constraints
    x_weight = 1.0
    if 'x_abs_min' in r:
        if x_abs < r['x_abs_min'] - 0.03:
            return 0.0
        x_weight *= smoothstep(r['x_abs_min'] - 0.03, r['x_abs_min'] + 0.02, x_abs)
    if 'x_abs_max' in r:
        if x_abs > r['x_abs_max'] + 0.03:
            return 0.0
        x_weight *= smoothstep(r['x_abs_max'] + 0.03, r['x_abs_max'] - 0.02, x_abs)

    # Front-facing check
    y_weight = 1.0
    if 'y_max' in r:
        if co.y > r['y_max'] + 0.05:
            return 0.0
        y_weight = smoothstep(r['y_max'] + 0.05, r['y_max'] - 0.05, co.y)

    return z_weight * x_weight * y_weight


# Create Basis shape key
if not mesh.shape_keys:
    mesh_obj.shape_key_add(name='Basis', from_mix=False)

print(f"\n  Creating shape keys...")

for sk_name, displacements in SHAPE_KEYS.items():
    sk = mesh_obj.shape_key_add(name=sk_name, from_mix=False)
    sk.value = 0.0  # Ensure rest value is 0 (not 1.0)
    modified = 0

    for region_name, axis, magnitude, mode in displacements:
        region = REGIONS[region_name]

        for i, vert in enumerate(mesh.vertices):
            weight = vertex_in_region(vert.co, region)
            if weight < 0.001:
                continue

            delta = magnitude * weight

            if mode == 'outward':
                sign = 1.0 if vert.co.x > 0 else (-1.0 if vert.co.x < 0 else 0.0)
                delta *= sign
            elif mode == 'inward':
                sign = -1.0 if vert.co.x > 0 else (1.0 if vert.co.x < 0 else 0.0)
                delta *= sign

            if axis == 'x':
                sk.data[i].co.x += delta
            elif axis == 'y':
                sk.data[i].co.y += delta
            elif axis == 'z':
                sk.data[i].co.z += delta

            modified += 1

    print(f"    {sk_name:<20} — {modified} vertex displacements applied")

# Verify
key_blocks = mesh.shape_keys.key_blocks
print(f"\n  Shape keys created: {len(key_blocks) - 1}")  # minus Basis
for kb in key_blocks:
    if kb.name == 'Basis':
        continue
    # Count non-zero deltas
    basis = key_blocks['Basis']
    deltas = sum(1 for i in range(len(kb.data))
                 if (kb.data[i].co - basis.data[i].co).length > 0.0001)
    print(f"    {kb.name:<20} — {deltas} vertices affected")

# Save
bpy.ops.wm.save_as_mainfile(filepath=BLEND_STEP2)
print(f"\n  Saved: {BLEND_STEP2}")

print(f"\n{'='*60}")
print(f"  SHAPE KEYS COMPLETE")
print(f"{'='*60}\n")
