"""
Fix: Reset all shape key values to 0.0 (they were left at 1.0 causing deformation)
Then re-export the corrected GLB.
"""
import bpy
import os

BASE = r"D:\Claude Desktop\Personal Website"
GLB_IN = os.path.join(BASE, "Assets", "mascot.glb")
GLB_OUT = GLB_IN  # overwrite

print("="*60)
print("FIX: Resetting shape key values to 0.0")
print("="*60)

# Clean scene
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB_IN)

# Find the main mesh
mesh_obj = None
for obj in bpy.data.objects:
    if obj.type == 'MESH' and obj.data.shape_keys:
        mesh_obj = obj
        break

if not mesh_obj:
    print("ERROR: No mesh with shape keys found!")
    raise SystemExit(1)

print(f"Mesh: '{mesh_obj.name}'")
print(f"Shape keys: {len(mesh_obj.data.shape_keys.key_blocks)}")

# Reset all shape key values to 0 (except Basis which should stay at 1.0)
for kb in mesh_obj.data.shape_keys.key_blocks:
    if kb.name == 'Basis':
        kb.value = 1.0
        print(f"  '{kb.name}' -> value={kb.value:.1f} (basis, correct)")
    else:
        old_val = kb.value
        kb.value = 0.0
        print(f"  '{kb.name}' -> value=0.0 (was {old_val:.1f})")

# Verify armature is in rest pose for clean export
for obj in bpy.data.objects:
    if obj.type == 'ARMATURE':
        obj.data.pose_position = 'REST'
        print(f"\nArmature '{obj.name}' set to REST pose for export")

# Select all for export
bpy.ops.object.select_all(action='SELECT')

# Export
print(f"\nExporting to: {GLB_OUT}")
bpy.ops.export_scene.gltf(
    filepath=GLB_OUT,
    export_format='GLB',
    export_animations=True,
    export_skins=True,
    export_morph=True,
    export_morph_normal=False,
    export_morph_tangent=False,
    export_yup=True,
    export_apply=False,
    export_texcoords=True,
    export_normals=True,
    export_materials='EXPORT',
    export_nla_strips=True,
    export_all_influences=False,
)

print(f"\nExport complete!")

# Verify by re-importing
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB_OUT)

print("\n--- VERIFICATION ---")
for obj in bpy.data.objects:
    if obj.type == 'MESH' and obj.data.shape_keys:
        for kb in obj.data.shape_keys.key_blocks:
            status = "OK" if (kb.name == 'Basis' or kb.value == 0.0) else f"BAD (value={kb.value})"
            print(f"  '{kb.name}' value={kb.value:.3f} [{status}]")

    if obj.type == 'ARMATURE':
        print(f"  Bones: {len(obj.data.bones)}")

print(f"\nAnimations: {len(bpy.data.actions)}")
for a in bpy.data.actions:
    print(f"  '{a.name}' [{a.frame_range[0]:.0f}-{a.frame_range[1]:.0f}]")

file_size = os.path.getsize(GLB_OUT)
print(f"\nFile size: {file_size:,} bytes ({file_size/1024/1024:.1f} MB)")
print("="*60)
print("FIX COMPLETE")
print("="*60)
