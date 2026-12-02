"""Direct multi-material .3mf exporter with Snapmaker Orca toolhead metadata."""

from pathlib import Path
from typing import Dict, Tuple, Union
import zipfile

import numpy as np

from .palettes import DEFAULT_PALETTE, PALETTES

PART_KEYS = ("1_base", "2_low", "3_mid", "4_accent")

CONTENT_TYPES_XML = """<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
  <Default Extension="config" ContentType="text/xml"/>
</Types>
"""

RELS_XML = """<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>
"""


def _deduplicate_mesh(tris: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
    """Convert (N, 3, 3) triangle soup into unique vertices and (N, 3) index array."""
    pts = np.round(tris.reshape(-1, 3), decimals=5)
    verts, inv = np.unique(pts, axis=0, return_inverse=True)
    indices = inv.reshape(-1, 3)
    return verts, indices


def _format_object_xml(obj_id: int, name: str, pindex: int, tris: np.ndarray) -> str:
    verts, indices = _deduplicate_mesh(tris)
    v_lines = [f'          <vertex x="{x:.5f}" y="{y:.5f}" z="{z:.5f}"/>' for x, y, z in verts]
    t_lines = [f'          <triangle v1="{a}" v2="{b}" v3="{c}"/>' for a, b, c in indices]
    return (
        f'    <object id="{obj_id}" name="{name}" type="model" pid="1" pindex="{pindex}">\n'
        f'      <mesh>\n'
        f'        <vertices>\n'
        + "\n".join(v_lines)
        + "\n        </vertices>\n"
        f'        <triangles>\n'
        + "\n".join(t_lines)
        + "\n        </triangles>\n"
        f'      </mesh>\n'
        f'    </object>'
    )


def save_3mf(
    parts: Dict[str, np.ndarray],
    path: Union[str, Path],
    assembly_name: str = "watch_dial",
    palette_name: str = DEFAULT_PALETTE,
) -> int:
    """Export a multi-part assembly dict to a Snapmaker Orca-ready .3mf file.

    Returns total triangle count written.
    """
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)

    palette = PALETTES[palette_name]
    head_names = palette.head_names()
    hex_colors = palette.hex_colors()
    part_map = {
        key: (idx + 1, head_names[idx], idx)
        for idx, key in enumerate(PART_KEYS)
    }

    object_blocks = []
    component_lines = []
    settings_part_blocks = []
    total_tris = 0
    next_id = 2

    for key, tris in parts.items():
        if len(tris) == 0:
            continue
        extruder, display_name, mat_idx = part_map.get(key, (1, key, 0))
        obj_id = next_id
        next_id += 1
        total_tris += len(tris)

        object_blocks.append(_format_object_xml(obj_id, display_name, mat_idx, tris))
        component_lines.append(f'        <component objectid="{obj_id}"/>')
        settings_part_blocks.append(
            f'    <part id="{obj_id}" subtype="normal_part">\n'
            f'      <metadata key="name" value="{display_name}"/>\n'
            f'      <metadata key="extruder" value="{extruder}"/>\n'
            f'    </part>'
        )

    assembly_id = next_id
    assembly_block = (
        f'    <object id="{assembly_id}" name="{assembly_name}" type="model">\n'
        f'      <components>\n'
        + "\n".join(component_lines)
        + "\n      </components>\n"
        f'    </object>'
    )

    base_mat_lines = [
        f'      <base name="{head_names[i]}" displaycolor="{hex_colors[i]}"/>'
        for i in range(4)
    ]

    model_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<model unit="millimeter" xml:lang="en-US" '
        'xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n'
        '  <resources>\n'
        '    <basematerials id="1">\n'
        + "\n".join(base_mat_lines)
        + "\n    </basematerials>\n"
        + "\n".join(object_blocks)
        + "\n"
        + assembly_block
        + "\n  </resources>\n"
        f'  <build>\n    <item objectid="{assembly_id}"/>\n  </build>\n'
        '</model>\n'
    )

    settings_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<config>\n'
        f'  <object id="{assembly_id}">\n'
        f'    <metadata key="name" value="{assembly_name}"/>\n'
        f'    <metadata key="extruder" value="1"/>\n'
        + "\n".join(settings_part_blocks)
        + "\n  </object>\n"
        '</config>\n'
    )

    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", CONTENT_TYPES_XML)
        zf.writestr("_rels/.rels", RELS_XML)
        zf.writestr("3D/3dmodel.model", model_xml)
        zf.writestr("Metadata/model_settings.config", settings_xml)

    return total_tris
