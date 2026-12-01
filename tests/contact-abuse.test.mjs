import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { assessSubmissionContent } from '../services/contact-abuse-guard.mjs';
import {
	__resetInMemoryRateLimit,
	checkContactFormRateLimit,
	getClientIp,
} from '../services/contact-rate-limit.mjs';

const legit = {
	name: 'Dana Whitfield',
	message: 'Do you take new couples for Thursday evenings? We are in Raleigh.',
};

describe('assessSubmissionContent', () => {
	it('allows an ordinary enquiry', () => {
		assert.equal(assessSubmissionContent(legit).action, 'allow');
	});
	it('rejects the digits-only bot payload and explains', () => {
		const v = assessSubmissionContent({ name: 'Nquz Zusbir', message: '5115115958' });
		assert.equal(v.reason, 'no_letters');
		assert.ok(v.message.length > 0);
	});
	it('allows non-Latin and short real names', () => {
		for (const name of ['Ng', 'Nguyen', 'Krzysztof', '李雷']) {
			assert.equal(assessSubmissionContent({ ...legit, name }).action, 'allow');
		}
		assert.equal(assessSubmissionContent({ name: 'Li', message: '你好，我想预约咨询时间。' }).action, 'allow');
	});
	it('rejects a link farm and a url in the name, allows one link', () => {
		const farm = 'a http://a.co b http://b.co c http://c.co';
		assert.equal(assessSubmissionContent({ ...legit, message: farm }).reason, 'link_spam');
		assert.equal(assessSubmissionContent({ name: 'http://x.co', message: legit.message }).reason, 'link_spam');
		assert.equal(
			assessSubmissionContent({ ...legit, message: 'See my site https://dana.example for background.' }).action,
			'allow'
		);
	});
});

describe('checkContactFormRateLimit', () => {
	beforeEach(() => __resetInMemoryRateLimit());
	it('allows five then blocks the sixth, per IP', () => {
		for (let i = 0; i < 5; i++) assert.equal(checkContactFormRateLimit('198.51.100.1').allowed, true);
		assert.equal(checkContactFormRateLimit('198.51.100.1').allowed, false);
		assert.equal(checkContactFormRateLimit('198.51.100.2').allowed, true);
	});
	it('frees the slot after the window', () => {
		const t = 1_000_000;
		for (let i = 0; i < 5; i++) checkContactFormRateLimit('198.51.100.3', t);
		assert.equal(checkContactFormRateLimit('198.51.100.3', t + 3_600_001).allowed, true);
	});
	it('takes the first hop of x-forwarded-for', () => {
		assert.equal(getClientIp({ headers: { 'x-forwarded-for': '203.0.113.7, 70.41.3.18' } }), '203.0.113.7');
	});
});
