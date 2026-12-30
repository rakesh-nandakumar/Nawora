# Nawora business cards

## The chosen card: Skyline for the Nawora Group of Companies

Everything is in `skyline-group/`.

| File | What it is |
| --- | --- |
| `nawora-group-card-PRINT.pdf` | For the printer. Page 1 front, page 2 back, page 3 the spot gloss plate for the buildings on the back |
| `nawora-group-card-A4-proof.pdf` | Eight cards at real size for an office printer (100%, both sides, flip on the long edge) |
| `front.png`, `back.png` | Pictures of each side |

- Stock: 450 gsm matt art card, matt laminate, raised spot gloss on the buildings on the back (optional).
- The QR code on the front holds a contact card (name, group, phone, email), so it works with no internet.
- Before printing: correct the phone number in `contact.json` (it has eight digits after +94, and Sri Lankan numbers have nine), and register nawora.lk, which did not exist on 30 December 2026.
- To rebuild after a change: `cd src && python3 build_group.py`. The services are listed at the top of `src/group.py`.

The rest of this file is about the twenty earlier designs.

Twenty double-sided cards for Rakesh Nandakumar, Managing Director & CEO.

> **Before printing, check the phone number.** `+94 78 885 833` (copied from `src/config/site.ts`) has eight digits after +94; Sri Lankan numbers have nine. It is on every card and inside the QR code of card 19.

| File | Use |
|---|---|
| `print/NN-name.pdf` | For the print shop. Page 1 is side A, page 2 is side B. Any pages after that are black plates for foil, varnish, emboss or the die. |
| `proof-A4.pdf` | All twenty at real size for an office printer. Print at 100%, both sides, flip on the long edge. |
| `previews/` | A picture of each side, and `overview.png` with the whole set. |
| `contact.json` | The name, title, phone, email and website on the cards. |

## Changing the details

Edit `contact.json`, then rebuild everything (about 15 seconds):

```sh
pip install -r business-cards/src/requirements.txt
python3 business-cards/src/build.py
```

## For the printer

- Trim 90 × 55 mm, 3 mm bleed, crop marks. TrimBox and BleedBox are set.
- CMYK only, at most 282% ink. All type is outlined, so there are no fonts to supply.
- Foil is a spot colour in the artwork (`FOIL GOLD`, `FOIL COPPER`, `FOIL SILVER`) and is repeated as a black plate. Foil lines are 0.2 mm or heavier.
- White and natural-white grounds carry no ink: they are the paper.
- 06 Rosette uses Multiply so its three inks overprint. Keep transparency live.

| No. | Name | Idea | Suggested stock | Finish |
|---|---|---|---|---|
| 01 | **Halftone** | The logo grown out of 2,800 printed dots, lit by the red one. | 450 gsm matt art card, soft-touch laminate | None |
| 02 | **Nava** | Nava means new. The N is only pressed into the paper; the new dot is the only ink. | 600 gsm cotton, uncoated | Blind emboss |
| 03 | **Highland** | Contour lines of an imagined hill country, with Nawora at the summit. | 540 gsm uncoated, natural white | Copper foil |
| 04 | **Guilloché** | Fine gold line-work of the kind engraved on banknotes, with the N at its centre. | 600 gsm matt, soft-touch laminate | Gold foil |
| 05 | **Monolith** | Black gloss on matt black. The N appears when the card meets the light. | 600 gsm black-core, soft-touch laminate | Spot UV varnish |
| 06 | **Rosette** | Cyan, magenta and yellow screens at their true press angles, for the printer in the family. | 400 gsm gloss art card | None |
| 07 | **Meridian** | Your markets on one map, every line starting in Sri Lanka. | 450 gsm uncoated, bright white | None |
| 08 | **Broadside** | A poster you can hand over. Your name fills the card edge to edge. | 450 gsm uncoated, natural white | None |
| 09 | **Engraved** | One set of lines that swells into the N, the way portraits are cut for currency. | 600 gsm cotton, cream | None |
| 10 | **Skyline** | The dots of the logo built as a city, with one red tower. | 450 gsm matt art card, matt laminate | None |
| 11 | **Chairman** | The quiet one. Gold foil, cotton paper and plenty of room. | 600 gsm cotton, cream, gold gilt edges | Gold foil, gilt edges |
| 12 | **Module** | Circles, quarters and dots cut from the logo and laid like tiles. | 450 gsm matt art card, matt laminate | None |
| 13 | **Dumbara** | Stitches in the manner of the Dumbara weavers near Kandy. | 540 gsm uncoated | Gold foil |
| 14 | **Bloom** | More than a thousand dots set by the golden angle, the way a sunflower packs its seeds. | 450 gsm matt art card, soft-touch laminate | None |
| 15 | **Moonstone** | After the sandakada pahana, the carved half-moon at a Sri Lankan threshold. | 600 gsm uncoated, charcoal | Silver foil |
| 16 | **Source** | Everything Nawora does, typed once, with the N lit up inside it. | 450 gsm matt art card, matt laminate | None |
| 17 | **Blueprint** | The real construction of the logo, with its true proportions. | 450 gsm uncoated, bright white | None |
| 18 | **Silk** | 128 lines, two folds, one ribbon. | 450 gsm matt art card, soft-touch laminate | None |
| 19 | **Scan** | One look with a phone camera and you are in their contacts. | 450 gsm uncoated, bright white | None |
| 20 | **Aperture** | The red dot is a real hole through the card, with a red core on its edge. | 3-ply 700 gsm, red core | Die-cut hole |
