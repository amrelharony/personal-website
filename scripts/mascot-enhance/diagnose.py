"""Diagnose deformation in the enhanced mascot.glb vs the original."""
import bpy
import sys
import os
import math

BLENDER = r"C:\Program Files\Blender Foundation\Blender 5.0\blender.exe"
BASE = r"D:\Claude Desktop\Personal Website"

# Load the ENHANCED mascot
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(BASE, "Assets", "mascot.glb"))

print("\n" + "="*60)
print("ENHANCED MASCOT DIAGNOSTIC")
print("="*60)

# Check all objects
for obj in bpy.data.objects:
    print(f"\nObject: '{obj.name}' type={obj.type}")
    if obj.type == 'MESH':
        mesh = obj.data
        print(f"  Vertices: {len(mesh.vertices)}")
        print(f"  Polygons: {len(mesh.polygons)}")

        # Check shape keys
        if mesh.shape_keys:
            print(f"  Shape Keys: {len(mesh.shape_keys.key_blocks)}")
            for sk in mesh.shape_keys.key_blocks:
                print(f"    '{sk.name}' value={sk.value:.3f}")
                # Check if any shape key has non-zero value (would cause deformation at rest)
                if sk.name != 'Basis' and sk.value != 0.0:
                    print(f"    *** WARNING: Non-zero rest value! This causes deformation!")
        else:
            print(f"  Shape Keys: None")

        # Check vertex groups (bone weights)
        print(f"  Vertex Groups: {len(obj.vertex_groups)}")

        # Check modifiers
        for mod in obj.modifiers:
            print(f"  Modifier: '{mod.name}' type={mod.type}")
            if mod.type == 'ARMATURE':
                print(f"    Armature object: {mod.object}")

        # Check if mesh has an armature parent
        if obj.parent:
            print(f"  Parent: '{obj.parent.name}' type={obj.parent.type}")

        # Analyze vertex positions for anomalies
        xs = [v.co.x for v in mesh.vertices]
        ys = [v.co.y for v in mesh.vertices]
        zs = [v.co.z for v in mesh.vertices]
        print(f"  Bounds X: [{min(xs):.4f}, {max(xs):.4f}]")
        print(f"  Bounds Y: [{min(ys):.4f}, {max(ys):.4f}]")
        print(f"  Bounds Z: [{min(zs):.4f}, {max(zs):.4f}]")

        # Check for vertices at extreme positions (deformation indicator)
        outliers = 0
        for v in mesh.vertices:
            if abs(v.co.x) > 1.5 or abs(v.co.y) > 1.5 or abs(v.co.z) > 1.5:
                outliers += 1
        if outliers > 0:
            print(f"  *** WARNING: {outliers} vertices beyond ±1.5 range!")

        # Check weight distribution
        zero_weight_verts = 0
        max_groups_per_vert = 0
        for v in mesh.vertices:
            groups = [g for g in v.groups if g.weight > 0.001]
            if len(groups) == 0:
                zero_weight_verts += 1
            max_groups_per_vert = max(max_groups_per_vert, len(groups))
        print(f"  Unweighted vertices: {zero_weight_verts}")
        print(f"  Max groups per vertex: {max_groups_per_vert}")

    elif obj.type == 'ARMATURE':
        arm = obj.data
        print(f"  Bones: {len(arm.bones)}")
        for bone in arm.bones:
            print(f"    '{bone.name}' head={[round(x,4) for x in bone.head_local]} tail={[round(x,4) for x in bone.tail_local]}")

        # Check if armature is in rest pose
        print(f"  Pose position: {arm.pose_position}")

# Check animations
print(f"\nAnimations: {len(bpy.data.actions)}")
for action in bpy.data.actions:
    print(f"  '{action.name}' range=[{action.frame_range[0]:.0f}-{action.frame_range[1]:.0f}]")

print("\n" + "="*60)
print("DIAGNOSTIC COMPLETE")
print("="*60)
