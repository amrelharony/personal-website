"""
04_bake_animations.py — Create 7 animation clips using pose bone keyframes.
Blender 5.0 uses layered actions — we use keyframe_insert() which works correctly.
Run: blender --background --python 04_bake_animations.py
"""
import bpy
import sys
import os
import math

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import BLEND_STEP3, BLEND_STEP4, ANIMATIONS

bpy.ops.wm.open_mainfile(filepath=BLEND_STEP3)

print(f"\n{'='*60}")
print(f"  BAKING ANIMATIONS (7 Clips)")
print(f"{'='*60}")

arm_obj = None
for obj in bpy.data.objects:
    if obj.type == 'ARMATURE':
        arm_obj = obj
        break

if not arm_obj:
    print("ERROR: No armature found!")
    sys.exit(1)

bpy.context.view_layer.objects.active = arm_obj
arm_obj.select_set(True)

if not arm_obj.animation_data:
    arm_obj.animation_data_create()


def reset_pose():
    """Reset all pose bones to rest position."""
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)
        pb.scale = (1, 1, 1)


def create_animation(anim_name, anim_def):
    """Create animation by keyframing pose bones directly."""
    bpy.ops.object.mode_set(mode='POSE')
    reset_pose()

    # Clear any existing action
    arm_obj.animation_data.action = None

    # Set all pose bones to XYZ Euler mode
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = 'XYZ'

    total_kf = 0

    for bone_name, channels in anim_def['bones'].items():
        pb = arm_obj.pose.bones.get(bone_name)
        if not pb:
            print(f"    WARNING: Bone '{bone_name}' not found")
            continue

        for channel_name, keyframes in channels.items():
            parts = channel_name.split('_')
            prop_type = parts[0]  # 'rot' or 'loc'
            axis = parts[1]       # 'x', 'y', 'z'
            axis_idx = {'x': 0, 'y': 1, 'z': 2}[axis]

            if prop_type == 'rot':
                data_path = 'rotation_euler'
            elif prop_type == 'loc':
                data_path = 'location'
            else:
                continue

            for frame, value in keyframes:
                if prop_type == 'rot':
                    value = math.radians(value)

                # Set the value on the pose bone
                current = list(getattr(pb, data_path))
                current[axis_idx] = value
                setattr(pb, data_path, current)

                # Insert keyframe
                pb.keyframe_insert(data_path=data_path, index=axis_idx, frame=frame)
                total_kf += 1

    # Get the auto-created action
    action = arm_obj.animation_data.action
    if action:
        action.name = anim_name
        action.use_fake_user = True
        # Set keyframe interpolation to BEZIER with auto handles
        for layer in action.layers:
            for strip in layer.strips:
                if hasattr(strip, 'channelbags'):
                    for bag in strip.channelbags:
                        for fcurve in bag.fcurves:
                            for kp in fcurve.keyframe_points:
                                kp.interpolation = 'BEZIER'
                                kp.handle_left_type = 'AUTO_CLAMPED'
                                kp.handle_right_type = 'AUTO_CLAMPED'

    bpy.ops.object.mode_set(mode='OBJECT')
    reset_pose()

    return action, total_kf


# Create all animations
created_actions = {}
for anim_name, anim_def in ANIMATIONS.items():
    print(f"\n  Creating: {anim_name}")
    print(f"    Frames: {anim_def['frames']}, FPS: {anim_def['fps']}, Loop: {anim_def['loop']}")
    print(f"    Bones: {', '.join(anim_def['bones'].keys())}")

    action, kf_count = create_animation(anim_name, anim_def)

    if action:
        created_actions[anim_name] = action
        print(f"    Action '{action.name}' created with {kf_count} keyframes")
    else:
        print(f"    WARNING: No action created for {anim_name}")

# Push all actions to NLA tracks
print(f"\n  Pushing {len(created_actions)} actions to NLA tracks...")

# Clear existing NLA tracks
if arm_obj.animation_data:
    while arm_obj.animation_data.nla_tracks:
        arm_obj.animation_data.nla_tracks.remove(arm_obj.animation_data.nla_tracks[0])

for anim_name, action in created_actions.items():
    # Must assign as active action first, then push
    arm_obj.animation_data.action = action
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = anim_name
    start = int(action.frame_start) if hasattr(action, 'frame_start') else 0
    strip = track.strips.new(anim_name, start, action)
    track.mute = True
    print(f"    {anim_name} -> NLA track")

arm_obj.animation_data.action = None

bpy.context.scene.render.fps = 24

# Summary
print(f"\n  Summary:")
print(f"    Actions: {len(bpy.data.actions)}")
for action in bpy.data.actions:
    fr = action.frame_range
    dur = (fr[1] - fr[0]) / 24.0
    print(f"      {action.name:<20} — frames {fr[0]:.0f}-{fr[1]:.0f} ({dur:.1f}s)")

bpy.ops.wm.save_as_mainfile(filepath=BLEND_STEP4)
print(f"\n  Saved: {BLEND_STEP4}")

print(f"\n{'='*60}")
print(f"  ANIMATIONS COMPLETE")
print(f"{'='*60}\n")
