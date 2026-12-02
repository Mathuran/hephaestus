#!/usr/bin/env python3
"""Build a Snapmaker Orca project with the hanger laid out on named plates, in printing order:
a small fit test, then section 1 (one complete half) as the prototype, then section 2.

Usage:  python3 make_orca_project.py            writes orca/utensil_hanger_v2_sections.3mf

Every mesh is rebuilt from the .scad files, so the project matches the current model. Printer, process and
filament settings come from the presets inside the installed Snapmaker Orca. Standard library only.
"""
import glob, json, os, struct, subprocess, tempfile, uuid, zipfile
from xml.sax.saxutils import quoteattr

CAD = os.path.dirname(os.path.abspath(__file__))
APP = '/Applications/Snapmaker Orca.app/Contents'
ORCA = f'{APP}/MacOS/Snapmaker_Orca'
PROFILES = f'{APP}/Resources/profiles/Snapmaker'
OUT = f'{CAD}/orca/utensil_hanger_v2_sections.3mf'

MACHINE = 'Snapmaker U1 (0.4 nozzle)'
PROCESS = '0.20mm Standard @Snapmaker U1 (0.4 nozzle)'
FILAMENT = 'Generic PLA'
WHITE, BLACK, YELLOW, RED = 1, 2, 3, 4                       # filament (toolhead) numbers
COLOURS = ['#F2F0E8', '#161616', '#F2C112', '#C8281E']

BED_ORIGIN, BED = (0.5, 1.0), 270.0                          # U1 printable area
PLATE_STRIDE = BED * 1.2                                     # Orca spaces plates a fifth of a bed apart
GLOBAL_CHANGES = {'wall_loops': '4', 'sparse_infill_density': '20%'}
PRIME_TOWER = (190, 190)                                     # only used on the multi-colour plate

STRIP = {'solid_infill_rotate_template': '0', 'brim_type': 'outer_only', 'brim_width': '5'}
GRAIN = {'solid_infill_rotate_template': '0'}
SOLID = {'sparse_infill_density': '100%'}
BRIM = {'brim_type': 'outer_only', 'brim_width': '5'}

# ------------------------------------------------------------------ meshes
EXTRA = '''include <%s/wood.scad>
part = "none";
wood_part = "none";
group = "";
layer = "";
count = 1;
which = layer == "base" ? 0 : layer == "petals" ? 1 : 2;   // the three colours of a flower part
module paint(kind) {
  if (kind == 0) { if (which == 0) collar_body(); else on_collar() { if (which == 1) flower_petals(10.4, 0.9); else flower_centre(10.4, 0.9); } }
  if (kind == 1) { if (which == 0) finial_body(); else on_finial() { if (which == 1) flower_petals(13, 1.2); else flower_centre(13, 1.2); } }
  if (kind == 2) { if (which == 0) rosette_body(); else on_rosette() { if (which == 1) flower_petals(cap_d - 0.1, 0.9); else flower_centre(cap_d - 0.1, 0.9); } }
}
module dowel_set(list) for (i = [0:len(list) - 1]) translate([0, i * 9, 0]) dowel_bar(list[i][0], list[i][1]);
b = [len_bracket, dowel]; c = [len_collar, dowel]; f = [len_finial, dowel]; p = [len_align, align_pin];
if (group == "collar") paint(0);
if (group == "finial") paint(1);
if (group == "cap") for (i = [0:count - 1]) translate([(i %% 3) * 13, floor(i / 3) * 13, 0]) paint(2);
if (group == "plugs") for (i = [0:count - 1]) translate([i * 12, 0, 0]) wood_plug();
if (group == "dowel1") dowel_set([b]);
if (group == "section1") dowel_set([b, b, b, c, f]);              // includes a spare
if (group == "section2") dowel_set([b, b, c, f, p, p, p, p, p]);  // joint pins, one spare
'''


def openscad(source, out, **defines):
    args = ['nice', '-n', '10', 'openscad', '--backend=Manifold', '--export-format', 'binstl']
    for key, value in defines.items():
        args += ['-D', f'{key}="{value}"' if isinstance(value, str) else f'{key}={value}']
    run = subprocess.run(args + ['-o', out, source], capture_output=True, text=True)
    if run.returncode or not os.path.exists(out) or 'ERROR' in run.stderr:
        raise SystemExit(f'OpenSCAD failed for {out}:\n{run.stderr}')


def load_stl(path):
    data = open(path, 'rb').read()
    count = struct.unpack_from('<I', data, 80)[0]
    vertices, index, triangles = [], {}, []
    for i in range(count):
        corners = []
        for k in range(3):
            point = struct.unpack_from('<3f', data, 96 + 50 * i + 12 * k)
            key = tuple(round(c, 4) for c in point)
            if key not in index:
                index[key] = len(vertices)
                vertices.append(key)
            corners.append(index[key])
        if len(set(corners)) == 3:
            triangles.append(corners)
    return vertices, triangles


def build_meshes(work):
    wrapper = f'{work}/extra.scad'
    open(wrapper, 'w').write(EXTRA % CAD)
    meshes = {}

    def add(name, source, **defines):
        openscad(source, f'{work}/{name}.stl', **defines)
        meshes[name] = load_stl(f'{work}/{name}.stl')

    for name in ('fit_coupon', 'peg_top', 'peg_bottom', 'bracket', 'bar'):
        add(name, f'{CAD}/hanger.scad', part=name)
    add('flat_sample', f'{CAD}/wood.scad', wood_part='sample', wood_style='flat')
    add('strip_flat', f'{CAD}/wood.scad', wood_part='strip_a', wood_style='flat')
    add('plugs', wrapper, group='plugs', count=5)
    for name in ('dowel1', 'section1', 'section2'):
        add(name, wrapper, group=name)
    for name, group, count in (('collar', 'collar', 1), ('finial', 'finial', 1), ('cap1', 'cap', 5), ('cap2', 'cap', 3)):
        for layer in ('base', 'petals', 'centre'):
            add(f'{name}_{layer}', wrapper, group=group, count=count, layer=layer)
    return meshes


# ------------------------------------------------------------------ plates: (object name, parts, bed x, bed y, settings)
def one(mesh, filament):
    return [(mesh, filament)]


def flower(group):
    return [(f'{group}_base', BLACK), (f'{group}_petals', WHITE), (f'{group}_centre', YELLOW)]


def plates():
    result = [('0 Fit test - print this first', [
        ('Fit coupon', one('fit_coupon', WHITE), 135, 175, GRAIN),
        ('Flat sample', one('flat_sample', WHITE), 135, 125, GRAIN),
        ('One peg', one('peg_top', WHITE), 100, 75, SOLID),
        ('One dowel', one('dowel1', WHITE), 170, 75, SOLID)])]
    for s in (1, 2):                      # section 1 is the left half and the prototype
        strips = [(f'Section {s} bottom strip', one('strip_flat', WHITE), 135, 110, STRIP),
                  (f'Section {s} top strip', one('strip_flat', WHITE), 135, 165, STRIP),
                  ('Screw plugs', one('plugs', WHITE), 135, 60, {})]
        ends = ['Left end bracket', 'Middle bracket'] if s == 1 else ['Right end bracket']
        black = [(name, one('bracket', BLACK), 45 + 30 * i, 135, {}) for i, name in enumerate(ends)]
        black += [(f'Top peg {i + 1}', one('peg_top', BLACK), 130 + 50 * (i % 2), 200 - 36 * (i // 2), SOLID) for i in range(4)]
        black += [(f'Bottom peg {i + 1}', one('peg_bottom', BLACK), 130 + 50 * (i % 2), 110 - 28 * (i // 2), SOLID) for i in range(4)]
        black += [('Dowels', one(f'section{s}', BLACK), 235, 135, SOLID)]
        bars = [(f'Bar {i + 1}', one('bar', BLACK), 110 + 50 * i, 135, BRIM) for i in range(2)]
        flowers = [('Flower collar', flower('collar'), 105, 130, {}),
                   ('Flower end cap', flower('finial'), 150, 130, {}),
                   ('Flower screw caps', flower(f'cap{s}'), 128, 95, {})]
        result += [(f'{s}A Section {s} - strips and plugs', strips),
                   (f'{s}B Section {s} - brackets, pegs, dowels', black),
                   (f'{s}C Section {s} - bar', bars),
                   (f'{s}D Section {s} - flowers', flowers)]
    return result


# ------------------------------------------------------------------ project settings from the installed presets
def preset(kind, name):
    index = {}
    for path in glob.glob(f'{PROFILES}/{kind}/**/*.json', recursive=True):
        data = json.load(open(path, encoding='utf-8-sig'))
        index[data.get('name')] = data
    chain, current = [], name
    while current:
        chain.append(index[current])
        current = index[current].get('inherits')
    merged = {}
    for data in reversed(chain):
        merged.update(data)
    merged.pop('inherits', None)
    merged.update({'from': 'system', 'name': name, 'type': kind})
    return merged


def project_settings(work, plate_count):
    """Let Orca itself expand the presets into the full settings block of a project."""
    process = preset('process', PROCESS)
    process.pop('wipe_tower_filament', None)                  # the command line crashes on this key
    json.dump(preset('machine', MACHINE), open(f'{work}/machine.json', 'w'))
    json.dump(process, open(f'{work}/process.json', 'w'))
    filament = preset('filament', FILAMENT)
    for i, colour in enumerate(COLOURS, 1):
        json.dump({**filament, 'filament_colour': [colour], 'default_filament_colour': [colour]}, open(f'{work}/filament{i}.json', 'w'))
    os.makedirs(f'{work}/data', exist_ok=True)
    run = subprocess.run(['nice', '-n', '10', ORCA, '--datadir', f'{work}/data',
                          '--load-settings', f'{work}/machine.json;{work}/process.json',
                          '--load-filaments', ';'.join(f'{work}/filament{i}.json' for i in range(1, 5)),
                          '--arrange', '0', '--outputdir', work, '--export-3mf', 'template.3mf', f'{work}/dowel1.stl'],
                         capture_output=True, text=True, errors='replace', timeout=180)
    if run.returncode:
        raise SystemExit(f'Snapmaker Orca could not expand the presets (exit {run.returncode})')
    with zipfile.ZipFile(f'{work}/template.3mf') as archive:
        settings = json.loads(archive.read('Metadata/project_settings.config'))
    settings.update(GLOBAL_CHANGES)
    settings['curr_bed_type'] = 'Textured PEI Plate'          # the U1's own default plate
    settings['wipe_tower_x'] = [str(PRIME_TOWER[0])] * plate_count
    settings['wipe_tower_y'] = [str(PRIME_TOWER[1])] * plate_count
    differences = settings['different_settings_to_system']
    differences[0] = ';'.join(sorted(GLOBAL_CHANGES))         # tells Orca these were changed on purpose
    return settings


# ------------------------------------------------------------------ 3MF writing
NS = ('xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" '
      'xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p"')
HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n'
MODEL_REL = 'http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel'


def uid(*key):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, 'utensil-hanger-v2/' + '/'.join(map(str, key))))


def metadata(key, value, pad):
    return f'{pad}<metadata key={quoteattr(key)} value={quoteattr(str(value))}/>\n'


def write_project(meshes, settings, layout):
    columns = int(len(layout) ** 0.5 + 0.5)
    if len(layout) ** 0.5 > columns:
        columns += 1
    files, resources, items, objects_xml, plates_xml, relations = {}, '', '', '', '', ''
    next_id, instance, summary = 1, 100, []
    for p, (plate_name, objects) in enumerate(layout):
        origin = ((p % columns) * PLATE_STRIDE, -(p // columns) * PLATE_STRIDE)
        inside = ''
        boxes = []
        for name, parts, bx, by, overrides in objects:
            points = [v for mesh, _ in parts for v in meshes[mesh][0]]
            low = [min(v[k] for v in points) for k in range(3)]
            high = [max(v[k] for v in points) for k in range(3)]
            mid = [(low[k] + high[k]) / 2 for k in range(3)]
            half = [(high[k] - low[k]) / 2 for k in range(3)]
            margin = float(overrides.get('brim_width', 0))
            box = (bx - half[0] - margin, by - half[1] - margin, bx + half[0] + margin, by + half[1] + margin)
            if box[0] < BED_ORIGIN[0] or box[1] < BED_ORIGIN[1] or box[2] > BED_ORIGIN[0] + BED or box[3] > BED_ORIGIN[1] + BED:
                raise SystemExit(f'{name} does not fit on the bed: {box}')
            for other, o in boxes:
                if box[0] < o[2] and o[0] < box[2] and box[1] < o[3] and o[1] < box[3]:
                    raise SystemExit(f'{name} overlaps {other} on plate "{plate_name}"')
            boxes.append((name, box))

            part_ids = list(range(next_id, next_id + len(parts)))
            object_id = next_id + len(parts)
            next_id = object_id + 1
            path = f'3D/Objects/object_{object_id}.model'
            body = [HEAD, f'<model unit="millimeter" xml:lang="en-US" {NS}>\n <resources>\n']
            components = settings_parts = ''
            for part_id, (mesh, filament) in zip(part_ids, parts):
                vertices, triangles = meshes[mesh]
                body.append(f'  <object id="{part_id}" p:UUID="{uid("mesh", part_id)}" type="model">\n   <mesh>\n    <vertices>\n')
                body += [f'     <vertex x="{x - mid[0]:.5f}" y="{y - mid[1]:.5f}" z="{z - mid[2]:.5f}"/>\n' for x, y, z in vertices]
                body.append('    </vertices>\n    <triangles>\n')
                body += [f'     <triangle v1="{a}" v2="{b}" v3="{c}"/>\n' for a, b, c in triangles]
                body.append('    </triangles>\n   </mesh>\n  </object>\n')
                components += (f'    <component p:path="/{path}" objectid="{part_id}" p:UUID="{uid("component", part_id)}" '
                               'transform="1 0 0 0 1 0 0 0 1 0 0 0"/>\n')
                settings_parts += (f'    <part id="{part_id}" subtype="normal_part">\n' + metadata('name', mesh, '      ')
                                   + metadata('matrix', '1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1', '      ')
                                   + metadata('extruder', filament, '      ') + '    </part>\n')
            body.append(' </resources>\n <build/>\n</model>\n')
            files[path] = ''.join(body)
            relations += f' <Relationship Target="/{path}" Id="rel-{object_id}" Type="{MODEL_REL}"/>\n'
            resources += (f'  <object id="{object_id}" p:UUID="{uid("object", object_id)}" type="model">\n   <components>\n'
                          f'{components}   </components>\n  </object>\n')
            items += (f'  <item objectid="{object_id}" p:UUID="{uid("item", object_id)}" transform="1 0 0 0 1 0 0 0 1 '
                      f'{origin[0] + bx:.4f} {origin[1] + by:.4f} {half[2]:.4f}" printable="1"/>\n')
            objects_xml += (f'  <object id="{object_id}">\n' + metadata('name', name, '    ')
                            + metadata('extruder', parts[0][1], '    ')
                            + ''.join(metadata(k, v, '    ') for k, v in sorted(overrides.items()))
                            + settings_parts + '  </object>\n')
            inside += ('    <model_instance>\n' + metadata('object_id', object_id, '      ') + metadata('instance_id', 0, '      ')
                       + metadata('identify_id', instance, '      ') + '    </model_instance>\n')
            instance += 1
        plates_xml += ('  <plate>\n' + metadata('plater_id', p + 1, '    ') + metadata('plater_name', plate_name, '    ')
                       + metadata('locked', 'false', '    ') + inside + '  </plate>\n')
        summary.append((plate_name, [o[0] for o in objects]))

    files['3D/3dmodel.model'] = (HEAD + f'<model unit="millimeter" xml:lang="en-US" {NS}>\n'
        ' <metadata name="Application">Snapmaker_Orca-2.4.1</metadata>\n'
        ' <metadata name="Snapmaker_Orca:3mfVersion">1</metadata>\n'
        ' <metadata name="Title">Utensil hanger v2</metadata>\n'
        f' <resources>\n{resources} </resources>\n <build p:UUID="{uid("build")}">\n{items} </build>\n</model>\n')
    files['3D/_rels/3dmodel.model.rels'] = (HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n'
        + relations + '</Relationships>\n')
    files['_rels/.rels'] = (HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n'
        f' <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="{MODEL_REL}"/>\n</Relationships>\n')
    files['[Content_Types].xml'] = (HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n'
        ' <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n'
        ' <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n'
        ' <Default Extension="png" ContentType="image/png"/>\n <Default Extension="gcode" ContentType="text/x.gcode"/>\n</Types>\n')
    files['Metadata/model_settings.config'] = HEAD + f'<config>\n{objects_xml}{plates_xml}</config>\n'
    files['Metadata/project_settings.config'] = json.dumps(settings, indent=4)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as archive:
        for path, text in files.items():
            archive.writestr(path, text)
    return summary


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as work:
        meshes = build_meshes(work)
        layout = plates()
        summary = write_project(meshes, project_settings(work, len(layout)), layout)
    for plate, names in summary:
        print(f'{plate}: {", ".join(names)}')
    print(f'wrote {os.path.relpath(OUT, CAD)}  ({os.path.getsize(OUT) / 1e6:.1f} MB)')
