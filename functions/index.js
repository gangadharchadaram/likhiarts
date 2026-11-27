const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { onCall, HttpsError } = require('firebase-functions/v2/https');

initializeApp();
const db = getFirestore();
const normalizePhone = value => String(value || '').replace(/\D/g, '');

exports.lookupCustomerOrder = onCall({ region: 'us-central1' }, async request => {
  const orderId = String(request.data?.orderId || '').trim();
  const phone = normalizePhone(request.data?.phone);
  if (!/^LA-[A-Z0-9-]{5,40}$/i.test(orderId) || phone.length < 7 || phone.length > 15) {
    throw new HttpsError('invalid-argument', 'Enter a valid order number and phone number.');
  }

  const snapshot = await db.collection('orders').doc(orderId).get();
  if (!snapshot.exists || normalizePhone(snapshot.get('customer.phone')) !== phone) {
    throw new HttpsError('not-found', 'We could not find an order matching those details.');
  }

  const order = snapshot.data();
  return {
    id: snapshot.id,
    created: order.created || null,
    status: order.status || 'New Order',
    paymentStatus: order.paymentStatus || 'Pending',
    total: Number(order.total) || 0,
    items: Array.isArray(order.items) ? order.items.slice(0, 20).map(item => ({
      title: String(item.title || 'Artwork'),
      detail: String(item.detail || ''),
      price: Number(item.price) || 0,
      qty: Math.max(1, Number(item.qty) || 1)
    })) : [],
    shipping: order.shipping ? {
      provider: String(order.shipping.provider || ''),
      status: String(order.shipping.status || ''),
      awbCode: String(order.shipping.awbCode || ''),
      courierName: String(order.shipping.courierName || ''),
      trackingUrl: String(order.shipping.trackingUrl || ''),
      labelUrl: String(order.shipping.labelUrl || '')
    } : null
  };
});

const { defineSecret, defineString } = require('firebase-functions/params');
const { onDocumentCreated, onDocumentUpdated } = require('firebase-functions/v2/firestore');
const { FieldValue } = require('firebase-admin/firestore');

const whatsappAccessToken = defineSecret('WHATSAPP_ACCESS_TOKEN');
const whatsappPhoneNumberId = defineString('WHATSAPP_PHONE_NUMBER_ID');
const whatsappTemplateName = defineString('WHATSAPP_ORDER_TEMPLATE');
const whatsappTemplateLanguage = defineString('WHATSAPP_TEMPLATE_LANGUAGE');
const trackedStatuses = new Set(['confirmed', 'completed', 'dispatched']);

function whatsappRecipient(phone) {
  const digits = normalizePhone(phone);
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return null;
}

async function sendOrderUpdate(orderId, order, statusKey) {
  if (order.customer?.whatsappUpdates !== true) return;
  const to = whatsappRecipient(order.customer?.phone);
  if (!to) {
    console.warn(`WhatsApp update skipped for ${orderId}: customer phone is invalid.`);
    return;
  }

  const ref = db.collection('orders').doc(orderId);
  const statePath = `whatsappNotifications.${statusKey}`;
  const claimed = await db.runTransaction(async transaction => {
    const current = await transaction.get(ref);
    const previous = current.get(statePath);
    if (previous?.state === 'sent' || previous?.state === 'sending') return false;
    transaction.update(ref, {
      [statePath]: { state: 'sending', startedAt: FieldValue.serverTimestamp() }
    });
    return true;
  });
  if (!claimed) return;

  const statusText = statusKey === 'placed' ? 'placed' : statusKey;
  const variables = [
    String(order.customer?.name || 'there'),
    String(orderId),
    statusText,
    `₹${Number(order.total || 0).toLocaleString('en-IN')}`
  ];

  try {
    const response = await fetch(`https://graph.facebook.com/v27.0/${whatsappPhoneNumberId.value()}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${whatsappAccessToken.value()}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'template',
        template: {
          name: whatsappTemplateName.value(),
          language: { code: whatsappTemplateLanguage.value() },
          components: [{
            type: 'body',
            parameters: variables.map(text => ({ type: 'text', text }))
          }]
        }
      })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error?.message || `WhatsApp API returned ${response.status}`);
    await ref.update({
      [statePath]: {
        state: 'sent',
        sentAt: FieldValue.serverTimestamp(),
        messageId: payload.messages?.[0]?.id || null
      }
    });
  } catch (error) {
    await ref.update({
      [statePath]: {
        state: 'failed',
        failedAt: FieldValue.serverTimestamp(),
        reason: String(error?.message || 'WhatsApp send failed').slice(0, 300)
      }
    });
    console.error(`WhatsApp update failed for ${orderId} (${statusKey}):`, error?.message || error);
  }
}

const whatsappOptions = {
  region: 'us-central1',
  secrets: [whatsappAccessToken],
  retry: false
};

exports.notifyOrderPlaced = onDocumentCreated({
  ...whatsappOptions,
  document: 'orders/{orderId}'
}, async event => {
  const order = event.data?.data();
  if (order) await sendOrderUpdate(event.params.orderId, order, 'placed');
});

exports.notifyOrderStatus = onDocumentUpdated({
  ...whatsappOptions,
  document: 'orders/{orderId}'
}, async event => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after || before.status === after.status) return;
  const statusKey = String(after.status || '').toLowerCase();
  if (trackedStatuses.has(statusKey)) {
    await sendOrderUpdate(event.params.orderId, after, statusKey);
  }
});
