"""
03_add_armature.py — Add skeleton and weight paint the mesh.
Uses distance-based weighting (more robust than bone heat for stylized meshes).
Run: blender --background --python 03_add_armature.py
"""
import bpy
import sys
import os
import math
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import BLEND_STEP2, BLEND_STEP3, BONES, BONE_HIERARCHY

bpy.ops.wm.open_mainfile(filepath=BLEND_STEP2)

print(f"\n{'='*60}")
print(f"  ADDING ARMATURE (21 Bones + Distance Weights)")
print(f"{'='*60}")

mesh_obj = None
for obj in bpy.data.objects:
    if obj.type == 'MESH':
        mesh_obj = obj
        break

if not mesh_obj:
    print("ERROR: No mesh found!")
    sys.exit(1)

# ── Create Armature ──
arm_data = bpy.data.armatures.new('MascotArmature')
arm_data.display_type = 'OCTAHEDRAL'
arm_obj = bpy.data.objects.new('MascotRig', arm_data)
bpy.context.collection.objects.link(arm_obj)
bpy.context.view_layer.objects.active = arm_obj
arm_obj.select_set(True)

bpy.ops.object.mode_set(mode='EDIT')

edit_bones = {}
for bone_name, pos in BONES.items():
    bone = arm_data.edit_bones.new(bone_name)
    bone.head = Vector(pos)
    bone.tail = Vector((pos[0], pos[1], pos[2] + 0.1))
    edit_bones[bone_name] = bone

for parent_name, children in BONE_HIERARCHY.items():
    parent_bone = edit_bones[parent_name]
    for child_name in children:
        child_bone = edit_bones[child_name]
        child_bone.parent = parent_bone
        if len(children) == 1:
            parent_bone.tail = child_bone.head
            child_bone.use_connect = True

    if len(children) > 1:
        first_child = edit_bones[children[0]]
        parent_bone.tail = first_child.head

leaf_bones = set(BONES.keys()) - set(BONE_HIERARCHY.keys())
for leaf_name in leaf_bones:
    bone = edit_bones[leaf_name]
    if bone.parent:
        direction = (bone.head - bone.parent.head).normalized()
        bone.tail = bone.head + direction * 0.08
    else:
        bone.tail = bone.head + Vector((0, 0, 0.08))

bpy.ops.object.mode_set(mode='OBJECT')
print(f"  Armature created: {len(BONES)} bones")

# ── Parent mesh to armature ──
bpy.ops.object.select_all(action='DESELECT')
mesh_obj.select_set(True)
arm_obj.select_set(True)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.parent_set(type='ARMATURE_NAME')

print(f"  Mesh parented to armature")

# ── Distance-based weight painting ──
print(f"\n  Applying distance-based weights...")

bpy.ops.object.select_all(action='DESELECT')
mesh_obj.select_set(True)
bpy.context.view_layer.objects.active = mesh_obj

# Define influence radius per bone (larger bones get wider influence)
BONE_RADIUS = {
    'root': 0.15,
    'hips': 0.30,
    'spine': 0.30,
    'chest': 0.30,
    'neck': 0.15,
    'head': 0.50,
    'head_end': 0.0,  # skip
    'shoulder.L': 0.15, 'shoulder.R': 0.15,
    'upper_arm.L': 0.20, 'upper_arm.R': 0.20,
    'forearm.L': 0.20, 'forearm.R': 0.20,
    'hand.L': 0.15, 'hand.R': 0.15,
    'upper_leg.L': 0.20, 'upper_leg.R': 0.20,
    'lower_leg.L': 0.20, 'lower_leg.R': 0.20,
    'foot.L': 0.15, 'foot.R': 0.15,
}

# For each vertex, compute distance to each bone segment (head→tail)
# and assign weight based on inverse distance
def point_to_segment_dist(p, a, b):
    """Distance from point p to line segment a-b."""
    ab = b - a
    ab_len_sq = ab.dot(ab)
    if ab_len_sq < 1e-8:
        return (p - a).length
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab_len_sq))
    proj = a + ab * t
    return (p - proj).length

# Collect bone segments from pose
bone_segments = {}
for bone_name, pos in BONES.items():
    radius = BONE_RADIUS.get(bone_name, 0.0)
    if radius <= 0:
        continue
    # Find child to determine tail
    children = BONE_HIERARCHY.get(bone_name, [])
    if children:
        tail_pos = Vector(BONES[children[0]])
    else:
        # Leaf bone: extend slightly from parent direction
        tail_pos = Vector(pos) + Vector((0, 0, 0.08))
    bone_segments[bone_name] = (Vector(pos), tail_pos, radius)

# Compute raw weights for all vertices
print(f"  Computing weights for {len(mesh_obj.data.vertices)} vertices...")

vert_weights = {}  # {vert_idx: {bone_name: weight}}
for v in mesh_obj.data.vertices:
    weights = {}
    for bone_name, (head, tail, radius) in bone_segments.items():
        dist = point_to_segment_dist(v.co, head, tail)
        if dist < radius:
            # Smooth falloff: 1 at center, 0 at radius
            t = dist / radius
            w = (1.0 - t * t) ** 2  # Quartic falloff
            if w > 0.005:
                weights[bone_name] = w

    if not weights:
        # Assign to nearest bone
        min_dist = float('inf')
        nearest = 'hips'
        for bone_name, (head, tail, radius) in bone_segments.items():
            dist = point_to_segment_dist(v.co, head, tail)
            if dist < min_dist:
                min_dist = dist
                nearest = bone_name
        weights[nearest] = 1.0

    # Normalize
    total = sum(weights.values())
    if total > 0:
        weights = {k: v / total for k, v in weights.items()}

    # Keep top 4 (GLTF max)
    if len(weights) > 4:
        sorted_w = sorted(weights.items(), key=lambda x: -x[1])[:4]
        total = sum(w for _, w in sorted_w)
        weights = {k: v / total for k, v in sorted_w}

    vert_weights[v.index] = weights

# Create vertex groups and assign weights
for bone_name in bone_segments:
    vg = mesh_obj.vertex_groups.get(bone_name)
    if not vg:
        vg = mesh_obj.vertex_groups.new(name=bone_name)

for vi, weights in vert_weights.items():
    for bone_name, weight in weights.items():
        vg = mesh_obj.vertex_groups.get(bone_name)
        if vg:
            vg.add([vi], weight, 'REPLACE')

# Verify
print(f"\n  Vertex group assignment:")
total_assigned = 0
for vg in mesh_obj.vertex_groups:
    count = sum(1 for v in mesh_obj.data.vertices
                if any(g.group == vg.index and g.weight > 0.01
                       for g in v.groups))
    if count > 0:
        print(f"    {vg.name:<20} — {count:>6} vertices")
        total_assigned += count

print(f"\n  Total vertex assignments: {total_assigned}")
print(f"  Unique vertices with weights: {sum(1 for v in mesh_obj.data.vertices if v.groups)}")

# Save
bpy.ops.wm.save_as_mainfile(filepath=BLEND_STEP3)
print(f"\n  Saved: {BLEND_STEP3}")

print(f"\n{'='*60}")
print(f"  ARMATURE COMPLETE")
print(f"{'='*60}\n")
