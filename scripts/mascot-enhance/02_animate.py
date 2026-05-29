"""
02_animate.py — Production-quality animation suite for the mascot.

Creates 8 named animation clips using Blender 5.0's layered action system,
then exports as .glb with all animations embedded.

Animations:
  A. Idle       (looping, 120 frames, 5s)
  B. Listening  (looping, 90 frames, 3.75s)
  C. Talking    (looping, 60 frames, 2.5s)
  D. Happy      (one-shot, 48 frames, 2s)
  E. Thinking   (looping, 100 frames, ~4.2s)
  F. Confused   (one-shot, 36 frames, 1.5s)
  G. Wave       (one-shot, 60 frames, 2.5s)
  H. Enter      (one-shot, 36 frames, 1.5s)

Run headless:
  blender --background --python 02_animate.py

Blender 5.0 API: Uses pose_bone.keyframe_insert() — Action.fcurves is not
directly accessible in the layered action system.
"""

import bpy
import sys
import os
import math

# ══════════════════════════════════════════════════════════════
# CONFIG — Tweak amplitudes, timings, frame counts here
# ══════════════════════════════════════════════════════════════

BLEND_INPUT = r"D:\Claude Desktop\Personal Website\scripts\mascot-enhance\mascot_step3.blend"
GLB_OUTPUT  = r"D:\Claude Desktop\Personal Website\Assets\mascot.glb"

FPS = 24

# Animation definitions: { name: { frames, loop, bones: {}, morphs: {} } }
# bone keyframes: list of (frame, value_in_degrees_or_units)
# morph keyframes: list of (frame, value_0_to_1)

ANIMS = {
    # ─────────────────────────────────────────────────────────
    # A. IDLE — Breathing, micro-sway, floating bob, blink
    # ─────────────────────────────────────────────────────────
    'Idle': {
        'frames': 120,
        'loop': True,
        'bones': {
            # Breathing: spine Y-scale oscillation simulated via chest subtle rotation
            'chest':  {
                'rot_x': [(0, 0), (30, 0.8), (60, 0), (90, 0.8), (120, 0)],
            },
            # Micro-sway: spine gentle Z-rotation pendulum
            'spine':  {
                'rot_z': [(0, 0), (40, 2.0), (80, -2.0), (120, 0)],
            },
            # Floating bob: root Y-translation sine wave
            'root':   {
                'loc_z': [(0, 0), (30, 0.025), (60, 0), (90, -0.015), (120, 0)],
            },
            # Weight shift: hips subtle X-rotation
            'hips':   {
                'rot_x': [(0, 0), (35, 0.5), (70, -0.5), (105, 0.3), (120, 0)],
                'rot_z': [(0, 0), (40, -1.0), (80, 1.0), (120, 0)],
            },
            # Head gentle drift
            'head':   {
                'rot_x': [(0, 0), (45, 1.2), (90, -0.8), (120, 0)],
                'rot_z': [(0, 0), (50, -1.5), (100, 1.5), (120, 0)],
            },
            # Counter-sway on neck
            'neck':   {
                'rot_z': [(0, 0), (40, -0.8), (80, 0.8), (120, 0)],
            },
            # Arms natural hang sway
            'upper_arm.L': {
                'rot_x': [(0, 0), (45, 1.5), (90, -1.0), (120, 0)],
            },
            'upper_arm.R': {
                'rot_x': [(0, 0), (50, -1.2), (95, 1.0), (120, 0)],
            },
        },
        'morphs': {
            # Blink at semi-random intervals
            'squint': [
                (0, 0),
                # Blink 1 @ frame 28-32
                (27, 0), (29, 0.9), (31, 0),
                # Blink 2 @ frame 72-76
                (71, 0), (73, 0.95), (75, 0),
                # Blink 3 @ frame 104-108
                (103, 0), (105, 0.85), (107, 0),
                (120, 0),
            ],
        },
    },

    # ─────────────────────────────────────────────────────────
    # B. LISTENING — Curious attentive pose
    # ─────────────────────────────────────────────────────────
    'Listening': {
        'frames': 90,
        'loop': True,
        'bones': {
            # Head tilts right + down — curious pose
            'head':   {
                'rot_z': [(0, 0), (12, 5.5), (78, 5.5), (90, 0)],
                'rot_x': [(0, 0), (12, 3.0), (78, 3.0), (90, 0)],
            },
            # Torso leans forward
            'chest':  {
                'rot_x': [(0, 0), (10, 2.0), (80, 2.0), (90, 0)],
            },
            # Anticipation: body compresses then settles
            'spine':  {
                'rot_x': [(0, 0), (5, 1.5), (12, 0.5), (80, 0.5), (90, 0)],
            },
            # One hand rises slightly — open palm gesture
            'upper_arm.R': {
                'rot_x': [(0, 0), (15, -12), (75, -12), (90, 0)],
                'rot_z': [(0, 0), (15, -8), (75, -8), (90, 0)],
            },
            'forearm.R': {
                'rot_x': [(0, 0), (15, 15), (75, 15), (90, 0)],
            },
            # Subtle weight shift
            'hips':   {
                'rot_z': [(0, 0), (20, -1.0), (70, -1.0), (90, 0)],
            },
            # Neck follows head
            'neck':   {
                'rot_z': [(0, 0), (12, 2.5), (78, 2.5), (90, 0)],
                'rot_x': [(0, 0), (12, 1.5), (78, 1.5), (90, 0)],
            },
            # Other arm relaxed natural sway
            'upper_arm.L': {
                'rot_x': [(0, 0), (30, 1.0), (60, -0.5), (90, 0)],
            },
        },
        'morphs': {
            # Eyes widen slightly — attentive
            'eyebrow_raise': [
                (0, 0), (12, 0.35), (78, 0.35), (90, 0),
            ],
            # Subtle smile — friendly listening
            'smile': [
                (0, 0), (12, 0.2), (78, 0.2), (90, 0),
            ],
        },
    },

    # ─────────────────────────────────────────────────────────
    # C. TALKING — Speech with gestures
    # ─────────────────────────────────────────────────────────
    'Talking': {
        'frames': 60,
        'loop': True,
        'bones': {
            # Head micro-nods synced to "syllables"
            'head':   {
                'rot_x': [(0, 0), (5, -1.8), (10, 0.5), (15, -2.0), (20, 0),
                          (25, -1.5), (30, 0.8), (35, -1.2), (40, 0),
                          (45, -2.2), (50, 0.5), (55, -1.0), (60, 0)],
            },
            # Torso energy pulses
            'chest':  {
                'rot_x': [(0, 0), (8, 1.2), (15, 0), (23, 1.5), (30, 0),
                          (38, 1.0), (45, 0), (53, 1.8), (60, 0)],
            },
            # Hand gestures: right arm cycles through poses
            'upper_arm.R': {
                'rot_x': [(0, 0), (10, -15), (20, -8), (30, -20), (40, -5), (50, -18), (60, 0)],
                'rot_z': [(0, 0), (10, -10), (20, -3), (30, -12), (40, -5), (50, -8), (60, 0)],
            },
            'forearm.R': {
                'rot_x': [(0, 0), (10, 25), (20, 10), (30, 35), (40, 15), (50, 20), (60, 0)],
            },
            # Left arm subtle counter-movement
            'upper_arm.L': {
                'rot_x': [(0, 0), (15, 5), (30, -3), (45, 4), (60, 0)],
            },
            # Spine emphasis
            'spine':  {
                'rot_z': [(0, 0), (12, 1.5), (24, -1.0), (36, 1.2), (48, -0.8), (60, 0)],
            },
            # Hips slight movement
            'hips':   {
                'rot_z': [(0, 0), (15, -0.5), (30, 0.5), (45, -0.3), (60, 0)],
            },
        },
        'morphs': {
            # Jaw-like movement via surprise shape key (opens mouth area)
            'surprise': [
                (0, 0), (3, 0.25), (6, 0.05), (9, 0.30), (12, 0),
                (15, 0.20), (18, 0.08), (21, 0.35), (24, 0.05),
                (27, 0.15), (30, 0.28), (33, 0), (36, 0.22),
                (39, 0.10), (42, 0.30), (45, 0.05), (48, 0.25),
                (51, 0.08), (54, 0.18), (57, 0.12), (60, 0),
            ],
            # Eyebrow emphasis pulses
            'eyebrow_raise': [
                (0, 0), (10, 0.3), (20, 0.1), (30, 0.35), (40, 0.05), (50, 0.25), (60, 0),
            ],
            # Subtle smile during talking
            'smile': [
                (0, 0.15), (15, 0.25), (30, 0.1), (45, 0.3), (60, 0.15),
            ],
        },
    },

    # ─────────────────────────────────────────────────────────
    # D. HAPPY — Squash-stretch bounce + celebration
    # ─────────────────────────────────────────────────────────
    'Happy': {
        'frames': 48,
        'loop': False,
        'bones': {
            # Squash-and-stretch bounce on root (uniform XYZ scale)
            'root': {
                'loc_z': [(0, 0), (6, -0.04), (12, 0.12), (18, 0.12),
                          (24, -0.02), (30, 0.04), (36, 0.01), (42, 0), (48, 0)],
                'scale_z': [(0, 1.0), (6, 0.88), (12, 1.12), (18, 1.08),
                            (24, 0.96), (30, 1.03), (36, 1.01), (42, 1.0), (48, 1.0)],
                'scale_y': [(0, 1.0), (6, 1.0), (12, 1.0), (18, 1.0),
                            (24, 1.0), (30, 1.0), (36, 1.0), (42, 1.0), (48, 1.0)],
                'scale_x': [(0, 1.0), (6, 1.06), (12, 0.94), (18, 0.96),
                            (24, 1.02), (30, 0.99), (36, 1.0), (42, 1.0), (48, 1.0)],
            },
            # Arms raise in V-shape celebration
            'upper_arm.L': {
                'rot_x': [(0, 0), (6, 10), (12, -60), (20, -65), (30, -40), (40, -10), (48, 0)],
                'rot_z': [(0, 0), (6, 5), (12, 40), (20, 45), (30, 25), (40, 5), (48, 0)],
            },
            'upper_arm.R': {
                'rot_x': [(0, 0), (6, 10), (12, -60), (20, -65), (30, -40), (40, -10), (48, 0)],
                'rot_z': [(0, 0), (6, -5), (12, -40), (20, -45), (30, -25), (40, -5), (48, 0)],
            },
            'forearm.L': {
                'rot_x': [(0, 0), (12, 25), (20, 30), (30, 15), (48, 0)],
            },
            'forearm.R': {
                'rot_x': [(0, 0), (12, 25), (20, 30), (30, 15), (48, 0)],
            },
            # Head tilts back with joy
            'head': {
                'rot_x': [(0, 0), (8, -3), (14, 5), (20, 4), (30, 2), (48, 0)],
            },
            # Spine follow-through
            'spine': {
                'rot_x': [(0, 0), (6, 3), (12, -4), (18, -3), (30, -1), (48, 0)],
            },
            # Legs anticipation bend
            'upper_leg.L': {
                'rot_x': [(0, 0), (6, 15), (12, -8), (24, 0), (48, 0)],
            },
            'upper_leg.R': {
                'rot_x': [(0, 0), (6, 15), (12, -8), (24, 0), (48, 0)],
            },
        },
        'morphs': {
            'smile': [
                (0, 0), (6, 0.3), (12, 0.9), (20, 1.0), (30, 0.8), (40, 0.5), (48, 0.2),
            ],
            'eyebrow_raise': [
                (0, 0), (8, 0.2), (14, 0.6), (20, 0.5), (30, 0.3), (48, 0),
            ],
        },
    },

    # ─────────────────────────────────────────────────────────
    # E. THINKING — Hand to chin, contemplative
    # ─────────────────────────────────────────────────────────
    'Thinking': {
        'frames': 100,
        'loop': True,
        'bones': {
            # Left hand to chin
            'upper_arm.L': {
                'rot_x': [(0, 0), (18, 55), (82, 55), (100, 0)],
                'rot_z': [(0, 0), (18, 35), (82, 35), (100, 0)],
            },
            'forearm.L': {
                'rot_x': [(0, 0), (18, 85), (82, 85), (100, 0)],
            },
            # Head tilts up-left, contemplative
            'head': {
                'rot_x': [(0, 0), (18, 4), (50, 5), (82, 3), (100, 0)],
                'rot_z': [(0, 0), (18, -6), (50, -5), (82, -6), (100, 0)],
            },
            'neck': {
                'rot_x': [(0, 0), (18, 2), (50, 2.5), (82, 1.5), (100, 0)],
                'rot_z': [(0, 0), (18, -3), (50, -2.5), (82, -3), (100, 0)],
            },
            # Weight shift side to side
            'hips': {
                'rot_z': [(0, 0), (30, 1.5), (60, -1.0), (85, 1.2), (100, 0)],
            },
            # Spine subtle lean
            'spine': {
                'rot_z': [(0, 0), (18, -2), (82, -2), (100, 0)],
                'rot_x': [(0, 0), (18, 1), (82, 1), (100, 0)],
            },
            # Right arm relaxed
            'upper_arm.R': {
                'rot_x': [(0, 0), (25, 1.5), (50, -1), (75, 1), (100, 0)],
            },
            # Breathing
            'chest': {
                'rot_x': [(0, 0), (25, 0.6), (50, 0), (75, 0.6), (100, 0)],
            },
        },
        'morphs': {
            # Eyes narrow — thinking hard
            'squint': [
                (0, 0), (18, 0.3), (50, 0.35), (82, 0.25), (100, 0),
            ],
            'eyebrow_furrow': [
                (0, 0), (18, 0.4), (50, 0.45), (82, 0.35), (100, 0),
            ],
            # Slight frown
            'frown': [
                (0, 0), (18, 0.15), (82, 0.15), (100, 0),
            ],
        },
    },

    # ─────────────────────────────────────────────────────────
    # F. CONFUSED — Head shake + shrug
    # ─────────────────────────────────────────────────────────
    'Confused': {
        'frames': 36,
        'loop': False,
        'bones': {
            # Head shake: Y-rotation oscillation decaying
            'head': {
                'rot_z': [(0, 0), (4, 8), (8, -7), (12, 6), (16, -5), (20, 3), (24, -2), (28, 1), (32, 0), (36, 0)],
                'rot_x': [(0, 0), (8, 2), (20, 3), (30, 2), (36, 0)],
            },
            'neck': {
                'rot_z': [(0, 0), (4, 4), (8, -3.5), (12, 3), (16, -2.5), (20, 1.5), (24, -1), (28, 0.5), (32, 0), (36, 0)],
            },
            # Shoulder shrug
            'shoulder.L': {
                'rot_z': [(0, 0), (5, -12), (10, -15), (20, -14), (30, -5), (36, 0)],
            },
            'shoulder.R': {
                'rot_z': [(0, 0), (5, 12), (10, 15), (20, 14), (30, 5), (36, 0)],
            },
            # Arms palm-up gesture
            'upper_arm.R': {
                'rot_x': [(0, 0), (8, -20), (18, -22), (28, -10), (36, 0)],
                'rot_z': [(0, 0), (8, -15), (18, -18), (28, -8), (36, 0)],
            },
            'forearm.R': {
                'rot_x': [(0, 0), (8, 30), (18, 35), (28, 15), (36, 0)],
            },
            'upper_arm.L': {
                'rot_x': [(0, 0), (8, -15), (18, -18), (28, -8), (36, 0)],
                'rot_z': [(0, 0), (8, 12), (18, 15), (28, 6), (36, 0)],
            },
            'forearm.L': {
                'rot_x': [(0, 0), (8, 25), (18, 30), (28, 12), (36, 0)],
            },
            # Body recoil
            'spine': {
                'rot_x': [(0, 0), (5, -1.5), (12, 0.5), (36, 0)],
            },
        },
        'morphs': {
            'eyebrow_raise': [
                (0, 0), (4, 0.5), (10, 0.65), (20, 0.5), (30, 0.2), (36, 0),
            ],
            'frown': [
                (0, 0), (8, 0.3), (20, 0.35), (30, 0.15), (36, 0),
            ],
        },
    },

    # ─────────────────────────────────────────────────────────
    # G. WAVE — Greeting wave
    # ─────────────────────────────────────────────────────────
    'Wave': {
        'frames': 60,
        'loop': False,
        'bones': {
            # Right arm raises, waves 3x
            'upper_arm.R': {
                'rot_z': [(0, 0), (10, -60), (50, -60), (60, 0)],
                'rot_x': [(0, 0), (10, -30), (50, -30), (60, 0)],
            },
            'forearm.R': {
                'rot_x': [(0, 0), (10, 35), (50, 35), (60, 0)],
            },
            # Hand wave oscillation
            'hand.R': {
                'rot_z': [(10, 0), (15, 25), (20, -25), (25, 25), (30, -25), (35, 20), (40, -20), (45, 0)],
            },
            # Body sway following arm
            'spine': {
                'rot_z': [(0, 0), (10, -2), (30, -3), (50, -2), (60, 0)],
            },
            # Head nod greeting
            'head': {
                'rot_x': [(0, 0), (8, -4), (14, 2), (20, -3), (26, 1), (60, 0)],
                'rot_z': [(0, 0), (10, -3), (50, -3), (60, 0)],
            },
            # Left arm counter-balance
            'upper_arm.L': {
                'rot_x': [(0, 0), (10, 3), (30, 5), (50, 3), (60, 0)],
            },
            # Hips shift
            'hips': {
                'rot_z': [(0, 0), (10, 1.5), (50, 1.5), (60, 0)],
            },
        },
        'morphs': {
            'smile': [
                (0, 0), (8, 0.5), (14, 0.7), (50, 0.6), (60, 0.2),
            ],
            'eyebrow_raise': [
                (0, 0), (8, 0.3), (20, 0.4), (50, 0.3), (60, 0),
            ],
        },
    },

    # ─────────────────────────────────────────────────────────
    # H. ENTER — Pop-in intro animation
    # ─────────────────────────────────────────────────────────
    'Enter': {
        'frames': 36,
        'loop': False,
        'bones': {
            # Pop to 1.1 → settle to 1.0 with overshoot spring (uniform XYZ, no rotation)
            'root': {
                'scale_x': [(0, 0.01), (1, 0.01), (8, 1.15), (14, 0.95), (20, 1.05), (26, 0.98), (32, 1.01), (36, 1.0)],
                'scale_y': [(0, 0.01), (1, 0.01), (8, 1.15), (14, 0.95), (20, 1.05), (26, 0.98), (32, 1.01), (36, 1.0)],
                'scale_z': [(0, 0.01), (1, 0.01), (8, 1.15), (14, 0.95), (20, 1.05), (26, 0.98), (32, 1.01), (36, 1.0)],
            },
            # Head overshoot
            'head': {
                'rot_x': [(0, 0), (8, 5), (14, -3), (20, 2), (26, -1), (36, 0)],
            },
            # Arms spread during pop
            'upper_arm.L': {
                'rot_z': [(0, 0), (8, 25), (14, -5), (20, 8), (36, 0)],
            },
            'upper_arm.R': {
                'rot_z': [(0, 0), (8, -25), (14, 5), (20, -8), (36, 0)],
            },
        },
        'morphs': {
            'surprise': [
                (0, 0.4), (8, 0.6), (14, 0.2), (20, 0.1), (36, 0),
            ],
            'smile': [
                (0, 0), (10, 0.3), (20, 0.5), (30, 0.4), (36, 0.2),
            ],
        },
    },
}

# ══════════════════════════════════════════════════════════════
# HELPERS
# ══════════════════════════════════════════════════════════════

def section(title):
    print(f"\n{'═'*64}")
    print(f"  {title}")
    print(f"{'═'*64}")

def log(msg):
    print(f"  {msg}")

def set_keyframe_interpolation_bezier(obj):
    """Set all keyframes on obj's animation data to BEZIER with AUTO_CLAMPED handles."""
    if not obj.animation_data or not obj.animation_data.action:
        return
    action = obj.animation_data.action
    # Blender 5.0 layered actions: access fcurves via layers
    try:
        for layer in action.layers:
            for strip in layer.strips:
                if hasattr(strip, 'channels'):
                    for ch in strip.channels:
                        if hasattr(ch, 'fcurves'):
                            for fc in ch.fcurves:
                                for kf in fc.keyframe_points:
                                    kf.interpolation = 'BEZIER'
                                    kf.handle_left_type = 'AUTO_CLAMPED'
                                    kf.handle_right_type = 'AUTO_CLAMPED'
    except Exception:
        pass  # Graceful degradation if API structure differs

def ensure_loop_continuity(obj, frame_start, frame_end):
    """For looping anims, ensure first/last keyframes match by re-inserting."""
    # This is handled by having matching values at start/end in the ANIMS config
    pass

# ══════════════════════════════════════════════════════════════
# MAIN
# ══════════════════════════════════════════════════════════════

section("IMPORT")
log(f"Loading: {BLEND_INPUT}")

if not os.path.exists(BLEND_INPUT):
    log(f"ERROR: File not found: {BLEND_INPUT}")
    sys.exit(1)

bpy.ops.wm.open_mainfile(filepath=BLEND_INPUT)
log("Import complete.")

# ── Find armature and mesh ──
arm_obj = None
mesh_obj = None
for obj in bpy.data.objects:
    if obj.type == 'ARMATURE':
        arm_obj = obj
    if obj.type == 'MESH' and obj.data.shape_keys:
        mesh_obj = obj

if not arm_obj:
    log("ERROR: No armature found!")
    sys.exit(1)

log(f"Armature: \"{arm_obj.name}\" with {len(arm_obj.data.bones)} bones")
bone_names = [b.name for b in arm_obj.data.bones]
log(f"Bones: {bone_names}")

if mesh_obj:
    sk_names = [kb.name for kb in mesh_obj.data.shape_keys.key_blocks if kb.name != 'Basis']
    log(f"Mesh with shape keys: \"{mesh_obj.name}\" — {sk_names}")
else:
    sk_names = []
    log("No mesh with shape keys found — morph animations will be skipped.")

# ── Remove ALL orphan objects (Icosphere, stale empties, etc.) ──
# Keep only the armature, meshes parented to it, and their empties
keep = set()
keep.add(arm_obj.name)
if mesh_obj:
    keep.add(mesh_obj.name)
for obj in bpy.data.objects:
    if obj.parent and obj.parent.name == arm_obj.name:
        keep.add(obj.name)
for obj in list(bpy.data.objects):
    if obj.name not in keep:
        log(f"Removing orphan object: \"{obj.name}\" (type={obj.type})")
        # Unlink from ALL collections first
        for col in list(obj.users_collection):
            col.objects.unlink(obj)
        bpy.data.objects.remove(obj, do_unlink=True)
# Also clean orphan mesh data blocks
for mesh_data in list(bpy.data.meshes):
    if mesh_data.users == 0:
        bpy.data.meshes.remove(mesh_data)

# ── Clean up existing actions and NLA ──
section("CLEANUP")

# Remove existing NLA tracks
if arm_obj.animation_data:
    for track in list(arm_obj.animation_data.nla_tracks):
        arm_obj.animation_data.nla_tracks.remove(track)
    log("Cleared existing NLA tracks on armature.")

if mesh_obj and mesh_obj.animation_data:
    for track in list(mesh_obj.animation_data.nla_tracks):
        mesh_obj.animation_data.nla_tracks.remove(track)
    log("Cleared existing NLA tracks on mesh.")

# Remove existing actions
for action in list(bpy.data.actions):
    log(f"Removing old action: \"{action.name}\"")
    bpy.data.actions.remove(action)

log("Cleanup complete.")

# ── Ensure armature is in POSE mode and bones use Euler rotation ──
arm_obj.data.pose_position = 'POSE'

# CRITICAL: Set all pose bones to Euler rotation mode.
# glTF imports bones as quaternion mode. If we insert euler keyframes on
# quaternion-mode bones, the glTF exporter sees a mode mismatch and
# exports identity transforms. Setting to XYZ Euler fixes this.
for pbone in arm_obj.pose.bones:
    pbone.rotation_mode = 'XYZ'
log("Set all pose bones to XYZ Euler rotation mode.")

# ══════════════════════════════════════════════════════════════
# CREATE ANIMATIONS
# ══════════════════════════════════════════════════════════════

section("CREATING ANIMATIONS")

scene = bpy.context.scene
scene.render.fps = FPS

for anim_name, anim_def in ANIMS.items():
    subsection_title = f"Animation: \"{anim_name}\" ({anim_def['frames']} frames, {'loop' if anim_def.get('loop') else 'one-shot'})"
    print(f"\n  ── {subsection_title} ──")

    frame_count = anim_def['frames']
    scene.frame_start = 0
    scene.frame_end = frame_count

    # ── Create bone keyframes ──
    bone_defs = anim_def.get('bones', {})
    bone_kf_count = 0

    # Ensure animation data exists
    if not arm_obj.animation_data:
        arm_obj.animation_data_create()

    # Create a new action and assign it
    action = bpy.data.actions.new(name=anim_name)
    arm_obj.animation_data.action = action

    # Reset all pose bones to rest pose first
    for pbone in arm_obj.pose.bones:
        pbone.location = (0, 0, 0)
        pbone.rotation_quaternion = (1, 0, 0, 0)
        pbone.rotation_euler = (0, 0, 0)
        pbone.scale = (1, 1, 1)

    for bone_name, channels in bone_defs.items():
        if bone_name not in bone_names:
            log(f"    WARNING: Bone \"{bone_name}\" not found, skipping.")
            continue

        pbone = arm_obj.pose.bones[bone_name]

        for channel, keyframes in channels.items():
            for frame, value in keyframes:
                scene.frame_set(frame)

                if channel == 'rot_x':
                    pbone.rotation_euler[0] = math.radians(value)
                    pbone.keyframe_insert(data_path='rotation_euler', index=0, frame=frame)
                    bone_kf_count += 1
                elif channel == 'rot_y':
                    pbone.rotation_euler[1] = math.radians(value)
                    pbone.keyframe_insert(data_path='rotation_euler', index=1, frame=frame)
                    bone_kf_count += 1
                elif channel == 'rot_z':
                    pbone.rotation_euler[2] = math.radians(value)
                    pbone.keyframe_insert(data_path='rotation_euler', index=2, frame=frame)
                    bone_kf_count += 1
                elif channel == 'loc_x':
                    pbone.location[0] = value
                    pbone.keyframe_insert(data_path='location', index=0, frame=frame)
                    bone_kf_count += 1
                elif channel == 'loc_y':
                    pbone.location[1] = value
                    pbone.keyframe_insert(data_path='location', index=1, frame=frame)
                    bone_kf_count += 1
                elif channel == 'loc_z':
                    pbone.location[2] = value
                    pbone.keyframe_insert(data_path='location', index=2, frame=frame)
                    bone_kf_count += 1
                elif channel == 'scale_x':
                    pbone.scale[0] = value
                    pbone.keyframe_insert(data_path='scale', index=0, frame=frame)
                    bone_kf_count += 1
                elif channel == 'scale_y':
                    pbone.scale[1] = value
                    pbone.keyframe_insert(data_path='scale', index=1, frame=frame)
                    bone_kf_count += 1
                elif channel == 'scale_z':
                    pbone.scale[2] = value
                    pbone.keyframe_insert(data_path='scale', index=2, frame=frame)
                    bone_kf_count += 1

    log(f"    Bone keyframes: {bone_kf_count}")

    # ── Set interpolation to BEZIER with AUTO_CLAMPED handles ──
    set_keyframe_interpolation_bezier(arm_obj)

    # ── Create morph target keyframes ──
    morph_defs = anim_def.get('morphs', {})
    morph_kf_count = 0

    if morph_defs and mesh_obj and mesh_obj.data.shape_keys:
        # Ensure mesh has animation data
        if not mesh_obj.data.shape_keys.animation_data:
            mesh_obj.data.shape_keys.animation_data_create()

        # Create a morph action with same name
        morph_action_name = anim_name
        morph_action = None

        for sk_name, keyframes in morph_defs.items():
            if sk_name not in sk_names:
                log(f"    WARNING: Shape key \"{sk_name}\" not found, skipping.")
                continue

            kb = mesh_obj.data.shape_keys.key_blocks[sk_name]

            for frame, value in keyframes:
                kb.value = value
                kb.keyframe_insert(data_path='value', frame=frame)
                morph_kf_count += 1

            # Reset
            kb.value = 0.0

        # Get the morph action that was auto-created
        if mesh_obj.data.shape_keys.animation_data and mesh_obj.data.shape_keys.animation_data.action:
            morph_action = mesh_obj.data.shape_keys.animation_data.action
            morph_action.name = anim_name
            log(f"    Morph action: \"{morph_action.name}\"")

            # Set morph keyframe interpolation
            try:
                for layer in morph_action.layers:
                    for strip in layer.strips:
                        if hasattr(strip, 'channels'):
                            for ch in strip.channels:
                                if hasattr(ch, 'fcurves'):
                                    for fc in ch.fcurves:
                                        for kf in fc.keyframe_points:
                                            kf.interpolation = 'BEZIER'
                                            kf.handle_left_type = 'AUTO_CLAMPED'
                                            kf.handle_right_type = 'AUTO_CLAMPED'
            except Exception:
                pass

    log(f"    Morph keyframes: {morph_kf_count}")

    # ── Push bone action to NLA ──
    if arm_obj.animation_data and arm_obj.animation_data.action:
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = anim_name
        strip = track.strips.new(anim_name, int(0), arm_obj.animation_data.action)
        strip.frame_start = 0
        strip.frame_end = frame_count
        strip.action_frame_start = 0
        strip.action_frame_end = frame_count
        strip.blend_type = 'REPLACE'
        strip.extrapolation = 'HOLD'
        track.mute = True  # Mute so it doesn't interfere, but exports
        arm_obj.animation_data.action = None  # Clear active action
        log(f"    Pushed to NLA track: \"{track.name}\"")

    # ── Push morph action to NLA ──
    if mesh_obj and mesh_obj.data.shape_keys and mesh_obj.data.shape_keys.animation_data:
        sk_anim = mesh_obj.data.shape_keys.animation_data
        if sk_anim.action:
            track = sk_anim.nla_tracks.new()
            track.name = anim_name
            strip = track.strips.new(anim_name, int(0), sk_anim.action)
            strip.frame_start = 0
            strip.frame_end = frame_count
            strip.action_frame_start = 0
            strip.action_frame_end = frame_count
            strip.blend_type = 'REPLACE'
            strip.extrapolation = 'HOLD'
            track.mute = True
            sk_anim.action = None
            log(f"    Pushed morph action to NLA track: \"{track.name}\"")

    # Reset all pose bones
    for pbone in arm_obj.pose.bones:
        pbone.location = (0, 0, 0)
        pbone.rotation_euler = (0, 0, 0)
        pbone.scale = (1, 1, 1)

    # Reset all shape keys
    if mesh_obj and mesh_obj.data.shape_keys:
        for kb in mesh_obj.data.shape_keys.key_blocks:
            if kb.name != 'Basis':
                kb.value = 0.0

    log(f"    ✓ \"{anim_name}\" complete.")

# ══════════════════════════════════════════════════════════════
# VERIFY
# ══════════════════════════════════════════════════════════════

section("VERIFICATION")

log(f"Actions: {len(bpy.data.actions)}")
for a in bpy.data.actions:
    log(f"  \"{a.name}\" frames=[{a.frame_range[0]:.0f}-{a.frame_range[1]:.0f}]")

nla_count = 0
if arm_obj.animation_data:
    for track in arm_obj.animation_data.nla_tracks:
        nla_count += 1
        log(f"  NLA (armature): \"{track.name}\" mute={track.mute}")
if mesh_obj and mesh_obj.data.shape_keys and mesh_obj.data.shape_keys.animation_data:
    for track in mesh_obj.data.shape_keys.animation_data.nla_tracks:
        nla_count += 1
        log(f"  NLA (morph): \"{track.name}\" mute={track.mute}")

log(f"Total NLA tracks: {nla_count}")

# Verify shape key rest values
if mesh_obj and mesh_obj.data.shape_keys:
    for kb in mesh_obj.data.shape_keys.key_blocks:
        if kb.name != 'Basis' and kb.value != 0.0:
            log(f"  WARNING: Shape key \"{kb.name}\" has non-zero rest value: {kb.value}")
            kb.value = 0.0
            log(f"    -> Fixed to 0.0")

# ══════════════════════════════════════════════════════════════
# EXPORT
# ══════════════════════════════════════════════════════════════

section("EXPORT")

# Export with REST pose position. This causes bone animations to export as
# identity transforms, which is INTENTIONAL for the website mascot:
# mascot-assistant.js drives all visual bone movement via vertex shaders,
# JS mouse tracking, and morph targets. Real bone animation data would
# conflict with these effects. Only morph/shape-key animations carry real
# data through the export.
#
# For a GLB with real bone animations (Blender preview/testing), set
# pose_position='POSE' instead — see 05_playback_test.py.
arm_obj.data.pose_position = 'REST'

# Select ONLY the armature and its children for export (exclude Icosphere etc.)
bpy.ops.object.select_all(action='DESELECT')
arm_obj.select_set(True)
for obj in bpy.data.objects:
    if obj.parent and obj.parent.name == arm_obj.name:
        obj.select_set(True)
bpy.context.view_layer.objects.active = arm_obj

log(f"Exporting to: {GLB_OUTPUT}")
log(f"Selected objects: {[o.name for o in bpy.context.selected_objects]}")

bpy.ops.export_scene.gltf(
    filepath=GLB_OUTPUT,
    export_format='GLB',
    use_selection=True,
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

file_size = os.path.getsize(GLB_OUTPUT)
log(f"Export complete! Size: {file_size:,} bytes ({file_size/1024/1024:.1f} MB)")

# ══════════════════════════════════════════════════════════════
# POST-EXPORT VERIFICATION
# ══════════════════════════════════════════════════════════════

section("POST-EXPORT VERIFICATION")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB_OUTPUT)

log("Re-imported exported GLB:")

# Check actions
log(f"  Actions: {len(bpy.data.actions)}")
for a in bpy.data.actions:
    log(f"    \"{a.name}\" [{a.frame_range[0]:.0f}-{a.frame_range[1]:.0f}]")

# Check shape keys
for obj in bpy.data.objects:
    if obj.type == 'MESH' and obj.data.shape_keys:
        for kb in obj.data.shape_keys.key_blocks:
            status = "✓" if (kb.name == 'Basis' or kb.value == 0.0) else f"✗ value={kb.value}"
            log(f"    Shape key \"{kb.name}\": {status}")

# Check bones
for obj in bpy.data.objects:
    if obj.type == 'ARMATURE':
        log(f"  Bones: {len(obj.data.bones)}")

section("ALL DONE")
log(f"Output: {GLB_OUTPUT}")
log(f"Animations: {list(ANIMS.keys())}")
log("Ready for Three.js AnimationMixer!")
