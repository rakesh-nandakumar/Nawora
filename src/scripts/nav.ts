// @ts-nocheck -- verbatim port of the original theme script.
/**
 * Navigation and scroll behaviour.
 *
 * Vanilla, deferred, no dependencies. Replaces jQuery 3.7.1 + jquery-migrate 3.4.1.
 *
 * Accessibility contract:
 *   - Menus open on click and on keyboard activation. Never on hover alone.
 *   - Triggers are <button aria-expanded>, not links — a link that only opens a menu
 *     is a broken promise to a screen reader.
 *   - Escape closes and returns focus to the trigger.
 *   - Tab order follows the DOM.
 */

( function () {
	'use strict';

	var header = document.querySelector( '.nw-header' );

	/* Auto-hiding header: it slides away as you scroll down and comes back
	   the moment you scroll up. */
	var nwLastY = window.scrollY;
	window.addEventListener( 'scroll', function () {
		var y = window.scrollY;
		var panelOpen = document.querySelector( '.nw-nav__panel.is-open' );
		if ( y > nwLastY && y > 180 && ! panelOpen ) {
			header.classList.add( 'is-hidden' );
		} else if ( y < nwLastY || y <= 180 ) {
			header.classList.remove( 'is-hidden' );
		}
		nwLastY = y;
	}, { passive: true } );


	/* ---------------------------------------------------------------- mega menus */
	var toggles = Array.prototype.slice.call( document.querySelectorAll( '.nw-nav__toggle' ) );

	function panelFor( toggle ) {
		var id = toggle.getAttribute( 'aria-controls' );
		return id ? document.getElementById( id ) : null;
	}

	function closeAll( except ) {
		toggles.forEach( function ( t ) {
			if ( t === except ) {
				return;
			}
			var panel = panelFor( t );
			t.setAttribute( 'aria-expanded', 'false' );
			if ( panel ) {
				panel.classList.remove( 'is-open' );
			}
		} );
	}

	toggles.forEach( function ( toggle ) {
		var panel = panelFor( toggle );
		if ( ! panel ) {
			return;
		}

		toggle.addEventListener( 'click', function () {
			var open = toggle.getAttribute( 'aria-expanded' ) === 'true';
			closeAll( toggle );
			toggle.setAttribute( 'aria-expanded', open ? 'false' : 'true' );
			panel.classList.toggle( 'is-open', ! open );
		} );

		toggle.addEventListener( 'keydown', function ( e ) {
			if ( e.key === 'ArrowDown' && toggle.getAttribute( 'aria-expanded' ) === 'true' ) {
				var first = panel.querySelector( 'a' );
				if ( first ) {
					e.preventDefault();
					first.focus();
				}
			}
		} );

		panel.addEventListener( 'keydown', function ( e ) {
			if ( e.key === 'Escape' ) {
				toggle.setAttribute( 'aria-expanded', 'false' );
				panel.classList.remove( 'is-open' );
				toggle.focus();
			}
		} );
	} );

	document.addEventListener( 'keydown', function ( e ) {
		if ( e.key === 'Escape' ) {
			closeAll( null );
		}
	} );

	document.addEventListener( 'click', function ( e ) {
		if ( header && ! header.contains( e.target ) ) {
			closeAll( null );
		}
	} );

	/* ------------------------------------------------------------ mobile drawer */
	var burger = document.querySelector( '.nw-nav__burger' );
	var nav = document.querySelector( '.nw-nav' );

	if ( burger && nav ) {
		burger.addEventListener( 'click', function () {
			var open = burger.getAttribute( 'aria-expanded' ) === 'true';
			burger.setAttribute( 'aria-expanded', open ? 'false' : 'true' );
			nav.classList.toggle( 'is-open', ! open );
			if ( open ) {
				closeAll( null );
			}
		} );
	}

	/* ------------------------------------------------------------- hover intent */
	/*
	 * The design opens the mega panel on hover. Hover is an enhancement layered on
	 * top of the click behaviour above, never a replacement: it is applied only
	 * where a fine pointer exists, so touch and keyboard keep the click contract.
	 *
	 * A close delay stops the panel flickering shut when the pointer crosses the
	 * gap between the trigger and the panel below it.
	 */
	if ( window.matchMedia( '(hover: hover) and (pointer: fine)' ).matches ) {
		var closeTimer = null;

		var cancelClose = function () {
			if ( closeTimer ) {
				clearTimeout( closeTimer );
				closeTimer = null;
			}
		};

		var scheduleClose = function () {
			cancelClose();
			closeTimer = setTimeout( function () {
				closeAll( null );
			}, 180 );
		};

		toggles.forEach( function ( toggle ) {
			var panel = panelFor( toggle );
			if ( ! panel ) {
				return;
			}

			var open = function () {
				cancelClose();
				closeAll( toggle );
				toggle.setAttribute( 'aria-expanded', 'true' );
				panel.classList.add( 'is-open' );
			};

			toggle.parentNode.addEventListener( 'mouseenter', open );
			toggle.parentNode.addEventListener( 'mouseleave', scheduleClose );
			panel.addEventListener( 'mouseenter', cancelClose );
			panel.addEventListener( 'mouseleave', scheduleClose );
		} );

		/*
		 * A nav item with no panel still dismisses an open one. Filtered in JS
		 * rather than with :has(), which throws a SyntaxError in querySelectorAll
		 * on browsers that lack it and would take the rest of this file with it.
		 */
		Array.prototype.forEach.call(
			document.querySelectorAll( '.nw-nav > ul > li' ),
			function ( li ) {
				if ( ! li.querySelector( '.nw-nav__toggle' ) ) {
					li.addEventListener( 'mouseenter', scheduleClose );
				}
			}
		);
	}

	/* ------------------------------------------------------------------- reveal */
	var reveals = document.querySelectorAll( '.nw-reveal' );

	if ( reveals.length && 'IntersectionObserver' in window &&
		! window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches ) {

		var io = new IntersectionObserver(
			function ( entries ) {
				entries.forEach( function ( entry ) {
					if ( entry.isIntersecting ) {
						entry.target.classList.add( 'is-in' );
						io.unobserve( entry.target );
					}
				} );
			},
			{ rootMargin: '0px 0px -10% 0px' }
		);

		Array.prototype.forEach.call( reveals, function ( el ) {
			io.observe( el );
		} );
	} else {
		Array.prototype.forEach.call( reveals, function ( el ) {
			el.classList.add( 'is-in' );
		} );
	}
}() );

export {};
