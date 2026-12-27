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

	/* One motion for everything below the fold. It follows the page structure rather than a
	   list of selectors, so a section never has some parts moving and others static. */
	var bands = Array.prototype.filter.call( document.querySelectorAll( 'main .alignfull' ), function ( el ) {
		return ! el.parentElement.closest( 'main .alignfull' ) && ! el.matches( '.nw-pagehead, .nw-hp-hero' );
	} );
	/* These already move with the scroll in CSS. */
	var own = '.nw-process, .nw-reason, .nw-wa__events, .nw-chrono, .nw-trophy, .nw-certs__iso, .nw-certs__card';
	/* Layout wrappers: step inside, so their contents arrive in reading order. */
	var wrappers = '.nw-container, .nw-split, .nw-stack, .nw-sechead, .nw-grid, .nw-hairgrid, .nw-bento, .nw-certs, ul, ol, ' +
		'.nw-rows, .nw-insights, .nw-qa, .nw-faqlist, ' +
		'[class*="__grid"], [class*="__head"], [class*="__copy"], [class*="__side"], [class*="__main"], [class*="__items"]';
	var photos = '.nw-hp-intro__media, .nw-hp-print__media, .nw-about-who__media';
	var fold = window.innerHeight * 0.92;
	var seen = new Set();

	function optIn( el, kind ) {
		/* Hidden, or on screen at load: leave it exactly as painted. */
		if ( ! el.getClientRects().length || el.getBoundingClientRect().top < fold ) {
			return;
		}
		seen.add( el );
		el.classList.add( 'nw-reveal', 'nw-reveal--' + kind );
		if ( 'up' !== kind ) {
			return;
		}
		/* Once it has arrived, hand the element back to its own styles (hover lift and timing). */
		el.addEventListener( 'transitionend', function done( e ) {
			if ( e.target !== el || 'opacity' !== e.propertyName ) {
				return;
			}
			el.removeEventListener( 'transitionend', done );
			el.classList.remove( 'nw-reveal', 'nw-reveal--up', 'is-in' );
			el.style.removeProperty( '--d' );
			seen.delete( el );
		} );
	}
	function walk( el ) {
		if ( el.matches( own + ', script, style, template' ) ) {
			return;
		}
		if ( el.matches( photos ) ) {
			optIn( el, 'img' );
		} else if ( el.children.length && ( el.matches( wrappers ) || el.querySelector( own + ', ' + photos ) ) ) {
			Array.prototype.forEach.call( el.children, walk );
		} else {
			optIn( el, 'up' );
		}
	}
	bands.forEach( function ( band ) {
		Array.prototype.forEach.call( band.children, walk );
	} );
	/* Article pages keep their questions outside the full-width bands. */
	document.querySelectorAll( 'main .nw-qa' ).forEach( function ( el ) {
		if ( ! el.closest( '.alignfull' ) ) {
			walk( el );
		}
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
		/* Stagger only what arrives together, top to bottom then left to right. */
		entries.filter( function ( e ) {
			return e.isIntersecting;
		} ).sort( function ( a, b ) {
			return a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left;
		} ).forEach( function ( e, i ) {
			e.target.style.setProperty( '--d', Math.min( i, 5 ) );
			e.target.classList.add( 'is-in' );
			if ( e.target.dataset.countTo ) {
				count( e.target );
			}
			io.unobserve( e.target );
		} );
	}, { rootMargin: '0px 0px -8% 0px' } );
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
