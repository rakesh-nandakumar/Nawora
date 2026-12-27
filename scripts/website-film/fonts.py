"""Cuts the three weights the film uses from the brand's variable Archivo (scripts/brand/fonts).   python fonts.py"""
import os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, '.build', 'fonts'); os.makedirs(out, exist_ok=True)
for name, wght, wdth in (('brand', 900, 104), ('cap', 850, 104), ('sign', 750, 100)):
    f = TTFont(os.path.join(here, '..', 'brand', 'fonts', 'Archivo-Variable.ttf'))
    instancer.instantiateVariableFont(f, {'wght': wght, 'wdth': wdth}, inplace=True)
    f.save(os.path.join(out, name + '.ttf'))
    print(name, wght, wdth)
