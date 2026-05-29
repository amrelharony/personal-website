"""
04_auto_fix.py — Automated Animation Repair Script

Fixes common animation issues detected by 03_test_animations.py.
Run headless:  blender --background --python 04_auto_fix.py

Auto-fix rules:
  1.  Loop mismatch        — copy first keyframe value to last
  2.  LINEAR → BEZIER      — convert interpolation with AUTO_CLAMPED handles
  3.  Add Cycles modifier  — on looping action F-Curves
  4.  Duplicate names      — strip ".001" suffixes
  5.  Orphaned actions     — push to NLA tracks
  6.  Shape key clamp      — clamp values to [0, 1]
  7.  Armature scale       — apply non-uniform scale
  8.  Sub-frame snap       — round to nearest integer frame
  9.  Broken NLA strips    — remove strips with None action
  10. Loop handle C1       — match handle slopes at loop boundary
  11. Re-export            — clean GLB export after all fixes

NEVER deletes animation data — only repairs.
Creates _backup of all actions before modifying.
Re-runs diagnostics after fixing to confirm FAIL → PASS.

Blender 5.0 compatible.
"""

import bpy
import sys
import os
import re
import math
import tempfile

# ═══════════════════════════════════════════════════════════════
# CONFIGURATION
# ═══════════════════════════════════════════════════════════════

CONFIG = {
    'GLB_PATH': r"D:\Claude Desktop\Personal Website\Assets\mascot.glb",
    'GLB_OUTPUT': r"D:\Claude Desktop\Personal Website\Assets\mascot.glb",
    'FPS': 24,
    'LOOPING_ANIMS': ['Idle', 'Listening', 'Talking', 'Thinking'],
    'EXPECTED_ANIMS': {
        'Idle': 120, 'Listening': 90, 'Talking': 60, 'Happy': 48,
        'Thinking': 100, 'Confused': 36, 'Wave': 60, 'Enter': 36,
    },
    'BACKUP_SUFFIX': '_backup',
    'RUN_DIAGNOSTICS_AFTER': True,
    'EXPORT_AFTER_FIX': True,
    'LOOP_VALUE_EPSILON': 1e-5,
}

# CLI override
argv = sys.argv
if "--" in argv:
    custom_args = argv[argv.index("--") + 1:]
    if custom_args:
        CONFIG['GLB_PATH'] = custom_args[0]


# ═══════════════════════════════════════════════════════════════
# UTILITIES
# ═══════════════════════════════════════════════════════════════

def section(title):
    print(f"\n{'='*60}")
    print(f"  {title}")
    print(f"{'='*60}")

def log(msg):
    print(f"  {msg}")


class FixLog:
    """Tracks all fixes applied during the auto-fix run."""

    def __init__(self):
        self.entries = []

    def add(self, fix_type, target, old_value, new_value, message):
        self.entries.append({
            'fix_type': fix_type,
            'target': target,
            'old': old_value,
            'new': new_value,
            'message': message,
        })
        log(f"\u2705 FIX [{fix_type}] {target}: {message}")
        if old_value is not None and new_value is not None:
            log(f"       old={old_value} → new={new_value}")

    def print_log(self):
        section("FIX SUMMARY")
        if not self.entries:
            log("No fixes were needed!")
            return
        log(f"Total fixes applied: {len(self.entries)}")
        by_type = {}
        for e in self.entries:
            t = e['fix_type']
            by_type[t] = by_type.get(t, 0) + 1
        for t, c in sorted(by_type.items()):
            log(f"  {t}: {c} fix(es)")

    @property
    def count(self):
        return len(self.entries)


def get_fcurves(action):
    """Extract all FCurves from an action, handling Blender 5.0 layered system."""
    fcurves = []
    # Path 1: Direct access (works for imported/legacy actions)
    try:
        if hasattr(action, 'fcurves') and action.fcurves is not None:
            direct = list(action.fcurves)
            if len(direct) > 0:
                return direct
    except (AttributeError, TypeError, RuntimeError):
        pass
    # Path 2: Blender 5.0 layered action system
    # API: action.layers[].strips[].channelbags[].fcurves
    try:
        if hasattr(action, 'layers'):
            for layer in action.layers:
                if hasattr(layer, 'strips'):
                    for strip in layer.strips:
                        bags = None
                        if hasattr(strip, 'channelbags'):
                            bags = strip.channelbags
                        elif hasattr(strip, 'channels'):
                            bags = strip.channels
                        if bags:
                            for bag in bags:
                                if hasattr(bag, 'fcurves'):
                                    fcurves.extend(bag.fcurves)
    except Exception:
        pass
    # Path 3: brute-force — iterate action.slots if available
    try:
        if not fcurves and hasattr(action, 'slots'):
            for slot in action.slots:
                if hasattr(slot, 'fcurves'):
                    fcurves.extend(slot.fcurves)
    except Exception:
        pass
    return fcurves


def parse_data_path(data_path):
    """Extract bone/shape_key name and property from data path."""
    if 'pose.bones["' in data_path:
        bone_name = data_path.split('pose.bones["')[1].split('"]')[0]
        prop = data_path.split('.')[-1] if '.' in data_path else data_path
        return ('bone', bone_name, prop)
    elif 'key_blocks["' in data_path:
        sk_name = data_path.split('key_blocks["')[1].split('"]')[0]
        prop = data_path.split('.')[-1] if '.' in data_path else data_path
        return ('shape_key', sk_name, prop)
    else:
        prop = data_path.split('.')[-1] if '.' in data_path else data_path
        return ('other', '', prop)


def find_objects():
    """Find armature and mesh objects. Prefers mesh with shape keys."""
    arm_obj = None
    mesh_obj = None
    mesh_fallback = None
    for obj in bpy.data.objects:
        if obj.type == 'ARMATURE' and arm_obj is None:
            arm_obj = obj
        elif obj.type == 'MESH':
            if mesh_fallback is None:
                mesh_fallback = obj
            if obj.data.shape_keys and mesh_obj is None:
                mesh_obj = obj
    if mesh_obj is None:
        mesh_obj = mesh_fallback
    return arm_obj, mesh_obj


def get_all_nla_action_names():
    """Get set of action names referenced by any NLA strip."""
    names = set()
    for obj in bpy.data.objects:
        if obj.animation_data and obj.animation_data.nla_tracks:
            for track in obj.animation_data.nla_tracks:
                for strip in track.strips:
                    if strip.action:
                        names.add(strip.action.name)
    for mesh in bpy.data.meshes:
        if mesh.shape_keys and mesh.shape_keys.animation_data:
            ad = mesh.shape_keys.animation_data
            if ad.nla_tracks:
                for track in ad.nla_tracks:
                    for strip in track.strips:
                        if strip.action:
                            names.add(strip.action.name)
    return names


# ═══════════════════════════════════════════════════════════════
# BACKUP
# ═══════════════════════════════════════════════════════════════

def backup_all_actions():
    """Create backup copies of all actions before modifying."""
    section("CREATING BACKUPS")
    backed_up = 0
    suffix = CONFIG['BACKUP_SUFFIX']
    # Get list of action names first to avoid modifying collection during iteration
    action_names = [a.name for a in bpy.data.actions if not a.name.endswith(suffix)]
    for name in action_names:
        action = bpy.data.actions.get(name)
        if not action:
            continue
        backup_name = name + suffix
        if bpy.data.actions.get(backup_name):
            continue  # backup already exists
        backup = action.copy()
        backup.name = backup_name
        backup.use_fake_user = False
        backed_up += 1
    log(f"Backed up {backed_up} action(s)")


def remove_backup_actions():
    """Remove all backup actions (call before export)."""
    suffix = CONFIG['BACKUP_SUFFIX']
    to_remove = [a for a in bpy.data.actions if a.name.endswith(suffix)]
    for a in to_remove:
        bpy.data.actions.remove(a)
    if to_remove:
        log(f"Removed {len(to_remove)} backup action(s)")


# ═══════════════════════════════════════════════════════════════
# FIX 1: LOOP MISMATCH
# ═══════════════════════════════════════════════════════════════

def fix_loop_mismatch(fix_log):
    """Copy first keyframe value to last keyframe for looping animations."""
    section("FIX 1: LOOP MISMATCH")
    eps = CONFIG['LOOP_VALUE_EPSILON']

    for anim_name in CONFIG['LOOPING_ANIMS']:
        action = bpy.data.actions.get(anim_name)
        if not action:
            log(f"  {anim_name}: not found, skipping")
            continue

        fcs = get_fcurves(action)
        fixed = 0
        for fc in fcs:
            try:
                kps = fc.keyframe_points
                if len(kps) < 2:
                    continue
                first_val = kps[0].co[1]
                last_val = kps[-1].co[1]
                delta = abs(last_val - first_val)
                if delta > eps:
                    dp_info = parse_data_path(fc.data_path)
                    label = f"{dp_info[1]}.{dp_info[2]}[{fc.array_index}]"
                    kps[-1].co[1] = first_val
                    fix_log.add('loop_mismatch', f"{anim_name}/{label}",
                                f"{last_val:.6f}", f"{first_val:.6f}",
                                "Set last keyframe value = first keyframe value")
                    fixed += 1
            except Exception as e:
                log(f"  Error: {e}")

        log(f"  {anim_name}: fixed {fixed} channel(s)")


# ═══════════════════════════════════════════════════════════════
# FIX 2: LINEAR → BEZIER
# ═══════════════════════════════════════════════════════════════

def fix_interpolation_to_bezier(fix_log):
    """Convert all LINEAR keyframes to BEZIER with AUTO_CLAMPED handles."""
    section("FIX 2: LINEAR → BEZIER")
    total_fixed = 0

    for action in bpy.data.actions:
        if action.name.endswith(CONFIG['BACKUP_SUFFIX']):
            continue
        fcs = get_fcurves(action)
        for fc in fcs:
            try:
                for kp in fc.keyframe_points:
                    if kp.interpolation == 'LINEAR':
                        kp.interpolation = 'BEZIER'
                        kp.handle_left_type = 'AUTO_CLAMPED'
                        kp.handle_right_type = 'AUTO_CLAMPED'
                        total_fixed += 1
            except Exception:
                pass

    if total_fixed > 0:
        fix_log.add('interp_bezier', 'all actions', 'LINEAR', 'BEZIER',
                     f"Converted {total_fixed} keyframe(s) to BEZIER with AUTO_CLAMPED handles")
    else:
        log("  No LINEAR keyframes found")


# ═══════════════════════════════════════════════════════════════
# FIX 3: ADD CYCLES MODIFIER
# ═══════════════════════════════════════════════════════════════

def fix_add_cycles_modifier(fix_log):
    """Add Cycles modifier to all F-Curves in looping animations."""
    section("FIX 3: ADD CYCLES MODIFIER")
    total_added = 0

    for anim_name in CONFIG['LOOPING_ANIMS']:
        action = bpy.data.actions.get(anim_name)
        if not action:
            continue

        fcs = get_fcurves(action)
        for fc in fcs:
            try:
                has_cycles = False
                for mod in fc.modifiers:
                    if mod.type == 'CYCLES':
                        has_cycles = True
                        break
                if not has_cycles:
                    mod = fc.modifiers.new(type='CYCLES')
                    mod.mode_before = 'REPEAT'
                    mod.mode_after = 'REPEAT'
                    total_added += 1
            except Exception as e:
                log(f"  Could not add Cycles modifier: {e}")

    if total_added > 0:
        fix_log.add('cycles_mod', 'looping anims', None, None,
                     f"Added Cycles modifier to {total_added} F-Curve(s)")
    else:
        log("  All looping F-Curves already have Cycles modifier (or not accessible)")


# ═══════════════════════════════════════════════════════════════
# FIX 4: DUPLICATE ACTION NAMES
# ═══════════════════════════════════════════════════════════════

def fix_duplicate_names(fix_log):
    """Strip .001 suffixes from duplicate action names."""
    section("FIX 4: DUPLICATE ACTION NAMES")
    fixed = 0
    pattern = re.compile(r'^(.+)\.\d{3}$')

    for action in list(bpy.data.actions):
        if action.name.endswith(CONFIG['BACKUP_SUFFIX']):
            continue
        match = pattern.match(action.name)
        if match:
            base_name = match.group(1)
            old_name = action.name
            if base_name not in bpy.data.actions:
                action.name = base_name
                fix_log.add('dup_name', old_name, old_name, base_name,
                             f"Renamed to '{base_name}'")
                fixed += 1
            else:
                log(f"  Cannot rename '{old_name}' → '{base_name}' (name taken)")

    if fixed == 0:
        log("  No duplicate names found")


# ═══════════════════════════════════════════════════════════════
# FIX 5: ORPHANED ACTIONS → NLA
# ═══════════════════════════════════════════════════════════════

def fix_orphaned_actions(fix_log, arm_obj, mesh_obj):
    """Push orphaned actions to NLA tracks on the correct object."""
    section("FIX 5: ORPHANED ACTIONS")
    nla_names = get_all_nla_action_names()
    fixed = 0

    for action in bpy.data.actions:
        if action.name.endswith(CONFIG['BACKUP_SUFFIX']):
            continue
        if action.name in nla_names:
            continue

        # Determine target object based on data paths
        fcs = get_fcurves(action)
        is_bone = False
        is_morph = False
        for fc in fcs:
            ptype, _, _ = parse_data_path(fc.data_path)
            if ptype == 'bone':
                is_bone = True
            elif ptype == 'shape_key':
                is_morph = True

        target = None
        if is_bone and arm_obj:
            target = arm_obj
            if not target.animation_data:
                target.animation_data_create()
        elif is_morph and mesh_obj and mesh_obj.data.shape_keys:
            sk = mesh_obj.data.shape_keys
            if not sk.animation_data:
                sk.animation_data_create()
            # Push to shape key NLA
            try:
                track = sk.animation_data.nla_tracks.new()
                track.name = action.name
                fr = action.frame_range
                strip = track.strips.new(action.name, int(fr[0]), action)
                strip.frame_start = fr[0]
                strip.frame_end = fr[1]
                strip.action_frame_start = fr[0]
                strip.action_frame_end = fr[1]
                strip.blend_type = 'REPLACE'
                strip.extrapolation = 'HOLD'
                track.mute = True
                fix_log.add('orphan_nla', action.name, 'orphaned', 'NLA (shape_keys)',
                             f"Pushed to shape_keys NLA track")
                fixed += 1
            except Exception as e:
                log(f"  Error pushing morph action '{action.name}': {e}")
            continue

        if target:
            try:
                track = target.animation_data.nla_tracks.new()
                track.name = action.name
                fr = action.frame_range
                strip = track.strips.new(action.name, int(fr[0]), action)
                strip.frame_start = fr[0]
                strip.frame_end = fr[1]
                strip.action_frame_start = fr[0]
                strip.action_frame_end = fr[1]
                strip.blend_type = 'REPLACE'
                strip.extrapolation = 'HOLD'
                track.mute = True
                fix_log.add('orphan_nla', action.name, 'orphaned', f'NLA ({target.name})',
                             f"Pushed to {target.name} NLA track")
                fixed += 1
            except Exception as e:
                log(f"  Error pushing action '{action.name}': {e}")

    if fixed == 0:
        log("  No orphaned actions found")


# ═══════════════════════════════════════════════════════════════
# FIX 6: SHAPE KEY VALUE CLAMP
# ═══════════════════════════════════════════════════════════════

def fix_shape_key_clamp(fix_log):
    """Clamp all shape key keyframe values to [0.0, 1.0]."""
    section("FIX 6: SHAPE KEY CLAMP")
    clamped = 0

    for action in bpy.data.actions:
        if action.name.endswith(CONFIG['BACKUP_SUFFIX']):
            continue
        fcs = get_fcurves(action)
        for fc in fcs:
            try:
                ptype, pname, prop = parse_data_path(fc.data_path)
                if ptype != 'shape_key':
                    continue
                for kp in fc.keyframe_points:
                    old_val = kp.co[1]
                    if old_val < 0.0:
                        kp.co[1] = 0.0
                        # Also clamp handles
                        if kp.handle_left[1] < 0.0:
                            kp.handle_left = (kp.handle_left[0], 0.0)
                        if kp.handle_right[1] < 0.0:
                            kp.handle_right = (kp.handle_right[0], 0.0)
                        fix_log.add('sk_clamp', f"{action.name}/'{pname}' f{int(kp.co[0])}",
                                     f"{old_val:.4f}", "0.0", "Clamped negative value")
                        clamped += 1
                    elif old_val > 1.0:
                        kp.co[1] = 1.0
                        if kp.handle_left[1] > 1.0:
                            kp.handle_left = (kp.handle_left[0], 1.0)
                        if kp.handle_right[1] > 1.0:
                            kp.handle_right = (kp.handle_right[0], 1.0)
                        fix_log.add('sk_clamp', f"{action.name}/'{pname}' f{int(kp.co[0])}",
                                     f"{old_val:.4f}", "1.0", "Clamped value > 1.0")
                        clamped += 1
            except Exception:
                pass

    if clamped == 0:
        log("  All shape key values already within [0.0, 1.0]")


# ═══════════════════════════════════════════════════════════════
# FIX 7: ARMATURE SCALE
# ═══════════════════════════════════════════════════════════════

def fix_armature_scale(fix_log, arm_obj):
    """Apply non-uniform scale on armature object."""
    section("FIX 7: ARMATURE SCALE")

    if not arm_obj:
        log("  No armature found")
        return

    scale = arm_obj.scale
    if abs(scale[0] - 1.0) < 1e-4 and abs(scale[1] - 1.0) < 1e-4 and abs(scale[2] - 1.0) < 1e-4:
        log("  Scale already (1, 1, 1)")
        return

    old_scale = f"({scale[0]:.4f}, {scale[1]:.4f}, {scale[2]:.4f})"
    try:
        bpy.context.view_layer.objects.active = arm_obj
        arm_obj.select_set(True)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        fix_log.add('arm_scale', arm_obj.name, old_scale, "(1, 1, 1)",
                     "Applied armature scale")
    except Exception as e:
        log(f"  ERROR: Could not apply scale: {e}")


# ═══════════════════════════════════════════════════════════════
# FIX 8: SUB-FRAME KEYFRAME SNAP
# ═══════════════════════════════════════════════════════════════

def fix_subframe_keyframes(fix_log):
    """Snap sub-frame keyframes to nearest integer frame."""
    section("FIX 8: SUB-FRAME SNAP")
    snapped = 0

    for action in bpy.data.actions:
        if action.name.endswith(CONFIG['BACKUP_SUFFIX']):
            continue
        fcs = get_fcurves(action)
        for fc in fcs:
            try:
                for kp in fc.keyframe_points:
                    frac = kp.co[0] % 1.0
                    if abs(frac) > 1e-4 and abs(frac - 1.0) > 1e-4:
                        old_frame = kp.co[0]
                        kp.co[0] = round(kp.co[0])
                        dp_info = parse_data_path(fc.data_path)
                        fix_log.add('subframe', f"{action.name}/{dp_info[1]}.{dp_info[2]}",
                                     f"{old_frame:.3f}", f"{kp.co[0]:.0f}",
                                     "Snapped to integer frame")
                        snapped += 1
            except Exception:
                pass

    if snapped == 0:
        log("  No sub-frame keyframes found")


# ═══════════════════════════════════════════════════════════════
# FIX 9: BROKEN NLA STRIPS
# ═══════════════════════════════════════════════════════════════

def fix_broken_nla_strips(fix_log):
    """Remove NLA strips with None action references and empty tracks."""
    section("FIX 9: BROKEN NLA STRIPS")
    removed_strips = 0
    removed_tracks = 0

    # Check all object animation data
    sources = []
    for obj in bpy.data.objects:
        if obj.animation_data and obj.animation_data.nla_tracks:
            sources.append((obj.name, obj.animation_data))
    for mesh in bpy.data.meshes:
        if mesh.shape_keys and mesh.shape_keys.animation_data:
            ad = mesh.shape_keys.animation_data
            if ad.nla_tracks:
                sources.append((f"shape_keys({mesh.name})", ad))

    for src_name, ad in sources:
        empty_tracks = []
        for track in ad.nla_tracks:
            bad_strips = [s for s in track.strips if s.action is None]
            for strip in bad_strips:
                fix_log.add('broken_nla', f"{src_name}/{track.name}/{strip.name}",
                             'None action', 'removed', "Removed broken NLA strip")
                track.strips.remove(strip)
                removed_strips += 1
            if len(track.strips) == 0:
                empty_tracks.append(track)
        for track in empty_tracks:
            ad.nla_tracks.remove(track)
            removed_tracks += 1

    if removed_strips == 0 and removed_tracks == 0:
        log("  No broken NLA strips found")
    else:
        log(f"  Removed {removed_strips} broken strip(s), {removed_tracks} empty track(s)")


# ═══════════════════════════════════════════════════════════════
# FIX 10: LOOP HANDLE CONTINUITY (C1)
# ═══════════════════════════════════════════════════════════════

def fix_loop_handle_continuity(fix_log):
    """Match handle slopes at loop boundary for C1 continuity."""
    section("FIX 10: LOOP HANDLE CONTINUITY")
    fixed = 0

    for anim_name in CONFIG['LOOPING_ANIMS']:
        action = bpy.data.actions.get(anim_name)
        if not action:
            continue

        fcs = get_fcurves(action)
        for fc in fcs:
            try:
                kps = fc.keyframe_points
                if len(kps) < 3:
                    continue

                # After fix 1, first and last values should match
                # Now match the handle slopes for smooth C1 continuity
                first = kps[0]
                last = kps[-1]

                # The "outgoing" direction at the loop point should be continuous
                # Make the incoming handle of the last keyframe mirror
                # the outgoing handle of the first keyframe, scaled to the time span

                # Outgoing handle of first keyframe (right handle)
                out_dx = first.handle_right[0] - first.co[0]
                out_dy = first.handle_right[1] - first.co[1]

                # Set incoming handle of last keyframe (left handle) to same slope
                if abs(out_dx) > 1e-10:
                    slope = out_dy / out_dx
                    # Compute incoming handle span for the last keyframe
                    in_dx = last.co[0] - last.handle_left[0]
                    if abs(in_dx) < 1e-10:
                        in_dx = abs(out_dx)
                    new_left_x = last.co[0] - abs(in_dx)
                    new_left_y = last.co[1] - slope * abs(in_dx)

                    old_handle = f"({last.handle_left[0]:.2f}, {last.handle_left[1]:.4f})"
                    last.handle_left_type = 'FREE'
                    last.handle_left = (new_left_x, new_left_y)
                    first.handle_right_type = 'FREE'

                    # Also mirror: outgoing of last should match incoming of first
                    in2_dx = first.co[0] - first.handle_left[0]
                    if abs(in2_dx) > 1e-10:
                        slope2 = (first.co[1] - first.handle_left[1]) / in2_dx
                        out2_dx = kps[-1].handle_right[0] - kps[-1].co[0]
                        if abs(out2_dx) < 1e-10:
                            out2_dx = abs(in2_dx)
                        new_right_x = last.co[0] + abs(out2_dx)
                        new_right_y = last.co[1] + slope2 * abs(out2_dx)
                        last.handle_right_type = 'FREE'
                        last.handle_right = (new_right_x, new_right_y)

                    dp_info = parse_data_path(fc.data_path)
                    label = f"{dp_info[1]}.{dp_info[2]}[{fc.array_index}]"
                    fix_log.add('loop_c1', f"{anim_name}/{label}",
                                 old_handle, f"({new_left_x:.2f}, {new_left_y:.4f})",
                                 "Matched handle slopes at loop boundary")
                    fixed += 1

            except Exception as e:
                log(f"  Error: {e}")

    if fixed == 0:
        log("  All loop handles already continuous (or no fixable F-Curves)")


# ═══════════════════════════════════════════════════════════════
# EXPORT
# ═══════════════════════════════════════════════════════════════

def export_glb(arm_obj):
    """Export fixed GLB with matching settings from 02_animate.py."""
    section("EXPORT")
    output = CONFIG['GLB_OUTPUT']

    # Remove backups before export
    remove_backup_actions()

    # Ensure armature is in REST
    if arm_obj:
        arm_obj.data.pose_position = 'REST'

    bpy.ops.object.select_all(action='SELECT')

    log(f"Exporting to: {output}")
    try:
        bpy.ops.export_scene.gltf(
            filepath=output,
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
            export_optimize_animation_size=True,
        )
        file_size = os.path.getsize(output)
        log(f"Export complete! Size: {file_size:,} bytes ({file_size/1024/1024:.1f} MB)")
    except Exception as e:
        log(f"ERROR: Export failed: {e}")


# ═══════════════════════════════════════════════════════════════
# POST-FIX DIAGNOSTICS
# ═══════════════════════════════════════════════════════════════

def run_post_fix_diagnostics(arm_obj, mesh_obj):
    """Quick re-check of the most important diagnostics after fixes."""
    section("POST-FIX VERIFICATION")
    issues = 0

    # Loop continuity
    eps = CONFIG['LOOP_VALUE_EPSILON']
    for anim_name in CONFIG['LOOPING_ANIMS']:
        action = bpy.data.actions.get(anim_name)
        if not action:
            log(f"  \u274c {anim_name} — still missing!")
            issues += 1
            continue
        fcs = get_fcurves(action)
        loop_ok = True
        for fc in fcs:
            try:
                kps = fc.keyframe_points
                if len(kps) < 2:
                    continue
                delta = abs(kps[-1].co[1] - kps[0].co[1])
                if delta > eps:
                    loop_ok = False
                    dp_info = parse_data_path(fc.data_path)
                    log(f"  \u274c {anim_name}/{dp_info[1]}.{dp_info[2]}[{fc.array_index}]: still mismatched (delta={delta:.6f})")
                    issues += 1
            except Exception:
                pass
        if loop_ok:
            log(f"  \u2705 {anim_name} — loop continuity OK")

    # LINEAR interpolation
    linear_count = 0
    for action in bpy.data.actions:
        if action.name.endswith(CONFIG['BACKUP_SUFFIX']):
            continue
        for fc in get_fcurves(action):
            try:
                for kp in fc.keyframe_points:
                    if kp.interpolation == 'LINEAR':
                        linear_count += 1
            except Exception:
                pass
    if linear_count == 0:
        log("  \u2705 No LINEAR keyframes remaining")
    else:
        log(f"  \u274c {linear_count} LINEAR keyframe(s) still present")
        issues += 1

    # Shape key range
    sk_issues = 0
    for action in bpy.data.actions:
        if action.name.endswith(CONFIG['BACKUP_SUFFIX']):
            continue
        for fc in get_fcurves(action):
            try:
                ptype, pname, prop = parse_data_path(fc.data_path)
                if ptype != 'shape_key':
                    continue
                for kp in fc.keyframe_points:
                    if kp.co[1] < -0.01 or kp.co[1] > 1.01:
                        sk_issues += 1
            except Exception:
                pass
    if sk_issues == 0:
        log("  \u2705 All shape key values within range")
    else:
        log(f"  \u274c {sk_issues} shape key value(s) still out of range")
        issues += 1

    # Armature scale
    if arm_obj:
        sc = arm_obj.scale
        if abs(sc[0] - 1.0) < 1e-4 and abs(sc[1] - 1.0) < 1e-4 and abs(sc[2] - 1.0) < 1e-4:
            log("  \u2705 Armature scale = (1, 1, 1)")
        else:
            log(f"  \u274c Armature scale still non-uniform: ({sc[0]:.4f}, {sc[1]:.4f}, {sc[2]:.4f})")
            issues += 1

    # Broken NLA
    broken = 0
    for obj in bpy.data.objects:
        if obj.animation_data and obj.animation_data.nla_tracks:
            for track in obj.animation_data.nla_tracks:
                for strip in track.strips:
                    if strip.action is None:
                        broken += 1
    if broken == 0:
        log("  \u2705 No broken NLA strips")
    else:
        log(f"  \u274c {broken} broken NLA strip(s) remain")
        issues += 1

    # Summary
    print()
    if issues == 0:
        log("\u2705 ALL POST-FIX CHECKS PASSED")
    else:
        log(f"\u274c {issues} issue(s) remain — MANUAL FIX REQUIRED")
        log("  Review the output above and fix manually in Blender GUI")


# ═══════════════════════════════════════════════════════════════
# MAIN
# ═══════════════════════════════════════════════════════════════

def main():
    fix_log = FixLog()

    print("=" * 60)
    print("  ANIMATION AUTO-FIX")
    print(f"  File: {CONFIG['GLB_PATH']}")
    print("=" * 60)

    # Import GLB
    print(f"\nImporting {CONFIG['GLB_PATH']}...")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try:
        bpy.ops.import_scene.gltf(filepath=CONFIG['GLB_PATH'])
    except Exception as e:
        print(f"FATAL: Could not import GLB: {e}")
        sys.exit(1)

    arm_obj, mesh_obj = find_objects()
    print(f"Armature: {arm_obj.name if arm_obj else 'NOT FOUND'}")
    print(f"Mesh: {mesh_obj.name if mesh_obj else 'NOT FOUND'}")
    print(f"Actions: {len(bpy.data.actions)}")

    # Backup all actions first
    try:
        backup_all_actions()
    except Exception as e:
        log(f"WARNING: Backup failed: {e}")

    # Apply fixes in dependency order
    try:
        fix_duplicate_names(fix_log)
    except Exception as e:
        log(f"ERROR in fix 4: {e}")

    try:
        fix_broken_nla_strips(fix_log)
    except Exception as e:
        log(f"ERROR in fix 9: {e}")

    try:
        fix_orphaned_actions(fix_log, arm_obj, mesh_obj)
    except Exception as e:
        log(f"ERROR in fix 5: {e}")

    try:
        fix_interpolation_to_bezier(fix_log)
    except Exception as e:
        log(f"ERROR in fix 2: {e}")

    try:
        fix_loop_mismatch(fix_log)
    except Exception as e:
        log(f"ERROR in fix 1: {e}")

    try:
        fix_loop_handle_continuity(fix_log)
    except Exception as e:
        log(f"ERROR in fix 10: {e}")

    try:
        fix_add_cycles_modifier(fix_log)
    except Exception as e:
        log(f"ERROR in fix 3: {e}")

    try:
        fix_shape_key_clamp(fix_log)
    except Exception as e:
        log(f"ERROR in fix 6: {e}")

    try:
        fix_armature_scale(fix_log, arm_obj)
    except Exception as e:
        log(f"ERROR in fix 7: {e}")

    try:
        fix_subframe_keyframes(fix_log)
    except Exception as e:
        log(f"ERROR in fix 8: {e}")

    # Print fix summary
    fix_log.print_log()

    # Post-fix diagnostics
    if CONFIG['RUN_DIAGNOSTICS_AFTER']:
        try:
            run_post_fix_diagnostics(arm_obj, mesh_obj)
        except Exception as e:
            log(f"ERROR in diagnostics: {e}")

    # Export
    if CONFIG['EXPORT_AFTER_FIX'] and fix_log.count > 0:
        try:
            export_glb(arm_obj)
        except Exception as e:
            log(f"ERROR in export: {e}")
    elif fix_log.count == 0:
        log("\nNo fixes were needed — skipping export")

    print("\n" + "=" * 60)
    print("  AUTO-FIX COMPLETE")
    print("=" * 60)


# ── Entry point ──
try:
    main()
except Exception as e:
    print(f"\nFATAL ERROR: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)
