"""Render the non-screen-capture shots: title card, MCP card and architecture slide (1920x1080 PNG).
`python video/cards.py thumb` also writes the Devpost thumbnail from shots/04-suspect/1.png."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).parent
F = "C:/Windows/Fonts/"
W, H = 1920, 1080
BG, PANEL, INK, SUB, PURPLE, YELLOW, LINE = "#12111F", "#1D1B33", "#F2F4F8", "#ADA9C6", "#6E5DC6", "#F5CD47", "#33305A"


def font(name, size):
    return ImageFont.truetype(F + name, size)


def logo(d, x, y, s):
    d.rounded_rectangle([x, y, x + s, y + s], radius=s // 5, fill=PURPLE)
    r = .11 * s
    for cx, cy in ((.29, .29), (.71, .71)):
        d.ellipse([x + cx * s - r, y + cy * s - r, x + cx * s + r, y + cy * s + r], fill="white")
    for t in range(4):
        a, b = .37 + t * .09, .37 + t * .09 + .05
        d.line([x + a * s, y + a * s, x + b * s, y + b * s], fill="white", width=max(3, s // 14))
    r2 = .09 * s
    d.ellipse([x + .71 * s - r2, y + .29 * s - r2, x + .71 * s + r2, y + .29 * s + r2], fill=YELLOW)


def title():
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    logo(d, 160, 330, 150)
    d.text((350, 320), "Tether", font=font("segoeuib.ttf", 140), fill=INK)
    d.text((356, 500), "Know when your trace goes stale.", font=font("segoeui.ttf", 56), fill=SUB)
    d.text((160, 900), "Requirements traceability for Jira  ·  Forge  ·  Rovo agent  ·  MCP server + agent skill", font=font("segoeui.ttf", 36), fill=SUB)
    return im


def box(d, xy, head, lines, accent=PURPLE):
    x0, y0, x1, y1 = xy
    d.rounded_rectangle(xy, radius=22, fill=PANEL, outline=LINE, width=3)
    d.rectangle([x0, y0 + 22, x0 + 8, y1 - 22], fill=accent)
    d.text((x0 + 36, y0 + 26), head, font=font("seguisb.ttf", 40), fill=INK)
    for i, ln in enumerate(lines):
        d.text((x0 + 36, y0 + 92 + i * 46), ln, font=font("segoeui.ttf", 31), fill=SUB)


def arrow(d, a, b):
    d.line([a, b], fill=SUB, width=4)
    (x0, y0), (x1, y1) = a, b
    sx = -18 if x1 > x0 else 18
    d.polygon([(x1, y1), (x1 + sx, y1 - 11), (x1 + sx, y1 + 11)], fill=SUB)


def arch():
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.text((110, 70), "How Tether is built", font=font("segoeuib.ttf", 64), fill=INK)
    d.text((112, 160), "All on Forge. Issues read as the current user, nothing leaves Atlassian. KVS: text versions, link reviews, settings.", font=font("segoeui.ttf", 32), fill=SUB)
    box(d, (110, 250, 640, 500), "Issue panel + project page", ["Suspect links, what changed,", "trace matrix, coverage gaps"])
    box(d, (110, 560, 640, 810), "Triggers", ["issue updated → version + comment", "link created → starts reviewed"])
    box(d, (1280, 250, 1810, 500), "Rovo agent “Tether”", ["Suspect links, gaps,", "impact of a change"], YELLOW)
    box(d, (1280, 560, 1810, 810), "MCP server + SKILL.md", ["Same 5 tools for Claude Code,", "Cursor, VS Code"], YELLOW)
    box(d, (700, 330, 1220, 730), "Trace engine", ["2 versions per link", "suspect = an end moved", "changelog, deduplicated", "sentence diff, numbers first", "no LLM, nothing invented"], "#22A06B")
    arrow(d, (640, 375), (700, 450))
    arrow(d, (640, 685), (700, 620))
    arrow(d, (1280, 375), (1220, 450))
    arrow(d, (1280, 685), (1220, 620))
    d.text((110, 850), "actions: get-trace · impact-of-change · list-suspect-links · find-coverage-gaps · mark-link-reviewed", font=font("consola.ttf", 28), fill=SUB)
    return im


def mcp():
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.text((110, 70), "Tether as an MCP server", font=font("segoeuib.ttf", 64), fill=INK)
    d.text((112, 160), "rovo:mcp exposes the Rovo agent's five actions to any MCP client; skills/tether/SKILL.md tells coding agents when to use them.", font=font("segoeui.ttf", 30), fill=SUB)
    tools = [("get-trace", "links of an issue, which are suspect, what changed"),
             ("impact-of-change", "everything to re-verify if this issue changes"),
             ("list-suspect-links", "release readiness for a project"),
             ("find-coverage-gaps", "requirements without tests, and the reverse"),
             ("mark-link-reviewed", "clear a link once a human checked it")]
    for i, (name, what) in enumerate(tools):
        y = 250 + i * 128
        d.rounded_rectangle([110, y, 1810, y + 104], radius=22, fill=PANEL, outline=LINE, width=3)
        d.rectangle([110, y + 20, 118, y + 84], fill=YELLOW)
        d.text((150, y + 26), name, font=font("consola.ttf", 44), fill=INK)
        d.text((760, y + 32), what, font=font("segoeui.ttf", 36), fill=SUB)
    d.text((110, 920), "Claude Code  ·  Cursor  ·  VS Code  ·  any MCP client", font=font("segoeui.ttf", 36), fill=SUB)
    return im


def rovo():
    """Slide for the Rovo agent: its real conversation starters and the action each one calls (from manifest.yml)."""
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    logo(d, 110, 70, 90)
    d.text((230, 70), "Rovo agent “Tether”", font=font("segoeuib.ttf", 64), fill=INK)
    d.text((112, 190), "Release questions in plain language. Each answer comes from the same trace engine as the panel, read as the asking user.", font=font("segoeui.ttf", 30), fill=SUB)
    qa = [("Which trace links are suspect in this project?", "list-suspect-links"),
          ("What changed in this requirement, and which tests does it affect?", "get-trace"),
          ("Which requirements have no test?", "find-coverage-gaps"),
          ("If I change this requirement, what has to be re-verified?", "impact-of-change")]
    for i, (q, action) in enumerate(qa):
        y = 290 + i * 150
        d.rounded_rectangle([110, y, 1450, y + 104], radius=40, fill=PANEL, outline=LINE, width=3)
        d.text((150, y + 30), q, font=font("segoeui.ttf", 38), fill=INK)
        d.rounded_rectangle([1490, y + 22, 1810, y + 82], radius=30, fill=YELLOW)
        tw = d.textlength(action, font=font("consola.ttf", 28))
        d.text((1650 - tw / 2, y + 36), action, font=font("consola.ttf", 28), fill=BG)
    d.text((110, 920), "Reviewing a link from chat (mark-link-reviewed) needs edit rights on one end, like the panel button.", font=font("segoeui.ttf", 30), fill=SUB)
    return im


def thumb(crop):
    """3:2 Devpost thumbnail: name and pitch, with the suspect-link panel."""
    im = Image.new("RGB", (1500, 1000), BG)
    d = ImageDraw.Draw(im)
    logo(d, 80, 70, 110)
    d.text((212, 62), "Tether", font=font("segoeuib.ttf", 96), fill=INK)
    d.text((84, 205), "Requirements traceability for Jira", font=font("segoeui.ttf", 46), fill=INK)
    for i, ln in enumerate(["Requirement", "changed?", "Linked tests turn", "suspect until", "reviewed."]):
        d.text((84, 350 + i * 60), ln, font=font("segoeui.ttf", 42), fill=SUB)
    d.text((84, 900), "Forge · Rovo agent · MCP + skill", font=font("segoeui.ttf", 34), fill=SUB)
    shot = Image.open(HERE / "shots" / "04-suspect" / "1.png").crop(crop)
    k = min(880 / shot.width, 620 / shot.height)
    shot = shot.resize((int(shot.width * k), int(shot.height * k)), Image.LANCZOS)
    x, y = 1500 - shot.width - 60, 300
    d.rounded_rectangle([x - 6, y - 6, x + shot.width + 6, y + shot.height + 6], radius=18, fill=LINE)
    im.paste(shot, (x, y))
    return im


def market():
    """Marketplace assets: logo, banner and three highlights cropped from the captured shots."""
    out = HERE.parent / "marketplace"
    im = Image.new("RGBA", (144, 144), (0, 0, 0, 0))
    logo(ImageDraw.Draw(im), 0, 0, 144)
    im.save(out / "logo-144.png")
    b = Image.new("RGB", (1120, 548), BG)
    d = ImageDraw.Draw(b)
    logo(d, 80, 150, 120)
    d.text((230, 140), "Tether", font=font("segoeuib.ttf", 110), fill=INK)
    d.text((84, 320), "Requirements traceability for Jira.", font=font("segoeui.ttf", 44), fill=INK)
    d.text((84, 385), "Requirement changed? Linked tests turn suspect until reviewed.", font=font("segoeui.ttf", 30), fill=SUB)
    b.save(out / "banner-1120x548.png")
    for i, (shot, top) in enumerate([("04-suspect/1.png", 67), ("03-change/2.png", 420), ("05-matrix/1.png", 67)], 1):
        sh = Image.open(HERE / "shots" / shot).convert("RGB").crop((384, top, 1920, 1080))
        k = min(1840 / sh.width, 900 / sh.height)
        sh = sh.resize((int(sh.width * k), int(sh.height * k)), Image.LANCZOS)
        h = Image.new("RGB", (1840, 900), "white")
        h.paste(sh, ((1840 - sh.width) // 2, 0))
        h.save(out / f"highlight-{i}-1840x900.png")
    print("wrote marketplace assets to", out)


if __name__ == "__main__":
    if sys.argv[1:2] == ["market"]:
        market()
        sys.exit()
    if sys.argv[1:2] == ["thumb"]:
        out = HERE.parent / "marketplace"
        out.mkdir(exist_ok=True)
        thumb(tuple(int(v) for v in sys.argv[2].split(","))).save(out / "devpost-thumbnail-3x2.png")
        print("wrote", out / "devpost-thumbnail-3x2.png")
        sys.exit()
    for seg, im in (("00-title", title()), ("06-rovo", rovo()), ("07-mcp", mcp()), ("08-how", arch())):
        out = HERE / "shots" / seg
        out.mkdir(parents=True, exist_ok=True)
        im.save(out / "1.png")
        print("wrote", out / "1.png")
