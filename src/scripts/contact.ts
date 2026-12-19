// @ts-nocheck -- verbatim port of the original theme script.
/**
 * Contact page:
 * - "Open now" or "Closed" in Sri Lanka time, and today's row in the opening hours. The page
 *   is cached, so this runs in the browser; the hours come from the facts registry as
 *   schema.org ranges ("Mo-Fr 08:00-18:30") on [data-nw-hours]. Without this script the
 *   badge reads "Open 7 days a week".
 * - The Google map loads only when the visitor taps "Show Google Map" (Google sets its own
 *   cookies). Without this script the button opens Google Maps instead.
 */
( function () {
	'use strict';

	var map = document.querySelector( '[data-nw-map]' );
	var show = map && map.querySelector( '[data-nw-map-show]' );
	if ( show ) {
		show.addEventListener( 'click', function ( event ) {
			event.preventDefault();
			if ( map.classList.contains( 'is-live' ) ) {
				return;
			}
			var frame = document.createElement( 'iframe' );
			frame.src = map.getAttribute( 'data-nw-map' );
			frame.title = map.getAttribute( 'data-nw-map-title' ) || 'Google Map';
			frame.setAttribute( 'allowfullscreen', '' );
			frame.setAttribute( 'referrerpolicy', 'strict-origin-when-cross-origin' );
			map.appendChild( frame );
			map.classList.add( 'is-live' );
		} );
	}

	var badge = document.querySelector( '[data-nw-hours]' );
	if ( ! badge || ! window.Intl ) {
		return;
	}
	var ranges;
	try {
		ranges = JSON.parse( badge.getAttribute( 'data-nw-hours' ) );
	} catch ( e ) {
		return;
	}

	var DAYS = [ 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su' ];
	var NAMES = { Mo: 'Monday', Tu: 'Tuesday', We: 'Wednesday', Th: 'Thursday', Fr: 'Friday', Sa: 'Saturday', Su: 'Sunday' };
	var week = {};
	var spans = {};

	ranges.forEach( function ( range ) {
		var m = /^([A-Z][a-z])(?:-([A-Z][a-z]))?\s+(\d{2}):(\d{2})-(\d{2}):(\d{2})$/.exec( range );
		if ( ! m ) {
			return;
		}
		var from = DAYS.indexOf( m[ 1 ] );
		var to = DAYS.indexOf( m[ 2 ] || m[ 1 ] );
		var key = m[ 1 ] + ( m[ 2 ] ? '-' + m[ 2 ] : '' );
		for ( var i = from; i <= to; i++ ) {
			week[ DAYS[ i ] ] = { open: +m[ 3 ] * 60 + +m[ 4 ], close: +m[ 5 ] * 60 + +m[ 6 ], label: m[ 5 ] + ':' + m[ 6 ], opens: m[ 3 ] + ':' + m[ 4 ] };
			spans[ DAYS[ i ] ] = key;
		}
	} );

	var parts = {};
	new Intl.DateTimeFormat( 'en-GB', { timeZone: 'Asia/Colombo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } )
		.formatToParts( new Date() )
		.forEach( function ( p ) { parts[ p.type ] = p.value; } );
	var today = ( parts.weekday || '' ).slice( 0, 2 );
	var now = +parts.hour * 60 + +parts.minute;
	if ( DAYS.indexOf( today ) < 0 || isNaN( now ) ) {
		return;
	}

	var text;
	var state;
	var t = week[ today ];
	if ( t && now >= t.open && now < t.close ) {
		state = 'open';
		text = 'Open now · until ' + t.label;
	} else {
		state = 'closed';
		if ( t && now < t.open ) {
			text = 'Closed now · opens today at ' + t.opens;
		} else {
			text = 'Closed now';
			for ( var d = 1; d <= 7; d++ ) {
				var next = DAYS[ ( DAYS.indexOf( today ) + d ) % 7 ];
				if ( week[ next ] ) {
					text += ' · opens ' + ( 1 === d ? 'tomorrow' : NAMES[ next ] ) + ' at ' + week[ next ].opens;
					break;
				}
			}
		}
	}
	badge.setAttribute( 'data-state', state );
	var label = badge.querySelector( 'span' );
	if ( label ) {
		label.textContent = text;
	}

	var row = spans[ today ] && document.querySelector( '.nw-visit__hours [data-days="' + spans[ today ] + '"]' );
	if ( row ) {
		row.classList.add( 'is-today' );
	}
}() );

export {};
