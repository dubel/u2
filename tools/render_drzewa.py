"""Atlas 4 drzew (sprite'y) z modeli estadiodagruz (ez-tree, MIT). blender -b --python tools/render_drzewa.py -- drzewa.glb"""
import bpy, sys, os, mathutils, math
src = sys.argv[sys.argv.index("--") + 1]; R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); sc = bpy.context.scene
mesh = [o for o in bpy.data.objects if o.type == "MESH"]; grp = {}
for sp, k in (("Dab", 0), ("Jesion", 1), ("Brzoza", 0), ("Dab", 2)):      # pierwsze wystąpienie: kora i liście tej samej sztuki
    first = lambda part: sorted((o for o in mesh if o.parent.name == f"Drzewa_{sp}_{k}_{part}"), key=lambda o: o.name)[0]
    grp[f"{len(grp)}_{sp}"] = [first("Kora"), first("Liscie")]
sc.render.engine = "CYCLES"; sc.cycles.samples = 48; sc.cycles.device = "CPU"; sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = 512; sc.view_settings.view_transform = "Standard"
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .75
l = bpy.data.objects.new("s", bpy.data.lights.new("s", "SUN")); l.data.energy = 1.6; l.rotation_euler = (math.radians(35), math.radians(20), 0); sc.collection.objects.link(l)
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = "ORTHO"
for i, (k, objs) in enumerate(list(sorted(grp.items()))[:4]):
    for o in mesh: o.hide_render = o not in objs
    P = [o.matrix_world @ mathutils.Vector(c) for o in objs for c in o.bound_box]; lo = [min(p[a] for p in P) for a in range(3)]; hi = [max(p[a] for p in P) for a in range(3)]
    s = max(hi[2] - lo[2], hi[0] - lo[0]) * 1.04; c = mathutils.Vector(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2] + s / 2)); e = math.radians(12)
    cam.data.ortho_scale = s; cam.location = c + mathutils.Vector((0, -60 * math.cos(e), 60 * math.sin(e))); cam.rotation_euler = (math.pi / 2 - e, 0, 0); sc.render.filepath = f"{R}/build/drzewo_{i}.png"; bpy.ops.render.render(write_still=True); print("DRZEWO", k, round(s, 1))
