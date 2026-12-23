// @ts-nocheck -- verbatim port of the original theme script.
/*
 * Motion — section reveals, count-up figures and reading progress (see inc/design.php).
 *
 * Search engines and speed come first:
 * - Content is always in the HTML at full strength; this script only opts elements in.
 * - Anything on screen when the page loads is never hidden — it gets a CSS settle that
 *   moves it but keeps it painted — so the largest paint is never held back.
 * - Figures count up only if they start off screen; their box is fixed first, so nothing
 *   shifts (CLS).
 * - Elements already animated by CSS scroll timelines (.nw-process, .nw-reason,
 *   .nw-wa__events) are left alone.
 * - Reduced motion, or no IntersectionObserver: nothing runs and nothing is hidden.
 */
( function () {
	'use strict';

	var root = document.documentElement;
	if ( ! root.classList.contains( 'nw-anim' ) ) {
		return;
	}

	var groups = [
		/* Homepage. */
		[ '.nw-hp-intro__media, .nw-hp-print__media, .nw-about-who__media', 'img' ],
		[ '.nw-hp-intro__grid > div:last-child > *:not(ol)', 'up' ],
		[ '.nw-hp-points li', 'left' ],
		[ '.nw-hp-card, .nw-hp-case', 'up' ],
		[ '.nw-hp-print__grid > div:first-child > *:not(ul)', 'up' ],
		[ '.nw-ticklist li', 'left' ],
		[ 'main .nw-tree', 'up' ],
		[ 'main .nw-story__thread li', 'left' ],
		[ '.nw-statbar li', 'up' ],
		[ '.nw-cta__panel', 'zoom' ],
		/* Section heads and split headings, site-wide. */
		[ 'main .nw-sechead > *', 'up' ],
		[ 'main .nw-split > .nw-stack > .nw-eyebrow, main .nw-split > .nw-stack > h2, main .nw-split > div > .nw-eyebrow, main .nw-split > div > h2', 'up' ],
		/* Cards and rows, site-wide. */
		[ 'main .nw-hairgrid > *', 'up' ],
		[ 'main .nw-tile', 'up' ],
		[ 'main figure.nw-quote', 'up' ],
		[ 'main .nw-qa__item', 'up' ],
		[ 'main .nw-iso, main .nw-credential', 'up' ],

		[ 'main .nw-rows > .nw-row', 'left' ],
		[ 'main .nw-insights__grid > li', 'up' ],
		[ 'main .nw-result', 'up' ],
		[ 'main .nw-bigfigures li', 'up' ]
	];
	var skip = '.nw-process, .nw-reason, .nw-wa__events, .nw-header, .nw-footer, .nw-nav';
	var fold = window.innerHeight * 0.92;

	var seen = new Set();
	groups.forEach( function ( g ) {
		var list;
		try {
			list = document.querySelectorAll( g[ 0 ] );
		} catch ( e ) {
			return;
		}
		list.forEach( function ( el ) {
			if ( seen.has( el ) || el.closest( skip ) || ! el.getClientRects().length ) {
				return;
			}
			/* On screen at load: leave it exactly as painted. */
			if ( el.getBoundingClientRect().top < fold ) {
				return;
			}
			seen.add( el );
			var i = 0, s = el.previousElementSibling;
			while ( s ) {
				if ( seen.has( s ) ) {
					i++;
				}
				s = s.previousElementSibling;
			}
			el.classList.add( 'nw-reveal', 'nw-reveal--' + g[ 1 ] );
			el.style.setProperty( '--d', Math.min( i, 7 ) );
		} );
	} );

	/* Count-up, for figures that start below the fold. */
	var counters = [];
	document.querySelectorAll( '[data-count]' ).forEach( function ( el ) {
		var m = el.textContent.trim().match( /^(\d{1,4})(%\+|\+|%)$/ );
		if ( ! m ) {
			return;
		}
		el.style.minWidth = el.getBoundingClientRect().width + 'px'; /* fixed box: no shift */
		el.dataset.countTo = m[ 1 ];
		el.dataset.countSuffix = m[ 2 ];
		el.textContent = '0' + m[ 2 ];
		counters.push( el );
	} );
	function count( el ) {
		var to = parseInt( el.dataset.countTo, 10 ), suffix = el.dataset.countSuffix, start = null;
		function step( t ) {
			if ( null === start ) {
				start = t;
			}
			var p = Math.min( 1, ( t - start ) / 1400 );
			el.textContent = Math.round( to * ( 1 - Math.pow( 1 - p, 3 ) ) ) + suffix;
			if ( p < 1 ) {
				window.requestAnimationFrame( step );
			}
		}
		window.requestAnimationFrame( step );
	}

	var io = new IntersectionObserver( function ( entries ) {
		entries.forEach( function ( e ) {
			if ( ! e.isIntersecting ) {
				return;
			}
			e.target.classList.add( 'is-in' );
			if ( e.target.dataset.countTo ) {
				count( e.target );
			}
			io.unobserve( e.target );
		} );
	}, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 } );
	seen.forEach( function ( el ) { io.observe( el ); } );
	counters.forEach( function ( el ) { count( el ); } );

	/* Safety net, independent of the observer: anything in the viewport that is still
	   hidden is shown — on a timer and as the page scrolls. An environment where the
	   observer never reports (some renderers and embeds) can therefore never be left
	   looking at an empty section. */
	function reconcile() {
		var vh = window.innerHeight;
		seen.forEach( function ( el ) {
			if ( el.classList.contains( 'is-in' ) ) {
				return;
			}
			var r = el.getBoundingClientRect();
			if ( r.top < vh && r.bottom > 0 ) {
				el.classList.add( 'is-in' );
			}
		} );
		counters.forEach( function ( el ) {
			var r = el.getBoundingClientRect();
			if ( r.top < vh && r.bottom > 0 && el.textContent === '0' + el.dataset.countSuffix ) {
				el.textContent = el.dataset.countTo + el.dataset.countSuffix;
			}
		} );
	}
	window.setTimeout( reconcile, 2500 );
	window.addEventListener( 'beforeprint', function () {
		seen.forEach( function ( el ) { el.classList.add( 'is-in' ); } );
		counters.forEach( function ( el ) { el.textContent = el.dataset.countTo + el.dataset.countSuffix; } );
	} );

	/* Reading progress. */
	var bar = document.createElement( 'div' );
	bar.className = 'nw-progress';
	bar.setAttribute( 'aria-hidden', 'true' );
	document.body.appendChild( bar );
	var ticking = false;
	var lastReconcile = 0;
	function progress() {
		var h = root.scrollHeight - window.innerHeight;
		bar.style.transform = 'scaleX(' + ( h > 0 ? Math.min( 1, window.scrollY / h ) : 0 ) + ')';
		ticking = false;
		var now = Date.now();
		if ( now - lastReconcile > 600 ) { /* well behind the observer, which normally wins */
			lastReconcile = now;
			window.setTimeout( reconcile, 900 );
		}
	}
	window.addEventListener( 'scroll', function () {
		if ( ! ticking ) {
			ticking = true;
			window.requestAnimationFrame( progress );
		}
	}, { passive: true } );
	progress();
}() );

export {};
