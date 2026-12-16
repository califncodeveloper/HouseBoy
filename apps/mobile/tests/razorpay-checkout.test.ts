import { buildCheckoutHtml, parseCheckoutMessage } from '../src/components/RazorpayCheckout';

describe('buildCheckoutHtml', () => {
  const html = buildCheckoutHtml({ keyId: 'rzp_test_abc', orderId: 'order_123', description: 'Tap & Mixer' });

  it('loads Razorpay checkout and opens it for the server-created order', () => {
    expect(html).toContain('https://checkout.razorpay.com/v1/checkout.js');
    expect(html).toContain('"order_id":"order_123"');
    expect(html).toContain('"key":"rzp_test_abc"');
  });

  it('never puts an amount in the page (the order fixes it server-side)', () => {
    expect(html).not.toMatch(/"amount"/);
  });

  it('cannot be broken out of by a hostile description', () => {
    const evil = buildCheckoutHtml({ keyId: 'k', orderId: 'o', description: '</script><script>alert(1)</script>' });
    expect(evil).not.toContain('</script><script>alert(1)');
    expect(evil).toContain('\\u003c/script>');
  });
});

describe('parseCheckoutMessage', () => {
  it('reads a success payload', () => {
    expect(
      parseCheckoutMessage(
        JSON.stringify({ type: 'success', razorpayPaymentId: 'pay_1', razorpayOrderId: 'order_1', razorpaySignature: 'sig' })
      )
    ).toEqual({ type: 'success', razorpayPaymentId: 'pay_1', razorpayOrderId: 'order_1', razorpaySignature: 'sig' });
  });

  it('reads dismissed and failed', () => {
    expect(parseCheckoutMessage('{"type":"dismissed"}')).toEqual({ type: 'dismissed' });
    expect(parseCheckoutMessage('{"type":"failed","description":"declined"}')).toEqual({ type: 'failed', description: 'declined' });
  });

  it('ignores incomplete success data and noise', () => {
    expect(parseCheckoutMessage('{"type":"success","razorpayPaymentId":"pay_1"}')).toBeNull();
    expect(parseCheckoutMessage('not json')).toBeNull();
  });
});
