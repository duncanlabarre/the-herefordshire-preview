/**
 * Global scripts, loaded on every page.
 * Reusable components are added here as the design comes in.
 */

( function () {
	'use strict';

	var reduceMotion = window.matchMedia( '(prefers-reduced-motion: reduce)' );

	/**
	 * Scroll class
	 * Adds a class to an element once the page has scrolled past an offset.
	 *
	 * Usage: <div data-scroll-class="is-scrolled" data-scroll-offset="10">
	 * data-scroll-offset is optional (pixels, default 10).
	 */
	function initScrollClass() {
		var elements = document.querySelectorAll( '[data-scroll-class]' );

		if ( ! elements.length ) {
			return;
		}

		function update() {
			elements.forEach( function ( el ) {
				var offset = parseInt( el.dataset.scrollOffset, 10 ) || 10;
				el.classList.toggle( el.dataset.scrollClass, window.scrollY > offset );
			} );
		}

		var ticking = false;
		window.addEventListener( 'scroll', function () {
			if ( ! ticking ) {
				window.requestAnimationFrame( function () {
					update();
					ticking = false;
				} );
				ticking = true;
			}
		}, { passive: true } );

		update();
	}

	/**
	 * Autoplay video
	 * Pauses autoplaying background videos for people who prefer reduced motion.
	 *
	 * Usage: <video autoplay muted loop playsinline data-autoplay-video>
	 */
	function initAutoplayVideos() {
		var videos = document.querySelectorAll( '[data-autoplay-video]' );

		function apply() {
			videos.forEach( function ( video ) {
				if ( reduceMotion.matches ) {
					video.pause();
				} else {
					var playing = video.play();
					if ( playing && playing.catch ) {
						playing.catch( function () {} );
					}
				}
			} );
		}

		if ( videos.length ) {
			apply();
			reduceMotion.addEventListener( 'change', apply );
		}
	}

	/**
	 * Scroller
	 * Prev / next buttons for a horizontal, scroll-snapping row of items.
	 * Each click moves one item. Buttons are disabled at either end.
	 * Swiping and trackpad scrolling are handled by CSS scroll snap.
	 *
	 * Usage:
	 * <div data-scroller>
	 *   <ul data-scroller-track>…</ul>
	 *   <button type="button" data-scroller-prev>…</button>
	 *   <button type="button" data-scroller-next>…</button>
	 * </div>
	 */
	function initScrollers() {
		document.querySelectorAll( '[data-scroller]' ).forEach( function ( scroller ) {
			var track = scroller.querySelector( '[data-scroller-track]' );
			var prev = scroller.querySelector( '[data-scroller-prev]' );
			var next = scroller.querySelector( '[data-scroller-next]' );

			if ( ! track ) {
				return;
			}

			// Distance of one item, including the gap.
			function step() {
				var items = track.children;
				if ( items.length > 1 ) {
					return items[ 1 ].offsetLeft - items[ 0 ].offsetLeft;
				}
				return track.clientWidth;
			}

			function scrollByItems( direction ) {
				track.scrollBy( {
					left: direction * step(),
					behavior: reduceMotion.matches ? 'auto' : 'smooth',
				} );
			}

			function updateButtons() {
				var max = track.scrollWidth - track.clientWidth;
				if ( prev ) {
					prev.disabled = track.scrollLeft <= 1;
				}
				if ( next ) {
					next.disabled = track.scrollLeft >= max - 1;
				}
			}

			if ( prev ) {
				prev.addEventListener( 'click', function () {
					scrollByItems( -1 );
				} );
			}
			if ( next ) {
				next.addEventListener( 'click', function () {
					scrollByItems( 1 );
				} );
			}

			var ticking = false;
			track.addEventListener( 'scroll', function () {
				if ( ! ticking ) {
					window.requestAnimationFrame( function () {
						updateButtons();
						ticking = false;
					} );
					ticking = true;
				}
			}, { passive: true } );

			window.addEventListener( 'resize', updateButtons );
			updateButtons();
		} );
	}

	/**
	 * Drawer
	 * A panel that slides in over the page, e.g. the menu tray.
	 * Opens from any toggle pointing at its id. Closes from any
	 * [data-drawer-close] inside it (close button, overlay) or the Escape key.
	 * While open, Tab stays inside the drawer (plus its toggle and any
	 * [data-drawer-include="my-drawer"] elements) and the page can't scroll.
	 * Focus goes back to the toggle on close.
	 * A link inside the drawer to a section of the current page (e.g.
	 * Green Fees while on /golf/) also closes it, so the section is seen.
	 *
	 * Usage:
	 * <button type="button" aria-expanded="false" aria-controls="my-drawer" data-drawer-toggle="my-drawer">
	 * <div id="my-drawer" class="drawer" data-drawer>
	 *   <div class="drawer__overlay" data-drawer-close></div>
	 *   <div class="drawer__panel">
	 *     <button type="button" data-drawer-close>…</button>
	 *   </div>
	 * </div>
	 */
	function initDrawers() {
		var focusable = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

		document.querySelectorAll( '[data-drawer]' ).forEach( function ( drawer ) {
			var toggles = document.querySelectorAll( '[data-drawer-toggle="' + drawer.id + '"]' );
			var lastToggle = null;
			var closeTimer = null;

			// Closed drawers are hidden from keyboard and screen readers.
			drawer.inert = true;

			function isOpen() {
				return drawer.classList.contains( 'is-open' );
			}

			function setToggles( open ) {
				toggles.forEach( function ( toggle ) {
					toggle.setAttribute( 'aria-expanded', open ? 'true' : 'false' );
				} );
			}

			// Seconds from a CSS custom property on the drawer, e.g. "0.45s".
			function seconds( name ) {
				return parseFloat( getComputedStyle( drawer ).getPropertyValue( name ) ) || 0;
			}

			function open( toggle ) {
				window.clearTimeout( closeTimer );
				lastToggle = toggle || null;
				drawer.inert = false;
				drawer.classList.add( 'is-open' );
				document.documentElement.classList.add( 'has-open-drawer' );
				setToggles( true );

				var first = drawer.querySelector( '.drawer__panel' ).querySelector( focusable );
				if ( first ) {
					first.focus();
				}
			}

			// restoreFocus: false leaves focus alone, for when a link is
			// taking the visitor somewhere else on the page.
			function close( restoreFocus ) {
				drawer.classList.remove( 'is-open' );
				drawer.inert = true;
				setToggles( false );

				// Keep the page in its open state (header on top, scroll locked)
				// until the drawer has finished sliding away.
				var wait = reduceMotion.matches ? 0 : ( seconds( '--drawer-delay' ) + seconds( '--drawer-time' ) ) * 1000;
				window.clearTimeout( closeTimer );
				closeTimer = window.setTimeout( function () {
					document.documentElement.classList.remove( 'has-open-drawer' );
				}, wait );

				if ( lastToggle && false !== restoreFocus ) {
					lastToggle.focus();
				}
			}

			toggles.forEach( function ( toggle ) {
				toggle.addEventListener( 'click', function () {
					if ( isOpen() ) {
						close();
					} else {
						open( toggle );
					}
				} );
			} );

			drawer.querySelectorAll( '[data-drawer-close]' ).forEach( function ( el ) {
				el.addEventListener( 'click', function () {
					close();
				} );
			} );

			// Links to a section of this page: close the drawer, then let the
			// browser jump to the section as usual.
			drawer.addEventListener( 'click', function ( event ) {
				var link = event.target.closest( 'a[href*="#"]' );
				if ( ! link || ! link.hash || link.origin !== window.location.origin || link.pathname !== window.location.pathname ) {
					return;
				}

				close( false );
			} );

			document.addEventListener( 'keydown', function ( event ) {
				if ( ! isOpen() ) {
					return;
				}

				if ( 'Escape' === event.key ) {
					close();
					return;
				}

				// Keep Tab inside the drawer, plus the toggle that opened it and
				// anything marked [data-drawer-include] that stays visible above it
				// (the burger doubles as the close button, Book now stays in view).
				if ( 'Tab' === event.key ) {
					var items = Array.prototype.slice.call( document.querySelectorAll( '[data-drawer-include="' + drawer.id + '"]' ) );
					if ( lastToggle ) {
						items.push( lastToggle );
					}
					items = items.concat( Array.prototype.slice.call( drawer.querySelectorAll( focusable ) ) );

					// Skip anything hidden at this screen size (e.g. the phone icon
					// on wider screens), as it can't take focus.
					items = items.filter( function ( el ) {
						return el.checkVisibility ? el.checkVisibility( { visibilityProperty: true } ) : el.offsetParent !== null;
					} );

					if ( ! items.length ) {
						return;
					}

					// Move focus ourselves, so Tab never lands on the page behind.
					var index = items.indexOf( document.activeElement );
					var next = event.shiftKey ? index - 1 : index + 1;
					if ( next < 0 ) {
						next = items.length - 1;
					} else if ( next >= items.length ) {
						next = 0;
					}

					event.preventDefault();
					items[ next ].focus();
				}
			} );
		} );
	}

	/**
	 * Weather
	 * Fills in current conditions from Open-Meteo (free, no API key).
	 * The element stays hidden until the weather has loaded, and stays
	 * hidden if it fails. Results are kept for 30 minutes per browser tab.
	 *
	 * Usage:
	 * <p data-weather data-weather-lat="52.1255" data-weather-lon="-2.8367" hidden>
	 *   <i class="fa-light fa-cloud" data-weather-icon></i>
	 *   <span data-weather-temp></span>
	 *   <span data-weather-label></span>
	 *   <span data-weather-wind></span>
	 * </p>
	 */
	function weatherCondition( code, isDay ) {
		var sun = isDay ? 'sun' : 'moon';

		if ( 0 === code ) {
			return { label: 'Clear', icon: 'fa-' + sun };
		}
		if ( code <= 2 ) {
			return { label: 'Partly cloudy', icon: 'fa-' + sun + '-cloud' };
		}
		if ( 3 === code ) {
			return { label: 'Overcast', icon: 'fa-cloud' };
		}
		if ( 45 === code || 48 === code ) {
			return { label: 'Fog', icon: 'fa-cloud-fog' };
		}
		if ( code >= 51 && code <= 57 ) {
			return { label: 'Drizzle', icon: 'fa-cloud-drizzle' };
		}
		if ( code >= 61 && code <= 67 ) {
			return { label: 'Rain', icon: 'fa-cloud-rain' };
		}
		if ( ( code >= 71 && code <= 77 ) || 85 === code || 86 === code ) {
			return { label: 'Snow', icon: 'fa-snowflake' };
		}
		if ( code >= 80 && code <= 82 ) {
			return { label: 'Showers', icon: 'fa-cloud-showers' };
		}
		if ( code >= 95 ) {
			return { label: 'Thunderstorms', icon: 'fa-cloud-bolt' };
		}
		return { label: 'Cloudy', icon: 'fa-cloud' };
	}

	function initWeather() {
		document.querySelectorAll( '[data-weather]' ).forEach( function ( el ) {
			var lat = el.dataset.weatherLat;
			var lon = el.dataset.weatherLon;
			var cacheKey = 'herefordshire-weather-' + lat + ',' + lon;
			var maxAge = 30 * 60 * 1000;

			function show( current ) {
				var condition = weatherCondition( current.weather_code, !! current.is_day );
				var icon = el.querySelector( '[data-weather-icon]' );
				var temp = el.querySelector( '[data-weather-temp]' );
				var label = el.querySelector( '[data-weather-label]' );
				var wind = el.querySelector( '[data-weather-wind]' );

				if ( icon ) {
					icon.className = icon.className.replace( /\bfa-(?!light\b)[a-z-]+/g, '' ).trim() + ' ' + condition.icon;
				}
				if ( temp ) {
					temp.textContent = Math.round( current.temperature_2m ) + '°C';
				}
				if ( label ) {
					label.textContent = condition.label;
				}
				if ( wind ) {
					wind.textContent = 'Wind ' + Math.round( current.wind_speed_10m ) + ' mph';
				}
				el.hidden = false;
			}

			try {
				var cached = JSON.parse( window.sessionStorage.getItem( cacheKey ) );
				if ( cached && Date.now() - cached.time < maxAge ) {
					show( cached.current );
					return;
				}
			} catch ( e ) {}

			var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + encodeURIComponent( lat ) +
				'&longitude=' + encodeURIComponent( lon ) +
				'&current=temperature_2m,weather_code,wind_speed_10m,is_day&wind_speed_unit=mph&timezone=Europe%2FLondon';

			fetch( url )
				.then( function ( response ) {
					return response.ok ? response.json() : null;
				} )
				.then( function ( data ) {
					if ( ! data || ! data.current ) {
						return;
					}
					show( data.current );
					try {
						window.sessionStorage.setItem( cacheKey, JSON.stringify( { time: Date.now(), current: data.current } ) );
					} catch ( e ) {}
				} )
				.catch( function () {} );
		} );
	}

	/**
	 * Stagger: gives each child of a [data-stagger] element its position
	 * as --stagger-index (0, 1, 2…), so CSS can delay each one a little
	 * more than the last.
	 *
	 * <ul data-stagger>
	 *   <li>…</li>  (--stagger-index: 0)
	 *   <li>…</li>  (--stagger-index: 1)
	 * </ul>
	 */
	function initStagger() {
		document.querySelectorAll( '[data-stagger]' ).forEach( function ( el ) {
			Array.prototype.forEach.call( el.children, function ( child, index ) {
				child.style.setProperty( '--stagger-index', index );
			} );
		} );
	}

	/**
	 * Reveal: elements fade gently up into place as they scroll into view.
	 * Each one reveals once and then stays put.
	 *
	 * <div data-reveal>…</div>
	 *
	 * .reveal-ready is put on <html> by a small script in the <head>
	 * (herefordshire_reveal_ready() in functions.php), so content is hidden
	 * from the first paint and never shows, vanishes and fades back in.
	 * That script skips it for reduced motion, and takes it off again if this
	 * file hasn't run within a few seconds, so content is never left hidden.
	 *
	 * If several come into view at once, each starts a little after the one
	 * before (--reveal-delay), so they settle in order rather than all together.
	 * Timings live in css/base.css (Reveal).
	 */
	function initReveal() {
		window.herefordshireReveal = true;

		var elements = document.querySelectorAll( '[data-reveal]' );

		if ( ! elements.length || ! document.documentElement.classList.contains( 'reveal-ready' ) ) {
			return;
		}

		var observer = new IntersectionObserver( function ( entries ) {
			reveal( entries.filter( function ( entry ) {
				return entry.isIntersecting;
			} ).map( function ( entry ) {
				return entry.target;
			} ) );
		}, {
			// Starts once the top of the element is about a third of the way up the screen.
			rootMargin: '0px 0px -33% 0px'
		} );

		function reveal( list ) {
			var index = 0;
			list.forEach( function ( el ) {
				if ( el.classList.contains( 'is-revealed' ) ) {
					return;
				}
				el.style.setProperty( '--reveal-delay', ( index * 0.12 ) + 's' );
				el.classList.add( 'is-revealed' );
				observer.unobserve( el );
				index++;
			} );
		}

		// Anything on screen when the page opens (or after the browser puts the
		// scroll position back on reload) fades in straight away, rather than
		// waiting for it to reach the trigger line.
		function revealOnScreen() {
			var viewHeight = window.innerHeight;
			reveal( Array.prototype.filter.call( elements, function ( el ) {
				var rect = el.getBoundingClientRect();
				return rect.top < viewHeight && rect.bottom > 0 && el.offsetParent !== null;
			} ) );
		}

		revealOnScreen();
		window.addEventListener( 'load', revealOnScreen );

		elements.forEach( function ( el ) {
			observer.observe( el );
		} );

		// Content near the very bottom of the page may never get that far up
		// the screen, so reveal anything left once the page is scrolled to the end.
		window.addEventListener( 'scroll', function () {
			if ( window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2 ) {
				revealOnScreen();
			}
		}, { passive: true } );
	}

	/**
	 * Tabs: buttons that switch between panels, one panel showing at a time.
	 * Arrow keys, Home and End move between tabs. A link to #panel-id opens
	 * that tab, and switching tabs updates the address bar to match.
	 * Give the first panel no hidden attribute and the rest hidden.
	 *
	 * <div data-tabs>
	 *   <div role="tablist" aria-label="…">
	 *     <button type="button" role="tab" id="tab-a" aria-controls="panel-a" aria-selected="true" data-tabs-tab>…</button>
	 *     <button type="button" role="tab" id="tab-b" aria-controls="panel-b" aria-selected="false" tabindex="-1" data-tabs-tab>…</button>
	 *   </div>
	 *   <div id="panel-a" role="tabpanel" aria-labelledby="tab-a">…</div>
	 *   <div id="panel-b" role="tabpanel" aria-labelledby="tab-b" hidden>…</div>
	 * </div>
	 */
	function initTabs() {
		document.querySelectorAll( '[data-tabs]' ).forEach( function ( wrapper ) {
			var tabs = Array.prototype.slice.call( wrapper.querySelectorAll( '[data-tabs-tab]' ) );

			function select( tab, moveFocus, updateUrl ) {
				tabs.forEach( function ( other ) {
					var selected = other === tab;
					var panel = document.getElementById( other.getAttribute( 'aria-controls' ) );

					other.setAttribute( 'aria-selected', selected ? 'true' : 'false' );
					other.tabIndex = selected ? 0 : -1;

					if ( panel ) {
						panel.hidden = ! selected;
					}
				} );

				if ( moveFocus ) {
					tab.focus();
				}

				// Swap the #hash without jumping the page.
				if ( updateUrl && window.history.replaceState ) {
					window.history.replaceState( null, '', '#' + tab.getAttribute( 'aria-controls' ) );
				}
			}

			tabs.forEach( function ( tab, index ) {
				tab.addEventListener( 'click', function () {
					select( tab, false, true );
				} );

				tab.addEventListener( 'keydown', function ( event ) {
					var target = null;

					if ( 'ArrowRight' === event.key ) {
						target = tabs[ ( index + 1 ) % tabs.length ];
					} else if ( 'ArrowLeft' === event.key ) {
						target = tabs[ ( index - 1 + tabs.length ) % tabs.length ];
					} else if ( 'Home' === event.key ) {
						target = tabs[ 0 ];
					} else if ( 'End' === event.key ) {
						target = tabs[ tabs.length - 1 ];
					}

					if ( target ) {
						event.preventDefault();
						select( target, true, true );
					}
				} );
			} );

			// Open the tab named in the address bar, e.g. #past-competitions.
			if ( window.location.hash ) {
				tabs.forEach( function ( tab ) {
					if ( '#' + tab.getAttribute( 'aria-controls' ) === window.location.hash ) {
						select( tab, false, false );
					}
				} );
			}
		} );
	}

	/**
	 * Dialogs: popovers using the native <dialog> element. Any button with
	 * data-dialog-open="id" opens that dialog. It closes with a
	 * [data-dialog-close] button inside it, the Escape key or a click on the
	 * backdrop. Focus moves into the dialog and back to the button on close.
	 *
	 * <button type="button" aria-haspopup="dialog" data-dialog-open="my-dialog">…</button>
	 * <dialog id="my-dialog" class="dialog" aria-labelledby="my-dialog-heading" data-dialog>
	 *   <div class="dialog__panel">
	 *     <button type="button" data-dialog-close aria-label="Close">…</button>
	 *     <h2 id="my-dialog-heading">…</h2>
	 *   </div>
	 * </dialog>
	 */
	function initDialogs() {
		document.querySelectorAll( '[data-dialog-open]' ).forEach( function ( button ) {
			var dialog = document.getElementById( button.getAttribute( 'data-dialog-open' ) );

			if ( ! dialog || 'function' !== typeof dialog.showModal ) {
				return;
			}

			button.addEventListener( 'click', function () {
				dialog.showModal();
			} );
		} );

		document.querySelectorAll( '[data-dialog]' ).forEach( function ( dialog ) {
			dialog.querySelectorAll( '[data-dialog-close]' ).forEach( function ( close ) {
				close.addEventListener( 'click', function () {
					dialog.close();
				} );
			} );

			// A click on the dialog element itself (not its panel) is the backdrop.
			dialog.addEventListener( 'click', function ( event ) {
				if ( event.target === dialog ) {
					dialog.close();
				}
			} );
		} );
	}

	document.addEventListener( 'DOMContentLoaded', function () {
		initScrollClass();
		initTabs();
		initAutoplayVideos();
		initScrollers();
		initDrawers();
		initStagger();
		initReveal();
		initWeather();
		initDialogs();
	} );
} )();
