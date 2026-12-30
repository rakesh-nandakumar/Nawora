"""The set, in order: function, name, the idea in one line, stock and finishing for the printer."""
import designs_b as d

CARDS = [
    (d.halftone, 'Halftone', 'The logo grown out of 2,800 printed dots, lit by the red one.', '450 gsm matt art card, soft-touch laminate'),
    (d.nava, 'Nava', 'Nava means new. The N is only pressed into the paper; the new dot is the only ink.', '600 gsm cotton, uncoated'),
    (d.highland, 'Highland', 'Contour lines of an imagined hill country, with Nawora at the summit.', '540 gsm uncoated, natural white'),
    (d.guilloche, 'Guilloché', 'Fine gold line-work of the kind engraved on banknotes, with the N at its centre.', '600 gsm matt, soft-touch laminate'),
    (d.monolith, 'Monolith', 'Black gloss on matt black. The N appears when the card meets the light.', '600 gsm black-core, soft-touch laminate'),
    (d.rosette, 'Rosette', 'Cyan, magenta and yellow screens at their true press angles, for the printer in the family.', '400 gsm gloss art card'),
    (d.meridian, 'Meridian', 'Your markets on one map, every line starting in Sri Lanka.', '450 gsm uncoated, bright white'),
    (d.broadside, 'Broadside', 'A poster you can hand over. Your name fills the card edge to edge.', '450 gsm uncoated, natural white'),
    (d.engraved, 'Engraved', 'One set of lines that swells into the N, the way portraits are cut for currency.', '600 gsm cotton, cream'),
    (d.skyline, 'Skyline', 'The dots of the logo built as a city, with one red tower.', '450 gsm matt art card, matt laminate'),
    (d.chairman, 'Chairman', 'The quiet one. Gold foil, cotton paper and plenty of room.', '600 gsm cotton, cream, gold gilt edges'),
    (d.module, 'Module', 'Circles, quarters and dots cut from the logo and laid like tiles.', '450 gsm matt art card, matt laminate'),
    (d.dumbara, 'Dumbara', 'Stitches in the manner of the Dumbara weavers near Kandy.', '540 gsm uncoated'),
    (d.bloom, 'Bloom', 'More than a thousand dots set by the golden angle, the way a sunflower packs its seeds.', '450 gsm matt art card, soft-touch laminate'),
    (d.moonstone, 'Moonstone', 'After the sandakada pahana, the carved half-moon at a Sri Lankan threshold.', '600 gsm uncoated, charcoal'),
    (d.source, 'Source', 'Everything Nawora does, typed once, with the N lit up inside it.', '450 gsm matt art card, matt laminate'),
    (d.blueprint, 'Blueprint', 'The real construction of the logo, with its true proportions.', '450 gsm uncoated, bright white'),
    (d.silk, 'Silk', '128 lines, two folds, one ribbon.', '450 gsm matt art card, soft-touch laminate'),
    (d.scan, 'Scan', 'One look with a phone camera and you are in their contacts.', '450 gsm uncoated, bright white'),
    (d.aperture, 'Aperture', 'The red dot is a real hole through the card, with a red core on its edge.', '3-ply 700 gsm, red core'),
]


def slug(i):
    return f"{i + 1:02d}-{CARDS[i][1].lower().replace('é', 'e')}"
