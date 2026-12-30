"""Builds the final card, Skyline for the Nawora Group of Companies, from contact.json.   python3 build_group.py"""
from build import *
from group import skyline_group

if __name__ == '__main__':
    D = OUT / 'skyline-group'; D.mkdir(exist_ok=True); f = skyline_group()
    press_pdf(D / 'nawora-group-card-PRINT.pdf', 21, 'Skyline Group', f)
    proof([f] * 8, D / 'nawora-group-card-A4-proof.pdf', 'Nawora Group card')
    for s, face in zip(('front', 'back'), f): png(face, 2400).save(D / f'{s}.png', optimize=True)
