"""
05_export_glb.py — Export final enhanced GLB + verify.
Run: blender --background --python 05_export_glb.py
"""
import bpy
import sys
import os
import json

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import BLEND_STEP4, GLB_OUTPUT

bpy.ops.wm.open_mainfile(filepath=BLEND_STEP4)

print(f"\n{'='*60}")
print(f"  EXPORTING ENHANCED GLB")
print(f"{'='*60}")

# Pre-export checks
mesh_obj = None
arm_obj = None
for obj in bpy.data.objects:
    if obj.type == 'MESH':
        mesh_obj = obj
    elif obj.type == 'ARMATURE':
        arm_obj = obj

if not mesh_obj:
    print("ERROR: No mesh!")
    sys.exit(1)

# Count shape keys
sk_count = 0
if mesh_obj.data.shape_keys:
    sk_count = len(mesh_obj.data.shape_keys.key_blocks) - 1  # minus Basis
print(f"  Shape keys: {sk_count}")

# Count bones
bone_count = 0
if arm_obj:
    bone_count = len(arm_obj.data.bones)
print(f"  Bones: {bone_count}")

# Count animations
anim_count = len(bpy.data.actions)
print(f"  Animations: {anim_count}")

# Unmute NLA tracks for export
if arm_obj and arm_obj.animation_data:
    for track in arm_obj.animation_data.nla_tracks:
        track.mute = False

# Export GLB
print(f"\n  Exporting to: {GLB_OUTPUT}")
bpy.ops.export_scene.gltf(
    filepath=GLB_OUTPUT,
    export_format='GLB',
    export_animations=True,
    export_nla_strips=True,
    export_nla_strips_merged_animation_name='idle',
    export_morph=True,
    export_morph_normal=False,    # Save space
    export_morph_tangent=False,   # Save space
    export_skins=True,
    export_all_influences=False,  # Limit to 4
    export_lights=False,
    export_cameras=False,
    export_apply=False,           # Don't apply modifiers (preserve shape keys)
    export_yup=True,              # Convert Z-up to Y-up for Three.js
)

# Check file size
file_size = os.path.getsize(GLB_OUTPUT)
original_size = 15238288  # Original mascot.glb size
size_diff = file_size - original_size
print(f"\n  File size: {file_size / 1024 / 1024:.1f} MB")
print(f"  Original:  {original_size / 1024 / 1024:.1f} MB")
print(f"  Overhead:  {'+' if size_diff > 0 else ''}{size_diff / 1024:.0f} KB")

# ── Verification: Re-import and check ──
print(f"\n  Verifying exported GLB...")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB_OUTPUT)

v_mesh = None
v_arm = None
v_anims = 0
v_shapes = 0

for obj in bpy.data.objects:
    if obj.type == 'MESH':
        v_mesh = obj
        if obj.data.shape_keys:
            v_shapes = len(obj.data.shape_keys.key_blocks) - 1
    elif obj.type == 'ARMATURE':
        v_arm = obj

v_anims = len(bpy.data.actions)

print(f"\n  Verification results:")
print(f"    Mesh found:       {'YES' if v_mesh else 'NO'}")
print(f"    Vertices:         {len(v_mesh.data.vertices) if v_mesh else 0}")
print(f"    Shape keys:       {v_shapes} (expected {sk_count})")
print(f"    Armature found:   {'YES' if v_arm else 'NO'}")
print(f"    Bones:            {len(v_arm.data.bones) if v_arm else 0} (expected {bone_count})")
print(f"    Animations:       {v_anims} (expected {anim_count})")

if v_mesh and v_mesh.data.shape_keys:
    print(f"\n    Shape key names:")
    for kb in v_mesh.data.shape_keys.key_blocks:
        if kb.name != 'Basis':
            print(f"      - {kb.name}")

if v_anims > 0:
    print(f"\n    Animation names:")
    for action in bpy.data.actions:
        frames = action.frame_range[1] - action.frame_range[0]
        print(f"      - {action.name} ({frames:.0f} frames)")

# Final status
all_ok = (v_shapes == sk_count and v_anims >= anim_count - 1 and v_arm is not None)

print(f"\n{'='*60}")
if all_ok:
    print(f"  EXPORT SUCCESSFUL — Enhanced mascot.glb ready!")
else:
    print(f"  EXPORT WARNING — Some features may not have exported correctly")
print(f"{'='*60}\n")
