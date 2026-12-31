"""Timing of the search shot, shared by the picture (film.py) and the sound (sound.py). Seconds into the shot."""
QUERY = 'handmade baskets near me'
TYPE0, TYPE_DT = .25, .042
GO = TYPE0 + len(QUERY) * TYPE_DT + .1
PIN = GO + .45
# Where the phone's screen is in stills/phone.png (704 px wide): top left, top right, bottom right, bottom left
CORNERS = [(189, 267), (518, 267), (518, 1008), (189, 1008)]
RADIUS = 104
ZOOM, CENTRE = (1.12, 1.72), (.502, .5)
