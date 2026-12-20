"""diegetic_sign.py: pre-bake crisp bilingual Arabic RTL and English sign decals to PNG.

Run with toon-video-studio/.venv Python (which has Pillow + arabic-reshaper + python-bidi)
before Blender loads the decal onto a 3D beveled sign board.

CLI usage:
    python diegetic_sign.py --text "ورشة القصص" --lang ar --out sign_ar.png --style neon
    python diegetic_sign.py --text "STORY LAB" --lang en --out sign_en.png --style wood
"""
import argparse
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

try:
    import arabic_reshaper
    from bidi.algorithm import get_display
    HAS_ARABIC_SHAPING = True
except ImportError:
    HAS_ARABIC_SHAPING = False


STYLES = {
    "neon": {
        "bg": (18, 16, 38, 255),
        "border": (255, 72, 168, 255),
        "text": (255, 244, 252, 255),
        "glow": (255, 64, 172, 210),
        "sub": (82, 238, 255, 255),
    },
    "wood": {
        "bg": (72, 46, 28, 255),
        "border": (214, 174, 114, 255),
        "text": (252, 240, 214, 255),
        "glow": None,
        "sub": (224, 186, 128, 255),
    },
    "enamel": {
        "bg": (32, 42, 74, 255),
        "border": (244, 236, 220, 255),
        "text": (255, 252, 244, 255),
        "glow": None,
        "sub": (235, 186, 98, 255),
    },
    "gold": {
        "bg": (44, 26, 28, 255),
        "border": (232, 182, 92, 255),
        "text": (252, 224, 146, 255),
        "glow": (255, 192, 86, 150),
        "sub": (232, 196, 144, 255),
    },
}


def shape_text(text: str, lang: str) -> str:
    if lang == "ar":
        if not HAS_ARABIC_SHAPING:
            print("[diegetic_sign] WARNING: arabic-reshaper/python-bidi not installed; Arabic text may not shape.", file=sys.stderr)
            return text
        reshaped = arabic_reshaper.reshape(text)
        return get_display(reshaped)
    return text


def find_font(lang: str, explicit_font: str = "") -> str:
    if explicit_font and Path(explicit_font).is_file():
        return explicit_font
    here = Path(__file__).resolve()
    skill_root = here.parents[3]
    skills_parent = skill_root.parent
    if lang == "ar":
        # Pillow without libraqm uses arabic_reshaper Presentation Forms-B (U+FE70-U+FEFF).
        # Prefer bold Arabic fonts that include full Presentation Forms-B glyphs (tahomabd/arialbd/segoeuib).
        cands = [
            Path(r"C:\Windows\Fonts\tahomabd.ttf"),
            Path(r"C:\Windows\Fonts\arialbd.ttf"),
            Path(r"C:\Windows\Fonts\segoeuib.ttf"),
            Path(r"C:\Windows\Fonts\tahoma.ttf"),
            Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
            skill_root / "engines" / "remotion-shorts" / "public" / "fonts" / "ReadexPro.ttf",
        ]
    else:
        cands = [
            skills_parent / "style-short" / "kit" / "public" / "fonts" / "Inter-Black.ttf",
            skill_root / "engines" / "blender-toon" / "assets" / "brand" / "fonts" / "ArchivoBlack-Regular.ttf",
            skill_root / "engines" / "remotion-shorts" / "public" / "fonts" / "ReadexPro.ttf",
            Path(r"C:\Windows\Fonts\ariblk.ttf"),
        ]
    for p in cands:
        if p.is_file():
            return str(p)
    return ""


def load_sized_font(font_path: str, size: int):
    if font_path:
        try:
            f = ImageFont.truetype(font_path, size)
            try:
                f.set_variation_by_axes([700])
            except Exception:
                pass
            return f
        except Exception:
            pass
    return ImageFont.load_default()


def render_sign_png(
    text: str,
    out_path: str,
    lang: str = "en",
    subtitle: str = "",
    style: str = "neon",
    width: int = 1024,
    height: int = 384,
    font_path: str = "",
) -> str:
    st = STYLES.get(style, STYLES["neon"])
    img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    pad = 20
    radius = 36
    draw.rounded_rectangle([pad, pad, width - pad, height - pad], radius=radius, fill=st["bg"])

    # Outer border (with soft glow layer for neon/gold styles)
    if st["glow"] is not None:
        glow_layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow_layer)
        gd.rounded_rectangle([pad + 8, pad + 8, width - pad - 8, height - pad - 8], radius=radius - 6, outline=st["glow"], width=18)
        glow_layer = glow_layer.filter(ImageFilter.GaussianBlur(14))
        img = Image.alpha_composite(img, glow_layer)
        draw = ImageDraw.Draw(img)

    draw.rounded_rectangle(
        [pad + 8, pad + 8, width - pad - 8, height - pad - 8],
        radius=radius - 6,
        outline=st["border"],
        width=10,
    )

    fpath = find_font(lang, font_path)
    shaped_main = shape_text(text, lang)

    # Fit main text cleanly inside safe box
    max_w = width - 120
    main_size = 132 if not subtitle else 108
    font_main = load_sized_font(fpath, main_size)
    while main_size > 36:
        bbox = draw.textbbox((0, 0), shaped_main, font=font_main)
        tw = bbox[2] - bbox[0]
        if tw <= max_w:
            break
        main_size -= 6
        font_main = load_sized_font(fpath, main_size)

    bbox = draw.textbbox((0, 0), shaped_main, font=font_main)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = (width - tw) / 2 - bbox[0]
    ty = (height - th) / 2 - bbox[1] - (36 if subtitle else 4)

    if st["glow"] is not None:
        tg = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        tgd = ImageDraw.Draw(tg)
        tgd.text((tx, ty), shaped_main, font=font_main, fill=st["glow"])
        tg = tg.filter(ImageFilter.GaussianBlur(10))
        img = Image.alpha_composite(img, tg)
        draw = ImageDraw.Draw(img)

    draw.text((tx, ty), shaped_main, font=font_main, fill=st["text"])

    if subtitle:
        sub_lang = "ar" if any("\u0600" <= ch <= "\u06ff" for ch in subtitle) else "en"
        sub_font_path = find_font(sub_lang, "")
        shaped_sub = shape_text(subtitle, sub_lang)
        font_sub = load_sized_font(sub_font_path, 46)
        sb = draw.textbbox((0, 0), shaped_sub, font=font_sub)
        sw, sh = sb[2] - sb[0], sb[3] - sb[1]
        sx = (width - sw) / 2 - sb[0]
        sy = height - pad - 42 - sh - sb[1]
        draw.text((sx, sy), shaped_sub, font=font_sub, fill=st["sub"])

    out = Path(out_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(str(out), "PNG")
    return str(out)


def main():
    ap = argparse.ArgumentParser(description="Bake bilingual Arabic/English diegetic sign PNG for Blender")
    ap.add_argument("--text", required=True)
    ap.add_argument("--lang", default="en", choices=["en", "ar"])
    ap.add_argument("--subtitle", default="")
    ap.add_argument("--style", default="neon", choices=list(STYLES.keys()))
    ap.add_argument("--out", required=True)
    ap.add_argument("--width", type=int, default=1024)
    ap.add_argument("--height", type=int, default=384)
    ap.add_argument("--font", default="")
    args = ap.parse_args()
    path = render_sign_png(
        text=args.text,
        out_path=args.out,
        lang=args.lang,
        subtitle=args.subtitle,
        style=args.style,
        width=args.width,
        height=args.height,
        font_path=args.font,
    )
    print(f"[diegetic_sign] wrote {path}")


if __name__ == "__main__":
    main()
