"""Curated horological 4-filament color palettes for Snapmaker U1 watch dials."""

from dataclasses import dataclass
from typing import Dict, Tuple

import numpy as np


def _hex_to_rgb01(hex_color: str) -> Tuple[float, float, float]:
    h = hex_color.lstrip("#")
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


@dataclass(frozen=True)
class DialPalette:
    name: str
    description: str
    # (filament_label, hex_color) for Snapmaker U1 toolheads 1..4
    head1_base: Tuple[str, str]
    head2_low: Tuple[str, str]
    head3_mid: Tuple[str, str]
    head4_accent: Tuple[str, str]

    def hex_colors(self) -> Tuple[str, str, str, str]:
        return (
            self.head1_base[1],
            self.head2_low[1],
            self.head3_mid[1],
            self.head4_accent[1],
        )

    def rgb_colors(self) -> np.ndarray:
        """Return (4, 3) float64 RGB colors in [0, 1] for Heads 1..4."""
        return np.array([_hex_to_rgb01(c) for c in self.hex_colors()], dtype=np.float64)

    def head_names(self) -> Tuple[str, str, str, str]:
        return (
            f"Head 1 - {self.head1_base[0]}",
            f"Head 2 - {self.head2_low[0]}",
            f"Head 3 - {self.head3_mid[0]}",
            f"Head 4 - {self.head4_accent[0]}",
        )


PALETTES: Dict[str, DialPalette] = {
    "omiwatari": DialPalette(
        name="omiwatari",
        description="Grand Seiko Omiwatari — glacier mist ice-blue, pearl frost, and fjord blued-steel",
        head1_base=("Pearl Frost White", "#EEF2F5"),
        head2_low=("Glacier Mist", "#C6D9E8"),
        head3_mid=("Slate Ice Blue", "#7B9BB6"),
        head4_accent=("Fjord Blued Steel", "#2A445E"),
    ),
    "snowflake": DialPalette(
        name="snowflake",
        description="Grand Seiko SBGA211 Snowflake — alabaster snow, brushed silver silk, and heat-blued steel",
        head1_base=("Alabaster Snow", "#F5F6F8"),
        head2_low=("Silver Silk", "#DFE4EA"),
        head3_mid=("Warm Pewter Mist", "#B9C0C8"),
        head4_accent=("Heat-Blued Steel", "#1F3C6D"),
    ),
    "lake_suwa": DialPalette(
        name="lake_suwa",
        description="Grand Seiko Lake Suwa — deep midnight indigo waters with brushed pale gold accents",
        head1_base=("Abyss Navy", "#121E33"),
        head2_low=("Midnight Indigo", "#1E3456"),
        head3_mid=("Twilight Slate Blue", "#3F628E"),
        head4_accent=("Brushed Pale Gold", "#D2B478"),
    ),
    "shunbun": DialPalette(
        name="shunbun",
        description="Grand Seiko Shunbun — muted cherry-blossom sakura blush and brushed titanium grey",
        head1_base=("Warm Alabaster", "#F3EDEB"),
        head2_low=("Muted Sakura Blush", "#E3CDD1"),
        head3_mid=("Dusty Mauve Silver", "#B59FA6"),
        head4_accent=("Titanium Slate", "#555259"),
    ),
    "matcha_moss": DialPalette(
        name="matcha_moss",
        description="Chill Botanical — warm linen ivory, soft sage mist, deep forest moss, and aged bronze",
        head1_base=("Warm Linen Ivory", "#EFECE4"),
        head2_low=("Soft Sage Mist", "#B9C7B9"),
        head3_mid=("Deep Forest Moss", "#486152"),
        head4_accent=("Aged Bronze", "#9C7E54"),
    ),
    "classic_rgb": DialPalette(
        name="classic_rgb",
        description="Original translucent RGB optical dithering over opaque white backing",
        head1_base=("Opaque Matte White", "#F5F5F5"),
        head2_low=("Translucent Red", "#E53935"),
        head3_mid=("Translucent Green", "#43A047"),
        head4_accent=("Translucent Blue", "#1E88E5"),
    ),
}

DEFAULT_PALETTE = "omiwatari"
