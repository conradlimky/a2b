"""Contact sheet of the parts the script before it shipped (sh art/build-city.sh <city> --preview). Writes $A2B_PREVIEW, parts in name order, 4 a row from the front left."""
import bpy, math, os
from mathutils import Vector
S = bpy.context.scene; out = os.environ['A2B_PREVIEW']; parts = sorted((o for o in S.objects if o.type == 'MESH' and not o.parent), key=lambda o: o.name)
az, el, cols, sx, sy = math.radians(25), math.radians(24), 4, 3.4, 10.5; rows = -(-len(parts) // cols)
right = Vector((math.cos(az), math.sin(az), 0)); fwd = Vector((-math.sin(az), math.cos(az), 0)); back = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))); up = right.cross(-back)
for i, o in enumerate(parts): o.location = right * ((i % cols - (cols - 1) / 2) * sx) + fwd * (i // cols * sy)
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, -.002)); ground = bpy.context.object; at = ground.data.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
for d in at.data: d.color = (.36, .5, .4, 1)
try:   # Cycles reads the colours through the material; Workbench doesn't need this
    gm = bpy.data.materials.new('ground'); ground.data.materials.append(gm)
    for m in {m for o in parts for m in o.data.materials if m} | {gm}:
        m.use_nodes = True; t = m.node_tree; a = t.nodes.get('Attribute') or t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Color'; t.links.new(a.outputs['Color'], t.nodes['Principled BSDF'].inputs['Base Color'])
except Exception as e: print('PREVIEW materials:', e)
lo = (-fwd * 1.7).dot(up); hi = (fwd * ((rows - 1) * sy) + Vector((0, 0, 4.9))).dot(up); wide = cols * sx
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam; cam.data.type = 'ORTHO'; cam.data.sensor_fit = 'HORIZONTAL'; cam.data.ortho_scale = wide; cam.data.clip_end = 300
cam.location = back * 80 + up * ((lo + hi) / 2); cam.rotation_euler = (-back).to_track_quat('-Z', 'Y').to_euler()
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); S.collection.objects.link(sun); sun.data.energy = 3; sun.rotation_euler = (math.radians(50), 0, math.radians(35))
S.world = bpy.data.worlds.new('w'); S.world.color = (.8, .85, .9); S.render.resolution_x = 1600; S.render.resolution_y = round(1600 * (hi - lo) / wide); S.render.resolution_percentage = 100; S.render.filepath = out; S.view_settings.view_transform = 'Standard'; S.view_settings.exposure = .9
S.display.shading.light = 'STUDIO'; S.display.shading.color_type = 'VERTEX'; S.display.shading.show_shadows = True; S.display.shading.shadow_intensity = .25
for engine in ('BLENDER_WORKBENCH', 'CYCLES'):
    os.path.exists(out) and os.remove(out)
    try:
        S.render.engine = engine
        if engine == 'CYCLES': S.cycles.samples = 24; S.cycles.device = 'CPU'
        bpy.ops.render.render(write_still=True)
    except Exception as e: print('PREVIEW', engine, 'failed:', e)
    if os.path.exists(out): print('PREVIEW', engine, out, [o.name for o in parts]); break
