"""Regenerate SVG outlines from the bundled unmodified Bravura font.
Requires Python fonttools. Not needed to run the app."""
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
font=TTFont(root/'assets/fonts/Bravura.otf')
glyphs=font.getGlyphSet()
codes={'treble':0xe050,'bass':0xe062,'whole':0xe0a2,'half':0xe0a3,'black':0xe0a4,'dot':0xe1e7}
codes.update({'flat':0xe260,'natural':0xe261,'sharp':0xe262,'doubleSharp':0xe263,'doubleFlat':0xe264})
for i in range(8): codes['rest'+str(i)]=0xe4e3+i
for i in range(1,6): codes['flag'+str(i)]=0xe240+2*(i-1)
for i in range(10): codes['digit'+str(i)]=0xe080+i
result={}
for name,code in codes.items():
    glyph=glyphs[font.getBestCmap()[code]]
    pen=SVGPathPen(glyphs);glyph.draw(pen)
    result[name]={'d':pen.getCommands(),'advance':glyph.width}
(root/'src/bravura.ts').write_text('// SVG outlines extracted from Bravura (SIL OFL 1.1); see assets/fonts/OFL.txt.\nexport const glyphs = '+json.dumps(result,separators=(',',':'))+' as const;\nexport type GlyphName = keyof typeof glyphs;\n')
