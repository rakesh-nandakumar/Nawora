// @ts-nocheck -- verbatim port of the original theme script.
/**
 * Case studies index: filter the cards by how they were built (Vero platform or custom).
 * Progressive: the buttons are hidden until this runs, and every card is listed without it.
 */
( function () {
	'use strict';
	var bar = document.querySelector( '.nw-csfilter' );
	var grid = document.getElementById( 'case-studies' );
	if ( ! bar || ! grid ) {
		return;
	}
	var buttons = bar.querySelectorAll( '.nw-csfilter__btn' );
	var cards = grid.querySelectorAll( '.nw-cscard' );
	var status = document.createElement( 'p' );
	status.className = 'screen-reader-text';
	status.setAttribute( 'role', 'status' );
	grid.parentNode.insertBefore( status, grid.nextSibling );

	function apply( filter ) {
		var shown = 0;
		Array.prototype.forEach.call( cards, function ( card ) {
			var match = 'all' === filter || card.getAttribute( 'data-kind' ) === filter;
			card.hidden = ! match;
			shown += match ? 1 : 0;
		} );
		Array.prototype.forEach.call( buttons, function ( btn ) {
			btn.setAttribute( 'aria-pressed', btn.getAttribute( 'data-filter' ) === filter ? 'true' : 'false' );
		} );
		status.textContent = shown + ( 1 === shown ? ' case study shown' : ' case studies shown' );
	}

	Array.prototype.forEach.call( buttons, function ( btn ) {
		btn.addEventListener( 'click', function () {
			apply( btn.getAttribute( 'data-filter' ) );
		} );
	} );
	bar.hidden = false;
}() );

export {};
