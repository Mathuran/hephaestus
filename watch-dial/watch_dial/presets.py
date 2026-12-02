"""Watch-case dimension presets and dial-foot specifications (all units in mm).

Real-watch clearance note (Seiko NH35 / NH36 / Grand Seiko 9R65 / Miyota 9015):
- Standard OEM dial plate thickness is 0.40 mm.
- Maximum practical thickness before colliding with the hour hand is ~0.56–0.60 mm.
- Default wristwatch presets use 0.24 mm solid base (3 x 0.08 mm layers) +
  0.32 mm micro-relief (4 x 0.08 mm layers) = 0.56 mm max, tapering smoothly to
  0.24 mm near the center pinion hole for generous hand-stack clearance.
"""

from dataclasses import dataclass
from typing import Dict, Tuple


@dataclass(frozen=True)
class DialPreset:
    name: str
    description: str
    outer_diameter: float
    pinion_hole_diameter: float
    visible_aperture: float
    case_diameter: float
    case_thickness: float
    lug_to_lug: float
    base_z: float = 0.24
    relief_z: float = 0.32
    taper_width: float = 1.60
    # Optional dial feet: list of (radius, angle_deg) pairs on the underside
    foot_positions: Tuple[Tuple[float, float], ...] = ()
    foot_diameter: float = 0.80
    foot_length: float = 1.80

    @property
    def r_max(self) -> float:
        return self.outer_diameter / 2.0

    @property
    def r_hole(self) -> float:
        return self.pinion_hole_diameter / 2.0

    @property
    def total_z(self) -> float:
        return self.base_z + self.relief_z


PRESETS: Dict[str, DialPreset] = {
    "nh35": DialPreset(
        name="nh35",
        description="Seiko NH35 / NH38 in 39-40mm Grand Seiko-style dress case (28.5 mm dial, 0.56 mm max Z)",
        outer_diameter=28.5,
        pinion_hole_diameter=2.1,
        visible_aperture=27.5,
        case_diameter=39.5,
        case_thickness=11.8,
        lug_to_lug=47.0,
        base_z=0.24,
        relief_z=0.32,
        taper_width=1.60,
        # Standard NH35 3-o'clock crown dial feet (~11.3 mm radius at ~38° and ~218°)
        foot_positions=((11.3, 38.0), (11.3, 218.0)),
        foot_diameter=0.80,
        foot_length=1.80,
    ),
    "sbga211": DialPreset(
        name="sbga211",
        description="Grand Seiko Snowflake SBGA211 reference scale (41.0 mm case, 34.5 mm dial, 0.56 mm max Z)",
        outer_diameter=34.5,
        pinion_hole_diameter=2.1,
        visible_aperture=33.5,
        case_diameter=41.0,
        case_thickness=12.5,
        lug_to_lug=49.0,
        base_z=0.24,
        relief_z=0.32,
        taper_width=1.80,
        foot_positions=((13.6, 38.0), (13.6, 218.0)),
        foot_diameter=0.80,
        foot_length=1.80,
    ),
    "miyota": DialPreset(
        name="miyota",
        description="Miyota 8215 / 9015 watch dial (31.0 mm dial, 0.56 mm max Z)",
        outer_diameter=31.0,
        pinion_hole_diameter=2.1,
        visible_aperture=30.0,
        case_diameter=40.0,
        case_thickness=11.5,
        lug_to_lug=47.5,
        base_z=0.24,
        relief_z=0.32,
        taper_width=1.60,
        foot_positions=((12.0, 22.0), (12.0, 202.0)),
        foot_diameter=0.80,
        foot_length=1.80,
    ),
    "pocket": DialPreset(
        name="pocket",
        description="Pocket watch / oversized display dial (44.0 mm)",
        outer_diameter=44.0,
        pinion_hole_diameter=2.5,
        visible_aperture=42.5,
        case_diameter=50.0,
        case_thickness=14.0,
        lug_to_lug=56.0,
        base_z=0.32,
        relief_z=0.48,
        taper_width=2.00,
        foot_positions=((17.5, 45.0), (17.5, 225.0)),
        foot_diameter=1.20,
        foot_length=2.20,
    ),
    "desk": DialPreset(
        name="desk",
        description="Desk clock scale dial for quartz movement (80.0 mm)",
        outer_diameter=80.0,
        pinion_hole_diameter=8.0,
        visible_aperture=77.0,
        case_diameter=92.0,
        case_thickness=24.0,
        lug_to_lug=92.0,
        base_z=0.48,
        relief_z=0.80,
        taper_width=3.20,
        foot_positions=(),
        foot_diameter=2.00,
        foot_length=3.00,
    ),
}
