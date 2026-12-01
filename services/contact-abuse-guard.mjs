/**
 * Contact-form abuse mitigation (LAC-6012, standard from LAC-5730).
 *
 * Invisible only: honeypot (already in pages/api/send-email.js), the content
 * rules below, and a per-IP rate limit (./contact-rate-limit.mjs). No captcha
 * is added by this change.
 *
 * Only the honeypot lies to the submitter. Every content rule explains itself,
 * because a person can trip one and must be able to fix it in five seconds.
 * Deliberately NOT here: a vowel-ratio "gibberish name" test. It rejects Ng,
 * Nguyen and Krzysztof.
 */

/** Absolute URL, or a www-prefixed host. A bare "example.com" does not count. */
const URL_PATTERN = /(?:https?:\/\/|\bwww\.[a-z0-9-]+\.[a-z]{2,})/gi;
/** Markup a browser form cannot produce; its presence means a scripted post. */
const BBCODE_LINK_PATTERN = /\[\/?(?:url|link)\b[^\]]*\]/i;
const MAX_LINKS_IN_MESSAGE = 3;

const countUrls = (value) => (String(value ?? '').match(URL_PATTERN) ?? []).length;
const hasLetter = (value) => /\p{L}/u.test(String(value ?? ''));

export const assessSubmissionContent = ({ name, message }) => {
	if (!hasLetter(message)) {
		return {
			action: 'reject',
			reason: 'no_letters',
			message: 'Could you add a little more detail about what you need?',
		};
	}

	if (
		countUrls(name) > 0 ||
		countUrls(message) >= MAX_LINKS_IN_MESSAGE ||
		BBCODE_LINK_PATTERN.test(String(message ?? ''))
	) {
		return {
			action: 'reject',
			reason: 'link_spam',
			message: "This form can't take that many links. Tell us in words and we'll follow up.",
		};
	}

	return { action: 'allow' };
};
