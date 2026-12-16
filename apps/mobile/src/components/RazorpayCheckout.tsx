import React from 'react';
import { Linking, Modal, View, StyleSheet } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

export interface CheckoutParams {
  keyId: string;
  orderId: string;
  description: string;
  prefill?: { name?: string; email?: string; contact?: string };
}

export type CheckoutEvent =
  | { type: 'success'; razorpayPaymentId: string; razorpayOrderId: string; razorpaySignature: string }
  | { type: 'failed'; description: string }
  | { type: 'dismissed' };

/** Razorpay's hosted checkout page. The amount comes from the server-created order, never from here. */
export function buildCheckoutHtml(p: CheckoutParams): string {
  // "<" is escaped so no field can close the script tag.
  const options = JSON.stringify({
    key: p.keyId,
    order_id: p.orderId,
    name: 'House Boy',
    description: p.description,
    prefill: p.prefill ?? {},
    theme: { color: '#1747A0' },
  }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:#fff}</style></head><body>
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
<script>
var post=function(m){window.ReactNativeWebView.postMessage(JSON.stringify(m))};
window.onload=function(){
  if(!window.Razorpay){post({type:'failed',description:'Could not load the payment page. Check your internet connection.'});return;}
  var o=${options};
  o.handler=function(r){post({type:'success',razorpayPaymentId:r.razorpay_payment_id,razorpayOrderId:r.razorpay_order_id,razorpaySignature:r.razorpay_signature})};
  o.modal={ondismiss:function(){post({type:'dismissed'})}};
  var rzp=new Razorpay(o);
  rzp.on('payment.failed',function(e){post({type:'failed',description:(e&&e.error&&e.error.description)||'Payment failed'})});
  rzp.open();
};
</script></body></html>`;
}

export function parseCheckoutMessage(data: string): CheckoutEvent | null {
  try {
    const m = JSON.parse(data) as Record<string, unknown>;
    if (m.type === 'dismissed') return { type: 'dismissed' };
    if (m.type === 'failed') return { type: 'failed', description: String(m.description ?? 'Payment failed') };
    if (
      m.type === 'success' &&
      typeof m.razorpayPaymentId === 'string' &&
      typeof m.razorpayOrderId === 'string' &&
      typeof m.razorpaySignature === 'string'
    ) {
      return {
        type: 'success',
        razorpayPaymentId: m.razorpayPaymentId,
        razorpayOrderId: m.razorpayOrderId,
        razorpaySignature: m.razorpaySignature,
      };
    }
  } catch {
    /* not ours */
  }
  return null;
}

const WEB_SCHEMES = /^(https?:|about:|data:|blob:)/i;

interface Props {
  params: CheckoutParams;
  onEvent: (event: CheckoutEvent) => void;
}

export const RazorpayCheckout: React.FC<Props> = ({ params, onEvent }) => (
  <Modal visible animationType="slide" onRequestClose={() => onEvent({ type: 'dismissed' })}>
    <View style={styles.screen} testID="razorpay-checkout">
      <WebView
        originWhitelist={['*']}
        source={{ html: buildCheckoutHtml(params) }}
        javaScriptEnabled
        domStorageEnabled
        onMessage={(e: WebViewMessageEvent): void => {
          const event = parseCheckoutMessage(e.nativeEvent.data);
          if (event) onEvent(event);
        }}
        // UPI apps open through upi:/intent: links; the WebView cannot handle them itself.
        onShouldStartLoadWithRequest={(req: { url: string }): boolean => {
          if (WEB_SCHEMES.test(req.url)) return true;
          void Linking.openURL(req.url).catch(() => {});
          return false;
        }}
        onError={() => onEvent({ type: 'failed', description: 'Could not load the payment page.' })}
      />
    </View>
  </Modal>
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
});
