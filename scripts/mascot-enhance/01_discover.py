"""
01_discover.py — Comprehensive mascot GLB discovery report.

Imports the mascot .glb and prints a structured report of everything inside:
  - Object hierarchy (types, transforms)
  - Mesh details (vert count, poly count, normals, UVs, vertex colors)
  - Armature bones (hierarchy with depth, head/tail positions, roll)
  - Shape keys / morph targets (name, vertex delta count, min/max/range)
  - Existing animations (actions, NLA strips, frame ranges, channels)
  - Materials (name, type, textures)
  - Modifiers and constraints

Run headless:
  blender --background --python 01_discover.py

Or with explicit file:
  blender --background --python 01_discover.py -- "path/to/model.glb"
"""

import bpy
import sys
import os
import math
from mathutils import Vector

# ══════════════════════════════════════════════════════════════
# CONFIG
# ══════════════════════════════════════════════════════════════

# Default path — override via CLI: blender --background --python 01_discover.py -- "path.glb"
GLB_PATH = r"D:\Claude Desktop\Personal Website\Assets\mascot.glb"

# Check CLI args (after --)
argv = sys.argv
if "--" in argv:
    custom_args = argv[argv.index("--") + 1:]
    if custom_args:
        GLB_PATH = custom_args[0]

# ══════════════════════════════════════════════════════════════
# HELPERS
# ══════════════════════════════════════════════════════════════

def fmt_vec(v, decimals=4):
    """Format a vector/tuple to fixed decimals."""
    return "[" + ", ".join(f"{x:.{decimals}f}" for x in v) + "]"

def fmt_euler(e, as_deg=True):
    """Format euler rotation."""
    if as_deg:
        return "[" + ", ".join(f"{math.degrees(x):.2f}°" for x in e) + "]"
    return fmt_vec(e)

def section(title):
    print(f"\n{'═'*64}")
    print(f"  {title}")
    print(f"{'═'*64}")

def subsection(title):
    print(f"\n  ── {title} ──")

# ══════════════════════════════════════════════════════════════
# IMPORT
# ══════════════════════════════════════════════════════════════

section("GLB IMPORT")
print(f"  File: {GLB_PATH}")

if not os.path.exists(GLB_PATH):
    print(f"  ERROR: File not found!")
    sys.exit(1)

file_size = os.path.getsize(GLB_PATH)
print(f"  Size: {file_size:,} bytes ({file_size / 1024 / 1024:.2f} MB)")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB_PATH)

print(f"  Import complete.")

# ══════════════════════════════════════════════════════════════
# SCENE OVERVIEW
# ══════════════════════════════════════════════════════════════

section("SCENE OVERVIEW")
print(f"  Objects: {len(bpy.data.objects)}")
print(f"  Meshes:  {len(bpy.data.meshes)}")
print(f"  Armatures: {len(bpy.data.armatures)}")
print(f"  Materials: {len(bpy.data.materials)}")
print(f"  Actions:   {len(bpy.data.actions)}")
print(f"  Images:    {len(bpy.data.images)}")

# ══════════════════════════════════════════════════════════════
# OBJECT HIERARCHY
# ══════════════════════════════════════════════════════════════

section("OBJECT HIERARCHY")

def print_object_tree(obj, depth=0):
    indent = "  " + "    " * depth
    loc = fmt_vec(obj.location)
    rot = fmt_euler(obj.rotation_euler)
    scl = fmt_vec(obj.scale, 3)
    print(f"{indent}├─ [{obj.type}] \"{obj.name}\"")
    print(f"{indent}│    location={loc}  rotation={rot}  scale={scl}")

    if obj.type == 'MESH':
        mesh = obj.data
        print(f"{indent}│    mesh=\"{mesh.name}\"  verts={len(mesh.vertices)}  polys={len(mesh.polygons)}  tris={sum(len(p.vertices) - 2 for p in mesh.polygons)}")
        # UV maps
        uv_names = [uv.name for uv in mesh.uv_layers]
        print(f"{indent}│    uv_layers={uv_names}")
        # Vertex colors
        vc_names = [vc.name for vc in mesh.color_attributes] if hasattr(mesh, 'color_attributes') else []
        print(f"{indent}│    color_attributes={vc_names}")
        # Vertex groups
        vg_names = [vg.name for vg in obj.vertex_groups]
        print(f"{indent}│    vertex_groups({len(vg_names)})={vg_names[:10]}{'...' if len(vg_names)>10 else ''}")
        # Modifiers
        for mod in obj.modifiers:
            extra = ""
            if mod.type == 'ARMATURE' and mod.object:
                extra = f" -> \"{mod.object.name}\""
            print(f"{indent}│    modifier: [{mod.type}] \"{mod.name}\"{extra}")
        # Parent
        if obj.parent:
            ptype = ""
            if obj.parent_type == 'BONE':
                ptype = f" bone=\"{obj.parent_bone}\""
            print(f"{indent}│    parent: \"{obj.parent.name}\" ({obj.parent_type}{ptype})")

    elif obj.type == 'ARMATURE':
        arm = obj.data
        print(f"{indent}│    armature=\"{arm.name}\"  bones={len(arm.bones)}  pose_position={arm.pose_position}")

    for child in obj.children:
        print_object_tree(child, depth + 1)

# Print root objects (no parent)
roots = [o for o in bpy.data.objects if o.parent is None]
for obj in roots:
    print_object_tree(obj)

# ══════════════════════════════════════════════════════════════
# MESH DETAILS
# ══════════════════════════════════════════════════════════════

section("MESH DETAILS")

for obj in bpy.data.objects:
    if obj.type != 'MESH':
        continue

    mesh = obj.data
    subsection(f"Mesh: \"{obj.name}\" (\"{mesh.name}\")")

    # Bounding box
    verts = [v.co for v in mesh.vertices]
    if verts:
        xs = [v.x for v in verts]
        ys = [v.y for v in verts]
        zs = [v.z for v in verts]
        print(f"    Bounds X: [{min(xs):.4f}, {max(xs):.4f}]  range={max(xs)-min(xs):.4f}")
        print(f"    Bounds Y: [{min(ys):.4f}, {max(ys):.4f}]  range={max(ys)-min(ys):.4f}")
        print(f"    Bounds Z: [{min(zs):.4f}, {max(zs):.4f}]  range={max(zs)-min(zs):.4f}")
        print(f"    Center:   {fmt_vec(((min(xs)+max(xs))/2, (min(ys)+max(ys))/2, (min(zs)+max(zs))/2))}")

    # Vertex count per material slot
    if mesh.polygons and len(obj.material_slots) > 0:
        mat_counts = {}
        for p in mesh.polygons:
            mat_idx = p.material_index
            mat_counts[mat_idx] = mat_counts.get(mat_idx, 0) + 1
        for idx, count in sorted(mat_counts.items()):
            mat_name = obj.material_slots[idx].material.name if idx < len(obj.material_slots) and obj.material_slots[idx].material else "None"
            print(f"    Material slot {idx}: \"{mat_name}\" — {count} polygons")

    # Normals
    has_custom_normals = mesh.has_custom_normals
    print(f"    Custom normals: {has_custom_normals}")

    # Topology stats
    edge_count = len(mesh.edges)
    loose_verts = sum(1 for v in mesh.vertices if not v.groups and len(v.co) > 0)
    print(f"    Edges: {edge_count}")

    # Weight distribution
    if obj.vertex_groups:
        max_groups = 0
        zero_weight = 0
        weight_sums = {}
        for v in mesh.vertices:
            grps = [(g.group, g.weight) for g in v.groups if g.weight > 0.001]
            max_groups = max(max_groups, len(grps))
            if not grps:
                zero_weight += 1
            for g_idx, g_wt in grps:
                if g_idx < len(obj.vertex_groups):
                    name = obj.vertex_groups[g_idx].name
                    weight_sums[name] = weight_sums.get(name, 0) + g_wt

        print(f"    Max bone influences/vertex: {max_groups}")
        print(f"    Unweighted vertices: {zero_weight}")
        print(f"    Top 10 vertex groups by total weight:")
        sorted_wt = sorted(weight_sums.items(), key=lambda x: -x[1])
        for name, wt in sorted_wt[:10]:
            print(f"      \"{name}\": total_weight={wt:.1f}")

# ══════════════════════════════════════════════════════════════
# SHAPE KEYS / MORPH TARGETS
# ══════════════════════════════════════════════════════════════

section("SHAPE KEYS / MORPH TARGETS")

found_shape_keys = False
for obj in bpy.data.objects:
    if obj.type != 'MESH' or not obj.data.shape_keys:
        continue
    found_shape_keys = True
    sk = obj.data.shape_keys
    subsection(f"Shape keys on \"{obj.name}\"  (ref_key=\"{sk.reference_key.name if sk.reference_key else 'None'}\")")

    basis = sk.key_blocks.get('Basis') or sk.key_blocks[0]

    for kb in sk.key_blocks:
        # Count non-zero deltas vs basis
        if kb == basis:
            print(f"    [{kb.name}]  (BASIS)  value={kb.value:.3f}  verts={len(kb.data)}")
            continue

        deltas = 0
        max_delta = 0.0
        delta_sum = Vector((0, 0, 0))
        for i in range(len(kb.data)):
            d = (kb.data[i].co - basis.data[i].co).length
            if d > 0.0001:
                deltas += 1
                max_delta = max(max_delta, d)
                delta_sum += (kb.data[i].co - basis.data[i].co)

        avg_dir = "N/A"
        if deltas > 0:
            avg = delta_sum / deltas
            # Determine dominant direction
            axes = {'X': abs(avg.x), 'Y': abs(avg.y), 'Z': abs(avg.z)}
            dom = max(axes, key=axes.get)
            sign = "+" if (avg.x if dom=='X' else avg.y if dom=='Y' else avg.z) > 0 else "-"
            avg_dir = f"{sign}{dom} (avg_delta={fmt_vec(avg)})"

        print(f"    [{kb.name}]  value={kb.value:.3f}  affected_verts={deltas}  max_delta={max_delta:.5f}  direction={avg_dir}")
        print(f"      slider_min={kb.slider_min:.2f}  slider_max={kb.slider_max:.2f}  mute={kb.mute}")

if not found_shape_keys:
    print("  (No shape keys / morph targets found)")

# ══════════════════════════════════════════════════════════════
# ARMATURE / BONES
# ══════════════════════════════════════════════════════════════

section("ARMATURE / BONES")

for obj in bpy.data.objects:
    if obj.type != 'ARMATURE':
        continue

    arm = obj.data
    subsection(f"Armature: \"{obj.name}\"  data=\"{arm.name}\"  pose_position={arm.pose_position}")

    # Print bone hierarchy
    def print_bone_tree(bone, depth=0):
        indent = "    " + "  " * depth
        head = fmt_vec(bone.head_local)
        tail = fmt_vec(bone.tail_local)
        length = bone.length
        connected = "connected" if bone.use_connect else "free"
        parent_name = bone.parent.name if bone.parent else "None"
        print(f"{indent}├─ \"{bone.name}\"")
        roll_str = f"  roll={math.degrees(bone.roll):.1f}°" if hasattr(bone, 'roll') else ""
        print(f"{indent}│    head={head}  tail={tail}  len={length:.4f}{roll_str}  {connected}")

        for child in bone.children:
            print_bone_tree(child, depth + 1)

    root_bones = [b for b in arm.bones if not b.parent]
    for bone in root_bones:
        print_bone_tree(bone)

    # Bone count summary
    print(f"\n    Total bones: {len(arm.bones)}")
    print(f"    Root bones: {[b.name for b in root_bones]}")

    # Check pose bones for constraints
    if obj.pose:
        constraints_found = False
        for pbone in obj.pose.bones:
            if pbone.constraints:
                if not constraints_found:
                    print(f"\n    Pose bone constraints:")
                    constraints_found = True
                for c in pbone.constraints:
                    print(f"      \"{pbone.name}\" -> [{c.type}] \"{c.name}\"  influence={c.influence:.2f}  mute={c.mute}")
        if not constraints_found:
            print(f"\n    Pose bone constraints: None")

# ══════════════════════════════════════════════════════════════
# ANIMATIONS
# ══════════════════════════════════════════════════════════════

section("ANIMATIONS")

if not bpy.data.actions:
    print("  (No actions found)")
else:
    for action in bpy.data.actions:
        subsection(f"Action: \"{action.name}\"")
        fr = action.frame_range
        duration = (fr[1] - fr[0]) / 24.0  # assume 24fps
        print(f"    Frame range: [{fr[0]:.0f} - {fr[1]:.0f}]  ({fr[1]-fr[0]:.0f} frames)")
        print(f"    Duration @24fps: {duration:.2f}s")
        print(f"    Use frame range: {action.use_frame_range}")

        # Group channels by bone/object
        groups = {}
        if hasattr(action, 'groups'):
            for grp in action.groups:
                groups[grp.name] = []

        # Check for fcurves (may not be directly accessible in Blender 5.0 layered actions)
        try:
            fcurves = action.fcurves
            print(f"    F-Curves: {len(fcurves)}")
            for fc in fcurves:
                path = fc.data_path
                idx = fc.array_index
                kf_count = len(fc.keyframe_points)
                # Parse bone name from data path
                bone_name = ""
                if 'pose.bones["' in path:
                    bone_name = path.split('pose.bones["')[1].split('"]')[0]
                prop = path.split('.')[-1] if '.' in path else path

                # Keyframe values
                kf_vals = [(kf.co[0], kf.co[1]) for kf in fc.keyframe_points]
                kf_str = ", ".join(f"f{int(f)}={v:.4f}" for f, v in kf_vals[:8])
                if len(kf_vals) > 8:
                    kf_str += f" ... (+{len(kf_vals)-8} more)"

                interp = fc.keyframe_points[0].interpolation if fc.keyframe_points else "N/A"

                print(f"      [{bone_name or 'object'}] {prop}[{idx}] — {kf_count} keys, interp={interp}")
                print(f"        values: {kf_str}")

                # F-curve modifiers
                for mod in fc.modifiers:
                    print(f"        modifier: [{mod.type}]  active={mod.active}")

        except (AttributeError, TypeError) as e:
            print(f"    F-Curves: Not directly accessible (Blender 5.0 layered action system)")
            print(f"    Error: {e}")

            # Try to inspect via layers
            if hasattr(action, 'layers'):
                print(f"    Layers: {len(action.layers)}")
                for i, layer in enumerate(action.layers):
                    print(f"      Layer {i}: \"{layer.name}\"")
                    if hasattr(layer, 'strips'):
                        for j, strip in enumerate(layer.strips):
                            print(f"        Strip {j}: type={strip.type if hasattr(strip, 'type') else '?'}")

# NLA Strips
subsection("NLA Strips")
nla_found = False
for obj in bpy.data.objects:
    if obj.animation_data and obj.animation_data.nla_tracks:
        for track in obj.animation_data.nla_tracks:
            nla_found = True
            print(f"    [{obj.name}] Track: \"{track.name}\"  mute={track.mute}")
            for strip in track.strips:
                print(f"      Strip: \"{strip.name}\"  action=\"{strip.action.name if strip.action else 'None'}\"")
                print(f"        frame_start={strip.frame_start:.0f}  frame_end={strip.frame_end:.0f}  blend={strip.blend_type}  extrapolation={strip.extrapolation}")

if not nla_found:
    print("    (No NLA strips found)")

# ══════════════════════════════════════════════════════════════
# MATERIALS
# ══════════════════════════════════════════════════════════════

section("MATERIALS")

for mat in bpy.data.materials:
    subsection(f"Material: \"{mat.name}\"")
    print(f"    Use nodes: {mat.use_nodes}")
    print(f"    Blend method: {mat.blend_method if hasattr(mat, 'blend_method') else 'N/A'}")
    print(f"    Backface culling: {mat.use_backface_culling}")

    if mat.use_nodes and mat.node_tree:
        for node in mat.node_tree.nodes:
            node_type = node.type
            if node_type == 'TEX_IMAGE' and node.image:
                img = node.image
                print(f"    Texture: \"{node.name}\" -> \"{img.name}\"  size={img.size[0]}x{img.size[1]}  packed={img.packed_file is not None}")
            elif node_type == 'BSDF_PRINCIPLED':
                # Print key PBR values
                inputs_to_show = ['Base Color', 'Metallic', 'Roughness', 'Emission Color', 'Emission Strength', 'Alpha']
                for inp_name in inputs_to_show:
                    inp = node.inputs.get(inp_name)
                    if inp:
                        if inp.is_linked:
                            link_from = inp.links[0].from_node.name if inp.links else "?"
                            print(f"    {inp_name}: linked <- \"{link_from}\"")
                        else:
                            val = inp.default_value
                            if hasattr(val, '__iter__'):
                                print(f"    {inp_name}: {fmt_vec(val, 3)}")
                            else:
                                print(f"    {inp_name}: {val:.3f}")

# ══════════════════════════════════════════════════════════════
# COORDINATE SPACE ANALYSIS
# ══════════════════════════════════════════════════════════════

section("COORDINATE SPACE ANALYSIS")

for obj in bpy.data.objects:
    if obj.type != 'MESH':
        continue
    mesh = obj.data
    if len(mesh.vertices) < 100:
        continue  # skip small helper meshes

    verts = [v.co for v in mesh.vertices]
    xs = [v.x for v in verts]
    ys = [v.y for v in verts]
    zs = [v.z for v in verts]

    print(f"\n  Mesh \"{obj.name}\" ({len(verts)} verts):")
    print(f"    Height axis: {'Z' if (max(zs)-min(zs)) > max(max(xs)-min(xs), max(ys)-min(ys)) else 'Y' if (max(ys)-min(ys)) > (max(xs)-min(xs)) else 'X'}")
    print(f"    Widest axis: {'X' if (max(xs)-min(xs)) > max(max(ys)-min(ys), max(zs)-min(zs)) else 'Y' if (max(ys)-min(ys)) > (max(zs)-min(zs)) else 'Z'}")
    print(f"    Depth axis:  {'Y' if (max(ys)-min(ys)) < min(max(xs)-min(xs), max(zs)-min(zs)) else 'X' if (max(xs)-min(xs)) < (max(zs)-min(zs)) else 'Z'}")

    # Face detection: where is the "front"?
    # Check vertex density by quadrant
    front_y_neg = sum(1 for v in verts if v.y < 0)  # -Y = front in Blender
    front_y_pos = sum(1 for v in verts if v.y > 0)
    print(f"    Verts Y<0 (front?): {front_y_neg}  Y>0 (back?): {front_y_pos}")

    # Upper half vs lower half
    mid_z = (min(zs) + max(zs)) / 2
    upper = sum(1 for v in verts if v.z > mid_z)
    lower = sum(1 for v in verts if v.z <= mid_z)
    print(f"    Verts upper half: {upper}  lower half: {lower}")

# ══════════════════════════════════════════════════════════════
# SUMMARY FOR ANIMATION SCRIPT
# ══════════════════════════════════════════════════════════════

section("SUMMARY FOR ANIMATION SCRIPT")

# Bones available
arm_obj = None
bone_names = []
for obj in bpy.data.objects:
    if obj.type == 'ARMATURE':
        arm_obj = obj
        bone_names = [b.name for b in obj.data.bones]
        break

print(f"  Has armature: {'YES — ' + str(len(bone_names)) + ' bones' if arm_obj else 'NO'}")
if bone_names:
    print(f"  Bone names: {bone_names}")

# Shape keys available
sk_names = []
sk_mesh = None
for obj in bpy.data.objects:
    if obj.type == 'MESH' and obj.data.shape_keys:
        sk_mesh = obj
        sk_names = [kb.name for kb in obj.data.shape_keys.key_blocks if kb.name != 'Basis']
        break

print(f"  Has shape keys: {'YES — ' + str(len(sk_names)) + ' keys' if sk_names else 'NO'}")
if sk_names:
    print(f"  Shape key names: {sk_names}")

# Existing animations
anim_names = [a.name for a in bpy.data.actions]
print(f"  Existing animations: {anim_names if anim_names else 'None'}")

# Capabilities
print(f"\n  Animation capabilities:")
print(f"    Skeletal (bone) animation: {'YES' if arm_obj else 'NO — need to create armature first'}")
print(f"    Facial expressions (morph): {'YES' if sk_names else 'NO — need to create shape keys first'}")
print(f"    Object-level transforms: YES (always available)")

print(f"\n{'═'*64}")
print(f"  DISCOVERY COMPLETE")
print(f"{'═'*64}\n")
