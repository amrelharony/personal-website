"""
05_playback_test.py — Interactive Animation Preview

Sets up a visual test scene in Blender GUI for manual animation inspection.
Run in GUI:  blender --python 05_playback_test.py

Features:
  - Imports mascot GLB
  - Gray ground plane + 3-point cyberpunk lighting (cyan key, magenta rim)
  - Camera at 3/4 view with slow turntable rotation
  - EEVEE renderer with bloom
  - Press 1-8 to switch animations (Idle, Listening, Talking, etc.)
  - Console prints which animation is playing

Blender 5.0 compatible.
"""

import bpy
import sys
import os
import math
from mathutils import Vector, Euler

# ═══════════════════════════════════════════════════════════════
# CONFIGURATION
# ═══════════════════════════════════════════════════════════════

CONFIG = {
    'GLB_PATH': r"D:\Claude Desktop\Personal Website\Assets\mascot.glb",
    'ANIM_KEYS': {
        'ONE':   'Idle',
        'TWO':   'Listening',
        'THREE': 'Talking',
        'FOUR':  'Happy',
        'FIVE':  'Thinking',
        'SIX':   'Confused',
        'SEVEN': 'Wave',
        'EIGHT': 'Enter',
    },
    'CAMERA_DISTANCE': 3.0,
    'CAMERA_HEIGHT': 1.0,
    'TURNTABLE_SPEED': 0.3,  # degrees per frame
    # Lighting colors (RGBA)
    'KEY_COLOR':  (0.0, 0.85, 0.95, 1.0),    # cyan
    'RIM_COLOR':  (0.95, 0.1, 0.65, 1.0),     # magenta
    'FILL_COLOR': (0.3, 0.3, 0.42, 1.0),      # cool gray-blue
    'KEY_ENERGY': 200,
    'RIM_ENERGY': 150,
    'FILL_ENERGY': 50,
    'GROUND_COLOR': (0.08, 0.08, 0.10, 1.0),  # dark gray
}

# CLI override
argv = sys.argv
if "--" in argv:
    custom_args = argv[argv.index("--") + 1:]
    if custom_args:
        CONFIG['GLB_PATH'] = custom_args[0]


# ═══════════════════════════════════════════════════════════════
# GLOBAL STATE
# ═══════════════════════════════════════════════════════════════

_turntable_empty = None
_arm_obj = None
_mesh_obj = None
_morph_actions = {}  # anim_name -> action on shape keys
addon_keymaps = []


# ═══════════════════════════════════════════════════════════════
# SCENE SETUP
# ═══════════════════════════════════════════════════════════════

def find_objects():
    """Find armature and mesh objects."""
    arm = mesh = None
    for obj in bpy.data.objects:
        if obj.type == 'ARMATURE' and arm is None:
            arm = obj
        elif obj.type == 'MESH' and mesh is None:
            mesh = obj
    return arm, mesh


def setup_lighting():
    """Create 3-point cyberpunk lighting."""
    # Key light — cyan, front-left above
    key = bpy.data.lights.new(name="Key_Light", type='AREA')
    key.color = CONFIG['KEY_COLOR'][:3]
    key.energy = CONFIG['KEY_ENERGY']
    key.size = 2.0
    key_obj = bpy.data.objects.new("Key_Light", key)
    bpy.context.collection.objects.link(key_obj)
    key_obj.location = (-2.5, -2.5, 3.0)
    key_obj.rotation_euler = (math.radians(45), 0, math.radians(-35))

    # Rim light — magenta, back-right above
    rim = bpy.data.lights.new(name="Rim_Light", type='AREA')
    rim.color = CONFIG['RIM_COLOR'][:3]
    rim.energy = CONFIG['RIM_ENERGY']
    rim.size = 1.5
    rim_obj = bpy.data.objects.new("Rim_Light", rim)
    bpy.context.collection.objects.link(rim_obj)
    rim_obj.location = (2.0, 2.0, 2.5)
    rim_obj.rotation_euler = (math.radians(130), 0, math.radians(145))

    # Fill light — cool gray, front-right low
    fill = bpy.data.lights.new(name="Fill_Light", type='AREA')
    fill.color = CONFIG['FILL_COLOR'][:3]
    fill.energy = CONFIG['FILL_ENERGY']
    fill.size = 3.0
    fill_obj = bpy.data.objects.new("Fill_Light", fill)
    bpy.context.collection.objects.link(fill_obj)
    fill_obj.location = (2.0, -1.5, 0.5)
    fill_obj.rotation_euler = (math.radians(70), 0, math.radians(55))


def setup_ground():
    """Create neutral gray ground plane."""
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, -1.0))
    plane = bpy.context.active_object
    plane.name = "Ground_Plane"

    mat = bpy.data.materials.new(name="Ground_Mat")
    mat.use_nodes = False
    mat.diffuse_color = CONFIG['GROUND_COLOR']
    plane.data.materials.append(mat)


def setup_camera():
    """Create camera at 3/4 view with turntable empty."""
    global _turntable_empty

    # Turntable empty at model center
    bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0, 0, 0))
    _turntable_empty = bpy.context.active_object
    _turntable_empty.name = "Turntable"

    # Camera
    cam_data = bpy.data.cameras.new(name="Preview_Camera")
    cam_data.lens = 60
    cam_obj = bpy.data.objects.new("Preview_Camera", cam_data)
    bpy.context.collection.objects.link(cam_obj)

    dist = CONFIG['CAMERA_DISTANCE']
    height = CONFIG['CAMERA_HEIGHT']
    angle = math.radians(35)
    cam_obj.location = (
        dist * math.sin(angle),
        -dist * math.cos(angle),
        height,
    )

    # Parent camera to turntable
    cam_obj.parent = _turntable_empty

    # Track-to constraint pointing at armature origin
    constraint = cam_obj.constraints.new(type='TRACK_TO')
    constraint.target = _turntable_empty
    constraint.track_axis = 'TRACK_NEGATIVE_Z'
    constraint.up_axis = 'UP_Y'

    # Set as active camera
    bpy.context.scene.camera = cam_obj


def setup_renderer():
    """Configure EEVEE with bloom."""
    scene = bpy.context.scene

    # Try EEVEE Next (Blender 4.0+/5.0)
    try:
        scene.render.engine = 'BLENDER_EEVEE_NEXT'
    except Exception:
        try:
            scene.render.engine = 'BLENDER_EEVEE'
        except Exception:
            print("WARNING: Could not set EEVEE renderer")

    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720

    # Bloom — try legacy API then compositor fallback
    try:
        if hasattr(scene.eevee, 'use_bloom'):
            scene.eevee.use_bloom = True
            scene.eevee.bloom_threshold = 0.5
            scene.eevee.bloom_intensity = 0.4
    except (AttributeError, TypeError):
        # Blender 5.0: bloom may be compositor-based
        try:
            scene.use_nodes = True
            tree = scene.node_tree
            if tree:
                # Add Glare node between Render Layers and Composite
                rl_node = None
                comp_node = None
                for node in tree.nodes:
                    if node.type == 'R_LAYERS':
                        rl_node = node
                    elif node.type == 'COMPOSITE':
                        comp_node = node
                if rl_node and comp_node:
                    glare = tree.nodes.new(type='CompositorNodeGlare')
                    glare.glare_type = 'BLOOM'
                    glare.threshold = 0.5
                    glare.size = 6
                    # Rewire
                    for link in list(tree.links):
                        if link.from_node == rl_node and link.to_node == comp_node:
                            tree.links.remove(link)
                    tree.links.new(rl_node.outputs['Image'], glare.inputs['Image'])
                    tree.links.new(glare.outputs['Image'], comp_node.inputs['Image'])
        except Exception:
            pass

    # Viewport shading
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            for space in area.spaces:
                if space.type == 'VIEW_3D':
                    space.shading.type = 'MATERIAL'
                    break


def build_morph_action_map():
    """Map animation names to their shape key actions on the mesh."""
    global _morph_actions, _mesh_obj
    _morph_actions = {}

    if not _mesh_obj or not _mesh_obj.data.shape_keys:
        return
    sk = _mesh_obj.data.shape_keys
    if not sk.animation_data:
        return

    for track in sk.animation_data.nla_tracks:
        for strip in track.strips:
            if strip.action:
                _morph_actions[track.name] = strip.action


# ═══════════════════════════════════════════════════════════════
# TURNTABLE HANDLER
# ═══════════════════════════════════════════════════════════════

def turntable_handler(scene):
    """Rotate turntable empty each frame."""
    global _turntable_empty
    if _turntable_empty:
        _turntable_empty.rotation_euler[2] += math.radians(CONFIG['TURNTABLE_SPEED'])


# ═══════════════════════════════════════════════════════════════
# ANIMATION SWITCH OPERATOR
# ═══════════════════════════════════════════════════════════════

class ANIMQA_OT_switch_animation(bpy.types.Operator):
    """Switch to a specific animation clip"""
    bl_idname = "animqa.switch_animation"
    bl_label = "Switch Animation"
    bl_options = {'REGISTER'}

    anim_name: bpy.props.StringProperty(name="Animation Name")

    def execute(self, context):
        global _arm_obj, _mesh_obj, _morph_actions

        if not _arm_obj:
            self.report({'WARNING'}, "No armature found")
            return {'CANCELLED'}

        anim_name = self.anim_name

        # Find bone action
        bone_action = bpy.data.actions.get(anim_name)
        if not bone_action:
            # Try searching NLA tracks
            if _arm_obj.animation_data:
                for track in _arm_obj.animation_data.nla_tracks:
                    if track.name == anim_name:
                        for strip in track.strips:
                            if strip.action:
                                bone_action = strip.action
                                break
                        break

        if not bone_action:
            self.report({'WARNING'}, f"Action '{anim_name}' not found")
            return {'CANCELLED'}

        # Set bone animation
        if not _arm_obj.animation_data:
            _arm_obj.animation_data_create()
        _arm_obj.animation_data.action = bone_action

        # Set morph animation if available
        if _mesh_obj and _mesh_obj.data.shape_keys:
            sk = _mesh_obj.data.shape_keys
            if not sk.animation_data:
                sk.animation_data_create()
            morph_action = _morph_actions.get(anim_name)
            if morph_action:
                sk.animation_data.action = morph_action

        # Set frame range and reset
        fr = bone_action.frame_range
        context.scene.frame_start = int(fr[0])
        context.scene.frame_end = int(fr[1])
        context.scene.frame_set(int(fr[0]))

        # Start playback
        try:
            bpy.ops.screen.animation_play()
        except Exception:
            pass

        print(f"\n  >>> Playing: {anim_name}  (frames {int(fr[0])}-{int(fr[1])}, "
              f"{(fr[1]-fr[0])/context.scene.render.fps:.2f}s)")

        return {'FINISHED'}


# ═══════════════════════════════════════════════════════════════
# REGISTRATION
# ═══════════════════════════════════════════════════════════════

classes = [ANIMQA_OT_switch_animation]


def register_keymaps():
    """Register keyboard shortcuts 1-8 for animation switching."""
    global addon_keymaps
    wm = bpy.context.window_manager
    kc = wm.keyconfigs.addon
    if not kc:
        print("WARNING: Could not access addon keyconfig")
        return

    km = kc.keymaps.new(name='3D View', space_type='VIEW_3D')

    for key_name, anim_name in CONFIG['ANIM_KEYS'].items():
        kmi = km.keymap_items.new(
            'animqa.switch_animation', key_name, 'PRESS'
        )
        kmi.properties.anim_name = anim_name
        addon_keymaps.append((km, kmi))


def unregister_keymaps():
    """Clean up keymaps."""
    global addon_keymaps
    for km, kmi in addon_keymaps:
        try:
            km.keymap_items.remove(kmi)
        except Exception:
            pass
    addon_keymaps.clear()


def register():
    for cls in classes:
        try:
            bpy.utils.register_class(cls)
        except Exception:
            pass
    register_keymaps()


def unregister():
    unregister_keymaps()
    for cls in reversed(classes):
        try:
            bpy.utils.unregister_class(cls)
        except Exception:
            pass
    # Remove turntable handler
    if turntable_handler in bpy.app.handlers.frame_change_post:
        bpy.app.handlers.frame_change_post.remove(turntable_handler)


# ═══════════════════════════════════════════════════════════════
# MAIN SETUP
# ═══════════════════════════════════════════════════════════════

def setup_scene():
    """Full scene setup: import model, lighting, camera, renderer."""
    global _arm_obj, _mesh_obj

    print("\n" + "=" * 60)
    print("  ANIMATION PLAYBACK TEST")
    print("=" * 60)

    # Start clean
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # Import mascot
    print(f"\n  Importing: {CONFIG['GLB_PATH']}")
    try:
        bpy.ops.import_scene.gltf(filepath=CONFIG['GLB_PATH'])
    except Exception as e:
        print(f"  FATAL: Could not import GLB: {e}")
        return False

    _arm_obj, _mesh_obj = find_objects()
    if not _arm_obj:
        print("  FATAL: No armature found in GLB!")
        return False

    print(f"  Armature: {_arm_obj.name}")
    print(f"  Mesh: {_mesh_obj.name if _mesh_obj else 'NOT FOUND'}")
    print(f"  Actions: {len(bpy.data.actions)}")

    # Build morph action map
    build_morph_action_map()

    # Setup scene elements
    print("\n  Setting up scene...")
    try:
        setup_ground()
        print("    Ground plane \u2713")
    except Exception as e:
        print(f"    Ground plane FAILED: {e}")

    try:
        setup_lighting()
        print("    3-point cyberpunk lighting \u2713")
    except Exception as e:
        print(f"    Lighting FAILED: {e}")

    try:
        setup_camera()
        print("    Camera + turntable \u2713")
    except Exception as e:
        print(f"    Camera FAILED: {e}")

    try:
        setup_renderer()
        print("    EEVEE renderer + bloom \u2713")
    except Exception as e:
        print(f"    Renderer FAILED: {e}")

    # Register turntable handler
    if turntable_handler not in bpy.app.handlers.frame_change_post:
        bpy.app.handlers.frame_change_post.append(turntable_handler)
    print("    Turntable handler \u2713")

    # Set frame rate
    bpy.context.scene.render.fps = 24
    bpy.context.scene.frame_start = 0
    bpy.context.scene.frame_end = 120

    # Auto-play Idle if available
    idle_action = bpy.data.actions.get('Idle')
    if idle_action:
        if not _arm_obj.animation_data:
            _arm_obj.animation_data_create()
        _arm_obj.animation_data.action = idle_action
        fr = idle_action.frame_range
        bpy.context.scene.frame_start = int(fr[0])
        bpy.context.scene.frame_end = int(fr[1])
        # Set morph too
        if _mesh_obj and _mesh_obj.data.shape_keys:
            sk = _mesh_obj.data.shape_keys
            if not sk.animation_data:
                sk.animation_data_create()
            morph = _morph_actions.get('Idle')
            if morph:
                sk.animation_data.action = morph
        print("    Auto-playing Idle \u2713")

    return True


def print_instructions():
    """Print keyboard shortcut instructions."""
    print("\n" + "=" * 60)
    print("  KEYBOARD SHORTCUTS (in 3D Viewport)")
    print("=" * 60)
    for key_name, anim_name in CONFIG['ANIM_KEYS'].items():
        # Convert Blender key name to readable
        num = {
            'ONE': '1', 'TWO': '2', 'THREE': '3', 'FOUR': '4',
            'FIVE': '5', 'SIX': '6', 'SEVEN': '7', 'EIGHT': '8',
        }.get(key_name, key_name)
        exists = '\u2713' if bpy.data.actions.get(anim_name) else '\u2717 (not found)'
        print(f"    [{num}]  {anim_name}  {exists}")
    print()
    print("  Camera slowly rotates (turntable).")
    print("  Press Space to pause/resume playback.")
    print("=" * 60 + "\n")


# ═══════════════════════════════════════════════════════════════
# ENTRY POINT
# ═══════════════════════════════════════════════════════════════

try:
    # Unregister first in case of re-run
    try:
        unregister()
    except Exception:
        pass

    if setup_scene():
        register()
        print_instructions()
    else:
        print("\n  Scene setup failed — check errors above\n")

except Exception as e:
    print(f"\nFATAL ERROR: {e}")
    import traceback
    traceback.print_exc()
