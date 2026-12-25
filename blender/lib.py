"""Biblioteca comum dos modelos. Tudo em metros; no Blender Z e' para cima e a FRENTE e' -Y
(no jogo vira Y para cima e frente +Z).
Cada peca e' uma primitiva colorida por vertice; part() junta varias em UMA malha com pivo definido.
"""
import bpy, math, os
from mathutils import Vector, Matrix

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')

# Suavidade: formas redondas ganham mais lados e, na exportacao, toda malha fica com
# sombreamento suave ate' SUAVE graus entre faces (quinas maiores continuam vivas).
LADOS = 1.6    # multiplica os lados de esferas, cones e tornos (so' os de 6 lados ou mais)
SUAVE = 50     # graus


def lados(seg):
    return max(seg, round(seg * LADOS)) if seg >= 6 else seg


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m = bpy.data.materials.new('toon')
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = 1.0
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Col'
    nt.links.new(vc.outputs['Color'], b.inputs['Base Color'])


def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgb(h):
    h = h.lstrip('#')
    return tuple(_lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


def _fin(o, color, loc, rot, scale, smooth, top=None):
    """Aplica transformacao e pinta. top='#hex' pinta o topo em degrade' (base=color)."""
    o.matrix_world = (Matrix.Translation(Vector(loc))
                      @ (Matrix.Rotation(math.radians(rot[2]), 4, 'Z')
                         @ Matrix.Rotation(math.radians(rot[1]), 4, 'Y')
                         @ Matrix.Rotation(math.radians(rot[0]), 4, 'X'))
                      @ Matrix.Diagonal((*scale, 1)))
    me = o.data
    me.transform(o.matrix_world)
    o.matrix_world = Matrix.Identity(4)
    if scale[0] * scale[1] * scale[2] < 0:
        me.flip_normals()
    for p in me.polygons:
        p.use_smooth = smooth
    for a in list(me.color_attributes):
        me.color_attributes.remove(a)
    for uv in list(me.uv_layers):  # so' o rosto usa UV (ver uvs())
        me.uv_layers.remove(uv)
    at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    c0 = rgb(color)
    c1 = rgb(top) if top else c0
    zs = [v.co.z for v in me.vertices]
    lo, hi = min(zs), max(zs)
    for i, v in enumerate(me.vertices):
        t = (v.co.z - lo) / (hi - lo) if hi > lo else 0
        at.data[i].color = [a + (b - a) * t for a, b in zip(c0, c1)]
    me.color_attributes.active_color = at
    me.materials.clear()
    me.materials.append(bpy.data.materials['toon'])
    return o


def box(color, size=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, top=None):
    """Caixa centrada em loc. bevel em metros (2 segmentos: quina arredondada)."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    if bevel:
        o.data.transform(Matrix.Diagonal((*size, 1)))
        md = o.modifiers.new('b', 'BEVEL')
        md.width = bevel
        md.segments = 2
        bpy.ops.object.modifier_apply(modifier='b')
        size = (1, 1, 1)
    return _fin(o, color, loc, rot, size, False, top)


def ball(color, r=(0.5, 0.5, 0.5), loc=(0, 0, 0), rot=(0, 0, 0), seg=10, rings=7, smooth=True, top=None):
    """Elipsoide UV; r = raios."""
    if isinstance(r, (int, float)):
        r = (r, r, r)
    if seg >= 6:
        seg, rings = lados(seg), max(rings, round(rings * LADOS))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=1)
    return _fin(bpy.context.object, color, loc, rot, r, smooth, top)


def ico(color, r=(0.5, 0.5, 0.5), loc=(0, 0, 0), rot=(0, 0, 0), sub=1, smooth=False, top=None):
    """Icosfera (folhagem, pedra). sub=1: 20 faces; sub=2: 80. sub=1 vira 2 (suavidade)."""
    if isinstance(r, (int, float)):
        r = (r, r, r)
    sub = max(sub, 2)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1)
    return _fin(bpy.context.object, color, loc, rot, r, smooth, top)


def cone(color, r1=0.5, r2=0.0, h=1.0, loc=(0, 0, 0), rot=(0, 0, 0), seg=8, smooth=True, top=None, scale=(1, 1, 1)):
    """Tronco de cone ou cilindro (r1=r2), eixo Z, centrado em loc."""
    bpy.ops.mesh.primitive_cone_add(vertices=lados(seg), radius1=r1, radius2=r2, depth=h)
    return _fin(bpy.context.object, color, loc, rot, scale, smooth, top)


def poly(color, verts, faces, smooth=False, top=None):
    """Malha livre: verts em metros, faces com indices em ordem anti-horaria vista de fora."""
    me = bpy.data.meshes.new('poly')
    me.from_pydata(verts, [], faces)
    me.update()
    o = bpy.data.objects.new('poly', me)
    bpy.context.collection.objects.link(o)
    return _fin(o, color, (0, 0, 0), (0, 0, 0), (1, 1, 1), smooth, top)


def part(name, pieces, pivot=(0, 0, 0), parent=None):
    """Junta as pecas numa malha so'. Coordenadas das pecas e do pivo sao do MODELO inteiro."""
    bpy.ops.object.select_all(action='DESELECT')
    for p in pieces:
        p.select_set(True)
    bpy.context.view_layer.objects.active = pieces[0]
    if len(pieces) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    o.data.name = name
    o.data.transform(Matrix.Translation(-Vector(pivot)))
    o.matrix_world = Matrix.Translation(Vector(pivot))
    if parent:
        bpy.context.view_layer.update()
        o.parent = parent
        o.matrix_parent_inverse = Matrix.Identity(4)
        o.location = Vector(pivot) - parent.matrix_world.translation
    bpy.context.view_layer.update()
    return o


def group(name, pivot=(0, 0, 0), parent=None):
    """No vazio (raiz ou junta)."""
    o = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(o)
    o.location = Vector(pivot)
    if parent:
        o.parent = parent
        o.location = Vector(pivot) - parent.matrix_world.translation
    bpy.context.view_layer.update()
    return o


def uvs(o, coords):
    """Grava coordenadas UV por vertice (lista na ordem de o.data.vertices)."""
    me = o.data
    lay = me.uv_layers.new(name='UVMap')
    for loop in me.loops:
        lay.data[loop.index].uv = coords[loop.vertex_index]
    return o


def suaviza():
    """Sombreamento suave em tudo: quinas acima de SUAVE graus ficam vivas e as faces grandes
    continuam retas (normal ponderada pela area)."""
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        me = o.data
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(SUAVE))
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        md = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
        md.mode = 'FACE_AREA'
        md.keep_sharp = True
        bpy.ops.object.modifier_apply(modifier='wn')
        alvo = me.attributes.get('nalvo')  # folhagem (folhas.py): normal do volume, nao da folha
        if alvo:
            ns = [Vector(d.vector) for d in alvo.data]
            loops = [ns[l.vertex_index] if ns[l.vertex_index].length > .1 else Vector(c.vector)
                     for l, c in zip(me.loops, me.corner_normals)]
            me.normals_split_custom_set([tuple(n.normalized()) for n in loops])
            me.attributes.remove(me.attributes['nalvo'])


def export(filename):
    """Exporta TUDO da cena para assets/<filename>.glb e mostra os triangulos por raiz."""
    os.makedirs(OUT, exist_ok=True)
    suaviza()
    for r in [o for o in bpy.data.objects if o.parent is None]:
        n = 0
        for o in [r, *r.children_recursive]:
            if o.type == 'MESH':
                o.data.calc_loop_triangles()
                n += len(o.data.loop_triangles)
        print(f'MODELO {r.name}: {n} triangulos')
    path = os.path.abspath(os.path.join(OUT, filename + '.glb'))
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False,
                              export_animations=False, export_texcoords=True, export_tangents=False)
    print('EXPORTADO', path, os.path.getsize(path), 'bytes')


def preview(filename, size=(1400, 800), target=(0, 0, 0.6), dist=6.0, elev=22, azim=-25, ortho=None):
    """Renderiza uma foto em docs/fotos/<filename>.png para conferir (Workbench, rapido)."""
    sc = bpy.context.scene
    d = os.path.abspath(os.path.join(OUT, '..', 'docs', 'fotos'))
    os.makedirs(d, exist_ok=True)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    e, a = math.radians(elev), math.radians(azim)
    t = Vector(target)
    cam.location = t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
    cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    if ortho:
        cam.data.type = 'ORTHO'
        cam.data.ortho_scale = ortho
    sc.camera = cam
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light = 'STUDIO'
    sc.display.shading.color_type = 'VERTEX'
    sc.display.shading.show_cavity = True
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.render.filepath = os.path.join(d, filename + '.png')
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)
    print('FOTO', sc.render.filepath)
