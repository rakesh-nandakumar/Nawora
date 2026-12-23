// @ts-nocheck -- verbatim port of the original theme script.
/**
 * Enquiry form enhancement.
 *
 * Progressive only — the form submits and validates server-side without this file.
 * All this adds is client-side messaging that matches the server contract, focus
 * management, and a GA4 event once consent has been granted.
 */

( function () {
	'use strict';

	var form = document.querySelector( '.nw-enquiry__form' );
	if ( ! form ) {
		return;
	}

	var status = document.querySelector( '.nw-enquiry__status' );

	// The static page cannot know when it was opened, so stamp it here: the
	// enquiry endpoint rejects submissions faster than a person can type.
	var nwTiming = form.querySelector( 'input[name="nw_t"]' );
	if ( nwTiming ) {
		nwTiming.value = String( Date.now() );
	}
	// /api/enquiry redirects back here with ?enquiry=sent or ?enquiry=error.
	var nwEnquiry = new URLSearchParams( window.location.search ).get( 'enquiry' );
	if ( nwEnquiry ) {
		// Result states are not landing pages.
		var nwRobots = document.createElement( 'meta' );
		nwRobots.name = 'robots';
		nwRobots.content = 'noindex, follow';
		document.head.appendChild( nwRobots );
	}
	if ( nwEnquiry && status ) {
		var nwOk = nwEnquiry === 'sent';
		status.innerHTML = '<p class="nw-alert ' + ( nwOk ? 'nw-alert--success' : 'nw-alert--error' ) + '">' +
			( nwOk
				? 'Thank you. Your enquiry is with the team and we will get back to you shortly.'
				: 'Some details need checking. Please review the form and send it again.' ) + '</p>';
		var nwAlert = status.querySelector( '.nw-alert' );
		if ( nwAlert ) {
			nwAlert.setAttribute( 'tabindex', '-1' );
			nwAlert.focus();
		}
	}


	var MESSAGES = {
		name: 'Add your name so we know who to reply to.',
		email: 'Add the part after the @ — for example you@company.com',
		phone: 'Add a number we can reach you on, including the country code.',
		service: 'Choose the closest option — we will refine it when we speak.',
		message: 'Tell us briefly what you are trying to achieve.',
		consent: 'Please tick this so we can store and answer your enquiry.'
	};

	function fieldWrap( input ) {
		return input.closest( '.nw-field' );
	}

	function clearError( input ) {
		var wrap = fieldWrap( input );
		if ( ! wrap ) {
			return;
		}
		wrap.classList.remove( 'is-invalid' );
		input.removeAttribute( 'aria-invalid' );
		var err = wrap.querySelector( '.nw-err' );
		if ( err ) {
			err.remove();
		}
	}

	function showError( input ) {
		var wrap = fieldWrap( input );
		if ( ! wrap || wrap.querySelector( '.nw-err' ) ) {
			return;
		}

		wrap.classList.add( 'is-invalid' );
		input.setAttribute( 'aria-invalid', 'true' );

		var id = input.id + '_err';
		var span = document.createElement( 'span' );
		span.className = 'nw-err';
		span.id = id;
		span.textContent = MESSAGES[ input.name ] || 'Please check this field.';
		wrap.appendChild( span );
		input.setAttribute( 'aria-describedby', id );
	}

	function valueOf( name ) {
		var el = form.elements.namedItem( name );
		return el && typeof el.value === 'string' ? el.value.trim() : '';
	}

	/** The visible label of the chosen option, not its value. */
	function choiceOf( name ) {
		var el = form.elements.namedItem( name );
		if ( ! el || ! el.options ) {
			return valueOf( name );
		}
		var opt = el.options[ el.selectedIndex ];
		return opt ? opt.text.replace( /\s+/g, ' ' ).trim() : '';
	}

	// Links such as /contacts/?service=printing arrive with the service already chosen.
	var wanted = new URLSearchParams( window.location.search ).get( 'service' );
	var serviceField = form.elements.namedItem( 'service' );
	if ( wanted && serviceField && serviceField.options && ! serviceField.value &&
		Array.from( serviceField.options ).some( function ( o ) { return o.value === wanted; } ) ) {
		serviceField.value = wanted;
	}

	/** The company of the chosen service, from its option group. */
	function companyFor() {
		var el = form.elements.namedItem( 'service' );
		var opt = el && el.options ? el.options[ el.selectedIndex ] : null;
		var group = opt && opt.parentNode && opt.parentNode.nodeName === 'OPTGROUP' ? opt.parentNode : null;
		return group && group.dataset.company ? group.dataset.company : 'Nawora Group';
	}

	function line( label, value ) {
		return value ? '*' + label + ':* ' + value : '';
	}

	/** The enquiry as a WhatsApp message. */
	function whatsappMessage() {
		var lines = [
			'*New project enquiry — ' + companyFor() + '*',
			'',
			line( 'Name', valueOf( 'name' ) ),
			line( 'Company', valueOf( 'company' ) ),
			line( 'Email', valueOf( 'email' ) ),
			line( 'Phone/WhatsApp', valueOf( 'phone' ) ),
			line( 'Service', choiceOf( 'service' ) ),
			line( 'Budget', choiceOf( 'budget' ) ),
			'',
			'*Project details:*',
			valueOf( 'message' ),
			'',
			'_Sent from ' + window.location.host + window.location.pathname + '_',
		];
		return lines.filter( function ( l, i ) { return l !== '' || ( i > 0 && lines[ i - 1 ] !== '' ); } ).join( '\n' );
	}

	function hasConsent() {
		return window.wp_has_consent
			? window.wp_has_consent( 'statistics' )
			: document.documentElement.dataset.consentStatistics === 'allow';
	}

	form.addEventListener( 'submit', function ( e ) {
		var invalid = [];

		Array.prototype.forEach.call( form.elements, function ( el ) {
			if ( ! el.name || el.type === 'hidden' || el.type === 'submit' ) {
				return;
			}
			clearError( el );

			var empty = el.type === 'checkbox' ? ! el.checked : ! String( el.value ).trim();

			if ( el.hasAttribute( 'required' ) && empty ) {
				invalid.push( el );
			} else if ( el.type === 'email' && el.value && ! /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test( el.value ) ) {
				invalid.push( el );
			}
		} );

		if ( invalid.length ) {
			e.preventDefault();
			invalid.forEach( showError );

			if ( status ) {
				status.innerHTML = '<p class="nw-alert nw-alert--error">' +
					'Some details need checking. The fields below are marked.</p>';
			}

			invalid[ 0 ].focus();
			return;
		}

		// A valid enquiry is handed to WhatsApp. The form still posts to the
		// server without this script, so the no-JS path keeps working.
		var number = form.getAttribute( 'data-wa' );
		if ( ! number ) {
			return;
		}
		e.preventDefault();

		var url = 'https://wa.me/' + number + '?text=' + encodeURIComponent( whatsappMessage() );
		var win = window.open( url, '_blank' );
		if ( win ) {
			try { win.opener = null; } catch ( err ) {}
		} else {
			window.location.href = url;
		}

		if ( hasConsent() && typeof window.gtag === 'function' ) {
			window.gtag( 'event', 'generate_lead', { event_category: 'enquiry' } );
		}

		window.alert( 'WhatsApp is opening with your enquiry. Tap Send to deliver it.' );
	} );

	// The page the visitor came from on this site, sent with the enquiry so it shows which
	// pages bring enquiries. The browser's referrer only; nothing is stored.
	var from = form.querySelector( 'input[name="nw_from"]' );
	if ( from && document.referrer ) {
		try {
			var ref = new URL( document.referrer );
			if ( ref.host === window.location.host && ref.pathname !== window.location.pathname ) {
				from.value = ref.pathname;
			}
		} catch ( e ) {}
	}

	// Clear a field's error as soon as the person fixes it.
	form.addEventListener( 'input', function ( e ) {
		if ( e.target && e.target.name ) {
			clearError( e.target );
		}
	} );

	/*
	 * Conversion event. Fires only if a consent manager has granted analytics —
	 * per the brief, no non-essential tracking before consent.
	 */
	if ( window.location.search.indexOf( 'enquiry=sent' ) > -1 ) {
		var consented = window.wp_has_consent
			? window.wp_has_consent( 'statistics' )
			: document.documentElement.dataset.consentStatistics === 'allow';

		if ( consented && typeof window.gtag === 'function' ) {
			window.gtag( 'event', 'generate_lead', { event_category: 'enquiry' } );
		}

		var heading = document.querySelector( '.nw-enquiry__status .nw-alert' );
		if ( heading ) {
			heading.setAttribute( 'tabindex', '-1' );
			heading.focus();
		}
	}
}() );

export {};
