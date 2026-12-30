"""Timing of the search shot, shared by the picture (film.py) and the sound (sound.py). Seconds into the shot."""
QUERY = 'handmade baskets near me'
TYPE0, TYPE_DT = .25, .042
GO = TYPE0 + len(QUERY) * TYPE_DT + .1
PIN = GO + .45
# Where the phone's screen is in stills/phone.png (704 px wide): top left, top right, bottom right, bottom left
CORNERS = [(200, 300), (500, 300), (500, 900), (200, 900)]
RADIUS = 90
ZOOM, CENTRE = (1.0, 1.5), (.5, .5)
