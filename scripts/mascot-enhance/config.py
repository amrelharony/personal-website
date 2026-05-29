"""
config.py — Shared constants for mascot enhancement pipeline.

IMPORTANT: Blender GLB uses Z-up coordinate system internally.
The mesh height runs along Z (-0.95 to +0.95), NOT Y.
Three.js GLTF loader converts Z-up to Y-up automatically, so the
shader masks reference Y. But in Blender scripts, we must use Z.

Axis mapping (Blender → Three.js):
  Blender X → Three.js X
  Blender Y → Three.js -Z (negated)
  Blender Z → Three.js Y
"""

import math

# ── Paths ──
GLB_INPUT = r"D:\Claude Desktop\Personal Website\Assets\mascot.glb"
GLB_OUTPUT = r"D:\Claude Desktop\Personal Website\Assets\mascot.glb"
BLEND_STEP2 = r"D:\Claude Desktop\Personal Website\scripts\mascot-enhance\mascot_step2.blend"
BLEND_STEP3 = r"D:\Claude Desktop\Personal Website\scripts\mascot-enhance\mascot_step3.blend"
BLEND_STEP4 = r"D:\Claude Desktop\Personal Website\scripts\mascot-enhance\mascot_step4.blend"

# ── Facial Region Bounds (Blender Z-up coordinate space) ──
# "up" = Z in Blender, "forward" = -Y in Blender, "right" = +X in Blender
#
# Shader mask (Three.js Y) → Blender Z
# Shader mask (Three.js Z) → Blender -Y (so z>0 in shader = y<0 in Blender)

REGIONS = {
    'brows': {
        'z_min': 0.70, 'z_max': 0.85,
        'x_abs_max': 0.30,
        'y_max': 0.0,  # front-facing (shader z>0 = blender y<0)
    },
    'eye_upper': {
        'z_min': 0.62, 'z_max': 0.78,
        'x_abs_min': 0.12, 'x_abs_max': 0.25,
        'y_max': 0.0,
    },
    'eye_lower': {
        'z_min': 0.55, 'z_max': 0.62,
        'x_abs_min': 0.12, 'x_abs_max': 0.25,
        'y_max': 0.0,
    },
    'cheeks': {
        'z_min': 0.45, 'z_max': 0.65,
        'x_abs_min': 0.15, 'x_abs_max': 0.35,
        'y_max': 0.0,
    },
    'mouth_corners': {
        'z_min': 0.44, 'z_max': 0.52,
        'x_abs_min': 0.08, 'x_abs_max': 0.18,
        'y_max': 0.0,
    },
    'upper_lip': {
        'z_min': 0.44, 'z_max': 0.50,
        'x_abs_max': 0.10,
        'y_max': 0.0,
    },
    'lower_lip_chin': {
        'z_min': 0.38, 'z_max': 0.46,
        'x_abs_max': 0.15,
        'y_max': 0.0,
    },
    'jaw': {
        'z_min': 0.38, 'z_max': 0.56,
        'y_max': 0.0,
    },
    'head_top': {
        'z_min': 0.80, 'z_max': 0.95,
    },
    'torso': {
        'z_min': -0.30, 'z_max': 0.30,
    },
}

# ── Shape Key Definitions ──
# Displacements in Blender space (Z-up):
#   shader Y displacement → Blender Z displacement
#   shader Z displacement → Blender -Y displacement
#   shader X displacement → Blender X displacement
# mode: 'direct', 'outward' = sign(x)*mag, 'inward' = -sign(x)*mag

SHAPE_KEYS = {
    'smile': [
        ('mouth_corners', 'z', 0.015, 'direct'),       # shader: corners Y↑
        ('mouth_corners', 'y', -0.005, 'direct'),      # shader: corners Z+ (forward)
        ('cheeks', 'x', 0.008, 'outward'),             # push cheeks outward
        ('upper_lip', 'z', 0.003, 'direct'),           # slight lip raise
    ],
    'frown': [
        ('mouth_corners', 'z', -0.012, 'direct'),
        ('lower_lip_chin', 'z', -0.005, 'direct'),
    ],
    'eyebrow_raise': [
        ('brows', 'z', 0.020, 'direct'),
    ],
    'eyebrow_furrow': [
        ('brows', 'z', -0.012, 'direct'),
        ('brows', 'x', 0.008, 'inward'),
    ],
    'surprise': [
        ('brows', 'z', 0.025, 'direct'),
        ('eye_upper', 'z', 0.010, 'direct'),
        ('jaw', 'z', -0.020, 'direct'),
        ('jaw', 'y', -0.008, 'direct'),                # jaw forward
    ],
    'squint': [
        ('eye_upper', 'z', -0.008, 'direct'),
        ('eye_lower', 'z', 0.006, 'direct'),
    ],
    'puff_cheeks': [
        ('cheeks', 'x', 0.025, 'outward'),
        ('cheeks', 'y', -0.015, 'direct'),             # cheeks forward
    ],
    'sad': [
        ('brows', 'z', -0.008, 'direct'),
        ('brows', 'x', 0.005, 'inward'),
        ('mouth_corners', 'z', -0.010, 'direct'),
        ('head_top', 'z', -0.005, 'direct'),
    ],
}

# ── Bone Positions (Blender Z-up space) ──
# Z = height, Y = depth (forward = -Y), X = left/right

BONES = {
    'root':          (0.0, 0.0, -0.95),
    'hips':          (0.0, 0.0, -0.30),
    'spine':         (0.0, 0.0,  0.00),
    'chest':         (0.0, 0.0,  0.20),
    'neck':          (0.0, 0.0,  0.40),
    'head':          (0.0, 0.0,  0.55),
    'head_end':      (0.0, 0.0,  0.95),
    'shoulder.L':    (-0.15, 0.0, 0.35),
    'upper_arm.L':   (-0.30, 0.0, 0.25),
    'forearm.L':     (-0.42, 0.0, 0.05),
    'hand.L':        (-0.50, 0.0, -0.10),
    'shoulder.R':    (0.15, 0.0, 0.35),
    'upper_arm.R':   (0.30, 0.0, 0.25),
    'forearm.R':     (0.42, 0.0, 0.05),
    'hand.R':        (0.50, 0.0, -0.10),
    'upper_leg.L':   (-0.12, 0.0, -0.40),
    'lower_leg.L':   (-0.12, 0.0, -0.65),
    'foot.L':        (-0.12, -0.05, -0.90),
    'upper_leg.R':   (0.12, 0.0, -0.40),
    'lower_leg.R':   (0.12, 0.0, -0.65),
    'foot.R':        (0.12, -0.05, -0.90),
}

# Bone hierarchy: parent -> [children]
BONE_HIERARCHY = {
    'root': ['hips'],
    'hips': ['spine', 'upper_leg.L', 'upper_leg.R'],
    'spine': ['chest'],
    'chest': ['neck', 'shoulder.L', 'shoulder.R'],
    'neck': ['head'],
    'head': ['head_end'],
    'shoulder.L': ['upper_arm.L'],
    'upper_arm.L': ['forearm.L'],
    'forearm.L': ['hand.L'],
    'shoulder.R': ['upper_arm.R'],
    'upper_arm.R': ['forearm.R'],
    'forearm.R': ['hand.R'],
    'upper_leg.L': ['lower_leg.L'],
    'lower_leg.L': ['foot.L'],
    'upper_leg.R': ['lower_leg.R'],
    'lower_leg.R': ['foot.R'],
}

# ── Animation Definitions ──
# All rotations in degrees. In Blender Z-up:
#   rot_x = pitch (forward/back lean)
#   rot_y = roll
#   rot_z = yaw (turn left/right, also up-axis rotation)
# loc_z = vertical displacement (up/down)

ANIMATIONS = {
    'idle': {
        'fps': 24, 'frames': 60, 'loop': True,
        'bones': {
            'spine':  {'rot_z': [(0, 0), (15, 2), (30, 0), (45, -2), (60, 0)]},
            'chest':  {'rot_z': [(0, 0), (15, -1.5), (30, 0), (45, 1.5), (60, 0)]},
            'head':   {'rot_x': [(0, 0), (20, 1), (40, -1), (60, 0)]},
            'hips':   {'loc_z': [(0, 0), (30, 0.005), (60, 0)]},
        }
    },
    'walk_cycle': {
        'fps': 24, 'frames': 32, 'loop': True,
        'bones': {
            'hips':        {'loc_z': [(0, -0.01), (8, 0.01), (16, -0.01), (24, 0.01), (32, -0.01)]},
            'upper_leg.L': {'rot_x': [(0, 30), (8, 0), (16, -30), (24, 0), (32, 30)]},
            'upper_leg.R': {'rot_x': [(0, -30), (8, 0), (16, 30), (24, 0), (32, -30)]},
            'lower_leg.L': {'rot_x': [(0, -5), (8, -45), (16, -5), (24, 0), (32, -5)]},
            'lower_leg.R': {'rot_x': [(0, -5), (8, 0), (16, -5), (24, -45), (32, -5)]},
            'upper_arm.L': {'rot_x': [(0, -20), (8, 0), (16, 20), (24, 0), (32, -20)]},
            'upper_arm.R': {'rot_x': [(0, 20), (8, 0), (16, -20), (24, 0), (32, 20)]},
            'spine':       {'rot_z': [(0, -3), (8, 0), (16, 3), (24, 0), (32, -3)]},
        }
    },
    'wave': {
        'fps': 24, 'frames': 36, 'loop': False,
        'bones': {
            'upper_arm.R': {'rot_y': [(0, 0), (8, -120), (28, -120), (36, 0)]},
            'forearm.R':   {'rot_y': [(0, 0), (8, -30), (28, -30), (36, 0)]},
            'hand.R':      {'rot_z': [(8, 0), (12, 25), (16, -25), (20, 25), (24, -25), (28, 0)]},
            'head':        {'rot_y': [(0, 0), (8, -5), (28, -5), (36, 0)]},
        }
    },
    'celebration': {
        'fps': 24, 'frames': 48, 'loop': False,
        'bones': {
            'hips':        {'loc_z': [(0, 0), (8, -0.03), (14, 0.15), (20, 0.15), (28, 0), (36, -0.01), (48, 0)]},
            'upper_arm.L': {'rot_y': [(0, 0), (8, 0), (14, 150), (28, 150), (36, 0), (48, 0)]},
            'upper_arm.R': {'rot_y': [(0, 0), (8, 0), (14, -150), (28, -150), (36, 0), (48, 0)]},
            'upper_leg.L': {'rot_x': [(0, 0), (8, 30), (14, -15), (28, -15), (36, 0), (48, 0)]},
            'upper_leg.R': {'rot_x': [(0, 0), (8, 30), (14, -15), (28, -15), (36, 0), (48, 0)]},
            'spine':       {'rot_x': [(0, 0), (8, 5), (14, -5), (28, -5), (36, 0), (48, 0)]},
        }
    },
    'thinking': {
        'fps': 24, 'frames': 60, 'loop': False,
        'bones': {
            'upper_arm.L': {'rot_x': [(0, 0), (15, 60), (45, 60), (60, 0)],
                            'rot_y': [(0, 0), (15, 40), (45, 40), (60, 0)]},
            'forearm.L':   {'rot_x': [(0, 0), (15, 90), (45, 90), (60, 0)]},
            'head':        {'rot_y': [(0, 0), (15, 8), (45, 8), (60, 0)],
                            'rot_x': [(0, 0), (15, 5), (45, 5), (60, 0)]},
            'spine':       {'rot_z': [(0, 0), (15, -3), (45, -3), (60, 0)]},
        }
    },
    'nod': {
        'fps': 24, 'frames': 24, 'loop': False,
        'bones': {
            'head': {'rot_x': [(0, 0), (6, -12), (12, 0), (18, -10), (24, 0)]},
            'neck': {'rot_x': [(0, 0), (6, -6), (12, 0), (18, -5), (24, 0)]},
        }
    },
    'head_shake': {
        'fps': 24, 'frames': 24, 'loop': False,
        'bones': {
            'head': {'rot_z': [(0, 0), (6, 15), (12, -15), (18, 10), (24, 0)]},
            'neck': {'rot_z': [(0, 0), (6, 7), (12, -7), (18, 5), (24, 0)]},
        }
    },
}
