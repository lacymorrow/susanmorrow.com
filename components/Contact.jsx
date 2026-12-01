import React from "react";

const SUCCESS_MESSAGE = '✔ Your message was sent successfully. I will get back to you as soon as possible.'
const TRY_AGAIN_MESSAGE = 'Please try again or email me at or email me at susan@susanmorrow.us'

const ERROR_STATUS = 'Something went wrong, please try again or email me at susan@susanmorrow.us'
const CAPTCHA_ERROR = 'Please complete the CAPTCHA challenge before submitting.'

class Contact extends React.Component {
	constructor(props) {
		super(props);
		this.state = {
			values: {
				name: "",
				email: "",
				message: "",
				phone: false, // Honeypot
				address: false, // Honeypot
			},
			turnstileToken: null,
			turnstileReady: false,
			isSubmitting: false,
			isError: false,
		};
		this.turnstileRef = React.createRef();
		this.turnstileWidgetId = null;
	}

	componentDidMount() {
		this.renderTurnstile();
	}

	renderTurnstile = (retries = 0) => {
		const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
		if (!siteKey) {
			console.warn('[Contact] Missing NEXT_PUBLIC_TURNSTILE_SITE_KEY, form will work without CAPTCHA');
			return;
		}

		if (window.turnstile && this.turnstileRef.current) {
			try {
				this.turnstileWidgetId = window.turnstile.render(this.turnstileRef.current, {
					sitekey: siteKey,
					callback: (token) => {
						this.setState({ turnstileToken: token, turnstileReady: true });
					},
					'expired-callback': () => {
						this.setState({ turnstileToken: null });
					},
					'error-callback': () => {
						console.warn('[Contact] Turnstile widget error, form will work without CAPTCHA');
						this.setState({ turnstileToken: null, turnstileReady: false });
					},
				});
				this.setState({ turnstileReady: true });
			} catch (err) {
				console.warn('[Contact] Turnstile render failed, form will work without CAPTCHA:', err.message);
			}
		} else if (retries < 20) {
			setTimeout(() => this.renderTurnstile(retries + 1), 250);
		} else {
			console.warn('[Contact] Turnstile script failed to load, form will work without CAPTCHA');
		}
	}

	// Basic spam prevention; honeypot field
	handleCheck = (e) => {
		this.setState({
			values: { ...this.state.values, [e.target.name]: e.target.checked },
		});
	}

	handleInputChange = (e) => {
		this.setState({
			values: { ...this.state.values, [e.target.name]: e.target.value },
		});
	}

	handleReset = (e) => {
		this.setState({
			values: {
				name: "",
				email: "",
				message: "",
				phone: false,
				address: false,
			},
			turnstileToken: null,
			isSubmitting: false,
			isError: false,
			status: undefined,
		});

		try {
			if (window.turnstile && this.turnstileWidgetId !== null) {
				window.turnstile.reset(this.turnstileWidgetId);
			}
		} catch (err) {
			console.warn('[Contact] Turnstile reset failed:', err.message);
		}
	}


	postForm = async (e) => {
		e.preventDefault();

		// Only block submission if Turnstile loaded successfully but wasn't completed
		if (this.state.turnstileReady && !this.state.turnstileToken) {
			this.setState({ isError: true, status: CAPTCHA_ERROR });
			return;
		}

		this.setState({ isSubmitting: true, status: 'Sending your message...' });

		const result = await fetch('/api/send-email', {
			body: JSON.stringify({
				...this.state.values,
				turnstileToken: this.state.turnstileToken,
			}),
			headers: {
				'Content-Type': 'application/json',
			},
			method: 'POST',
		})
			.then((response) => {
				// If success or validation error
				if (response.status >= 200 && response.status < 300) {
					return response.json();
				}
				// Content rule or rate limit (LAC-6012): the server says what to change.
				if (response.status === 422 || response.status === 429) {
					return response.json().then((body) => {
						const err = Error(response.statusText);
						err.userMessage = body?.error?.message;
						throw err;
					});
				}
				throw Error(response.statusText);
			})
			.catch((error) => {
				// Server error
				console.error('[sendmail] Error sending mail: ', error);
				this.setState({ isSubmitting: false, isError: true, status: error.userMessage || ERROR_STATUS });
			});

		if (result?.message) {
			// Success
			this.setState({ isSubmitting: false, isError: false, status: '✔ Your message was sent successfully' });

			// Reset Turnstile for potential next submission
			try {
				if (window.turnstile && this.turnstileWidgetId !== null) {
					window.turnstile.reset(this.turnstileWidgetId);
				}
			} catch (err) {
				console.warn('[Contact] Turnstile reset failed:', err.message);
			}
			this.setState({ turnstileToken: null });
		} else if (!this.state.isError) {
			// Likely a validation error (only set if not already set by catch)
			this.setState({ isSubmitting: false, isError: true, status: ERROR_STATUS });
		}
	};

	render() {
		return (
			<section id="contact">
				<div className="inner">
					<section>
						<h2>Schedule an Appointment Today</h2>
						<form
							method="post"
							action="https://phpstack-1011481-3573429.cloudwaysapps.com/io.php"
							onSubmit={this.postForm}
						>
							<div className="field half first">
								<label htmlFor="name">Name</label>
								<input type="text" name="name" id="name"
									value={this.state.values.name}
									onChange={this.handleInputChange} />
							</div>
							<div className="field half">
								<label htmlFor="email">Email</label>
								<input type="email" name="email" id="email"
									value={this.state.values.email}
									onChange={this.handleInputChange} />
							</div>
							<div className="hidden">
								<label htmlFor="phone">Email</label>
								<input type="phone" name="phone" id="phone"
									value={this.state.values.phone}
									onChange={this.handleInputChange} />
							</div>
							<div className="hidden" aria-hidden="true">
								<label htmlFor="address">Email</label>
								<input type="checkbox" name="address" id="address"
									value="address"
									tabIndex={-1}
									onChange={this.handleCheck} />
							</div>
							<div className="field">
								<label htmlFor="message">Message</label>
								<textarea
									name="message"
									id="message"
									rows="6"
									value={this.state.values.message}
									onChange={this.handleInputChange}
								/>
							</div>
							<div className="field" style={{ marginBottom: '1em' }}>
								<div ref={this.turnstileRef} />
							</div>
							<ul className="actions">
								<li>
									<button
										type="submit"
										className={`special ld- ext - left ${this.state.isSubmitting && 'running'}`}
										disabled={this.state.isSubmitting}
									>
										Send Message
										{this.state.isSubmitting && (<div className="ld ld-ring ld-spin" />)}
									</button>
								</li>
								<li>
									<input type="reset" defaultValue="Clear" onClick={this.handleReset} />
								</li>
							</ul>
							{this.state.status && <p className="form-message" role="status">{this.state.isError && `Error: `}{this.state.status}</p>}
						</form>
					</section>
					<section className="split">
						<section>
							<div className="contact-method">
								<a href="mailto:susan@susanmorrow.us">
									<span className="icon alt fa-envelope" />
									<h3>Email</h3>
									susan@susanmorrow.us
								</a>
							</div>
						</section>
						<section>
							<div className="contact-method">
								<a href="tel:+17043325153">
									<span className="icon alt fa-phone" />
									<h3>Phone</h3>
									<span>(704) 332-5153</span>
								</a>
							</div>
						</section>
						<section>
							<div className="contact-method">
								<a href="https://www.google.com/maps/place/429+E+Worthington+Ave,+Charlotte,+NC+28203/@35.2084558,-80.8575031,17z/data=!3m1!4b1!4m5!3m4!1s0x88569f77f1408bf1:0x1cee1c068e13ac63!8m2!3d35.2084558!4d-80.8553144" target="_blank" rel="noopener noreferrer">
									<span className="icon alt fa-home" />
									<h3>Address</h3>
									429 E. Worthington Ave.<br />
									Charlotte, NC 28203
								</a>
							</div>
						</section>
					</section>
				</div>
			</section>
		);
	}
}

export default Contact;
