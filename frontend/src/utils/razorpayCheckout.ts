export interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
}

export function isRazorpayLoaded(): boolean {
  return Boolean((window as unknown as { Razorpay?: unknown }).Razorpay);
}

/**
 * Opens the official Razorpay Standard Checkout modal and resolves with signed payment details.
 */
export function openRazorpayCheckout(options: {
  keyId: string;
  amount: number;
  currency: string;
  orderId: string;
  description: string;
  prefill?: { name?: string; email?: string; contact?: string };
  notes?: Record<string, string>;
}): Promise<RazorpaySuccessResponse> {
  const RazorpayCtor = (
    window as unknown as {
      Razorpay?: new (opts: Record<string, unknown>) => RazorpayInstance;
    }
  ).Razorpay;

  if (!RazorpayCtor) {
    return Promise.reject(
      new Error('Razorpay Checkout script failed to load. Please refresh and try again.')
    );
  }

  return new Promise<RazorpaySuccessResponse>((resolve, reject) => {
    let settled = false;
    const rzp = new RazorpayCtor({
      key: options.keyId,
      amount: options.amount,
      currency: options.currency,
      name: 'RideSync',
      description: options.description,
      order_id: options.orderId,
      prefill: options.prefill,
      notes: options.notes,
      modal: {
        confirm_close: true,
        ondismiss: () => {
          if (!settled) {
            settled = true;
            reject(new Error('Payment cancelled before completion'));
          }
        },
      },
      theme: { color: '#2563EB' },
      handler: (resp: RazorpaySuccessResponse) => {
        if (!settled) {
          settled = true;
          resolve(resp);
        }
      },
    });

    rzp.on('payment.failed', (resp) => {
      if (!settled) {
        settled = true;
        reject(new Error(resp?.error?.description || 'Razorpay payment failed'));
      }
    });

    rzp.open();
  });
}
