"""
03_test_animations.py — Full Animation Diagnostic Report

Comprehensive QA validation for mascot GLB animations.
Run headless:  blender --background --python 03_test_animations.py

Checks:
  A. Action Inventory       — actions, NLA tracks, orphans, duplicates
  B. Loop Continuity        — first/last keyframe match, handle slopes, Cycles modifiers
  C. Bone Validation        — channel→bone existence, rotation mode consistency
  D. Shape Key Validation   — existence, value range [0,1]
  E. Timing & Frame Rate    — FPS, duration, sub-frame keyframes, gaps
  F. Transform Issues       — armature scale, rest pose, gimbal flips
  G. glTF Export Dry Run    — roundtrip export→reimport comparison
  H. Visual Preview         — optional thumbnail renders per action

Blender 5.0 compatible (layered action system handled).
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
    'FPS': 24,
    'LOOPING_ANIMS': ['Idle', 'Listening', 'Talking', 'Thinking'],
    'EXPECTED_ANIMS': {
        'Idle': 120, 'Listening': 90, 'Talking': 60, 'Happy': 48,
        'Thinking': 100, 'Confused': 36, 'Wave': 60, 'Enter': 36,
    },
    'EXPECTED_BONES': [
        'root', 'hips', 'spine', 'chest', 'neck', 'head', 'head_end',
        'shoulder.L', 'upper_arm.L', 'forearm.L', 'hand.L',
        'shoulder.R', 'upper_arm.R', 'forearm.R', 'hand.R',
        'upper_leg.L', 'lower_leg.L', 'foot.L',
        'upper_leg.R', 'lower_leg.R', 'foot.R',
    ],
    'EXPECTED_SHAPE_KEYS': [
        'smile', 'frown', 'eyebrow_raise', 'eyebrow_furrow',
        'surprise', 'squint', 'puff_cheeks', 'sad',
    ],
    'ENABLE_PREVIEWS': True,
    'PREVIEW_DIR': os.path.join(os.path.dirname(os.path.abspath(__file__)), 'anim_previews'),
    'PREVIEW_SIZE': 512,
    # Tolerances
    'LOOP_VALUE_EPSILON': 1e-5,
    'LOOP_SLOPE_EPSILON': 0.05,
    'GIMBAL_THRESHOLD_DEG': 170.0,
    'MAX_KEYFRAME_GAP': 30,
    'MIN_ACTION_FRAMES': 12,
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

class DiagnosticReport:
    """Accumulates PASS/WARN/FAIL results across all check sections."""

    def __init__(self):
        self.results = []
        self.counts = {'PASS': 0, 'WARN': 0, 'FAIL': 0}

    def add(self, section, check, status, message, details=None):
        entry = {
            'section': section, 'check': check,
            'status': status, 'message': message, 'details': details,
        }
        self.results.append(entry)
        self.counts[status] = self.counts.get(status, 0) + 1

    def ok(self, section, message, details=None):
        self.add(section, '', 'PASS', message, details)

    def warn(self, section, message, details=None):
        self.add(section, '', 'WARN', message, details)

    def fail(self, section, message, details=None):
        self.add(section, '', 'FAIL', message, details)

    def print_section(self, section_name):
        icon = {'PASS': '\u2705', 'WARN': '\u26a0\ufe0f', 'FAIL': '\u274c'}
        entries = [r for r in self.results if r['section'] == section_name]
        for e in entries:
            prefix = icon.get(e['status'], '?')
            print(f"  {prefix} {e['status']}  {e['message']}")
            if e['details']:
                for d in (e['details'] if isinstance(e['details'], list) else [e['details']]):
                    print(f"         {d}")

    def print_summary(self):
        total = sum(self.counts.values())
        print("\n" + "=" * 60)
        print(f"SUMMARY: {total} checks — "
              f"{self.counts['PASS']} PASS, "
              f"{self.counts['WARN']} WARN, "
              f"{self.counts['FAIL']} FAIL")
        print("=" * 60)
        if self.counts['FAIL'] > 0:
            print("\n\u274c FAILURES DETECTED — run 04_auto_fix.py to attempt repair\n")
        elif self.counts['WARN'] > 0:
            print("\n\u26a0\ufe0f Warnings present — review above for potential issues\n")
        else:
            print("\n\u2705 All checks passed!\n")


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
    # The API uses: action.layers[].strips[].channelbags[].fcurves
    # (NOT "channels" — that was renamed to "channelbags" in Blender 5.0)
    try:
        if hasattr(action, 'layers'):
            for layer in action.layers:
                if hasattr(layer, 'strips'):
                    for strip in layer.strips:
                        # Try channelbags (Blender 5.0 final API)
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
    """Extract bone name or shape key name from a data path.
    Returns (type, name, property) where type is 'bone', 'shape_key', or 'other'.
    """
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
    """Find the armature and mesh objects in the scene.
    Prefers mesh objects that have shape keys."""
    arm_obj = None
    mesh_obj = None
    mesh_fallback = None
    for obj in bpy.data.objects:
        if obj.type == 'ARMATURE' and arm_obj is None:
            arm_obj = obj
        elif obj.type == 'MESH':
            if mesh_fallback is None:
                mesh_fallback = obj
            # Prefer mesh with shape keys
            if obj.data.shape_keys and mesh_obj is None:
                mesh_obj = obj
    if mesh_obj is None:
        mesh_obj = mesh_fallback
    return arm_obj, mesh_obj


def count_keyframes(fcurves):
    """Count total keyframes across all fcurves."""
    total = 0
    for fc in fcurves:
        try:
            total += len(fc.keyframe_points)
        except Exception:
            pass
    return total


def get_all_nla_action_names():
    """Get set of action names referenced by any NLA strip on any object."""
    names = set()
    for obj in bpy.data.objects:
        if obj.animation_data and obj.animation_data.nla_tracks:
            for track in obj.animation_data.nla_tracks:
                for strip in track.strips:
                    if strip.action:
                        names.add(strip.action.name)
    # Also check shape key animation data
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
# SECTION A: ACTION INVENTORY
# ═══════════════════════════════════════════════════════════════

def check_action_inventory(report, arm_obj, mesh_obj):
    section = 'A'
    print("\n[A] ACTION INVENTORY")
    print("-" * 50)

    # List all actions
    actions = list(bpy.data.actions)
    if not actions:
        report.fail(section, "No actions found in file!")
        return

    nla_action_names = get_all_nla_action_names()
    seen_names = {}

    for action in actions:
        name = action.name
        fcs = get_fcurves(action)
        kf_count = count_keyframes(fcs)
        fr = action.frame_range
        frame_str = f"frames {int(fr[0])}-{int(fr[1])}"
        ch_count = len(fcs)

        # Check for duplicate names (.001 suffixes)
        is_dup = bool(re.search(r'\.\d{3}$', name))
        # Check for backup names
        is_backup = name.endswith('_backup')

        if is_backup:
            continue  # skip backups silently

        if is_dup:
            report.warn(section, f"{name} — duplicate name detected (rename needed), {frame_str}, {kf_count} keyframes, {ch_count} channels")
        else:
            report.ok(section, f"{name} — {frame_str}, {kf_count} keyframes, {ch_count} channels")

        base = re.sub(r'\.\d{3}$', '', name)
        if base in seen_names:
            seen_names[base].append(name)
        else:
            seen_names[base] = [name]

    # Flag name collisions
    for base, variants in seen_names.items():
        if len(variants) > 1:
            report.warn(section, f"Name collision: {variants} — glTF export may merge or drop")

    # NLA tracks
    print()
    nla_track_count = 0
    for obj in bpy.data.objects:
        if obj.animation_data and obj.animation_data.nla_tracks:
            for track in obj.animation_data.nla_tracks:
                nla_track_count += 1
                for strip in track.strips:
                    if strip.action is None:
                        report.fail(section, f"NLA strip '{strip.name}' on [{obj.name}] track '{track.name}' has NULL action reference")
                    else:
                        report.ok(section, f"NLA [{obj.name}] track '{track.name}' strip '{strip.name}' → action '{strip.action.name}' frames {int(strip.frame_start)}-{int(strip.frame_end)} blend={strip.blend_type}")
    # Shape key NLA
    for mesh in bpy.data.meshes:
        if mesh.shape_keys and mesh.shape_keys.animation_data:
            ad = mesh.shape_keys.animation_data
            if ad.nla_tracks:
                for track in ad.nla_tracks:
                    nla_track_count += 1
                    for strip in track.strips:
                        if strip.action is None:
                            report.fail(section, f"NLA morph strip '{strip.name}' track '{track.name}' has NULL action reference")
                        else:
                            report.ok(section, f"NLA [shape_keys] track '{track.name}' strip '{strip.name}' → action '{strip.action.name}' frames {int(strip.frame_start)}-{int(strip.frame_end)}")

    # Orphaned actions
    for action in actions:
        if action.name.endswith('_backup'):
            continue
        if action.name not in nla_action_names:
            report.warn(section, f"Orphaned action '{action.name}' — not referenced by any NLA track")

    # Check expected animations
    for expected_name in CONFIG['EXPECTED_ANIMS']:
        found = any(a.name == expected_name for a in actions)
        if not found:
            report.fail(section, f"Expected animation '{expected_name}' not found!")

    report.print_section(section)


# ═══════════════════════════════════════════════════════════════
# SECTION B: LOOP CONTINUITY
# ═══════════════════════════════════════════════════════════════

def check_loop_continuity(report):
    section = 'B'
    print("\n[B] LOOP CONTINUITY")
    print("-" * 50)

    for anim_name in CONFIG['LOOPING_ANIMS']:
        action = bpy.data.actions.get(anim_name)
        if not action:
            report.fail(section, f"{anim_name} — action not found, can't check loops")
            continue

        fcs = get_fcurves(action)
        if not fcs:
            report.warn(section, f"{anim_name} — no F-Curves found")
            continue

        issues = []
        linear_count = 0
        no_cycles = 0

        for fc in fcs:
            try:
                kps = fc.keyframe_points
                if len(kps) < 2:
                    continue

                dp = fc.data_path
                idx = fc.array_index
                ptype, pname, prop = parse_data_path(dp)
                label = f"{pname}.{prop}[{idx}]" if pname else f"{prop}[{idx}]"

                # Value match: first vs last
                first_val = kps[0].co[1]
                last_val = kps[-1].co[1]
                delta = abs(last_val - first_val)
                if delta > CONFIG['LOOP_VALUE_EPSILON']:
                    issues.append(f"{label}: first={first_val:.6f}, last={last_val:.6f}, delta={delta:.6f}")

                # Handle slope continuity
                if len(kps) >= 2:
                    # Outgoing slope at first keyframe
                    out_dx = kps[0].handle_right[0] - kps[0].co[0]
                    out_dy = kps[0].handle_right[1] - kps[0].co[1]
                    out_slope = out_dy / out_dx if abs(out_dx) > 1e-10 else 0.0
                    # Incoming slope at last keyframe
                    in_dx = kps[-1].co[0] - kps[-1].handle_left[0]
                    in_dy = kps[-1].co[1] - kps[-1].handle_left[1]
                    in_slope = in_dy / in_dx if abs(in_dx) > 1e-10 else 0.0
                    slope_delta = abs(out_slope - in_slope)
                    if slope_delta > CONFIG['LOOP_SLOPE_EPSILON'] and delta <= CONFIG['LOOP_VALUE_EPSILON']:
                        issues.append(f"{label}: handle slope mismatch (out={out_slope:.4f}, in={in_slope:.4f}, delta={slope_delta:.4f})")

                # Check for LINEAR interpolation
                for kp in kps:
                    if kp.interpolation == 'LINEAR':
                        linear_count += 1
                        break  # one per fcurve is enough

                # Check for Cycles modifier
                has_cycles = False
                try:
                    for mod in fc.modifiers:
                        if mod.type == 'CYCLES':
                            has_cycles = True
                            break
                except Exception:
                    pass
                if not has_cycles:
                    no_cycles += 1

            except Exception as e:
                issues.append(f"Error checking F-Curve: {e}")

        if issues:
            report.fail(section, f"{anim_name} — {len(issues)} loop continuity issue(s)", issues)
        else:
            report.ok(section, f"{anim_name} — all {len(fcs)} channels loop-continuous")

        if linear_count > 0:
            report.warn(section, f"{anim_name} — {linear_count} F-Curve(s) use LINEAR interpolation (should be BEZIER)")

        if no_cycles > 0:
            report.warn(section, f"{anim_name} — {no_cycles}/{len(fcs)} F-Curves lack Cycles modifier")

    report.print_section(section)


# ═══════════════════════════════════════════════════════════════
# SECTION C: BONE VALIDATION
# ═══════════════════════════════════════════════════════════════

def check_bone_validation(report, arm_obj):
    section = 'C'
    print("\n[C] BONE VALIDATION")
    print("-" * 50)

    if not arm_obj:
        report.fail(section, "No armature found!")
        report.print_section(section)
        return

    actual_bones = set(b.name for b in arm_obj.data.bones)

    # Check expected bones exist
    for bn in CONFIG['EXPECTED_BONES']:
        if bn in actual_bones:
            report.ok(section, f"Bone '{bn}' exists in armature")
        else:
            report.fail(section, f"Expected bone '{bn}' missing from armature")

    # Check animated channels point to valid bones
    missing_bones = set()
    rotation_mismatches = []
    locked_channels = []

    for action in bpy.data.actions:
        if action.name.endswith('_backup'):
            continue
        fcs = get_fcurves(action)
        for fc in fcs:
            try:
                ptype, pname, prop = parse_data_path(fc.data_path)
                if ptype != 'bone':
                    continue

                # Bone existence
                if pname not in actual_bones:
                    missing_bones.add(f"{action.name}/{pname}")
                    continue

                # Rotation mode consistency
                pbone = arm_obj.pose.bones.get(pname)
                if pbone:
                    if 'rotation_quaternion' in fc.data_path and pbone.rotation_mode != 'QUATERNION':
                        rotation_mismatches.append(f"{action.name}/{pname}: keyframed quaternion but bone mode is {pbone.rotation_mode}")
                    elif 'rotation_euler' in fc.data_path and pbone.rotation_mode == 'QUATERNION':
                        rotation_mismatches.append(f"{action.name}/{pname}: keyframed euler but bone mode is QUATERNION")

                    # Locked channels
                    if prop == 'rotation_euler':
                        if pbone.lock_rotation[fc.array_index]:
                            locked_channels.append(f"{action.name}/{pname}.rotation[{fc.array_index}]")
                    elif prop == 'location':
                        if pbone.lock_location[fc.array_index]:
                            locked_channels.append(f"{action.name}/{pname}.location[{fc.array_index}]")
                    elif prop == 'scale':
                        if pbone.lock_scale[fc.array_index]:
                            locked_channels.append(f"{action.name}/{pname}.scale[{fc.array_index}]")
            except Exception:
                pass

    if missing_bones:
        report.fail(section, f"{len(missing_bones)} channel(s) target non-existent bones", list(missing_bones))
    else:
        report.ok(section, "All animated channels target valid bones")

    if rotation_mismatches:
        report.fail(section, f"{len(rotation_mismatches)} rotation mode mismatch(es)", rotation_mismatches)
    else:
        report.ok(section, "All bone rotation modes consistent with keyframes")

    if locked_channels:
        report.warn(section, f"{len(locked_channels)} animation(s) on locked channels", locked_channels)
    else:
        report.ok(section, "No animations on locked channels")

    # Check rotation mode uniformity across all pose bones
    modes = set()
    for pbone in arm_obj.pose.bones:
        modes.add(pbone.rotation_mode)
    if len(modes) > 1:
        report.warn(section, f"Mixed rotation modes across bones: {modes}")
    else:
        report.ok(section, f"Uniform rotation mode: {modes.pop() if modes else 'N/A'}")

    report.print_section(section)


# ═══════════════════════════════════════════════════════════════
# SECTION D: SHAPE KEY VALIDATION
# ═══════════════════════════════════════════════════════════════

def check_shape_key_validation(report, mesh_obj):
    section = 'D'
    print("\n[D] SHAPE KEY VALIDATION")
    print("-" * 50)

    if not mesh_obj or not mesh_obj.data.shape_keys:
        report.fail(section, "No shape keys found on mesh!")
        report.print_section(section)
        return

    sk = mesh_obj.data.shape_keys
    actual_keys = set(kb.name for kb in sk.key_blocks if kb.name != 'Basis')

    # Check expected shape keys exist
    for expected in CONFIG['EXPECTED_SHAPE_KEYS']:
        if expected in actual_keys:
            report.ok(section, f"Shape key '{expected}' exists")
        else:
            report.fail(section, f"Expected shape key '{expected}' missing")

    # Check rest values (should all be 0.0)
    for kb in sk.key_blocks:
        if kb.name == 'Basis':
            continue
        if abs(kb.value) > 1e-6:
            report.warn(section, f"Shape key '{kb.name}' rest value = {kb.value:.4f} (should be 0.0)")

    # Check animated shape key channels
    overshoots = []
    invalid_targets = []

    for action in bpy.data.actions:
        if action.name.endswith('_backup'):
            continue
        fcs = get_fcurves(action)
        for fc in fcs:
            try:
                ptype, pname, prop = parse_data_path(fc.data_path)
                if ptype != 'shape_key':
                    continue

                # Verify shape key exists
                if pname not in actual_keys and pname != 'Basis':
                    invalid_targets.append(f"{action.name}/'{pname}'")
                    continue

                # Check value range
                for kp in fc.keyframe_points:
                    val = kp.co[1]
                    if val < -0.01:
                        overshoots.append(f"{action.name}/'{pname}' frame {int(kp.co[0])}: value={val:.4f} (negative)")
                    elif val > 1.01:
                        overshoots.append(f"{action.name}/'{pname}' frame {int(kp.co[0])}: value={val:.4f} (>1.0)")
            except Exception:
                pass

    if invalid_targets:
        report.fail(section, f"{len(invalid_targets)} animated channel(s) target non-existent shape keys", invalid_targets)
    else:
        report.ok(section, "All animated shape key channels target valid keys")

    if overshoots:
        report.warn(section, f"{len(overshoots)} shape key value overshoot(s)", overshoots)
    else:
        report.ok(section, "All shape key keyframe values within [0.0, 1.0]")

    report.print_section(section)


# ═══════════════════════════════════════════════════════════════
# SECTION E: TIMING & FRAME RATE
# ═══════════════════════════════════════════════════════════════

def check_timing(report):
    section = 'E'
    print("\n[E] TIMING & FRAME RATE")
    print("-" * 50)

    fps = bpy.context.scene.render.fps
    if fps == CONFIG['FPS']:
        report.ok(section, f"Scene FPS = {fps}")
    else:
        report.warn(section, f"Scene FPS = {fps} (expected {CONFIG['FPS']})")

    for action in bpy.data.actions:
        if action.name.endswith('_backup'):
            continue

        name = action.name
        fcs = get_fcurves(action)
        fr = action.frame_range
        frame_count = int(fr[1] - fr[0])
        duration = frame_count / fps if fps > 0 else 0

        # Check expected frame count
        expected = CONFIG['EXPECTED_ANIMS'].get(name)
        if expected is not None:
            if abs(frame_count - expected) <= 1:
                report.ok(section, f"{name} — {frame_count} frames, {duration:.2f}s")
            else:
                report.warn(section, f"{name} — {frame_count} frames (expected {expected}), {duration:.2f}s")
        else:
            report.ok(section, f"{name} — {frame_count} frames, {duration:.2f}s (not in expected list)")

        # Too short
        if frame_count < CONFIG['MIN_ACTION_FRAMES']:
            report.warn(section, f"{name} — only {frame_count} frames (<{CONFIG['MIN_ACTION_FRAMES']}, may glitch in Three.js)")

        # Sub-frame keyframes and gaps
        subframes = []
        max_gap = 0
        max_gap_info = ""

        for fc in fcs:
            try:
                kps = fc.keyframe_points
                for i, kp in enumerate(kps):
                    frac = kp.co[0] % 1.0
                    if abs(frac) > 1e-4 and abs(frac - 1.0) > 1e-4:
                        dp_info = parse_data_path(fc.data_path)
                        subframes.append(f"{dp_info[1]}.{dp_info[2]}[{fc.array_index}] frame={kp.co[0]:.3f}")

                    if i > 0:
                        gap = kp.co[0] - kps[i - 1].co[0]
                        if gap > max_gap:
                            max_gap = gap
                            dp_info = parse_data_path(fc.data_path)
                            max_gap_info = f"{dp_info[1]}.{dp_info[2]}[{fc.array_index}]"
            except Exception:
                pass

        if subframes:
            report.warn(section, f"{name} — {len(subframes)} sub-frame keyframe(s)", subframes[:5])

        if max_gap > CONFIG['MAX_KEYFRAME_GAP']:
            report.warn(section, f"{name} — large keyframe gap: {int(max_gap)} frames on {max_gap_info}")

    report.print_section(section)


# ═══════════════════════════════════════════════════════════════
# SECTION F: TRANSFORM ISSUES
# ═══════════════════════════════════════════════════════════════

def check_transform_issues(report, arm_obj):
    section = 'F'
    print("\n[F] TRANSFORM ISSUES")
    print("-" * 50)

    if not arm_obj:
        report.fail(section, "No armature found!")
        report.print_section(section)
        return

    # Armature object scale
    scale = arm_obj.scale
    if abs(scale[0] - 1.0) < 1e-4 and abs(scale[1] - 1.0) < 1e-4 and abs(scale[2] - 1.0) < 1e-4:
        report.ok(section, f"Armature scale = ({scale[0]:.4f}, {scale[1]:.4f}, {scale[2]:.4f})")
    else:
        report.fail(section, f"Armature has non-uniform scale: ({scale[0]:.4f}, {scale[1]:.4f}, {scale[2]:.4f}) — apply scale!")

    # Armature rotation
    rot = arm_obj.rotation_euler
    if abs(rot[0]) < 1e-4 and abs(rot[1]) < 1e-4 and abs(rot[2]) < 1e-4:
        report.ok(section, "Armature rotation = (0, 0, 0)")
    else:
        report.warn(section, f"Armature has unapplied rotation: ({math.degrees(rot[0]):.2f}, {math.degrees(rot[1]):.2f}, {math.degrees(rot[2]):.2f})°")

    # Scale keyframes going to 0 or negative
    bad_scale = []
    gimbal_flips = []

    for action in bpy.data.actions:
        if action.name.endswith('_backup'):
            continue
        fcs = get_fcurves(action)
        for fc in fcs:
            try:
                ptype, pname, prop = parse_data_path(fc.data_path)
                if ptype != 'bone':
                    continue

                # Scale checks
                if prop == 'scale':
                    for kp in fc.keyframe_points:
                        val = kp.co[1]
                        if val < 0.0:
                            bad_scale.append(f"{action.name}/{pname}.scale[{fc.array_index}] frame {int(kp.co[0])}: {val:.4f} (NEGATIVE)")
                        elif abs(val) < 0.001 and action.name != 'Enter':
                            # Enter animation intentionally scales to 0.01
                            bad_scale.append(f"{action.name}/{pname}.scale[{fc.array_index}] frame {int(kp.co[0])}: {val:.4f} (near-zero)")

                # Gimbal flip check (rotation euler)
                if prop == 'rotation_euler':
                    kps = fc.keyframe_points
                    for i in range(1, len(kps)):
                        prev = kps[i - 1].co[1]
                        curr = kps[i].co[1]
                        delta_deg = abs(math.degrees(curr - prev))
                        if delta_deg > CONFIG['GIMBAL_THRESHOLD_DEG']:
                            gimbal_flips.append(
                                f"{action.name}/{pname}.rot[{fc.array_index}] frames {int(kps[i-1].co[0])}-{int(kps[i].co[0])}: "
                                f"delta={delta_deg:.1f}° (>={CONFIG['GIMBAL_THRESHOLD_DEG']}°)"
                            )
            except Exception:
                pass

    if bad_scale:
        report.fail(section, f"{len(bad_scale)} problematic scale keyframe(s)", bad_scale)
    else:
        report.ok(section, "No zero/negative scale keyframes (Enter anim excluded)")

    if gimbal_flips:
        report.warn(section, f"{len(gimbal_flips)} potential gimbal flip(s)", gimbal_flips)
    else:
        report.ok(section, "No gimbal flip risks detected")

    # Rest pose identity check
    non_identity = []
    # Temporarily clear active action to check rest pose
    saved_action = None
    if arm_obj.animation_data:
        saved_action = arm_obj.animation_data.action
        arm_obj.animation_data.action = None

    bpy.context.scene.frame_set(0)

    for pbone in arm_obj.pose.bones:
        try:
            loc = pbone.location
            rot = pbone.rotation_euler
            sc = pbone.scale
            loc_ok = all(abs(v) < 1e-4 for v in loc)
            rot_ok = all(abs(v) < 1e-4 for v in rot)
            sc_ok = all(abs(v - 1.0) < 1e-4 for v in sc)
            if not (loc_ok and rot_ok and sc_ok):
                non_identity.append(f"{pbone.name}: loc=({loc[0]:.4f},{loc[1]:.4f},{loc[2]:.4f}) "
                                    f"rot=({math.degrees(rot[0]):.2f},{math.degrees(rot[1]):.2f},{math.degrees(rot[2]):.2f})° "
                                    f"scale=({sc[0]:.4f},{sc[1]:.4f},{sc[2]:.4f})")
        except Exception:
            pass

    # Restore action
    if arm_obj.animation_data and saved_action:
        arm_obj.animation_data.action = saved_action

    if non_identity:
        report.warn(section, f"{len(non_identity)} bone(s) not at identity in rest pose", non_identity)
    else:
        report.ok(section, "All bones at identity transform in rest pose")

    report.print_section(section)


# ═══════════════════════════════════════════════════════════════
# SECTION G: glTF EXPORT DRY RUN
# ═══════════════════════════════════════════════════════════════

def check_gltf_roundtrip(report):
    section = 'G'
    print("\n[G] glTF EXPORT DRY RUN")
    print("-" * 50)

    # Save pre-export stats
    pre_actions = set()
    for action in bpy.data.actions:
        if not action.name.endswith('_backup'):
            pre_actions.add(action.name)

    arm_obj, mesh_obj = find_objects()
    pre_bones = len(arm_obj.data.bones) if arm_obj else 0
    pre_shape_keys = 0
    if mesh_obj and mesh_obj.data.shape_keys:
        pre_shape_keys = len([kb for kb in mesh_obj.data.shape_keys.key_blocks if kb.name != 'Basis'])

    # Count NLA-based animations (what glTF will actually export)
    pre_nla_anims = set()
    for obj in bpy.data.objects:
        if obj.animation_data and obj.animation_data.nla_tracks:
            for track in obj.animation_data.nla_tracks:
                pre_nla_anims.add(track.name)
    for mesh in bpy.data.meshes:
        if mesh.shape_keys and mesh.shape_keys.animation_data:
            ad = mesh.shape_keys.animation_data
            if ad.nla_tracks:
                for track in ad.nla_tracks:
                    pre_nla_anims.add(track.name)

    # Export to temp file
    fd, temp_path = tempfile.mkstemp(suffix='.glb')
    os.close(fd)

    try:
        # Ensure armature is in REST for clean export
        if arm_obj:
            arm_obj.data.pose_position = 'REST'
        bpy.ops.object.select_all(action='SELECT')

        bpy.ops.export_scene.gltf(
            filepath=temp_path,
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

        file_size = os.path.getsize(temp_path)
        report.ok(section, f"Export successful — {file_size:,} bytes ({file_size/1024/1024:.1f} MB)")

    except Exception as e:
        report.fail(section, f"Export FAILED: {e}")
        try:
            os.remove(temp_path)
        except OSError:
            pass
        report.print_section(section)
        return

    # Re-import
    try:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=temp_path)

        # Post-import stats
        post_arm, post_mesh = find_objects()

        # Bone count
        post_bones = len(post_arm.data.bones) if post_arm else 0
        if post_bones == pre_bones:
            report.ok(section, f"Bone count preserved: {post_bones}")
        else:
            report.fail(section, f"Bone count mismatch: pre={pre_bones}, post={post_bones}")

        # Shape key count
        post_sk = 0
        if post_mesh and post_mesh.data.shape_keys:
            post_sk = len([kb for kb in post_mesh.data.shape_keys.key_blocks if kb.name != 'Basis'])
        if post_sk == pre_shape_keys:
            report.ok(section, f"Shape key count preserved: {post_sk}")
        else:
            report.fail(section, f"Shape key count mismatch: pre={pre_shape_keys}, post={post_sk}")

        # Animation count (from re-imported actions)
        post_actions = set()
        for action in bpy.data.actions:
            if not action.name.endswith('_backup'):
                post_actions.add(action.name)

        # glTF import creates one action per NLA track, names may differ
        # Compare count against NLA animation count
        if len(post_actions) >= len(pre_nla_anims):
            report.ok(section, f"Animation count: {len(post_actions)} imported (expected >= {len(pre_nla_anims)} from NLA)")
        else:
            report.fail(section, f"Animation count mismatch: imported {len(post_actions)}, expected >= {len(pre_nla_anims)}")

        # Check animation names match
        # glTF may prefix with object name, so check substrings
        missing_anims = []
        for expected_name in CONFIG['EXPECTED_ANIMS']:
            found = any(expected_name in a_name for a_name in post_actions)
            if not found:
                missing_anims.append(expected_name)

        if missing_anims:
            report.fail(section, f"Missing animations after roundtrip: {missing_anims}", list(post_actions))
        else:
            report.ok(section, "All expected animation names found after roundtrip")

        # Frame count comparison
        frame_issues = []
        for expected_name, expected_frames in CONFIG['EXPECTED_ANIMS'].items():
            for a_name in post_actions:
                if expected_name in a_name:
                    act = bpy.data.actions.get(a_name)
                    if act:
                        fr = act.frame_range
                        actual_frames = int(fr[1] - fr[0])
                        if abs(actual_frames - expected_frames) > 2:
                            frame_issues.append(f"{expected_name}: expected {expected_frames}f, got {actual_frames}f")
                    break

        if frame_issues:
            report.warn(section, f"{len(frame_issues)} frame count discrepancy(ies) after roundtrip", frame_issues)
        else:
            report.ok(section, "Frame counts preserved within tolerance (±2 frames)")

    except Exception as e:
        report.fail(section, f"Re-import FAILED: {e}")

    # Cleanup
    try:
        os.remove(temp_path)
    except OSError:
        pass

    report.print_section(section)


# ═══════════════════════════════════════════════════════════════
# SECTION H: VISUAL PREVIEW (optional)
# ═══════════════════════════════════════════════════════════════

def setup_preview_scene(arm_obj):
    """Set up camera and lighting for preview renders."""
    import mathutils

    scene = bpy.context.scene

    # Add a camera at 3/4 view
    cam_data = bpy.data.cameras.new(name="QA_Camera")
    cam_data.lens = 55
    cam_obj = bpy.data.objects.new("QA_Camera", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = (1.8, -2.2, 0.8)

    # Point camera at model center
    direction = mathutils.Vector((0, 0, 0)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam_obj

    # Key light — front-left
    key = bpy.data.lights.new(name="QA_Key", type='AREA')
    key.energy = 200
    key.color = (0.0, 0.85, 0.95)  # cyan tint
    key.size = 3.0
    key_obj = bpy.data.objects.new("QA_Key", key)
    bpy.context.collection.objects.link(key_obj)
    key_obj.location = (-2.5, -2.5, 3.0)
    key_obj.rotation_euler = (0.7, 0, -0.6)

    # Rim light — back-right
    rim = bpy.data.lights.new(name="QA_Rim", type='AREA')
    rim.energy = 150
    rim.color = (0.95, 0.1, 0.65)  # magenta tint
    rim.size = 2.0
    rim_obj = bpy.data.objects.new("QA_Rim", rim)
    bpy.context.collection.objects.link(rim_obj)
    rim_obj.location = (2.0, 2.0, 2.5)
    rim_obj.rotation_euler = (2.3, 0, 2.5)

    # Fill light — front-right low
    fill = bpy.data.lights.new(name="QA_Fill", type='AREA')
    fill.energy = 60
    fill.color = (0.4, 0.4, 0.5)
    fill.size = 4.0
    fill_obj = bpy.data.objects.new("QA_Fill", fill)
    bpy.context.collection.objects.link(fill_obj)
    fill_obj.location = (2.0, -1.5, 0.3)
    fill_obj.rotation_euler = (1.2, 0, 1.0)

    # Ground plane
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, -1.0))
    plane = bpy.context.active_object
    mat = bpy.data.materials.new(name="QA_Ground")
    mat.diffuse_color = (0.08, 0.08, 0.10, 1.0)
    plane.data.materials.append(mat)

    # Renderer — try EEVEE, fall back to Workbench
    try:
        scene.render.engine = 'BLENDER_EEVEE_NEXT'
    except Exception:
        try:
            scene.render.engine = 'BLENDER_EEVEE'
        except Exception:
            scene.render.engine = 'BLENDER_WORKBENCH'

    scene.render.resolution_x = CONFIG['PREVIEW_SIZE']
    scene.render.resolution_y = CONFIG['PREVIEW_SIZE']
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'

    print(f"  Preview scene ready — renderer: {scene.render.engine}, {CONFIG['PREVIEW_SIZE']}x{CONFIG['PREVIEW_SIZE']}")


def apply_action_pose(arm_obj, mesh_obj, action, frame):
    """Manually evaluate FCurves at a given frame and apply transforms to pose bones.

    This bypasses Blender 5.0's layered action evaluation system which doesn't
    evaluate poses during background rendering.
    """
    import mathutils

    fcurves = get_fcurves(action)
    if not fcurves:
        return

    # Reset all pose bones to rest first
    for pb in arm_obj.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.rotation_euler = (0, 0, 0)
        pb.scale = (1, 1, 1)

    # Group FCurves by data_path
    curve_map = {}
    for fc in fcurves:
        dp = fc.data_path
        idx = fc.array_index
        val = fc.evaluate(frame)
        if dp not in curve_map:
            curve_map[dp] = {}
        curve_map[dp][idx] = val

    # Apply bone transforms
    for dp, indices in curve_map.items():
        parsed = parse_data_path(dp)
        if parsed[0] == 'bone':
            bone_name = parsed[1]
            prop = parsed[2]
            pb = arm_obj.pose.bones.get(bone_name)
            if not pb:
                continue

            if prop == 'location':
                loc = list(pb.location)
                for i, v in indices.items():
                    if i < 3:
                        loc[i] = v
                pb.location = loc
            elif prop == 'rotation_quaternion':
                quat = list(pb.rotation_quaternion)
                for i, v in indices.items():
                    if i < 4:
                        quat[i] = v
                pb.rotation_quaternion = mathutils.Quaternion(quat).normalized()
            elif prop == 'rotation_euler':
                euler = list(pb.rotation_euler)
                for i, v in indices.items():
                    if i < 3:
                        euler[i] = v
                pb.rotation_euler = euler
            elif prop == 'scale':
                scl = list(pb.scale)
                for i, v in indices.items():
                    if i < 3:
                        scl[i] = v
                pb.scale = scl
        elif parsed[0] == 'shape_key':
            sk_name = parsed[1]
            if mesh_obj and mesh_obj.data.shape_keys:
                kb = mesh_obj.data.shape_keys.key_blocks.get(sk_name)
                if kb and 0 in indices:
                    kb.value = max(0.0, min(1.0, indices[0]))
        elif dp == 'location':
            # Object-level location (e.g. Enter animation hips offset)
            loc = list(arm_obj.location)
            for i, v in indices.items():
                if i < 3:
                    loc[i] = v
            arm_obj.location = loc
        elif dp == 'scale':
            scl = list(arm_obj.scale)
            for i, v in indices.items():
                if i < 3:
                    scl[i] = v
            arm_obj.scale = scl

    # Force depsgraph update
    bpy.context.view_layer.update()


def render_previews(report, arm_obj):
    section = 'H'
    print("\n[H] VISUAL PREVIEW RENDERS")
    print("-" * 50)

    if not CONFIG['ENABLE_PREVIEWS']:
        report.ok(section, "Preview rendering disabled (set ENABLE_PREVIEWS=True to enable)")
        report.print_section(section)
        return

    if not arm_obj:
        report.fail(section, "No armature for previews")
        report.print_section(section)
        return

    preview_dir = CONFIG['PREVIEW_DIR']
    os.makedirs(preview_dir, exist_ok=True)

    # Set up camera + lighting
    try:
        setup_preview_scene(arm_obj)
    except Exception as e:
        report.warn(section, f"Scene setup failed: {e}")

    mesh_obj = None
    for obj in bpy.data.objects:
        if obj.type == 'MESH' and obj.data.shape_keys:
            mesh_obj = obj
            break

    scene = bpy.context.scene
    rendered = []

    # Ensure armature is in POSE mode
    arm_obj.data.pose_position = 'POSE'

    # Disable NLA and clear active action — we'll apply poses manually
    if arm_obj.animation_data:
        arm_obj.animation_data.use_nla = False
        arm_obj.animation_data.action = None

    sk_ad = None
    if mesh_obj and mesh_obj.data.shape_keys:
        sk_ad = mesh_obj.data.shape_keys.animation_data
        if sk_ad:
            sk_ad.use_nla = False
            sk_ad.action = None

    for action_name in CONFIG['EXPECTED_ANIMS']:
        # Find bone action (base name) and morph action (.001 suffix)
        action = bpy.data.actions.get(action_name)
        morph_action = bpy.data.actions.get(action_name + '.001')

        if not action:
            report.warn(section, f"{action_name} — action not found, skipping preview")
            continue

        fr = action.frame_range
        start = int(fr[0])
        end = int(fr[1])
        mid = (start + end) // 2

        for frame in [start, mid, end]:
            try:
                # Manually evaluate FCurves and set pose bone transforms
                apply_action_pose(arm_obj, mesh_obj, action, frame)

                # Also apply morph action FCurves if present
                if morph_action:
                    morph_fcs = get_fcurves(morph_action)
                    for fc in morph_fcs:
                        parsed = parse_data_path(fc.data_path)
                        if parsed[0] == 'shape_key' and mesh_obj and mesh_obj.data.shape_keys:
                            kb = mesh_obj.data.shape_keys.key_blocks.get(parsed[1])
                            if kb:
                                kb.value = max(0.0, min(1.0, fc.evaluate(frame)))

                bpy.context.view_layer.update()

                filename = f"{action_name}_f{frame}.png"
                filepath = os.path.join(preview_dir, filename)
                scene.render.filepath = filepath
                bpy.ops.render.render(write_still=True)
                rendered.append(filepath)
                print(f"    Rendered: {filename}")
            except Exception as e:
                report.warn(section, f"Render failed for {action_name} frame {frame}: {e}")

    # Restore state
    if arm_obj.animation_data:
        arm_obj.animation_data.use_nla = True
    if sk_ad:
        sk_ad.use_nla = True

    # Reset pose bones to rest
    for pb in arm_obj.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.rotation_euler = (0, 0, 0)
        pb.scale = (1, 1, 1)
    arm_obj.location = (0, 0, 0)
    arm_obj.scale = (1, 1, 1)

    if rendered:
        report.ok(section, f"Rendered {len(rendered)} preview thumbnails to {preview_dir}")
    else:
        report.warn(section, "No previews rendered")

    report.print_section(section)


# ═══════════════════════════════════════════════════════════════
# MAIN
# ═══════════════════════════════════════════════════════════════

def main():
    report = DiagnosticReport()

    glb_path = CONFIG['GLB_PATH']
    print("=" * 60)
    print(f"ANIMATION QA REPORT")
    print(f"File: {glb_path}")
    print("=" * 60)

    # Import GLB
    print(f"\nImporting {glb_path}...")
    bpy.ops.wm.read_factory_settings(use_empty=True)

    try:
        bpy.ops.import_scene.gltf(filepath=glb_path)
    except Exception as e:
        print(f"FATAL: Could not import GLB: {e}")
        sys.exit(1)

    arm_obj, mesh_obj = find_objects()
    print(f"Armature: {arm_obj.name if arm_obj else 'NOT FOUND'}")
    print(f"Mesh: {mesh_obj.name if mesh_obj else 'NOT FOUND'}")
    print(f"Actions: {len(bpy.data.actions)}")

    # Shape key status
    if mesh_obj and mesh_obj.data.shape_keys:
        sk = mesh_obj.data.shape_keys
        print(f"Shape keys: {len(sk.key_blocks)} ({', '.join(kb.name for kb in sk.key_blocks)})")
    else:
        print(f"Shape keys: NONE on mesh '{mesh_obj.name if mesh_obj else '?'}'")
        for m in bpy.data.meshes:
            if m.shape_keys:
                print(f"  Found shape keys on mesh data '{m.name}': {len(m.shape_keys.key_blocks)} keys")

    # Run all checks (A-F, then H, then G last since it's destructive)
    try:
        check_action_inventory(report, arm_obj, mesh_obj)
    except Exception as e:
        report.fail('A', f"Section crashed: {e}")

    try:
        check_loop_continuity(report)
    except Exception as e:
        report.fail('B', f"Section crashed: {e}")

    try:
        check_bone_validation(report, arm_obj)
    except Exception as e:
        report.fail('C', f"Section crashed: {e}")

    try:
        check_shape_key_validation(report, mesh_obj)
    except Exception as e:
        report.fail('D', f"Section crashed: {e}")

    try:
        check_timing(report)
    except Exception as e:
        report.fail('E', f"Section crashed: {e}")

    try:
        check_transform_issues(report, arm_obj)
    except Exception as e:
        report.fail('F', f"Section crashed: {e}")

    try:
        render_previews(report, arm_obj)
    except Exception as e:
        report.fail('H', f"Section crashed: {e}")

    # G runs last — destructive (re-imports GLB, destroys current scene)
    try:
        check_gltf_roundtrip(report)
    except Exception as e:
        report.fail('G', f"Section crashed: {e}")

    report.print_summary()


# ── Entry point ──
try:
    main()
except Exception as e:
    print(f"\nFATAL ERROR: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)
