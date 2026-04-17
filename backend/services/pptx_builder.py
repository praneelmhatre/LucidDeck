
from __future__ import annotations
from typing import List, Dict, Tuple, Optional, Union
from pptx import Presentation
from pptx.enum.shapes import PP_PLACEHOLDER
import os, glob, io

# Templates live in backend/templates (unchanged)
TEMPLATE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "templates"))

# ---------- Template discovery (.pptx only) ----------
def list_templates() -> Dict[str, str]:
    """
    Returns a mapping {key -> abs_path}, where key is filename (no ext) lowercased with spaces->underscore.
    Example: 'Blue Doodle Project Presentation.pptx' -> 'blue_doodle_project_presentation'
    """
    out: Dict[str, str] = {}
    for p in glob.glob(os.path.join(TEMPLATE_DIR, "*.pptx")):
        base = os.path.basename(p)
        key = os.path.splitext(base)[0].strip().lower().replace(" ", "_")
        out[key] = os.path.abspath(p)
    return out

# ---------- Placeholder helpers ----------
TITLE_TYPES = (PP_PLACEHOLDER.TITLE, PP_PLACEHOLDER.CENTER_TITLE)

def BODY_TYPES() -> Tuple[int, ...]:
    """BODY plus common body-like placeholders across themes/versions."""
    types = {PP_PLACEHOLDER.BODY}
    for name in ("CONTENT", "VERTICAL_BODY", "OBJECT"):
        if hasattr(PP_PLACEHOLDER, name):
            types.add(getattr(PP_PLACEHOLDER, name))
    return tuple(types)

# ----- smart heuristics helpers -----
def _avg_run_font_size(par) -> float:
    sizes = []
    for r in getattr(par, "runs", []):
        sz = getattr(getattr(r, "font", None), "size", None)
        if sz is not None:
            sizes.append(sz.pt)
    return sum(sizes) / len(sizes) if sizes else 0.0

def _shape_text_lower(sh) -> str:
    if not getattr(sh, "has_text_frame", False):
        return ""
    try:
        return " ".join([(p.text or "") for p in sh.text_frame.paragraphs]).strip().lower()
    except Exception:
        return ""

def _shape_area(sh) -> int:
    try:
        return int(sh.width) * int(sh.height)
    except Exception:
        return 0

def _is_footer_or_header(shape, slide) -> bool:
    try:
        slide_h = slide.part.presentation.slide_height
        at_bottom = hasattr(shape, "top") and shape.top > slide_h * 0.83
    except Exception:
        at_bottom = False
    name = (getattr(shape, "name", "") or "").lower()
    # very small boxes are usually decoration/labels
    too_small = False
    try:
        too_small = shape.height < 200000 or shape.width < 200000  # ~ < 0.3" in either dimension
    except Exception:
        pass
    return (
        "footer" in name
        or "date" in name
        or "slide number" in name
        or at_bottom
        or too_small
    )

# ---------- Robust Title/Body locator ----------
def _get_title_and_body(slide) -> Tuple[Optional[object], Optional[object]]:
    """
    Robustly pick the Title and Body shapes:
    1) Prefer placeholders by idx (0=title, 1=body)
    2) Then placeholder types
    3) Then text hints ("title", "bullet", "click to add")
    4) Then size/position heuristics, skipping rotated/footer/tiny shapes
    """
    title, body = None, None

    placeholders = [sh for sh in slide.shapes if getattr(sh, "is_placeholder", False)]

    # Pass 0: placeholder index (most reliable across many templates)
    for sh in placeholders:
        try:
            idx = sh.placeholder_format.idx
        except Exception:
            idx = None
        if idx == 0 and title is None:
            title = sh
        elif idx == 1 and body is None:
            body = sh
    if title and body:
        return title, body

    # Pass 1: placeholder types
    for sh in placeholders:
        try:
            ph_type = sh.placeholder_format.type
        except Exception:
            continue
        if ph_type in TITLE_TYPES and title is None:
            title = sh
        elif ph_type in BODY_TYPES() and body is None:
            body = sh
    if title and body:
        return title, body

    # Candidate text frames (skip rotated/headers/footers)
    candidates = []
    for sh in slide.shapes:
        if not getattr(sh, "has_text_frame", False):
            continue
        rotation = getattr(sh, "rotation", 0) or 0
        if abs(rotation) > 1:  # skip rotated decorative labels
            continue
        if _is_footer_or_header(sh, slide):
            continue
        tf = sh.text_frame
        if not tf.paragraphs:
            continue
        p0 = tf.paragraphs[0]
        text_l = _shape_text_lower(sh)
        size = _avg_run_font_size(p0)
        area = _shape_area(sh)
        candidates.append((sh, text_l, size, area))

    if not candidates:
        return None, None

    # Pass 2: text hints — exact/near matches for "title" and bullets
    title_hints = [c for c in candidates if c[1] in {"title", "click to add title"} or c[1].startswith("title ")]
    if title_hints:
        title = max(title_hints, key=lambda x: (x[2], x[3]))[0]  # prefer larger font/area

    def looks_like_bullets(txt: str) -> bool:
        return ("•" in txt) or ("bullet" in txt) or ("click to add text" in txt) or ("click to add" in txt and "text" in txt)

    body_hints = [c for c in candidates if looks_like_bullets(c[1])]
    if body_hints:
        body_pick = max([c for c in body_hints if c[0] is not title], key=lambda x: (x[3], x[2]), default=None)
        body = body_pick[0] if body_pick else body

    if title and body:
        return title, body

    # Pass 3: heuristics — Title = largest font (non-bullet-ish), Body = largest area aside from title
    non_bulletish = [c for c in candidates if "•" not in c[1] and "bullet" not in c[1]]
    if not title and non_bulletish:
        title = max(non_bulletish, key=lambda x: (x[2], x[3]))[0]
    if not body:
        remaining = [c for c in candidates if c[0] is not title]
        if remaining:
            body = max(remaining, key=lambda x: (x[3], x[2]))[0]

    return title, body

# ---------- formatting-preserving setters ----------
def _set_title_text(shape, text: str):
    """Replace title text while preserving template styling."""
    if not shape or not getattr(shape, "has_text_frame", False):
        return
    tf = shape.text_frame
    if not tf.paragraphs:
        return

    para = tf.paragraphs[0]
    if para.runs:
        para.runs[0].text = (text or "").strip()
        # wipe extra runs' text but keep their formatting intact
        for r in para.runs[1:]:
            r.text = ""
    else:
        para.text = (text or "").strip()



from copy import deepcopy

def _set_body_bullets(shape, bullets):
    """Clone bullet paragraph exactly (glyph/indent/spacing + run font) and ensure bullets are ON."""
    if not shape or not getattr(shape, "has_text_frame", False):
        return
    tf = shape.text_frame
    if not tf.paragraphs:
        return

    # flatten input to [(text, level)]
    pairs = []
    for it in (bullets or []):
        if isinstance(it, (list, tuple)):
            if not it:
                continue
            parent = str(it[0]).strip()
            if parent:
                pairs.append((parent, 0))
            for child in it[1:]:
                cs = str(child).strip()
                if cs:
                    pairs.append((cs, 1))
        else:
            s = str(it).strip()
            if s:
                pairs.append((s, 0))
    if not pairs:
        return

    tpl_par = tf.paragraphs[0]
    tpl_run = tpl_par.runs[0] if tpl_par.runs else None

    # clear text in existing runs (keep structure/styles)
    for p in tf.paragraphs:
        for r in p.runs:
            r.text = ""

    # ---- helpers
    def clone_paragraph_style(dst_par, src_par):
        # copy paragraph props XML (bullet glyph, indents, spacing, etc.)
        dst_pPr = dst_par._p.get_or_add_pPr()
        src_pPr = src_par._p.get_or_add_pPr()
        for c in list(dst_pPr):
            dst_pPr.remove(c)
        from copy import deepcopy as _dc
        for c in src_pPr:
            dst_pPr.append(_dc(c))
        dst_par.level = src_par.level
        dst_par.alignment = src_par.alignment
        # ➕ ensure bullets explicitly ON (some templates require this)
        try:
            dst_par.bullet = True
        except Exception:
            pass

    def clone_run(dst_par, src_run, text):
        if src_run is not None:
            # deep-duplicate the run node so rPr (font/color/italic/size) is preserved
            new_r = deepcopy(src_run._r)
            dst_par._p.append(new_r)
            dst_par.runs[-1].text = text
        else:
            dst_par.text = text

    # ---- first bullet uses template paragraph
    first_text, first_level = pairs[0]
    tpl_par.level = first_level
    try:
        tpl_par.bullet = True    # ➕ make sure bullet is on for the template paragraph too
    except Exception:
        pass
    if tpl_run:
        tpl_run.text = first_text
    else:
        tpl_par.text = first_text

    # ---- remaining bullets: create new paragraph, clone pPr + run, and make sure bullets ON
    for txt, lvl in pairs[1:]:
        new_par = tf.add_paragraph()
        clone_paragraph_style(new_par, tpl_par)
        new_par.level = lvl
        try:
            new_par.bullet = True   # ➕ explicitly enable bullets
        except Exception:
            pass
        # IMPORTANT: clone the styled run so font/color/italic match exactly
        clone_run(new_par, tpl_run, txt)




# def _set_body_bullets(shape, bullets: List[Union[str, List[str]]]):
#     """Replace body bullets while preserving template bullet and paragraph formatting."""
#     if not shape or not getattr(shape, "has_text_frame", False):
#         return
#     tf = shape.text_frame
#     if not tf.paragraphs:
#         return

#     bullets = bullets or []

#     # Use first paragraph as style template
#     template_par = tf.paragraphs[0]
#     template_run = template_par.runs[0] if template_par.runs else None

#     # Clear text from existing runs (do NOT clear the frame)
#     for p in tf.paragraphs:
#         for r in p.runs:
#             r.text = ""

#     if not bullets:
#         return

#     # First bullet in the template paragraph
#     first = str(bullets[0]).strip()
#     if template_run:
#         template_run.text = first
#     else:
#         template_par.text = first

#     # Remaining bullets → new paragraphs copying paragraph attributes
#     for b in bullets[1:]:
#         txt = str(b).strip()
#         if not txt:
#             continue
#         new_par = tf.add_paragraph()
#         new_par.text = txt
#         new_par.level = template_par.level
#         new_par.alignment = template_par.alignment

# ---------- Layout selection ----------
def _content_layout(prs: Presentation):
    """Pick a layout with both title and body placeholders; robust across themes."""
    for layout in prs.slide_layouts:
        has_t = any(getattr(sh, "is_placeholder", False) and sh.placeholder_format.type in TITLE_TYPES for sh in layout.shapes)
        has_b = any(getattr(sh, "is_placeholder", False) and sh.placeholder_format.type in BODY_TYPES() for sh in layout.shapes)
        if has_t and has_b:
            return layout
    # Fallbacks
    return prs.slide_layouts[1] if len(prs.slide_layouts) > 1 else prs.slide_layouts[0]

# ---------- Public API ----------
def build_pptx(
    slides: List[Dict],
    template_key: str,
    include_cover: bool = True,
    include_closing: bool = False,
    replace_in_place: bool = True,   # kept for compatibility
) -> bytes:
    """
    Replace Title + Body on existing slides of the chosen template (in-place).
    If slides < template_slides: delete all remaining slides EXCEPT the very last slide.
    If slides > template_slides: append slides using a Title+Content layout.
    Optionally append a closing slide if include_closing=True (after deletions/appends).
    Returns raw PPTX bytes.
    """
    templates = list_templates()
    if template_key not in templates:
        raise ValueError(
            f"Unknown template '{template_key}'. Available: {list(templates.keys())} in {TEMPLATE_DIR}"
        )

    prs = Presentation(templates[template_key])

    n_existing = len(prs.slides)
    n_data = len(slides)

    # If you want to preserve a cover slide, start filling from index 1
    start_idx = 0 if include_cover else (1 if n_existing > 0 else 0)
    fill_cap = max(0, n_existing - start_idx)
    to_fill = min(n_data, fill_cap)

    # --- 1) Replace in-place on existing slides
    for i in range(to_fill):
        sdata = slides[i] or {}
        slide = prs.slides[start_idx + i]
        t, b = _get_title_and_body(slide)
        _set_title_text(t, sdata.get("title", ""))
        _set_body_bullets(b, sdata.get("bullets", []))

    # --- 2) If fewer data than template slides: delete all remaining except the last slide
    def _delete_slide(pres: Presentation, idx: int):
        # python-pptx has no public delete; use private _sldIdLst safely
        sldIdLst = pres.slides._sldIdLst  # noqa: SLF001 (private attr)
        sld_ids = list(sldIdLst)
        if 0 <= idx < len(sld_ids):
            sldIdLst.remove(sld_ids[idx])

    if n_data < fill_cap:
        first_unfilled = start_idx + to_fill
        last_index = len(prs.slides) - 1  # preserve this one
        for idx in range(last_index - 1, first_unfilled - 1, -1):
            _delete_slide(prs, idx)

    # --- 3) Append if more data than existing capacity
    if n_data > to_fill:
        layout = _content_layout(prs)
        for j in range(to_fill, n_data):
            sdata = slides[j] or {}
            slide = prs.slides.add_slide(layout)
            t, b = _get_title_and_body(slide)
            _set_title_text(t, sdata.get("title", ""))
            _set_body_bullets(b, sdata.get("bullets", []))

    # --- 4) Optional closing slide (appended at the end)
    if include_closing:
        layout = _content_layout(prs)
        closing = prs.slides.add_slide(layout)
        t, b = _get_title_and_body(closing)
        _set_title_text(t, "Thank you!")
        _set_body_bullets(b, ["Generated with LucidDeck"])

    bio = io.BytesIO()
    prs.save(bio)
    bio.seek(0)
    return bio.read()

# from __future__ import annotations
# from typing import List, Dict, Tuple, Optional, Union
# from pptx import Presentation
# from pptx.enum.shapes import PP_PLACEHOLDER
# from pptx.util import Pt
# import os, glob, io
# from pptx.enum.shapes import PP_PLACEHOLDER
# # Templates live in backend/templates (unchanged)
# TEMPLATE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "templates"))

# # ---------- Template discovery (.pptx only) ----------
# def list_templates() -> Dict[str, str]:
#     """
#     Returns a mapping {key -> abs_path}, where key is filename (no ext) lowercased with spaces->underscore.
#     Example: 'Blue Doodle Project Presentation.pptx' -> 'blue_doodle_project_presentation'
#     """
#     out: Dict[str, str] = {}
#     for p in glob.glob(os.path.join(TEMPLATE_DIR, "*.pptx")):
#         base = os.path.basename(p)
#         key = os.path.splitext(base)[0].strip().lower().replace(" ", "_")
#         out[key] = os.path.abspath(p)
#     return out

# # ---------- Placeholder helpers ----------
# TITLE_TYPES = (PP_PLACEHOLDER.TITLE, PP_PLACEHOLDER.CENTER_TITLE)

# def BODY_TYPES() -> Tuple[int, ...]:
#     """BODY plus common body-like placeholders across themes/versions."""
#     types = {PP_PLACEHOLDER.BODY}
#     for name in ("CONTENT", "VERTICAL_BODY", "OBJECT"):
#         if hasattr(PP_PLACEHOLDER, name):
#             types.add(getattr(PP_PLACEHOLDER, name))
#     return tuple(types)

# def _get_title_and_body(slide) -> Tuple[Optional[object], Optional[object]]:
#     """Return (title_shape, body_shape). Prefer real placeholders; fall back to text frames."""
#     title, body = None, None

#     # Pass 1: true placeholders
#     for sh in slide.shapes:
#         if getattr(sh, "is_placeholder", False):
#             ph_type = sh.placeholder_format.type
#             if ph_type in TITLE_TYPES and title is None:
#                 title = sh
#             elif ph_type in BODY_TYPES() and body is None:
#                 body = sh
#         if title and body:
#             return title, body

#     # Pass 2: name hints
#     for sh in slide.shapes:
#         if not getattr(sh, "has_text_frame", False):
#             continue
#         nm = (getattr(sh, "name", "") or "").lower()
#         if title is None and "title" in nm:
#             title = sh
#         if body is None and ("content" in nm or "body" in nm):
#             body = sh
#         if title and body:
#             return title, body

#     # Pass 3: generic fallback to first/second text frames
#     text_shapes = [sh for sh in slide.shapes if getattr(sh, "has_text_frame", False)]
#     if title is None and text_shapes:
#         title = text_shapes[0]
#     if body is None and len(text_shapes) >= 2:
#         body = text_shapes[1]
#     return title, body

# def _set_title_text(shape, text: str):
#     """Replace title placeholder text but preserve template styling."""
#     if not shape or not getattr(shape, "has_text_frame", False):
#         return
#     tf = shape.text_frame
#     if not tf.paragraphs:
#         return

#     # Use the first paragraph/run as template
#     para = tf.paragraphs[0]
#     if para.runs:
#         run = para.runs[0]
#         run.text = (text or "").strip()
#         # clear any extra runs
#         for r in para.runs[1:]:
#             r.text = ""
#     else:
#         # fallback if no runs exist
#         para.text = (text or "").strip()


# def _set_body_bullets(shape, bullets: List[Union[str, List[str]]]):
#     """Replace body bullets but preserve template bullet/paragraph formatting."""
#     if not shape or not getattr(shape, "has_text_frame", False):
#         return
#     tf = shape.text_frame
#     if not tf.paragraphs:
#         return

#     bullets = bullets or []

#     # Use first paragraph as template
#     template_par = tf.paragraphs[0]
#     if template_par.runs:
#         template_run = template_par.runs[0]
#     else:
#         template_run = None

#     # Clear existing runs text
#     for p in tf.paragraphs:
#         for r in p.runs:
#             r.text = ""

#     # If no bullets, leave placeholder intact
#     if not bullets:
#         return

#     # First bullet goes into template run/para
#     if template_run:
#         template_run.text = str(bullets[0]).strip()
#     else:
#         template_par.text = str(bullets[0]).strip()

#     # Remaining bullets → new paragraphs with same style
#     for b in bullets[1:]:
#         txt = str(b).strip()
#         if not txt:
#             continue
#         new_par = tf.add_paragraph()
#         new_par.text = txt
#         # copy bullet/level/alignment
#         new_par.level = template_par.level
#         new_par.alignment = template_par.alignment




# def _content_layout(prs: Presentation):
#     """Pick a layout with both title and body placeholders; robust across themes."""
#     for layout in prs.slide_layouts:
#         has_t = any(getattr(sh, "is_placeholder", False) and sh.placeholder_format.type in TITLE_TYPES for sh in layout.shapes)
#         has_b = any(getattr(sh, "is_placeholder", False) and sh.placeholder_format.type in BODY_TYPES() for sh in layout.shapes)
#         if has_t and has_b:
#             return layout
#     # Fallbacks
#     return prs.slide_layouts[1] if len(prs.slide_layouts) > 1 else prs.slide_layouts[0]

# # ---------- Public API ----------
# def build_pptx(
#     slides: List[Dict],
#     template_key: str,
#     include_cover: bool = True,
#     include_closing: bool = False,
#     replace_in_place: bool = True,   # kept for compatibility
# ) -> bytes:
#     """
#     Replace Title + Body on existing slides of the chosen template (in-place).
#     If slides < template_slides: delete all remaining slides EXCEPT the very last slide.
#     If slides > template_slides: append slides using a Title+Content layout.
#     Optionally append a closing slide if include_closing=True (after deletions/appends).
#     Returns raw PPTX bytes.
#     """
#     templates = list_templates()
#     if template_key not in templates:
#         raise ValueError(
#             f"Unknown template '{template_key}'. Available: {list(templates.keys())} in {TEMPLATE_DIR}"
#         )

#     prs = Presentation(templates[template_key])

#     n_existing = len(prs.slides)
#     n_data = len(slides)

#     # If you want to preserve a cover slide, start filling from index 1
#     start_idx = 0 if include_cover else (1 if n_existing > 0 else 0)
#     fill_cap = max(0, n_existing - start_idx)
#     to_fill = min(n_data, fill_cap)

#     # --- 1) Replace in-place on existing slides
#     for i in range(to_fill):
#         sdata = slides[i] or {}
#         slide = prs.slides[start_idx + i]
#         t, b = _get_title_and_body(slide)
#         _set_title_text(t, sdata.get("title", ""))
#         _set_body_bullets(b, sdata.get("bullets", []))

#     # --- 2) If fewer data than template slides: delete all remaining except the last slide
#     # Remaining region starts at first_unfilled = start_idx + to_fill
#     # We keep the final slide at index (len(prs.slides) - 1) intact.
#     def _delete_slide(pres: Presentation, idx: int):
#         # python-pptx has no public delete; use private _sldIdLst safely
#         sldIdLst = pres.slides._sldIdLst  # noqa: SLF001 (private attr)
#         sld_ids = list(sldIdLst)
#         if 0 <= idx < len(sld_ids):
#             sldIdLst.remove(sld_ids[idx])

#     if n_data < fill_cap:
#         first_unfilled = start_idx + to_fill
#         last_index = len(prs.slides) - 1  # preserve this one
#         # Delete from (last_index - 1) down to first_unfilled (descending to keep indices valid)
#         for idx in range(last_index - 1, first_unfilled - 1, -1):
#             _delete_slide(prs, idx)

#     # Recompute counts (slide collection changed if we deleted)
#     n_existing = len(prs.slides)

#     # --- 3) Append if more data than existing capacity
#     if n_data > to_fill:
#         layout = _content_layout(prs)
#         for j in range(to_fill, n_data):
#             sdata = slides[j] or {}
#             slide = prs.slides.add_slide(layout)
#             t, b = _get_title_and_body(slide)
#             _set_title_text(t, sdata.get("title", ""))
#             _set_body_bullets(b, sdata.get("bullets", []))

#     # --- 4) Optional closing slide (appended at the end)
#     if include_closing:
#         layout = _content_layout(prs)
#         closing = prs.slides.add_slide(layout)
#         t, b = _get_title_and_body(closing)
#         _set_title_text(t, "Thank you!")
#         _set_body_bullets(b, ["Generated with LucidDeck"])

#     bio = io.BytesIO()
#     prs.save(bio)
#     bio.seek(0)
#     return bio.read()


