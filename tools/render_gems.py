# blender -b -P render_gems.py -- <outdir> <gem indexes, e.g. 0,1> <frames> <size> <samples>
import bpy, math, sys
from mathutils import Vector
out, which, frames, size, samples = sys.argv[sys.argv.index('--')+1:]
frames, size, samples = int(frames), int(size), int(samples)

def ngon(n, r=1.0, rot=0.0, sx=1.0, sy=1.0):
    return [(r*sx*math.cos(rot+2*math.pi*i/n), r*sy*math.sin(rot+2*math.pi*i/n)) for i in range(n)]
def chamfer(pts, t):
    o = []
    n = len(pts)
    for i in range(n):
        p, a, b = Vector(pts[i]), Vector(pts[i-1]), Vector(pts[(i+1) % n])
        o += [tuple(p.lerp(a, t)), tuple(p.lerp(b, t))]
    return o
def pear():
    o = []
    for i in range(16):
        a = 2*math.pi*i/16 + math.pi/2
        w = 0.80*(1-0.42*max(0, math.sin(a))**1.5)
        o.append((w*math.cos(a), 1.03*math.sin(a) if math.sin(a) > 0 else .86*math.sin(a)))
    return o
# outline, colour
GEMS = [
 ('ruby',     chamfer(ngon(4, 1.24, math.pi/4), .16),            (0.90, 0.004, 0.05)),
 ('amber',    chamfer(ngon(6, 1.05, 0), .12),                    (1.0, 0.36, 0.0)),
 ('topaz',    chamfer(ngon(4, 1.16, 0), .08),                    (1.0, 0.80, 0.03)),
 ('emerald',  chamfer(ngon(8, 1.02, math.pi/8), .10),            (0.005, 0.72, 0.09)),
 ('sapphire', chamfer([(0,-1.0),(1.03,.12),(.62,.84),(-.62,.84),(-1.03,.12)], .10), (0.01, 0.17, 1.0)),
 ('amethyst', chamfer([(0,1.16),(1.18,-.86),(-1.18,-.86)], .15),(0.55, 0.03, 0.95)),
 ('diamond',  ngon(16, 1.0, math.pi/16),                         (0.93, 0.96, 1.0)),
]
def build(name, pts, col):
    n = len(pts)
    v, f = [], []
    def ring(s, z, half=False):
        b = len(v)
        for i in range(n):
            p = Vector(pts[i])
            if half: p = (p + Vector(pts[(i+1) % n]))/2
            v.append((p.x*s, p.y*s, z))
        return b
    g0, g1 = ring(1, -.05), ring(1, .05)
    m = ring(.84, .25, True)
    t = ring(.60, .38)
    lo = ring(.56, -.46, True)
    v.append((0, 0, -.78)); apex = len(v)-1
    for i in range(n):
        j = (i+1) % n
        f.append((g0+i, g0+j, g1+j, g1+i))
        f.append((g1+i, g1+j, m+i))
        f.append((m+i, g1+j, m+j))
        f.append((m+i, m+j, t+j))
        f.append((t+i, m+i, t+j))
        f.append((g0+j, g0+i, lo+i))
        f.append((g0+j, lo+i, lo+j))
        f.append((lo+j, lo+i, apex))
    f.append(tuple(t+i for i in range(n)))
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    # pavilion facets are coloured mirrors seen through a clear, glossy crown
    crown = bpy.data.materials.new('crown'); crown.use_nodes = True
    nt = crown.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); gl = nt.nodes.new('ShaderNodeBsdfGlass')
    gl.inputs['IOR'].default_value = 1.75; gl.inputs['Roughness'].default_value = 0.0
    gl.inputs['Color'].default_value = tuple(.35+.65*c for c in col)+(1,)
    nt.links.new(gl.outputs[0], o.inputs[0])
    pav = bpy.data.materials.new('pav'); pav.use_nodes = True
    nt = pav.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = col+(1,)
    b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = .07
    b.inputs['Emission Color'].default_value = col+(1,)
    b.inputs['Emission Strength'].default_value = .10
    me.materials.append(crown); me.materials.append(pav)
    for p in me.polygons:
        p.material_index = 1 if p.center.z < -.06 else 0
    return ob

def prism():
    import colorsys
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0)
    ob = bpy.context.object
    for i, p in enumerate(ob.data.polygons):
        h = (math.atan2(p.center.x, p.center.z)/(2*math.pi) + p.center.y*.18) % 1
        c = colorsys.hsv_to_rgb(h, .92, 1)
        m = bpy.data.materials.new('p'); m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = c+(1,); b.inputs['Metallic'].default_value = .75
        b.inputs['Roughness'].default_value = .12; b.inputs['Coat Weight'].default_value = 1
        b.inputs['Emission Color'].default_value = c+(1,); b.inputs['Emission Strength'].default_value = .35
        ob.data.materials.append(m); p.material_index = i
    return ob

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True
sc.cycles.max_bounces = 10; sc.cycles.sample_clamp_indirect = 6
sc.render.threads_mode = 'FIXED'; sc.render.threads = 4
sc.render.resolution_x = sc.render.resolution_y = size
sc.render.film_transparent = True
sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
nt = w.node_tree; bg = nt.nodes['Background']
tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeValToRGB')
nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Y'], r.inputs[0]); nt.links.new(r.outputs[0], bg.inputs[0])
r.color_ramp.elements[0].color = (.015, .015, .03, 1); r.color_ramp.elements[1].color = (.75, .8, .9, 1); r.color_ramp.elements[1].position = .85
bg.inputs[1].default_value = .8
def light(loc, sx, sy, e):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = e
    ob = bpy.data.objects.new('a', l); sc.collection.objects.link(ob); ob.location = loc
    ob.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
light((-2.2, 3, 4.5), 2.0, 2.0, 520); light((3.5, 1.2, 4), .7, 3, 300); light((-3.8, -1.6, 3), .6, 2.5, 200); light((.8, -3.5, 4), 2.5, .5, 200)
light((-.7, .9, 7), .5, .5, 60); light((1.6, 2.6, 2.2), .4, 1.2, 120)
cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam)
cd.type = 'ORTHO'; cd.ortho_scale = 2.36; cam.location = (0, 0, 6); sc.camera = cam
for gi in map(int, which.split(',')):
    ob = prism() if gi == 7 else build(*GEMS[gi])
    for k in range(frames):
        ob.rotation_euler = (0, 2*math.pi*k/frames, 0)
        sc.render.filepath = f'{out}/{gi}_{k:02d}.png'
        bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(ob)
