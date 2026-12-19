// @ts-nocheck -- verbatim port of the original theme script.
/**
 * Photo lightbox for award photographs and platform screenshots.
 *
 * Progressive only — every trigger is a plain link to the image file, so without this
 * script the larger view still opens. The script turns those links into a modal
 * viewer that steps through its group in page order.
 *
 * Accessibility contract:
 *   - A native <dialog> opened with showModal(): focus is held inside, the page
 *     behind is inert, and Escape closes it.
 *   - Focus returns to the link that opened it.
 *   - Arrow keys and the previous/next buttons step through the group; on touch,
 *     a horizontal swipe does the same.
 *   - The caption is the dialog's description, so it is read on every step.
 */

( function () {
	'use strict';

	var links = Array.prototype.slice.call( document.querySelectorAll( 'a[data-lightbox]' ) );
	if ( ! links.length || 'function' !== typeof window.HTMLDialogElement ) {
		return;
	}

	var t = window.nwLightbox || {};
	var ICON = {
		close: '<path d="M4 4l12 12M16 4L4 16"/>',
		prev: '<path d="M12.5 4l-6 6 6 6"/>',
		next: '<path d="M7.5 4l6 6-6 6"/>'
	};

	function button( name ) {
		return '<button type="button" class="nw-lightbox__btn nw-lightbox__' + name + '" aria-label="' + ( t[ name ] || name ) + '">' +
			'<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6">' + ICON[ name ] + '</svg></button>';
	}

	var dialog = document.createElement( 'dialog' );
	dialog.className = 'nw-lightbox';
	dialog.setAttribute( 'aria-label', t.label || 'Photograph' );
	dialog.setAttribute( 'aria-describedby', 'nw-lightbox-caption' );
	dialog.innerHTML =
		'<div class="nw-lightbox__stage"><img class="nw-lightbox__img" alt="" decoding="async"></div>' +
		'<div class="nw-lightbox__bar">' +
			'<div class="nw-lightbox__caption" id="nw-lightbox-caption">' +
				'<span class="nw-lightbox__meta"></span><span class="nw-lightbox__title"></span><span class="nw-lightbox__pos screen-reader-text"></span>' +
			'</div>' +
			'<div class="nw-lightbox__nav"><span class="nw-lightbox__count" aria-hidden="true"></span>' + button( 'prev' ) + button( 'next' ) + '</div>' +
		'</div>' +
		button( 'close' );
	document.body.appendChild( dialog );
	// Focus lands on Close when the dialog opens, not on the first arrow.
	dialog.querySelector( '.nw-lightbox__close' ).autofocus = true;

	var img = dialog.querySelector( '.nw-lightbox__img' );
	var meta = dialog.querySelector( '.nw-lightbox__meta' );
	var title = dialog.querySelector( '.nw-lightbox__title' );
	var count = dialog.querySelector( '.nw-lightbox__count' );
	var pos = dialog.querySelector( '.nw-lightbox__pos' );
	var prevBtn = dialog.querySelector( '.nw-lightbox__prev' );
	var nextBtn = dialog.querySelector( '.nw-lightbox__next' );

	var group = [];
	var index = 0;
	var opener = null;

	function pad( n ) {
		return n < 10 ? '0' + n : String( n );
	}

	function preload( link ) {
		if ( link ) {
			var p = new Image();
			p.sizes = img.sizes;
			p.srcset = link.getAttribute( 'data-lightbox-srcset' ) || '';
			p.src = link.href;
		}
	}

	function show( i ) {
		index = ( i + group.length ) % group.length;
		var link = group[ index ];
		var thumb = link.querySelector( 'img' );

		dialog.classList.add( 'is-loading' );
		img.onload = function () {
			dialog.classList.remove( 'is-loading' );
		};
		img.sizes = '(min-width: 1280px) 1200px, 94vw';
		img.srcset = link.getAttribute( 'data-lightbox-srcset' ) || '';
		img.src = link.href;
		img.alt = thumb ? thumb.alt : '';
		if ( img.complete ) {
			dialog.classList.remove( 'is-loading' );
		}

		// A group can name what it shows (a screenshot, not a photograph).
		dialog.setAttribute( 'aria-label', link.getAttribute( 'data-lightbox-label' ) || t.label || 'Photograph' );
		meta.textContent = link.getAttribute( 'data-lightbox-meta' ) || '';
		title.textContent = link.getAttribute( 'data-lightbox-title' ) || '';

		var many = group.length > 1;
		prevBtn.hidden = ! many;
		nextBtn.hidden = ! many;
		count.textContent = many ? pad( index + 1 ) + ' / ' + pad( group.length ) : '';
		pos.textContent = many ? ' ' + ( t.count || '%1$s of %2$s' ).replace( '%1$s', index + 1 ).replace( '%2$s', group.length ) : '';
		if ( many ) {
			preload( group[ ( index + 1 ) % group.length ] );
		}
	}

	function open( link ) {
		var name = link.getAttribute( 'data-lightbox' );
		group = links.filter( function ( l ) {
			return l.getAttribute( 'data-lightbox' ) === name;
		} );
		opener = link;
		show( group.indexOf( link ) );
		document.documentElement.classList.add( 'has-lightbox' );
		dialog.showModal();
	}

	function close() {
		if ( dialog.open ) {
			dialog.close();
		}
	}

	links.forEach( function ( link ) {
		link.setAttribute( 'aria-haspopup', 'dialog' );
		link.addEventListener( 'click', function ( e ) {
			// Let modified clicks open the file in a new tab as usual.
			if ( e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || 0 !== e.button ) {
				return;
			}
			e.preventDefault();
			open( link );
		} );
	} );

	dialog.addEventListener( 'close', function () {
		document.documentElement.classList.remove( 'has-lightbox' );
		img.removeAttribute( 'srcset' );
		img.removeAttribute( 'src' );
		if ( opener ) {
			opener.focus();
		}
	} );

	dialog.querySelector( '.nw-lightbox__close' ).addEventListener( 'click', close );
	prevBtn.addEventListener( 'click', function () {
		show( index - 1 );
	} );
	nextBtn.addEventListener( 'click', function () {
		show( index + 1 );
	} );

	// A click on the backdrop or the empty stage, not on the photograph or controls, closes.
	dialog.addEventListener( 'click', function ( e ) {
		if ( e.target === dialog || e.target.classList.contains( 'nw-lightbox__stage' ) ) {
			close();
		}
	} );

	dialog.addEventListener( 'keydown', function ( e ) {
		if ( group.length < 2 ) {
			return;
		}
		if ( 'ArrowRight' === e.key ) {
			e.preventDefault();
			show( index + 1 );
		} else if ( 'ArrowLeft' === e.key ) {
			e.preventDefault();
			show( index - 1 );
		}
	} );

	var startX = null;
	dialog.addEventListener( 'pointerdown', function ( e ) {
		startX = 'touch' === e.pointerType ? e.clientX : null;
	} );
	dialog.addEventListener( 'pointerup', function ( e ) {
		if ( null === startX || group.length < 2 ) {
			return;
		}
		var dx = e.clientX - startX;
		startX = null;
		if ( Math.abs( dx ) > 50 ) {
			show( index + ( dx < 0 ? 1 : -1 ) );
		}
	} );
}() );

export {};
